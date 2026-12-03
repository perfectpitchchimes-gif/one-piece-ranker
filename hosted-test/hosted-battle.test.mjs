import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { createHostedBattle } from '../worker/index.mjs';

const origin='https://one-piece-ranker-journal.fairoctet16.chatgpt.site';
const id1='11111111-1111-4111-8111-111111111111',id2='22222222-2222-4222-8222-222222222222';
const cookieName='__Host-op-battle-csrf';
function d1(){const sqlite=new DatabaseSync(':memory:');for(const file of readdirSync(new URL('../drizzle/',import.meta.url)).filter(f=>f.endsWith('.sql')))sqlite.exec(readFileSync(new URL('../drizzle/'+file,import.meta.url),'utf8'));return {sqlite,prepare(sql){return {bind(...args){return {async first(){return sqlite.prepare(sql).get(...args)||null;},async all(){return {results:sqlite.prepare(sql).all(...args)};},async run(){return {meta:{changes:sqlite.prepare(sql).run(...args).changes}};}};}};}};}
function bucket(){const data=new Map();return {data,async put(key,bytes){data.set(key,Uint8Array.from(bytes));},async get(key){const bytes=data.get(key);return bytes?{body:bytes}:null;}};}
function environment(){return {DB:d1(),BUCKET:bucket(),OPENAI_API_KEY:'offline-test-placeholder',BATTLE_ENABLED:'1',ASSETS:{fetch:async()=>new Response('static content')}};}
function context(){const pending=[];return {pending,waitUntil(p){pending.push(p);}};}
function request(path,{owner='owner-a',method='GET',body,nonce,originHeader=origin,cookieValue=nonce,headers={}}={}){return new Request(origin+path,{method,headers:{...(owner?{'oai-authenticated-user-id':owner}:{}),'sec-fetch-site':'same-origin',...(method==='POST'?{'Content-Type':'application/json',Origin:originHeader,'X-Battle-Nonce':nonce||'',Cookie:cookieValue?cookieName+'='+cookieValue:''}:{}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)})});}
async function nonce(handler,env,owner='owner-a'){const response=await handler(request('/api/battle/status',{owner}),env);assert.equal(response.status,200);return (await response.json()).nonce;}
function mockFactory(calls,{gate,fail=false,onRun}={}){return options=>{let state={status:'running',attempts:0,judgment:null,script:null,error:null,usage:{}};return {snapshot(){return structuredClone(state);},cancel(){},dispose(){},async run({signal}){onRun?.();if(gate)await Promise.race([gate,new Promise(resolve=>signal.addEventListener('abort',resolve,{once:true}))]);if(signal.aborted)return {...state,status:'cancelled',error:{code:'CANCELLED'}};for(let i=0;i<3;i++){state.attempts++;await options.fetchImpl('https://api.openai.com/'+i,{method:'POST'});if(i===0)state.judgment={kind:'analysis',summary:'Saved judgment'};if(i===1)state.script={title:'A test battle',beats:[]};}state.status=fail?'failed':'completed';return {...state,...(fail?{error:{code:'TEST_FAILURE'}}:{image:{bytes:new Uint8Array([137,80,78,71,13,10,26,10]),mimeType:'image/png'}})};}};};}
function app(extra={}){const calls=[];const handler=createHostedBattle({fetchImpl:async(...args)=>{calls.push(args);return new Response('{}');},runnerFactory:mockFactory(calls,extra),heartbeatMs:50,cancelPollMs:10,...extra});return {calls,handler};}
const start=(handler,env,token,id=id1,owner='owner-a',pair=[9,496],ctx=context())=>handler(request('/api/battle/run',{owner,method:'POST',nonce:token,body:{requestId:id,rosterIds:pair}}),env,ctx);

