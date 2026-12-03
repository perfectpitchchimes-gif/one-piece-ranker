/* Reversible presentation, never a change to artwork, identity, or ranking data. */
function portraitTreatment(record, id) {
  if (!record?.asset || record.crop || typeof PORTRAIT_TREATMENTS === 'undefined') return null;
  const treatment = PORTRAIT_TREATMENTS[id];
  if (!treatment || treatment.asset !== (record.originalAsset || record.asset)) return null;
  const framing = typeof PORTRAIT_FRAMING_UPDATES !== 'undefined' ? PORTRAIT_FRAMING_UPDATES[id] : null;
  const resolved = framing?.asset === treatment.asset ? { ...treatment, ...framing } : treatment;
  return record.displayWidth && record.displayHeight ? { ...resolved, width:record.displayWidth, height:record.displayHeight } : resolved;
}
function portraitTreatmentGeometry(treatment) {
  if (!treatment || !(treatment.zoom > 1)) return null;
  const scale = 100 / Math.max(treatment.width, treatment.height) * treatment.zoom;
  const width = treatment.width * scale, height = treatment.height * scale;
  return { width, height, left: 50 - width * treatment.x / 100,
    top: treatment.y === 0 ? 0 : 50 - height * treatment.y / 100 };
}
function portraitDisplayStyle(record, id) {
  const t = portraitTreatment(record, id);
  if (!t || !(t.zoom > 1)) return embeddedPortraitStyle(record);
  // Container units preserve the source aspect ratio in square cards and the
  // taller/wider responsive Judge window, without changing the window's size.
  const ratio=t.width/t.height, z=t.zoom;
  return { position:'absolute',
    left:`calc(50cqw - min(${z*t.x}cqw, ${ratio*z*t.x}cqh))`,
    top:t.y===0?'0':`calc(50cqh - min(${z*t.y/ratio}cqw, ${z*t.y}cqh))`,
    width:`min(${100*z}cqw, ${100*ratio*z}cqh)`,
    height:`min(${100*z/ratio}cqw, ${100*z}cqh)`,
    objectFit:'contain', maxWidth:'none' };
}
function portraitDisplayBackground(record, id, fallback) {
  const t = portraitTreatment(record, id);
  if (!t) return fallback;
  return t.fill || `linear-gradient(${t.angle}deg,${t.stops.map(([position,color])=>`${color} ${position}%`).join(',')})`;
}
function drawPortraitDisplay(ctx, img, record, id, x, y, size, fallback) {
  const t = portraitTreatment(record, id);
  let fill = fallback;
  if (t) {
    const gradient = ctx.createLinearGradient(x,y,t.angle===90?x+size:x,t.angle===90?y:y+size);
    t.stops.forEach(([position,color])=>gradient.addColorStop(position/100,color));
    fill=gradient;
  }
  ctx.fillStyle=fill;
  ctx.fillRect(x,y,size,size);
  const geometry=portraitTreatmentGeometry(t);
  if (!geometry) return drawEmbeddedPortrait(ctx,img,record,x,y,size);
  if (!(img.naturalWidth||img.width) || !(img.naturalHeight||img.height)) return false;
  ctx.drawImage(img,x+geometry.left*size/100,y+geometry.top*size/100,geometry.width*size/100,geometry.height*size/100);
  return true;
}
