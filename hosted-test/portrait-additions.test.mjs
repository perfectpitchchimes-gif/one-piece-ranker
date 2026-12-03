import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const root='public/assets/',plain=x=>JSON.parse(JSON.stringify(x));
const scripts=['portrait-index.js','portrait-upgrades-data.js','portrait-upgrades.js','portrait-additions-data.js','portrait-additions.js','portrait-treatments-data.js','portrait-treatments.js'];
const c=vm.createContext({URL,setTimeout,clearTimeout});
for(const f of scripts)vm.runInContext(readFileSync(root+f,'utf8'),c);
const additions=vm.runInContext('PORTRAIT_ADDITIONS',c),original=vm.runInContext('getPortraitBeforeAdditions',c);
const manifest=JSON.parse(readFileSync(root+'portrait-additions.manifest.json'));
const html=readFileSync('public/index.html','utf8');
test('three source-verified additions fill only missing stable IDs, preserving all 1238 portraits',()=>{
 assert.deepEqual(Object.keys(additions).map(Number),[1231,1232,1233]);
 let preserved=0,added=0,held=0;
 for(let id=0;id<1258;id++){
  const before=original(id),after=c.getEmbeddedPortrait(id);
  if(before){assert.deepEqual(plain(after),plain(before));preserved++;}
  else if(additions[id]){assert.equal(after.id,id);assert.equal(after.name,additions[id].name);added++;}
  else{assert.equal(after,null);held++;}
 }
 assert.equal(preserved,1238);assert.equal(added,3);assert.equal(held,17);
 for(const id of [273,450,451])assert.equal(c.getEmbeddedPortrait(id),null);
 assert.equal(manifest.acceptedPortraitsPreserved,139);
 const olds=JSON.parse(readFileSync(root+'portrait-upgrades.manifest.json'));
 assert.equal(olds.unresolvedLowResolution.length,139);
});
test('new source pixels and offline export exactly match reviewed hashes',()=>{
 const e=vm.createContext({window:{}});vm.runInContext(readFileSync(root+'portrait-additions-export.js','utf8'),e);
 for(const p of manifest.portraits){
  const r=additions[p.id],bytes=readFileSync('public/'+r.src);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);
  assert.equal(r.asset,p.sha256);assert.equal(r.src,p.src);
  assert.ok(bytes.equals(Buffer.from(e.window.ADDED_PORTRAIT_EXPORT[r.src].split(',')[1],'base64')));
  assert.equal(r.sourceUrl,p.sourceUrl);assert.match(p.sourceUrl,/^https:\/\/(?:animecorner.me|comicbook.com)\//);
  assert.equal(p.sourcePixelsTransformed,false);assert.equal(p.visuallyInspected,true);
 }
 assert.match(additions[1231].sourceNote,/chapter 1157/);
 assert.match(additions[1232].sourceNote,/chapter 1156/);
 assert.match(additions[1233].sourceNote,/not an episode still/);
});
test('display-only crops are bounded, proportional and shared by CSS and canvas export',()=>{
 for(const r of Object.values(additions)){
  const [x,y,w,h]=r.sourceCrop,W=r.sourceWidth,H=r.sourceHeight;
  assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=1.000001&&y+h<=1.000001);
  assert.equal(r.crop,null);assert.equal(c.portraitTreatment(r,r.id),null);
  const style=c.portraitDisplayStyle(r,r.id);assert.match(style.clipPath,/inset\(/);assert.match(style.width,/cqw/);
  let call;assert.equal(c.drawEmbeddedPortrait({drawImage(...args){call=args;}},{naturalWidth:W,naturalHeight:H},r,10,20,100),true);
  assert.deepEqual(call.slice(1,5),[x*W,y*H,w*W,h*H]);
  assert.ok(Math.abs(call[7]/call[8]-W*w/(H*h))<1e-9);
 }
});
test('active hold list excludes only additions and no longer claims a spoiler cutoff',()=>{
 const holds=JSON.parse(html.match(/const PORTRAIT_HOLDS=Object.freeze\((\{[^\n]+\})\);/)[1]);
 assert.deepEqual(Object.keys(holds).map(Number),manifest.remainingHeldIds);
 for(const id of [1231,1232,1233])assert.equal(holds[id],undefined);
 for(const h of Object.values(holds))assert.doesNotMatch(h.publicReason,/pre-cutoff|chapter.1057|outside this cutoff/);
 assert.match(html,/Portrait source/);
});
test('new image bytes remain lazy and new source allowlist rejects outside paths',async()=>{
 assert.doesNotMatch(html,/<script[^>]+src="assets\/portrait-additions-export.js"/);
 assert.ok(readFileSync(root+'portrait-additions-data.js').length<10000);
 assert.doesNotMatch(readFileSync(root+'portrait-additions-data.js','utf8'),/data:image/);
 assert.doesNotMatch(readFileSync(root+'portrait-additions.js','utf8'),/fetch\(|localStorage|sessionStorage/);
 for(const r of Object.values(additions)){
  assert.equal(c.isLocalPortraitSource(r.src),true);assert.equal(await c.portraitExportSource(r.src),r.src);
  for(const bad of ['https://evil.test/'+r.src,'/'+r.src,r.src+'?x=1',r.src.replace('portraits/','portraits/../')])assert.equal(c.isLocalPortraitSource(bad),false);
 }
 assert.equal(await c.portraitExportSource(original(0).src),original(0).src);
});
test('page includes the additions after crop-capable upgrades and before presentation treatments',()=>{
 const order=['portrait-index.js','portrait-upgrades.js','portrait-additions-data.js','portrait-additions.js','portrait-treatments.js'].map(x=>html.indexOf('src="assets/'+x+'"'));
 assert.ok(order.every((x,i)=>x>0&&(i===0||x>order[i-1])));
});