test('anonymous API requests fail; static pages remain served by platform-gated assets',async()=>{const env=environment(),{handler,calls}=app();assert.equal((await handler(request('/api/battle/history',{owner:null}),env)).status,401);assert.equal(await (await handler(request('/'),env)).text(),'static content');assert.equal(calls.length,0);});
test('startup/status/history do not make provider requests and missing key is explicit',async()=>{const env=environment(),{handler,calls}=app();delete env.OPENAI_API_KEY;const status=await (await handler(request('/api/battle/status'),env)).json();assert.equal(status.enabled,false);assert.equal(status.disabledReason,'key-setup');assert.equal(status.historyEnabled,true);assert.deepEqual((await (await handler(request('/api/battle/history'),env)).json()).runs,[]);assert.equal(calls.length,0);});
test('default is blocked until explicit runtime enablement',async()=>{const env=environment(),{handler}=app();delete env.BATTLE_ENABLED;const status=await (await handler(request('/api/battle/status'),env)).json();assert.equal(status.enabled,false);assert.equal(status.disabledReason,'approval-needed');});
test('missing storage fails closed',async()=>{const {handler,calls}=app();const response=await handler(request('/api/battle/status'),{});assert.equal((await response.json()).disabledReason,'storage-setup');assert.equal((await handler(request('/api/battle/history'),{})).status,503);assert.equal(calls.length,0);});
test('csrf nonce cookie is secure, httponly, same-site and read by same-origin status',async()=>{const env=environment(),{handler}=app();const response=await handler(request('/api/battle/status'),env);assert.match(response.headers.get('set-cookie'),/HttpOnly; Secure; SameSite=Strict/);assert.equal(response.headers.get('cache-control'),'private, no-store');});
test('bad origin, token and cross-site requests reject without spend',async()=>{const env=environment(),{handler,calls}=app(),token=await nonce(handler,env);for(const options of [{originHeader:'https://evil.example'},{cookieValue:'a'.repeat(64)},{headers:{'sec-fetch-site':'cross-site'}}]){const response=await handler(request('/api/battle/run',{method:'POST',nonce:token,body:{requestId:id1,rosterIds:[9,496]},...options}),env);assert.equal(response.status,403);}assert.equal(calls.length,0);});
test('invalid and unrecognized pairs and fields reject without spend',async()=>{const env=environment(),{handler,calls}=app(),token=await nonce(handler,env);for(const body of [{requestId:id1,rosterIds:[9,9]},{requestId:id1,rosterIds:[9,999999]},{requestId:id1,rosterIds:[9,496],apiKey:'do-not-accept'},{requestId:'bad',rosterIds:[9,496]}])assert.equal((await handler(request('/api/battle/run',{method:'POST',nonce:token,body}),env)).status,400);assert.equal(calls.length,0);});
test('explicit run persists text and private image; history survives handler restart',async()=>{const env=environment(),{handler,calls}=app(),token=await nonce(handler,env);const response=await start(handler,env,token);assert.equal(response.status,202);const result=await response.json();assert.equal(result.status,'completed');assert.equal(result.attempts,3);assert.equal(result.imageAvailable,true);assert.equal(calls.length,3);const restarted=app().handler;const list=await (await restarted(request('/api/battle/history'),env)).json();assert.equal(list.runs.length,1);assert.equal(list.runs[0].title,'A test battle');const detail=await (await restarted(request('/api/battle/history/result?runId='+id1),env)).json();assert.equal(detail.judgment.summary,'Saved judgment');assert.equal((await restarted(request('/api/battle/history/image?runId='+id1),env)).headers.get('content-type'),'image/png');assert.equal(env.BUCKET.data.size,1);});
test('same request ID never spends twice, including restart; changed pair conflicts',async()=>{const env=environment(),first=app(),token=await nonce(first.handler,env);await (await start(first.handler,env,token)).json();const second=app();assert.equal((await (await start(second.handler,env,token)).json()).status,'completed');assert.equal(second.calls.length,0);assert.equal((await start(second.handler,env,token,id1,'owner-a',[496,9])).status,409);assert.equal(second.calls.length,0);});
test('history, active results and images cannot cross user boundary',async()=>{const env=environment(),{handler}=app(),token=await nonce(handler,env);await (await start(handler,env,token)).json();assert.deepEqual((await (await handler(request('/api/battle/history',{owner:'owner-b'}),env)).json()).runs,[]);for(const path of ['/api/battle/result','/api/battle/image','/api/battle/history/result','/api/battle/history/image'])assert.equal((await handler(request(path+'?runId='+id1,{owner:'owner-b'}),env)).status,404);});
test('daily limit counts accepted failed runs, rejects a new run without spend',async()=>{const env=environment();env.BATTLE_DAILY_LIMIT='1';const {handler,calls}=app({fail:true}),token=await nonce(handler,env);await (await start(handler,env,token)).json();const response=await start(handler,env,token,id2);assert.equal(response.status,429);assert.equal((await response.json()).accepted,false);assert.equal(calls.length,3);const status=await (await handler(request('/api/battle/status'),env)).json();assert.equal(status.remainingRuns,0);assert.equal(status.disabledReason,'daily-limit');});
test('durable active lock excludes overlapping runs across handler instances',async()=>{let release;const gate=new Promise(r=>release=r);const env=environment(),first=app({gate}),second=app(),token=await nonce(first.handler,env);const initial=await start(first.handler,env,token);const other=await start(second.handler,env,token,id2);assert.equal(other.status,409);assert.equal(second.calls.length,0);release();await initial.json();});
test('cancel from another handler prevents all later provider attempts',async()=>{let release;const gate=new Promise(r=>release=r);const env=environment(),first=app({gate}),second=app(),token=await nonce(first.handler,env);const initial=await start(first.handler,env,token);const response=await second.handler(request('/api/battle/cancel',{method:'POST',nonce:token,body:{runId:id1}}),env);assert.equal((await response.json()).cancelRequested,true);await new Promise(r=>setTimeout(r,30));release();const result=await initial.json();assert.equal(result.status,'cancelled');assert.equal(first.calls.length,0);});
test('lost-worker claim becomes interrupted, keeps partial text, is never replayed',async()=>{const env=environment(),{handler,calls}=app();const now=Date.now();env.DB.sqlite.prepare("INSERT INTO battle_runs (owner_id,run_id,left_id,right_id,status,started_at,expires_at,result_json) VALUES (?,?,?,?,?,?,?,?)").run('owner-a',id1,9,496,'running',now-600000,now-1,JSON.stringify({runId:id1,rosterIds:[9,496],status:'running',attempts:1,judgment:{summary:'Earlier work'},imageAvailable:false}));const token=await nonce(handler,env);const result=await (await start(handler,env,token)).json();assert.equal(result.status,'failed');assert.equal(result.error.code,'INTERRUPTED');assert.equal(result.judgment.summary,'Earlier work');assert.equal(calls.length,0);});
test('R2 failure preserves durable text and warns, never retries provider',async()=>{const env=environment();env.BUCKET.put=async()=>{throw new Error('sensitive internal failure');};const {handler,calls}=app(),token=await nonce(handler,env);const result=await (await start(handler,env,token)).json();assert.equal(result.status,'completed');assert.equal(result.imageAvailable,false);assert.match(result.warnings[0],/image could not be stored/);assert.equal(result.judgment.summary,'Saved judgment');assert.equal(calls.length,3);});
test('legacy credential intake and standalone local manga page are not hosted',async()=>{const env=environment(),{handler,calls}=app();for(const path of ['/key-entry','/key-entry/image','/api/key','/manga.html'])assert.equal((await handler(request(path),env)).status,404);assert.equal(calls.length,0);});

