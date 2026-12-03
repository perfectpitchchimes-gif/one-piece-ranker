import { createPrivateSave } from './private-save.mjs';
import { readCatalog, catalogMetadata, catalogVersion } from './catalog.mjs';
import { createSingleBattleTest, singleBattleBudget } from './engine/single-battle-test.mjs';
import { resolveFighter, selectBattleEvidence } from './engine/roster-grounding.mjs';
import config from './battle-config.json' with { type: 'json' };
import roster from './data/data.json' with { type: 'json' };

const headers = { 'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer' };
const cookieName = '__Host-op-battle-csrf';
const idValid = id => typeof id === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
const tokenValid = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const knownIds = new Set(roster.roster.map(character => character.id));
const privateSave = createPrivateSave({knownIds});
const json = (body, status=200, additional={}) => Response.json(body, { status, headers:{ ...headers, ...additional } });
const error = (code, message, status, accepted=false) => json({ code, error:message, accepted }, status);
const randomToken = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2,'0')).join('');
const cookie = request => (request.headers.get('cookie') || '').split(';').map(item => item.trim()).find(item => item.startsWith(cookieName+'='))?.slice(cookieName.length+1);
const equalToken = (a,b) => { if (!tokenValid(a)||!tokenValid(b)) return false; let diff=0; for (let i=0;i<64;i++) diff|=a.charCodeAt(i)^b.charCodeAt(i); return diff===0; };
const dailyLimit = env => /^([1-9]|[12][0-9]|30)$/.test(String(env.BATTLE_DAILY_LIMIT ?? '10')) ? Number(env.BATTLE_DAILY_LIMIT ?? 10) : 10;
const hasSecret = env => typeof env.OPENAI_API_KEY === 'string' && env.OPENAI_API_KEY.length > 0 && env.OPENAI_API_KEY.length <= 512 && !/\s/.test(env.OPENAI_API_KEY);
const ready = env => !!env.DB && !!env.BUCKET && hasSecret(env) && env.BATTLE_ENABLED === '1';
const dayStart = now => Math.floor(now / 86400000) * 86400000;
const publicResult = row => ({ ...JSON.parse(row.result_json), status:row.status, imageAvailable:!!row.image_key, finishedAt:row.finished_at ? new Date(row.finished_at).toISOString() : null, finishedAtSource:row.finished_at ? 'recorded' : null });
const safeSnapshot = value => ({ status:value.status, attempts:value.attempts || 0, judgment:value.judgment || null, script:value.script || null, error:value.error || null, usage:value.usage || {} });

async function readBody(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) throw new Error('BODY');
  const reader=request.body?.getReader(); if (!reader) throw new Error('BODY');
  let size=0; const chunks=[];
  try { for (;;) { const {value,done}=await reader.read(); if (done) break; size+=value.byteLength; if(size>512) { await reader.cancel(); throw new Error('BODY'); } chunks.push(value); } }
  finally { reader.releaseLock(); }
  const bytes=new Uint8Array(size); let offset=0; for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
async function imageKey(owner,id) {
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner));
  return 'battle/'+Array.from(new Uint8Array(digest), b=>b.toString(16).padStart(2,'0')).join('')+'/'+id+'.png';
}
async function getRun(db,owner,id) { return db.prepare('SELECT * FROM battle_runs WHERE owner_id = ? AND run_id = ?').bind(owner,id).first(); }
async function reconcileExpired(db,owner,now) {
  // Never resume an uncertain provider call after a Worker restart/disconnection.
  await db.prepare("UPDATE battle_runs SET status = 'failed', finished_at = ?, result_json = json_set(result_json, '$.status', 'failed', '$.error', json(?), '$.archiveStatus', 'saved') WHERE owner_id = ? AND status = 'running' AND expires_at < ?")
    .bind(now,JSON.stringify({code:'INTERRUPTED',stage:'hosting',message:'This run was interrupted. It will not be retried automatically.'}),owner,now).run();
}

