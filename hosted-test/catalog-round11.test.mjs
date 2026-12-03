import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {catalogCharacter,catalogMetadata,catalogVersion} from '../worker/catalog.mjs';
const read=p=>JSON.parse(readFileSync(new URL(p,import.meta.url),'utf8'));
const supplemental=read('../catalog/reviewed-databook-facts.json');
const baseline=read('../review/round11-preservation-baseline.json');
const additions=read('../catalog/reviewed-round11-2026.json');
const audit=read('../catalog/coverage-gap-audit.json');
const report=read('../review/round11-integration-report.json');
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const field=(id,key)=>catalogCharacter(id).facts.find(f=>f.field===key);
test('round11 preserves every earlier supplemental record and source exactly',()=>{
 assert.equal(sha(supplemental.facts.slice(0,baseline.facts)),baseline.factsSha256);
 assert.equal(sha(supplemental.sources.slice(0,baseline.sources)),baseline.sourcesSha256);
 assert.equal(catalogVersion,'catalog-2026-11-11-v11');
 assert.equal(supplemental.facts.length,baseline.facts+additions.facts.length);
 assert.equal(catalogMetadata.newDatabookFacts,supplemental.facts.length);
 assert.equal(report.newFacts,additions.facts.length);
});
test('round11 official birthdays preserve named identity and access caveats',()=>{
 const birthdays=additions.facts.filter(f=>f.field==='birthday');assert.equal(birthdays.length,96);
 for(const f of birthdays){assert.ok(f.sourceLabel);assert.ok(f.identityMapping);assert.ok(f.evidenceAccess.includes('index'));assert.equal(f.cutoffStatus,'not_applied');}
 assert.equal(field(446,'birthday').value,'July 1');assert.equal(field(643,'birthday').value,'February 21');
 assert.equal(field(1233,'birthday').value,'August 9');assert.equal(field(1233,'birthday').name,'Dr. Vegapunk');
 assert.equal(field(854,'birthday'),undefined);assert.equal(field(651,'birthday'),undefined);
 assert.equal(audit.calendarAudit.remainingSingleCalendarLeads,26);
});
test('round11 distinguishes Bonney form, historical heights, and explicit modern ages',()=>{
 assert.equal(field(251,'height_cm').value,174);assert.match(field(251,'height_cm').measurementContext,/adult.*not natural child/);
 assert.equal(field(251,'age'),undefined);
 assert.equal(field(217,'height_cm').value,689);assert.match(field(217,'height_cm').measurementContext,/pre-timeskip/);
 assert.equal(field(55,'age').value,22);assert.match(field(55,'age').measurementContext,/post-timeskip/);
 for(const [id,age]of [[642,9],[643,9],[640,41],[656,25],[658,8],[648,14]]){assert.equal(field(id,'age').value,age);assert.match(field(id,'age').measurementContext,/explicitly listed/);}
});
test('round11 keeps unresolved identities and conflicting facts empty',()=>{
 for(const id of [273,450,451]){assert.equal(catalogCharacter(id).identityStatus,'unresolved');assert.equal(catalogCharacter(id).facts.length,0);}
 assert.equal(field(50,'blood_type'),undefined);assert.equal(field(281,'age'),undefined);assert.equal(field(345,'height_cm'),undefined);
 assert.ok(audit.round11Research.newConflictHolds.some(x=>x.characterId===50&&x.field==='blood_type'));
});
test('round11 source references and candidate reconciliation remain internally consistent',()=>{
 const sourceIds=new Set(supplemental.sources.map(s=>s.id));
 for(const f of additions.facts){assert.ok(f.sources.length);for(const s of f.sources)assert.ok(sourceIds.has(s));assert.equal(f.name,catalogCharacter(f.characterId).name);}
 const r=audit.originalCandidateReconciliation;assert.equal(r.originalCandidates,r.sameFieldRepresented+r.sameAgeRepresentedAsAgeAtDeath+r.sameAgeRepresentedAsHistoricalAge+r.sameHeightRepresentedAsShipHeight+r.remainingCandidates);
 assert.equal(r.remainingCandidates,r.remaining.length);assert.equal(r.remainingCandidates,report.originalCandidateFieldsRemaining);
});
test('round11 age research preserves historical and secondary-source qualifications',()=>{
 assert.equal(field(334,'age'),undefined);assert.equal(field(334,'age_at_death'),undefined);
 assert.equal(field(334,'historical_age').value,42);assert.match(field(334,'historical_age').measurementContext,/12 years before/);
 assert.equal(field(722,'historical_age').value,12);assert.equal(field(722,'age'),undefined);
 for(const id of [215,828,959,387])assert.equal(field(id,'age'),undefined);
 assert.equal(field(460,'age').value,28);assert.equal(field(459,'age').value,27);
 assert.match(field(47,'age').note,/secondary profile.*modern-era report/);
 assert.equal(audit.originalCandidateReconciliation.remainingCandidates,41);
 assert.equal(audit.originalCandidateReconciliation.sameAgeRepresentedAsHistoricalAge,3);
});
