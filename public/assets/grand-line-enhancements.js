/* Grand Line Collector's UI Power-Ups:
   - Ctrl+K Command Palette
   - Poster Frames quick toggle
   - Roster Saga Strip
   - Board Saga Filter & Density selector
   - Judge Canon Fact Badges
   - 1-Click Discord-ready "Captain's Card" Wanted Poster Collage PNG Exporter
   - Copyable Deep Link button
   - Strictly opt-in Nautical Web Audio cues (gated on JournalAppearance.read().sound)
*/
(function (global) {
  'use strict';

  /* ---------- Opt-In Nautical Audio Cues (never opens audio while muted) ---------- */
  let glAudioCtx = null;
  function isSoundOn() {
    try { return Boolean(global.JournalAppearance && global.JournalAppearance.read().sound); }
    catch { return false; }
  }
  function getAudioCtx() {
    if (!isSoundOn()) return null;
    const Ctor = global.AudioContext || global.webkitAudioContext;
    if (!Ctor) return null;
    try {
      if (!glAudioCtx || glAudioCtx.state === 'closed') glAudioCtx = new Ctor();
      if (glAudioCtx.state === 'suspended') glAudioCtx.resume().catch(() => {});
      return glAudioCtx;
    } catch { return null; }
  }
  const NauticalAudio = Object.freeze({
    playPageFlip() {
      if (global.GrandLineSFX && global.GrandLineSFX.play('page-flip')) return;
    },
    playDenDenMushi() {
      if (global.GrandLineSFX && global.GrandLineSFX.play('den-den-mushi')) return;
    },
    playClashImpact() {
      if (global.GrandLineSFX && global.GrandLineSFX.play('clash-impact')) return;
    },
    playEquipCosmetic() {
      if (global.GrandLineSFX && global.GrandLineSFX.play('equip-cosmetic')) return;
    }
  });

  /* ---------- Illustrated Oda UI Icon Component ---------- */
  function UiIcon({ name, size = 18, className = '' }) {
    const React = global.React;
    return React.createElement('img', {
      src: `assets/ui-icons/${name}.png`,
      alt: '',
      'aria-hidden': true,
      decoding: 'async',
      className: 'gl-ui-icon' + (className ? ' ' + className : ''),
      style: { width: size, height: size }
    });
  }

  /* ---------- Header Utility Pills ---------- */
  function QuickJumpButton({ onOpen }) {
    const React = global.React;
    const e = React.createElement;
    return e('button', {
      type: 'button',
      className: 'gl-utility-pill',
      'aria-label': 'Quick jump to any character, arc, or tab (Ctrl+K)',
      title: 'Quick jump to any character, arc, or tab (Ctrl+K)',
      onClick: onOpen
    }, e(UiIcon, { name: 'spyglass', size: 17 }), e('span', null, 'Quick Jump'), e('span', { className: 'gl-kbd', 'aria-hidden': true }, 'Ctrl K'));
  }

  function PosterFramesButton() {
    const React = global.React;
    const e = React.createElement;
    const wp = global.WantedPosters;
    const [on, setOn] = React.useState(() => (wp ? wp.read() : false));
    React.useEffect(() => (wp ? wp.subscribe(setOn) : undefined), [wp]);
    if (!wp) return null;
    return e('button', {
      type: 'button',
      className: 'gl-utility-pill',
      'aria-pressed': on,
      'aria-label': on ? 'Disable Wanted Poster frames' : 'Enable Wanted Poster frames',
      title: 'Toggle classic Wanted Poster frames across portraits',
      onClick: () => { wp.set(!on); NauticalAudio.playPageFlip(); }
    }, e(UiIcon, { name: 'wanted-scroll', size: 17 }), e('span', null, on ? 'Posters On' : 'Poster Frames'));
  }

  function CopyLinkButton({ hashPath, label = 'Copy Link', ariaLabel }) {
    const React = global.React;
    const e = React.createElement;
    const [copied, setCopied] = React.useState(false);

    const handleCopy = async () => {
      try {
        const url = new URL(global.location.href);
        url.hash = hashPath;
        if (global.navigator?.clipboard?.writeText) {
          await global.navigator.clipboard.writeText(url.toString());
        } else {
          const ta = document.createElement('textarea');
          ta.value = url.toString();
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          ta.remove();
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      } catch {
        setCopied(false);
      }
    };

    return e('button', {
      type: 'button',
      className: 'gl-copy-link-btn',
      'aria-label': ariaLabel || label,
      onClick: handleCopy
    },
      !copied && e(UiIcon, { name: 'anchor-link', size: 15 }),
      e('span', null, copied ? '✓ Link Copied!' : label)
    );
  }

  /* ---------- Judge Canon Fact Badges ---------- */
  function cleanFactText(str) {
    return String(str || '').replace(/[\s.]+$/g, '').trim();
  }

  function JudgeFactBadges({ char, displayFields, currentTier, sagaColors, tierInfo }) {
    const React = global.React;
    const e = React.createElement;
    if (!char) return null;
    const fields = displayFields || char;
    const pair = sagaColors && sagaColors[char.saga];
    const dotBg = Array.isArray(pair) ? pair[0] : '#c89d4c';
    const rawRace = cleanFactText(fields.race);
    const race = rawRace && rawRace !== 'Unknown' && !/^not verified$/i.test(rawRace) ? rawRace : null;
    const isEggheadNew = Number(char.id) >= 1258;
    const tInfo = currentTier && tierInfo && tierInfo[currentTier];
    const dbMeta = global.CharacterDBIndex?.getMeta?.(char.id);
    const eraLabel = dbMeta?.era
      ? (dbMeta.ch != null && dbMeta.ch > 0 ? `${dbMeta.era} · Ch. ${dbMeta.ch}` : dbMeta.era)
      : (char.saga ? char.saga + ' Saga' : null);

    return e('div', { className: 'gl-judge-facts', 'aria-label': 'Character tags' },
      eraLabel && e('span', { className: 'gl-fact-chip' },
        e('span', { className: 'gl-saga-dot', style: { background: dotBg }, 'aria-hidden': true }),
        e('span', null, eraLabel)
      ),
      race && e('span', { className: 'gl-fact-chip' }, race),
      isEggheadNew && e('span', { className: 'gl-fact-chip is-egghead' }, 'Egghead · Ep. 1138'),
      global.GrandLineSecrets?.BirthdayPill && e(global.GrandLineSecrets.BirthdayPill, { charId: char.id }),
      currentTier && tInfo && e('span', {
        className: 'gl-fact-chip is-tier',
        style: { background: tInfo.bg, color: tInfo.text, borderColor: 'rgba(20,14,8,0.45)' }
      }, `Tier ${currentTier}`)
    );
  }

  /* ---------- 1-Click Discord-Ready Captain's Card PNG Exporter ---------- */
  function loadImg(src) {
    return new Promise(resolve => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => resolve(null), 4000);
      img.onload = () => { clearTimeout(timer); resolve(img.naturalWidth > 0 ? img : null); };
      img.onerror = () => { clearTimeout(timer); resolve(null); };
      img.src = src;
    });
  }

  async function renderCaptainsCardPng({
    characters,
    assignments,
    tierOrders,
    arcAssignments,
    arcTierOrders,
    bountyLabel,
    tierInfo
  }) {
    const W = 1280, H = 860;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    let pirateName = 'Grand Line Captain';
    let flairTitle = '';
    try {
      const savedName = localStorage.getItem('op-community-display-name-v1');
      if (savedName && savedName.trim()) pirateName = savedName.trim();
      const savedTitle = localStorage.getItem('op-community-flair-title-v1');
      if (savedTitle && savedTitle.trim()) flairTitle = savedTitle.trim();
    } catch {}

    const byId = new Map((characters || []).map(c => [c.id, c]));
    const TIER_ORDER = ['S+', 'S', 'A', 'B', 'C', 'D', 'F'];
    const topChars = [];
    for (const t of TIER_ORDER) {
      const inTier = Object.entries(assignments || {})
        .filter(([, tier]) => tier === t)
        .map(([id]) => Number(id));
      const order = (tierOrders && tierOrders[t]) || [];
      const ordered = [...order.filter(id => inTier.includes(id)), ...inTier.filter(id => !order.includes(id))];
      for (const id of ordered) {
        const c = byId.get(id);
        if (c && topChars.length < 9) topChars.push({ char: c, tier: t });
      }
      if (topChars.length >= 9) break;
    }

    const totalCharRanked = Object.values(assignments || {}).filter(t => t && t !== '?').length;
    const totalArcRanked = Object.values(arcAssignments || {}).filter(t => t && t !== '?').length;

    // Determine #1 Story Arc & Favorite Saga
    const arcs = (global.ArcRanker && global.ArcRanker.ARCS) || [];
    const arcById = (global.ArcRanker && global.ArcRanker.ARC_BY_ID) || {};
    let topArc = null;
    for (const t of TIER_ORDER) {
      const inTier = Object.entries(arcAssignments || {}).filter(([, tier]) => tier === t).map(([id]) => id);
      const ord = (arcTierOrders && arcTierOrders[t]) || [];
      const firstId = ord.find(id => inTier.includes(id)) || inTier[0];
      if (firstId && arcById[firstId]) { topArc = { arc: arcById[firstId], tier: t }; break; }
    }
    const TIER_SCORE = { 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
    const sagaTotals = {};
    for (const a of arcs) {
      const t = arcAssignments && arcAssignments[a.id];
      if (!t || !TIER_SCORE[t]) continue;
      if (!sagaTotals[a.saga]) sagaTotals[a.saga] = { saga: a.saga, sum: 0, n: 0 };
      sagaTotals[a.saga].sum += TIER_SCORE[t];
      sagaTotals[a.saga].n++;
    }
    const favSaga = Object.values(sagaTotals).sort((a, b) => b.sum / b.n - a.sum / a.n || b.n - a.n)[0] || null;

    // 1. Background — Sunlit Oda Grand Line Ocean + Parchment Sheet
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#0a2333');
    bgGrad.addColorStop(0.5, '#154459');
    bgGrad.addColorStop(1, '#081b28');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle nautical compass rings in ocean border
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 203, 130, 0.14)';
    ctx.lineWidth = 1.5;
    for (const [cx, cy] of [[42, 42], [W - 42, 42], [42, H - 42], [W - 42, H - 42]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 94, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Inner parchment folio with Oda manga ink border
    const pad = 26;
    const folioGrad = ctx.createLinearGradient(pad, pad, pad, H - pad);
    folioGrad.addColorStop(0, '#fbf1d7');
    folioGrad.addColorStop(1, '#ebd4a2');
    ctx.fillStyle = folioGrad;
    ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);

    ctx.strokeStyle = '#1b1610';
    ctx.lineWidth = 4;
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
    ctx.strokeStyle = '#b18944';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 8, pad + 8, W - (pad + 8) * 2, H - (pad + 8) * 2);

    // Halftone corner accent
    ctx.fillStyle = 'rgba(138, 102, 48, 0.13)';
    for (let x = pad + 18; x < pad + 130; x += 10) {
      for (let y = pad + 18; y < pad + 84; y += 10) {
        if ((x - pad) + (y - pad) < 130) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Header masthead
    ctx.fillStyle = '#14222c';
    ctx.fillRect(pad + 18, pad + 16, W - (pad + 18) * 2, 94);
    ctx.strokeStyle = '#e6c16d';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 18, pad + 16, W - (pad + 18) * 2, 94);

    ctx.fillStyle = '#ebcb82';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillText('WORLD ECONOMIC JOURNAL · ONE PIECE RANKER (EP. 1138 / CH. 1104)', pad + 38, pad + 44);

    ctx.fillStyle = '#fff7e2';
    ctx.font = '700 38px Georgia, serif';
    const nameUpper = pirateName.toUpperCase().slice(0, 24);
    ctx.fillText(nameUpper, pad + 38, pad + 89);

    if (flairTitle) {
      const nameW = ctx.measureText(nameUpper).width;
      const badgeX = pad + 54 + nameW;
      if (badgeX < W - pad - 340) {
        const titleUpper = ('★ ' + flairTitle.toUpperCase()).slice(0, 26);
        ctx.font = '700 13px Georgia, serif';
        const tw = ctx.measureText(titleUpper).width;
        ctx.fillStyle = 'rgba(241, 194, 78, 0.2)';
        ctx.fillRect(badgeX, pad + 62, tw + 22, 28);
        ctx.strokeStyle = '#e6c16d';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(badgeX, pad + 62, tw + 22, 28);
        ctx.fillStyle = '#ffe99e';
        ctx.fillText(titleUpper, badgeX + 11, pad + 81);
      }
    }

    // Right side Bounty stamp
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ebcb82';
    ctx.font = '700 12px Georgia, serif';
    ctx.fillText('CAPTAIN BOUNTY', W - pad - 38, pad + 44);
    ctx.fillStyle = '#fff5d6';
    ctx.font = '700 36px Georgia, serif';
    ctx.fillText(bountyLabel || '฿0', W - pad - 38, pad + 88);
    ctx.textAlign = 'left';

    // Load portraits for top 9 characters
    const loadedImgs = await Promise.all(
      topChars.map(async item => {
        const rec = typeof global.getEmbeddedPortrait === 'function' ? global.getEmbeddedPortrait(item.char.id) : null;
        if (!rec || !rec.src) return { item, rec: null, img: null };
        const exportSrc = typeof global.portraitExportSource === 'function'
          ? await global.portraitExportSource(rec.src).catch(() => rec.src)
          : rec.src;
        const img = await loadImg(exportSrc || rec.src);
        return { item, rec, img };
      })
    );

    const flagship = loadedImgs[0] || null;
    const isCrownedSPlus = Boolean(flagship && flagship.item.tier === 'S+');
    const crewSlots = loadedImgs.slice(1, 9);

    // 2. Left Column — Giant Gold-Foil S+ Pirate King Shrine Wanted Poster
    const shrineX = pad + 26;
    const shrineY = pad + 132;
    const shrineW = 374;
    const shrineH = 548;

    // Gold aura + shadow
    ctx.save();
    ctx.shadowColor = isCrownedSPlus ? 'rgba(218, 160, 28, 0.52)' : 'rgba(27, 22, 16, 0.28)';
    ctx.shadowBlur = isCrownedSPlus ? 24 : 12;
    ctx.shadowOffsetX = 4;
    ctx.shadowOffsetY = 6;
    const sGrad = ctx.createLinearGradient(shrineX, shrineY, shrineX, shrineY + shrineH);
    if (isCrownedSPlus) {
      sGrad.addColorStop(0, '#fff3bd');
      sGrad.addColorStop(0.5, '#f0c457');
      sGrad.addColorStop(1, '#cf9424');
    } else {
      sGrad.addColorStop(0, '#fae7bb');
      sGrad.addColorStop(1, '#dec082');
    }
    ctx.fillStyle = sGrad;
    ctx.fillRect(shrineX, shrineY, shrineW, shrineH);
    ctx.restore();

    ctx.strokeStyle = '#1b1610';
    ctx.lineWidth = 4;
    ctx.strokeRect(shrineX, shrineY, shrineW, shrineH);
    ctx.strokeStyle = isCrownedSPlus ? '#8a1f16' : '#856028';
    ctx.lineWidth = 2;
    ctx.strokeRect(shrineX + 8, shrineY + 8, shrineW - 16, shrineH - 16);

    // Crown Ribbon Banner
    ctx.fillStyle = isCrownedSPlus ? '#8d1914' : '#1c3544';
    ctx.fillRect(shrineX + 18, shrineY + 16, shrineW - 36, 30);
    ctx.strokeStyle = '#f2cf70';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(shrineX + 18, shrineY + 16, shrineW - 36, 30);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff3c4';
    ctx.font = '800 13px Georgia, serif';
    ctx.fillText(
      isCrownedSPlus ? '★  PIRATE KING · EXCLUSIVE S+  ★' : '★  #1 FLAGSHIP FAVORITE  ★',
      shrineX + shrineW / 2,
      shrineY + 36
    );

    // Giant WANTED header
    ctx.fillStyle = '#201408';
    ctx.font = '900 42px Georgia, serif';
    ctx.fillText('WANTED', shrineX + shrineW / 2, shrineY + 88);

    // Giant Shrine Portrait
    const spSize = 304;
    const spX = shrineX + Math.round((shrineW - spSize) / 2);
    const spY = shrineY + 98;
    ctx.fillStyle = '#e5cfa0';
    ctx.fillRect(spX, spY, spSize, spSize);
    if (flagship && flagship.img) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(spX, spY, spSize, spSize);
      ctx.clip();
      if (typeof global.drawPortraitDisplay === 'function') {
        global.drawPortraitDisplay(ctx, flagship.img, flagship.rec, flagship.item.char.id, spX, spY, spSize, '#e5cfa0');
      } else {
        ctx.drawImage(flagship.img, spX, spY, spSize, spSize);
      }
      ctx.restore();
    } else if (flagship) {
      ctx.fillStyle = '#24404e';
      ctx.fillRect(spX, spY, spSize, spSize);
      ctx.fillStyle = '#fff5dc';
      ctx.font = '700 84px Georgia, serif';
      ctx.fillText((flagship.item.char.name || '?').slice(0, 2).toUpperCase(), spX + spSize / 2, spY + spSize / 2 + 28);
    } else {
      ctx.fillStyle = 'rgba(27,22,16,0.08)';
      ctx.fillRect(spX, spY, spSize, spSize);
      ctx.fillStyle = 'rgba(27,22,16,0.45)';
      ctx.font = '700 18px Georgia, serif';
      ctx.fillText('CROWN YOUR S+ PIRATE KING', spX + spSize / 2, spY + spSize / 2 + 6);
    }
    ctx.strokeStyle = '#1b1610';
    ctx.lineWidth = 3;
    ctx.strokeRect(spX, spY, spSize, spSize);

    // Angled S+ or #1 Seal on Shrine Portrait
    if (flagship) {
      const fMeta = (tierInfo && tierInfo[flagship.item.tier]) || { bg: '#d49a1a', text: '#1f1102' };
      ctx.save();
      ctx.translate(spX + spSize - 30, spY + 30);
      ctx.rotate(0.16);
      ctx.fillStyle = isCrownedSPlus ? '#f5c23b' : fMeta.bg;
      ctx.fillRect(-30, -22, 60, 44);
      ctx.strokeStyle = '#1b1610';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(-30, -22, 60, 44);
      ctx.fillStyle = isCrownedSPlus ? '#1f1102' : fMeta.text;
      ctx.font = '900 24px Georgia, serif';
      ctx.fillText(flagship.item.tier, 0, 9);
      ctx.restore();
    }

    ctx.fillStyle = '#3b2814';
    ctx.font = '800 13px Georgia, serif';
    ctx.fillText('DEAD OR ALIVE', shrineX + shrineW / 2, spY + spSize + 24);

    if (flagship) {
      const fName = flagship.item.char.name || '';
      ctx.fillStyle = '#1b1208';
      ctx.font = fName.length > 18 ? '900 23px Georgia, serif' : '900 29px Georgia, serif';
      ctx.fillText(fName.slice(0, 24), shrineX + shrineW / 2, spY + spSize + 60);
      ctx.fillStyle = '#4f381b';
      ctx.font = 'italic 16px Georgia, serif';
      const subLine = [flagship.item.char.aff, flagship.item.char.saga ? flagship.item.char.saga + ' Saga' : ''].filter(Boolean).join(' · ');
      ctx.fillText(subLine.slice(0, 38), shrineX + shrineW / 2, spY + spSize + 86);
    }

    ctx.fillStyle = 'rgba(42, 28, 12, 0.55)';
    ctx.font = '700 11px Georgia, serif';
    ctx.fillText('M A R I N E', shrineX + shrineW / 2, shrineY + shrineH - 20);

    // 3. Right Column — Top 8 Crew Wanted Mini-Posters (2 rows × 4 cols = Top 9 Total!)
    const gridX = shrineX + shrineW + 28;
    const gridHeaderY = shrineY + 18;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#1b1610';
    ctx.font = '800 17px Georgia, serif';
    ctx.fillText(
      topChars.length > 1 ? `TOP CREW ROSTER (#2 – #${topChars.length})` : 'TOP CREW ROSTER (#2 – #9)',
      gridX,
      gridHeaderY
    );
    ctx.strokeStyle = 'rgba(138, 102, 48, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(gridX, gridHeaderY + 9);
    ctx.lineTo(W - pad - 26, gridHeaderY + 9);
    ctx.stroke();

    const colsN = 4;
    const cardW = 186;
    const cardH = 248;
    const gapX = 16;
    const gapY = 16;
    const gridStartY = shrineY + 36;

    for (let i = 0; i < 8; i++) {
      const col = i % colsN;
      const row = Math.floor(i / colsN);
      const x = gridX + col * (cardW + gapX);
      const y = gridStartY + row * (cardH + gapY);
      const entry = crewSlots[i];

      // Drop shadow
      ctx.fillStyle = 'rgba(27, 22, 16, 0.2)';
      ctx.fillRect(x + 4, y + 5, cardW, cardH);

      // Poster parchment body (gold sheen for S tier)
      const isS = entry && entry.item.tier === 'S';
      const pGrad = ctx.createLinearGradient(x, y, x, y + cardH);
      pGrad.addColorStop(0, isS ? '#fae2a6' : '#f4e0b5');
      pGrad.addColorStop(1, isS ? '#dfb35c' : '#d8bc86');
      ctx.fillStyle = pGrad;
      ctx.fillRect(x, y, cardW, cardH);

      ctx.strokeStyle = '#1b1610';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, cardW, cardH);
      ctx.strokeStyle = isS ? '#a82e23' : '#7b5b2a';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(x + 5, y + 5, cardW - 10, cardH - 10);

      // WANTED header
      ctx.fillStyle = '#251a10';
      ctx.textAlign = 'center';
      ctx.font = '900 20px Georgia, serif';
      ctx.fillText('WANTED', x + cardW / 2, y + 27);

      // Portrait frame
      const pSize = 142;
      const px = x + Math.round((cardW - pSize) / 2);
      const py = y + 34;
      ctx.fillStyle = '#e5cfa0';
      ctx.fillRect(px, py, pSize, pSize);

      if (entry && entry.img) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(px, py, pSize, pSize);
        ctx.clip();
        if (typeof global.drawPortraitDisplay === 'function') {
          global.drawPortraitDisplay(ctx, entry.img, entry.rec, entry.item.char.id, px, py, pSize, '#e5cfa0');
        } else {
          ctx.drawImage(entry.img, px, py, pSize, pSize);
        }
        ctx.restore();
      } else if (entry) {
        ctx.fillStyle = '#2c4856';
        ctx.fillRect(px, py, pSize, pSize);
        ctx.fillStyle = '#fff5dc';
        ctx.font = '700 42px Georgia, serif';
        ctx.fillText((entry.item.char.name || '?').slice(0, 2).toUpperCase(), px + pSize / 2, py + pSize / 2 + 14);
      } else {
        ctx.fillStyle = 'rgba(27,22,16,0.07)';
        ctx.fillRect(px, py, pSize, pSize);
        ctx.fillStyle = 'rgba(27,22,16,0.34)';
        ctx.font = '700 12px Georgia, serif';
        ctx.fillText(`SLOT #${i + 2}`, px + pSize / 2, py + pSize / 2 + 4);
      }

      ctx.strokeStyle = '#1b1610';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(px, py, pSize, pSize);

      ctx.fillStyle = '#3b2b18';
      ctx.font = '700 9px Georgia, serif';
      ctx.fillText('DEAD OR ALIVE', x + cardW / 2, py + pSize + 15);

      if (entry) {
        const name = entry.item.char.name || '';
        ctx.fillStyle = '#1b1610';
        ctx.font = name.length > 16 ? '700 13.5px Georgia, serif' : '700 15.5px Georgia, serif';
        ctx.fillText(name.slice(0, 20), x + cardW / 2, py + pSize + 36);
        ctx.fillStyle = '#5a4326';
        ctx.font = 'italic 11px Georgia, serif';
        ctx.fillText((entry.item.char.saga || '') + ' Saga', x + cardW / 2, py + pSize + 53);

        // Angled Tier Stamp in top-right of portrait
        const tMeta = (tierInfo && tierInfo[entry.item.tier]) || { bg: '#b82520', text: '#fff' };
        ctx.save();
        ctx.translate(px + pSize - 17, py + 18);
        ctx.rotate(0.18);
        ctx.fillStyle = tMeta.bg;
        ctx.fillRect(-16, -14, 32, 28);
        ctx.strokeStyle = '#1b1610';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(-16, -14, 32, 28);
        ctx.fillStyle = tMeta.text;
        ctx.font = '900 17px Georgia, serif';
        ctx.fillText(entry.item.tier, 0, 6);
        ctx.restore();
      }
    }

    // 4. Footer Ledger Stats Strip
    const footY = H - pad - 102;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(26, 39, 48, 0.08)';
    ctx.fillRect(pad + 26, footY, W - (pad + 26) * 2, 78);
    ctx.strokeStyle = '#9c783c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad + 26, footY, W - (pad + 26) * 2, 78);

    const cols = [
      { label: 'CHARACTERS RANKED', val: `${totalCharRanked.toLocaleString()} / ${(characters || []).length.toLocaleString()}` },
      { label: 'STORY ARCS CHARTED', val: `${totalArcRanked} / ${arcs.length || 32}` },
      { label: '#1 STORY ARC', val: topArc ? `${topArc.arc.name} (${topArc.tier})` : 'Not ranked yet' },
      { label: 'FAVORITE SAGA', val: favSaga ? `${favSaga.saga} Saga` : 'Voyage in progress' }
    ];
    const colW = (W - (pad + 26) * 2) / cols.length;
    cols.forEach((col, idx) => {
      const cx = pad + 44 + idx * colW;
      ctx.fillStyle = '#745526';
      ctx.font = '700 11px Georgia, serif';
      ctx.fillText(col.label, cx, footY + 28);
      ctx.fillStyle = '#1b1610';
      ctx.font = '700 20px Georgia, serif';
      ctx.fillText(col.val.slice(0, 22), cx, footY + 56);
    });

    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'one-piece-captains-card.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function CaptainsCardButton({ characters, assignments, tierOrders, arcAssignments, arcTierOrders, bountyLabel, tierInfo, compact = false }) {
    const React = global.React;
    const e = React.createElement;
    const [busy, setBusy] = React.useState(false);
    const [done, setDone] = React.useState(false);

    const handleExport = async () => {
      if (busy) return;
      setBusy(true);
      try {
        await renderCaptainsCardPng({ characters, assignments, tierOrders, arcAssignments, arcTierOrders, bountyLabel, tierInfo });
        NauticalAudio.playDenDenMushi();
        setDone(true);
        setTimeout(() => setDone(false), 2200);
      } catch {
        setDone(false);
      } finally {
        setBusy(false);
      }
    };

    return e('button', {
      type: 'button',
      className: compact ? 'gl-utility-pill' : 'gl-captains-card-btn',
      disabled: busy,
      'aria-label': 'Download shareable Captain’s Card PNG collage',
      title: 'Export a Discord-ready 1280×860 Pirate King & Top Crew Wanted Poster PNG',
      onClick: handleExport
    },
      !busy && !done && e(UiIcon, { name: 'jolly-roger', size: 19 }),
      e('span', null, busy ? 'Rendering Card…' : done ? '✓ Captain’s Card Saved!' : 'Captain’s Card PNG')
    );
  }

  /* ---------- Roster Saga Strip ---------- */
  function RosterSagaStrip({ sagas, activeSaga, onSelectSaga, characters, sagaColors }) {
    const React = global.React;
    const e = React.createElement;
    const counts = React.useMemo(() => {
      const map = { All: characters.length };
      for (const c of characters) {
        map[c.saga] = (map[c.saga] || 0) + 1;
      }
      return map;
    }, [characters]);

    return e('div', { className: 'gl-saga-strip', role: 'group', 'aria-label': 'Quick filter by saga' },
      sagas.map(sg => {
        const pair = sagaColors && sagaColors[sg];
        const dotBg = pair ? pair[0] : '#d4ae62';
        const pillBg = pair ? pair[1] : '#173847';
        const isActive = activeSaga === sg;
        return e('button', {
          key: sg,
          type: 'button',
          className: 'gl-saga-pill',
          'aria-pressed': isActive,
          style: isActive ? { '--pill-bg': pillBg, '--pill-border': dotBg } : undefined,
          onClick: () => onSelectSaga(sg)
        },
          sg !== 'All' && e('span', { className: 'gl-saga-dot', style: { background: dotBg }, 'aria-hidden': true }),
          e('span', null, sg === 'All' ? 'All Sagas' : sg),
          e('small', null, (counts[sg] || 0).toLocaleString())
        );
      })
    );
  }

  /* ---------- Board Filter & Density Controls ---------- */
  function BoardControls({
    sagas,
    boardSaga,
    setBoardSaga,
    boardSearch = '',
    setBoardSearch,
    boardSigOnly = false,
    setBoardSigOnly,
    density,
    setDensity,
    visibleCount,
    totalRanked
  }) {
    const React = global.React;
    const e = React.createElement;
    if (!totalRanked) return null;
    const hasFilter = boardSaga !== 'All' || Boolean(boardSearch.trim()) || boardSigOnly;
    return e('div', { className: 'gl-board-controls', role: 'region', 'aria-label': 'Board view controls' },
      setBoardSearch && e('div', { className: 'gl-board-search-wrap' },
        e('span', { className: 'gl-board-search-icon', 'aria-hidden': true }, '🔍'),
        e('input', {
          type: 'search',
          className: 'gl-board-search-input',
          'aria-label': 'Filter ranked characters on board',
          placeholder: 'Filter ranked characters or crews…',
          value: boardSearch,
          onChange: ev => setBoardSearch(ev.target.value)
        }),
        boardSearch && e('button', {
          type: 'button',
          className: 'gl-board-search-clear',
          'aria-label': 'Clear board search',
          onClick: () => setBoardSearch('')
        }, '×')
      ),
      e('div', { className: 'gl-board-filter-group' },
        e('select', {
          id: 'gl-board-saga',
          'aria-label': 'Filter board by saga',
          value: boardSaga,
          onChange: ev => setBoardSaga(ev.target.value)
        }, sagas.map(s => e('option', { key: s, value: s }, s === 'All' ? `All sagas (${totalRanked})` : s))),
        setBoardSigOnly && e('button', {
          type: 'button',
          className: 'gl-sig-toggle' + (boardSigOnly ? ' is-active' : ''),
          'aria-pressed': boardSigOnly,
          title: 'Show only named speaking anime characters on the board',
          onClick: () => setBoardSigOnly(v => !v)
        }, boardSigOnly ? '✓ Significant Only' : 'Significant Only'),
        hasFilter && e('span', { className: 'gl-board-match-pill' },
          `${visibleCount} / ${totalRanked}`,
          e('button', {
            type: 'button',
            className: 'gl-board-clear-all',
            onClick: () => {
              setBoardSaga('All');
              setBoardSearch?.('');
              setBoardSigOnly?.(false);
            }
          }, 'Reset')
        )
      ),
      e('div', { className: 'gl-board-filter-group' },
        e('span', { style: { fontFamily: 'var(--gl-engraved)', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.75 } }, 'Size'),
        e('div', { className: 'gl-density-tabs', role: 'group', 'aria-label': 'Board card size' },
          [['compact', 'Compact'], ['cozy', 'Cozy'], ['showcase', 'Showcase']].map(([k, lbl]) =>
            e('button', {
              key: k,
              type: 'button',
              'aria-pressed': density === k,
              onClick: () => setDensity(k)
            }, lbl)
          )
        )
      )
    );
  }

  function matchesBoardCharacter(c, { boardSaga = 'All', boardSigOnly = false, boardSearch = '', getAffiliation }) {
    if (!c) return false;
    if (boardSaga !== 'All' && c.saga !== boardSaga) return false;
    if (boardSigOnly && global.CharacterDBIndex?.isSignificant && !global.CharacterDBIndex.isSignificant(c.id)) return false;
    const q = String(boardSearch || '').trim();
    if (q) {
      const aff = typeof getAffiliation === 'function' ? getAffiliation(c) : (c.aff || '');
      if (global.CharacterDBIndex?.matchQuery) {
        if (!global.CharacterDBIndex.matchQuery(c, q, `${aff} ${c.saga || ''}`)) return false;
      } else if (!`${c.name || ''} ${aff} ${c.saga || ''}`.toLowerCase().includes(q.toLowerCase())) {
        return false;
      }
    }
    return true;
  }

  /* ---------- Tap-to-Organize Board Action Sheet (Mobile + Desktop) ---------- */
  function BoardQuickSheet({
    char,
    tier,
    tierIds = [],
    tierInfo = {},
    affiliation = '',
    PortraitComponent,
    onMoveTier,
    onApplyOrder,
    onOpenDossier,
    onSendToBattle,
    onRemove,
    onClose
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useEffect } = React;

    useEffect(() => {
      if (!char) return;
      const onKey = ev => { if (ev.key === 'Escape') onClose?.(); };
      global.addEventListener('keydown', onKey);
      return () => global.removeEventListener('keydown', onKey);
    }, [char, onClose]);

    if (!char) return null;
    const idx = tierIds.indexOf(char.id);
    const canMoveEarlier = idx > 0;
    const canMoveLater = idx >= 0 && idx < tierIds.length - 1;
    const canReorder = tier && tier !== 'S+' && tier !== '?' && tierIds.length >= 2;
    const allTiers = ['S+', 'S', 'A', 'B', 'C', 'D', 'F', '?'];
    const shiftBy = delta => {
      const nextPos = idx + delta;
      if (idx < 0 || nextPos < 0 || nextPos >= tierIds.length) return;
      const reordered = [...tierIds];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(nextPos, 0, moved);
      onApplyOrder?.(tier, reordered);
      global.GrandLineSFX?.play?.('page-flip');
    };

    return e('div', {
      className: 'gl-sheet-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `Organize ${char.name}`,
      onClick: ev => { if (ev.target === ev.currentTarget) onClose?.(); }
    },
      e('div', { className: 'gl-board-sheet' },
        e('div', { className: 'gl-board-sheet-handle', 'aria-hidden': true }),
        e('div', { className: 'gl-board-sheet-head' },
          PortraitComponent && e(PortraitComponent, { char, size: 54, rounded: 6 }),
          e('div', { className: 'gl-board-sheet-copy' },
            e('strong', null, char.name),
            e('small', null, [
              affiliation,
              tier ? (tier === 'S+' ? 'Pirate King #1' : tier === '?' ? "Don't Care" : `Tier ${tier}${idx >= 0 ? ` · #${idx + 1} of ${tierIds.length}` : ''}`) : 'Unranked'
            ].filter(Boolean).join(' · '))
          ),
          e('button', {
            type: 'button',
            className: 'gl-board-sheet-close',
            'aria-label': 'Close organize sheet',
            onClick: onClose
          }, '✕')
        ),

        e('div', { className: 'gl-board-sheet-section' },
          e('span', { className: 'gl-board-sheet-label' }, 'Move to Tier'),
          e('div', { className: 'gl-board-sheet-tiers' },
            allTiers.map(t => {
              const info = tierInfo[t] || { bg: '#445', text: '#fff' };
              const active = tier === t;
              return e('button', {
                key: t,
                type: 'button',
                className: 'gl-sheet-tier-btn' + (active ? ' is-current' : '') + (t === 'S+' ? ' is-splus' : ''),
                style: active ? { background: info.bg, color: info.text, borderColor: info.bg } : undefined,
                'aria-pressed': active,
                onClick: () => {
                  onMoveTier?.(char.id, t);
                  global.GrandLineSFX?.play?.('stamp');
                }
              }, t === 'S+' ? '👑 S+' : t);
            })
          )
        ),

        canReorder && e('div', { className: 'gl-board-sheet-section' },
          e('span', { className: 'gl-board-sheet-label' }, `Position inside Tier ${tier}`),
          e('div', { className: 'gl-board-sheet-reorder' },
            e('button', {
              type: 'button',
              className: 'gl-sheet-move-btn',
              disabled: !canMoveEarlier,
              onClick: () => shiftBy(-1)
            }, '◀ Move Earlier'),
            e('span', { className: 'gl-sheet-pos-readout' }, `#${idx + 1} / ${tierIds.length}`),
            e('button', {
              type: 'button',
              className: 'gl-sheet-move-btn',
              disabled: !canMoveLater,
              onClick: () => shiftBy(1)
            }, 'Move Later ▶')
          )
        ),

        e('div', { className: 'gl-board-sheet-actions' },
          onSendToBattle && e('button', {
            type: 'button',
            className: 'gl-sheet-action-btn is-primary gl-btn-with-icon',
            onClick: () => { onClose?.(); onSendToBattle(char.id); }
          },
            e('img', { src: 'assets/ui-icons/crossed-swords.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 15, height: 15 } }),
            e('span', null, 'Send to Battle')
          ),
          onOpenDossier && e('button', {
            type: 'button',
            className: 'gl-sheet-action-btn',
            onClick: ev => { onClose?.(); onOpenDossier(char.id, ev); }
          }, 'Inspect Dossier'),
          onRemove && e('button', {
            type: 'button',
            className: 'gl-sheet-action-btn is-danger',
            onClick: () => {
              if (global.confirm?.(`Remove ${char.name} from tier ${tier}?`)) {
                onRemove(char.id);
                onClose?.();
              }
            }
          }, 'Remove')
        )
      )
    );
  }

  /* ---------- Ctrl+K Command Palette ---------- */
  const SECTIONS = [
    { id: 'rank', label: 'Judge', desc: 'Grade characters one by one at the Bounty Desk' },
    { id: 'roster', label: 'Database', desc: 'Interactive Vivre Card database for all 1,318+ characters (Ep. 1138)' },
    { id: 'board', label: 'Board', desc: 'View your Grand Line Tier Chart & export PNG' },
    { id: 'compare', label: 'Duel', desc: 'Refine rankings with Precise, Quick & Boundary Duels' },
    { id: 'battle', label: 'Battle', desc: 'Manga Clash Spread, Stages & Gemini Hall of Clashes' },
    { id: 'arcs', label: 'Arcs', desc: 'Rank all 32 canonical Story Arcs + Log Pose Voyage Map' },
    { id: 'hotness', label: 'Hotness', desc: 'Separate 1–10 Hotness Ranker (116-character baseline + custom additions)' },
    { id: 'community', label: 'Community', desc: 'World Economic Journal Consensus, Friend Rivalry & Controversial' },
    { id: 'results', label: 'Ledger', desc: 'Your Captain’s Log, Keepsake Poster & Snapshots' },
    { id: 'trophies', label: 'Trophies', desc: 'Captain’s Treasure Vault (279 custom sprites)' }
  ];

  function CommandPalette({ open, onClose, characters, assignments, PortraitComponent, onOpenDossier, onNavigate }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useMemo, useRef } = React;
    const [query, setQuery] = useState('');
    const [activeIdx, setActiveIdx] = useState(0);
    const inputRef = useRef(null);

    useEffect(() => {
      if (open) {
        setQuery('');
        setActiveIdx(0);
        setTimeout(() => inputRef.current?.focus(), 10);
      }
    }, [open]);

    const items = useMemo(() => {
      const q = query.trim().toLowerCase();
      const out = [];
      const arcs = (global.ArcRanker && global.ArcRanker.ARCS) || [];

      if (!q) {
        for (const sec of SECTIONS) {
          out.push({ key: 'sec-' + sec.id, kind: 'Tab', title: sec.label, sub: sec.desc, action: () => onNavigate(sec.id) });
        }
        const featured = [0, 9, 1233, 1305, 1262, 217, 251];
        for (const id of featured) {
          const c = characters.find(x => x.id === id);
          if (c) {
            out.push({
              key: 'char-' + c.id,
              kind: assignments[c.id] ? `Tier ${assignments[c.id]}` : 'Character',
              title: c.name,
              sub: `${c.aff || '—'} · ${c.saga}`,
              char: c,
              action: () => onOpenDossier(c.id)
            });
          }
        }
        return out;
      }

      // Secret Quick Jump canon triggers (deadpan, zero spoiler)
      if (q === 'the one piece is real' || q === 'one piece is real') {
        out.push({
          key: 'secret-op-real',
          kind: 'Signal',
          title: 'THE ONE PIECE IS REAL.',
          sub: 'Edward Newgate · Marineford',
          action: () => global.GrandLineSecrets?.triggerSignal?.('one-piece-real')
        });
      } else if (q === 'buster call') {
        out.push({
          key: 'secret-buster',
          kind: 'Signal',
          title: 'Golden Den Den Mushi',
          sub: 'Buster Call Signal',
          action: () => global.GrandLineSecrets?.triggerSignal?.('buster-call')
        });
      } else if (q === 'drums' || q === 'drums of liberation' || q === 'nika' || q === 'gear 5') {
        out.push({
          key: 'secret-drums',
          kind: 'Signal',
          title: 'Drums of Liberation',
          sub: 'DOOM · DUT · DA · DA',
          action: () => global.GrandLineSecrets?.triggerSignal?.('drums')
        });
      } else if (q === 'lost' || q === 'where is zoro') {
        const zoro = characters.find(x => x.id === 9);
        if (zoro) {
          out.push({
            key: 'secret-zoro',
            kind: assignments[zoro.id] ? `Tier ${assignments[zoro.id]}` : 'Dossier',
            title: zoro.name,
            sub: 'Straw Hat Pirates · Wrong tab?',
            char: zoro,
            action: () => onOpenDossier(zoro.id)
          });
        }
      } else if (q === 'sogeking' || q === 'sniper island') {
        const usopp = characters.find(x => x.id === 25);
        if (usopp) {
          out.push({
            key: 'secret-sogeking',
            kind: assignments[usopp.id] ? `Tier ${assignments[usopp.id]}` : 'Dossier',
            title: 'Sogeking',
            sub: 'Origin: Sniper Island (Location: Your Heart)',
            char: usopp,
            action: () => {
              global.GrandLineSecrets?.unlockSecret?.('sniper-island', { silent: true });
              onOpenDossier(usopp.id);
            }
          });
        }
      }

      for (const sec of SECTIONS) {
        if (sec.label.toLowerCase().includes(q) || sec.desc.toLowerCase().includes(q)) {
          out.push({ key: 'sec-' + sec.id, kind: 'Tab', title: sec.label, sub: sec.desc, action: () => onNavigate(sec.id) });
        }
      }

      for (const a of arcs) {
        if (a.name.toLowerCase().includes(q) || a.saga.toLowerCase().includes(q)) {
          out.push({
            key: 'arc-' + a.id,
            kind: 'Arc #' + a.order,
            title: a.name,
            sub: `${a.saga} · Ch. ${a.chapters}`,
            action: () => onNavigate('arcs')
          });
        }
      }

      const exact = [];
      const partial = [];
      for (const c of characters) {
        if (global.CharacterDBIndex?.matchQuery) {
          const score = global.CharacterDBIndex.matchQuery(c, query, `${c.aff || ''} ${c.saga || ''}`);
          if (score >= 4) exact.push(c);
          else if (score > 0) partial.push(c);
        } else {
          const n = c.name.toLowerCase();
          const aff = (c.aff || '').toLowerCase();
          const sg = (c.saga || '').toLowerCase();
          if (n.startsWith(q)) exact.push(c);
          else if (n.includes(q) || aff.includes(q) || sg.includes(q) || String(c.id) === q) partial.push(c);
        }
        if (exact.length + partial.length >= 60) break;
      }
      for (const c of [...exact, ...partial].slice(0, 24)) {
        out.push({
          key: 'char-' + c.id,
          kind: assignments[c.id] ? `Tier ${assignments[c.id]}` : 'Dossier',
          title: c.name,
          sub: `${c.aff || '—'} · ${c.saga}`,
          char: c,
          action: () => onOpenDossier(c.id)
        });
      }
      return out.slice(0, 32);
    }, [query, characters, assignments, onNavigate, onOpenDossier]);

    useEffect(() => {
      if (activeIdx >= items.length) setActiveIdx(0);
    }, [items.length, activeIdx]);

    if (!open) return null;

    const handleKey = ev => {
      if (ev.key === 'Escape') { ev.preventDefault(); onClose(); }
      else if (ev.key === 'ArrowDown') { ev.preventDefault(); setActiveIdx(i => (i + 1) % Math.max(1, items.length)); }
      else if (ev.key === 'ArrowUp') { ev.preventDefault(); setActiveIdx(i => (i - 1 + Math.max(1, items.length)) % Math.max(1, items.length)); }
      else if (ev.key === 'Enter' && items[activeIdx]) { ev.preventDefault(); items[activeIdx].action(); onClose(); }
    };

    return e('div', { className: 'gl-cmd-backdrop', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Grand Line Quick Jump', onClick: ev => { if (ev.target === ev.currentTarget) onClose(); } },
      e('div', { className: 'gl-cmd-dialog', onKeyDown: handleKey },
        e('div', { className: 'gl-cmd-head' },
          e('input', {
            ref: inputRef,
            type: 'search',
            value: query,
            onChange: ev => setQuery(ev.target.value),
            placeholder: 'Jump to any of 1,321 characters (e.g. Saturn, Lilith, Luffy), 32 arcs, or tabs…',
            'aria-label': 'Search characters, story arcs, or tabs'
          }),
          e('button', { type: 'button', className: 'gl-cmd-close', onClick: onClose }, 'ESC')
        ),
        e('div', { className: 'gl-cmd-list', role: 'listbox' },
          items.length === 0
            ? e('div', { style: { padding: 24, textAlign: 'center', opacity: 0.75, fontFamily: 'var(--gl-serif)', fontSize: 17 } }, 'No matching pirates, arcs, or tabs found.')
            : items.map((it, idx) => e('button', {
                key: it.key,
                type: 'button',
                role: 'option',
                'aria-selected': idx === activeIdx,
                className: 'gl-cmd-item' + (idx === activeIdx ? ' is-active' : ''),
                onMouseEnter: () => setActiveIdx(idx),
                onClick: () => { it.action(); onClose(); }
              },
                it.char && PortraitComponent && e(PortraitComponent, { char: it.char, size: 36, rounded: 4 }),
                e('div', { className: 'gl-cmd-copy' },
                  e('strong', null, it.title),
                  e('small', null, it.sub)
                ),
                e('span', { className: 'gl-cmd-kind' }, it.kind)
              ))
        ),
        e('div', { className: 'gl-cmd-foot' },
          e('span', null, '↑↓ Navigate · Enter Open · Esc Close'),
          e('span', null, `${characters.length.toLocaleString()} characters · 32 arcs`)
        )
      )
    );
  }

  global.GrandLineUI = Object.freeze({
    UiIcon,
    QuickJumpButton,
    PosterFramesButton,
    CopyLinkButton,
    JudgeFactBadges,
    CaptainsCardButton,
    RosterSagaStrip,
    BoardControls,
    BoardQuickSheet,
    matchesBoardCharacter,
    CommandPalette,
    audio: NauticalAudio
  });
})(typeof window !== 'undefined' ? window : globalThis);
