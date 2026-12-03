/* Fill reviewed empty slots only. Never replace an existing portrait or save. */
const getPortraitBeforeAdditions = getEmbeddedPortrait;
const isLocalPortraitBeforeAdditions = isLocalPortraitSource;
const portraitExportBeforeAdditions = portraitExportSource;
const ADDED_PORTRAIT_PATHS = new Set(Object.values(PORTRAIT_ADDITIONS).map(record => record.src));
getEmbeddedPortrait = function(id) {
  const original = getPortraitBeforeAdditions(id);
  if (original) return original;
  const addition = PORTRAIT_ADDITIONS[id];
  return addition && addition.id === Number(id) ? { ...addition } : null;
};
isLocalPortraitSource = function(url) {
  return isLocalPortraitBeforeAdditions(url) || (typeof url === 'string' && /^assets\/portraits\/[a-f0-9]{64}\.jpg$/.test(url) && ADDED_PORTRAIT_PATHS.has(url));
};
let addedPortraitExportPromise;
function loadAddedPortraitExportData() {
  if (addedPortraitExportPromise) return addedPortraitExportPromise;
  addedPortraitExportPromise = new Promise((resolve,reject) => {
    let frame,timer,settled=false;
    const finish=(error,data)=>{if(settled)return;settled=true;clearTimeout(timer);frame?.remove();error?reject(error):resolve(data);};
    try {
      frame=document.createElement('iframe');frame.hidden=true;frame.setAttribute('aria-hidden','true');frame.title='Offline added portrait export';document.body.appendChild(frame);
      timer=setTimeout(()=>finish(new Error('Added portrait export timed out.')),30000);
      const script=frame.contentDocument.createElement('script');
      script.src=new URL(ADDED_PORTRAIT_EXPORT_BUNDLE,window.location.href).href;
      script.onload=()=>{
        const data=frame.contentWindow.ADDED_PORTRAIT_EXPORT;
        if(!data || [...ADDED_PORTRAIT_PATHS].some(path=>!/^data:image\/jpeg;base64,/.test(data[path]||'')))return finish(new Error('Added portrait export source mismatch.'));
        finish(null,data);
      };
      script.onerror=()=>finish(new Error('Added portrait export unavailable.'));
      frame.contentDocument.head.appendChild(script);
    } catch(error) {finish(error);}
  });
  return addedPortraitExportPromise;
}
portraitExportSource = async function(url) {
  if(!ADDED_PORTRAIT_PATHS.has(url))return portraitExportBeforeAdditions(url);
  if(typeof window==='undefined' || window.location?.protocol!=='file:')return url;
  try{return (await loadAddedPortraitExportData())[url] || null;}
  catch{return null;}
};
