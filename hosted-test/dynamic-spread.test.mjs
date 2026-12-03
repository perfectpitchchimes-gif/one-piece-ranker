// Offline contracts only. No network, stored credentials or paid requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { judgeBattle, scriptBattle, generateBattleImage } from '../worker/engine/battle-pipeline.mjs';
import { createSingleBattleTest, singleBattleBudget } from '../worker/engine/single-battle-test.mjs';
const match = {left:{id:9,name:'Zoro',appearance:'Three swords.'},right:{id:496,name:'King'}};
const identity = {left:{status:'identified',details:'Zoro carries three swords.'},right:{status:'identified',details:'King has black wings.'}};
const value = {verdict:'left',probability:{left:62,right:38,confidence:'medium',basis:'Subjective, not calibrated; the matchup favors Zoro.'},identity,summary:'Zoro is favored.',reasoning:['His offense is a relevant advantage.'],uncertainty:['Timing changes the outcome.'],evidenceIds:[]};
const scene = n => ({title:'Crossing blades',beats:Array.from({length:n},(_,i)=>({caption:'Backstage moment',action:`Distinct action ${i}.`,dialogue:''})),ending:'The favored fighter wins.',imagePrompt:'Expressive cartoon ink; recognizable Zoro and winged King.'});
const envelope = v => ({status:'completed',output:[{content:[{type:'output_text',text:JSON.stringify(v)}]}]});
const judge = v => judgeBattle({match,mode:'knowledge',model:'test',transport:async()=>Response.json(envelope(v))});
const png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=';
test('explicit subjective probabilities and identities survive validated judgment',async()=>{
 const result=await judge(value); assert.deepEqual(result.probability,value.probability);assert.deepEqual(result.identity,identity);
});
test('malformed, incoherent, unbounded or uncertain-identity probabilities fail closed',async()=>{
 for(const probability of [{...value.probability,left:63},{...value.probability,left:-2,right:102},{...value.probability,left:null},{...value.probability,left:'62'},{...value.probability,left:38,right:62},{...value.probability,confidence:'unknown'}]) await assert.rejects(judge({...value,probability}),{code:'INVALID_RESPONSE'});
 await assert.rejects(judge({...value,identity:{...identity,left:{status:'uncertain',details:'Ambiguous name.'}}}),{code:'INVALID_RESPONSE'});
 const unknown={...value,verdict:'uncertain',identity:{...identity,left:{status:'uncertain',details:'Ambiguous name.'}},probability:{left:null,right:null,confidence:'unknown',basis:'Identity cannot support an estimate.'}};
 assert.equal((await judge(unknown)).probability.left,null);
});
test('dynamic story accepts 3–8 beats without fixed layout or visible disclaimers',async()=>{
 const judgment=await judge(value);
 for(const n of [3,5,8]){
 const script=await scriptBattle({match,judgment,model:'test',layout:'dynamic-spread',transport:async payload=>{
 assert.equal(payload.text.format.schema.properties.beats.maxItems,8);assert.match(payload.instructions,/not a fixed panel grid/);assert.equal(JSON.parse(payload.input).fighters.left.appearance,'Three swords.');return Response.json(envelope(scene(n)));
 }});
 assert.equal(script.beats.length,n);assert.equal(script.ending,scene(n).ending);
 await generateBattleImage({match,script,imageModel:'gpt-image-test',layout:'dynamic-spread',imageSize:'1536x1024',quality:'high',complexity:'high',getApiKey:()=> 'DUMMY',fetchImpl:async(_url,init)=>{
 const payload=JSON.parse(init.body);assert.equal(payload.size,'1536x1024');assert.match(payload.prompt,/Do not default to a regular grid/);assert.ok(!payload.prompt.includes('exactly FOUR'));assert.ok(payload.prompt.includes(scene(n).ending));return Response.json({data:[{b64_json:png}]});
 }});
 }
 for(const n of [1,2,9]) await assert.rejects(scriptBattle({match,judgment,model:'test',layout:'dynamic-spread',transport:async()=>Response.json(envelope(scene(n)))}),{code:'INVALID_RESPONSE'});
});
test('dynamic runner budgets configured Terra output caps and preserves bounded three requests',async()=>{
 const approval={approved:true,currency:'USD',maxTotalUSD:1,textModel:'gpt-6.1-terra',imageModel:'gpt-image-test',rosterIds:[9,496],reasoningEffort:'low',textTimeoutMs:60000,imageTimeoutMs:180000,runTimeoutMs:310000,textOutputTokens:[20000,20000],layout:'dynamic-spread',imageSize:'1536x1024',imageQuality:'high',imageComplexity:'high'};
 const reviewedPrices={currency:'USD',textModel:approval.textModel,imageModel:approval.imageModel,reviewedAt:'TEST',source:'TEST',textInputPerMillionUSD:1.25,textOutputPerMillionUSD:5,imageTextInputPerMillionUSD:5,imageOutputTokenAllowance:20000,imageOutputPerMillionUSD:30};
 assert.ok(Math.abs(singleBattleBudget({approval,reviewedPrices}).estimatedCeilingUSD-.99456)<1e-8);
 let n=0;const runner=createSingleBattleTest({approval,reviewedPrices,evidenceMode:'knowledge',withCredential:cb=>cb('DUMMY'),fetchImpl:async(_url,init)=>{
 const payload=JSON.parse(init.body);if(n<2){assert.equal(payload.max_output_tokens,20000);assert.deepEqual(payload.reasoning,{effort:'low'});}const response=n++===0?envelope(value):n===2?envelope(scene(5)):{data:[{b64_json:png}]}; response.usage={input_tokens:30,output_tokens:40,total_tokens:70,input_tokens_details:{cached_tokens:10,text_tokens:20,image_tokens:0,secret:'DUMMY'},output_tokens_details:{reasoning_tokens:5},secret:'DUMMY'};return Response.json(response);
 }});
 assert.equal((await runner.run({match})).status,'completed');assert.equal(n,3);assert.equal(runner.snapshot().usage.image.input_tokens,30);assert.equal(runner.snapshot().usage.judgment.output_tokens_details.reasoning_tokens,5);assert.ok(!JSON.stringify(runner.snapshot().usage).includes('DUMMY'));
 for(const key of ['textTimeoutMs','imageTimeoutMs','runTimeoutMs']) assert.throws(()=>singleBattleBudget({approval:{...approval,[key]:999999},reviewedPrices}),{code:'INVALID_APPROVAL'});
});

test('unknown probabilities cannot accompany a decisive verdict even with identified characters',async()=>{
 const probability={left:null,right:null,confidence:'unknown',basis:'Insufficient evidence.'};
 for(const verdict of ['left','right']) await assert.rejects(judge({...value,verdict,probability}),{code:'INVALID_RESPONSE'});
 assert.equal((await judge({...value,verdict:'uncertain',probability})).verdict,'uncertain');
});
