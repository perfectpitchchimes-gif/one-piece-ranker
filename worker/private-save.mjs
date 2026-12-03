// Owner-scoped, append-only snapshots. Sites supplies and validates visitor identity.
// Service-access tokens do not supply identity and cannot read or write a save.
export const MAX_SAVE_BYTES = 1024 * 1024;
const cookieName='__Host-op-save-csrf';
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const json=(body,status=200,extra={})=>Response.json(body,{status,headers:{...headers,...extra}});
const problem=(code,message,status)=>json({code,error:message},status);
const tokenValid=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
const cookie=r=>(r.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
function equal(a,b){if(!tokenValid(a)||!tokenValid(b))return false;let diff=0;for(let i=0;i<64;i++)diff|=a.charCodeAt(i)^b.charCodeAt(i);return diff===0;}
export async function saveHash(text){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),b=>b.toString(16).padStart(2,'0')).join('');}
const snapshot=row=>row?{revision:row.revision,hash:row.payload_hash,payload:row.payload_json,updatedAt:row.created_at}:null;
const latest=(db,owner)=>db.prepare('SELECT * FROM private_save_revisions WHERE owner_id = ? ORDER BY revision DESC LIMIT 1').bind(owner).first();
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
// The browser additionally applies the app's full legacy/schema validator before restoring.
// Never accept arbitrary envelopes, credentials, identity fields, or unknown root fields.
export function validatePrivatePayload(payload,knownIds){
  if(typeof payload!=='string'||new TextEncoder().encode(payload).byteLength>MAX_SAVE_BYTES)throw new Error('SIZE');
  const value=JSON.parse(payload),keys=new Set(['schemaVersion','assignments','skipped','favorites','tierOrders','tierEvidence','currentIdx','currentCharacterId','unlockedAchievements','sessionStats','duelSessions','duelRecovery','voyage','ledgerSnapshots','characterNotes','trophyPins','revisitedIds','decisionLog']);
  if(!object(value)||value.schemaVersion!==5||Object.keys(value).some(k=>!keys.has(k))||!object(value.assignments))throw new Error('SCHEMA');
  const validId=id=>Number.isSafeInteger(id)&&knownIds.has(id);
  const ids=list=>Array.isArray(list)&&list.length<=knownIds.size&&list.every(validId)&&new Set(list).size===list.length;
  for(const [id,tier] of Object.entries(value.assignments))if(!/^(0|[1-9]\d*)$/.test(id)||!validId(Number(id))||!['S+','S','A','B','C','D','F','?'].includes(tier))throw new Error('ASSIGNMENTS');
  for(const key of ['skipped','favorites'])if(!ids(value[key]))throw new Error('IDS');
  if(!object(value.tierOrders)||Object.entries(value.tierOrders).some(([tier,list])=>!['S+','S','A','B','C','D','F','?'].includes(tier)||!ids(list)))throw new Error('ORDERS');
  if(!Number.isSafeInteger(value.currentIdx)||value.currentIdx<0||value.currentCharacterId!==null&&!validId(value.currentCharacterId)||!object(value.sessionStats)||!Array.isArray(value.unlockedAchievements)||value.unlockedAchievements.some(a=>typeof a!=='string'||a.length>160)||!Array.isArray(value.ledgerSnapshots)||value.ledgerSnapshots.length>20)throw new Error('SCHEMA');
  if(value.characterNotes!==undefined){
    if(!object(value.characterNotes))throw new Error('NOTES');let count=0;
    for(const [id,note]of Object.entries(value.characterNotes)){if(!/^(0|[1-9]\d*)$/.test(id)||!validId(Number(id))||typeof note!=='string'||note.length>4000)throw new Error('NOTES');count+=note.length;}if(count>500000)throw new Error('NOTES');
  }
  if(value.revisitedIds!==undefined&&!ids(value.revisitedIds))throw new Error('REVISITS');
  if(value.decisionLog!==undefined){if(!Array.isArray(value.decisionLog)||value.decisionLog.length>1000)throw new Error('DECISIONS');let seq=0;for(const d of value.decisionLog){if(!object(d)||!Number.isSafeInteger(d.seq)||d.seq<=seq||!validId(d.id)||!['S+','S','A','B','C','D','F','?','skip'].includes(d.choice)||d.from!==null&&!['S+','S','A','B','C','D','F','?'].includes(d.from)||!Number.isSafeInteger(d.at)||d.at<0||d.at>8640000000000000)throw new Error('DECISIONS');seq=d.seq;}}
  if(value.trophyPins!==undefined&&(!Array.isArray(value.trophyPins)||value.trophyPins.length>3||new Set(value.trophyPins).size!==value.trophyPins.length||value.trophyPins.some(id=>typeof id!=='string'||!value.unlockedAchievements.includes(id))))throw new Error('PINS');
  let nodes=0;function visit(v,depth=0){if(++nodes>100000||depth>32)throw new Error('LIMIT');if(typeof v==='number'&&!Number.isFinite(v))throw new Error('NUMBER');if(typeof v==='string'&&v.length>20000)throw new Error('STRING');if(v&&typeof v==='object'){for(const [key,child]of Object.entries(v)){if(['__proto__','prototype','constructor'].includes(key))throw new Error('KEY');visit(child,depth+1);}}}visit(value);
  return value;
}
async function readInput(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw new Error('TYPE');
  const reader=request.body?.getReader();if(!reader)throw new Error('BODY');let size=0;const chunks=[];
  try{for(;;){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_SAVE_BYTES*2+1024){await reader.cancel();throw new Error('SIZE');}chunks.push(value);}}finally{reader.releaseLock();}
  const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
