/* Browser-only appearance preferences. These never alter ranking or account data. */
(function(root){
  'use strict';
  const KEY='op-ranker-appearance-v1', THEMES=['light','dark','egghead','system'];
  const LABELS={light:'Grand Line (Light)',dark:'Midnight (Dark)',egghead:'Egghead (Sci-Fi)',system:'System'};
  const ICONS={light:'☀',dark:'☾',egghead:'⚛',system:'◐'};
  function read(){try{const v=JSON.parse(root.localStorage.getItem(KEY)||'{}');return {theme:THEMES.includes(v.theme)?v.theme:'light',sound:v.sound===true};}catch{return {theme:'light',sound:false};}}
  let preference=read();
  const media=root.matchMedia?.('(prefers-color-scheme: dark)');
  function apply(){const resolved=preference.theme==='system'?(media?.matches?'dark':'light'):preference.theme;root.document.documentElement.dataset.theme=resolved;root.document.documentElement.style.colorScheme=resolved==='light'?'light':'dark';}
  function set(patch){preference={...preference,...patch};if(!THEMES.includes(preference.theme))preference.theme='light';try{root.localStorage.setItem(KEY,JSON.stringify(preference));}catch{/* Preferences still work for this visit. */}apply();}
  apply();media?.addEventListener?.('change',apply);
  function Picker(){const React=root.React,e=React.createElement,[theme,setTheme]=React.useState(()=>preference.theme);return e('details',{className:'journal-theme'},e('summary',{'aria-label':'Appearance: '+theme},e('span',{'aria-hidden':true},ICONS[theme]||'☀'),e('span',null,'Theme')),e('div',{className:'journal-theme-options',role:'group','aria-label':'Appearance preferences'},THEMES.map(value=>e('button',{key:value,type:'button','aria-label':value[0].toUpperCase()+value.slice(1),'aria-pressed':theme===value,onClick:event=>{set({theme:value});setTheme(value);event.currentTarget.closest('details').open=false;event.currentTarget.closest('details').querySelector('summary').focus();}},LABELS[value]||value)),root.WantedPosters&&e(root.WantedPosters.Toggle)));}
  root.JournalAppearance={read:()=>({...preference}),set,Picker};
})(window);
