import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root='public/assets/';const plain=x=>JSON.parse(JSON.stringify(x));
const context=()=>{const c=vm.createContext({URL,setTimeout,clearTimeout});for(const f of ['portrait-index.js','portrait-upgrades-data.js','portrait-upgrades.js','portrait-treatments-data.js','portrait-treatments.js'])vm.runInContext(readFileSync(root+f,'utf8'),c);return c;};
const c=context(), original=vm.runInContext('getOriginalEmbeddedPortrait',c), upgrades=vm.runInContext('PORTRAIT_UPGRADES',c),frames=vm.runInContext('PORTRAIT_FRAMING_UPDATES',c),manifest=JSON.parse(readFileSync(root+'portrait-upgrades.manifest.json'));
test('348 hash-guarded upgrades preserve every original record, 25 crops and 20 holds',()=>{
 assert.equal(Object.keys(upgrades).length,348);let cropped=0,held=0;
 for(let id=0;id<1258;id++){
  const old=original(id),now=c.getEmbeddedPortrait(id);
  if(!old){held++;assert.equal(now,null);assert.equal(upgrades[id],undefined);continue;}
  if(old.crop)cropped++;
  assert.deepEqual(plain(now.crop),plain(old.crop));
  assert.equal(now.conceptOnly,old.conceptOnly);assert.equal(now.sourceNote,old.sourceNote);
  if(upgrades[id]){assert.equal(now.originalAsset,old.asset);assert.equal(now.asset,upgrades[id].asset);assert.equal(now.originalSrc,old.src);}
  else assert.deepEqual(plain(now),plain(old));
 }
 assert.equal(cropped,25);assert.equal(held,20);assert.equal(c.getEmbeddedPortrait(1251).conceptOnly,true);assert.equal(c.getEmbeddedPortrait(1253).conceptOnly,true);
});
test('all new files and offline export bytes exactly match verified authentic original hashes',()=>{
 const e=vm.createContext({window:{}});for(const bundle of vm.runInContext('UPGRADED_PORTRAIT_EXPORT_BUNDLES',c)){const code=readFileSync('public/'+bundle,'utf8');assert.ok(Buffer.byteLength(code)<5*1024*1024);vm.runInContext(code,e);}
 for(const [id,r] of Object.entries(upgrades)){
  const bytes=readFileSync('public/'+r.src);assert.equal(createHash('sha256').update(bytes).digest('hex'),r.asset);
  assert.ok(bytes.equals(Buffer.from(e.window.UPGRADED_PORTRAIT_EXPORT[r.src].split(',')[1],'base64')));
  const p=manifest.sourceUpgrades.find(x=>x.id===Number(id));assert.equal(p.displayAsset,r.asset);assert.match(p.source_url,/^https:\/\/static\.wikia\.nocookie\.net\/onepiece\/images\//);assert.ok(p.effective_linear_gain>1.2);
 }
});
test('53 bounded reviewed framing adjustments retain prototypes and use source-specific guards',()=>{
 assert.equal(Object.keys(frames).length,53);
 for(const [id,f] of Object.entries(frames)){assert.ok(f.zoom>=1.08&&f.zoom<=1.5);assert.ok(f.x>=0&&f.x<=100);assert.ok(f.y>=0&&f.y<=100);const r=c.getEmbeddedPortrait(id),t=c.portraitTreatment(r,id);assert.equal(t.zoom,f.zoom);assert.equal(t.x,f.x);assert.equal(t.y,f.y);assert.equal(c.portraitTreatment({...r,asset:'invalid',originalAsset:'invalid'},id),null);}
 for(const [id,z,x,y] of [[0,1.25,52,0],[15,1.18,51,50],[402,1.18,50,0]]){const t=c.portraitTreatment(c.getEmbeddedPortrait(id),id);assert.equal(t.zoom,z);assert.equal(t.x,x);assert.equal(t.y,y);}
});
test('matched source crops are bounded and preserve proportions in CSS and canvas',()=>{
 let count=0;
 for(const [id,u] of Object.entries(upgrades)){if(!u.sourceCrop)continue;count++;const [x,y,w,h]=u.sourceCrop;assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=1.000001&&y+h<=1.000001);const r=c.getEmbeddedPortrait(id),t=c.portraitTreatment(r,id);assert.ok(!t?.zoom,'sourceCrop zoom requires composed geometry');const s=c.embeddedPortraitStyle(r);assert.match(s.clipPath,/inset\(/);assert.match(s.width,/cqw/);let call;assert.equal(c.drawEmbeddedPortrait({drawImage(...args){call=args;}},{naturalWidth:u.width,naturalHeight:u.height},r,10,20,100),true);assert.equal(call.length,9);assert.ok(Math.abs(call[7]/call[8]-u.width*w/(u.height*h))<1e-9);}
 assert.equal(count,9);
});
test('upgraded source allowlist rejects outside paths and retains original export paths',async()=>{
 for(const u of Object.values(upgrades)){assert.equal(c.isLocalPortraitSource(u.src),true);assert.equal(await c.portraitExportSource(u.src),u.src);for(const bad of ['https://evil.test/'+u.src,u.src+'?x=1','/'+u.src,u.src.replace('portraits/','portraits/../')])assert.equal(c.isLocalPortraitSource(bad),false);}
 assert.equal(c.isLocalPortraitSource(original(0).src),true);
});
test('upgrade metadata is bounded; image bytes and offline export stay lazy',()=>{
 const html=readFileSync('public/index.html','utf8');assert.doesNotMatch(html,/<script[^>]+src="assets\/portrait-upgrades-export.js"/);assert.ok(readFileSync(root+'portrait-upgrades-data.js').length<150000);assert.doesNotMatch(readFileSync(root+'portrait-upgrades-data.js','utf8'),/data:image/);assert.doesNotMatch(readFileSync(root+'portrait-upgrades.js','utf8'),/fetch\(|localStorage|sessionStorage|\.crop\s*=/);
 assert.equal(manifest.unresolvedLowResolution.length,139);assert.equal(manifest.holds.length,20);
});
