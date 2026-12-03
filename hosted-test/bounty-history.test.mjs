import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

// Exercise the shipped App callbacks with batched setters. No network or user saves.
const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const script = html.split('<script id="ranker-app">')[1].split('</script>')[0];
const source = script.slice(0, script.indexOf('class RankerErrorBoundary'))
  .replace('// Never fall back to an empty/older save', 'globalThis.saveForTest=currentSave;globalThis.applyForTest=applySave;\n  // Never fall back to an empty/older save')
  .replace('// Restore skipped chars to queue', 'globalThis.actionsForTest={importBackup,assign,undo,handleReset};\n  // Restore skipped chars to queue')
  .replace(/(const\s+\[\s*(\w+)\s*,\s*\w+\s*\]\s*=\s*)useState\(/g,
    (_match, prefix, name) => `${prefix}useNamedState(${JSON.stringify(name)},`);
const modules = (await Promise.all(['judge-journal','ledger-snapshots'].map(name => readFile(new URL(`../public/assets/${name}.js`, import.meta.url), 'utf8')))).join('\n');
const plain = value => JSON.parse(JSON.stringify(value));
const tick = () => new Promise(resolve => setImmediate(resolve));
function harness() {
  const states = new Map(), pending = [], refs = [], effects = [];
  let cursor = 0, stored = null;
  const React = {
    createElement: (type, props, ...children) => ({type, props: props || {}, children}),
    Fragment: 'fragment',
    useState() { throw Error('Use named state in this harness.'); },
    useRef: value => refs[cursor++] ||= {current: value},
    useMemo: fn => fn(), useCallback: fn => fn,
    useEffect: (fn, deps) => effects.push({fn, deps})
  };
  const ctx = {React, console, URL, Set, Map,
    window: {storage: {get: async key => key === 'op-tier-v5' && stored !== null ? {value:stored} : null,
      set: async (_key,value) => {stored=value;}}, confirm: () => true,
      location:{hash:'#judge',pathname:'/',search:''}, history:{pushState(){},replaceState(){}}},
    document:{},navigator:{},localStorage:{getItem:key=>key==='op-tier-v5'?stored:null,setItem(key,value){if(key==='op-tier-v5')stored=value;}},
    setTimeout:()=>1,clearTimeout(){},getEmbeddedPortrait:()=>null,
    fetch(){throw Error('No network calls are allowed.');},
    useNamedState(name, initial) {
      if(!states.has(name))states.set(name,typeof initial === 'function'?initial():initial);
      return [states.get(name),update=>pending.push(()=>states.set(name,typeof update === 'function'?update(states.get(name)):update))];
    }
  };
  vm.createContext(ctx);
  vm.runInContext(modules+'\n'+source+';globalThis.api={App,validateSave,calculateBounty,ACHIEVEMENTS,buildAchievementState};',ctx);
  const h = {ctx, states,
    render(){while(pending.length)pending.shift()();cursor=0;effects.length=0;ctx.api.App();},
    effect(fragment){const found=effects.find(({fn})=>fn.toString().includes(fragment));assert.ok(found,fragment);return found.fn;},
    track(){h.effect('bountyHistory')();h.render();},
    save(){return plain(ctx.api.validateSave(ctx.saveForTest()));},
    async boot(save){stored=save?JSON.stringify(save):null;h.render();h.effect('await window.storage.get')();await tick();h.render();h.track();},
    async autosave(){h.effect('JSON.stringify(currentSave())')();await tick();return JSON.parse(stored);},
    async restore(save){const text=JSON.stringify(save);await ctx.actionsForTest.importBackup({target:{files:[{size:text.length,text:async()=>text}],value:'fixture.json'}});h.render();h.track();},
    fixture(assignments,bountyHistory){return plain(ctx.api.validateSave({schemaVersion:5,assignments,sessionStats:{bountyHistory,undoCount:7}}));}
  };
  return h;
}

test('reload preserves imported history exactly, including empty, stale and full histories',async()=>{
  for(const history of [[],[999],[0,144,144],Array.from({length:60},(_,i)=>i)]){
    let h=harness();const save=h.fixture({0:'S'},history);
    for(let reload=0;reload<3;reload++){
      h=harness();await h.boot(save);h.track();
      assert.deepEqual(h.save().sessionStats,save.sessionStats);
      assert.deepEqual((await h.autosave()).sessionStats,save.sessionStats);
    }
  }
});

test('JSON restore and private-sync apply preserve the supplied history without recording a ranking action',async()=>{
  for(const history of [[],[-500,999],Array.from({length:50},(_,i)=>i)]){
    const h=harness();await h.boot(h.fixture({0:'S'},[0,144]));
    const save=h.fixture({9:'F'},history);
    await h.restore(save);
    assert.equal(h.states.get('backupNotice'),'Backup restored and saved in this browser.');
    assert.deepEqual(h.save().sessionStats,save.sessionStats);
    assert.deepEqual(h.save().assignments,save.assignments);
    const remote=h.fixture({0:'A'},history);h.ctx.applyForTest(remote);h.render();h.track();
    assert.deepEqual((await h.autosave()).sessionStats,remote.sessionStats);
    assert.deepEqual(h.save().assignments,remote.assignments);
  }
});

test('new ranking changes and undo still record history once after restoration',async()=>{
  const h=harness();const save=h.fixture({},[-500]);await h.boot(save);
  h.ctx.actionsForTest.assign('S');h.render();const total=h.ctx.api.calculateBounty(h.save().assignments).total;
  assert.notEqual(total,0);h.track();h.track();
  assert.deepEqual(h.save().sessionStats.bountyHistory,[-500,total]);
  h.ctx.actionsForTest.undo();h.render();h.track();h.track();
  assert.deepEqual(h.save().sessionStats.bountyHistory,[-500,total,0]);
  assert.equal(h.save().sessionStats.undoCount,8);
});

test('restoring a same-bounty save does not swallow the next real ranking change',async()=>{
  const h=harness();await h.boot(h.fixture({},[12]));await h.restore(h.fixture({},[34]));
  h.ctx.actionsForTest.assign('S');h.render();h.track();
  assert.deepEqual(h.save().sessionStats.bountyHistory,[34,h.ctx.api.calculateBounty(h.save().assignments).total]);
});

test('genuine changes keep the 50-item cap and retained history still supports Reformed',async()=>{
  const h=harness();const history=Array.from({length:50},(_,i)=>i===1?-999:i===2?999:i);await h.boot(h.fixture({},history));
  h.ctx.actionsForTest.assign('S');h.render();h.track();
  assert.deepEqual(h.save().sessionStats.bountyHistory,[...history.slice(-49),h.ctx.api.calculateBounty(h.save().assignments).total]);
  assert.equal(h.save().sessionStats.bountyHistory.length,50);
  const reformed=h.ctx.api.ACHIEVEMENTS.find(a=>a.check.toString().includes('bountyHistory'));
  assert.equal(reformed.check({sessionStats:h.save().sessionStats}),true);
});

test('fresh empty startup records zero only once, even if the effect is replayed',async()=>{
  const h=harness();await h.boot();h.track();h.track();
  assert.deepEqual(h.save().sessionStats.bountyHistory,[0]);
});


test('ranking without a bounty change preserves history, while confirmed reset records zero once',async()=>{
  const h=harness();await h.boot(h.fixture({},[12]));
  h.ctx.actionsForTest.assign('?');h.render();h.track();
  assert.deepEqual(h.save().sessionStats.bountyHistory,[12]);
  h.ctx.applyForTest(h.fixture({0:'S'},[144]));h.render();h.track();
  h.ctx.actionsForTest.handleReset();h.render();h.ctx.actionsForTest.handleReset();h.render();h.track();h.track();
  assert.deepEqual(h.save().assignments,{});
  assert.deepEqual(h.save().sessionStats.bountyHistory,[0]);
});
