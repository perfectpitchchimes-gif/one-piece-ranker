/* Gemini Live Battle Arena add-on:
   - Fight Mode & Art Style selectors (Canon/Prime/Awakening/Banquet Chaos; 2-Page Manga Spread / Color Spread / Illustration)
   - Default combined Clash Narration + 2K Manga Spread generation (with Text Only & Re-Illustrate options)
   - Copyable Matchup Deep Link (#battle?a=X&b=Y)
   - Staggered Manga Beat-by-Beat Reveal + Fullscreen Lightbox
   - Shared SQLite "Hall of Clashes" Archive with live Cheers!
*/
(function (global) {
  'use strict';

  const STAGE_LABEL = {
    dynamic: "Oda's Pick",
    neutral: 'Neutral Dry Ground',
    egghead: 'Egghead Labophase',
    onigashima: 'Onigashima Skull Rooftop',
    marineford: 'Marineford Crescent Bay',
    enieslobby: 'Enies Lobby Bridge',
    sabaody: 'Sabaody Mangrove Grove'
  };

  const MODES = [
    ['canon', 'Mode: Canon (Ep. 1138 / Ch. 1104)'],
    ['prime', 'Mode: All-Time Prime'],
    ['awakening', 'Mode: All-Out Haki & Awakening'],
    ['comedy', 'Mode: Oda Banquet Chaos']
  ];
  const MODE_LABEL = Object.fromEntries(MODES.map(([k, v]) => [k, v.replace(/^Mode:\s*/, '')]));
  const MODE_SHORT = { canon: 'Canon', prime: 'Prime', awakening: 'All-Out Haki', comedy: 'Banquet Chaos' };
  const STYLE_SHORT = { manga: '2-Page Manga', manga4k: '12-Panel 4K', chapter6: '6-Page Chapter', color: 'Color Spread', poster: 'Clash Poster' };

  const ICONIC_MATCHUPS = [
    { label: 'Luffy vs. Kizaru', left: 0, right: 254 },
    { label: 'Zoro vs. S-Hawk', left: 9, right: 1258 },
    { label: 'Luffy vs. Saturn', left: 0, right: 1305 },
    { label: 'Shanks vs. Kid', left: 1, right: 245 },
    { label: 'Garp vs. Kuzan', left: 202, right: 122 },
    { label: 'Blackbeard vs. Law', left: 131, right: 244 }
  ];

  const TIER_SCORE = { 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };

  function stageForPair() {
    return 'dynamic';
  }

  function shortName(c) {
    return (c?.name || '').split(' / ')[0];
  }

  function buildSmartBattleSuggestions({ assignments = {}, tierOrders = {}, favorites = new Set(), charactersById = {}, communitySummary = null, seed = 0 }) {
    const suggestions = [];
    const seenPairs = new Set();
    const validChar = id => {
      const n = Number(id);
      return Number.isInteger(n) && charactersById[n] ? charactersById[n] : null;
    };
    const add = (tag, leftId, rightId, reason, extra = {}) => {
      const a = validChar(leftId);
      const b = validChar(rightId);
      if (!a || !b || a.id === b.id) return false;
      const key = `${Math.min(a.id, b.id)}-${Math.max(a.id, b.id)}`;
      if (seenPairs.has(key)) return false;
      seenPairs.add(key);
      suggestions.push({
        key,
        tag,
        left: a.id,
        right: b.id,
        label: `${shortName(a)} vs. ${shortName(b)}`,
        reason,
        stage: extra.stage || stageForPair(a, b),
        mode: extra.mode || 'canon'
      });
      return true;
    };

    const pickBySeed = (arr, offset = 0) => {
      if (!arr.length) return null;
      return arr[(Math.abs(seed + offset)) % arr.length];
    };

    const getOrderedTier = t => {
      const inTier = Object.keys(assignments).map(Number).filter(id => assignments[id] === t && validChar(id));
      const ord = Array.isArray(tierOrders[t]) ? tierOrders[t].filter(id => assignments[id] === t && validChar(id)) : [];
      const set = new Set(ord);
      return [...ord, ...inTier.filter(id => !set.has(id))];
    };

    const sPlus = getOrderedTier('S+');
    const sTier = getOrderedTier('S');
    const aTier = getOrderedTier('A');
    const bTier = getOrderedTier('B');
    const lowTier = [...getOrderedTier('F'), ...getOrderedTier('D')];
    const topPool = [...sPlus, ...sTier, ...aTier];

    // 1. Crown Defense: #1 vs #2..#4
    if (topPool.length >= 2) {
      const champ = topPool[0];
      const challengers = topPool.slice(1, Math.min(6, topPool.length));
      const rival = pickBySeed(challengers, 0);
      if (rival != null) {
        const champTier = assignments[champ];
        add(
          champTier === 'S+' ? 'Crown Defense' : 'Your Top Clash',
          champ,
          rival,
          champTier === 'S+'
            ? `Your S+ #1 defends the crown vs. ${assignments[rival]}-tier contender`
            : `Your top ${champTier}-tier picks head-to-head`
        );
      }
    }

    // Community-backed suggestions (Hot Take, Civil War, Upset Alert)
    const commChars = Array.isArray(communitySummary?.characters) ? communitySummary.characters : [];
    const commById = new Map(commChars.map(r => [Number(r.id), r]));
    const consensusTop = commChars.filter(r => r.voteCount >= 1 && validChar(r.id)).slice(0, 20);

    // 2. Prove Your Hot Take (your biggest glaze vs. crew consensus top dog)
    const myGlazes = [];
    const mySnubs = [];
    for (const [rawId, myTier] of Object.entries(assignments)) {
      const sc = TIER_SCORE[myTier];
      if (!sc) continue;
      const row = commById.get(Number(rawId));
      if (!row || !validChar(rawId)) continue;
      const diff = sc - row.avgScore;
      if (diff >= 1.15) myGlazes.push({ id: Number(rawId), myTier, row, diff });
      else if (diff <= -1.15 && row.avgScore >= 4.2) mySnubs.push({ id: Number(rawId), myTier, row, diff });
    }
    myGlazes.sort((a, b) => b.diff - a.diff);
    mySnubs.sort((a, b) => a.diff - b.diff);

    if (myGlazes.length > 0 && consensusTop.length > 0) {
      const glaze = pickBySeed(myGlazes.slice(0, 5), 1);
      const bosses = consensusTop.filter(r => Number(r.id) !== glaze.id);
      const boss = pickBySeed(bosses.slice(0, 8), 2);
      if (glaze && boss) {
        add(
          `Hot Take +${glaze.diff.toFixed(1)}`,
          glaze.id,
          Number(boss.id),
          `You put ${shortName(charactersById[glaze.id])} in ${glaze.myTier} (Crew ${glaze.row.consensusTier}) — test them vs. ${shortName(charactersById[boss.id])}`
        );
      }
    }

    // 3. Crew Civil War (most divisive crew picks)
    const civilPool = (Array.isArray(communitySummary?.civilWars) && communitySummary.civilWars.length
      ? communitySummary.civilWars
      : commChars.filter(r => r.voteCount >= 2 && r.stdDev >= 0.9).sort((a, b) => b.stdDev - a.stdDev)
    ).filter(r => validChar(r.id));
    if (civilPool.length >= 2) {
      const c1 = pickBySeed(civilPool.slice(0, 6), 0);
      const others = civilPool.filter(r => Number(r.id) !== Number(c1.id));
      const c2 = pickBySeed(others.slice(0, 6), 1);
      if (c1 && c2) {
        add(
          'Crew Civil War',
          Number(c1.id),
          Number(c2.id),
          `Two of the crew’s most divisive picks (σ ${c1.stdDev.toFixed(1)} & σ ${c2.stdDev.toFixed(1)})`
        );
      }
    }

    // 4. Upset Alert (your cult/favorite high pick vs. your biggest D/F snub)
    if (mySnubs.length > 0 && (sTier.length > 0 || aTier.length > 0)) {
      const snub = pickBySeed(mySnubs.slice(0, 5), 0);
      const cultPool = myGlazes.length > 0
        ? myGlazes.map(g => g.id)
        : [...sTier, ...aTier].filter(id => id !== snub.id);
      const cultId = pickBySeed(cultPool.slice(0, 8), 2);
      if (snub && cultId != null && cultId !== snub.id) {
        add(
          'Upset Alert',
          cultId,
          snub.id,
          `Your ${assignments[cultId]}-tier pick vs. your ${snub.myTier}-tier snub (Crew avg ${snub.row.consensusTier})`
        );
      }
    } else if (lowTier.length > 0 && topPool.length > 0) {
      const hero = pickBySeed(topPool.slice(0, 10), 3);
      const villain = pickBySeed(lowTier.slice(0, 10), 1);
      if (hero != null && villain != null) {
        add(
          'Grudge Match',
          hero,
          villain,
          `Your ${assignments[hero]}-tier favorite vs. your ${assignments[villain]}-tier drop`
        );
      }
    }

    // 5. Same-Tier Grudge Match inside your S or A tier
    const derbyTier = sTier.length >= 3 ? 'S' : aTier.length >= 3 ? 'A' : bTier.length >= 3 ? 'B' : null;
    if (derbyTier) {
      const list = derbyTier === 'S' ? sTier : derbyTier === 'A' ? aTier : bTier;
      const idxA = Math.abs(seed * 3 + 1) % list.length;
      const idxB = (idxA + 1 + (Math.abs(seed) % Math.max(1, list.length - 1))) % list.length;
      if (list[idxA] !== list[idxB]) {
        add(
          `Tier ${derbyTier} Tiebreaker`,
          list[idxA],
          list[idxB],
          `Both sit in your ${derbyTier} Tier — settle who takes the upper spot`
        );
      }
    }

    // 6. Same-Faction / Same-Crew Derby (powered by CharacterDBIndex)
    const db = global.CharacterDBIndex;
    if (db && typeof db.getMeta === 'function' && topPool.length >= 4) {
      const byFaction = new Map();
      for (const id of topPool.slice(0, 60)) {
        const m = db.getMeta(id);
        const fc = m?.fc;
        if (!fc || fc === 'Other / Independent' || fc === 'Civilians & Royalty') continue;
        if (!byFaction.has(fc)) byFaction.set(fc, []);
        byFaction.get(fc).push(id);
      }
      const factions = [...byFaction.entries()].filter(([, arr]) => arr.length >= 2);
      if (factions.length > 0) {
        const [fName, members] = pickBySeed(factions, 2);
        const m1 = members[Math.abs(seed) % members.length];
        const m2 = members[(Math.abs(seed) + 1) % members.length];
        add(
          `${fName} Derby`,
          m1,
          m2,
          `Two of your top-ranked ${fName} fighters colliding`
        );
      }
    }

    // 7. Starred Favorites Dream Match (if user starred 2+)
    const favArr = favorites && typeof favorites[Symbol.iterator] === 'function'
      ? [...favorites].map(Number).filter(id => validChar(id))
      : [];
    if (favArr.length >= 2 && suggestions.length < 6) {
      const f1 = pickBySeed(favArr, 0);
      const f2 = pickBySeed(favArr.filter(x => x !== f1), 1);
      if (f1 != null && f2 != null) {
        add('Favorites Clash', f1, f2, 'Two of your starred ★ favorites face off');
      }
    }

    return suggestions.slice(0, 6);
  }

  function formatWait(sec) {
    const s = Math.max(1, Math.ceil(Number(sec) || 1));
    if (s < 60) return `${s}s`;
    const mins = Math.ceil(s / 60);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }

  function wrapCanvasText(ctx, text, maxWidth, maxLines) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = current + ' ' + words[i];
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
        if (lines.length >= maxLines - 1) {
          const rest = [current, ...words.slice(i + 1)].join(' ');
          let trimmed = rest;
          while (trimmed.length > 3 && ctx.measureText(trimmed + '…').width > maxWidth) {
            trimmed = trimmed.slice(0, -1).trimEnd();
          }
          lines.push(trimmed === rest ? rest : trimmed + '…');
          return lines;
        }
      }
    }
    lines.push(current);
    return lines;
  }

  async function exportBattleCardPng({ leftName, rightName, verdictText, confidence, modeLabel, headline, summary, panelDataUrl, fileSlug }) {
    if (!global.document || !panelDataUrl) return false;
    const img = await new Promise((resolve, reject) => {
      const el = new global.Image();
      el.crossOrigin = 'anonymous';
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not load battle illustration'));
      el.src = panelDataUrl;
    });

    const W = 1600;
    const pad = 44;
    const innerW = W - pad * 2;
    const artAspect = img.naturalHeight && img.naturalWidth ? (img.naturalHeight / img.naturalWidth) : (2 / 3);
    const artH = Math.round(Math.min(1060, Math.max(640, innerW * artAspect)));
    const headerH = 152;
    const footerH = 196;
    const H = headerH + artH + footerH + pad;

    const canvas = global.document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // Parchment frame background
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#b18944';
    ctx.lineWidth = 6;
    ctx.strokeRect(12, 12, W - 24, H - 24);

    // Top Nautical Navy Masthead
    ctx.fillStyle = '#0d2533';
    ctx.fillRect(15, 15, W - 30, headerH - 15);
    ctx.fillStyle = '#d7b46a';
    ctx.fillRect(15, headerH - 3, W - 30, 3);

    ctx.fillStyle = '#d7b46a';
    ctx.font = '700 18px Georgia, serif';
    ctx.fillText('ONE PIECE RANKER · EGGHEAD EDITION (EP. 1138 / CH. 1104)', pad, 56);

    ctx.fillStyle = '#fff6dc';
    ctx.font = '700 44px Georgia, serif';
    const matchupTitle = `${leftName || 'Fighter 1'}  vs.  ${rightName || 'Fighter 2'}`;
    ctx.fillText(matchupTitle.slice(0, 56), pad, 114);

    // Right-aligned Winner Verdict Stamp
    const stampText = String(verdictText || 'BATTLE CLASH').toUpperCase();
    ctx.font = '800 22px Georgia, serif';
    const stampW = Math.min(540, Math.max(220, ctx.measureText(stampText).width + 44));
    const stampX = W - pad - stampW;
    ctx.fillStyle = '#b6241a';
    ctx.fillRect(stampX, 46, stampW, 48);
    ctx.strokeStyle = '#f5d276';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(stampX + 3, 49, stampW - 6, 42);
    ctx.fillStyle = '#fff6dc';
    ctx.textAlign = 'center';
    ctx.fillText(stampText, stampX + stampW / 2, 78, stampW - 24);
    const subBadge = [confidence ? `${String(confidence).toUpperCase()} CONFIDENCE` : '', modeLabel || ''].filter(Boolean).join(' · ');
    if (subBadge) {
      ctx.fillStyle = '#d7b46a';
      ctx.font = '700 14px Georgia, serif';
      ctx.fillText(subBadge, stampX + stampW / 2, 118, stampW);
    }
    ctx.textAlign = 'left';

    // Centered 2-Page Manga Spread with Ink Frame
    const artY = headerH + 22;
    ctx.fillStyle = '#181410';
    ctx.fillRect(pad - 4, artY - 4, innerW + 8, artH + 8);
    ctx.drawImage(img, pad, artY, innerW, artH);

    // Bottom Headline + Summary + Watermark
    let textY = artY + artH + 46;
    ctx.fillStyle = '#142630';
    ctx.font = '700 32px Georgia, serif';
    const headLines = wrapCanvasText(ctx, headline || matchupTitle, innerW, 2);
    for (const line of headLines) {
      ctx.fillText(line, pad, textY);
      textY += 38;
    }

    ctx.fillStyle = '#33464f';
    ctx.font = '400 21px Georgia, serif';
    const sumLines = wrapCanvasText(ctx, summary || '', innerW, 2);
    for (const line of sumLines) {
      ctx.fillText(line, pad, textY + 4);
      textY += 28;
    }

    ctx.fillStyle = '#7a6847';
    ctx.font = '700 14px Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('Generated in One Piece Ranker · Gemini Battle Arena', W - pad, H - 28);
    ctx.textAlign = 'left';

    const url = canvas.toDataURL('image/png');
    const a = global.document.createElement('a');
    a.href = url;
    a.download = `one-piece-battle-card-${fileSlug || 'clash'}.png`;
    global.document.body.appendChild(a);
    a.click();
    a.remove();
    return true;
  }

  function matchPartnerQuery(char, rawQuery) {
    if (!char) return 0;
    if (global.CharacterDBIndex?.matchQuery) {
      return global.CharacterDBIndex.matchQuery(char, rawQuery, `${char.aff || ''} ${char.saga || ''}`);
    }
    const q = String(rawQuery || '').trim().toLowerCase();
    if (!q) return 1;
    const n = String(char.name || '').toLowerCase();
    const compact = s => s.replace(/[^a-z0-9]+/g, '');
    if (n.startsWith(q) || compact(n).startsWith(compact(q))) return 4;
    if (n.includes(q) || compact(n).includes(compact(q))) return 3;
    if (`${char.aff || ''} ${char.saga || ''}`.toLowerCase().includes(q)) return 2;
    return 0;
  }

  function PartnerPicker({
    label,
    value,
    selectedChar,
    pool,
    avoidIds,
    assignments,
    PortraitComponent,
    disabled,
    onChange,
    onRoll
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useMemo, useRef } = React;
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [hiIdx, setHiIdx] = useState(0);
    const inputRef = useRef(null);

    const avoidSet = useMemo(() => new Set((avoidIds || []).filter(Number.isInteger)), [avoidIds]);
    const matches = useMemo(() => {
      const avail = (pool || []).filter(c => !avoidSet.has(c.id));
      const q = query.trim();
      if (!q) return avail.slice(0, 24);
      const scored = [];
      for (const c of avail) {
        const sc = matchPartnerQuery(c, q);
        if (sc > 0) scored.push({ c, sc });
      }
      scored.sort((a, b) => b.sc - a.sc || (a.c.name || '').localeCompare(b.c.name || ''));
      return scored.slice(0, 18).map(x => x.c);
    }, [pool, avoidSet, query]);

    const close = () => { setOpen(false); setQuery(''); setHiIdx(0); };
    const pick = (idOrNull) => {
      onChange(idOrNull);
      close();
      inputRef.current?.blur?.();
    };

    const totalOpts = matches.length + 1; // index 0 = None (Fight Solo)
    const activeIdx = Math.max(0, Math.min(hiIdx, totalOpts - 1));

    return e('div', { className: 'gl-tagteam-slot' + (open ? ' is-open' : '') },
      e('div', { className: 'gl-tagteam-head' },
        e('span', { className: 'gl-tagteam-label' }, label),
        !selectedChar && e('span', { className: 'gl-tagteam-solo-pill' }, 'Solo')
      ),
      e('div', { className: 'gl-tagteam-row' },
        selectedChar && PortraitComponent
          ? e(PortraitComponent, { char: selectedChar, size: 32, rounded: 4 })
          : e('span', { className: 'gl-tagteam-none-avatar', 'aria-hidden': true }, '—'),
        e('div', { className: 'gl-partner-search-wrap' },
          e('input', {
            ref: inputRef,
            type: 'search',
            className: 'gl-partner-search-input',
            role: 'combobox',
            'aria-autocomplete': 'list',
            'aria-expanded': open,
            'aria-label': `Search ${label}`,
            placeholder: 'None (Solo) — type to search…',
            disabled,
            value: open ? query : (selectedChar ? selectedChar.name : 'None (Solo)'),
            onFocus: ev => {
              setOpen(true);
              setQuery('');
              setHiIdx(0);
              setTimeout(() => ev.target?.select?.(), 0);
            },
            onBlur: () => setTimeout(close, 160),
            onChange: ev => {
              setOpen(true);
              setQuery(ev.target.value);
              setHiIdx(ev.target.value.trim() ? 1 : 0);
            },
            onKeyDown: ev => {
              if (ev.key === 'ArrowDown') {
                ev.preventDefault();
                setOpen(true);
                setHiIdx(i => Math.min(totalOpts - 1, i + 1));
              } else if (ev.key === 'ArrowUp') {
                ev.preventDefault();
                setHiIdx(i => Math.max(0, i - 1));
              } else if (ev.key === 'Enter') {
                ev.preventDefault();
                if (activeIdx === 0) pick(null);
                else if (matches[activeIdx - 1]) pick(matches[activeIdx - 1].id);
              } else if (ev.key === 'Escape') {
                ev.preventDefault();
                close();
                inputRef.current?.blur?.();
              }
            }
          }),
          selectedChar && !disabled && e('button', {
            type: 'button',
            className: 'gl-partner-clear-btn',
            title: `Remove ${label} (fight solo)`,
            'aria-label': `Clear ${label} to None`,
            onMouseDown: ev => { ev.preventDefault(); pick(null); }
          }, '×'),
          open && e('div', { className: 'gl-partner-dropdown', role: 'listbox', 'aria-label': `${label} matches` },
            e('button', {
              type: 'button',
              role: 'option',
              'aria-selected': !selectedChar,
              className: 'gl-partner-opt is-none' + (activeIdx === 0 ? ' is-hi' : '') + (!selectedChar ? ' is-selected' : ''),
              onMouseDown: ev => { ev.preventDefault(); pick(null); }
            },
              e('span', { className: 'gl-partner-none-icon', 'aria-hidden': true }, '✕'),
              e('span', { className: 'gl-partner-opt-copy' },
                e('strong', null, 'None (Fight Solo)'),
                e('small', null, 'Leave this partner slot empty for 1v1 or 2v1')
              )
            ),
            matches.length === 0
              ? e('div', { className: 'gl-partner-empty' }, `No fighters match "${query.trim()}"`)
              : matches.map((c, idx) => {
                  const optIdx = idx + 1;
                  const t = assignments?.[c.id];
                  return e('button', {
                    key: c.id,
                    type: 'button',
                    role: 'option',
                    'aria-selected': selectedChar?.id === c.id,
                    className: 'gl-partner-opt' + (activeIdx === optIdx ? ' is-hi' : '') + (selectedChar?.id === c.id ? ' is-selected' : ''),
                    onMouseDown: ev => { ev.preventDefault(); pick(c.id); }
                  },
                    PortraitComponent && e(PortraitComponent, { char: c, size: 30, rounded: 3 }),
                    e('span', { className: 'gl-partner-opt-copy' },
                      e('strong', null, c.name),
                      e('small', null, [c.aff, c.saga].filter(Boolean).join(' · '))
                    ),
                    t && e('span', { className: 'gl-partner-opt-tier' }, t)
                  );
                })
          )
        ),
        e('button', {
          type: 'button',
          className: 'gl-tagteam-roll',
          disabled,
          title: `Roll random ${label}`,
          'aria-label': `Roll random ${label}`,
          onClick: onRoll
        }, '🎲')
      )
    );
  }

  function MangaReaderLightbox({
    pages,
    initialSpreadIdx = 0,
    initialHalfIdx = 0,
    initialSinglePage = false,
    title = 'Battle Spread',
    isManga = true,
    downloadPrefix = 'one-piece-battle',
    onClose
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useRef, useCallback } = React;

    const safePages = Array.isArray(pages) && pages.length ? pages : [];
    const [spreadIdx, setSpreadIdx] = useState(Math.max(0, Math.min(safePages.length - 1, initialSpreadIdx)));
    const [halfIdx, setHalfIdx] = useState(initialHalfIdx === 1 ? 1 : 0);
    const [singlePage, setSinglePage] = useState(Boolean(isManga && initialSinglePage));
    const [zoomed, setZoomed] = useState(false);
    const touchRef = useRef(null);
    const stageRef = useRef(null);

    const totalSpreads = safePages.length;
    const totalSinglePages = totalSpreads * 2;
    const flatPageIdx = spreadIdx * 2 + halfIdx;
    const activePg = safePages[spreadIdx] || safePages[0];
    const canStepPrev = singlePage ? flatPageIdx > 0 : spreadIdx > 0;
    const canStepNext = singlePage ? flatPageIdx < totalSinglePages - 1 : spreadIdx < totalSpreads - 1;

    const goPrev = useCallback(() => {
      if (singlePage) {
        if (halfIdx === 1) setHalfIdx(0);
        else if (spreadIdx > 0) { setSpreadIdx(s => s - 1); setHalfIdx(1); }
      } else if (spreadIdx > 0) {
        setSpreadIdx(s => s - 1);
      }
      if (stageRef.current) { stageRef.current.scrollTop = 0; stageRef.current.scrollLeft = 0; }
    }, [singlePage, halfIdx, spreadIdx]);

    const goNext = useCallback(() => {
      if (singlePage) {
        if (halfIdx === 0) setHalfIdx(1);
        else if (spreadIdx < totalSpreads - 1) { setSpreadIdx(s => s + 1); setHalfIdx(0); }
      } else if (spreadIdx < totalSpreads - 1) {
        setSpreadIdx(s => s + 1);
      }
      if (stageRef.current) { stageRef.current.scrollTop = 0; stageRef.current.scrollLeft = 0; }
    }, [singlePage, halfIdx, spreadIdx, totalSpreads]);

    useEffect(() => {
      const prevOverflow = global.document?.body?.style?.overflow;
      if (global.document?.body) global.document.body.style.overflow = 'hidden';
      const onKey = (ev) => {
        if (ev.key === 'Escape') { ev.preventDefault(); onClose(); }
        else if (ev.key === 'ArrowLeft') { ev.preventDefault(); goPrev(); }
        else if (ev.key === 'ArrowRight') { ev.preventDefault(); goNext(); }
        else if (ev.key === 'z' || ev.key === 'Z') { setZoomed(z => !z); }
        else if ((ev.key === 'm' || ev.key === 'M') && isManga) { setSinglePage(v => !v); setZoomed(false); }
      };
      global.window?.addEventListener?.('keydown', onKey);
      return () => {
        if (global.document?.body) global.document.body.style.overflow = prevOverflow || '';
        global.window?.removeEventListener?.('keydown', onKey);
      };
    }, [onClose, goPrev, goNext, isManga]);

    if (!activePg?.src) return null;

    const pageBadge = singlePage
      ? `Page ${flatPageIdx + 1} / ${totalSinglePages}`
      : (totalSpreads > 1 ? `Pages ${spreadIdx * 2 + 1}–${spreadIdx * 2 + 2} (${spreadIdx + 1}/${totalSpreads})` : '2-Page Spread');

    const content = e('div', {
      className: 'gl-lightbox gl-reader-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': `Manga Reader — ${title}`,
      onClick: ev => { if (ev.target === ev.currentTarget) onClose(); }
    },
      e('div', { className: 'gl-reader-topbar' },
        e('div', { className: 'gl-reader-title-group' },
          e('strong', { className: 'gl-reader-title' }, title),
          e('span', { className: 'gl-reader-badge' }, pageBadge)
        ),
        e('div', { className: 'gl-reader-tools' },
          isManga && e('button', {
            type: 'button',
            className: 'gl-reader-tool-btn' + (singlePage ? ' is-active' : ''),
            title: 'Toggle 1-Page Focus (2x larger bubbles on mobile) vs Full 2-Page Spread (M)',
            onClick: () => { setSinglePage(v => !v); setZoomed(false); }
          }, singlePage ? '📖 1-Page' : '📖 Spread'),
          e('button', {
            type: 'button',
            className: 'gl-reader-tool-btn' + (zoomed ? ' is-active' : ''),
            title: 'Toggle scrollable Zoom (Z)',
            onClick: () => setZoomed(z => !z)
          }, zoomed ? '🔍 1.8×' : '🔍 Zoom'),
          e('a', {
            href: activePg.src,
            download: `${downloadPrefix}-p${spreadIdx + 1}.jpg`,
            className: 'gl-reader-tool-btn'
          }, '⬇ Save'),
          e('button', {
            type: 'button',
            className: 'gl-reader-close-btn',
            'aria-label': 'Close fullscreen reader',
            onClick: onClose
          }, '✕ Close')
        )
      ),
      e('div', {
        ref: stageRef,
        className: 'gl-reader-stage' + (zoomed ? ' is-zoomed' : '') + (singlePage ? ' is-single-page' : ''),
        onClick: ev => { if (ev.target === ev.currentTarget) onClose(); },
        onTouchStart: ev => {
          if (zoomed || !ev.touches || ev.touches.length !== 1) return;
          touchRef.current = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
        },
        onTouchEnd: ev => {
          if (zoomed || !touchRef.current || !ev.changedTouches || !ev.changedTouches.length) return;
          const dx = ev.changedTouches[0].clientX - touchRef.current.x;
          const dy = ev.changedTouches[0].clientY - touchRef.current.y;
          touchRef.current = null;
          if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.25) {
            if (dx < 0) goNext();
            else goPrev();
          }
        }
      },
        canStepPrev && e('button', {
          type: 'button',
          className: 'gl-reader-edge-nav is-prev',
          'aria-label': singlePage ? 'Previous page' : 'Previous spread',
          onClick: ev => { ev.stopPropagation(); goPrev(); }
        }, '‹'),
        singlePage
          ? e('div', { className: 'gl-reader-single-frame' + (zoomed ? ' is-zoomed' : '') },
              e('img', {
                src: activePg.src,
                alt: `${title} — ${pageBadge}`,
                className: 'gl-reader-single-img ' + (halfIdx === 1 ? 'is-right-half' : 'is-left-half')
              })
            )
          : e('img', {
              src: activePg.src,
              alt: `${title} — ${pageBadge}`,
              className: 'gl-reader-spread-img' + (zoomed ? ' is-zoomed' : '')
            }),
        canStepNext && e('button', {
          type: 'button',
          className: 'gl-reader-edge-nav is-next',
          'aria-label': singlePage ? 'Next page' : 'Next spread',
          onClick: ev => { ev.stopPropagation(); goNext(); }
        }, '›')
      ),
      (totalSpreads > 1 || singlePage) && e('div', { className: 'gl-reader-footbar' },
        e('button', {
          type: 'button',
          className: 'gl-reader-nav-pill',
          disabled: !canStepPrev,
          onClick: goPrev
        }, '◀ Prev'),
        e('div', { className: 'gl-reader-pills' },
          singlePage
            ? Array.from({ length: totalSinglePages }, (_, i) => e('button', {
                key: i,
                type: 'button',
                className: 'gl-reader-dot' + (i === flatPageIdx ? ' is-active' : ''),
                onClick: () => { setSpreadIdx(Math.floor(i / 2)); setHalfIdx(i % 2); }
              }, `P${i + 1}`))
            : safePages.map((pg, i) => e('button', {
                key: i,
                type: 'button',
                className: 'gl-reader-dot' + (i === spreadIdx ? ' is-active' : ''),
                onClick: () => setSpreadIdx(i)
              }, pg.pageRange || `P${i * 2 + 1}–${i * 2 + 2}`))
        ),
        e('button', {
          type: 'button',
          className: 'gl-reader-nav-pill',
          disabled: !canStepNext,
          onClick: goNext
        }, 'Next ▶')
      )
    );

    if (global.ReactDOM?.createPortal && global.document?.body) {
      return global.ReactDOM.createPortal(content, global.document.body);
    }
    return content;
  }

  function GeminiBattlePanel({ left, right, assignments = {}, tierOrders = {}, favorites = new Set(), charactersById, PortraitComponent, onSelectMatchup, onRandomize, onToggleSigOnly, sigOnly = false }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useRef, useCallback, useMemo } = React;

    const [status, setStatus] = useState(null);
    const [quota, setQuota] = useState(null);
    const [communitySummary, setCommunitySummary] = useState(null);
    const [suggestSeed, setSuggestSeed] = useState(0);
    const [optionsOpen, setOptionsOpen] = useState(false);
    const [shelfTab, setShelfTab] = useState('ideas');
    const [hallSearch, setHallSearch] = useState('');
    const [hallSort, setHallSort] = useState('newest');
    const [cardExportId, setCardExportId] = useState(null);
    const [runWithImage, setRunWithImage] = useState(true);
    const [busy, setBusy] = useState(false);
    const [analysis, setAnalysis] = useState(null);
    const [error, setError] = useState('');

    const [mode, setMode] = useState('canon');
    const [style, setStyle] = useState('manga');
    const [tagTeam, setTagTeam] = useState(false);
    const [leftPartner, setLeftPartner] = useState(null);
    const [rightPartner, setRightPartner] = useState(null);
    const [panelBusy, setPanelBusy] = useState(false);
    const [panel, setPanel] = useState(null);
    const [spreadPages, setSpreadPages] = useState([]);
    const [activePageIdx, setActivePageIdx] = useState(0);
    const [nextPageBusy, setNextPageBusy] = useState(false);
    const [panelHistory, setPanelHistory] = useState([]);
    const [editBusy, setEditBusy] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [editInput, setEditInput] = useState('');
    const [hallEditId, setHallEditId] = useState(null);
    const [hallPageById, setHallPageById] = useState(() => ({}));
    const [panelError, setPanelError] = useState('');
    const [qaNotice, setQaNotice] = useState('');
    const [inlineSinglePage, setInlineSinglePage] = useState(() => Boolean(global.window && global.window.innerWidth <= 780));
    const [inlineHalfIdx, setInlineHalfIdx] = useState(0);
    const [lightboxState, setLightboxState] = useState(null);
    const inlineTouchRef = useRef(null);

    const [archive, setArchive] = useState([]);
    const [archiveLoading, setArchiveLoading] = useState(false);
    const [hallVisibleCount, setHallVisibleCount] = useState(24);
    const [expandedBattleId, setExpandedBattleId] = useState(null);
    const [cheeredIds, setCheeredIds] = useState(() => new Set());

    const reqRef = useRef(null);
    const panelReqRef = useRef(null);

    const fetchArchive = useCallback(async () => {
      if (global.location?.protocol === 'file:') return;
      setArchiveLoading(true);
      try {
        const res = await fetch('/api/gemini-battle/archive', { credentials: 'same-origin', cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          setArchive(Array.isArray(data.battles) ? data.battles : []);
        }
      } catch {
        // Ignore offline
      } finally {
        setArchiveLoading(false);
      }
    }, []);

    useEffect(() => {
      let alive = true;
      (async () => {
        try {
          if (global.location?.protocol === 'file:') {
            if (alive) setStatus({ enabled: false });
            return;
          }
          const res = await fetch('/api/gemini-battle/status', { credentials: 'same-origin', cache: 'no-store' });
          if (alive && res.ok) {
            const d = await res.json();
            setStatus(d);
            if (d?.quota) setQuota(d.quota);
          } else if (alive) setStatus({ enabled: false });
          try {
            const cres = await fetch('/api/community/summary', { credentials: 'same-origin' });
            if (alive && cres.ok) setCommunitySummary(await cres.json());
          } catch {
            // Optional crew hot-take enrichment
          }
        } catch {
          if (alive) setStatus({ enabled: false });
        }
      })();
      fetchArchive();
      return () => {
        alive = false;
        reqRef.current?.abort();
        panelReqRef.current?.abort();
      };
    }, [fetchArchive]);

    // Reset results when fighter selection changes
    useEffect(() => {
      reqRef.current?.abort();
      reqRef.current = null;
      panelReqRef.current?.abort();
      panelReqRef.current = null;
      setBusy(false);
      setPanelBusy(false);
      setEditBusy(false);
      setNextPageBusy(false);
      setAnalysis(null);
      setError('');
      setPanel(null);
      setSpreadPages([]);
      setActivePageIdx(0);
      setPanelHistory([]);
      setEditOpen(false);
      setEditInput('');
      setPanelError('');
    }, [left, right, tagTeam, leftPartner, rightPartner]);

    const partnerPool = useMemo(() => {
      const all = Object.values(charactersById || {}).filter(c => c && !c.retired);
      const filtered = sigOnly && global.CharacterDBIndex?.isSignificant
        ? all.filter(c => global.CharacterDBIndex.isSignificant(c.id))
        : all;
      return (filtered.length >= 4 ? filtered : all).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }, [charactersById, sigOnly]);

    const pickDistinctPartner = useCallback((avoidIds = []) => {
      const avoid = new Set(avoidIds.filter(Number.isInteger));
      const candidates = partnerPool.filter(c => !avoid.has(c.id));
      const src = candidates.length ? candidates : partnerPool;
      return src.length ? src[Math.floor(Math.random() * src.length)].id : null;
    }, [partnerPool]);

    const toggleTagTeam = () => {
      setTagTeam(prev => {
        const next = !prev;
        if (next && !Number.isInteger(leftPartner) && !Number.isInteger(rightPartner)) {
          const lp = left === 0 ? 9 : left === 9 ? 0 : pickDistinctPartner([left, right]);
          const rp = right === 254 ? 1305 : pickDistinctPartner([left, right, lp]);
          setLeftPartner(charactersById[lp] ? lp : pickDistinctPartner([left, right]));
          setRightPartner(charactersById[rp] ? rp : pickDistinctPartner([left, right, lp]));
        }
        return next;
      });
    };

    const runPanel = async (analysisOverride = null) => {
      if (panelBusy || left === right) return null;
      const src = analysisOverride && typeof analysisOverride === 'object' && !('nativeEvent' in analysisOverride)
        ? analysisOverride
        : analysis;
      panelReqRef.current?.abort();
      const ac = new AbortController();
      panelReqRef.current = ac;
      setRunWithImage(true);
      setPanelBusy(true);
      setPanelError('');
      try {
        const res = await fetch('/api/gemini-battle/panel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          signal: ac.signal,
          body: JSON.stringify({
            left,
            right,
            ...(tagTeam && Number.isInteger(leftPartner) ? { leftPartner } : {}),
            ...(tagTeam && Number.isInteger(rightPartner) ? { rightPartner } : {}),
            style,
            stage: 'dynamic',
            mode,
            battleId: src?.battleId || undefined,
            scenePrompt: src?.scenePrompt || '',
            verdict: src?.verdict || '',
            headline: src?.headline || '',
            summary: src?.summary || '',
            playByPlay: Array.isArray(src?.playByPlay) ? src.playByPlay : []
          })
        });
        const body = await res.json();
        if (panelReqRef.current !== ac) return null;
        if (body?.quota) setQuota(body.quota);
        if (!res.ok) {
          setPanelError(body.error || 'Battle panel generation failed.');
          return null;
        }
        const multiPages = Array.isArray(body.pages) && body.pages.length > 1
          ? body.pages.map((p, i) => ({
              ...body,
              ...p,
              pageIndex: i,
              pageRange: p.pageRange || `Pages ${i * 2 + 1}–${i * 2 + 2}`
            }))
          : [{ ...body, pageIndex: 0, pageRange: 'Pages 1–2' }];
        setPanel(multiPages[0]);
        setSpreadPages(multiPages);
        setActivePageIdx(0);
        setInlineHalfIdx(0);
        setPanelHistory([]);
        setEditOpen(false);
        setEditInput('');
        if (body?.qaReport?.autoPatched > 0) {
          setQaNotice(`🩹 Auto-QA verified & patched ${body.qaReport.autoPatched} spread(s) against the Team Cast Sheet.`);
        } else if (body?.qaReport?.verified) {
          setQaNotice('✓ Verified accurate against the Team Cast Sheet.');
        } else {
          setQaNotice('');
        }
        if (src?.battleId) fetchArchive();
        return multiPages[0];
      } catch {
        if (panelReqRef.current === ac) setPanelError('Battle panel generation cancelled or unreachable.');
        return null;
      } finally {
        if (panelReqRef.current === ac) {
          panelReqRef.current = null;
          setPanelBusy(false);
        }
      }
    };

    const runEditPanel = async ({ preset = '', instruction = '', imageSize = '' } = {}) => {
      const currentSpread = spreadPages[activePageIdx] || panel;
      if (busy || panelBusy || editBusy || nextPageBusy || !currentSpread?.interactionId) return null;
      const cleanInstruction = String(instruction || '').trim();
      if (!preset && !cleanInstruction) return null;
      panelReqRef.current?.abort();
      const ac = new AbortController();
      panelReqRef.current = ac;
      setEditBusy(true);
      setPanelError('');
      global.GrandLineUI?.audio?.playPageFlip?.();
      try {
        const res = await fetch('/api/gemini-battle/edit-panel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          signal: ac.signal,
          body: JSON.stringify({
            interactionId: currentSpread.interactionId,
            battleId: analysis?.battleId || undefined,
            pageIndex: activePageIdx,
            preset,
            instruction: cleanInstruction,
            style: currentSpread.style || style,
            imageSize: imageSize || (preset === 'upscale4k' ? '4K' : currentSpread.imageSize || '')
          })
        });
        const body = await res.json();
        if (panelReqRef.current !== ac) return null;
        if (body?.quota) setQuota(body.quota);
        if (!res.ok) {
          setPanelError(body.error || 'Battle spread edit failed.');
          return null;
        }
        const updatedSpread = { ...body, pageIndex: activePageIdx, pageRange: currentSpread.pageRange || `Pages ${activePageIdx * 2 + 1}–${activePageIdx * 2 + 2}` };
        setPanelHistory(prev => [...prev.slice(-4), { pageIdx: activePageIdx, spread: currentSpread }]);
        setSpreadPages(prev => {
          const copy = prev.length ? [...prev] : [currentSpread];
          copy[activePageIdx] = updatedSpread;
          return copy;
        });
        setPanel(updatedSpread);
        if (!preset) setEditInput('');
        if (analysis?.battleId) fetchArchive();
        global.GrandLineSFX?.play?.('stamp');
        return updatedSpread;
      } catch {
        if (panelReqRef.current === ac) setPanelError('Spread edit cancelled or unreachable.');
        return null;
      } finally {
        if (panelReqRef.current === ac) {
          panelReqRef.current = null;
          setEditBusy(false);
        }
      }
    };

    const runAutoFix = async () => {
      const currentSpread = spreadPages[activePageIdx] || panel;
      if (busy || panelBusy || editBusy || nextPageBusy || !currentSpread?.dataUrl) return null;
      panelReqRef.current?.abort();
      const ac = new AbortController();
      panelReqRef.current = ac;
      setEditBusy(true);
      setPanelError('');
      setQaNotice('Inspecting characters, teams & nameplates against Cast Sheet…');
      try {
        const res = await fetch('/api/gemini-battle/auto-fix', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          signal: ac.signal,
          body: JSON.stringify({
            battleId: analysis?.battleId || undefined,
            interactionId: currentSpread.interactionId || undefined,
            pageIndex: activePageIdx,
            left,
            right,
            ...(tagTeam && Number.isInteger(leftPartner) ? { leftPartner } : {}),
            ...(tagTeam && Number.isInteger(rightPartner) ? { rightPartner } : {}),
            verdict: analysis?.verdict || '',
            style: currentSpread.style || style,
            imageSize: currentSpread.imageSize || '2K',
            isFinalSpread: activePageIdx === Math.max(0, spreadPages.length - 1),
            dataUrl: !analysis?.battleId ? currentSpread.dataUrl : undefined
          })
        });
        const body = await res.json();
        if (panelReqRef.current !== ac) return null;
        if (body?.quota) setQuota(body.quota);
        if (!res.ok) {
          setQaNotice('');
          setPanelError(body.error || 'Accuracy verification failed.');
          return null;
        }
        if (!body.patched) {
          setQaNotice('✓ Verified! All faces, teams & nameplates match the Cast Sheet.');
          return currentSpread;
        }
        const updatedSpread = {
          ...currentSpread,
          ...body,
          pageIndex: activePageIdx,
          pageRange: currentSpread.pageRange || `Pages ${activePageIdx * 2 + 1}–${activePageIdx * 2 + 2}`
        };
        setPanelHistory(prev => [...prev.slice(-4), { pageIdx: activePageIdx, spread: currentSpread }]);
        setSpreadPages(prev => {
          const copy = prev.length ? [...prev] : [currentSpread];
          copy[activePageIdx] = updatedSpread;
          return copy;
        });
        setPanel(updatedSpread);
        setQaNotice(`🩹 Patched accuracy issue: ${(body.issues || [])[0] || 'Fixed character/nameplate alignment.'}`);
        if (analysis?.battleId) fetchArchive();
        global.GrandLineSFX?.play?.('stamp');
        return updatedSpread;
      } catch {
        if (panelReqRef.current === ac) {
          setQaNotice('');
          setPanelError('Accuracy check cancelled or unreachable.');
        }
        return null;
      } finally {
        if (panelReqRef.current === ac) {
          panelReqRef.current = null;
          setEditBusy(false);
        }
      }
    };

    const runNextSpread = async (direction = '') => {
      const latestSpread = spreadPages[spreadPages.length - 1] || panel;
      if (busy || panelBusy || editBusy || nextPageBusy || !latestSpread?.interactionId || spreadPages.length >= 4) return null;
      panelReqRef.current?.abort();
      const ac = new AbortController();
      panelReqRef.current = ac;
      setNextPageBusy(true);
      setPanelError('');
      global.GrandLineUI?.audio?.playPageFlip?.();
      try {
        const nextIdx = spreadPages.length;
        const res = await fetch('/api/gemini-battle/next-page', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          signal: ac.signal,
          body: JSON.stringify({
            interactionId: latestSpread.interactionId,
            battleId: analysis?.battleId || undefined,
            pageIndex: nextIdx,
            direction,
            style: latestSpread.style || style,
            imageSize: latestSpread.imageSize || '',
            leftName: tagTeam && leftPartnerChar ? `${leftChar?.name} & ${leftPartnerChar.name}` : (leftChar?.name || 'Fighter 1'),
            rightName: tagTeam && rightPartnerChar ? `${rightChar?.name} & ${rightPartnerChar.name}` : (rightChar?.name || 'Fighter 2'),
            verdict: analysis?.verdict || '',
            headline: analysis?.headline || '',
            summary: analysis?.summary || ''
          })
        });
        const body = await res.json();
        if (panelReqRef.current !== ac) return null;
        if (body?.quota) setQuota(body.quota);
        if (!res.ok) {
          setPanelError(body.error || 'Could not draw next chapter spread.');
          return null;
        }
        const nextSpread = { ...body, pageIndex: nextIdx, pageRange: body.pageRange || `Pages ${nextIdx * 2 + 1}–${nextIdx * 2 + 2}` };
        setSpreadPages(prev => [...prev, nextSpread]);
        setActivePageIdx(nextIdx);
        setPanel(nextSpread);
        if (analysis?.battleId) fetchArchive();
        global.GrandLineSFX?.play?.('stamp');
        return nextSpread;
      } catch {
        if (panelReqRef.current === ac) setPanelError('Next spread generation cancelled or unreachable.');
        return null;
      } finally {
        if (panelReqRef.current === ac) {
          panelReqRef.current = null;
          setNextPageBusy(false);
        }
      }
    };

    const runHallColorize = async battle => {
      if (!battle?.panelInteractionId || hallEditId) return;
      setHallEditId(battle.id);
      try {
        const pageIdx = hallPageById[battle.id] || 0;
        const pageObj = battle.pages?.[pageIdx];
        const res = await fetch('/api/gemini-battle/edit-panel', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            interactionId: pageObj?.interactionId || battle.panelInteractionId,
            battleId: battle.id,
            pageIndex: pageIdx,
            preset: 'colorize',
            style: pageObj?.style || battle.panelStyle || 'manga'
          })
        });
        const body = await res.json();
        if (body?.quota) setQuota(body.quota);
        if (res.ok) {
          await fetchArchive();
          global.GrandLineSFX?.play?.('stamp');
        }
      } finally {
        setHallEditId(null);
      }
    };

    const undoPanelEdit = () => {
      if (!panelHistory.length || editBusy || nextPageBusy) return;
      const last = panelHistory[panelHistory.length - 1];
      setPanelHistory(h => h.slice(0, -1));
      const prevSpread = last?.spread || last;
      const prevIdx = Number.isInteger(last?.pageIdx) ? last.pageIdx : activePageIdx;
      setSpreadPages(prev => {
        const copy = [...prev];
        copy[prevIdx] = prevSpread;
        return copy;
      });
      setActivePageIdx(prevIdx);
      setPanel(prevSpread);
      setPanelError('');
      global.GrandLineSFX?.play?.('page-flip');
    };

    const runNarration = async ({ withImage = false } = {}) => {
      if (busy || (withImage && panelBusy) || left === right) return;
      reqRef.current?.abort();
      panelReqRef.current?.abort();
      const ac = new AbortController();
      reqRef.current = ac;
      setRunWithImage(Boolean(withImage));
      setBusy(true);
      setError('');
      setAnalysis(null);
      setPanel(null);
      setPanelError('');
      global.GrandLineUI?.audio?.playClashImpact?.();
      let generated = null;
      try {
        const res = await fetch('/api/gemini-battle/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          signal: ac.signal,
          body: JSON.stringify({
            left,
            right,
            ...(tagTeam && Number.isInteger(leftPartner) ? { leftPartner } : {}),
            ...(tagTeam && Number.isInteger(rightPartner) ? { rightPartner } : {}),
            stage: 'dynamic',
            mode
          })
        });
        const body = await res.json();
        if (reqRef.current !== ac) return;
        if (body?.quota) setQuota(body.quota);
        if (!res.ok) {
          setError(body.error || 'Gemini battle narration failed.');
          return;
        }
        generated = body;
        setAnalysis(body);
        fetchArchive();
      } catch {
        if (reqRef.current === ac) setError('Battle request cancelled or unreachable.');
      } finally {
        if (reqRef.current === ac) {
          reqRef.current = null;
          setBusy(false);
        }
      }
      if (withImage && generated && !ac.signal.aborted) {
        if (generated?.quota?.panel?.remaining === 0) {
          setPanelError(`Panel cap reached. Resets in ${formatWait(generated.quota.panel.retryAfterSec)}.`);
          return;
        }
        await runPanel(generated);
      }
    };

    const cancelAll = () => {
      reqRef.current?.abort();
      reqRef.current = null;
      panelReqRef.current?.abort();
      panelReqRef.current = null;
      setBusy(false);
      setPanelBusy(false);
      setEditBusy(false);
      setNextPageBusy(false);
    };

    const handleCheer = async battleId => {
      if (cheeredIds.has(battleId)) return;
      setCheeredIds(prev => new Set(prev).add(battleId));
      global.GrandLineUI?.audio?.playDenDenMushi?.();
      try {
        const res = await fetch('/api/gemini-battle/archive/cheer', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ id: battleId })
        });
        if (res.ok) {
          const { cheers } = await res.json();
          setArchive(prev => prev.map(b => (b.id === battleId ? { ...b, cheers } : b)));
        }
      } catch {}
    };

    const leftChar = charactersById[left];
    const rightChar = charactersById[right];
    const leftPartnerChar = tagTeam && Number.isInteger(leftPartner) ? charactersById[leftPartner] : null;
    const rightPartnerChar = tagTeam && Number.isInteger(rightPartner) ? charactersById[rightPartner] : null;
    const leftTeamLabel = leftPartnerChar ? `${leftChar?.name || 'Fighter 1'} & ${leftPartnerChar.name}` : (leftChar?.name || 'Fighter 1');
    const rightTeamLabel = rightPartnerChar ? `${rightChar?.name || 'Fighter 2'} & ${rightPartnerChar.name}` : (rightChar?.name || 'Fighter 2');
    const enabled = status?.enabled === true;
    const isSniperMatch = left === 25 || right === 25 || left === 757 || right === 757;

    useEffect(() => {
      if (isSniperMatch) global.GrandLineSecrets?.unlockSecret?.('sniper-island', { silent: true });
    }, [isSniperMatch]);

    const selectAndScrollTop = (a, b) => {
      if (!onSelectMatchup) return;
      onSelectMatchup(a, b);
      try {
        if (global.scrollY > 180) global.scrollTo({ top: 0, behavior: 'smooth' });
      } catch {}
    };

    const smartSuggestions = useMemo(() => {
      if (!onSelectMatchup) return [];
      return buildSmartBattleSuggestions({
        assignments,
        tierOrders,
        favorites,
        charactersById,
        communitySummary,
        seed: suggestSeed
      });
    }, [assignments, tierOrders, favorites, charactersById, communitySummary, suggestSeed, onSelectMatchup]);

    const activeSpread = spreadPages[activePageIdx] || panel;
    const isMangaCurrent = ['manga', 'manga4k', 'chapter6'].includes(activeSpread?.style || style);
    const canEditPanel = Boolean(enabled && activeSpread?.interactionId && !busy && !panelBusy && !nextPageBusy && quota?.panel?.remaining !== 0);
    const canContinueChapter = Boolean(enabled && (spreadPages[spreadPages.length - 1]?.interactionId || activeSpread?.interactionId) && spreadPages.length < 4 && !busy && !panelBusy && !editBusy && !nextPageBusy && quota?.panel?.remaining !== 0);
    const nextSpreadNum = spreadPages.length + 1;
    const nextPageRangeLabel = `Pages ${nextSpreadNum * 2 - 1}–${nextSpreadNum * 2}`;
    const useSingleInline = Boolean(isMangaCurrent && inlineSinglePage);
    const totalInlineSinglePages = Math.max(1, spreadPages.length) * 2;
    const inlineFlatIdx = activePageIdx * 2 + inlineHalfIdx;

    const stepInlinePrev = () => {
      if (useSingleInline) {
        if (inlineHalfIdx === 1) setInlineHalfIdx(0);
        else if (activePageIdx > 0) {
          const idx = activePageIdx - 1;
          setActivePageIdx(idx);
          setPanel(spreadPages[idx]);
          setInlineHalfIdx(1);
        }
      } else if (activePageIdx > 0) {
        const idx = activePageIdx - 1;
        setActivePageIdx(idx);
        setPanel(spreadPages[idx]);
      }
    };

    const stepInlineNext = () => {
      if (useSingleInline) {
        if (inlineHalfIdx === 0) setInlineHalfIdx(1);
        else if (activePageIdx < spreadPages.length - 1) {
          const idx = activePageIdx + 1;
          setActivePageIdx(idx);
          setPanel(spreadPages[idx]);
          setInlineHalfIdx(0);
        }
      } else if (activePageIdx < spreadPages.length - 1) {
        const idx = activePageIdx + 1;
        setActivePageIdx(idx);
        setPanel(spreadPages[idx]);
      }
    };

    const openActiveLightbox = () => {
      const pagesList = (spreadPages.length ? spreadPages : [activeSpread])
        .filter(p => p?.dataUrl)
        .map((p, i) => ({
          src: p.dataUrl,
          pageRange: p.pageRange || `Pages ${i * 2 + 1}–${i * 2 + 2}`
        }));
      if (!pagesList.length) return;
      setLightboxState({
        pages: pagesList,
        initialSpreadIdx: activePageIdx,
        initialHalfIdx: inlineHalfIdx,
        initialSinglePage: useSingleInline,
        isManga: isMangaCurrent,
        title: `${leftTeamLabel} vs ${rightTeamLabel}`,
        downloadPrefix: `one-piece-battle-${left}-vs-${right}`
      });
    };

    const panelFigureNode = activeSpread?.dataUrl
      ? e('figure', { className: 'opx-gemini-figure gl-battle-spread-figure' + (editBusy || nextPageBusy ? ' is-editing' : '') },
          (spreadPages.length > 1 || isMangaCurrent) && e('div', { className: 'gl-chapter-pager', role: 'navigation', 'aria-label': 'Manga chapter pages' },
            e('button', {
              type: 'button',
              className: 'gl-chapter-nav-btn',
              disabled: (useSingleInline ? inlineFlatIdx <= 0 : activePageIdx <= 0) || editBusy || nextPageBusy,
              onClick: stepInlinePrev
            }, '◀ Prev'),
            e('div', { className: 'gl-chapter-page-pills' },
              useSingleInline
                ? Array.from({ length: totalInlineSinglePages }, (_, i) => e('button', {
                    key: i,
                    type: 'button',
                    className: 'gl-chapter-page-pill' + (i === inlineFlatIdx ? ' is-active' : ''),
                    disabled: editBusy || nextPageBusy,
                    onClick: () => {
                      const sIdx = Math.floor(i / 2);
                      setActivePageIdx(sIdx);
                      setInlineHalfIdx(i % 2);
                      if (spreadPages[sIdx]) setPanel(spreadPages[sIdx]);
                    }
                  }, `P${i + 1}`))
                : spreadPages.map((pg, idx) => e('button', {
                    key: idx,
                    type: 'button',
                    className: 'gl-chapter-page-pill' + (idx === activePageIdx ? ' is-active' : ''),
                    disabled: editBusy || nextPageBusy,
                    onClick: () => {
                      setActivePageIdx(idx);
                      setPanel(pg);
                    }
                  }, pg.pageRange || `Pages ${idx * 2 + 1}–${idx * 2 + 2}`))
            ),
            e('div', { className: 'gl-chapter-pager-right' },
              isMangaCurrent && e('button', {
                type: 'button',
                className: 'gl-chapter-nav-btn gl-reader-mode-btn' + (useSingleInline ? ' is-active' : ''),
                title: 'Switch between 1-Page Focus (2x larger text on mobile) and Full 2-Page Spread',
                onClick: () => setInlineSinglePage(v => !v)
              }, useSingleInline ? '1-Page' : 'Spread'),
              e('button', {
                type: 'button',
                className: 'gl-chapter-nav-btn',
                disabled: (useSingleInline ? inlineFlatIdx >= totalInlineSinglePages - 1 : activePageIdx >= spreadPages.length - 1) || editBusy || nextPageBusy,
                onClick: stepInlineNext
              }, 'Next ▶')
            )
          ),
          e('div', {
            className: 'gl-spread-img-wrap' + (useSingleInline ? ' is-single-page' : ''),
            onTouchStart: ev => {
              if (!ev.touches || ev.touches.length !== 1) return;
              inlineTouchRef.current = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
            },
            onTouchEnd: ev => {
              if (!inlineTouchRef.current || !ev.changedTouches || !ev.changedTouches.length) return;
              const dx = ev.changedTouches[0].clientX - inlineTouchRef.current.x;
              const dy = ev.changedTouches[0].clientY - inlineTouchRef.current.y;
              inlineTouchRef.current = null;
              if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) {
                if (dx < 0) stepInlineNext();
                else stepInlinePrev();
              }
            }
          },
            useSingleInline
              ? e('div', {
                  className: 'gl-inline-single-frame is-expandable',
                  title: 'Tap for fullscreen Manga Reader',
                  onClick: openActiveLightbox
                },
                  e('img', {
                    src: activeSpread.dataUrl,
                    className: 'gl-inline-single-img ' + (inlineHalfIdx === 1 ? 'is-right-half' : 'is-left-half'),
                    alt: `${leftTeamLabel} vs ${rightTeamLabel} — Page ${inlineFlatIdx + 1}`
                  })
                )
              : e('img', {
                  src: activeSpread.dataUrl,
                  className: 'is-expandable',
                  alt: `${leftTeamLabel} vs ${rightTeamLabel} — ${activeSpread.styleLabel}`,
                  title: 'Click for fullscreen Manga Reader',
                  onClick: openActiveLightbox
                }),
            (editBusy || nextPageBusy) && e('div', { className: 'gl-spread-edit-overlay', role: 'status', 'aria-live': 'polite' },
              e('span', { className: 'gl-panel-shimmer-dot', 'aria-hidden': true }),
              e('strong', null, nextPageBusy ? `Drawing ${nextPageRangeLabel}…` : 'Applying Nano Banana 3 Edit…')
            )
          ),
          e('figcaption', null,
            e('span', null, `${activeSpread.styleLabel}${activeSpread.imageSize ? ` · ${activeSpread.imageSize}` : ''}${activeSpread.usedReferences?.left || activeSpread.usedReferences?.right ? ' · Official Reference' : ''}`),
            e('span', { style: { display: 'inline-flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' } },
              activeSpread.interactionId && isMangaCurrent && activeSpread.preset !== 'colorize' && e('button', {
                type: 'button',
                className: 'gl-spread-edit-pill is-accent',
                disabled: !canEditPanel || editBusy,
                title: 'Convert this exact B&W spread into vibrant One Piece Digital Colored Manga (keeps poses, panels & dialogue)',
                onClick: () => runEditPanel({ preset: 'colorize' })
              }, editBusy ? 'Editing…' : '🎨 Colorize'),
              activeSpread.interactionId && spreadPages.length < 4 && e('button', {
                type: 'button',
                className: 'gl-spread-edit-pill',
                disabled: !canContinueChapter,
                title: `Draw ${nextPageRangeLabel} continuing this exact battle with Nano Banana 3`,
                onClick: () => runNextSpread()
              }, nextPageBusy ? `Drawing ${nextPageRangeLabel}…` : `📖 Next (${nextPageRangeLabel})`),
              activeSpread.interactionId && e('button', {
                type: 'button',
                className: 'gl-spread-edit-pill' + (editOpen ? ' is-open' : ''),
                'aria-expanded': editOpen,
                disabled: !canEditPanel || editBusy,
                title: 'Tweak this exact spread in-place with Nano Banana 3 (Haki boost, lettering fix, 4K detail, or custom edit)',
                onClick: () => setEditOpen(v => !v)
              }, editOpen ? '✨ Edit ▴' : '✨ Edit ▾'),
              panelHistory.length > 0 && e('button', {
                type: 'button',
                className: 'gl-spread-edit-pill',
                disabled: editBusy || nextPageBusy,
                title: 'Revert to previous spread version',
                onClick: undoPanelEdit
              }, '↩ Undo'),
              e('button', {
                type: 'button',
                className: 'opx-comm-btn',
                style: { padding: '4px 10px', fontSize: 11 },
                disabled: cardExportId === 'live',
                onClick: async () => {
                  setCardExportId('live');
                  try {
                    const verdictLabel = !analysis
                      ? `${leftTeamLabel} vs. ${rightTeamLabel}`
                      : analysis.verdict === 'uncertain'
                        ? 'Too Uncertain to Call'
                        : analysis.verdict === 'draw'
                          ? 'Deadlock / Draw'
                          : `${analysis.verdict === 'left' ? leftTeamLabel : rightTeamLabel} Favored`;
                    await exportBattleCardPng({
                      leftName: leftTeamLabel,
                      rightName: rightTeamLabel,
                      verdictText: verdictLabel,
                      confidence: analysis?.confidence,
                      modeLabel: analysis?.modeLabel || MODE_LABEL[mode],
                      headline: analysis?.headline || `${leftTeamLabel} vs. ${rightTeamLabel}`,
                      summary: analysis?.summary || '',
                      panelDataUrl: activeSpread.dataUrl,
                      fileSlug: `${left}-vs-${right}-p${activePageIdx + 1}`
                    });
                  } finally { setCardExportId(null); }
                }
              }, cardExportId === 'live' ? 'Rendering Card…' : 'Battle Card PNG'),
              e('button', {
                type: 'button',
                className: 'opx-comm-btn',
                style: { padding: '4px 10px', fontSize: 11 },
                onClick: openActiveLightbox
              }, '📖 Reader / Fullscreen'),
              e('a', { href: activeSpread.dataUrl, download: `one-piece-battle-${left}-vs-${right}-p${activePageIdx + 1}.png` }, 'Raw PNG')
            )
          ),
          qaNotice && e('div', { className: 'gl-qa-notice', role: 'status', style: { marginTop: 6, fontSize: 12, color: 'var(--gl-ink-muted)', textAlign: 'center', fontWeight: 600 } }, qaNotice),
          editOpen && activeSpread.interactionId && e('div', { className: 'gl-spread-edit-drawer', role: 'region', 'aria-label': 'Edit battle spread with Nano Banana 3' },
            e('div', { className: 'gl-spread-edit-presets' },
              e('button', {
                type: 'button',
                className: 'gl-drawer-chip',
                disabled: !canEditPanel || editBusy,
                title: 'Inspect this spread against the Labeled Team Cast Sheet and surgically patch any swapped nameplate or character mix-up',
                onClick: runAutoFix
              }, '🩹 Verify & Fix Accuracy'),
              e('button', {
                type: 'button',
                className: 'gl-drawer-chip',
                disabled: !canEditPanel || editBusy,
                onClick: () => runEditPanel({ preset: 'colorize' })
              }, '🎨 Colorize Exact Spread'),
              e('button', {
                type: 'button',
                className: 'gl-drawer-chip',
                disabled: !canEditPanel || editBusy,
                onClick: () => runEditPanel({ preset: 'haki' })
              }, '⚡ Boost Haki & Impact'),
              e('button', {
                type: 'button',
                className: 'gl-drawer-chip',
                disabled: !canEditPanel || editBusy,
                onClick: () => runEditPanel({ preset: 'lettering' })
              }, '💬 Sharpen Lettering'),
              activeSpread.imageSize !== '4K' && e('button', {
                type: 'button',
                className: 'gl-drawer-chip',
                disabled: !canEditPanel || editBusy,
                onClick: () => runEditPanel({ preset: 'upscale4k', imageSize: '4K' })
              }, '🔍 Upgrade to 4K')
            ),
            e('form', {
              className: 'gl-spread-edit-form',
              onSubmit: ev => {
                ev.preventDefault();
                if (editInput.trim()) runEditPanel({ instruction: editInput.trim() });
              }
            },
              e('input', {
                type: 'text',
                maxLength: 500,
                className: 'gl-spread-edit-input',
                'aria-label': 'Custom edit instruction for this spread',
                placeholder: 'Tweak this exact spread (e.g. "Add Chopper panicking", "Stormy night sky")…',
                value: editInput,
                disabled: !canEditPanel || editBusy,
                onChange: ev => setEditInput(ev.target.value)
              }),
              e('button', {
                type: 'submit',
                className: 'opx-comm-btn',
                disabled: !canEditPanel || editBusy || !editInput.trim()
              }, editBusy ? 'Applying…' : 'Apply Edit')
            )
          )
        )
      : null;

    const isRunning = busy || panelBusy || editBusy || nextPageBusy;
    const isCapped = quota?.battle?.remaining === 0;
    const activeLeftPartner = tagTeam && Number.isInteger(leftPartner) ? leftPartnerChar : null;
    const activeRightPartner = tagTeam && Number.isInteger(rightPartner) ? rightPartnerChar : null;
    const formatBadge = activeLeftPartner && activeRightPartner
      ? '2v2'
      : activeLeftPartner
        ? '2v1'
        : activeRightPartner
          ? '1v2'
          : '1v1';
    const ctaMain = busy
      ? 'WEIGHING CLASH…'
      : panelBusy
        ? (style === 'chapter6' ? 'INKING 6-PAGE CHAPTER…' : style === 'manga' || style === 'manga4k' ? 'INKING SPREAD…' : 'ILLUSTRATING…')
        : nextPageBusy
          ? `DRAWING ${nextPageRangeLabel.toUpperCase()}…`
          : editBusy
            ? 'EDITING SPREAD…'
            : isCapped
              ? `BATTLE CAP · ${formatWait(quota.battle.retryAfterSec)}`
              : formatBadge === '2v2'
                ? '2v2 TAG-TEAM BATTLE!'
                : formatBadge === '2v1'
                  ? '2v1 HANDICAP BATTLE!'
                  : formatBadge === '1v2'
                    ? '1v2 HANDICAP BATTLE!'
                    : 'BATTLE!';
    const ctaSub = busy
      ? 'Analyzing Haki, Devil Fruits & Canon Feats'
      : panelBusy
        ? (style === 'chapter6' ? 'Drawing 6-Page Chapter (3 Spreads · 4K · 1 Call)' : style === 'manga4k' ? 'Drawing 12-Panel Mini-Chapter (4K)' : style === 'manga' ? 'Drawing 2-Page Manga Spread (2K)' : 'Rendering 2K Battle Spread')
        : nextPageBusy
          ? 'Continuing chapter with locked character designs'
          : editBusy
            ? 'Applying precision Nano Banana 3 edit'
            : isCapped
              ? 'Hourly or daily battle limit reached'
              : (style === 'chapter6' ? 'Generate Clash & 6-Page 4K Chapter (3 Spreads)' : style === 'manga4k' ? 'Generate Clash & 12-Panel 4K Chapter' : style === 'manga' ? 'Generate Clash & Manga Spread' : 'Generate Clash & 2K Spread');

    return e('section', { className: 'opx-gemini-arena gl-arena-minimal', 'aria-label': 'Gemini Live Battle Arena' },
      tagTeam && e('div', { className: 'gl-tagteam-bar', role: 'group', 'aria-label': 'Tag-Team & Handicap Partners' },
        e(PartnerPicker, {
          label: 'Team 1 Partner',
          value: leftPartner,
          selectedChar: leftPartnerChar,
          pool: partnerPool,
          avoidIds: [left, right, rightPartner],
          assignments,
          PortraitComponent,
          disabled: isRunning,
          onChange: setLeftPartner,
          onRoll: () => setLeftPartner(pickDistinctPartner([left, right, leftPartner, rightPartner]))
        }),
        e(PartnerPicker, {
          label: 'Team 2 Partner',
          value: rightPartner,
          selectedChar: rightPartnerChar,
          pool: partnerPool,
          avoidIds: [left, right, leftPartner],
          assignments,
          PortraitComponent,
          disabled: isRunning,
          onChange: setRightPartner,
          onRoll: () => setRightPartner(pickDistinctPartner([left, right, leftPartner, rightPartner]))
        })
      ),
      e('div', { className: 'gl-battle-action-deck' },
        e('button', {
          type: 'button',
          className: 'opx-comm-btn gl-btn-with-icon gl-battle-hero-cta' + (isRunning ? ' is-running' : ''),
          disabled: !enabled || isRunning || left === right || isCapped,
          title: isCapped
            ? `Hourly/daily battle cap reached. Resets in ${formatWait(quota.battle.retryAfterSec)}.`
            : 'Generates detailed realistic battle reasoning and 2K illustrated manga spread together',
          onClick: () => runNarration({ withImage: true })
        },
          e('img', { src: 'assets/ui-icons/crossed-swords.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon gl-battle-cta-icon' }),
          e('span', { className: 'gl-battle-cta-copy' },
            e('strong', { className: 'gl-battle-cta-title' }, ctaMain),
            e('span', { className: 'gl-battle-cta-sub' }, ctaSub)
          )
        ),

        e('div', { className: 'gl-battle-meta-bar' },
          e('div', {
            className: 'gl-battle-meta-summary',
            title: enabled ? `Live narration & spread engine (${status.textModel} · ${status.imageModel})` : 'Server API key not configured'
          },
            e('span', { className: 'gl-live-dot ' + (enabled ? 'is-live' : 'is-off'), 'aria-hidden': true }),
            enabled
              ? e('span', null,
                  `${MODE_SHORT[mode] || 'Canon'} · ${STYLE_SHORT[style] || '2-Page Manga'}`,
                  quota?.battle ? ` · ${quota.battle.hourlyRemaining}/${quota.battle.hourlyLimit} hr` : '',
                  sigOnly ? ' · Significant' : '',
                  isSniperMatch && e('span', { className: 'gl-sniper-tag' }, ' · Sniper Island')
                )
              : e('span', null, 'Arena Offline · Configure server API key')
          ),

          e('div', { className: 'gl-battle-meta-actions' },
            !isRunning && e('button', {
              type: 'button',
              className: 'gl-battle-meta-btn' + (tagTeam ? ' is-open' : ''),
              'aria-pressed': tagTeam,
              title: 'Add optional Tag-Team or 2v1 Handicap partners',
              onClick: toggleTagTeam
            }, tagTeam ? (formatBadge === '1v1' ? 'Partners' : `${formatBadge} ON`) : '2v2 / 2v1'),
            (analysis || panel) && !isRunning && e('button', {
              type: 'button',
              className: 'gl-battle-meta-btn',
              disabled: !enabled || left === right || quota?.panel?.remaining === 0,
              title: quota?.panel?.remaining === 0
                ? `Hourly/daily panel cap reached. Resets in ${formatWait(quota.panel.retryAfterSec)}.`
                : 'Re-roll or illustrate the 2K spread using this battle breakdown',
              onClick: () => runPanel()
            }, panel ? '↻ Re-Illustrate Spread' : 'Illustrate Spread'),
            isRunning && e('button', {
              type: 'button',
              className: 'gl-battle-meta-btn is-danger',
              onClick: cancelAll
            }, 'Cancel'),
            e('button', {
              type: 'button',
              className: 'gl-battle-meta-btn gl-battle-options-toggle' + (optionsOpen ? ' is-open' : ''),
              'aria-expanded': optionsOpen,
              'aria-controls': 'gl-battle-options-drawer',
              onClick: () => setOptionsOpen(v => !v)
            }, optionsOpen ? '⚙ Options ▴' : '⚙ Options ▾')
          )
        ),

        optionsOpen && e('div', {
          id: 'gl-battle-options-drawer',
          className: 'gl-battle-options-drawer',
          role: 'region',
          'aria-label': 'Battle options'
        },
          e('div', { className: 'gl-battle-staging', role: 'group', 'aria-label': 'Battle rules and art style' },
            e('select', {
              'aria-label': 'Battle ruleset mode',
              value: mode,
              disabled: isRunning,
              onChange: ev => setMode(ev.target.value)
            }, MODES.map(([k, lbl]) => e('option', { key: k, value: k }, lbl))),
            e('select', {
              'aria-label': 'Battle panel art style',
              value: style,
              disabled: isRunning,
              onChange: ev => setStyle(ev.target.value)
            },
              e('option', { value: 'manga' }, 'Art: 2-Page Manga Spread (2K · 6–8 Panels)'),
              e('option', { value: 'manga4k' }, 'Art: Full Mini-Chapter Spread (4K · 12 Panels)'),
              e('option', { value: 'chapter6' }, 'Art: Full 6-Page Chapter (3 Spreads · 4K · 1 Call)'),
              e('option', { value: 'color' }, 'Art: Anime Color Spread (2K)'),
              e('option', { value: 'poster' }, 'Art: Epic Clash Illustration (2K)')
            )
          ),

          e('div', { className: 'gl-battle-drawer-actions' },
            onToggleSigOnly && e('button', {
              type: 'button',
              className: 'gl-drawer-chip' + (sigOnly ? ' is-active' : ''),
              'aria-pressed': sigOnly,
              disabled: isRunning,
              title: 'Restrict fighter search & randomize to named speaking anime characters',
              onClick: onToggleSigOnly
            }, sigOnly ? '✓ Significant Only' : 'Significant Only'),
            e('button', {
              type: 'button',
              className: 'gl-drawer-chip',
              disabled: !enabled || isRunning || left === right || isCapped,
              title: 'Generate detailed written breakdown only (no image)',
              onClick: () => runNarration({ withImage: false })
            }, 'Text Only'),
            global.GrandLineUI?.CopyLinkButton && e(global.GrandLineUI.CopyLinkButton, {
              hashPath: `battle?a=${left}&b=${right}`,
              label: 'Share Matchup',
              ariaLabel: `Copy shareable link for ${leftChar?.name || 'Fighter 1'} vs ${rightChar?.name || 'Fighter 2'}`
            })
          ),

          enabled && quota && e('div', { className: 'gl-quota-bar', role: 'status', 'aria-live': 'polite' },
            e('span', { className: 'gl-quota-pill' + (quota.battle?.remaining === 0 ? ' is-capped' : '') },
              e('img', { src: 'assets/ui-icons/crossed-swords.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 14, height: 14 } }),
              e('span', null, quota.battle?.remaining === 0
                ? `Battles capped · ${formatWait(quota.battle.retryAfterSec)}`
                : `Battles: ${quota.battle.hourlyRemaining}/${quota.battle.hourlyLimit} hr · ${quota.battle.dailyRemaining}/${quota.battle.dailyLimit} day`)
            ),
            e('span', { className: 'gl-quota-pill' + (quota.panel?.remaining === 0 ? ' is-capped' : '') },
              e('img', { src: 'assets/ui-icons/wanted-scroll.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 14, height: 14 } }),
              e('span', null, quota.panel?.remaining === 0
                ? `Panels capped · ${formatWait(quota.panel.retryAfterSec)}`
                : `Panels: ${quota.panel.hourlyRemaining}/${quota.panel.hourlyLimit} hr · ${quota.panel.dailyRemaining}/${quota.panel.dailyLimit} day`)
            )
          ),

          e('p', { className: 'gl-battle-rules-note' },
            'Spoiler-safe through Egghead Ep. 1138 (Ch. 1104) · Healthy starts · Oda-crafted One Piece setting.'
          )
        )
      ),

      isRunning && e('div', { className: 'gl-battle-steps', role: 'status', 'aria-live': 'polite' },
        e('div', { className: 'gl-battle-step ' + (busy ? 'is-active' : 'is-done') },
          e('span', { className: 'gl-battle-step-badge', 'aria-hidden': true }, busy ? '1' : '✓'),
          e('span', null, busy ? 'Weighing Haki, Devil Fruits & Canon Feats…' : 'Clash Verdict & Breakdown Ready')
        ),
        (runWithImage || panelBusy) && e('div', { className: 'gl-battle-step ' + (panelBusy ? 'is-active' : 'is-waiting') },
          e('span', { className: 'gl-battle-step-badge', 'aria-hidden': true }, '2'),
          e('span', null, style === 'manga4k' ? 'Inking 12-Panel Mini-Chapter (4K)…' : style === 'manga' ? 'Inking 2-Page Manga Spread (2K)…' : 'Illustrating 2K Battle Spread…')
        )
      ),

      error && e('div', { className: 'opx-error', role: 'alert' }, error),

      analysis && e('div', { className: 'opx-gemini-result', role: 'status', 'aria-live': 'polite' },
        e('div', { className: 'gl-battle-verdict-row' },
          e('strong', { className: 'gl-battle-verdict-winner' },
            analysis.verdict === 'uncertain'
              ? 'Too uncertain to call'
              : analysis.verdict === 'draw'
                ? 'Deadlock / Draw'
                : `${analysis.verdict === 'left' ? leftTeamLabel : rightTeamLabel} favored`
          ),
          e('span', { className: 'opx-pill', style: { background: '#1f3c40', textTransform: 'uppercase' } }, `${analysis.confidence} confidence`),
          analysis.modeLabel && e('span', { className: 'opx-pill', style: { background: '#6e2121' } }, analysis.modeLabel)
        ),
        e('div', { className: 'opx-gemini-headline' }, analysis.headline),

        panelFigureNode,
        !panelFigureNode && panelBusy && e('div', { className: 'gl-panel-shimmer', role: 'status', 'aria-live': 'polite' },
          e('div', { className: 'gl-panel-shimmer-inner' },
            e('span', { className: 'gl-panel-shimmer-dot', 'aria-hidden': true }),
            e('strong', null, style === 'manga' ? 'Inking 2-Page Manga Spread (2K)…' : 'Illustrating 2K Battle Spread…'),
            e('small', null, 'Read the verdict & breakdown below while Oda-style art finishes rendering')
          )
        ),
        panelError && e('div', { className: 'opx-error', role: 'alert' }, panelError),

        e('p', { style: { margin: '0 0 12px' } }, analysis.summary),

        e('details', { open: true },
          e('summary', { style: { cursor: 'pointer', fontWeight: 700 } }, 'Tactical Breakdown & Caveats'),
          (analysis.reasoning || []).map((r, i) => e('p', { key: 'r' + i, style: { margin: '6px 0' } }, '• ' + r)),
          (analysis.uncertainty || []).map((u, i) => e('p', { key: 'u' + i, style: { margin: '6px 0', color: '#6b4c1e' } }, '⚠ ' + u))
        ),

        onRandomize && e('div', { className: 'gl-battle-post-actions' },
          e('button', {
            type: 'button',
            className: 'gl-drawer-chip',
            disabled: isRunning,
            onClick: () => {
              onRandomize();
              try { global.scrollTo({ top: 0, behavior: 'smooth' }); } catch {}
            }
          }, '🎲 Roll Next Matchup')
        )
      ),

      !analysis && panelError && e('div', { className: 'opx-error', role: 'alert' }, panelError),
      !analysis && panelFigureNode,

      /* ---------- Compact 2-Tab Bottom Shelf: Matchup Ideas | Hall of Clashes ---------- */
      e('section', { className: 'gl-battle-shelf', 'aria-label': 'Matchup ideas and battle archive' },
        e('div', { className: 'gl-battle-shelf-bar' },
          e('div', { className: 'gl-battle-shelf-tabs', role: 'tablist', 'aria-label': 'Battle discovery tabs' },
            e('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': shelfTab === 'ideas',
              className: 'gl-shelf-tab' + (shelfTab === 'ideas' ? ' is-active' : ''),
              onClick: () => setShelfTab('ideas')
            }, 'Matchup Ideas'),
            e('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': shelfTab === 'hall',
              className: 'gl-shelf-tab' + (shelfTab === 'hall' ? ' is-active' : ''),
              onClick: () => setShelfTab('hall')
            }, `Hall of Clashes (${archive.length})`)
          ),
          shelfTab === 'ideas'
            ? (smartSuggestions.length > 0 && e('button', {
                type: 'button',
                className: 'gl-shelf-utility',
                disabled: isRunning,
                onClick: () => setSuggestSeed(s => s + 1)
              }, '↻ Shuffle'))
            : e('button', {
                type: 'button',
                className: 'gl-shelf-utility',
                disabled: archiveLoading,
                onClick: fetchArchive
              }, archiveLoading ? 'Refreshing…' : '↻ Refresh')
        ),

        shelfTab === 'ideas' && e('div', { className: 'gl-battle-shelf-panel', role: 'tabpanel' },
          smartSuggestions.length > 0 && e('div', { className: 'gl-smart-suggest-grid' },
            smartSuggestions.map(s => {
              const lc = charactersById[s.left];
              const rc = charactersById[s.right];
              const active = (left === s.left && right === s.right) || (left === s.right && right === s.left);
              return e('button', {
                key: s.key,
                type: 'button',
                className: 'gl-smart-card' + (active ? ' is-active' : ''),
                disabled: isRunning,
                onClick: () => selectAndScrollTop(s.left, s.right)
              },
                e('div', { className: 'gl-smart-card-top' },
                  e('span', { className: 'gl-smart-tag' }, s.tag),
                  e('span', { className: 'gl-smart-portraits', 'aria-hidden': true },
                    lc && e(PortraitComponent, { char: lc, size: 26, rounded: 3 }),
                    e('span', { className: 'gl-smart-vs' }, 'vs'),
                    rc && e(PortraitComponent, { char: rc, size: 26, rounded: 3 })
                  )
                ),
                e('strong', null, s.label),
                e('small', null, s.reason)
              );
            })
          ),

          onSelectMatchup && e('div', { className: 'gl-battle-presets', role: 'group', 'aria-label': 'Iconic matchup presets' },
            e('span', { className: 'gl-battle-presets-label' }, 'Iconic Clashes:'),
            ICONIC_MATCHUPS.filter(m => charactersById[m.left] && charactersById[m.right]).map(m => e('button', {
              key: `${m.left}-${m.right}`,
              type: 'button',
              className: 'gl-preset-chip' + ((left === m.left && right === m.right) ? ' is-active' : ''),
              disabled: isRunning,
              onClick: () => selectAndScrollTop(m.left, m.right)
            }, m.label))
          )
        ),

        shelfTab === 'hall' && (() => {
          const q = hallSearch.trim().toLowerCase();
          let list = q
            ? archive.filter(b => `${b.leftName || ''} ${b.leftPartnerName || ''} ${b.rightName || ''} ${b.rightPartnerName || ''} ${b.headline || ''} ${b.summary || ''}`.toLowerCase().includes(q))
            : [...archive];
          if (hallSort === 'cheered') {
            list.sort((a, b) => (Number(b.cheers) || 0) - (Number(a.cheers) || 0));
          }
          const visibleList = q ? list : list.slice(0, hallVisibleCount);
          const remainingCount = Math.max(0, list.length - visibleList.length);
          return e('div', { className: 'gl-battle-shelf-panel gl-hall-of-clashes', role: 'tabpanel' },
            archive.length > 0 && e('div', { className: 'gl-hall-controls' },
              e('div', { className: 'gl-hall-search-wrap' },
                e('input', {
                  type: 'search',
                  className: 'gl-hall-search-input',
                  'aria-label': 'Filter Hall of Clashes by fighter or headline',
                  placeholder: 'Filter clashes by fighter or headline…',
                  value: hallSearch,
                  onChange: ev => setHallSearch(ev.target.value)
                }),
                hallSearch && e('button', {
                  type: 'button',
                  className: 'gl-hall-search-clear',
                  'aria-label': 'Clear archive search',
                  onClick: () => setHallSearch('')
                }, '×')
              ),
              e('div', { className: 'gl-hall-sort-tabs', role: 'group', 'aria-label': 'Sort Hall of Clashes' },
                [['newest', 'Newest'], ['cheered', 'Most Cheered']].map(([k, lbl]) => e('button', {
                  key: k,
                  type: 'button',
                  className: 'gl-hall-sort-btn' + (hallSort === k ? ' is-active' : ''),
                  'aria-pressed': hallSort === k,
                  onClick: () => setHallSort(k)
                }, lbl))
              )
            ),
            archive.length === 0
              ? e('p', { className: 'gl-hall-empty' }, 'No clashes archived yet. Every Gemini battle generated on this server is automatically recorded here for your crew to replay and cheer!')
              : list.length === 0
                ? e('p', { className: 'gl-hall-empty' }, `No archived clashes match "${hallSearch.trim()}".`)
                : e(React.Fragment, null,
                    e('div', { className: 'gl-hall-grid' },
                      visibleList.map(b => {
                      const lc = charactersById[b.leftId];
                      const rc = charactersById[b.rightId];
                      const lpc = Number.isInteger(b.leftPartnerId) ? charactersById[b.leftPartnerId] : null;
                      const rpc = Number.isInteger(b.rightPartnerId) ? charactersById[b.rightPartnerId] : null;
                      const leftTitle = b.leftPartnerName ? `${b.leftName} & ${b.leftPartnerName}` : b.leftName;
                      const rightTitle = b.rightPartnerName ? `${b.rightName} & ${b.rightPartnerName}` : b.rightName;
                      const isExpanded = expandedBattleId === b.id;
                      const pageIdx = Math.min(Math.max(0, (b.pages?.length || 1) - 1), hallPageById[b.id] || 0);
                      const activePageObj = b.pages?.[pageIdx] || null;
                      const imgSrc = activePageObj?.url || b.panelUrl || b.panelDataUrl || null;
                      const winnerText = b.verdict === 'left'
                        ? `${leftTitle} favored`
                        : b.verdict === 'right'
                          ? `${rightTitle} favored`
                          : b.verdict === 'draw' ? 'Draw' : 'Uncertain';
                      return e('article', { key: b.id, className: 'gl-hall-card' },
                        e('div', { className: 'gl-hall-card-top' },
                          PortraitComponent && lc && e(PortraitComponent, { char: lc, size: 38, rounded: 4 }),
                          PortraitComponent && lpc && e(PortraitComponent, { char: lpc, size: 30, rounded: 4 }),
                          e('span', { className: 'gl-hall-vs' }, 'VS'),
                          PortraitComponent && rc && e(PortraitComponent, { char: rc, size: 38, rounded: 4 }),
                          PortraitComponent && rpc && e(PortraitComponent, { char: rpc, size: 30, rounded: 4 }),
                          e('div', { style: { flex: 1, minWidth: 0 } },
                            e('strong', { style: { display: 'block', fontSize: 15.5, lineHeight: 1.15 } }, `${leftTitle} vs. ${rightTitle}`),
                            e('small', { style: { opacity: 0.78, fontSize: 11.5 } },
                              `${winnerText} · ${MODE_LABEL[b.mode] || b.mode}${b.pageCount > 1 ? ` · ${b.pageCount} spreads` : ''}`
                            )
                          )
                        ),
                        e('div', { className: 'gl-hall-headline' }, b.headline),
                        b.pageCount > 1 && e('div', { className: 'gl-hall-pager' },
                          b.pages.map((pg, idx) => e('button', {
                            key: idx,
                            type: 'button',
                            className: 'gl-hall-page-dot' + (idx === pageIdx ? ' is-active' : ''),
                            onClick: () => setHallPageById(prev => ({ ...prev, [b.id]: idx }))
                          }, `P${idx * 2 + 1}–${idx * 2 + 2}`))
                        ),
                        imgSrc && e('img', {
                          src: imgSrc,
                          loading: 'lazy',
                          decoding: 'async',
                          className: 'gl-hall-thumb is-expandable',
                          alt: `${leftTitle} vs ${rightTitle} battle panel`,
                          onClick: () => {
                            const hallPages = Array.isArray(b.pages) && b.pages.length
                              ? b.pages.map((pg, i) => ({
                                  src: pg.url || b.panelUrl || b.panelDataUrl,
                                  pageRange: `Pages ${i * 2 + 1}–${i * 2 + 2}`
                                })).filter(x => x.src)
                              : [{ src: imgSrc, pageRange: 'Pages 1–2' }];
                            setLightboxState({
                              pages: hallPages,
                              initialSpreadIdx: pageIdx,
                              initialHalfIdx: 0,
                              initialSinglePage: Boolean(global.window && global.window.innerWidth <= 780),
                              isManga: !['color', 'poster'].includes(b.panelStyle),
                              title: `${leftTitle} vs ${rightTitle}`,
                              downloadPrefix: `one-piece-battle-${b.leftId}-vs-${b.rightId}`
                            });
                          }
                        }),
                        isExpanded && e('div', { className: 'gl-hall-details' },
                          e('p', { style: { margin: '6px 0' } }, b.summary)
                        ),
                        e('div', { className: 'gl-hall-foot' },
                          e('button', {
                            type: 'button',
                            className: 'gl-hall-action',
                            onClick: () => setExpandedBattleId(isExpanded ? null : b.id)
                          }, isExpanded ? 'Hide' : 'Read'),
                          onSelectMatchup && e('button', {
                            type: 'button',
                            className: 'gl-hall-action',
                            onClick: () => selectAndScrollTop(b.leftId, b.rightId)
                          }, 'Rematch'),
                          b.panelInteractionId && enabled && e('button', {
                            type: 'button',
                            className: 'gl-hall-action',
                            disabled: hallEditId === b.id || quota?.panel?.remaining === 0,
                            title: 'Colorize this archived spread in-place with Nano Banana 3',
                            onClick: () => runHallColorize(b)
                          }, hallEditId === b.id ? 'Coloring…' : '🎨 Colorize'),
                          imgSrc && e('button', {
                            type: 'button',
                            className: 'gl-hall-action',
                            disabled: cardExportId === b.id,
                            title: 'Download shareable Battle Card PNG',
                            onClick: async () => {
                              setCardExportId(b.id);
                              try {
                                await exportBattleCardPng({
                                  leftName: leftTitle,
                                  rightName: rightTitle,
                                  verdictText: winnerText,
                                  confidence: b.confidence,
                                  modeLabel: MODE_LABEL[b.mode] || b.mode,
                                  headline: b.headline,
                                  summary: b.summary,
                                  panelDataUrl: imgSrc,
                                  fileSlug: `${b.leftId}-vs-${b.rightId}`
                                });
                              } finally { setCardExportId(null); }
                            }
                          }, cardExportId === b.id ? 'Card…' : 'Card PNG'),
                          e('button', {
                            type: 'button',
                            className: 'gl-hall-cheer gl-btn-with-icon' + (cheeredIds.has(b.id) ? ' is-cheered' : ''),
                            onClick: () => handleCheer(b.id)
                          },
                            e('img', { src: 'assets/ui-icons/hot-flame.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 15, height: 15 } }),
                            e('span', null, String(b.cheers || 0))
                          )
                        )
                      );
                    })
                  ),
                  remainingCount > 0 && e('div', { style: { display: 'flex', justifyContent: 'center', gap: 10, marginTop: 14, flexWrap: 'wrap' } },
                    e('button', {
                      type: 'button',
                      className: 'gl-drawer-chip',
                      onClick: () => setHallVisibleCount(c => c + 24)
                    }, `Show More (${Math.min(24, remainingCount)} of ${remainingCount} remaining)`),
                    e('button', {
                      type: 'button',
                      className: 'gl-drawer-chip',
                      onClick: () => setHallVisibleCount(list.length)
                    }, `Show All (${list.length})`)
                  )
                )
          );
        })()
      ),

      lightboxState && e(MangaReaderLightbox, {
        ...lightboxState,
        onClose: () => setLightboxState(null)
      })
    );
  }

  function rollMatchup({ pool, left, right, side = 'both', timerRef, onRollState, onCommit }) {
    if (!Array.isArray(pool) || pool.length < 2) return;
    if (timerRef?.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    const pickDistinct = avoid => {
      const f = pool.filter(c => !avoid.has(c.id));
      const src = f.length ? f : pool;
      return src[Math.floor(Math.random() * src.length)].id;
    };
    const finalLeft = side === 'right' ? left : pickDistinct(new Set(side === 'left' ? [left, right] : [left]));
    const finalRight = side === 'left' ? right : pickDistinct(new Set(side === 'right' ? [left, right] : [finalLeft, right]));
    const reduced = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { onCommit(finalLeft, finalRight, true); return; }
    onRollState?.(side);
    let step = 0;
    const tick = () => {
      step += 1;
      if (step >= 4) {
        if (timerRef) timerRef.current = null;
        onCommit(finalLeft, finalRight, true);
        return;
      }
      const a = side === 'right' ? left : pool[Math.floor(Math.random() * pool.length)].id;
      const b = side === 'left' ? right : pickDistinct(new Set([a]));
      onCommit(a, b, false);
      if (timerRef) timerRef.current = setTimeout(tick, 75);
    };
    tick();
  }

  global.GeminiBattle = Object.freeze({ Panel: GeminiBattlePanel, MODES, buildSmartBattleSuggestions, exportBattleCardPng, rollMatchup });
})(typeof window !== 'undefined' ? window : globalThis);
