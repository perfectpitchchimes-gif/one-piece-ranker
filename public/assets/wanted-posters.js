/* Decorative appearance only: never reads or writes ranking/account saves. */
(function(root){
  'use strict';
  const KEY='op-ranker-wanted-posters-v1';
  const listeners=new Set();
  function stored(){try{return JSON.parse(root.localStorage.getItem(KEY)||'{}').enabled===true;}catch{return false;}}
  let enabled=stored();
  function apply(){root.document.documentElement.dataset.wantedPosters=enabled?'on':'off';}
  function publish(){apply();listeners.forEach(listener=>listener(enabled));}
  function set(value){enabled=value===true;try{root.localStorage.setItem(KEY,JSON.stringify({enabled}));}catch{/* Still works for this visit. */}publish();}
  function subscribe(listener){listeners.add(listener);return()=>listeners.delete(listener);}
  apply();
  root.addEventListener?.('storage',event=>{if(event.key===KEY||event.key===null){enabled=stored();publish();}});
  function Toggle(){
    const React=root.React,e=React.createElement,[on,setOn]=React.useState(()=>enabled);
    React.useEffect(()=>subscribe(setOn),[]);
    return e('div',{className:'wanted-mode-control'},
      e('button',{type:'button',className:'wanted-mode-toggle',role:'switch','aria-checked':on,'aria-describedby':'wanted-mode-description',onClick:()=>set(!enabled)},
        e('span',null,'Wanted Poster Mode'),e('span',{className:'wanted-mode-switch','aria-hidden':true})),
      e('p',{id:'wanted-mode-description'},'Authentic Grand Line Marine bounty posters. Decorative, with no added bounty amounts.'));
  }
  function formatPosterName(raw){
    const clean=String(raw||'').split(' / ')[0].trim();
    return clean.replace(/\s+/g,' · ');
  }
  function Chrome({name='',onlyAlive=false}){
    const e=root.React.createElement;
    const displayName=formatPosterName(name);
    return e('span',{className:'wanted-poster-chrome','aria-hidden':true},
      e('span',{className:'wanted-poster-rule'},null),
      e('span',{className:'wanted-poster-title'},'WANTED'),
      e('span',{className:'wanted-poster-footer'},
        e('span',{className:'wanted-poster-subtitle'+(onlyAlive?' is-only-alive':'')},onlyAlive?'ONLY ALIVE':'DEAD OR ALIVE'),
        e('span',{className:'wanted-poster-name'+(displayName.length>18?' is-long':'')},displayName),
        e('span',{className:'wanted-poster-bottom'},
          e('span',{className:'wanted-poster-fine'},'KONO SAKUHIN HA FICTION · GRAND LINE LEDGER'),
          e('span',{className:'wanted-poster-marine'},'MARINE'))));
  }
  root.WantedPosters={read:()=>enabled,set,subscribe,Toggle,Chrome};
})(window);
