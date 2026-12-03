import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogCharacter,catalogMetadata,catalogVersion,readCatalog} from '../worker/catalog.mjs';
import {createHostedBattle} from '../worker/index.mjs';
import {readFileSync} from 'node:fs';
test('catalog preserves roster identities and holds ambiguous entries',()=>{
 const roster=JSON.parse(readFileSync(new URL('../worker/data/data.json',import.meta.url))).roster;
 assert.equal(catalogMetadata.characters,1258);assert.equal(catalogMetadata.scope,'all_published');
 for(const r of roster){const c=catalogCharacter(r.id);assert.equal(c.name,r.name);assert.equal(c.id,r.id);}
 for(const id of [273,450,451]){assert.equal(catalogCharacter(id).facts.length,0);assert.equal(catalogCharacter(id).identityStatus,'unresolved');}
 assert.equal(catalogCharacter(99999),null);assert.equal(catalogCharacter('1'),null);
});
test('reviewed additions are sourced and in the selected database scope',()=>{
 let count=0,chars=0;
 for(let id=0;id<1258;id++){
  const c=catalogCharacter(id), additions=c.facts.filter(f=>!f.origin);if(additions.length)chars++;
  for(const f of c.facts){assert.equal(f.status,'reviewed');assert.ok(['in_scope','not_applied'].includes(f.cutoffStatus));assert.ok(f.cutoffChapter==null||Number.isInteger(f.cutoffChapter));for(const source of f.sources)assert.ok(c.sources.some(s=>s.id===source));}
  count+=additions.length;
 }
 assert.equal(count,catalogMetadata.newDatabookFacts);assert.equal(chars,catalogMetadata.databookCharacters);assert.ok(count>=108);
 assert.ok(catalogCharacter(5).facts.some(f=>f.field==='age_at_death'&&f.value===46));
 assert.equal(catalogCharacter(4).facts.find(f=>f.field==='birthday').value,'August 2');
 assert.ok(!catalogCharacter(281).facts.some(f=>f.field==='age')); // disputed source age withheld
 assert.ok(catalogCharacter(333).facts.find(f=>f.field==='favorite_food').value.includes('child')); 
});
test('catalog reference routes reject invalid ids; private access is platform-enforced',async()=>{
 const h=createHostedBattle();
 const req=(path,headers={})=>new Request('https://example.test'+path,{headers});
 assert.equal((await h(req('/api/catalog/status'),{})).status,200);
 const auth={'oai-authenticated-user-id':'owner'};
 assert.equal((await h(req('/api/catalog/character?id=-1',auth),{})).status,400);
 assert.equal((await h(req('/api/catalog/character?id=1&id=2',auth),{})).status,400);
 assert.equal((await h(req('/api/catalog/character?id=1',auth),{})).status,503);
 assert.equal((await h(req('/api/catalog/status',{...auth,'sec-fetch-site':'cross-site'}),{})).status,403);
 const status=await (await h(req('/api/catalog/status',auth),{})).json();assert.equal(status.version,catalogVersion);
});
test('reference loading uses only catalog tables and is idempotent',async()=>{
 const statements=[];let loaded=false;const records=catalogCharacter(1).facts;
 const db={prepare(sql){statements.push(sql);return {bind(...args){return {first:async()=>loaded?{character_id:1}:null,all:async()=>({results:records.map(f=>({record_json:JSON.stringify(f)}))}),sql,args};}}},async batch(batch){assert.ok(batch.length>50&&batch.length<100);loaded=true;}};
 const first=await readCatalog(db,1);const before=statements.length;await readCatalog(db,1);
 assert.equal(first.id,1);assert.equal(statements.length-before,2);
 assert.ok(statements.every(s=>!s.includes('battle_runs')));assert.ok(statements.every(s=>!/CREATE|ALTER|DROP|DELETE/.test(s)));
});
test('reviewed corrections and form qualifiers survive catalog loading',()=>{
 const field=(id,key)=>catalogCharacter(id).facts.find(f=>f.field===key);
 assert.equal(field(304,'height_cm').value,6000);
 assert.equal(field(411,'height_cm').value,293);
 assert.equal(field(365,'height_cm').measurementContext,'crouched');
 assert.equal(field(87,'height_cm').measurementContext,'hybrid / Brain Point form');
 assert.equal(field(281,'age'),undefined);
 assert.equal(field(181,'blood_type').value,'XF');
 assert.equal(field(345,'height_cm'),undefined);
 assert.equal(field(188,'age_at_death'),undefined);
 assert.equal(field(226,'favorite_food'),undefined);
 assert.ok(field(381,'favorite_food'));
 assert.equal(field(9,'father').cutoffChapter,null);assert.ok(field(9,'father').value.includes('Arashi'));
 for(const id of [0,9,24,25,36,87,93,189,228])assert.ok(field(id,'age'));
});

