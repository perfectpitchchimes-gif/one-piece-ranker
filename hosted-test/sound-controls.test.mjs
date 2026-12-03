import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
const audio=html.slice(html.indexOf('function prepareRankerAudio'),html.indexOf('// ============= PNG EXPORT'));
function setup({state='running',fallback=false,resumeFails=false,deferred=false,unsupported=false}={}){
  const nodes=[],contexts=[];let complete,now=1000;
  const param=()=>({value:1,events:[],setValueAtTime(...v){this.events.push(['set',...v]);},linearRampToValueAtTime(...v){this.events.push(['linear',...v]);},exponentialRampToValueAtTime(...v){this.events.push(['exponential',...v]);},cancelScheduledValues(...v){this.events.push(['cancel',...v]);},setTargetAtTime(...v){this.events.push(['target',...v]);}});
  class AudioContext{
    constructor(){this.state=state;this.currentTime=2;this.destination={};this.resumeCount=0;contexts.push(this);}
    createGain(){const n={kind:'gain',gain:param(),connect(to){this.to=to;return to;}};nodes.push(n);return n;}
    createOscillator(){const n={kind:'oscillator',frequency:param(),connect(to){this.to=to;return to;},start(t){this.startAt=t;},stop(t){this.stopAt=t;}};nodes.push(n);return n;}
    createBiquadFilter(){return {frequency:{value:0},connect(to){return to;}};}
    resume(){this.resumeCount++;if(resumeFails)return Promise.reject(new Error('blocked'));if(deferred)return new Promise(resolve=>{complete=()=>{this.state='running';resolve();};});this.state='running';return Promise.resolve();}
  }
  const window=unsupported?{}:fallback?{webkitAudioContext:AudioContext}:{AudioContext};
  const scope={window,Date:{now:()=>now}};vm.createContext(scope);vm.runInContext(audio,scope);
  return {scope,nodes,contexts,ref:{current:null,enabled:false},complete:()=>complete(),tick:n=>{now+=n;},oscillators:()=>nodes.filter(n=>n.kind==='oscillator')};
}
test('page load and remembered opt-in do not open audio or autoplay trophy/saga cues',()=>{const h=setup();h.ref.enabled=true;h.scope.playAchievementChime(h.ref);h.scope.playFanfare(h.ref);assert.equal(h.contexts.length,0);assert.equal(h.oscillators().length,0);});
test('muted controls never create audio, even if called directly',()=>{const h=setup();h.scope.playStampSound(h.ref);h.scope.playAchievementChime(h.ref);h.scope.playFanfare(h.ref);assert.equal(h.contexts.length,0);});
test('explicit enable prepares audio silently',()=>{const h=setup();h.scope.setRankerSound(h.ref,true);assert.equal(h.contexts.length,1);assert.equal(h.oscillators().length,0);});
test('all ranks and Skip receive the exact same short stamp',()=>{let baseline;for(const tier of ['S','A','B','C','D','F','?','skip']){const h=setup();h.ref.enabled=true;h.scope.playStampSound(h.ref,tier);const signature=h.oscillators().map(n=>({type:n.type,f:n.frequency.events,start:n.startAt,stop:n.stopAt,gain:n.to.gain.events}));assert.equal(signature.length,2);assert.ok(Math.max(...signature.map(n=>n.stop))-2<0.12);baseline??=signature;assert.deepEqual(signature,baseline);}});
test('trophy is a distinct two-note bell shorter than 0.35s, one call per unlock batch',()=>{const h=setup();h.scope.setRankerSound(h.ref,true);h.scope.playAchievementChime(h.ref);const osc=h.oscillators();assert.deepEqual(osc.map(n=>n.frequency.events[0][1]),[660,990]);assert.ok(Math.max(...osc.map(n=>n.stopAt))-2<0.35);assert.equal((html.match(/playAchievementChime\(audioCtxRef\)/g)||[]).length,1);});
test('existing saga fanfare retains four notes and duration',()=>{const h=setup();h.scope.setRankerSound(h.ref,true);h.scope.playFanfare(h.ref);assert.deepEqual(h.oscillators().map(n=>n.frequency.events[0][1]),[523.25,659.25,783.99,1046.5]);assert.equal(h.oscillators().at(-1).stopAt,2.88);});
test('suspended context resumes on an enabled ranking gesture',async()=>{const h=setup({state:'suspended'});h.ref.enabled=true;h.scope.playStampSound(h.ref);await Promise.resolve();assert.equal(h.contexts[0].resumeCount,1);assert.equal(h.oscillators().length,2);});
test('webkit prefix is supported and missing audio is harmless',()=>{const h=setup({fallback:true});h.scope.setRankerSound(h.ref,true);h.scope.playStampSound(h.ref);assert.equal(h.oscillators().length,2);const no=setup({unsupported:true});assert.doesNotThrow(()=>{no.scope.setRankerSound(no.ref,true);no.scope.playStampSound(no.ref);});});
test('rejected resume never plays or causes an unhandled rejection',async()=>{const h=setup({state:'suspended',resumeFails:true});h.ref.enabled=true;h.scope.playStampSound(h.ref);await h.ref.ready;await Promise.resolve();assert.equal(h.oscillators().length,0);});
test('muting gates existing sound and discards pending cues, even after re-enable',async()=>{const h=setup({state:'suspended',deferred:true});h.ref.enabled=true;h.scope.playStampSound(h.ref);const pending=h.ref.ready;h.scope.setRankerSound(h.ref,false);assert.deepEqual(h.ref.output.gain.events.at(-1),['target',0,2,0.006]);h.complete();await pending;await Promise.resolve();h.scope.setRankerSound(h.ref,true);assert.equal(h.oscillators().length,0);});
test('a delayed resume does not replay stale feedback',async()=>{const h=setup({state:'suspended',deferred:true});h.ref.enabled=true;h.scope.playStampSound(h.ref);h.tick(301);h.complete();await h.ref.ready;await Promise.resolve();assert.equal(h.oscillators().length,0);});
test('closed context is recreated on the next user gesture',()=>{const h=setup();h.ref.enabled=true;h.scope.playStampSound(h.ref);h.ref.current.state='closed';h.scope.playStampSound(h.ref);assert.equal(h.contexts.length,2);});
test('sound button is outside save menu, labeled, keyboard native, and preserves browser preference',()=>{const controls=html.slice(html.indexOf("className:'journal-utility'"),html.indexOf("className:'journal-tools-panel'"));assert.match(controls,/className:'journal-preferences'/);assert.match(controls,/className:'journal-sound',type:'button','aria-pressed':soundEnabled/);assert.match(controls,/onClick:toggleSound/);assert.equal((html.match(/className:'journal-sound'/g)||[]).length,1);assert.match(html,/JournalAppearance\?\.set\(\{sound:soundEnabled\}\)/);assert.doesNotMatch(audio,/matchMedia|prefers-reduced-motion/);});
