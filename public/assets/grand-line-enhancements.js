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
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(320, now);
        osc.frequency.exponentialRampToValueAtTime(160, now + 0.055);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.04, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.065);
      } catch {}
    },
    playDenDenMushi() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        [0, 0.11, 0.22].forEach((offset, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const base = i === 2 ? 980 : 740;
          osc.frequency.setValueAtTime(base, now + offset);
          osc.frequency.exponentialRampToValueAtTime(base * 1.24, now + offset + 0.07);
          gain.gain.setValueAtTime(0.001, now + offset);
          gain.gain.linearRampToValueAtTime(0.055, now + offset + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.085);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + offset);
          osc.stop(now + offset + 0.09);
        });
      } catch {}
    },
    playClashImpact() {
      const ctx = getAudioCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(145, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.2);
      } catch {}
    }
  });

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
    }, e('span', { 'aria-hidden': true }, '⌕'), e('span', null, 'Quick Jump'), e('span', { className: 'gl-kbd', 'aria-hidden': true }, 'Ctrl K'));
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
    }, e('span', { 'aria-hidden': true }, '✦'), e('span', null, on ? 'Posters On' : 'Poster Frames'));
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
    }, copied ? '✓ Link Copied!' : `🔗 ${label}`);
  }

  /* ---------- Judge Canon Fact Badges ---------- */
  function JudgeFactBadges({ char, displayFields, currentTier, sagaColors, tierInfo }) {
    const React = global.React;
    const e = React.createElement;
    if (!char) return null;
    const fields = displayFields || char;
    const pair = sagaColors && sagaColors[char.saga];
    const dotBg = Array.isArray(pair) ? pair[0] : '#c89d4c';
    const race = fields.race && fields.race !== 'Unknown' && !/^not verified$/i.test(fields.race) ? fields.race : null;
    const isEggheadNew = Number(char.id) >= 1258;
    const tInfo = currentTier && tierInfo && tierInfo[currentTier];

    return e('div', { className: 'gl-judge-facts', 'aria-label': 'Character tags' },
      char.saga && e('span', { className: 'gl-fact-chip' },
        e('span', { className: 'gl-saga-dot', style: { background: dotBg }, 'aria-hidden': true }),
        e('span', null, char.saga + ' Saga')
      ),
      race && e('span', { className: 'gl-fact-chip' }, race),
      isEggheadNew && e('span', { className: 'gl-fact-chip is-egghead' }, 'Egghead · Ep. 1138'),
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
    const W = 1200, H = 675;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable');

    let pirateName = 'Grand Line Captain';
    try {
      const savedName = localStorage.getItem('op-community-display-name-v1');
      if (savedName && savedName.trim()) pirateName = savedName.trim();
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
        if (c && topChars.length < 5) topChars.push({ char: c, tier: t });
      }
      if (topChars.length >= 5) break;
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
    const TIER_SCORE = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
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
    bgGrad.addColorStop(0, '#0d2a3a');
    bgGrad.addColorStop(0.5, '#17495e');
    bgGrad.addColorStop(1, '#0b2230');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle nautical compass lines in ocean border
    ctx.save();
    ctx.strokeStyle = 'rgba(235, 203, 130, 0.14)';
    ctx.lineWidth = 1.5;
    for (const [cx, cy] of [[42, 42], [W - 42, 42], [42, H - 42], [W - 42, H - 42]]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 88, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Inner parchment folio with Oda manga ink border
    const pad = 26;
    const folioGrad = ctx.createLinearGradient(pad, pad, pad, H - pad);
    folioGrad.addColorStop(0, '#fbf0d4');
    folioGrad.addColorStop(1, '#edd7a7');
    ctx.fillStyle = folioGrad;
    ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2);

    ctx.strokeStyle = '#1b1610';
    ctx.lineWidth = 4;
    ctx.strokeRect(pad, pad, W - pad * 2, H - pad * 2);
    ctx.strokeStyle = '#b18944';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 8, pad + 8, W - (pad + 8) * 2, H - (pad + 8) * 2);

    // Halftone corner dots (Oda manga accent)
    ctx.fillStyle = 'rgba(138, 102, 48, 0.14)';
    for (let x = pad + 18; x < pad + 120; x += 10) {
      for (let y = pad + 18; y < pad + 80; y += 10) {
        if ((x - pad) + (y - pad) < 120) {
          ctx.beginPath();
          ctx.arc(x, y, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Header masthead
    ctx.fillStyle = '#1a2730';
    ctx.fillRect(pad + 16, pad + 16, W - (pad + 16) * 2, 92);
    ctx.strokeStyle = '#e4be6d';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad + 16, pad + 16, W - (pad + 16) * 2, 92);

    ctx.fillStyle = '#ebcb82';
    ctx.font = '700 13px Georgia, serif';
    ctx.fillText('WORLD ECONOMIC JOURNAL · ONE PIECE RANKER (EP. 1138 / CH. 1104)', pad + 36, pad + 44);

    ctx.fillStyle = '#fff7e2';
    ctx.font = '700 38px Georgia, serif';
    ctx.fillText(pirateName.toUpperCase(), pad + 36, pad + 88);

    // Right side Bounty stamp
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ebcb82';
    ctx.font = '700 12px Georgia, serif';
    ctx.fillText('CAPTAIN BOUNTY', W - pad - 36, pad + 44);
    ctx.fillStyle = '#fff5d6';
    ctx.font = '700 34px Georgia, serif';
    ctx.fillText(bountyLabel || '฿0', W - pad - 36, pad + 86);
    ctx.textAlign = 'left';

    // Section title
    ctx.fillStyle = '#1b1610';
    ctx.font = '700 20px Georgia, serif';
    ctx.fillText(
      topChars.length ? `TOP ${topChars.length} FLAGSHIP CREW MEMBERS` : 'NO CHARACTERS RANKED YET — START JUDGING TO FILL YOUR POSTERS!',
      pad + 26,
      pad + 144
    );

    // Load portraits for top 5 characters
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

    // Draw 5 Wanted Poster slots
    const cardW = 198, cardH = 310, gap = 22;
    const totalRowW = 5 * cardW + 4 * gap;
    const startX = Math.round((W - totalRowW) / 2);
    const startY = pad + 162;

    for (let i = 0; i < 5; i++) {
      const x = startX + i * (cardW + gap);
      const y = startY;
      const entry = loadedImgs[i];

      // Poster drop shadow
      ctx.fillStyle = 'rgba(27, 22, 16, 0.22)';
      ctx.fillRect(x + 5, y + 6, cardW, cardH);

      // Poster parchment body (gold sheen for S tier)
      const isS = entry && entry.item.tier === 'S';
      const pGrad = ctx.createLinearGradient(x, y, x, y + cardH);
      pGrad.addColorStop(0, isS ? '#fae2a6' : '#f4e0b5');
      pGrad.addColorStop(1, isS ? '#dfb35c' : '#d8bc86');
      ctx.fillStyle = pGrad;
      ctx.fillRect(x, y, cardW, cardH);

      // Ink border
      ctx.strokeStyle = '#1b1610';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, cardW, cardH);
      ctx.strokeStyle = isS ? '#a82e23' : '#7b5b2a';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 6, y + 6, cardW - 12, cardH - 12);

      // WANTED header
      ctx.fillStyle = '#251a10';
      ctx.textAlign = 'center';
      ctx.font = '900 26px Georgia, serif';
      ctx.fillText('WANTED', x + cardW / 2, y + 36);

      // Portrait frame
      const pSize = 158;
      const px = x + (cardW - pSize) / 2;
      const py = y + 46;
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
        ctx.font = '700 48px Georgia, serif';
        ctx.fillText((entry.item.char.name || '?').slice(0, 2).toUpperCase(), px + pSize / 2, py + pSize / 2 + 16);
      } else {
        ctx.fillStyle = 'rgba(27,22,16,0.08)';
        ctx.fillRect(px, py, pSize, pSize);
        ctx.fillStyle = 'rgba(27,22,16,0.35)';
        ctx.font = '700 14px Georgia, serif';
        ctx.fillText('OPEN SLOT', px + pSize / 2, py + pSize / 2 + 5);
      }

      ctx.strokeStyle = '#1b1610';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pSize, pSize);

      // DEAD OR ALIVE
      ctx.fillStyle = '#3b2b18';
      ctx.font = '700 10px Georgia, serif';
      ctx.fillText('DEAD OR ALIVE', x + cardW / 2, py + pSize + 18);

      // Character Name
      if (entry) {
        const name = entry.item.char.name || '';
        ctx.fillStyle = '#1b1610';
        ctx.font = name.length > 16 ? '700 15px Georgia, serif' : '700 18px Georgia, serif';
        ctx.fillText(name.slice(0, 21), x + cardW / 2, py + pSize + 44);
        ctx.fillStyle = '#5a4326';
        ctx.font = 'italic 12px Georgia, serif';
        ctx.fillText((entry.item.char.saga || '') + ' Saga', x + cardW / 2, py + pSize + 64);

        // Angled Tier Stamp in top-right of portrait
        const tMeta = (tierInfo && tierInfo[entry.item.tier]) || { bg: '#b82520', text: '#fff' };
        ctx.save();
        ctx.translate(px + pSize - 18, py + 20);
        ctx.rotate(0.18);
        ctx.fillStyle = tMeta.bg;
        ctx.fillRect(-18, -16, 36, 32);
        ctx.strokeStyle = '#1b1610';
        ctx.lineWidth = 2;
        ctx.strokeRect(-18, -16, 36, 32);
        ctx.fillStyle = tMeta.text;
        ctx.font = '900 19px Georgia, serif';
        ctx.fillText(entry.item.tier, 0, 7);
        ctx.restore();
      }
    }

    // Footer Ledger Stats Strip
    const footY = H - pad - 102;
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(26, 39, 48, 0.08)';
    ctx.fillRect(pad + 22, footY, W - (pad + 22) * 2, 78);
    ctx.strokeStyle = '#9c783c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(pad + 22, footY, W - (pad + 22) * 2, 78);

    const cols = [
      { label: 'CHARACTERS RANKED', val: `${totalCharRanked.toLocaleString()} / ${(characters || []).length.toLocaleString()}` },
      { label: 'STORY ARCS CHARTED', val: `${totalArcRanked} / ${arcs.length || 32}` },
      { label: '#1 STORY ARC', val: topArc ? `${topArc.arc.name} (${topArc.tier})` : 'Not ranked yet' },
      { label: 'FAVORITE SAGA', val: favSaga ? `${favSaga.saga} Saga` : 'Voyage in progress' }
    ];
    const colW = (W - (pad + 22) * 2) / cols.length;
    cols.forEach((col, idx) => {
      const cx = pad + 38 + idx * colW;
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
      title: 'Export a Discord-ready 1200×675 Wanted Poster Crew Sheet PNG',
      onClick: handleExport
    }, busy ? 'Rendering Card…' : done ? '✓ Captain’s Card Saved!' : '🏴‍☠️ Captain’s Card PNG');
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
    density,
    setDensity,
    visibleCount,
    totalRanked,
    characters,
    assignments,
    tierOrders,
    arcAssignments,
    arcTierOrders,
    bountyLabel,
    tierInfo
  }) {
    const React = global.React;
    const e = React.createElement;
    if (!totalRanked) return null;
    return e('div', { className: 'gl-board-controls', role: 'region', 'aria-label': 'Board view controls' },
      e('div', { className: 'gl-board-filter-group' },
        e('label', { htmlFor: 'gl-board-saga' }, 'Saga Filter'),
        e('select', {
          id: 'gl-board-saga',
          value: boardSaga,
          onChange: ev => setBoardSaga(ev.target.value)
        }, sagas.map(s => e('option', { key: s, value: s }, s === 'All' ? `All sagas (${totalRanked})` : s))),
        boardSaga !== 'All' && e('span', { style: { fontSize: 12, opacity: 0.8 } }, `Showing ${visibleCount} of ${totalRanked}`)
      ),
      e('div', { className: 'gl-board-filter-group' },
        e('span', { style: { fontFamily: 'var(--gl-engraved)', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', opacity: 0.75 } }, 'Card Size'),
        e('div', { className: 'gl-density-tabs', role: 'group', 'aria-label': 'Board card size' },
          [['compact', 'Compact'], ['cozy', 'Cozy'], ['showcase', 'Showcase']].map(([k, lbl]) =>
            e('button', {
              key: k,
              type: 'button',
              'aria-pressed': density === k,
              onClick: () => setDensity(k)
            }, lbl)
          )
        ),
        characters && e(CaptainsCardButton, {
          characters,
          assignments,
          tierOrders,
          arcAssignments,
          arcTierOrders,
          bountyLabel,
          tierInfo
        })
      )
    );
  }

  /* ---------- Ctrl+K Command Palette ---------- */
  const SECTIONS = [
    { id: 'rank', label: 'Judge', desc: 'Grade characters one by one at the Bounty Desk' },
    { id: 'roster', label: 'Roster', desc: 'Browse all 1,318+ characters (Spoiler-Safe · Ep. 1138)' },
    { id: 'board', label: 'Board', desc: 'View your Grand Line Tier Chart & export PNG' },
    { id: 'compare', label: 'Duel', desc: 'Refine rankings with Precise, Quick & Boundary Duels' },
    { id: 'battle', label: 'Battle', desc: 'Manga Clash Spread, Stages & Gemini Hall of Clashes' },
    { id: 'arcs', label: 'Arcs', desc: 'Rank all 32 canonical Story Arcs + Log Pose Voyage Map' },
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
        const n = c.name.toLowerCase();
        const aff = (c.aff || '').toLowerCase();
        const sg = (c.saga || '').toLowerCase();
        if (n.startsWith(q)) exact.push(c);
        else if (n.includes(q) || aff.includes(q) || sg.includes(q) || String(c.id) === q) partial.push(c);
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
    QuickJumpButton,
    PosterFramesButton,
    CopyLinkButton,
    JudgeFactBadges,
    CaptainsCardButton,
    RosterSagaStrip,
    BoardControls,
    CommandPalette,
    audio: NauticalAudio
  });
})(typeof window !== 'undefined' ? window : globalThis);
