/* Small, optional reading routes. Topic selection never changes a ranking. */
(function(root){
'use strict';
const CREWS=[['straw_hat','Straw Hat crew'],['arlong_pirate','Arlong crew'],['heart_pirate','Heart crew'],['kid_pirate','Kid crew'],['whitebeard_pirate','Whitebeard crew'],['blackbeard_pirate','Blackbeard crew']];
function unresolvedIds(precise,quick){
 const ids=new Set([...(precise?.deferred||[]),...(precise?.revisiting||[]).filter(id=>!(precise?.placed||[]).includes(id))]), pairs=new Map();
 for(const p of quick?.comparisons||[]){if(Number.isSafeInteger(p.a)&&Number.isSafeInteger(p.b)&&p.a!==p.b)pairs.set([p.a,p.b].sort((a,b)=>a-b).join(':'),p);}
 for(const p of pairs.values())if(p.winner===null){ids.add(p.a);ids.add(p.b);}
 return [...ids];
}
function options({characters,scope='All',assignments={},skipped=new Set(),flags=()=>new Set(),precise=null,quick=null}){
 const rows=characters.filter(c=>scope==='All'||c.saga===scope), fresh=rows.filter(c=>!assignments[c.id]&&!skipped.has(c.id)),revisit=rows.filter(c=>skipped.has(c.id));
 const result=[{id:'fresh',label:'Fresh faces',description:'Unjudged characters in this saga. Nothing to catch up with.',ids:fresh.map(c=>c.id)}, {id:'revisit',label:'Revisit skipped',description:'A second look, with permission to skip again.',ids:revisit.map(c=>c.id)}];
 for(const [flag,label]of CREWS){const ids=rows.filter(c=>flags(c).has(flag)).map(c=>c.id);if(ids.length>=2)result.push({id:'crew:'+flag,label,description:'Review this roster group. Keep or change each tier as you feel.',ids});}
 const uncertainty=unresolvedIds(precise,quick),eligible=new Set(rows.map(c=>c.id));
 const close=uncertainty.filter(id=>eligible.has(id));
 if(close.length)result.push({id:'close',label:'Close calls · Duel',description:'Return to your saved comparisons. Undecided is not equal preference.',ids:close,duel:true});
 return result;
}
function suggested(choices){return choices.find(t=>t.id==='revisit'&&t.ids.length)||choices.find(t=>t.id==='close')||choices.find(t=>t.id==='fresh'&&t.ids.length)||choices.find(t=>t.ids.length)||null;}
function create(topic,scope,returnIndex=0){
 if(!topic||topic.duel||!topic.ids.length)return null;
 const ids=[...new Set(topic.ids)],goal=Math.min(10,ids.length);
 return{version:1,scope,goal,status:'active',decisions:[],currentId:ids[0],topic:topic.id,topicLabel:topic.label,topicIds:ids,deferredIds:[],returnIndex};
}
function validateExtras(value,validId){
 if(value.topic===undefined)return {};
 const validTopic=value.topic==='fresh'||value.topic==='revisit'||CREWS.some(([flag])=>value.topic==='crew:'+flag);
 const ids=value.topicIds,deferred=value.deferredIds||[];
 if(!validTopic||typeof value.topicLabel!=='string'||value.topicLabel.length>80||!Array.isArray(ids)||!ids.length||ids.length>2000||ids.some(id=>!validId(id))||new Set(ids).size!==ids.length||!Array.isArray(deferred)||deferred.some(id=>!ids.includes(id))||new Set(deferred).size!==deferred.length||value.goal!==Math.min(10,ids.length)||value.decisions.some(d=>!ids.includes(d.id)||deferred.includes(d.id))||value.currentId!=null&&!ids.includes(value.currentId)||!Number.isSafeInteger(value.returnIndex)||value.returnIndex<0||value.returnIndex>2000)return null;
 const canonicalLabel=value.topic==='fresh'?'Fresh faces':value.topic==='revisit'?'Revisit skipped':CREWS.find(([flag])=>value.topic==='crew:'+flag)[1];
 return{topic:value.topic,topicLabel:canonicalLabel,topicIds:[...ids],deferredIds:[...deferred],returnIndex:value.returnIndex};
}
function candidates(voyage,rows,assignments,skipped){
 const done=new Set([...voyage.decisions.map(d=>d.id),...(voyage.deferredIds||[])]),ids=new Set(voyage.topicIds||[]);
 return rows.filter(c=>ids.has(c.id)&&!done.has(c.id)&&(voyage.topic==='fresh'?!assignments[c.id]&&!skipped.has(c.id):true));
}
function Picker({choices,onStart,onDuel}){
 const React=root.React,e=React.createElement,[selected,setSelected]=React.useState(''),choice=choices.find(c=>c.id===selected)||choices.find(c=>c.id==='fresh'),suggestion=suggested(choices);
 return e('details',{className:'voyage-topics'},e('summary',null,'Choose a topic'),e('div',{className:'voyage-topic-body'},
 suggestion&&e('div',{className:'voyage-suggestion'},e('p',null,'A route you could take: ',e('strong',null,suggestion.label)),e('button',{type:'button',onClick:()=>suggestion.duel?onDuel():onStart(suggestion)},suggestion.duel?'Open saved Duel':'Try this route')),
 e('label',{htmlFor:'voyage-topic'},'Or choose your own'),e('select',{id:'voyage-topic',value:choice?.id||'',onChange:event=>setSelected(event.target.value)},choices.map(c=>e('option',{key:c.id,value:c.id,disabled:!c.ids.length},c.label+' · '+c.ids.length))),
 e('p',{className:'voyage-topic-description'},choice?.description),e('button',{type:'button',disabled:!choice?.ids.length,onClick:()=>choice.duel?onDuel():onStart(choice)},choice?.duel?'Open saved Duel':'Start this topic'),
 e('p',{className:'voyage-topic-footnote'},'Your existing tiers stay until you choose. There is no right answer.')));
}
root.VoyageTopics={options,suggested,create,validateExtras,candidates,unresolvedIds,Picker};
})(typeof window!=='undefined'?window:globalThis);
