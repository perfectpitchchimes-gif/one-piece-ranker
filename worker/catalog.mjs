import data from './data/catalog.json' with { type:'json' };
export const catalogVersion=data.version;
export const catalogMetadata=data.metadata;
export function catalogCharacter(id) {
  if(!Number.isInteger(id)||!Object.hasOwn(data.characters,String(id)))return null;
  const record=data.characters[id];
  const facts=record.facts.filter(f=>f.status==='reviewed'&&['in_scope','not_applied'].includes(f.cutoffStatus)&&(data.cutoffChapter==null||f.cutoffChapter==null||f.cutoffChapter<=data.cutoffChapter));
  const ids=[...new Set(facts.flatMap(f=>f.sources))];
  return {...record,facts,sources:ids.filter(id=>data.sources[id]).map(id=>({id,...data.sources[id]}))};
}
export async function initializeCatalog(db) {
  if(await db.prepare('SELECT version FROM catalog_releases WHERE version = ?').bind(data.version).first())return;
  const rows=Object.values(data.characters), facts=rows.flatMap(r=>catalogCharacter(r.id).facts), sourceRows=Object.entries(data.sources).map(([id,s])=>({id,...s}));
  const statements=[];
  function chunks(items,sql){for(let i=0;i<items.length;i+=160)statements.push(db.prepare(sql).bind(data.version,JSON.stringify(items.slice(i,i+160))));}
  // A single atomic reference import. Release marker is last, so interrupted imports are safe to retry.
  // Bound JSON is data, never SQL. Old catalog releases and all personal-save tables are untouched.
  chunks(rows.map(({id,name,identityStatus})=>({id,name,identityStatus})),"INSERT OR IGNORE INTO catalog_characters(id,canonical_name,identity_status) SELECT json_extract(value,'$.id'),json_extract(value,'$.name'),json_extract(value,'$.identityStatus') FROM json_each(?2) WHERE ?1 IS NOT NULL");
  chunks(sourceRows,"INSERT OR IGNORE INTO catalog_sources(release,id,record_json) SELECT ?,json_extract(value,'$.id'),value FROM json_each(?)");
  chunks(facts,"INSERT OR IGNORE INTO catalog_facts(release,id,character_id,field,review_status,cutoff_status,record_json) SELECT ?,json_extract(value,'$.id'),json_extract(value,'$.characterId'),json_extract(value,'$.field'),json_extract(value,'$.status'),json_extract(value,'$.cutoffStatus'),value FROM json_each(?)");
  statements.push(db.prepare('INSERT OR IGNORE INTO catalog_releases(version,cutoff_chapter,metadata_json) VALUES (?,?,?)').bind(data.version,data.cutoffChapter,JSON.stringify(data.metadata)));
  await db.batch(statements);
}
export async function readCatalog(db,id) {
  const record=catalogCharacter(id);if(!record)return null;
  await initializeCatalog(db);
  const facts=await db.prepare("SELECT record_json FROM catalog_facts WHERE release = ? AND character_id = ? AND review_status = 'reviewed' AND cutoff_status IN ('in_scope','not_applied') ORDER BY field,id").bind(data.version,id).all();
  return {version:data.version,cutoffChapter:data.cutoffChapter,id,name:record.name,identityStatus:record.identityStatus,facts:facts.results.map(row=>JSON.parse(row.record_json)),sources:record.sources};
}
