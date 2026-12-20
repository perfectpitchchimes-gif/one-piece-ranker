import { DatabaseSync } from 'node:sqlite';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

export const TIER_SCORE = Object.freeze({ 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 });
export const VALID_TIERS = new Set(['S+', 'S', 'A', 'B', 'C', 'D', 'F', '?']);
export const VALID_ARC_TIERS = new Set(['S', 'A', 'B', 'C', 'D', 'F', '?']);

export function scoreToTier(score) {
  if (score >= 6.25) return 'S+';
  if (score >= 5.5) return 'S';
  if (score >= 4.5) return 'A';
  if (score >= 3.5) return 'B';
  if (score >= 2.5) return 'C';
  if (score >= 1.5) return 'D';
  return 'F';
}

const PASSCODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function generatePasscode() {
  const bytes = randomBytes(16);
  let raw = '';
  for (let i = 0; i < 16; i++) {
    raw += PASSCODE_ALPHABET[bytes[i] % PASSCODE_ALPHABET.length];
  }
  return `OP-${raw.slice(0, 4)}-${raw.slice(4, 8)}-${raw.slice(8, 12)}-${raw.slice(12, 16)}`;
}

export function normalizePasscode(raw) {
  if (typeof raw !== 'string') return null;
  const stripped = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const body = stripped.startsWith('OP') && stripped.length === 18 ? stripped.slice(2) : stripped;
  if (body.length !== 16) return null;
  for (const ch of body) {
    if (!PASSCODE_ALPHABET.includes(ch)) return null;
  }
  return `OP-${body.slice(0, 4)}-${body.slice(4, 8)}-${body.slice(8, 12)}-${body.slice(12, 16)}`;
}

function buildOrderedMap(rows, idKey) {
  const buckets = { 'S+': [], S: [], A: [], B: [], C: [], D: [], F: [] };
  for (const row of rows) {
    if (!buckets[row.tier]) continue;
    buckets[row.tier].push(row);
  }
  const orders = {};
  for (const tier of Object.keys(buckets)) {
    const list = buckets[tier];
    if (!list.length) continue;
    list.sort((a, b) => {
      const ar = a.rank_in_tier == null ? Number.MAX_SAFE_INTEGER : a.rank_in_tier;
      const br = b.rank_in_tier == null ? Number.MAX_SAFE_INTEGER : b.rank_in_tier;
      if (ar !== br) return ar - br;
      return String(a[idKey]).localeCompare(String(b[idKey]));
    });
    orders[tier] = list.map(r => r[idKey]);
  }
  return orders;
}

function sanitizeDisplayName(raw) {
  if (typeof raw !== 'string') return 'Anonymous Pirate';
  const cleaned = raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32);
  return cleaned || 'Anonymous Pirate';
}

const VALID_FLAIR_BADGES = new Set([
  '', 'straw-hat', 'heart', 'red-hair', 'whitebeard', 'marine', 'revolutionary', 'cross-guild', 'nika', 'wano', 'pirate-king', 'pandaman'
]);

function sanitizeFlairBadge(raw) {
  if (typeof raw !== 'string') return '';
  const clean = raw.trim().toLowerCase();
  return VALID_FLAIR_BADGES.has(clean) ? clean : '';
}

function sanitizeFlairTitle(raw) {
  if (typeof raw !== 'string') return '';
  return raw.replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 32);
}

export class CommunityError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

