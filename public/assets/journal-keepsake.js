/* Captain's Journal: an honest, local-only snapshot. No inferred ranks. */
(function (root) {
  'use strict';
  const TIERS = ['S', 'A', 'B', 'C', 'D', 'F'];
  const COLORS = {S:'#a83832',A:'#b66c39',B:'#a18a42',C:'#76835b',D:'#537b88',F:'#78627f'};
  const canvases = new WeakMap();

  function buildJournalKeepsake(assignments = {}, tierOrders = {}, options = {}) {
    const characters = options.characters || (typeof CHARACTERS !== 'undefined' ? CHARACTERS : []);
    const unique = Array.from(new Map(characters.map(c => [String(c.id), c])).values());
    const skipped = new Set(Array.from(options.skippedIds || [], String));
    const entries = [], counts = {ranked:0, dontCare:0, skipped:0, unassigned:0, total:unique.length};
    const tierCounts = {};
    for (const tier of TIERS) {
      const members = unique.filter(c => assignments[c.id] === tier);
      const byId = new Map(members.map(c => [String(c.id), c]));
      const ordered = [], seen = new Set();
      for (const id of tierOrders[tier] || []) {
        const key = String(id);
        if (byId.has(key) && !seen.has(key)) { ordered.push(byId.get(key)); seen.add(key); }
      }
      // A partial refinement establishes order only among those actually compared.
      const evidence=options.tierEvidence?.[tier],confirmed=evidence?.kind==='precise';
      const scopedMembers=members.filter(c=>!evidence?.excludedIds?.includes(c.id)),scopedOrder=ordered.filter(c=>!evidence?.excludedIds?.includes(c.id));
      const fullyOrdered = scopedMembers.length <= 1 || confirmed && scopedOrder.length === scopedMembers.length;
      tierCounts[tier] = members.length;
      for (const c of [...ordered, ...members.filter(c => !seen.has(String(c.id)))]) {
        const archived=evidence?.excludedIds?.includes(c.id);
        entries.push({id:c.id, character:c, name:c.name, tier, refined:!archived&&confirmed&&scopedOrder.length>=2&&seen.has(String(c.id)), fullyOrdered:!archived&&fullyOrdered, orderKind:archived?'archived':seen.has(String(c.id))?(evidence?.kind||'legacy'):'unordered', tied:confirmed&&(evidence.ties||[]).some(group=>group.includes(c.id)&&group.filter(id=>byId.has(String(id))).length>1)});
      }
    }
    counts.ranked = entries.length;
    for (const c of unique) {
      if (assignments[c.id] === '?') counts.dontCare++;
      else if (!TIERS.includes(assignments[c.id])) {
        if (skipped.has(String(c.id))) counts.skipped++;
        else counts.unassigned++;
      }
    }
    const provisional = entries.some(e => !e.fullyOrdered);
    return {
      title:'Captain’s Journal', scopeLabel:options.scopeLabel || 'My current roster',
      entries:entries.slice(0,9), counts, tierCounts, provisional,
      omitted:Math.max(0, entries.length-9),
      coverage:`${counts.ranked} of ${counts.total} characters ranked`,
      caveat:provisional ? 'Within-tier order is provisional; this is not an exact top nine.' : entries.some(e=>e.tied)?'Equal preferences remain tied. No overall ranks implied.':'Tier order and your compared within-tier order. No overall ranks implied.',
      selectionLabel:entries.length > 9 ? 'Nine from my highest tiers' : 'My crew, so far'
    };
  }

  function fitText(ctx, text, x, y, width, size, family, color) {
    text = String(text);
    ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    let fontSize = size;
    do { ctx.font = `${fontSize}px ${family}`; fontSize--; } while (ctx.measureText(text).width > width && fontSize >= size * .72);
    while (ctx.measureText(text).width > width && text.length > 1) text = text.slice(0,-2).trimEnd() + '…';
    ctx.fillText(text,x,y);
  }

  async function renderJournalKeepsake(data) {
    if (canvases.has(data)) return canvases.get(data);
    const promise = (async () => {
      if (typeof document === 'undefined') throw new Error('Image export needs a browser.');
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      const canvas = document.createElement('canvas');
      const rows = Math.max(1, Math.ceil(data.entries.length / 3));
      canvas.width = 1080; canvas.height = 520 + rows * 330;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Your browser could not create the journal image.');
      const W=canvas.width,H=canvas.height,ink='#244a51',red='#9e4038',paper='#f3e6c9',muted='#776c54';
      const serif='"EB Garamond", Georgia, serif', display='"Pirata One", Georgia, serif';
      ctx.fillStyle=paper;ctx.fillRect(0,0,W,H);
      ctx.strokeStyle='#ae9568';ctx.lineWidth=2;ctx.strokeRect(24,24,W-48,H-48);
      ctx.strokeStyle='#d1bb8f';ctx.lineWidth=1;ctx.strokeRect(31,31,W-62,H-62);
      fitText(ctx,'ONE PIECE  /  A PERSONAL RECORD',64,79,952,19,'Georgia, serif',red);
      fitText(ctx,data.title,60,167,960,83,display,ink);
      fitText(ctx,data.selectionLabel,64,215,952,30,serif,ink);
      ctx.fillStyle=red;ctx.fillRect(64,240,952,3);
      fitText(ctx,data.scopeLabel,64,280,952,27,serif,ink);
      fitText(ctx,data.coverage,64,318,952,23,serif,muted);
      const pictures = await Promise.all(data.entries.map(async entry => {
        try {
          const portrait = typeof getEmbeddedPortrait === 'function' ? getEmbeddedPortrait(entry.id) : null;
          const image = portrait && typeof loadImageCrossOrigin === 'function' ? await loadImageCrossOrigin(portrait.src) : null;
          return {portrait,image};
        } catch (_) { return {portrait:null,image:null}; }
      }));
      data.entries.forEach((entry,i) => {
        const x=64+(i%3)*324,y=350+Math.floor(i/3)*330,sz=284;
        ctx.fillStyle='#e4d1a7';ctx.fillRect(x,y,304,304);
        ctx.strokeStyle='#b29768';ctx.strokeRect(x,y,304,304);
        ctx.fillStyle='#e7d9bb';ctx.fillRect(x+10,y+10,sz,224);
        const {portrait,image}=pictures[i];
        ctx.save();ctx.beginPath();ctx.rect(x+10,y+10,sz,224);ctx.clip();
        if(image) {
          if(typeof drawEmbeddedPortrait === 'function') drawEmbeddedPortrait(ctx,image,portrait,x+40,y+10,224);
          else { const scale=Math.min(sz/image.width,224/image.height);ctx.drawImage(image,x+10+(sz-image.width*scale)/2,y+10+(224-image.height*scale)/2,image.width*scale,image.height*scale); }
        } else {
          const initials=entry.name.replace(/[^A-Za-z\s]/g,' ').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('');
          fitText(ctx,initials,x+100,y+121,180,66,serif,ink);
          fitText(ctx,'Portrait unavailable',x+55,y+172,220,19,serif,muted);
        }
        ctx.restore();
        ctx.fillStyle=COLORS[entry.tier];ctx.fillRect(x+18,y+18,43,43);
        fitText(ctx,entry.tier,x+30,y+49,30,30,serif,'#fff6df');
        fitText(ctx,entry.name,x+12,y+264,280,25,serif,ink);
        // The shared footer states ordering once; individual cards stay quiet.
      });
      if (!data.entries.length) {
        fitText(ctx,'Every voyage starts somewhere.',84,459,910,46,serif,ink);
        fitText(ctx,'Place a character in S–F to begin your crew.',84,511,910,28,serif,muted);
        fitText(ctx,'No ranked characters yet. Your other decisions are recorded below.',84,558,910,25,serif,muted);
      }
      const fy=350+rows*330;
      ctx.fillStyle=red;ctx.fillRect(64,fy+3,952,2);
      fitText(ctx,`${data.counts.ranked} ranked  ·  ${data.counts.dontCare} don’t care  ·  ${data.counts.skipped} skipped  ·  ${data.counts.unassigned} unassigned`,64,fy+40,952,23,serif,ink);
      fitText(ctx,data.caveat,64,fy+77,952,22,serif,muted);
      fitText(ctx,data.omitted?`${data.omitted} more ranked characters are not pictured. Same-tier selection may be partial.`:'A personal snapshot, not a completed-roster claim.',64,fy+108,952,21,serif,muted);
      fitText(ctx,'ONE PIECE RANKER',64,H-42,952,15,'Georgia, serif',red);
      return canvas;
    })();
    canvases.set(data,promise);
    try { return await promise; } catch(error) {canvases.delete(data);throw error;}
  }

  async function exportJournalCardPNG(data, options = {}) {
    const canvas = options.canvas || await renderJournalKeepsake(data);
    const blob = await new Promise((resolve,reject) => {
      try {canvas.toBlob(value => value ? resolve(value) : reject(new Error('PNG export failed. Please try again.')), 'image/png');}
      catch (_) {reject(new Error('PNG export failed. Your browser could not save this image.'));}
    });
    if (options.download !== false) {
      const url=URL.createObjectURL(blob), link=document.createElement('a');
      try {link.href=url;link.download='captains-journal.png';document.body.appendChild(link);link.click();}
      finally {link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);}
    }
    return blob;
  }

  function JournalKeepsake({data}) {
    const ReactLib = typeof React !== 'undefined' ? React : root.React;
    const ref=ReactLib.useRef(null), [status,setStatus]=ReactLib.useState('loading');
    ReactLib.useEffect(()=>{
      let active=true; setStatus('loading');
      renderJournalKeepsake(data).then(canvas=>{
        if(!active || !ref.current)return;
        const target=ref.current;target.width=canvas.width;target.height=canvas.height;
        target.getContext('2d').drawImage(canvas,0,0);setStatus('ready');
      }).catch(()=>{if(active)setStatus('error');});
      return()=>{active=false;};
    },[data]);
    return ReactLib.createElement('figure',{style:{margin:0},'aria-busy':status==='loading'},
      ReactLib.createElement('canvas',{ref,role:'img','aria-label':`${data.title}. ${data.scopeLabel}. ${data.coverage}. ${data.entries.map(e=>e.name+', tier '+e.tier).join('; ')}. ${data.caveat}`,style:{display:status==='ready'?'block':'none',width:'100%',height:'auto',boxShadow:'0 5px 20px #49371e20'}}),
      status!=='ready'&&ReactLib.createElement('p',{role:'status'},status==='error'?'The journal preview could not be prepared. Your entries are available as text below.':'Preparing your journal…'),
      ReactLib.createElement('figcaption',null,ReactLib.createElement('details',{className:'captain-card-text'},
        ReactLib.createElement('summary',null,'Read card as text'),
        ReactLib.createElement('p',null,data.scopeLabel,'. ',data.coverage,'. ',data.counts.dontCare,' Don’t Care, ',data.counts.skipped,' skipped, ',data.counts.unassigned,' untouched.'),
        ReactLib.createElement('ul',null,data.entries.map(entry=>ReactLib.createElement('li',{key:entry.id},entry.name,' · tier ',entry.tier))),
        ReactLib.createElement('p',null,data.caveat,data.omitted?' '+data.omitted+' more ranked characters are not pictured.':''))));
  }
  Object.assign(root,{buildJournalKeepsake,renderJournalKeepsake,exportJournalCardPNG,JournalKeepsake});
})(typeof window !== 'undefined' ? window : globalThis);
