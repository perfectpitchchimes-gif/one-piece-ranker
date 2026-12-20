import { DatabaseSync } from 'node:sqlite';
import { statSync } from 'node:fs';
import { compressImageDataUrl } from '../server/image-compress.mjs';

const dbPath = process.argv[2] || 'data/community.sqlite';
const beforeSize = statSync(dbPath).size;
console.log(`Opening ${dbPath} (${(beforeSize / 1048576).toFixed(1)} MB)...`);

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 10000;');

function buildPagesMeta(pages) {
  return (Array.isArray(pages) ? pages : []).map(p => ({
    style: p.style || 'manga',
    styleLabel: p.styleLabel || p.style || 'Manga Spread',
    imageSize: p.imageSize || '2K',
    interactionId: p.interactionId || null,
    byteLen: typeof p.dataUrl === 'string' ? p.dataUrl.length : (Number(p.byteLen) || 0)
  }));
}

function parsePages(row) {
  if (typeof row?.pages_json === 'string' && row.pages_json.trim()) {
    try {
      const arr = JSON.parse(row.pages_json);
      if (Array.isArray(arr) && arr.length) return arr.filter(p => p && typeof p.dataUrl === 'string' && p.dataUrl);
    } catch { /* fall through */ }
  }
  if (typeof row?.panel_data_url === 'string' && row.panel_data_url) {
    return [{
      style: row.panel_style || 'manga',
      styleLabel: row.panel_style || 'Manga Spread',
      imageSize: '2K',
      interactionId: row.panel_interaction_id || null,
      dataUrl: row.panel_data_url
    }];
  }
  return [];
}

// 1. Compress & deduplicate battle_archive rows one-by-one
const battleIds = db.prepare('SELECT id FROM battle_archive ORDER BY created_at DESC').all().map(r => r.id);
const getBattle = db.prepare('SELECT id, panel_style, panel_data_url, panel_interaction_id, pages_json FROM battle_archive WHERE id = ?');
const updBattle = db.prepare('UPDATE battle_archive SET panel_data_url = NULL, pages_json = ?, pages_meta_json = ? WHERE id = ?');
const hasMetaTable = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='battle_archive_meta'").get();
const updBattleMeta = hasMetaTable
  ? db.prepare('UPDATE battle_archive_meta SET pages_meta_json = ? WHERE id = ?')
  : null;

let battleSavedBytes = 0;
let battleUpdated = 0;
for (const id of battleIds) {
  const row = getBattle.get(id);
  if (!row) continue;
  const pages = parsePages(row);
  if (!pages.length) continue;

  let changed = Boolean(row.panel_data_url);
  const nextPages = [];
  for (const p of pages) {
    const res = await compressImageDataUrl(p.dataUrl, { preserveAlpha: false, quality: 80, maxEdge: 2400 });
    if (res.compressed) {
      changed = true;
      battleSavedBytes += (res.beforeBytes - res.afterBytes);
    }
    nextPages.push({ ...p, dataUrl: res.dataUrl });
  }
  if (changed) {
    const metaJson = JSON.stringify(buildPagesMeta(nextPages));
    updBattle.run(JSON.stringify(nextPages), metaJson, id);
    if (updBattleMeta) updBattleMeta.run(metaJson, id);
    battleUpdated++;
  }
}
console.log(`Compressed & deduplicated ${battleUpdated}/${battleIds.length} battles (~${(battleSavedBytes / 1048576).toFixed(1)} MB image payload saved, plus page-0 dedup).`);

// 2. Compress character_cutouts (preserving crisp alpha!)
const hasCutouts = db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='character_cutouts'").get();
if (hasCutouts) {
  const cutoutIds = db.prepare('SELECT char_id FROM character_cutouts').all().map(r => r.char_id);
  const getCutout = db.prepare('SELECT char_id, mime_type, data_url FROM character_cutouts WHERE char_id = ?');
  const updCutout = db.prepare('UPDATE character_cutouts SET mime_type = ?, data_url = ? WHERE char_id = ?');
  let cutoutSaved = 0;
  let cutoutUpdated = 0;
  for (const cid of cutoutIds) {
    const row = getCutout.get(cid);
    if (!row?.data_url) continue;
    const res = await compressImageDataUrl(row.data_url, { preserveAlpha: true, quality: 86, maxEdge: 1024 });
    if (res.compressed) {
      updCutout.run(res.mimeType || 'image/webp', res.dataUrl, cid);
      cutoutSaved += (res.beforeBytes - res.afterBytes);
      cutoutUpdated++;
    }
  }
  console.log(`Compressed ${cutoutUpdated}/${cutoutIds.length} transparent cutouts (~${(cutoutSaved / 1048576).toFixed(1)} MB saved).`);
}

console.log('Running WAL checkpoint + VACUUM to reclaim disk space...');
db.exec('PRAGMA wal_checkpoint(TRUNCATE); VACUUM; PRAGMA wal_checkpoint(TRUNCATE);');
db.close();

const afterSize = statSync(dbPath).size;
console.log(`Done! ${dbPath}: ${(beforeSize / 1048576).toFixed(1)} MB -> ${(afterSize / 1048576).toFixed(1)} MB (${Math.round((1 - afterSize / Math.max(1, beforeSize)) * 100)}% reduction)`);
