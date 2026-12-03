/* Additive, hash-guarded display sources. Original artwork records stay intact. */
const getOriginalEmbeddedPortrait = getEmbeddedPortrait;
const getOriginalPortraitExportSource = portraitExportSource;
const isOriginalLocalPortraitSource = isLocalPortraitSource;
const UPGRADED_PORTRAIT_PATHS = new Set(Object.values(PORTRAIT_UPGRADES).map(record => record.src));
getEmbeddedPortrait = function(id) {
  const original = getOriginalEmbeddedPortrait(id), upgrade = PORTRAIT_UPGRADES[id];
  if (!original || !upgrade || upgrade.originalAsset !== original.asset) return original;
  return { ...original, asset:upgrade.asset, src:upgrade.src,
    originalAsset:original.asset, originalSrc:original.src,
    displayWidth:upgrade.width*(upgrade.sourceCrop?.[2]||1), displayHeight:upgrade.height*(upgrade.sourceCrop?.[3]||1),
    sourceCrop:upgrade.sourceCrop||null, sourceWidth:upgrade.width, sourceHeight:upgrade.height };
};
isLocalPortraitSource = function(url) {
  return isOriginalLocalPortraitSource(url) || (typeof url === 'string' && /^assets\/portraits\/[a-f0-9]{64}\.(?:webp|png|jpg)$/.test(url) && UPGRADED_PORTRAIT_PATHS.has(url));
};
let upgradedPortraitExportPromise;
function loadUpgradedPortraitExportData() {
  if (upgradedPortraitExportPromise) return upgradedPortraitExportPromise;
  upgradedPortraitExportPromise = new Promise((resolve,reject) => {
    let frame, timer, settled=false;
    const finish=(error,data)=>{if(settled)return;settled=true;clearTimeout(timer);frame?.remove();error?reject(error):resolve(data);};
    try {
      frame=document.createElement('iframe');frame.hidden=true;frame.setAttribute('aria-hidden','true');frame.title='Offline upgraded portrait export';document.body.appendChild(frame);
      timer=setTimeout(()=>finish(new Error('Upgraded portrait export timed out.')),30000);
      let next=0;
      const loadNext=()=>{
        if(settled)return;
        if(next===UPGRADED_PORTRAIT_EXPORT_BUNDLES.length){
          const data=frame.contentWindow.UPGRADED_PORTRAIT_EXPORT;
          if(!data || [...UPGRADED_PORTRAIT_PATHS].some(path=>!/^data:image\/(?:png|webp|jpeg);base64,/.test(data[path]||''))) return finish(new Error('Upgraded export source mismatch.'));
          return finish(null,data);
        }
        const script=frame.contentDocument.createElement('script');
        script.src=new URL(UPGRADED_PORTRAIT_EXPORT_BUNDLES[next++],window.location.href).href;
        script.onload=loadNext;
        script.onerror=()=>finish(new Error('Upgraded portrait export unavailable.'));
        frame.contentDocument.head.appendChild(script);
      };
      loadNext();
    } catch(error) {finish(error);}
  });
  return upgradedPortraitExportPromise;
}
portraitExportSource = async function(url) {
  if (!UPGRADED_PORTRAIT_PATHS.has(url)) return getOriginalPortraitExportSource(url);
  if (typeof window === 'undefined' || window.location?.protocol !== 'file:') return url;
  try { return (await loadUpgradedPortraitExportData())[url] || null; }
  catch { return null; }
};
// Matched source rectangles preserve each original thumbnail's aspect ratio.
// The source file is not cropped or repainted; clipping is display-only.
const originalEmbeddedPortraitStyle = embeddedPortraitStyle;
const originalDrawEmbeddedPortrait = drawEmbeddedPortrait;
embeddedPortraitStyle = function(record) {
  if (!record?.sourceCrop) return originalEmbeddedPortraitStyle(record);
  const [x,y,w,h]=record.sourceCrop, W=record.sourceWidth,H=record.sourceHeight;
  const ratio=W*w/(H*h);
  return {position:'absolute',
    width:`min(${100/w}cqw, ${100*W/(H*h)}cqh)`,
    height:`min(${100*H/(W*w)}cqw, ${100/h}cqh)`,
    left:`calc(50cqw - min(${50+100*x/w}cqw, ${ratio*(50+100*x/w)}cqh))`,
    top:`calc(50cqh - min(${(50+100*y/h)/ratio}cqw, ${50+100*y/h}cqh))`,
    clipPath:`inset(${y*100}% ${(1-x-w)*100}% ${(1-y-h)*100}% ${x*100}%)`,
    objectFit:'contain',maxWidth:'none'};
};
drawEmbeddedPortrait = function(ctx,img,record,x,y,size) {
  if (!record?.sourceCrop) return originalDrawEmbeddedPortrait(ctx,img,record,x,y,size);
  const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height;
  if(!W||!H)return false;
  const [sx,sy,sw,sh]=record.sourceCrop, scale=Math.min(size/(W*sw),size/(H*sh)),dw=W*sw*scale,dh=H*sh*scale;
  ctx.drawImage(img,sx*W,sy*H,sw*W,sh*H,x+(size-dw)/2,y+(size-dh)/2,dw,dh);return true;
};