test('real hosted pipeline persists three mocked provider stages using reviewed bounds',async()=>{
  const { maximumJudgment, maximumScene, response, png }=await import('./fixtures/payload-budget.mjs');
  const { selectBattleEvidence }=await import('../worker/engine/roster-grounding.mjs');
  const env=environment(),calls=[];
  const handler=createHostedBattle({fetchImpl:async(url,init)=>{
    const payload=JSON.parse(init.body);calls.push({url,payload});
    assert.equal(init.redirect,'error');
    return calls.length===1?response(maximumJudgment(selectBattleEvidence(380,495))):calls.length===2?response(maximumScene()):Response.json({data:[{b64_json:png}]});
  }});
  const token=await nonce(handler,env);
  const result=await (await start(handler,env,token,id1,'owner-a',[380,495])).json();
  assert.equal(result.status,'completed',JSON.stringify(result.error));
  assert.equal(result.attempts,3);assert.equal(calls.length,3);assert.equal(result.imageAvailable,true);
  assert.deepEqual(calls.slice(0,2).map(call=>call.payload.store),[false,false]);
  assert.deepEqual(calls.slice(0,2).map(call=>call.payload.max_output_tokens),[20000,20000]);
  assert.equal(calls[2].payload.n,1);assert.equal(calls[2].payload.size,'1536x1024');
  assert.ok(!JSON.stringify(result).includes(env.OPENAI_API_KEY));
});

