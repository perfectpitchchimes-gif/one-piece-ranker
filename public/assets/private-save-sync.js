/* Private save sync, independent of ranking logic. Local data remains the first save. */
(function(root){
  'use strict';
  const SAVE_KEY='op-tier-v5', META_KEY='op-tier-private-sync-v1', MIGRATION_KEY='op-tier-private-original-v1', RECOVERY_KEY='op-tier-private-before-restore-v1';
  const canonical=value=>JSON.stringify(sort(value));
  function sort(v){return Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;}
  async function hash(text){return Array.from(new Uint8Array(await root.crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
  const meaningful=data=>Object.keys(data.assignments||{}).length||data.skipped?.length||data.favorites?.length||data.unlockedAchievements?.length||data.ledgerSnapshots?.length||Object.values(data.characterNotes||{}).some(note=>typeof note==='string'&&note.trim())||data.revisitedIds?.length;
  const summary=data=>({ranked:Object.keys(data.assignments||{}).length,trophies:(data.unlockedAchievements||[]).length,snapshots:(data.ledgerSnapshots||[]).length});
  function create({storage,validate,onChange=()=>{},apply=()=>{},fetchImpl=(...args)=>root.fetch(...args),delay=1500,events=root}={}){
    let expectedRaw=storage.getItem(SAVE_KEY),currentRaw=expectedRaw,meta=null,remote=null,session=null,busy=false,disposed=false,timer=null,localConflict=false,paused=false,conflict=false,started=false,checkAgain=false;
    let state={phase:'local',message:'Saved in this browser. Private backup will be checked after loading.',remote:null,revisions:[]};
    try{meta=JSON.parse(storage.getItem(META_KEY));if(!meta||meta.version!==1||typeof meta.owner!=='string'||!Number.isSafeInteger(meta.revision)||typeof meta.hash!=='string')meta=null;}catch{meta=null;}
    try{paused=storage.getItem('op-tier-private-paused-v1')==='1';}catch{}
    const emit=(phase,message,extra={})=>{state={...state,phase,message,paused,...extra};if(!disposed)onChange({...state});};
    const payload=raw=>canonical(validate(raw));
    const assertLocal=()=>{if(localConflict||storage.getItem(SAVE_KEY)!==expectedRaw){localConflict=true;emit('local-conflict','Another tab changed this browser save. Export this tab’s work before reloading. Nothing from this tab will overwrite it.');throw new Error('Another tab changed the browser save. Export this tab’s work before reloading.');}};
    const remember=s=>{const next={version:1,owner:session.owner,revision:s.revision,hash:s.hash};storage.setItem(META_KEY,JSON.stringify(next));meta=next;};
    const view=s=>s?{revision:s.revision,updatedAt:s.updatedAt,...summary(validate(s.payload))}:null;
    async function request(path,options={}){
      const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),10000);
      try{const response=await fetchImpl(path,{credentials:'same-origin',cache:'no-store',redirect:'error',...options,signal:controller.signal});let data;try{data=await response.json();}catch{throw new Error('Private backup is unavailable. Your browser save is unchanged.');}if(!response.ok)throw Object.assign(new Error(data.error||'Private backup is unavailable.'),{status:response.status,data});return data;}finally{clearTimeout(timeout);}
    }
    async function checkedSnapshot(s){if(!s)return null;if(!Number.isSafeInteger(s.revision)||s.revision<1||typeof s.payload!=='string'||typeof s.hash!=='string'||await hash(s.payload)!==s.hash)throw new Error('Private backup failed its integrity check. It was not loaded.');validate(s.payload);return s;}
    function schedule(){if(disposed||paused||localConflict)return;clearTimeout(timer);timer=setTimeout(()=>{timer=null;check();},delay);}
    function setConflict(message){conflict=true;emit('conflict',message,{remote:view(remote)});}
    async function upload(base){
      assertLocal();const raw=currentRaw,body=payload(raw),digest=await hash(body);if(new TextEncoder().encode(body).byteLength>session.maxBytes){emit('too-large','This save exceeds the private backup limit (1 MB). Browser saving and JSON export still work.');return;}
      if(paused||disposed||localConflict)return;
      const mutationId=root.crypto.randomUUID();emit('syncing','Saved in this browser. Backing up privately…');
      try{
        const out=await request('/api/save',{method:'POST',headers:{'Content-Type':'application/json','X-Save-Nonce':session.nonce},body:JSON.stringify({baseRevision:base,mutationId,payload:body})});
        const saved=await checkedSnapshot(out.save);if(saved.hash!==digest||saved.revision!==base+1)throw new Error('Private backup response could not be confirmed. Check again.');
        remote=saved;remember(saved);conflict=false;
        if(currentRaw!==raw){checkAgain=true;emit('pending','Latest changes are saved in this browser. Another private backup is pending.');}
        else emit('synced','Saved in this browser and your private backup.',{remote:view(saved)});
      }catch(error){
        if(error.status===409){if(error.data.save)remote=await checkedSnapshot(error.data.save);setConflict('Another device saved first. Both versions are safe. Choose which one to continue.');return;}
        throw error;
      }
    }
    async function check(){
      if(disposed||paused||localConflict||!started||currentRaw===null)return;
      if(busy){checkAgain=true;return;}busy=true;checkAgain=false;
      try{
        assertLocal();emit('checking','Saved in this browser. Checking private backup…');
        const result=await request('/api/save');
        if(result.protocol!==1||typeof result.owner!=='string'||typeof result.nonce!=='string'||result.maxBytes!==1024*1024)throw new Error('Private backup version is not supported. Your browser save is unchanged.');
        session=result;remote=await checkedSnapshot(result.save);assertLocal();
        if(paused||disposed||localConflict)return;
        if(meta&&meta.owner!==session.owner){setConflict('The signed-in account changed. Review before copying this browser’s progress into this account.');return;}
        const comparedRaw=currentRaw,local=payload(comparedRaw),digest=await hash(local);
        if(currentRaw!==comparedRaw){checkAgain=true;return;}
        if(remote&&remote.hash===digest){remember(remote);conflict=false;emit('synced','Saved in this browser and your private backup.',{remote:view(remote)});return;}
        if(conflict){setConflict('This browser and private backup differ. Choose which one to continue. Both versions are kept.');return;}
        if(!remote&&!meta){if(meaningful(validate(currentRaw)))await upload(0);else emit('local','Saved in this browser. Private backup starts with your first ranking, favorite or note.',{remote:null});return;}
        if(remote&&meta&&remote.revision===meta.revision&&remote.hash===meta.hash){await upload(remote.revision);return;}
        setConflict(remote?'A different private save is available. Review it before replacing this browser’s progress.':'The earlier private backup is unavailable. Your browser’s progress has not been uploaded.');
      }catch(error){emit(error.status===401?'signed-out':'offline',error.status===401?'Sign in to use private backup. Your progress is still saved in this browser.':error.message||'Private backup is unavailable. Your browser save is unchanged.');}
      finally{busy=false;if(checkAgain&&!conflict&&!localConflict&&!paused)schedule();}
    }
    function preserveOriginal(key,raw){
      // First pre-sync bytes are immutable and retained separately from all app save keys.
      if(raw!==null&&storage.getItem(MIGRATION_KEY)===null){const value=JSON.stringify({version:1,key,raw,savedAt:Date.now()});storage.setItem(MIGRATION_KEY,value);if(storage.getItem(MIGRATION_KEY)!==value)throw new Error('Could not preserve the original save. Export it before trying again.');}
    }
    function start(originalKey=SAVE_KEY,originalRaw=currentRaw){preserveOriginal(originalKey,originalRaw);started=true;if(paused)emit('paused','Private sync is paused on this browser. Local saving and JSON backups still work.');else schedule();}
    async function writeLocal(raw,{recovery=false,expected=undefined}={}){
      const write=async()=>{
      assertLocal();
      if(expected!==undefined&&currentRaw!==expected)throw Object.assign(new Error('This browser changed before the restore could be saved. Review your latest progress first.'),{code:'LOCAL_CHANGED'});
      validate(raw);
      if(recovery&&expectedRaw!==null){const value=JSON.stringify({version:1,key:SAVE_KEY,raw:expectedRaw,savedAt:Date.now()});storage.setItem(RECOVERY_KEY,value);if(storage.getItem(RECOVERY_KEY)!==value)throw new Error('Could not preserve the current browser save.');}
      storage.setItem(SAVE_KEY,raw);if(storage.getItem(SAVE_KEY)!==raw)throw new Error('Browser save was not confirmed. Export JSON now.');
      expectedRaw=raw;currentRaw=raw;schedule();
      };
      // Web Locks serializes compare/write across same-origin browser tabs.
      if(root.navigator?.locks)return root.navigator.locks.request('op-tier-save-write',write);
      return write();
    }
    async function chooseBrowser(){
      if(busy||paused||localConflict||!session)return false;busy=true;
      try{assertLocal();await upload(remote?.revision||0);return !conflict;}catch(error){emit('offline',error.message);return false;}finally{busy=false;if(checkAgain&&!conflict)schedule();}
    }
    async function chooseCloud(){
      if(busy||paused||localConflict||!remote||!session)return false;busy=true;
      try{
        assertLocal();const chosen=remote,owner=session.owner,chosenLocal=currentRaw;const result=await request('/api/save');
        if(result.owner!==owner)throw new Error('The signed-in account changed. Check private backup again.');
        session=result;remote=await checkedSnapshot(result.save);
        if(currentRaw!==chosenLocal){setConflict('This browser changed while you were reviewing. Review your latest progress before restoring.');return false;}
        if(!remote||remote.revision!==chosen.revision||remote.hash!==chosen.hash){setConflict('The private backup changed while you were reviewing. Review its latest version first.');return false;}
        const data=validate(chosen.payload);await writeLocal(chosen.payload,{recovery:true,expected:chosenLocal});remember(chosen);conflict=false;apply(data);emit('synced','Private backup restored. The previous browser save is available to download.',{remote:view(chosen)});return true;
      }catch(error){if(error.code==='LOCAL_CHANGED')setConflict(error.message);else emit('offline',error.message);return false;}finally{busy=false;}
    }
    async function history(){try{const out=await request('/api/save/history');if(!Array.isArray(out.revisions))throw new Error('Backup history unavailable.');emit(state.phase,state.message,{revisions:out.revisions});return out.revisions;}catch(error){emit('offline',error.message);return [];}}
    async function downloadRevision(revision){const result=await request('/api/save/revision?revision='+encodeURIComponent(revision));const s=await checkedSnapshot(result.save);return s.payload;}
    function recovery(which='original'){const record=JSON.parse(storage.getItem(which==='original'?MIGRATION_KEY:RECOVERY_KEY)||'null');return record?.raw??null;}
    function setPaused(value){storage.setItem('op-tier-private-paused-v1',value?'1':'0');paused=value;clearTimeout(timer);if(value)emit('paused','Private sync is paused on this browser. Local saving and JSON backups still work.');else check();}
    const onStorage=event=>{if(event.key===SAVE_KEY&&event.newValue!==expectedRaw){localConflict=true;clearTimeout(timer);emit('local-conflict','Another tab changed this browser save. Export this tab’s work before reloading. Nothing from this tab will overwrite it.');}};
    const onWake=()=>{if(!events.document||events.document.visibilityState!=='hidden')schedule();};
    events.addEventListener?.('storage',onStorage);events.addEventListener?.('online',onWake);events.addEventListener?.('focus',onWake);
    return {start,writeLocal,check,chooseBrowser,chooseCloud,history,downloadRevision,recovery,setPaused,get state(){return state;},get paused(){return paused;},get busy(){return busy;},dispose(){disposed=true;clearTimeout(timer);events.removeEventListener?.('storage',onStorage);events.removeEventListener?.('online',onWake);events.removeEventListener?.('focus',onWake);}};
  }
  root.PrivateSaveSync={create,canonical,hash,keys:{SAVE_KEY,META_KEY,MIGRATION_KEY,RECOVERY_KEY}};
})(globalThis);
