import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync('public/index.html','utf8');
const data=JSON.parse(readFileSync('public/assets/character-summaries.json','utf8'));
const roster=JSON.parse(readFileSync('worker/data/data.json','utf8')).roster;
const code=html.slice(html.indexOf('const CHARACTER_SUMMARIES ='),html.indexOf('function RosterCharacterDetails'));
function load(payload=data){const ctx=vm.createContext({CHARACTERS:roster,document:{getElementById:()=>({textContent:JSON.stringify(payload)})},localStorage:{setItem(){throw Error('Unexpected save mutation');}}});vm.runInContext(code+';globalThis.get=characterSummaryText;',ctx);return ctx.get;}
test('concise profiles preserve all stable IDs and contain 1255 descriptions plus3 held identities',()=>{assert.equal(data.profiles.length,1258);assert.equal(new Set(data.profiles.map(p=>p.id)).size,1258);assert.deepEqual(data.profiles.map(({id,name})=>({id,name})),roster);assert.equal(data.profiles.filter(p=>p.description).length,1255);assert.deepEqual(data.profiles.filter(p=>!p.description).map(p=>p.name),['Bagi','Solon','Tank']);});
test('embedded offline profiles exactly match published profile asset',()=>{assert.deepEqual(JSON.parse(html.match(/<script id="character-summary-data" type="application\/json">([\s\S]*?)<\/script>/)[1]),data);const get=load();assert.match(get(roster[0]),/Captain of the Straw Hat/);assert.equal(get(roster[273]),'');});
test('malformed metadata and mismatched names never attach descriptions to a different saved ID',()=>{assert.equal(load({...data,cutoffChapter:1058})(roster[0]),'');assert.equal(load({...data,profiles:[{id:0,name:'Wrong identity',description:'Wrong'}]})(roster[0]),'');});