test('concurrent exact duplicate starts are deduplicated by the atomic ledger',async()=>{
  const env=environment(),{handler,calls}=app(),token=await nonce(handler,env);
  const responses=await Promise.all([start(handler,env,token),start(handler,env,token)]);
  await Promise.all(responses.map(response=>response.json()));
  assert.equal(calls.length,3);
  assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS count FROM battle_runs').get().count,1);
});

test('oversized request body and extra query parameters are rejected',async()=>{
  const env=environment(),{handler,calls}=app(),token=await nonce(handler,env);
  assert.equal((await handler(request('/api/battle/run',{method:'POST',nonce:token,body:{requestId:id1,rosterIds:[9,496],oversized:'x'.repeat(600)}}),env)).status,400);
  assert.equal((await handler(request('/api/battle/result?runId='+id1+'&other=x'),env)).status,400);
  assert.equal(calls.length,0);
});

test('durable cancellation during the checkpoint prevents paid dispatch',async()=>{
  const env=environment(),db=env.DB,prepare=db.prepare.bind(db),calls=[];
  db.prepare=sql=>{const statement=prepare(sql);if(!sql.startsWith('UPDATE battle_runs SET result_json = ?'))return statement;return {bind(...args){const bound=statement.bind(...args);return {...bound,async run(){const out=await bound.run();db.sqlite.prepare('UPDATE battle_runs SET cancel_requested = 1 WHERE run_id = ?').run(id1);return out;}};}};};
  const handler=createHostedBattle({fetchImpl:async()=>{calls.push(1);return new Response('{}');}}),token=await nonce(handler,env);
  await (await start(handler,env,token)).json();assert.equal(calls.length,0);
});

test('a zero-row pre-call checkpoint never authorizes paid dispatch',async()=>{
  const env=environment(),db=env.DB,prepare=db.prepare.bind(db),calls=[];
  db.prepare=sql=>{const statement=prepare(sql);if(!sql.startsWith('UPDATE battle_runs SET result_json = ?'))return statement;return {bind(...args){const bound=statement.bind(...args);return {...bound,async run(){db.sqlite.prepare("UPDATE battle_runs SET status = 'failed' WHERE run_id = ?").run(id1);return bound.run();}};}};};
  const handler=createHostedBattle({fetchImpl:async()=>{calls.push(1);return new Response('{}');}}),token=await nonce(handler,env);
  await (await start(handler,env,token)).json();assert.equal(calls.length,0);
});

test('retired identities cannot start new battles, while historical requests remain readable and replay-safe',async()=>{
 const env=environment(),{handler,calls}=app(),token=await nonce(handler,env);
 for(const retired of [273,450,451]){const response=await start(handler,env,token,id1,'owner-a',[9,retired]);assert.equal(response.status,400);assert.equal((await response.json()).code,'ARCHIVED_CHARACTER');}
 assert.equal(calls.length,0);assert.equal(env.DB.sqlite.prepare('SELECT COUNT(*) AS n FROM battle_runs').get().n,0);
 const historical={runId:id1,rosterIds:[9,273],status:'completed',attempts:3,judgment:{summary:'Historical result'},imageAvailable:false};
 env.DB.sqlite.prepare('INSERT INTO battle_runs (owner_id,run_id,left_id,right_id,status,started_at,expires_at,result_json) VALUES (?,?,?,?,?,?,?,?)').run('owner-a',id1,9,273,'completed',100,200,JSON.stringify(historical));
 const replay=await start(handler,env,token,id1,'owner-a',[9,273]);assert.equal(replay.status,202);assert.equal((await replay.json()).judgment.summary,'Historical result');
 const read=await handler(request('/api/battle/history/result?runId='+id1),env);assert.equal((await read.json()).judgment.summary,'Historical result');assert.equal(calls.length,0);
});