export function createCommunityStore({ dbPath = ':memory:', validCharacterIds, validArcIds } = {}) {
  if (dbPath !== ':memory:') {
    mkdirSync(dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  db.exec(`
    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      edit_token_hash TEXT UNIQUE NOT NULL,
      passcode_hash TEXT UNIQUE,
      display_name TEXT NOT NULL,
      character_count INTEGER NOT NULL DEFAULT 0,
      arc_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS character_votes (
      submission_id TEXT NOT NULL,
      character_id INTEGER NOT NULL,
      tier TEXT NOT NULL,
      rank_in_tier INTEGER,
      PRIMARY KEY (submission_id, character_id),
      FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_char_votes_char ON character_votes(character_id);

    CREATE TABLE IF NOT EXISTS arc_votes (
      submission_id TEXT NOT NULL,
      arc_id TEXT NOT NULL,
      tier TEXT NOT NULL,
      rank_in_tier INTEGER,
      PRIMARY KEY (submission_id, arc_id),
      FOREIGN KEY (submission_id) REFERENCES submissions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_arc_votes_arc ON arc_votes(arc_id);

    CREATE TABLE IF NOT EXISTS battle_archive (
      id TEXT PRIMARY KEY,
      left_id INTEGER NOT NULL,
      right_id INTEGER NOT NULL,
      left_name TEXT NOT NULL,
      right_name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'neutral',
      mode TEXT NOT NULL DEFAULT 'canon',
      verdict TEXT NOT NULL,
      confidence TEXT NOT NULL,
      headline TEXT NOT NULL,
      summary TEXT NOT NULL,
      play_by_play_json TEXT NOT NULL,
      reasoning_json TEXT NOT NULL,
      uncertainty_json TEXT NOT NULL,
      scene_prompt TEXT NOT NULL,
      panel_style TEXT,
      panel_data_url TEXT,
      cheers INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_battle_archive_created ON battle_archive(created_at DESC);

    CREATE TABLE IF NOT EXISTS battle_archive_meta (
      id TEXT PRIMARY KEY,
      left_id INTEGER NOT NULL,
      right_id INTEGER NOT NULL,
      left_name TEXT NOT NULL,
      right_name TEXT NOT NULL,
      left_partner_id INTEGER,
      left_partner_name TEXT,
      right_partner_id INTEGER,
      right_partner_name TEXT,
      stage TEXT NOT NULL DEFAULT 'neutral',
      mode TEXT NOT NULL DEFAULT 'canon',
      verdict TEXT NOT NULL,
      confidence TEXT NOT NULL,
      headline TEXT NOT NULL,
      summary TEXT NOT NULL,
      play_by_play_json TEXT NOT NULL,
      reasoning_json TEXT NOT NULL,
      uncertainty_json TEXT NOT NULL,
      scene_prompt TEXT NOT NULL,
      panel_style TEXT,
      panel_interaction_id TEXT,
      pages_meta_json TEXT NOT NULL DEFAULT '[]',
      cheers INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_battle_archive_meta_created ON battle_archive_meta(created_at DESC);

    CREATE TABLE IF NOT EXISTS character_cutouts (
      char_id INTEGER PRIMARY KEY,
      char_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      data_url TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'nb3-v1beta',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hotness_submissions (
      id TEXT PRIMARY KEY,
      edit_token_hash TEXT UNIQUE NOT NULL,
      display_name TEXT NOT NULL,
      rated_count INTEGER NOT NULL DEFAULT 0,
      avg_score REAL NOT NULL DEFAULT 0,
      pinned_badges_json TEXT NOT NULL DEFAULT '[]',
      top_order_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS hotness_votes (
      submission_id TEXT NOT NULL,
      entry_key TEXT NOT NULL,
      score INTEGER NOT NULL,
      PRIMARY KEY (submission_id, entry_key),
      FOREIGN KEY (submission_id) REFERENCES hotness_submissions(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_hotness_votes_key ON hotness_votes(entry_key);
  `);

  // Safe migration for hotness_submissions cross-device Restore Passcodes & enabled packs
  const hotSubCols = db.prepare('PRAGMA table_info(hotness_submissions)').all();
  if (!hotSubCols.some(c => c.name === 'passcode_hash')) {
    db.exec('ALTER TABLE hotness_submissions ADD COLUMN passcode_hash TEXT');
  }
  if (!hotSubCols.some(c => c.name === 'enabled_packs_json')) {
    db.exec("ALTER TABLE hotness_submissions ADD COLUMN enabled_packs_json TEXT NOT NULL DEFAULT '[]'");
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_hotness_submissions_passcode_hash ON hotness_submissions(passcode_hash) WHERE passcode_hash IS NOT NULL');

  // Safe migration for existing SQLite databases created before Crew Passcodes & Crew Flair
  const subCols = db.prepare('PRAGMA table_info(submissions)').all();
  if (!subCols.some(c => c.name === 'passcode_hash')) {
    db.exec('ALTER TABLE submissions ADD COLUMN passcode_hash TEXT');
  }
  if (!subCols.some(c => c.name === 'flair_badge')) {
    db.exec("ALTER TABLE submissions ADD COLUMN flair_badge TEXT NOT NULL DEFAULT ''");
  }
  if (!subCols.some(c => c.name === 'flair_title')) {
    db.exec("ALTER TABLE submissions ADD COLUMN flair_title TEXT NOT NULL DEFAULT ''");
  }
  if (!subCols.some(c => c.name === 'jolly_roger_url')) {
    db.exec('ALTER TABLE submissions ADD COLUMN jolly_roger_url TEXT');
  }
  db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_passcode_hash ON submissions(passcode_hash) WHERE passcode_hash IS NOT NULL');

  const battleCols = db.prepare('PRAGMA table_info(battle_archive)').all();
  if (!battleCols.some(c => c.name === 'panel_interaction_id')) {
    db.exec('ALTER TABLE battle_archive ADD COLUMN panel_interaction_id TEXT');
  }
  if (!battleCols.some(c => c.name === 'pages_json')) {
    db.exec('ALTER TABLE battle_archive ADD COLUMN pages_json TEXT');
  }
  if (!battleCols.some(c => c.name === 'left_partner_id')) {
    db.exec('ALTER TABLE battle_archive ADD COLUMN left_partner_id INTEGER');
  }
  if (!battleCols.some(c => c.name === 'left_partner_name')) {
    db.exec('ALTER TABLE battle_archive ADD COLUMN left_partner_name TEXT');
  }
  if (!battleCols.some(c => c.name === 'right_partner_id')) {
    db.exec('ALTER TABLE battle_archive ADD COLUMN right_partner_id INTEGER');
  }
  if (!battleCols.some(c => c.name === 'right_partner_name')) {
    db.exec('ALTER TABLE battle_archive ADD COLUMN right_partner_name TEXT');
  }
  if (!battleCols.some(c => c.name === 'pages_meta_json')) {
    db.exec('ALTER TABLE battle_archive ADD COLUMN pages_meta_json TEXT');
  }

  function buildPagesMeta(pages) {
    return (Array.isArray(pages) ? pages : []).map(p => ({
      style: p.style || 'manga',
      styleLabel: p.styleLabel || p.style || 'Manga Spread',
      imageSize: p.imageSize || '2K',
      interactionId: p.interactionId || null,
      byteLen: typeof p.dataUrl === 'string' ? p.dataUrl.length : (Number(p.byteLen) || 0)
    }));
  }

  const upsertBattleMetaStmt = db.prepare(`
    INSERT INTO battle_archive_meta (
      id, left_id, right_id, left_name, right_name,
      left_partner_id, left_partner_name, right_partner_id, right_partner_name,
      stage, mode, verdict, confidence, headline, summary,
      play_by_play_json, reasoning_json, uncertainty_json, scene_prompt,
      panel_style, panel_interaction_id, pages_meta_json, cheers, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      panel_style = excluded.panel_style,
      panel_interaction_id = excluded.panel_interaction_id,
      pages_meta_json = excluded.pages_meta_json,
      cheers = excluded.cheers
  `);

  // One-time lightweight backfill into compact battle_archive_meta table (zero overflow page scans on subsequent boots/reads)
  const missingMetaIds = db
    .prepare('SELECT id FROM battle_archive WHERE id NOT IN (SELECT id FROM battle_archive_meta)')
    .all();
  if (missingMetaIds.length > 0) {
    const getFullBattle = db.prepare('SELECT * FROM battle_archive WHERE id = ?');
    const updMetaCol = db.prepare('UPDATE battle_archive SET pages_meta_json = ? WHERE id = ?');
    for (const { id } of missingMetaIds) {
      const r = getFullBattle.get(id);
      if (!r) continue;
      let metaJson = r.pages_meta_json;
      if (!metaJson) {
        metaJson = JSON.stringify(buildPagesMeta(parsePages(r)));
        updMetaCol.run(metaJson, r.id);
      }
      upsertBattleMetaStmt.run(
        r.id, r.left_id, r.right_id, r.left_name, r.right_name,
        Number.isInteger(r.left_partner_id) ? r.left_partner_id : null,
        r.left_partner_name || null,
        Number.isInteger(r.right_partner_id) ? r.right_partner_id : null,
        r.right_partner_name || null,
        r.stage, r.mode, r.verdict, r.confidence, r.headline, r.summary,
        r.play_by_play_json, r.reasoning_json, r.uncertainty_json, r.scene_prompt,
        r.panel_style || null, r.panel_interaction_id || null, metaJson, r.cheers || 0, r.created_at
      );
    }
  }

  function validatePayload(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      throw new CommunityError('INVALID_PAYLOAD', 'Submission must be a JSON object.');
    }
    const displayName = sanitizeDisplayName(input.displayName);
    const flairBadge = sanitizeFlairBadge(input.flairBadge);
    const flairTitle = sanitizeFlairTitle(input.flairTitle);
    const editToken = typeof input.editToken === 'string' && /^[a-f0-9]{64}$/.test(input.editToken)
      ? input.editToken
      : null;
    const passcode = normalizePasscode(input.passcode);

    const charRows = [];
    if (input.assignments !== undefined) {
      if (!input.assignments || typeof input.assignments !== 'object' || Array.isArray(input.assignments)) {
        throw new CommunityError('INVALID_ASSIGNMENTS', 'Character assignments must be an object.');
      }
      const tierOrders = input.tierOrders && typeof input.tierOrders === 'object' ? input.tierOrders : {};
      let sPlusCount = 0;
      for (const [rawId, tier] of Object.entries(input.assignments)) {
        if (!/^(0|[1-9]\d*)$/.test(rawId)) continue;
        const id = Number(rawId);
        if (validCharacterIds && !validCharacterIds.has(id)) {
          throw new CommunityError('INVALID_CHARACTER', `Unknown character ID: ${rawId}`);
        }
        if (!VALID_TIERS.has(tier)) {
          throw new CommunityError('INVALID_TIER', `Invalid tier value: ${tier}`);
        }
        if (tier === 'S+') {
          sPlusCount++;
          if (sPlusCount > 1) {
            throw new CommunityError('SPLUS_LIMIT', 'Only one character can hold the exclusive S+ Pirate King tier.');
          }
        }
        const orderArr = Array.isArray(tierOrders[tier]) ? tierOrders[tier] : [];
        const idx = orderArr.indexOf(id);
        charRows.push({ id, tier, rankInTier: idx >= 0 ? idx : null });
      }
    }

    const arcRows = [];
    if (input.arcAssignments !== undefined) {
      if (!input.arcAssignments || typeof input.arcAssignments !== 'object' || Array.isArray(input.arcAssignments)) {
        throw new CommunityError('INVALID_ARC_ASSIGNMENTS', 'Arc assignments must be an object.');
      }
      const arcOrders = input.arcTierOrders && typeof input.arcTierOrders === 'object' ? input.arcTierOrders : {};
      for (const [arcId, tier] of Object.entries(input.arcAssignments)) {
        if (validArcIds && !validArcIds.has(arcId)) {
          throw new CommunityError('INVALID_ARC', `Unknown arc ID: ${arcId}`);
        }
        if (!VALID_ARC_TIERS.has(tier)) {
          throw new CommunityError('INVALID_TIER', `Invalid arc tier value: ${tier}`);
        }
        const orderArr = Array.isArray(arcOrders[tier]) ? arcOrders[tier] : [];
        const idx = orderArr.indexOf(arcId);
        arcRows.push({ id: arcId, tier, rankInTier: idx >= 0 ? idx : null });
      }
    }

    if (charRows.length === 0 && arcRows.length === 0) {
      throw new CommunityError('EMPTY_SUBMISSION', 'Rank at least one character or story arc before publishing.');
    }

    return { displayName, flairBadge, flairTitle, editToken, passcode, charRows, arcRows };
  }

  function submitRanking(input) {
    const { displayName, flairBadge, flairTitle, editToken, passcode, charRows, arcRows } = validatePayload(input);
    const now = new Date().toISOString();

    let submissionId = null;
    let finalToken = editToken;
    let finalPasscode = passcode;
    let existingHasPasscode = false;
    let updated = false;

    if (editToken) {
      const existing = db
        .prepare('SELECT id, passcode_hash FROM submissions WHERE edit_token_hash = ?')
        .get(hashToken(editToken));
      if (existing) {
        submissionId = existing.id;
        existingHasPasscode = Boolean(existing.passcode_hash);
        updated = true;
      }
    }

    if (!submissionId && passcode) {
      const existing = db
        .prepare('SELECT id, passcode_hash FROM submissions WHERE passcode_hash = ?')
        .get(hashToken(passcode));
      if (existing) {
        submissionId = existing.id;
        existingHasPasscode = true;
        updated = true;
      }
    }

    if (!submissionId) {
      submissionId = randomUUID();
      finalToken = randomBytes(32).toString('hex');
      finalPasscode = generatePasscode();
    } else if (!existingHasPasscode) {
      finalPasscode = generatePasscode();
    }

    const tokenHash = finalToken ? hashToken(finalToken) : null;
    const passcodeHash = finalPasscode ? hashToken(finalPasscode) : null;
    db.exec('BEGIN IMMEDIATE');
    try {
      if (updated) {
        if (!existingHasPasscode && passcodeHash) {
          db.prepare(
            'UPDATE submissions SET display_name = ?, flair_badge = ?, flair_title = ?, character_count = ?, arc_count = ?, passcode_hash = ?, updated_at = ? WHERE id = ?'
          ).run(displayName, flairBadge, flairTitle, charRows.length, arcRows.length, passcodeHash, now, submissionId);
        } else {
          db.prepare(
            'UPDATE submissions SET display_name = ?, flair_badge = ?, flair_title = ?, character_count = ?, arc_count = ?, updated_at = ? WHERE id = ?'
          ).run(displayName, flairBadge, flairTitle, charRows.length, arcRows.length, now, submissionId);
        }
        db.prepare('DELETE FROM character_votes WHERE submission_id = ?').run(submissionId);
        db.prepare('DELETE FROM arc_votes WHERE submission_id = ?').run(submissionId);
      } else {
        db.prepare(
          'INSERT INTO submissions (id, edit_token_hash, passcode_hash, display_name, flair_badge, flair_title, character_count, arc_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        ).run(submissionId, tokenHash, passcodeHash, displayName, flairBadge, flairTitle, charRows.length, arcRows.length, now, now);
      }

      const insChar = db.prepare(
        'INSERT INTO character_votes (submission_id, character_id, tier, rank_in_tier) VALUES (?, ?, ?, ?)'
      );
      for (const row of charRows) insChar.run(submissionId, row.id, row.tier, row.rankInTier);

      const insArc = db.prepare(
        'INSERT INTO arc_votes (submission_id, arc_id, tier, rank_in_tier) VALUES (?, ?, ?, ?)'
      );
      for (const row of arcRows) insArc.run(submissionId, row.id, row.tier, row.rankInTier);

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      submissionId,
      editToken: finalToken || undefined,
      passcode: finalPasscode || undefined,
      displayName,
      flairBadge,
      flairTitle,
      characterCount: charRows.length,
      arcCount: arcRows.length,
      updated,
      updatedAt: now
    };
  }

  function restoreByPasscode(rawCode) {
    const passcode = normalizePasscode(rawCode);
    const legacyHex = !passcode && typeof rawCode === 'string' && /^[a-f0-9]{64}$/.test(rawCode.trim())
      ? rawCode.trim()
      : null;
    if (!passcode && !legacyHex) {
      throw new CommunityError('INVALID_PASSCODE', 'Enter a valid Crew Passcode (format: OP-XXXX-XXXX-XXXX-XXXX).', 400);
    }
    const row = passcode
      ? db.prepare('SELECT id, display_name, flair_badge, flair_title, character_count, arc_count, passcode_hash, updated_at FROM submissions WHERE passcode_hash = ?').get(hashToken(passcode))
      : db.prepare('SELECT id, display_name, flair_badge, flair_title, character_count, arc_count, passcode_hash, updated_at FROM submissions WHERE edit_token_hash = ?').get(hashToken(legacyHex));
    if (!row) {
      throw new CommunityError('NOT_FOUND', 'No saved crew logbook matched that passcode. Double-check the characters and try again.', 404);
    }
    let finalPasscode = passcode;
    if (!finalPasscode && !row.passcode_hash) {
      finalPasscode = generatePasscode();
      db.prepare('UPDATE submissions SET passcode_hash = ? WHERE id = ?').run(hashToken(finalPasscode), row.id);
    }
    const charVotes = db
      .prepare('SELECT character_id, tier, rank_in_tier FROM character_votes WHERE submission_id = ?')
      .all(row.id);
    const arcVotes = db
      .prepare('SELECT arc_id, tier, rank_in_tier FROM arc_votes WHERE submission_id = ?')
      .all(row.id);

    const assignments = {};
    for (const v of charVotes) assignments[v.character_id] = v.tier;
    const arcAssignments = {};
    for (const v of arcVotes) arcAssignments[v.arc_id] = v.tier;

    return {
      submissionId: row.id,
      displayName: row.display_name,
      flairBadge: row.flair_badge || '',
      flairTitle: row.flair_title || '',
      passcode: finalPasscode || undefined,
      editToken: legacyHex || undefined,
      characterCount: row.character_count,
      arcCount: row.arc_count,
      updatedAt: row.updated_at,
      assignments,
      tierOrders: buildOrderedMap(charVotes, 'character_id'),
      arcAssignments,
      arcTierOrders: buildOrderedMap(arcVotes, 'arc_id')
    };
  }

  function deleteSubmission(editToken, rawPasscode) {
    const validHex = typeof editToken === 'string' && /^[a-f0-9]{64}$/.test(editToken) ? editToken : null;
    const validPass = normalizePasscode(rawPasscode);
    if (!validHex && !validPass) {
      throw new CommunityError('INVALID_TOKEN', 'A valid submission token or Crew Passcode is required.', 400);
    }
    const res = validHex
      ? db.prepare('DELETE FROM submissions WHERE edit_token_hash = ?').run(hashToken(validHex))
      : db.prepare('DELETE FROM submissions WHERE passcode_hash = ?').run(hashToken(validPass));
    return { deleted: res.changes > 0 };
  }

  function aggregateVotes(rows, idKey) {
    const byItem = new Map();
    for (const row of rows) {
      const id = row[idKey];
      let acc = byItem.get(id);
      if (!acc) {
        acc = {
          id,
          voteCount: 0,
          dontCareCount: 0,
          sum: 0,
          sumSq: 0,
          tierCounts: { 'S+': 0, S: 0, A: 0, B: 0, C: 0, D: 0, F: 0, '?': 0 }
        };
        byItem.set(id, acc);
      }
      acc.tierCounts[row.tier] = (acc.tierCounts[row.tier] || 0) + 1;
      const sc = TIER_SCORE[row.tier];
      if (sc !== undefined) {
        acc.voteCount++;
        acc.sum += sc;
        acc.sumSq += sc * sc;
      } else if (row.tier === '?') {
        acc.dontCareCount++;
      }
    }

    const totalRankedVotes = [...byItem.values()].reduce((s, a) => s + a.voteCount, 0);
    const totalScoreSum = [...byItem.values()].reduce((s, a) => s + a.sum, 0);
    const globalMean = totalRankedVotes > 0 ? totalScoreSum / totalRankedVotes : 3.5;
    const smoothingM = 2;

    const list = [];
    for (const acc of byItem.values()) {
      if (acc.voteCount === 0 && acc.dontCareCount === 0) continue;
      const avgScore = acc.voteCount > 0 ? acc.sum / acc.voteCount : 0;
      const variance = acc.voteCount > 1 ? Math.max(0, acc.sumSq / acc.voteCount - avgScore * avgScore) : 0;
      const stdDev = Math.sqrt(variance);
      const bayesianScore = acc.voteCount > 0
        ? (acc.voteCount * avgScore + smoothingM * globalMean) / (acc.voteCount + smoothingM)
        : 0;
      list.push({
        id: acc.id,
        voteCount: acc.voteCount,
        dontCareCount: acc.dontCareCount,
        avgScore: Number(avgScore.toFixed(3)),
        bayesianScore: Number(bayesianScore.toFixed(3)),
        stdDev: Number(stdDev.toFixed(3)),
        consensusTier: acc.voteCount > 0 ? scoreToTier(avgScore) : '?',
        sTierRate: acc.voteCount > 0 ? Number(((acc.tierCounts['S+'] + acc.tierCounts.S) / acc.voteCount).toFixed(3)) : 0,
        sPlusCount: acc.tierCounts['S+'] || 0,
        tierCounts: acc.tierCounts
      });
    }

    list.sort((a, b) =>
      b.bayesianScore - a.bayesianScore ||
      b.avgScore - a.avgScore ||
      b.voteCount - a.voteCount ||
      String(a.id).localeCompare(String(b.id))
    );
    return list;
  }

  function getAggregate() {
    const submissions = db
      .prepare('SELECT id, display_name, flair_badge, flair_title, jolly_roger_url, character_count, arc_count, updated_at FROM submissions ORDER BY updated_at DESC')
      .all();
    const charVotes = db.prepare('SELECT submission_id, character_id, tier FROM character_votes').all();
    const arcVotes = db.prepare('SELECT arc_id, tier FROM arc_votes').all();

    const characters = aggregateVotes(charVotes, 'character_id');
    const arcs = aggregateVotes(arcVotes, 'arc_id');

    const subById = new Map(submissions.map(s => [s.id, s]));
    const subStats = new Map();
    const subVoteMap = new Map();
    for (const s of submissions) {
      subStats.set(s.id, {
        tierCounts: { 'S+': 0, S: 0, A: 0, B: 0, C: 0, D: 0, F: 0 },
        sum: 0,
        count: 0,
        devSum: 0,
        devCount: 0
      });
      subVoteMap.set(s.id, new Map());
    }

    const votesByChar = new Map();
    const sPlusCrowns = [];
    for (const v of charVotes) {
      const sub = subById.get(v.submission_id);
      if (v.tier === 'S+' && sub) {
        sPlusCrowns.push({
          submissionId: sub.id,
          displayName: sub.display_name,
          flairBadge: sub.flair_badge || '',
          flairTitle: sub.flair_title || '',
          characterId: v.character_id
        });
      }
      const sc = TIER_SCORE[v.tier];
      if (sc === undefined) continue;
      const st = subStats.get(v.submission_id);
      if (st) {
        st.tierCounts[v.tier] = (st.tierCounts[v.tier] || 0) + 1;
        st.sum += sc;
        st.count += 1;
        subVoteMap.get(v.submission_id).set(v.character_id, sc);
      }
      let list = votesByChar.get(v.character_id);
      if (!list) { list = []; votesByChar.set(v.character_id, list); }
      list.push({ submissionId: v.submission_id, tier: v.tier, score: sc });
    }

    // Crew-wide Biggest Hot Takes + per-ranker contrarian deviation score
    const crewHotTakes = [];
    for (const [characterId, vlist] of votesByChar.entries()) {
      if (vlist.length < 2) continue;
      const totalSum = vlist.reduce((s, x) => s + x.score, 0);
      let best = null;
      for (const item of vlist) {
        const othersAvg = (totalSum - item.score) / (vlist.length - 1);
        const diff = item.score - othersAvg;
        const st = subStats.get(item.submissionId);
        if (st) {
          st.devSum += Math.abs(diff);
          st.devCount += 1;
        }
        if (Math.abs(diff) >= 1.25 && (!best || Math.abs(diff) > Math.abs(best.diff) || (Math.abs(diff) === Math.abs(best.diff) && diff > best.diff))) {
          const sub = subById.get(item.submissionId);
          if (!sub) continue;
          best = {
            characterId,
            submissionId: sub.id,
            displayName: sub.display_name,
            flairBadge: sub.flair_badge || '',
            flairTitle: sub.flair_title || '',
            tier: item.tier,
            othersAvg: Number(othersAvg.toFixed(2)),
            othersTier: scoreToTier(othersAvg),
            diff: Number(diff.toFixed(2)),
            totalVotes: vlist.length
          };
        }
      }
      if (best) crewHotTakes.push(best);
    }
    crewHotTakes.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff) || b.totalVotes - a.totalVotes);

    const enrichedContributors = submissions.slice(0, 50).map(s => {
      const st = subStats.get(s.id);
      const avgScore = st && st.count > 0 ? Number((st.sum / st.count).toFixed(2)) : null;
      const contrarianScore = st && st.devCount > 0 ? Number((st.devSum / st.devCount).toFixed(2)) : null;
      return {
        id: s.id,
        displayName: s.display_name,
        flairBadge: s.flair_badge || '',
        flairTitle: s.flair_title || '',
        jollyRogerUrl: s.jolly_roger_url ? `/api/community/jolly-roger/${s.id}/image?v=${encodeURIComponent(s.updated_at || '1')}` : null,
        characterCount: s.character_count,
        arcCount: s.arc_count,
        updatedAt: s.updated_at,
        avgScore,
        avgTier: avgScore !== null ? scoreToTier(avgScore) : null,
        tierCounts: st ? st.tierCounts : { 'S+': 0, S: 0, A: 0, B: 0, C: 0, D: 0, F: 0 },
        contrarianScore,
        sharedWithCrewCount: st ? st.devCount : 0
      };
    });

    // Pairwise Crew Chemistry across top 40 active contributors
    const activeSubs = enrichedContributors.slice(0, 40).filter(c => (subVoteMap.get(c.id)?.size || 0) >= 2);
    const rawPairs = [];
    for (let i = 0; i < activeSubs.length; i++) {
      const a = activeSubs[i];
      const mapA = subVoteMap.get(a.id);
      for (let j = i + 1; j < activeSubs.length; j++) {
        const b = activeSubs[j];
        if (a.displayName.trim().toLowerCase() === b.displayName.trim().toLowerCase()) continue;
        const mapB = subVoteMap.get(b.id);
        const [smaller, larger] = mapA.size <= mapB.size ? [mapA, mapB] : [mapB, mapA];
        let shared = 0;
        let diffSum = 0;
        let exactMatches = 0;
        for (const [cid, sc1] of smaller.entries()) {
          const sc2 = larger.get(cid);
          if (sc2 === undefined) continue;
          shared += 1;
          const d = Math.abs(sc1 - sc2);
          diffSum += d;
          if (d === 0) exactMatches += 1;
        }
        if (shared >= 2) {
          const avgDiff = diffSum / shared;
          const compatibilityPct = Math.max(0, Math.min(100, Math.round((1 - avgDiff / 5) * 100)));
          rawPairs.push({
            aId: a.id,
            aName: a.displayName,
            aFlairBadge: a.flairBadge,
            aFlairTitle: a.flairTitle,
            bId: b.id,
            bName: b.displayName,
            bFlairBadge: b.flairBadge,
            bFlairTitle: b.flairTitle,
            shared,
            exactMatches,
            avgDiff: Number(avgDiff.toFixed(2)),
            compatibilityPct
          });
        }
      }
    }
    const minSharedForPair = rawPairs.some(p => p.shared >= 20)
      ? 20
      : rawPairs.some(p => p.shared >= 5)
        ? 5
        : 2;
    const crewPairs = rawPairs
      .filter(p => p.shared >= minSharedForPair)
      .sort((a, b) => b.compatibilityPct - a.compatibilityPct || b.shared - a.shared);

    // Crew Superlatives
    const minCharsForAvg = enrichedContributors.some(c => c.characterCount >= 5) ? 5 : 1;
    const avgPool = enrichedContributors.filter(c => c.avgScore !== null && c.characterCount >= minCharsForAvg);
    const generousCaptain = avgPool.length
      ? [...avgPool].sort((a, b) => b.avgScore - a.avgScore || b.characterCount - a.characterCount)[0]
      : null;
    const harshCandidates = avgPool.filter(c => !generousCaptain || c.id !== generousCaptain.id);
    const harshCritic = harshCandidates.length
      ? [...harshCandidates].sort((a, b) => a.avgScore - b.avgScore || b.characterCount - a.characterCount)[0]
      : null;
    const minSharedForContrarian = enrichedContributors.some(c => c.sharedWithCrewCount >= 5) ? 5 : 2;
    const contrarianPool = enrichedContributors.filter(c => c.contrarianScore !== null && c.sharedWithCrewCount >= minSharedForContrarian);
    const mostContrarian = contrarianPool.length
      ? [...contrarianPool].sort((a, b) => b.contrarianScore - a.contrarianScore || b.sharedWithCrewCount - a.sharedWithCrewCount)[0]
      : null;

    const closestNakama = crewPairs.length ? crewPairs[0] : null;
    const swornRivals = crewPairs.length >= 2
      ? [...crewPairs].sort((a, b) => a.compatibilityPct - b.compatibilityPct || b.shared - a.shared)[0]
      : null;

    const unanimousPicks = characters
      .filter(c => c.voteCount >= 2 && c.stdDev <= 0.65)
      .sort((a, b) => a.stdDev - b.stdDev || b.avgScore - a.avgScore || b.voteCount - a.voteCount)
      .slice(0, 8);
    const civilWars = characters
      .filter(c => c.voteCount >= 2 && c.stdDev > 0)
      .sort((a, b) => b.stdDev - a.stdDev || b.voteCount - a.voteCount)
      .slice(0, 8);

    return {
      stats: {
        totalSubmissions: submissions.length,
        totalCharacterVotes: charVotes.length,
        totalArcVotes: arcVotes.length,
        uniqueCharactersRanked: characters.length,
        uniqueArcsRanked: arcs.length
      },
      contributors: enrichedContributors,
      crewPairs: crewPairs.slice(0, 24),
      superlatives: {
        closestNakama,
        swornRivals,
        generousCaptain: generousCaptain ? { id: generousCaptain.id, displayName: generousCaptain.displayName, flairBadge: generousCaptain.flairBadge, flairTitle: generousCaptain.flairTitle, avgScore: generousCaptain.avgScore, avgTier: generousCaptain.avgTier, characterCount: generousCaptain.characterCount } : null,
        harshCritic: harshCritic ? { id: harshCritic.id, displayName: harshCritic.displayName, flairBadge: harshCritic.flairBadge, flairTitle: harshCritic.flairTitle, avgScore: harshCritic.avgScore, avgTier: harshCritic.avgTier, characterCount: harshCritic.characterCount } : null,
        mostContrarian: mostContrarian ? { id: mostContrarian.id, displayName: mostContrarian.displayName, flairBadge: mostContrarian.flairBadge, flairTitle: mostContrarian.flairTitle, contrarianScore: mostContrarian.contrarianScore, sharedWithCrewCount: mostContrarian.sharedWithCrewCount } : null
      },
      unanimousPicks,
      civilWars,
      sPlusCrowns: sPlusCrowns.slice(0, 24),
      crewHotTakes: crewHotTakes.slice(0, 18),
      characters,
      arcs
    };
  }

  function getSubmission(submissionId) {
    if (typeof submissionId !== 'string' || !/^[a-f0-9-]{36}$/i.test(submissionId)) {
      throw new CommunityError('INVALID_ID', 'Invalid ranker ID.', 400);
    }
    const row = db
      .prepare('SELECT id, display_name, flair_badge, flair_title, jolly_roger_url, character_count, arc_count, updated_at FROM submissions WHERE id = ?')
      .get(submissionId);
    if (!row) {
      throw new CommunityError('NOT_FOUND', 'Ranker submission not found.', 404);
    }
    const charVotes = db
      .prepare('SELECT character_id, tier, rank_in_tier FROM character_votes WHERE submission_id = ?')
      .all(submissionId);
    const arcVotes = db
      .prepare('SELECT arc_id, tier, rank_in_tier FROM arc_votes WHERE submission_id = ?')
      .all(submissionId);

    const assignments = {};
    for (const v of charVotes) assignments[v.character_id] = v.tier;
    const arcAssignments = {};
    for (const v of arcVotes) arcAssignments[v.arc_id] = v.tier;

    return {
      id: row.id,
      displayName: row.display_name,
      flairBadge: row.flair_badge || '',
      flairTitle: row.flair_title || '',
      jollyRogerUrl: row.jolly_roger_url ? `/api/community/jolly-roger/${row.id}/image?v=${encodeURIComponent(row.updated_at || '1')}` : null,
      characterCount: row.character_count,
      arcCount: row.arc_count,
      updatedAt: row.updated_at,
      assignments,
      arcAssignments
    };
  }

  function decodeDataUrl(dataUrl) {
    if (typeof dataUrl !== 'string') return null;
    const m = dataUrl.match(/^data:(image\/(?:png|webp|jpeg));base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return null;
    return { mimeType: m[1], buffer: Buffer.from(m[2], 'base64') };
  }

  function setJollyRoger({ editToken, passcode, dataUrl } = {}) {
    const validHex = typeof editToken === 'string' && /^[a-f0-9]{64}$/.test(editToken) ? editToken : null;
    const validPass = normalizePasscode(passcode);
    if (!validHex && !validPass) {
      throw new CommunityError('INVALID_TOKEN', 'Sync your rankings first (or provide a Crew Passcode) to attach a Jolly Roger to your profile.', 400);
    }
    if (typeof dataUrl !== 'string' || !/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > 6_000_000) {
      throw new CommunityError('INVALID_IMAGE', 'Invalid Jolly Roger image payload.', 400);
    }
    const row = validPass
      ? db.prepare('SELECT id FROM submissions WHERE passcode_hash = ?').get(hashToken(validPass))
      : db.prepare('SELECT id FROM submissions WHERE edit_token_hash = ?').get(hashToken(validHex));
    if (!row) {
      throw new CommunityError('NOT_FOUND', 'No synced crew profile matched your token. Sync once first!', 404);
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE submissions SET jolly_roger_url = ?, updated_at = ? WHERE id = ?').run(dataUrl, now, row.id);
    return {
      submissionId: row.id,
      jollyRogerUrl: `/api/community/jolly-roger/${row.id}/image?v=${encodeURIComponent(now)}`,
      updatedAt: now
    };
  }

  function getJollyRogerImage(submissionId) {
    if (typeof submissionId !== 'string' || !/^[a-f0-9-]{36}$/i.test(submissionId)) return null;
    const row = db.prepare('SELECT jolly_roger_url FROM submissions WHERE id = ?').get(submissionId);
    if (!row?.jolly_roger_url) return null;
    return decodeDataUrl(row.jolly_roger_url);
  }

  function parsePages(row) {
    let pages = [];
    if (row?.pages_json) {
      try {
        const parsed = JSON.parse(row.pages_json);
        if (Array.isArray(parsed)) pages = parsed.filter(p => p && typeof p.dataUrl === 'string');
      } catch {}
    }
    if (!pages.length && typeof row?.panel_data_url === 'string' && row.panel_data_url) {
      pages = [{
        style: row.panel_style || 'manga',
        styleLabel: row.panel_style || 'manga',
        imageSize: row.panel_style === 'manga4k' ? '4K' : '2K',
        interactionId: row.panel_interaction_id || null,
        dataUrl: row.panel_data_url
      }];
    }
    return pages;
  }

  function saveBattle(record) {
    if (!record || typeof record !== 'object') {
      throw new CommunityError('INVALID_BATTLE', 'Invalid battle payload.', 400);
    }
    const id = randomUUID();
    const now = new Date().toISOString();
    const cleanStr = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const cleanList = v => JSON.stringify(Array.isArray(v) ? v.slice(0, 10).map(s => String(s).slice(0, 1200)) : []);
    const panelUrl = typeof record.panelDataUrl === 'string' && /^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(record.panelDataUrl) && record.panelDataUrl.length <= 22_000_000
      ? record.panelDataUrl
      : null;

    const initialPages = panelUrl
      ? [{
          style: cleanStr(record.panelStyle, 40) || 'manga',
          styleLabel: cleanStr(record.panelStyle, 40) || 'manga',
          imageSize: '2K',
          interactionId: null,
          dataUrl: panelUrl
        }]
      : [];
    const initialPagesJson = initialPages.length ? JSON.stringify(initialPages) : null;
    const initialMetaJson = JSON.stringify(buildPagesMeta(initialPages));

    const cleanLeftName = cleanStr(record.leftName, 80) || 'Fighter 1';
    const cleanRightName = cleanStr(record.rightName, 80) || 'Fighter 2';
    const cleanLeftPartnerId = Number.isInteger(record.leftPartnerId) ? record.leftPartnerId : null;
    const cleanLeftPartnerName = cleanStr(record.leftPartnerName, 80) || null;
    const cleanRightPartnerId = Number.isInteger(record.rightPartnerId) ? record.rightPartnerId : null;
    const cleanRightPartnerName = cleanStr(record.rightPartnerName, 80) || null;
    const cleanStage = cleanStr(record.stage, 40) || 'neutral';
    const cleanMode = cleanStr(record.mode, 40) || 'canon';
    const cleanVerdict = cleanStr(record.verdict, 24) || 'uncertain';
    const cleanConfidence = cleanStr(record.confidence, 24) || 'medium';
    const cleanHeadline = cleanStr(record.headline, 200) || 'Grand Line Clash';
    const cleanSummary = cleanStr(record.summary, 2000) || '';
    const cleanPlayByPlay = cleanList(record.playByPlay);
    const cleanReasoning = cleanList(record.reasoning);
    const cleanUncertainty = cleanList(record.uncertainty);
    const cleanScenePrompt = cleanStr(record.scenePrompt, 1000) || '';
    const cleanPanelStyle = cleanStr(record.panelStyle, 40) || null;

    db.prepare(`
      INSERT INTO battle_archive (
        id, left_id, right_id, left_name, right_name,
        left_partner_id, left_partner_name, right_partner_id, right_partner_name,
        stage, mode, verdict, confidence, headline, summary,
        play_by_play_json, reasoning_json, uncertainty_json, scene_prompt,
        panel_style, panel_data_url, pages_json, pages_meta_json, cheers, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?, 0, ?)
    `).run(
      id,
      Number(record.leftId) || 0,
      Number(record.rightId) || 0,
      cleanLeftName,
      cleanRightName,
      cleanLeftPartnerId,
      cleanLeftPartnerName,
      cleanRightPartnerId,
      cleanRightPartnerName,
      cleanStage,
      cleanMode,
      cleanVerdict,
      cleanConfidence,
      cleanHeadline,
      cleanSummary,
      cleanPlayByPlay,
      cleanReasoning,
      cleanUncertainty,
      cleanScenePrompt,
      cleanPanelStyle,
      initialPagesJson,
      initialMetaJson,
      now
    );

    upsertBattleMetaStmt.run(
      id,
      Number(record.leftId) || 0,
      Number(record.rightId) || 0,
      cleanLeftName,
      cleanRightName,
      cleanLeftPartnerId,
      cleanLeftPartnerName,
      cleanRightPartnerId,
      cleanRightPartnerName,
      cleanStage,
      cleanMode,
      cleanVerdict,
      cleanConfidence,
      cleanHeadline,
      cleanSummary,
      cleanPlayByPlay,
      cleanReasoning,
      cleanUncertainty,
      cleanScenePrompt,
      cleanPanelStyle,
      null,
      initialMetaJson,
      0,
      now
    );

    return { id, createdAt: now };
  }

  function attachBattlePanel(battleId, { style = 'manga', styleLabel = '', imageSize = '2K', dataUrl = null, interactionId = null, pageIndex = 0 } = {}) {
    if (typeof battleId !== 'string' || !/^[a-f0-9-]{36}$/i.test(battleId)) return { updated: false };
    if (typeof dataUrl !== 'string' || !/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > 22_000_000) {
      return { updated: false };
    }
    const row = db.prepare('SELECT panel_style, panel_data_url, panel_interaction_id, pages_json FROM battle_archive WHERE id = ?').get(battleId);
    if (!row) return { updated: false };
    const cleanInteractionId = typeof interactionId === 'string' && interactionId.trim() ? interactionId.trim().slice(0, 240) : null;
    const pages = parsePages(row);
    const idx = Math.max(0, Math.min(3, Number.isInteger(pageIndex) ? pageIndex : 0));
    const entry = {
      style: String(style).slice(0, 40),
      styleLabel: String(styleLabel || style).slice(0, 80),
      imageSize: String(imageSize || '2K').slice(0, 12),
      interactionId: cleanInteractionId || pages[idx]?.interactionId || null,
      dataUrl
    };
    pages[idx] = entry;
    const compactPages = pages.filter(Boolean).slice(0, 4);
    const firstPage = compactPages[0] || entry;
    const latestInteraction = cleanInteractionId || compactPages[compactPages.length - 1]?.interactionId || row.panel_interaction_id || null;
    const nextMetaJson = JSON.stringify(buildPagesMeta(compactPages));
    const res = db
      .prepare('UPDATE battle_archive SET panel_style = ?, panel_data_url = NULL, panel_interaction_id = ?, pages_json = ?, pages_meta_json = ? WHERE id = ?')
      .run(firstPage.style, latestInteraction, JSON.stringify(compactPages), nextMetaJson, battleId);
    db.prepare('UPDATE battle_archive_meta SET panel_style = ?, panel_interaction_id = ?, pages_meta_json = ? WHERE id = ?')
      .run(firstPage.style, latestInteraction, nextMetaJson, battleId);
    return { updated: res.changes > 0, pageCount: compactPages.length };
  }

  function attachBattlePages(battleId, pagesInput = []) {
    if (typeof battleId !== 'string' || !/^[a-f0-9-]{36}$/i.test(battleId)) return { updated: false };
    if (!Array.isArray(pagesInput) || !pagesInput.length) return { updated: false };
    const row = db.prepare('SELECT id FROM battle_archive WHERE id = ?').get(battleId);
    if (!row) return { updated: false };
    const cleanPages = [];
    for (const raw of pagesInput.slice(0, 4)) {
      if (
        typeof raw?.dataUrl !== 'string' ||
        !/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(raw.dataUrl) ||
        raw.dataUrl.length > 22_000_000
      ) {
        continue;
      }
      cleanPages.push({
        style: String(raw.style || 'chapter6').slice(0, 40),
        styleLabel: String(raw.styleLabel || raw.pageRange || 'Manga Spread').slice(0, 80),
        imageSize: String(raw.imageSize || '4K').slice(0, 12),
        interactionId: typeof raw.interactionId === 'string' && raw.interactionId.trim() ? raw.interactionId.trim().slice(0, 240) : null,
        dataUrl: raw.dataUrl
      });
    }
    if (!cleanPages.length) return { updated: false };
    const first = cleanPages[0];
    const latestInteraction = cleanPages[cleanPages.length - 1]?.interactionId || first.interactionId || null;
    const nextMetaJson = JSON.stringify(buildPagesMeta(cleanPages));
    const res = db
      .prepare('UPDATE battle_archive SET panel_style = ?, panel_data_url = NULL, panel_interaction_id = ?, pages_json = ?, pages_meta_json = ? WHERE id = ?')
      .run(first.style, latestInteraction, JSON.stringify(cleanPages), nextMetaJson, battleId);
    db.prepare('UPDATE battle_archive_meta SET panel_style = ?, panel_interaction_id = ?, pages_meta_json = ? WHERE id = ?')
      .run(first.style, latestInteraction, nextMetaJson, battleId);
    return { updated: res.changes > 0, pageCount: cleanPages.length };
  }

  function appendBattlePage(battleId, { style = 'manga', styleLabel = '', imageSize = '2K', dataUrl = null, interactionId = null } = {}) {
    if (typeof battleId !== 'string' || !/^[a-f0-9-]{36}$/i.test(battleId)) return { updated: false };
    const row = db.prepare('SELECT panel_style, panel_data_url, panel_interaction_id, pages_json FROM battle_archive WHERE id = ?').get(battleId);
    if (!row) return { updated: false };
    const pages = parsePages(row);
    const nextIdx = Math.min(3, pages.length);
    return attachBattlePanel(battleId, { style, styleLabel, imageSize, dataUrl, interactionId, pageIndex: nextIdx });
  }

  function getBattleImage(battleId, pageIndex = 0) {
    if (typeof battleId !== 'string' || !/^[a-f0-9-]{36}$/i.test(battleId)) return null;
    const row = db.prepare('SELECT panel_style, panel_data_url, panel_interaction_id, pages_json FROM battle_archive WHERE id = ?').get(battleId);
    if (!row) return null;
    const pages = parsePages(row);
    const idx = Math.max(0, Math.min(Math.max(0, pages.length - 1), Number(pageIndex) || 0));
    const target = pages[idx];
    if (!target?.dataUrl) return null;
    return decodeDataUrl(target.dataUrl);
  }

  function listBattles(limit = null, { includeInlineData = true } = {}) {
    const numLimit = Number(limit);
    const hasLimit = Number.isInteger(numLimit) && numLimit > 0;
    const rows = includeInlineData
      ? (hasLimit
          ? db.prepare('SELECT * FROM battle_archive ORDER BY created_at DESC LIMIT ?').all(numLimit)
          : db.prepare('SELECT * FROM battle_archive ORDER BY created_at DESC').all())
      : (hasLimit
          ? db.prepare(`
              SELECT id, left_id, right_id, left_name, right_name,
                     left_partner_id, left_partner_name, right_partner_id, right_partner_name,
                     stage, mode, verdict, confidence, headline, summary,
                     play_by_play_json, reasoning_json, uncertainty_json, scene_prompt,
                     panel_style, panel_interaction_id, pages_meta_json, cheers, created_at
              FROM battle_archive_meta ORDER BY created_at DESC LIMIT ?
            `).all(numLimit)
          : db.prepare(`
              SELECT id, left_id, right_id, left_name, right_name,
                     left_partner_id, left_partner_name, right_partner_id, right_partner_name,
                     stage, mode, verdict, confidence, headline, summary,
                     play_by_play_json, reasoning_json, uncertainty_json, scene_prompt,
                     panel_style, panel_interaction_id, pages_meta_json, cheers, created_at
              FROM battle_archive_meta ORDER BY created_at DESC
            `).all());
    const parseArr = s => {
      try { const a = JSON.parse(s); return Array.isArray(a) ? a : []; } catch { return []; }
    };
    return rows.map(r => {
      let pages = [];
      let rawMeta = [];
      if (includeInlineData) {
        pages = parsePages(r);
        rawMeta = buildPagesMeta(pages);
      } else {
        rawMeta = parseArr(r.pages_meta_json);
      }
      const rev = r.panel_interaction_id ? r.panel_interaction_id.slice(-10) : String(rawMeta.length || 0);
      const pageMeta = rawMeta.map((p, i) => ({
        index: i,
        style: p.style || r.panel_style || 'manga',
        styleLabel: p.styleLabel || p.style || 'Manga Spread',
        imageSize: p.imageSize || '2K',
        interactionId: p.interactionId || null,
        url: `/api/gemini-battle/archive/${r.id}/image?page=${i}&v=${encodeURIComponent(rev + '-' + (p.byteLen || 0))}`
      }));
      return {
        id: r.id,
        leftId: r.left_id,
        rightId: r.right_id,
        leftName: r.left_name,
        rightName: r.right_name,
        leftPartnerId: Number.isInteger(r.left_partner_id) ? r.left_partner_id : null,
        leftPartnerName: r.left_partner_name || null,
        rightPartnerId: Number.isInteger(r.right_partner_id) ? r.right_partner_id : null,
        rightPartnerName: r.right_partner_name || null,
        stage: r.stage,
        mode: r.mode,
        verdict: r.verdict,
        confidence: r.confidence,
        headline: r.headline,
        summary: r.summary,
        playByPlay: parseArr(r.play_by_play_json),
        reasoning: parseArr(r.reasoning_json),
        uncertainty: parseArr(r.uncertainty_json),
        scenePrompt: r.scene_prompt,
        panelStyle: r.panel_style,
        hasPanel: pageMeta.length > 0,
        pageCount: pageMeta.length,
        panelUrl: pageMeta[0]?.url || null,
        pages: pageMeta,
        panelDataUrl: includeInlineData ? (pages[0]?.dataUrl || r.panel_data_url || null) : null,
        panelInteractionId: r.panel_interaction_id || pageMeta[pageMeta.length - 1]?.interactionId || null,
        cheers: r.cheers,
        createdAt: r.created_at
      };
    });
  }

  function cheerBattle(battleId) {
    if (typeof battleId !== 'string' || !/^[a-f0-9-]{36}$/i.test(battleId)) {
      throw new CommunityError('INVALID_ID', 'Invalid battle ID.', 400);
    }
    const res = db.prepare('UPDATE battle_archive SET cheers = cheers + 1 WHERE id = ?').run(battleId);
    if (res.changes === 0) throw new CommunityError('NOT_FOUND', 'Battle not found.', 404);
    db.prepare('UPDATE battle_archive_meta SET cheers = cheers + 1 WHERE id = ?').run(battleId);
    const row = db.prepare('SELECT id, cheers FROM battle_archive_meta WHERE id = ?').get(battleId);
    return { id: row.id, cheers: row.cheers };
  }

  function getCharacterCutout(charId) {
    const id = Number(charId);
    if (!Number.isInteger(id) || id < 0) return null;
    const row = db
      .prepare('SELECT char_id, char_name, mime_type, data_url, source, created_at FROM character_cutouts WHERE char_id = ?')
      .get(id);
    if (!row?.data_url) return null;
    const decoded = decodeDataUrl(row.data_url);
    if (!decoded?.buffer) return null;
    return {
      charId: row.char_id,
      charName: row.char_name,
      mimeType: decoded.mimeType || row.mime_type || 'image/png',
      dataUrl: row.data_url,
      buffer: decoded.buffer,
      source: row.source,
      createdAt: row.created_at
    };
  }

  function saveCharacterCutout(charId, { charName = '', mimeType = 'image/png', dataUrl = '', source = 'nb3-v1beta' } = {}) {
    const id = Number(charId);
    if (!Number.isInteger(id) || id < 0) return { saved: false };
    if (typeof dataUrl !== 'string' || !/^data:image\/(?:png|webp|jpeg);base64,[A-Za-z0-9+/=]+$/.test(dataUrl) || dataUrl.length > 8_000_000) {
      return { saved: false };
    }
    const now = new Date().toISOString();
    db.prepare(`
      INSERT INTO character_cutouts (char_id, char_name, mime_type, data_url, source, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(char_id) DO UPDATE SET
        char_name = excluded.char_name,
        mime_type = excluded.mime_type,
        data_url = excluded.data_url,
        source = excluded.source,
        created_at = excluded.created_at
    `).run(id, String(charName || `Character #${id}`).slice(0, 120), String(mimeType || 'image/png').slice(0, 40), dataUrl, String(source || 'nb3-v1beta').slice(0, 40), now);
    return { saved: true, charId: id, url: `/api/character-cutout/${id}/image` };
  }

  function listCachedCutoutIds() {
    return db.prepare('SELECT char_id FROM character_cutouts ORDER BY char_id ASC').all().map(r => r.char_id);
  }

  const HOTNESS_KEY_RE = /^(?:c:\d{1,4}|hot:[a-z0-9-]{2,48}|custom:[a-z0-9-]{2,48})$/;
  const HOTNESS_BADGE_RE = /^[a-z0-9-]{2,36}$/;

  function upsertHotnessSubmission(payload = {}) {
    const displayName = sanitizeDisplayName(payload.displayName);
    const rawRatings = payload.ratings && typeof payload.ratings === 'object' && !Array.isArray(payload.ratings)
      ? payload.ratings
      : null;
    if (!rawRatings) {
      throw new CommunityError('INVALID_RATINGS', 'Provide a ratings map of character key to 1-10 score.', 400);
    }

    const entries = [];
    let sum = 0;
    for (const [k, rawScore] of Object.entries(rawRatings)) {
      if (typeof k !== 'string' || !HOTNESS_KEY_RE.test(k)) continue;
      const score = Number(rawScore);
      if (!Number.isInteger(score) || score < 1 || score > 10) continue;
      entries.push([k, score]);
      sum += score;
      if (entries.length >= 600) break;
    }

    if (entries.length < 1) {
      throw new CommunityError('EMPTY_RATINGS', 'Rate at least 1 character (1-10) before publishing to Crew Consensus.', 400);
    }

    const pinnedBadges = Array.isArray(payload.pinnedBadges)
      ? [...new Set(payload.pinnedBadges.filter(b => typeof b === 'string' && HOTNESS_BADGE_RE.test(b)))].slice(0, 4)
      : [];
    const topOrder = Array.isArray(payload.topOrder)
      ? [...new Set(payload.topOrder.filter(k => typeof k === 'string' && HOTNESS_KEY_RE.test(k)))].slice(0, 25)
      : [];
    const enabledPacks = Array.isArray(payload.enabledPacks)
      ? [...new Set(payload.enabledPacks.filter(p => typeof p === 'string' && HOTNESS_BADGE_RE.test(p)))].slice(0, 12)
      : [];

    const avgScore = Math.round((sum / entries.length) * 100) / 100;
    const now = new Date().toISOString();

    let editToken = typeof payload.editToken === 'string' && payload.editToken.trim().length >= 16
      ? payload.editToken.trim()
      : null;
    const suppliedPasscode = normalizePasscode(payload.passcode);
    let existing = null;
    if (editToken) {
      const tokenHash = hashToken(editToken);
      existing = db.prepare('SELECT id, passcode_hash FROM hotness_submissions WHERE edit_token_hash = ?').get(tokenHash);
    }
    if (!existing && suppliedPasscode) {
      existing = db.prepare('SELECT id, passcode_hash FROM hotness_submissions WHERE passcode_hash = ?').get(hashToken(suppliedPasscode));
    }

    let id;
    let issuedPasscode = null;
    let passcodeHash = existing ? existing.passcode_hash : null;
    if (existing) {
      id = existing.id;
      if (!editToken) editToken = randomBytes(24).toString('hex');
      if (!passcodeHash) {
        issuedPasscode = generatePasscode();
        passcodeHash = hashToken(issuedPasscode);
      } else if (suppliedPasscode) {
        issuedPasscode = suppliedPasscode;
      }
    } else {
      id = randomUUID();
      editToken = randomBytes(24).toString('hex');
      issuedPasscode = generatePasscode();
      passcodeHash = hashToken(issuedPasscode);
    }
    const tokenHash = hashToken(editToken);

    db.exec('BEGIN');
    try {
      if (existing) {
        db.prepare(`
          UPDATE hotness_submissions
          SET edit_token_hash = ?, passcode_hash = ?, display_name = ?, rated_count = ?, avg_score = ?,
              pinned_badges_json = ?, top_order_json = ?, enabled_packs_json = ?, updated_at = ?
          WHERE id = ?
        `).run(tokenHash, passcodeHash, displayName, entries.length, avgScore, JSON.stringify(pinnedBadges), JSON.stringify(topOrder), JSON.stringify(enabledPacks), now, id);
        db.prepare('DELETE FROM hotness_votes WHERE submission_id = ?').run(id);
      } else {
        db.prepare(`
          INSERT INTO hotness_submissions (
            id, edit_token_hash, passcode_hash, display_name, rated_count, avg_score,
            pinned_badges_json, top_order_json, enabled_packs_json, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(id, tokenHash, passcodeHash, displayName, entries.length, avgScore, JSON.stringify(pinnedBadges), JSON.stringify(topOrder), JSON.stringify(enabledPacks), now, now);
      }

      const ins = db.prepare('INSERT INTO hotness_votes (submission_id, entry_key, score) VALUES (?, ?, ?)');
      for (const [k, score] of entries) {
        ins.run(id, k, score);
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }

    return {
      id,
      editToken,
      passcode: issuedPasscode,
      displayName,
      ratedCount: entries.length,
      avgScore,
      pinnedBadges,
      topOrder,
      enabledPacks,
      updatedAt: now
    };
  }

  function restoreHotnessByPasscode(rawPasscode) {
    const passcode = normalizePasscode(rawPasscode);
    if (!passcode) {
      throw new CommunityError('INVALID_PASSCODE', 'Enter a valid Hotness Passcode (format: OP-XXXX-XXXX-XXXX-XXXX).', 400);
    }
    const row = db.prepare(`
      SELECT id, display_name, rated_count, avg_score, pinned_badges_json, top_order_json, enabled_packs_json, updated_at
      FROM hotness_submissions
      WHERE passcode_hash = ?
    `).get(hashToken(passcode));
    if (!row) {
      throw new CommunityError('NOT_FOUND', 'No Hotness ranking found for that passcode.', 404);
    }
    const freshEditToken = randomBytes(24).toString('hex');
    db.prepare('UPDATE hotness_submissions SET edit_token_hash = ? WHERE id = ?').run(hashToken(freshEditToken), row.id);
    const votes = db.prepare('SELECT entry_key, score FROM hotness_votes WHERE submission_id = ?').all(row.id);
    const ratings = {};
    for (const v of votes) ratings[v.entry_key] = v.score;
    const safeArr = raw => { try { const p = JSON.parse(raw || '[]'); return Array.isArray(p) ? p : []; } catch { return []; } };
    return {
      id: row.id,
      editToken: freshEditToken,
      passcode,
      displayName: row.display_name,
      ratedCount: row.rated_count,
      avgScore: row.avg_score,
      ratings,
      pinnedBadges: safeArr(row.pinned_badges_json),
      topOrder: safeArr(row.top_order_json),
      enabledPacks: safeArr(row.enabled_packs_json),
      updatedAt: row.updated_at
    };
  }

  function getHotnessSummary() {
    const subRows = db.prepare(`
      SELECT id, display_name, rated_count, avg_score, pinned_badges_json, top_order_json, created_at, updated_at
      FROM hotness_submissions
      ORDER BY updated_at DESC
    `).all();

    const voteRows = db.prepare(`
      SELECT submission_id, entry_key, score
      FROM hotness_votes
    `).all();

    const votesBySub = new Map();
    const aggMap = new Map();

    for (const row of voteRows) {
      let subRatings = votesBySub.get(row.submission_id);
      if (!subRatings) {
        subRatings = {};
        votesBySub.set(row.submission_id, subRatings);
      }
      subRatings[row.entry_key] = row.score;

      let bucket = aggMap.get(row.entry_key);
      if (!bucket) {
        bucket = { key: row.entry_key, sum: 0, sumSq: 0, votes: 0, tens: 0, min: 10, max: 1 };
        aggMap.set(row.entry_key, bucket);
      }
      bucket.sum += row.score;
      bucket.sumSq += row.score * row.score;
      bucket.votes += 1;
      if (row.score === 10) bucket.tens += 1;
      if (row.score < bucket.min) bucket.min = row.score;
      if (row.score > bucket.max) bucket.max = row.score;
    }

    const leaderboard = [];
    const byKey = {};
    for (const b of aggMap.values()) {
      const mean = b.sum / b.votes;
      const variance = Math.max(0, (b.sumSq / b.votes) - (mean * mean));
      const stddev = Math.round(Math.sqrt(variance) * 100) / 100;
      const avg = Math.round(mean * 100) / 100;
      const item = {
        key: b.key,
        avg,
        votes: b.votes,
        tens: b.tens,
        min: b.min,
        max: b.max,
        stddev
      };
      leaderboard.push(item);
      byKey[b.key] = item;
    }

    leaderboard.sort((a, b) => {
      if (b.avg !== a.avg) return b.avg - a.avg;
      if (b.votes !== a.votes) return b.votes - a.votes;
      if (b.tens !== a.tens) return b.tens - a.tens;
      return a.key.localeCompare(b.key);
    });

    const mostControversial = leaderboard
      .filter(x => x.votes >= 2 && x.stddev > 0)
      .sort((a, b) => (b.stddev - a.stddev) || (b.votes - a.votes) || (b.avg - a.avg))
      .slice(0, 12);

    const unanimousCrowns = leaderboard
      .filter(x => x.votes >= 2 && x.avg >= 9.0 && x.stddev <= 1.0)
      .sort((a, b) => (b.avg - a.avg) || (a.stddev - b.stddev) || (b.votes - a.votes))
      .slice(0, 12);

    const safeJsonArr = raw => {
      try {
        const parsed = JSON.parse(raw || '[]');
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    };

    const submissions = subRows.map(s => ({
      id: s.id,
      displayName: s.display_name,
      ratedCount: s.rated_count,
      avgScore: s.avg_score,
      pinnedBadges: safeJsonArr(s.pinned_badges_json),
      topOrder: safeJsonArr(s.top_order_json),
      ratings: votesBySub.get(s.id) || {},
      createdAt: s.created_at,
      updatedAt: s.updated_at
    }));

    return {
      submissionCount: submissions.length,
      totalVotes: voteRows.length,
      uniqueEntries: leaderboard.length,
      leaderboard,
      mostControversial,
      unanimousCrowns,
      byKey,
      submissions
    };
  }

  function deleteHotnessSubmission(submissionId, editToken) {
    if (typeof editToken !== 'string' || editToken.trim().length < 16) {
      throw new CommunityError('INVALID_TOKEN', 'Valid edit token required to remove submission.', 401);
    }
    const tokenHash = hashToken(editToken.trim());
    const row = db.prepare('SELECT id FROM hotness_submissions WHERE edit_token_hash = ?').get(tokenHash);
    if (!row) {
      throw new CommunityError('NOT_FOUND', 'Hotness submission not found for this token.', 404);
    }
    if (submissionId && submissionId !== row.id) {
      throw new CommunityError('FORBIDDEN', 'Edit token does not match this submission.', 403);
    }
    db.prepare('DELETE FROM hotness_submissions WHERE id = ?').run(row.id);
    return { deleted: true, id: row.id };
  }

  function close() {
    db.close();
  }

  return {
    submitRanking,
    restoreByPasscode,
    deleteSubmission,
    getAggregate,
    getSubmission,
    setJollyRoger,
    getJollyRogerImage,
    getCharacterCutout,
    saveCharacterCutout,
    listCachedCutoutIds,
    upsertHotnessSubmission,
    restoreHotnessByPasscode,
    getHotnessSummary,
    deleteHotnessSubmission,
    saveBattle,
    attachBattlePanel,
    attachBattlePages,
    appendBattlePage,
    getBattleImage,
    listBattles,
    cheerBattle,
    close
  };
}