export function createPrivateSave({knownIds,now=Date.now}={}){
  return async function handle(request,env){
    const url=new URL(request.url),path=url.pathname;
    const owner=request.headers.get('oai-authenticated-user-id');
    if(!owner||owner.length>256)return problem('AUTH_REQUIRED','Sign in with ChatGPT to use your private backup.',401);
    if(request.headers.get('sec-fetch-site')==='cross-site')return problem('ORIGIN_REJECTED','Origin rejected.',403);
    if(!['/api/save','/api/save/history','/api/save/revision'].includes(path))return problem('NOT_FOUND','Not found.',404);
    if(!env.DB)return problem('STORAGE_UNAVAILABLE','Private backup is unavailable. Your browser save is unchanged.',503);
    try{
      if(request.method==='GET'){
        if(path==='/api/save'&&!url.search){
          const nonce=tokenValid(cookie(request))?cookie(request):Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
          return json({protocol:1,owner:await saveHash(owner),nonce,maxBytes:MAX_SAVE_BYTES,save:snapshot(await latest(env.DB,owner))},200,{'Set-Cookie':`${cookieName}=${nonce}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400`});
        }
        if(path==='/api/save/history'&&!url.search){
          const out=await env.DB.prepare('SELECT revision, payload_hash, created_at FROM private_save_revisions WHERE owner_id = ? ORDER BY revision DESC LIMIT 20').bind(owner).all();
          return json({revisions:out.results.map(r=>({revision:r.revision,hash:r.payload_hash,updatedAt:r.created_at})),firstRevision:out.results.length?1:null});
        }
        if(path==='/api/save/revision'&&[...url.searchParams.keys()].join(',')==='revision'&&/^[1-9]\d{0,14}$/.test(url.searchParams.get('revision')||'')){
          const row=await env.DB.prepare('SELECT * FROM private_save_revisions WHERE owner_id = ? AND revision = ?').bind(owner,Number(url.searchParams.get('revision'))).first();
          return row?json({save:snapshot(row)}):problem('NOT_FOUND','Backup revision not found.',404);
        }
        return problem('INVALID_QUERY','Invalid backup query.',400);
      }
      if(request.method!=='POST'||path!=='/api/save'||url.search)return problem('METHOD_NOT_ALLOWED','Method not allowed.',405);
      if(request.headers.get('origin')!==url.origin||!equal(request.headers.get('x-save-nonce'),cookie(request)))return problem('ORIGIN_REJECTED','Origin or session token rejected.',403);
      let input;try{input=await readInput(request);if(!object(input)||Object.keys(input).sort().join(',')!=='baseRevision,mutationId,payload'||!Number.isSafeInteger(input.baseRevision)||input.baseRevision<0||input.baseRevision>=Number.MAX_SAFE_INTEGER||!uuid(input.mutationId))throw new Error('INPUT');validatePrivatePayload(input.payload,knownIds);}catch{return problem('INVALID_SAVE','Backup was not accepted. Keep your browser save or export JSON.',400);}
      const hash=await saveHash(input.payload);
      const existing=await env.DB.prepare('SELECT * FROM private_save_revisions WHERE owner_id = ? AND mutation_id = ?').bind(owner,input.mutationId).first();
      if(existing)return existing.payload_hash===hash&&existing.revision===input.baseRevision+1?json({save:snapshot(existing)}):problem('MUTATION_CONFLICT','This request ID belongs to another save.',409);
      // One atomic SQL statement is the CAS. A concurrent device can never overwrite a newer revision.
      const result=await env.DB.prepare('INSERT INTO private_save_revisions (owner_id, revision, mutation_id, payload_json, payload_hash, created_at) SELECT ?, ?, ?, ?, ?, ? WHERE COALESCE((SELECT MAX(revision) FROM private_save_revisions WHERE owner_id = ?), 0) = ? ON CONFLICT DO NOTHING').bind(owner,input.baseRevision+1,input.mutationId,input.payload,hash,now(),owner,input.baseRevision).run();
      if(result.meta?.changes!==1){
        const retry=await env.DB.prepare('SELECT * FROM private_save_revisions WHERE owner_id = ? AND mutation_id = ?').bind(owner,input.mutationId).first();
        if(retry&&retry.payload_hash===hash&&retry.revision===input.baseRevision+1)return json({save:snapshot(retry)});
        return json({code:'SAVE_CONFLICT',error:'A newer private save exists. Neither version was overwritten.',save:snapshot(await latest(env.DB,owner))},409);
      }
      return json({save:{revision:input.baseRevision+1,hash,payload:input.payload,updatedAt:now()}},201);
    }catch{return problem('SAVE_UNAVAILABLE','Private backup could not be confirmed. Check again before retrying; your browser save is unchanged.',503);}
  };
}