test('additional source research preserves historical, individual and hypothetical scope',()=>{
 const field=(id,key)=>catalogCharacter(id).facts.find(f=>f.field===key);
 assert.equal(field(188,'historical_age').value,67);
 assert.match(field(188,'historical_age').measurementContext,/10 years/);
 assert.equal(field(188,'age'),undefined);
 assert.equal(field(188,'age_at_death'),undefined);
 assert.equal(field(775,'height_cm').value,3675);
 assert.match(field(775,'height_cm').measurementContext,/Hatcha individually/);
 assert.equal(field(181,'blood_type').value,'XF');
 assert.equal(field(182,'height_cm').value,25);
 assert.match(field(181,'hypothetical_non_pirate_career').measurementContext,/not an intelligence agent/);
 assert.equal(field(605,'height_cm').value,196);
 assert.match(field(605,'age').measurementContext,/2021 Wano-era/);
 assert.equal(field(518,'age_at_death').value,36);
 assert.equal(field(528,'blood_type').value,'XF');
 assert.equal(field(618,'height_cm').value,428);
 assert.match(field(618,'height_cm').measurementContext,/human form.*Gyukimaru/);
 assert.equal(field(247,'hypothetical_real_world_origin').value,'Italy');
 assert.equal(catalogVersion,'catalog-2026-11-11-v11');
 assert.equal(catalogMetadata.newDatabookFacts,2849);
 assert.equal(catalogMetadata.referenceFacts,9385);
 assert.equal(catalogMetadata.databookCharacters,674);
});

test('all supplemental fields have display labels and visible text qualifiers',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const labels=JSON.parse(html.match(/const DATABOOK_FIELDS = (\{[^\n]+\});/)[1]);
 const keys=new Set(), ids=new Set();
 for(let id=0;id<1258;id++)for(const f of catalogCharacter(id).facts.filter(f=>!f.origin)){
  assert.ok(labels[f.field],`Display label missing: ${f.field}`);
  assert.ok(!ids.has(f.id));ids.add(f.id);
  const key=id+':'+f.field;assert.ok(!keys.has(key));keys.add(key);
  if(f.measurementContext!==undefined)assert.equal(typeof f.measurementContext,'string');
 }
 assert.ok(html.includes("(f.notes||f.note)&&e('small'"));
});

test('later profile imports preserve context and publisher corrections',()=>{
 const field=(id,key)=>catalogCharacter(id).facts.find(f=>f.field===key);
 assert.equal(field(759,'favorite_food').value,'Ice cream');
 assert.equal(field(759,'height_cm').value,258);
 assert.equal(field(97,'birthday').value,'June 19');
 assert.equal(field(109,'birthday').value,'October 10');
 assert.equal(field(607,'birthday').value,'May 21');
 assert.equal(field(606,'birthday').value,'September 18');
 assert.ok(field(244,'affiliated_ship').value.includes('2024 card listing'));
 assert.equal(field(10,'hypothetical_non_pirate_career').value,'Nursery teacher');
});


test('further source review preserves ships, historical ages and SBS scope',()=>{
 const field=(id,key)=>catalogCharacter(id).facts.find(f=>f.field===key);
 assert.equal(field(199,'height_cm'),undefined);
 assert.equal(field(201,'height_cm'),undefined);
 assert.equal(field(199,'ship_height_cm').value,1100);
 assert.equal(field(199,'ship_length_cm').value,1300);
 assert.equal(field(201,'ship_height_cm').value,5600);
 assert.equal(field(201,'ship_length_cm').value,3900);
 assert.match(field(199,'ship_height_cm').measurementContext,/bottom to flag/i);
 assert.equal(field(543,'historical_age').value,345);
 assert.match(field(543,'historical_age').measurementContext,/63 years/);
 assert.equal(field(543,'age'),undefined);
 assert.equal(field(556,'historical_age').value,80);
 assert.equal(field(556,'age_at_death'),undefined);
 assert.equal(field(542,'age_at_death').value,344);
 assert.equal(field(246,'hypothetical_real_world_origin'),undefined);
 assert.equal(field(1175,'blood_type'),undefined);
 assert.equal(field(411,'age_at_death').value,26);
 assert.equal(field(161,'crew_role').value,'Captain');
 assert.match(field(161,'crew_role').measurementContext,/historical/i);
 assert.equal(field(602,'age').value,81);
 assert.equal(field(603,'age').value,63);
 assert.match(field(602,'age').measurementContext,/112/);
 assert.equal(field(59,'height_cm').value,170);
 assert.equal(field(250,'height_cm').value,233);
 assert.equal(field(528,'blood_type').sources[0],'vc-1290-japanese-scan-further');
});

test('ship dimensions render with units and explicit vessel qualifiers',()=>{
 const html=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 const fn=html.match(/function databookFactText\(fact\) \{([\s\S]*?)\n\}/)[1];
 const format=new Function('fact',fn);
 for(const id of [199,201])for(const key of ['ship_height_cm','ship_length_cm']){
  const f=catalogCharacter(id).facts.find(f=>f.field===key);
  assert.match(format(f),/ cm \(/);
  assert.match(format(f),/vessel dimension/i);
 }
});
