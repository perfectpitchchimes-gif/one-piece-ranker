import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx=vm.createContext({});
for(const file of ['portrait-index.js','portrait-treatments-data.js','portrait-treatments.js'])vm.runInContext(readFileSync('public/assets/'+file,'utf8'),ctx);
const entries=vm.runInContext('Object.entries(PORTRAIT_TREATMENTS)',ctx);
const plain=value=>JSON.parse(JSON.stringify(value));
test('all 1238 image records have asset-bound edge fills; all 20 holds remain absent',()=>{
 assert.equal(entries.length,1238);
 let holds=0,crops=0,zooms=0;
 for(let id=0;id<1258;id++){
  const r=ctx.getEmbeddedPortrait(id),t=ctx.portraitTreatment(r,id);
  if(!r){holds++;assert.equal(t,null);continue;}
  if(r.crop){crops++;assert.equal(t,null);assert.deepEqual(plain(ctx.portraitDisplayStyle(r,id)),plain(ctx.embeddedPortraitStyle(r)));continue;}
  assert.equal(t.asset,r.asset);assert.ok(t.width>0&&t.height>0);assert.ok([90,180].includes(t.angle));
  for(const [position,color] of t.stops){assert.ok(position>=0&&position<=100);assert.match(color,/^#[0-9a-f]{6}$/);}
  if(t.zoom){zooms++;assert.ok(t.zoom>=1.08&&t.zoom<=1.25);const g=ctx.portraitTreatmentGeometry(t);for(const n of Object.values(g))assert.ok(Number.isFinite(n));}
  assert.equal(ctx.portraitTreatment({...r,asset:'changed'},id),null);
 }
 assert.equal(holds,20);assert.equal(crops,25);assert.equal(zooms,152);
});
test('approved three retain their exact prototypes',()=>{
 for(const [id,zoom,x,y] of [[0,1.25,52,0],[15,1.18,51,50],[402,1.18,50,0]]){const t=ctx.portraitTreatment(ctx.getEmbeddedPortrait(id),id);assert.equal(t.zoom,zoom);assert.equal(t.x,x);assert.equal(t.y,y);}
});
test('CSS and canvas agree for every tuned portrait and original crop',()=>{
 for(const [id] of entries){
  const r=ctx.getEmbeddedPortrait(id),t=ctx.portraitTreatment(r,id),g=ctx.portraitTreatmentGeometry(t),calls=[];
  const canvas={fillRect(){},createLinearGradient:()=>({addColorStop(){}}),drawImage(...args){calls.push(args);}};
  const image={naturalWidth:t?.width||120,naturalHeight:t?.height||100};
  assert.equal(ctx.drawPortraitDisplay(canvas,image,r,id,20,30,100,'#eee'),true);assert.equal(calls.length,1);
  if(g){const s=ctx.portraitDisplayStyle(r,id);assert.match(s.width,/cqw/);assert.match(s.height,/cqh/);assert.equal(s.objectFit,'contain');calls[0].slice(1).forEach((value,i)=>assert.ok(Math.abs(value-[20+g.left,30+g.top,g.width,g.height][i])<1e-9));}
  else if(r.crop)assert.equal(calls[0].length,9);
 }
});
test('presentation has no network, storage or original metadata mutation',()=>{
 const js=readFileSync('public/assets/portrait-treatments.js','utf8');assert.doesNotMatch(js,/fetch\(|localStorage|sessionStorage|\.crop\s*=|LOCAL_PORTRAITS\s*\[/);
 const html=readFileSync('public/index.html','utf8');assert.match(html,/--portrait-background/);assert.match(html,/drawPortraitDisplay\(ctx, img/);
 assert.match(readFileSync('public/assets/wanted-posters.css','utf8'),/background:var\(--portrait-background,#dfc898\)!important/);
});