// Dependency injection is only for offline tests. Production always uses the reviewed engine.
export function createHostedBattle({ fetchImpl=globalThis.fetch, runnerFactory=createSingleBattleTest, now=Date.now, heartbeatMs=10000, cancelPollMs=1500 }={}) {
  const active=new Map();
  async function execute(env,owner,row,requestSignal) {
    const key=owner+'\0'+row.run_id;
    let runner, poll, polling=false, imageStored=null;
    const controller=new AbortController();
    const cancel=()=>controller.abort();
    requestSignal?.addEventListener('abort',cancel,{once:true});
    if(requestSignal?.aborted)cancel();
    let value=JSON.parse(row.result_json);
    const persist=async (snapshot,terminal=false,storedKey=null) => {
      value={ ...value, ...safeSnapshot(snapshot), archiveStatus:terminal?'saved':'pending', imageAvailable:!!storedKey };
      const written=await env.DB.prepare("UPDATE battle_runs SET result_json = ?, status = ?, finished_at = ?, image_key = ? WHERE owner_id = ? AND run_id = ? AND status = 'running'")
        .bind(JSON.stringify(value),snapshot.status,terminal?now():null,storedKey,owner,row.run_id).run();
      return written.meta?.changes===1;
    };
    try {
      runner=runnerFactory({
        approval:{ ...config.approval, rosterIds:[row.left_id,row.right_id] }, reviewedPrices:config.reviewedPrices,
        evidenceMode:'curated', evidence:selectBattleEvidence(row.left_id,row.right_id),
        withCredential:async (work,{signal}) => { signal.throwIfAborted(); if(!ready(env)) throw Object.assign(new Error('Unavailable'),{code:'CREDENTIAL_UNAVAILABLE'}); return work(env.OPENAI_API_KEY); },
        fetchImpl:async (url,init) => {
          const current=await getRun(env.DB,owner,row.run_id);
          if(!current || current.cancel_requested || current.status!=='running' || controller.signal.aborted) throw Object.assign(new Error('Cancelled'),{code:'CANCELLED'});
          // A durable checkpoint precedes every paid attempt. Never retry a failed write or provider call.
          if(!await persist(runner.snapshot()))throw Object.assign(new Error('Claim expired'),{code:'CANCELLED'});
          // Check again after durable I/O, which may race another request's cancellation.
          const checkpoint=await getRun(env.DB,owner,row.run_id);
          if(!checkpoint || checkpoint.cancel_requested || checkpoint.status!=='running' || controller.signal.aborted || init.signal?.aborted)throw Object.assign(new Error('Cancelled'),{code:'CANCELLED'});
          return fetchImpl(url,init);
        },
      });
      active.set(key,{runner,controller});
      poll=setInterval(async()=>{
        if(polling)return;polling=true;
        try { const current=await getRun(env.DB,owner,row.run_id); if(!current || current.cancel_requested || current.status!=='running')cancel(); }
        catch { cancel(); }
        finally { polling=false; }
      },cancelPollMs);
      const result=await runner.run({ match:{left:resolveFighter(row.left_id),right:resolveFighter(row.right_id)}, signal:controller.signal });
      clearInterval(poll);
      if(result.image?.bytes){
        const bytes=result.image.bytes;
        if(!(bytes instanceof Uint8Array)||bytes.byteLength>10*1024*1024||result.image.mimeType!=='image/png')throw new Error('IMAGE_INVALID');
        const candidate=await imageKey(owner,row.run_id);
        try { await env.BUCKET.put(candidate,bytes,{httpMetadata:{contentType:'image/png'}}); imageStored=candidate; }
        catch { value.warnings=['The text was saved, but the image could not be stored. No generation retry was made.']; }
      }
      await persist(result,true,imageStored);
    } catch {
      // Preserve completed text already checkpointed. Never include raw errors or secrets.
      try {
        const current=await getRun(env.DB,owner,row.run_id);
        if(current?.status==='running'){
          const snapshot=runner?.snapshot() || value;
          await persist({...snapshot,status:controller.signal.aborted?'cancelled':'failed',error:{code:controller.signal.aborted?'CANCELLED':'HOSTED_SAVE_FAILED',stage:'hosting'}},true,imageStored);
        }
      } catch { /* Durable claim remains; stale reconciliation resolves it without replay. */ }
    } finally {
      clearInterval(poll);requestSignal?.removeEventListener('abort',cancel);active.delete(key);runner?.dispose();
    }
    const saved=await getRun(env.DB,owner,row.run_id);
    return saved?publicResult(saved):{runId:row.run_id,status:'failed',error:{code:'RESULT_UNAVAILABLE'}};
  }
  async function handle(request,env,ctx={waitUntil(){}}) {
    const url=new URL(request.url),path=url.pathname;
    if (!path.startsWith('/api/')) {
      if(path.startsWith('/key-')||path==='/manga.html'||path==='/manga-client.js')return error('NOT_FOUND','Legacy local credential pages are not hosted.',404);
      if(!['GET','HEAD'].includes(request.method))return error('METHOD_NOT_ALLOWED','Method not allowed.',405);
      return env.ASSETS?.fetch(request) || error('ASSETS_UNAVAILABLE','Site assets are unavailable.',503);
    }
    if(path === '/api/save' || path.startsWith('/api/save/')) return privateSave(request,env);
    // Read-only reference routes rely on the existing owner-private Sites gate; no visitor data.
    if(path.startsWith('/api/catalog/') && request.headers.get('sec-fetch-site')==='cross-site')return error('ORIGIN_REJECTED','Origin rejected.',403);
    if(path === '/api/catalog/status' && request.method === 'GET' && !url.search) return json({version:catalogVersion,...catalogMetadata});
    if(path === '/api/catalog/character') {
      if(request.method !== 'GET') return error('METHOD_NOT_ALLOWED','Method not allowed.',405);
      const raw=url.searchParams.get('id');
      if(!/^(0|[1-9]\d{0,3})$/.test(raw||'') || [...url.searchParams.keys()].some(k=>k!=='id') || url.searchParams.getAll('id').length!==1 || !knownIds.has(Number(raw)))return error('BAD_CHARACTER','Unknown character.',400);
      if(!env.DB)return error('STORAGE_UNAVAILABLE','Reference catalog is unavailable.',503);
      try { return json(await readCatalog(env.DB,Number(raw))); }
      catch { return error('CATALOG_UNAVAILABLE','Reference catalog is unavailable.',503); }
    }
    const owner=request.headers.get('oai-authenticated-user-id');
    if(!owner || owner.length>256)return error('AUTH_REQUIRED','Sign in with ChatGPT to use private Battle history.',401);
    if(request.headers.get('sec-fetch-site')==='cross-site')return error('ORIGIN_REJECTED','Origin rejected.',403);
    const routes=['/api/battle/status','/api/battle/result','/api/battle/image','/api/battle/history','/api/battle/history/result','/api/battle/history/image','/api/battle/run','/api/battle/cancel'];
    if(!routes.includes(path))return error('NOT_FOUND','Not found.',404);
    if(!env.DB)return path==='/api/battle/status'&&request.method==='GET'?json({state:'blocked',enabled:false,activeRunId:null,latestRunId:null,disabledReason:'storage-setup',historyEnabled:false,hosted:true}):error('STORAGE_UNAVAILABLE','Private Battle storage is not configured.',503);
    await reconcileExpired(env.DB,owner,now());
    if(request.method==='GET' && path==='/api/battle/status' && !url.search){
      const current=await env.DB.prepare('SELECT * FROM battle_runs WHERE owner_id = ? ORDER BY started_at DESC, run_id DESC LIMIT 1').bind(owner).first();
      const running=await env.DB.prepare("SELECT run_id FROM battle_runs WHERE owner_id = ? AND status = 'running' LIMIT 1").bind(owner).first();
      const count=await env.DB.prepare('SELECT COUNT(*) AS total FROM battle_runs WHERE owner_id = ? AND started_at >= ?').bind(owner,dayStart(now())).first();
      const limit=dailyLimit(env),remaining=Math.max(0,limit-Number(count.total));
      const nonce=tokenValid(cookie(request))?cookie(request):randomToken();
      return json({nonce,state:running?'running':ready(env)&&remaining>0?'ready':'blocked',enabled:ready(env)&&remaining>0,disabledReason:!env.BUCKET?'storage-setup':!hasSecret(env)?'key-setup':env.BATTLE_ENABLED!=='1'?'approval-needed':remaining===0?'daily-limit':null,mode:ready(env)?'configured':'blocked',hosted:true,repeatable:true,evidenceMode:'curated',grounding:'source_catalog',historyEnabled:!!env.BUCKET,activeRunId:running?.run_id||null,latestRunId:current?.run_id||null,model:config.approval.textModel,imageModel:config.approval.imageModel,layout:config.approval.layout,imageSize:config.approval.imageSize,panelCount:null,maxTotalUSD:config.approval.maxTotalUSD,estimatedCeilingUSD:singleBattleBudget(config).estimatedCeilingUSD,estimateOnly:true,dailyLimit:limit,remainingRuns:remaining},200,{'Set-Cookie':`${cookieName}=${nonce}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400`});
    }
    if(request.method==='GET' && path==='/api/battle/history' && !url.search){
      const result=await env.DB.prepare("SELECT * FROM battle_runs WHERE owner_id = ? AND status != 'running' ORDER BY started_at DESC, run_id DESC LIMIT 101").bind(owner).all();
      const runs=result.results.slice(0,100).map(row=>{const value=publicResult(row);return {runId:value.runId,rosterIds:value.rosterIds,status:value.status,finishedAt:value.finishedAt,finishedAtSource:value.finishedAtSource,title:value.script?.title||null,imageAvailable:value.imageAvailable,textModel:value.textModel,imageModel:value.imageModel,warnings:value.warnings||[]};});
      return json({runs,warnings:[],truncated:result.results.length>100,limit:100});
    }
    if(request.method==='GET' && ['/api/battle/result','/api/battle/image','/api/battle/history/result','/api/battle/history/image'].includes(path)){
      if([...url.searchParams.keys()].length!==1 || !idValid(url.searchParams.get('runId')))return error('INVALID_QUERY','Invalid Battle request.',400);
      const row=await getRun(env.DB,owner,url.searchParams.get('runId'));
      if(!row || path.includes('/history/')&&row.status==='running')return error('NOT_FOUND','Saved battle unavailable.',404);
      if(path.endsWith('/result'))return json(publicResult(row));
      if(!row.image_key||!env.BUCKET)return error('IMAGE_UNAVAILABLE','Saved image unavailable.',404);
      const object=await env.BUCKET.get(row.image_key);if(!object)return error('IMAGE_UNAVAILABLE','Saved image unavailable.',404);
      return new Response(object.body,{headers:{...headers,'Content-Type':'image/png','Content-Disposition':`inline; filename="battle-${row.run_id}.png"`}});
    }
    if(request.method!=='POST'||!['/api/battle/run','/api/battle/cancel'].includes(path)||url.search)return error('NOT_FOUND','Not found.',404);
    if(request.headers.get('origin')!==url.origin||!equalToken(request.headers.get('x-battle-nonce'),cookie(request)))return error('ORIGIN_REJECTED','Origin or session token rejected.',403);
    let input;try{input=await readBody(request);}catch{return error('INVALID_REQUEST','Invalid request.',400);}
    if(!input||Array.isArray(input)||typeof input!=='object')return error('INVALID_REQUEST','Invalid request.',400);
    if(path.endsWith('/cancel')){
      if(Object.keys(input).join(',')!=='runId'||!idValid(input.runId))return error('INVALID_REQUEST','Invalid request.',400);
      const row=await getRun(env.DB,owner,input.runId);if(!row)return error('NOT_FOUND','Unknown run.',404);
      await env.DB.prepare("UPDATE battle_runs SET cancel_requested = 1 WHERE owner_id = ? AND run_id = ? AND status = 'running'").bind(owner,input.runId).run();
      active.get(owner+'\0'+input.runId)?.controller.abort();
      return json({runId:input.runId,cancelRequested:row.status==='running'});
    }
    if(Object.keys(input).sort().join(',')!=='requestId,rosterIds'||!idValid(input.requestId)||!Array.isArray(input.rosterIds)||input.rosterIds.length!==2||input.rosterIds[0]===input.rosterIds[1]||input.rosterIds.some(id=>!Number.isSafeInteger(id)||!knownIds.has(id)))return error('INVALID_MATCH','Choose two different roster characters.',400);
    const existing=await getRun(env.DB,owner,input.requestId);
    if(existing)return existing.left_id!==input.rosterIds[0]||existing.right_id!==input.rosterIds[1]?error('REQUEST_CONFLICT','Request ID already belongs to another pair.',409):json(publicResult(existing),202);
    if(input.rosterIds.some(id=>[273,450,451].includes(id)))return error('ARCHIVED_CHARACTER','Archived / unverified characters are unavailable for new battles.',400);
    if(!ready(env))return error('BATTLE_NOT_CONFIGURED','Hosted Battle needs its approved API connection and storage setup.',503);
    if(request.signal.aborted)return error('REQUEST_INTERRUPTED','Request interrupted before starting.',400);
    const start=now(),value={runId:input.requestId,rosterIds:input.rosterIds,status:'running',attempts:0,judgment:null,script:null,error:null,usage:{},imageAvailable:false,archiveStatus:'pending',textModel:config.approval.textModel,imageModel:config.approval.imageModel,warnings:[]};
    let claim;
    try{
      claim=await env.DB.prepare("INSERT INTO battle_runs (owner_id, run_id, left_id, right_id, status, started_at, expires_at, result_json) SELECT ?, ?, ?, ?, 'running', ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM battle_runs WHERE owner_id = ? AND status = 'running') AND (SELECT COUNT(*) FROM battle_runs WHERE owner_id = ? AND started_at >= ?) < ? ON CONFLICT DO NOTHING")
        .bind(owner,input.requestId,...input.rosterIds,start,start+config.approval.runTimeoutMs+30000,JSON.stringify(value),owner,owner,dayStart(start),dailyLimit(env)).run();
    }catch{return error('CLAIM_UNCERTAIN','Battle start could not be confirmed. Refresh checks without retrying.',503,null);}
    if(!claim.meta?.changes){
      const prior=await getRun(env.DB,owner,input.requestId);if(prior)return json(publicResult(prior),202);
      const busy=await env.DB.prepare("SELECT run_id FROM battle_runs WHERE owner_id = ? AND status = 'running'").bind(owner).first();
      return busy?json({code:'BUSY',error:'A battle is already running.',runId:busy.run_id,accepted:false},409):error('DAILY_LIMIT','Today’s Battle limit has been reached. No new request was started.',429);
    }
    const row=await getRun(env.DB,owner,input.requestId);
    // Keep the browser request connected while the bounded pipeline runs. Worker waitUntil
    // alone has a short post-response lifetime, so do not start a detached multi-minute job.
    let streamController,heart,closed=false;
    const abort=()=>active.get(owner+'\0'+input.requestId)?.controller.abort();
    const stream=new ReadableStream({start(controller){streamController=controller;controller.enqueue(new TextEncoder().encode(' '));heart=setInterval(()=>{try{controller.enqueue(new TextEncoder().encode(' '));}catch{abort();clearInterval(heart);}},heartbeatMs);},cancel(){closed=true;clearInterval(heart);abort();}});
    const pending=execute(env,owner,row,request.signal).then(result=>{if(!closed){streamController.enqueue(new TextEncoder().encode(JSON.stringify(result)));streamController.close();}}).catch(()=>{if(!closed){streamController.enqueue(new TextEncoder().encode(JSON.stringify({runId:input.requestId,status:'failed',error:{code:'RESULT_UNAVAILABLE'}})));streamController.close();}}).finally(()=>clearInterval(heart));
    ctx.waitUntil(pending);
    return new Response(stream,{status:202,headers:{...headers,'Content-Type':'application/json; charset=utf-8','X-Accel-Buffering':'no'}});
  }
  return async (request,env,ctx)=>{try{return await handle(request,env,ctx);}catch{return error('SERVICE_UNAVAILABLE','Battle storage is temporarily unavailable. No automatic retry was made.',503,null);}};
}
const handler=createHostedBattle();
export default {fetch:handler};
