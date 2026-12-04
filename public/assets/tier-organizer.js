/* Rapid Within-Tier Ordering Tools:
   1. Auto-Seed Order Presets (Crew Consensus, Major First, Favorites, Chronological)
   2. Quick Order Tier Studio (exact rank # jump, Top/Bottom, multi-select batch move, search)
   3. 3-Bucket High / Mid / Low Triage with keyboard hotkeys (1/2/3/Z) & recursive Top Band re-split
   4. 4-Card Quartet & Top-10/Top-20 Spotlight Elo Duel Panel
   5. Opt-in Judge Quick-Place Anchor Bar (non-blocking S/A mid-anchor placement)
   100% compatible with op-tier-v5 tierOrders (arrays of character IDs). */
(function (global) {
  'use strict';

  const QUICK_PLACE_KEY = 'op-judge-quick-place-v1';
  const UNIFIED_DUEL_KEY = 'op-duel-unified-v1';
  const STANDARD_TIERS = ['S', 'A', 'B', 'C', 'D', 'F'];

  function readQuickPlacePref() {
    try { return global.localStorage?.getItem(QUICK_PLACE_KEY) === '1'; } catch { return false; }
  }
  function writeQuickPlacePref(enabled) {
    try { global.localStorage?.setItem(QUICK_PLACE_KEY, enabled ? '1' : '0'); } catch {}
  }

  // Pure helper: compute seeded order for a list of character IDs within a single tier
  function computeSeedOrder(tierIds, mode, ctx = {}) {
    const ids = Array.isArray(tierIds) ? [...tierIds] : [];
    if (ids.length <= 1) return ids;
    const {
      charactersById = {},
      favorites = new Set(),
      iconicWeight = () => 0,
      communityScores = {},
      dbIndex = global.CharacterDBIndex
    } = ctx;

    const indexMap = new Map(ids.map((id, i) => [id, i]));

    if (mode === 'reverse') {
      return ids.reverse();
    }
    if (mode === 'favorites') {
      return ids.sort((a, b) => {
        const fa = favorites && typeof favorites.has === 'function' ? (favorites.has(a) ? 1 : 0) : 0;
        const fb = favorites && typeof favorites.has === 'function' ? (favorites.has(b) ? 1 : 0) : 0;
        if (fa !== fb) return fb - fa;
        return indexMap.get(a) - indexMap.get(b);
      });
    }
    if (mode === 'iconic') {
      return ids.sort((a, b) => {
        const ca = charactersById[a];
        const cb = charactersById[b];
        const wa = ca ? iconicWeight(ca) : -999;
        const wb = cb ? iconicWeight(cb) : -999;
        if (wa !== wb) return wb - wa;
        return a - b;
      });
    }
    if (mode === 'chrono') {
      return ids.sort((a, b) => {
        const ca = charactersById[a] || { id: a };
        const cb = charactersById[b] || { id: b };
        if (dbIndex && typeof dbIndex.compareChrono === 'function') {
          return dbIndex.compareChrono(ca, cb);
        }
        return a - b;
      });
    }
    if (mode === 'consensus') {
      return ids.sort((a, b) => {
        const sa = communityScores[a] ?? communityScores[String(a)] ?? -1;
        const sb = communityScores[b] ?? communityScores[String(b)] ?? -1;
        if (sa !== sb) return sb - sa;
        const ca = charactersById[a];
        const cb = charactersById[b];
        const wa = ca ? iconicWeight(ca) : -999;
        const wb = cb ? iconicWeight(cb) : -999;
        if (wa !== wb) return wb - wa;
        return indexMap.get(a) - indexMap.get(b);
      });
    }
    return ids;
  }

  // Pure helper: jump a character to exact 1-based rank position inside list
  function moveIdToPosition(ids, id, targetPos1Based) {
    const list = ids.filter(x => x !== id);
    const idx = Math.max(0, Math.min(list.length, Math.floor(targetPos1Based) - 1));
    list.splice(idx, 0, id);
    return list;
  }

  // Pure helper: batch move selected IDs to top or bottom while preserving their relative order
  function batchMoveIds(ids, selectedSet, destination) {
    const picked = ids.filter(id => selectedSet.has(id));
    const rest = ids.filter(id => !selectedSet.has(id));
    if (destination === 'top') return [...picked, ...rest];
    if (destination === 'bottom') return [...rest, ...picked];
    return [...ids];
  }

  // Pure helper: combine 3-bucket triage piles into a single ordered tier array
  function combineTriageBuckets(high, mid, low, remaining = []) {
    return [...high, ...mid, ...remaining, ...low];
  }

  // Pure helper: update Elo ratings across all 6 pairwise outcomes of a 4-card ranking [1st, 2nd, 3rd, 4th]
  function applyQuartetRound(ratingsMap, rankedIds, kFactor = 20) {
    const next = { ...ratingsMap };
    const ids = Array.isArray(rankedIds) ? rankedIds : [];
    for (const id of ids) {
      if (typeof next[id] !== 'number') next[id] = 1500;
    }
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const w = ids[i];
        const l = ids[j];
        const rw = next[w];
        const rl = next[l];
        const expectedW = 1 / (1 + Math.pow(10, (rl - rw) / 400));
        const delta = kFactor * (1 - expectedW);
        next[w] = rw + delta;
        next[l] = rl - delta;
      }
    }
    return next;
  }

  // Pure helper: pick the next 4-card quartet with Swiss-style pairing (or Top-N Spotlight focus)
  function pickNextQuartet(memberIds, ratingsMap, appearanceCounts, spotlightN = 0, lastQuartet = []) {
    const members = [...memberIds];
    if (members.length < 4) return null;
    const sorted = [...members].sort((a, b) => (ratingsMap[b] || 1500) - (ratingsMap[a] || 1500) || a - b);
    const lastSet = new Set(lastQuartet || []);

    // In Spotlight mode, once everyone has been seen at least once, focus heavily on the top (spotlightN * 2) pool
    const unseen = members.filter(id => (appearanceCounts[id] || 0) === 0);
    let pool = sorted;
    if (spotlightN > 0 && unseen.length === 0 && sorted.length > spotlightN * 2) {
      const focusSize = Math.min(sorted.length, Math.max(spotlightN + 6, Math.round(spotlightN * 1.8)));
      pool = sorted.slice(0, focusSize);
    }

    // Prefer least-seen characters first, then pair near-rating neighbors for informative matches
    if (unseen.length >= 4) {
      const picked = unseen.slice(0, 4);
      return picked;
    }

    // Pick anchor = lowest appearance count in pool (avoiding immediate repeat when possible)
    const poolByNeed = [...pool].sort((a, b) => {
      const ca = appearanceCounts[a] || 0;
      const cb = appearanceCounts[b] || 0;
      if (ca !== cb) return ca - cb;
      const la = lastSet.has(a) ? 1 : 0;
      const lb = lastSet.has(b) ? 1 : 0;
      if (la !== lb) return la - lb;
      return (ratingsMap[b] || 1500) - (ratingsMap[a] || 1500);
    });

    const anchor = poolByNeed[0];
    const anchorRating = ratingsMap[anchor] || 1500;
    const candidates = pool
      .filter(id => id !== anchor)
      .sort((a, b) => {
        const da = Math.abs((ratingsMap[a] || 1500) - anchorRating) + (appearanceCounts[a] || 0) * 35 + (lastSet.has(a) ? 90 : 0);
        const db = Math.abs((ratingsMap[b] || 1500) - anchorRating) + (appearanceCounts[b] || 0) * 35 + (lastSet.has(b) ? 90 : 0);
        return da - db;
      });

    const group = [anchor, ...candidates.slice(0, 3)];
    // Light deterministic display shuffle so highest-rated isn't always slot #1
    const rot = (appearanceCounts[anchor] || 0) % 4;
    return [...group.slice(rot), ...group.slice(0, rot)];
  }

  // ==================== UNIFIED WITHIN-TIER FINE-TUNING ENGINE ====================
  // All ranking methods (4-Card Quartet, 1v1 Head-to-Head, 3-Bucket Triage, Quick Order,
  // and Top-N Spotlight focus) read and update the SAME per-tier ratings, counts, and order.

  function readUnifiedDuelStore() {
    try {
      const raw = global.localStorage?.getItem(UNIFIED_DUEL_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeUnifiedDuelStore(store) {
    try {
      global.localStorage?.setItem(UNIFIED_DUEL_KEY, JSON.stringify(store || {}));
    } catch {}
  }

  // Pure helper: sort tierIds descending by shared ratings (stable tie-break by prior order)
  function sortedFromRatings(tierIds, ratingsMap) {
    const idxMap = new Map(tierIds.map((id, i) => [id, i]));
    return [...tierIds].sort((a, b) => {
      const ra = typeof ratingsMap[a] === 'number' ? ratingsMap[a] : 1500;
      const rb = typeof ratingsMap[b] === 'number' ? ratingsMap[b] : 1500;
      if (Math.abs(rb - ra) > 1e-6) return rb - ra;
      return (idxMap.get(a) ?? 0) - (idxMap.get(b) ?? 0);
    });
  }

  // Pure helper: reconcile persisted tier duel state with current tierIds without wiping ratings
  function reconcileUnifiedState(storedTier, tierIds) {
    const ids = Array.isArray(tierIds) ? [...tierIds] : [];
    const ratings = {};
    const counts = {};
    const prevRatings = (storedTier && storedTier.ratings && typeof storedTier.ratings === 'object') ? storedTier.ratings : {};
    const prevCounts = (storedTier && storedTier.counts && typeof storedTier.counts === 'object') ? storedTier.counts : {};
    const comparisons = Math.max(0, Number(storedTier?.comparisons) || 0);

    const existingVals = ids
      .map(id => prevRatings[id] ?? prevRatings[String(id)])
      .filter(v => typeof v === 'number' && Number.isFinite(v));

    const maxR = existingVals.length ? Math.max(...existingVals) : 1540;
    const minR = existingVals.length ? Math.min(...existingVals) : 1460;
    const span = Math.max(24, Math.min(260, maxR - minR));
    const midR = existingVals.length ? (maxR + minR) / 2 : 1500;
    const denom = Math.max(1, ids.length - 1);

    ids.forEach((id, i) => {
      const existingR = prevRatings[id] ?? prevRatings[String(id)];
      if (typeof existingR === 'number' && Number.isFinite(existingR)) {
        ratings[id] = existingR;
      } else {
        // Gentle prior from current Board position so new additions start near where they sit
        const frac = 0.5 - i / denom; // +0.5 at top, -0.5 at bottom
        ratings[id] = midR + frac * Math.min(80, span);
      }
      const existingC = prevCounts[id] ?? prevCounts[String(id)];
      counts[id] = Math.max(0, Number(existingC) || 0);
    });

    return { ratings, counts, comparisons };
  }

  // Pure helper: 1v1 Head-to-Head Elo update (supports winner or equal-preference tie)
  function applyPairwiseMatch(ratingsMap, winnerId, loserId, isTie = false, kFactor = 26) {
    const next = { ...ratingsMap };
    const rw = typeof next[winnerId] === 'number' ? next[winnerId] : 1500;
    const rl = typeof next[loserId] === 'number' ? next[loserId] : 1500;
    const expectedW = 1 / (1 + Math.pow(10, (rl - rw) / 400));
    const scoreW = isTie ? 0.5 : 1;
    const delta = kFactor * (scoreW - expectedW);
    next[winnerId] = rw + delta;
    next[loserId] = rl - delta;
    return next;
  }

  // Pure helper: re-anchor shared ratings monotonically to match a manual/auto-seeded order
  // Keeps meaningful spread so Quartet & 1v1 immediately continue from the new order cleanly.
  function reanchorRatingsToOrder(ratingsMap, newOrder) {
    const ids = Array.isArray(newOrder) ? newOrder : [];
    const next = { ...ratingsMap };
    const n = ids.length;
    if (n === 0) return next;
    if (n === 1) {
      next[ids[0]] = typeof next[ids[0]] === 'number' ? next[ids[0]] : 1500;
      return next;
    }
    // Sort existing rating values descending and reassign along newOrder, guaranteeing strict separation
    const vals = ids.map(id => (typeof next[id] === 'number' && Number.isFinite(next[id]) ? next[id] : 1500));
    const sortedVals = [...vals].sort((a, b) => b - a);
    const minSpan = Math.min(280, Math.max(48, (n - 1) * 6));
    const rawSpan = sortedVals[0] - sortedVals[n - 1];
    const useSynthetic = rawSpan < 16;
    const topVal = useSynthetic ? 1500 + minSpan / 2 : sortedVals[0];
    const step = useSynthetic ? minSpan / Math.max(1, n - 1) : 0;

    for (let i = 0; i < n; i++) {
      let target = useSynthetic ? (topVal - i * step) : sortedVals[i];
      if (i > 0 && target >= next[ids[i - 1]] - 0.5) {
        target = next[ids[i - 1]] - Math.max(0.5, minSpan / (n * 4));
      }
      next[ids[i]] = target;
    }
    return next;
  }

  // Pure helper: integrate a 3-Bucket Triage pass (high / mid / low) into shared Elo ratings
  // Guarantees High > Mid > Low while preserving internal rating order within each band!
  function applyTriagePassToRatings(ratingsMap, orderedIds, highIds, midIds, lowIds) {
    const combined = combineTriageBuckets(
      [...(highIds || [])].sort((a, b) => (ratingsMap[b] ?? 1500) - (ratingsMap[a] ?? 1500)),
      [...(midIds || [])].sort((a, b) => (ratingsMap[b] ?? 1500) - (ratingsMap[a] ?? 1500)),
      [...(lowIds || [])].sort((a, b) => (ratingsMap[b] ?? 1500) - (ratingsMap[a] ?? 1500)),
      (orderedIds || []).filter(id => !(highIds || []).includes(id) && !(midIds || []).includes(id) && !(lowIds || []).includes(id))
    );
    const next = reanchorRatingsToOrder(ratingsMap, combined);
    // Add crisp band separation gaps so Quartet/1v1 focus within-band first
    const highSet = new Set(highIds || []);
    const lowSet = new Set(lowIds || []);
    for (const id of combined) {
      if (highSet.has(id)) next[id] = (next[id] ?? 1500) + 32;
      else if (lowSet.has(id)) next[id] = (next[id] ?? 1500) - 32;
    }
    return { ratings: next, order: sortedFromRatings(combined, next) };
  }

  // Pure helper: pick the next 1v1 Head-to-Head pair sharing ratings, counts, and spotlightN focus
  function pickNextPair(memberIds, ratingsMap, countsMap, spotlightN = 0, lastPair = []) {
    const members = [...memberIds];
    if (members.length < 2) return null;
    const sorted = sortedFromRatings(members, ratingsMap);
    const lastSet = new Set(lastPair || []);
    const unseen = members.filter(id => (countsMap[id] || 0) === 0);

    let pool = sorted;
    if (spotlightN > 0 && unseen.length === 0 && sorted.length > spotlightN * 2) {
      const focusSize = Math.min(sorted.length, Math.max(spotlightN + 4, Math.round(spotlightN * 1.7)));
      pool = sorted.slice(0, focusSize);
    }

    if (unseen.length >= 2) {
      return [unseen[0], unseen[1]];
    }

    const poolByNeed = [...pool].sort((a, b) => {
      const ca = countsMap[a] || 0;
      const cb = countsMap[b] || 0;
      if (ca !== cb) return ca - cb;
      const la = lastSet.has(a) ? 1 : 0;
      const lb = lastSet.has(b) ? 1 : 0;
      if (la !== lb) return la - lb;
      return (ratingsMap[b] || 1500) - (ratingsMap[a] || 1500);
    });

    const anchor = poolByNeed[0];
    const anchorR = ratingsMap[anchor] || 1500;
    const opponent = pool
      .filter(id => id !== anchor)
      .sort((a, b) => {
        const samePairA = lastSet.has(anchor) && lastSet.has(a) ? 260 : 0;
        const samePairB = lastSet.has(anchor) && lastSet.has(b) ? 260 : 0;
        const da = Math.abs((ratingsMap[a] || 1500) - anchorR) + (countsMap[a] || 0) * 18 + samePairA;
        const db = Math.abs((ratingsMap[b] || 1500) - anchorR) + (countsMap[b] || 0) * 18 + samePairB;
        return da - db;
      })[0];

    if (opponent === undefined) return null;
    return ((countsMap[anchor] || 0) % 2 === 1) ? [opponent, anchor] : [anchor, opponent];
  }

  // Sync a manual order change (e.g. from Board Quick Order / Triage / Quick-Place) into shared Duel state
  function syncOrderIntoUnifiedState(tier, orderedIds) {
    if (!tier || !Array.isArray(orderedIds) || orderedIds.length < 2) return;
    const store = readUnifiedDuelStore();
    const rec = reconcileUnifiedState(store[tier], orderedIds);
    const nextRatings = reanchorRatingsToOrder(rec.ratings, orderedIds);
    store[tier] = {
      ratings: nextRatings,
      counts: rec.counts,
      comparisons: rec.comparisons,
      updatedAt: Date.now()
    };
    writeUnifiedDuelStore(store);
  }

  function getTierUnifiedStats(tier, tierIds) {
    const ids = Array.isArray(tierIds) ? tierIds : [];
    const store = readUnifiedDuelStore();
    const entry = store[tier];
    if (!entry) return { comparisons: 0, seen: 0, total: ids.length };
    const counts = entry.counts || {};
    const seen = ids.filter(id => (counts[id] || counts[String(id)] || 0) > 0).length;
    return {
      comparisons: Math.max(0, Number(entry.comparisons) || 0),
      seen,
      total: ids.length
    };
  }

  // Cached community scores for Auto-Seed -> Crew Consensus
  let cachedCommunityScores = null;
  let communityFetchPromise = null;
  async function loadCommunityScoreMap() {
    if (cachedCommunityScores) return cachedCommunityScores;
    if (communityFetchPromise) return communityFetchPromise;
    communityFetchPromise = fetch('/api/community/summary', { credentials: 'same-origin' })
      .then(r => (r.ok ? r.json() : null))
      .then(body => {
        const map = {};
        if (body && Array.isArray(body.characters)) {
          for (const row of body.characters) {
            map[row.id] = row.bayesianScore ?? row.avgScore ?? 0;
          }
        }
        cachedCommunityScores = map;
        return map;
      })
      .catch(() => ({}))
      .finally(() => { communityFetchPromise = null; });
    return communityFetchPromise;
  }

  // ==================== 3-BUCKET TRIAGE MODAL ====================
  function BucketTriageModal({
    tier,
    tierIds,
    tierInfo,
    charactersById,
    PortraitComponent,
    getAffiliation,
    onApplyOrder,
    onClose
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useCallback, useMemo } = React;

    const [workingIds, setWorkingIds] = useState(() => [...tierIds]);
    const [prefixIds, setPrefixIds] = useState([]);
    const [suffixIds, setSuffixIds] = useState([]);
    const [idx, setIdx] = useState(0);
    const [high, setHigh] = useState([]);
    const [mid, setMid] = useState([]);
    const [low, setLow] = useState([]);
    const [undoStack, setUndoStack] = useState([]);
    const [passNumber, setPassNumber] = useState(1);

    const done = idx >= workingIds.length;
    const currentId = !done ? workingIds[idx] : null;
    const currentChar = currentId != null ? charactersById[currentId] : null;
    const tInfo = tierInfo?.[tier] || { bg: '#b34636', text: '#fff4d9' };

    const choose = useCallback(bucket => {
      if (idx >= workingIds.length) return;
      const cid = workingIds[idx];
      setUndoStack(st => [...st, { bucket, cid, prevIdx: idx }]);
      if (bucket === 'high') setHigh(h => [...h, cid]);
      else if (bucket === 'mid') setMid(m => [...m, cid]);
      else setLow(l => [...l, cid]);
      setIdx(i => i + 1);
      global.GrandLineSFX?.play?.('page-flip');
    }, [idx, workingIds]);

    const undoLast = useCallback(() => {
      setUndoStack(st => {
        if (!st.length) return st;
        const last = st[st.length - 1];
        if (last.bucket === 'high') setHigh(h => h.slice(0, -1));
        else if (last.bucket === 'mid') setMid(m => m.slice(0, -1));
        else setLow(l => l.slice(0, -1));
        setIdx(last.prevIdx);
        return st.slice(0, -1);
      });
    }, []);

    useEffect(() => {
      const onKey = ev => {
        if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
        if (ev.key === 'Escape') { ev.preventDefault(); onClose(); return; }
        if (done) return;
        if (ev.key === '1' || ev.key === 'ArrowUp') { ev.preventDefault(); choose('high'); }
        else if (ev.key === '2' || ev.key === 'ArrowRight') { ev.preventDefault(); choose('mid'); }
        else if (ev.key === '3' || ev.key === 'ArrowDown') { ev.preventDefault(); choose('low'); }
        else if (ev.key === 'z' || ev.key === 'Z' || ev.key === 'Backspace') { ev.preventDefault(); undoLast(); }
      };
      global.addEventListener('keydown', onKey);
      return () => global.removeEventListener('keydown', onKey);
    }, [done, choose, undoLast, onClose]);

    const assembledOrder = useMemo(() => {
      const remaining = workingIds.slice(idx);
      return [...prefixIds, ...combineTriageBuckets(high, mid, low, remaining), ...suffixIds];
    }, [prefixIds, suffixIds, high, mid, low, workingIds, idx]);

    const handleApply = () => {
      onApplyOrder(tier, assembledOrder);
      onClose();
    };

    const handleResplitHigh = () => {
      if (high.length < 4) return;
      const newSuffix = [...mid, ...workingIds.slice(idx), ...low, ...suffixIds];
      setWorkingIds([...high]);
      setSuffixIds(newSuffix);
      setHigh([]);
      setMid([]);
      setLow([]);
      setIdx(0);
      setUndoStack([]);
      setPassNumber(p => p + 1);
    };

    const pct = workingIds.length ? Math.round((idx / workingIds.length) * 100) : 100;

    return e('div', {
      className: 'to-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'to-triage-title',
      onClick: ev => { if (ev.target === ev.currentTarget) onClose(); }
    },
      e('div', { className: 'to-modal to-modal--triage' },
        e('header', { className: 'to-modal-head' },
          e('div', { className: 'to-head-title' },
            e('span', { className: 'to-tier-pill', style: { background: tInfo.bg, color: tInfo.text } }, tier),
            e('div', null,
              e('h3', { id: 'to-triage-title' }, passNumber > 1 ? `3-Bucket Triage · Top Band (Pass ${passNumber})` : `3-Bucket Triage · Tier ${tier}`),
              e('p', null, 'Sort fast into High, Mid, or Low. Keys: 1 = High · 2 = Mid · 3 = Low · Z = Undo')
            )
          ),
          e('button', { type: 'button', className: 'to-close-btn', onClick: onClose, 'aria-label': 'Close triage' }, '✕')
        ),

        e('div', { className: 'to-triage-progress' },
          e('div', { className: 'to-triage-counts' },
            e('span', { className: 'to-pill-high' }, `High: ${high.length}`),
            e('span', { className: 'to-pill-mid' }, `Mid: ${mid.length}`),
            e('span', { className: 'to-pill-low' }, `Low: ${low.length}`),
            e('span', { className: 'to-pill-rem' }, `${idx} / ${workingIds.length} sorted`)
          ),
          e('div', { className: 'to-progress-bar' },
            e('span', { style: { width: `${pct}%` } })
          )
        ),

        !done && currentChar
          ? e('div', { className: 'to-triage-stage' },
              e('div', { className: 'to-triage-card' },
                e('div', { className: 'to-triage-portrait' },
                  e(PortraitComponent, { char: currentChar, size: 170, rounded: 4 })
                ),
                e('h4', null, currentChar.name),
                e('p', { className: 'to-triage-meta' }, [getAffiliation?.(currentChar), currentChar.saga].filter(Boolean).join(' · '))
              ),
              e('div', { className: 'to-bucket-actions' },
                e('button', { type: 'button', className: 'to-bucket-btn is-high', onClick: () => choose('high') },
                  e('kbd', null, '1'),
                  e('strong', null, 'High'),
                  e('span', null, 'Top of Tier ' + tier)
                ),
                e('button', { type: 'button', className: 'to-bucket-btn is-mid', onClick: () => choose('mid') },
                  e('kbd', null, '2'),
                  e('strong', null, 'Mid'),
                  e('span', null, 'Middle of Tier ' + tier)
                ),
                e('button', { type: 'button', className: 'to-bucket-btn is-low', onClick: () => choose('low') },
                  e('kbd', null, '3'),
                  e('strong', null, 'Low'),
                  e('span', null, 'Bottom of Tier ' + tier)
                )
              ),
              e('div', { className: 'to-triage-foot' },
                e('button', { type: 'button', className: 'to-btn', disabled: undoStack.length === 0, onClick: undoLast }, '↶ Undo (Z)'),
                idx > 0 && e('button', { type: 'button', className: 'to-btn is-primary', onClick: handleApply }, `Apply ${idx} Sorted Now`)
              )
            )
          : e('div', { className: 'to-triage-done' },
              e('h4', null, `Pass ${passNumber} Complete`),
              e('p', null, `High (${high.length}) → Mid (${mid.length}) → Low (${low.length}) ready to apply to Tier ${tier}.`),
              high.length > 0 && e('div', { className: 'to-preview-strip' },
                e('span', { className: 'to-preview-label' }, 'New Top of Tier ' + tier),
                e('div', { className: 'to-preview-chips' },
                  high.slice(0, 8).map(id => {
                    const ch = charactersById[id];
                    if (!ch) return null;
                    return e('span', { key: id, className: 'to-preview-chip' },
                      e(PortraitComponent, { char: ch, size: 30, rounded: 3 }),
                      e('span', null, ch.name.split(' / ')[0])
                    );
                  })
                )
              ),
              e('div', { className: 'to-done-actions' },
                high.length >= 6 && e('button', { type: 'button', className: 'to-btn', onClick: handleResplitHigh }, `Refine High Band (${high.length}) Again →`),
                e('button', { type: 'button', className: 'to-btn is-primary', onClick: handleApply }, `Apply Order to Tier ${tier}`)
              )
            )
      )
    );
  }

  // ==================== QUICK ORDER TIER STUDIO MODAL ====================
  function QuickOrderTierModal({
    tier,
    tierIds,
    tierInfo,
    charactersById,
    favorites,
    iconicWeight,
    PortraitComponent,
    getAffiliation,
    onApplyOrder,
    onBatchChangeTier,
    onLaunchTriage,
    onClose
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useMemo } = React;

    const [order, setOrder] = useState(() => [...tierIds]);
    const [undoHistory, setUndoHistory] = useState([]);
    const [selected, setSelected] = useState(() => new Set());
    const [query, setQuery] = useState('');
    const [editingId, setEditingId] = useState(null);
    const [rankDraft, setRankDraft] = useState('');
    const [seedBusy, setSeedBusy] = useState(false);
    const [statusMsg, setStatusMsg] = useState('');
    const [dragId, setDragId] = useState(null);

    // Keep synced if parent changes externally (e.g., returning from Triage)
    useEffect(() => {
      setOrder([...tierIds]);
    }, [tier, tierIds]);

    useEffect(() => {
      const onKey = ev => {
        if (ev.key === 'Escape' && editingId === null) {
          ev.preventDefault();
          onClose();
        }
      };
      global.addEventListener('keydown', onKey);
      return () => global.removeEventListener('keydown', onKey);
    }, [editingId, onClose]);

    const tInfo = tierInfo?.[tier] || { bg: '#b34636', text: '#fff4d9' };
    const tierIdx = STANDARD_TIERS.indexOf(tier);
    const upperTier = tierIdx > 0 ? STANDARD_TIERS[tierIdx - 1] : null;
    const lowerTier = tierIdx >= 0 && tierIdx < STANDARD_TIERS.length - 1 ? STANDARD_TIERS[tierIdx + 1] : null;

    const commitLocalOrder = (nextOrder, note = '') => {
      setUndoHistory(h => [...h.slice(-14), order]);
      setOrder(nextOrder);
      onApplyOrder(tier, nextOrder);
      if (note) setStatusMsg(note);
    };

    const handleUndo = () => {
      if (!undoHistory.length) return;
      const prev = undoHistory[undoHistory.length - 1];
      setUndoHistory(h => h.slice(0, -1));
      setOrder(prev);
      onApplyOrder(tier, prev);
      setStatusMsg('Reverted last ordering step.');
    };

    const handleAutoSeed = async mode => {
      if (!mode) return;
      setSeedBusy(true);
      try {
        let communityScores = {};
        if (mode === 'consensus') {
          communityScores = await loadCommunityScoreMap();
        }
        const seeded = computeSeedOrder(order, mode, {
          charactersById,
          favorites,
          iconicWeight,
          communityScores,
          dbIndex: global.CharacterDBIndex
        });
        const labels = {
          consensus: 'Crew Consensus',
          iconic: 'Major Characters First',
          favorites: 'Favorites First',
          chrono: 'Chronological Debut',
          reverse: 'Reversed'
        };
        commitLocalOrder(seeded, `Auto-seeded Tier ${tier} by ${labels[mode] || mode}.`);
      } finally {
        setSeedBusy(false);
      }
    };

    const toggleSelect = id => {
      setSelected(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    };

    const applyJump = id => {
      const parsed = Number(rankDraft);
      setEditingId(null);
      setRankDraft('');
      if (!Number.isFinite(parsed) || parsed < 1) return;
      const next = moveIdToPosition(order, id, parsed);
      commitLocalOrder(next, `Moved ${charactersById[id]?.name?.split(' / ')[0] || 'character'} to #${Math.min(next.length, Math.max(1, Math.floor(parsed)))}.`);
    };

    const handleBatchTierMove = destTier => {
      if (!destTier || selected.size === 0 || !onBatchChangeTier) return;
      const ids = order.filter(id => selected.has(id));
      onBatchChangeTier(ids, destTier);
      setSelected(new Set());
      setStatusMsg(`Moved ${ids.length} character${ids.length === 1 ? '' : 's'} to Tier ${destTier}.`);
    };

    const visibleItems = useMemo(() => {
      const q = query.trim().toLowerCase();
      return order
        .map((id, idx) => ({ id, rank: idx + 1, char: charactersById[id] }))
        .filter(item => {
          if (!item.char) return false;
          if (!q) return true;
          return `${item.char.name} ${getAffiliation?.(item.char) || ''} ${item.char.saga || ''}`.toLowerCase().includes(q);
        });
    }, [order, query, charactersById, getAffiliation]);

    return e('div', {
      className: 'to-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'to-studio-title',
      onClick: ev => { if (ev.target === ev.currentTarget) onClose(); }
    },
      e('div', { className: 'to-modal to-modal--studio' },
        e('header', { className: 'to-modal-head' },
          e('div', { className: 'to-head-title' },
            e('span', { className: 'to-tier-pill', style: { background: tInfo.bg, color: tInfo.text } }, tier),
            e('div', null,
              e('h3', { id: 'to-studio-title' }, `Quick Order · Tier ${tier} (${order.length})`),
              e('p', null, 'Click any # badge to jump to an exact rank, pin to Top/Bottom, auto-seed, or batch-move.')
            )
          ),
          e('button', { type: 'button', className: 'to-close-btn', onClick: onClose, 'aria-label': 'Close Quick Order studio' }, '✕')
        ),

        e('div', { className: 'to-toolbar' },
          e('input', {
            type: 'search',
            className: 'to-search',
            placeholder: `Find inside Tier ${tier}…`,
            'aria-label': `Search characters in Tier ${tier}`,
            value: query,
            onChange: ev => setQuery(ev.target.value)
          }),
          e('div', { className: 'to-toolbar-group' },
            e('select', {
              className: 'to-seed-select',
              'aria-label': 'Auto-seed starting order',
              disabled: seedBusy,
              value: '',
              onChange: ev => { const v = ev.target.value; ev.target.value = ''; handleAutoSeed(v); }
            },
              e('option', { value: '' }, seedBusy ? 'Seeding…' : '⚡ Auto-Seed Order…'),
              e('option', { value: 'consensus' }, 'Crew Consensus (Avg Score)'),
              e('option', { value: 'iconic' }, 'Major Characters First'),
              e('option', { value: 'favorites' }, 'Starred Favorites First'),
              e('option', { value: 'chrono' }, 'Chronological Debut'),
              e('option', { value: 'reverse' }, 'Reverse Current Order')
            ),
            order.length >= 4 && e('button', {
              type: 'button',
              className: 'to-btn is-accent',
              onClick: () => onLaunchTriage(tier, order)
            }, '3-Bucket Triage'),
            e('button', {
              type: 'button',
              className: 'to-btn',
              disabled: undoHistory.length === 0,
              onClick: handleUndo
            }, `↶ Undo${undoHistory.length ? ` (${undoHistory.length})` : ''}`)
          )
        ),

        selected.size > 0 && e('div', { className: 'to-batch-bar', role: 'region', 'aria-label': 'Batch actions' },
          e('strong', null, `${selected.size} selected`),
          e('div', { className: 'to-batch-actions' },
            e('button', { type: 'button', className: 'to-btn', onClick: () => { commitLocalOrder(batchMoveIds(order, selected, 'top'), `Moved ${selected.size} to top of Tier ${tier}.`); setSelected(new Set()); } }, '↑ Move to Top'),
            e('button', { type: 'button', className: 'to-btn', onClick: () => { commitLocalOrder(batchMoveIds(order, selected, 'bottom'), `Moved ${selected.size} to bottom of Tier ${tier}.`); setSelected(new Set()); } }, '↓ Move to Bottom'),
            upperTier && onBatchChangeTier && e('button', { type: 'button', className: 'to-btn', onClick: () => handleBatchTierMove(upperTier) }, `Promote → ${upperTier}`),
            lowerTier && onBatchChangeTier && e('button', { type: 'button', className: 'to-btn', onClick: () => handleBatchTierMove(lowerTier) }, `Demote → ${lowerTier}`),
            e('button', { type: 'button', className: 'to-btn', onClick: () => setSelected(new Set()) }, 'Clear')
          )
        ),

        statusMsg && e('div', { className: 'to-status-line', role: 'status' }, statusMsg),

        e('div', { className: 'to-studio-list', role: 'list' },
          visibleItems.length === 0
            ? e('div', { className: 'to-empty' }, 'No characters match that search in this tier.')
            : visibleItems.map(({ id, rank, char }) => {
                const isSel = selected.has(id);
                const isEditing = editingId === id;
                return e('div', {
                  key: id,
                  role: 'listitem',
                  draggable: true,
                  className: `to-item${isSel ? ' is-selected' : ''}${dragId === id ? ' is-dragging' : ''}`,
                  onDragStart: ev => { setDragId(id); ev.dataTransfer?.setData('text/plain', String(id)); },
                  onDragOver: ev => ev.preventDefault(),
                  onDrop: ev => {
                    ev.preventDefault();
                    const raw = ev.dataTransfer?.getData('text/plain');
                    const srcId = raw ? Number(raw) : dragId;
                    setDragId(null);
                    if (!Number.isInteger(srcId) || srcId === id) return;
                    const targetRank = order.indexOf(id) + 1;
                    if (targetRank >= 1) commitLocalOrder(moveIdToPosition(order, srcId, targetRank));
                  },
                  onDragEnd: () => setDragId(null)
                },
                  e('input', {
                    type: 'checkbox',
                    className: 'to-check',
                    checked: isSel,
                    'aria-label': `Select ${char.name}`,
                    onChange: () => toggleSelect(id)
                  }),
                  isEditing
                    ? e('input', {
                        type: 'number',
                        className: 'to-rank-input',
                        min: 1,
                        max: order.length,
                        autoFocus: true,
                        value: rankDraft,
                        'aria-label': `Exact rank for ${char.name}`,
                        onChange: ev => setRankDraft(ev.target.value),
                        onBlur: () => applyJump(id),
                        onKeyDown: ev => {
                          if (ev.key === 'Enter') { ev.preventDefault(); applyJump(id); }
                          else if (ev.key === 'Escape') { ev.preventDefault(); setEditingId(null); }
                        }
                      })
                    : e('button', {
                        type: 'button',
                        className: 'to-rank-badge',
                        title: 'Click to type an exact rank #',
                        onClick: () => { setEditingId(id); setRankDraft(String(rank)); }
                      }, `#${rank}`),
                  e('div', { className: 'to-item-portrait' },
                    e(PortraitComponent, { char, size: 42, rounded: 3 })
                  ),
                  e('div', { className: 'to-item-copy' },
                    e('strong', null, char.name),
                    e('span', null, [getAffiliation?.(char), char.saga].filter(Boolean).join(' · '))
                  ),
                  e('div', { className: 'to-item-btns' },
                    e('button', {
                      type: 'button',
                      className: 'to-mini-btn',
                      disabled: rank === 1,
                      title: 'Move to #1 (Top of tier)',
                      'aria-label': `Move ${char.name} to top`,
                      onClick: () => commitLocalOrder(moveIdToPosition(order, id, 1), `Pinned ${char.name.split(' / ')[0]} to #1.`)
                    }, '↑ Top'),
                    e('button', {
                      type: 'button',
                      className: 'to-mini-btn',
                      disabled: rank === order.length,
                      title: 'Move to bottom of tier',
                      'aria-label': `Move ${char.name} to bottom`,
                      onClick: () => commitLocalOrder(moveIdToPosition(order, id, order.length), `Sent ${char.name.split(' / ')[0]} to bottom.`)
                    }, '↓ End')
                  )
                );
              })
        )
      )
    );
  }

  // ==================== 4-CARD QUARTET & TOP-N SPOTLIGHT DUEL PANEL ====================
  function QuartetDuelPanel({
    tier,
    tierIds,
    spotlightN = 0,
    tierInfo,
    charactersById,
    PortraitComponent,
    getAffiliation,
    onApplyOrder,
    onExit
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useCallback, useMemo } = React;

    const initState = useCallback(() => {
      const ratings = {};
      const counts = {};
      // Slight starting prior from existing order so previously sorted favorites start near top
      tierIds.forEach((id, i) => {
        ratings[id] = 1500 + (tierIds.length - i) * 0.4;
        counts[id] = 0;
      });
      const firstQ = pickNextQuartet(tierIds, ratings, counts, spotlightN, []);
      return { ratings, counts, round: 0, quartet: firstQ, picks: [], history: [] };
    }, [tierIds, spotlightN]);

    const [st, setSt] = useState(initState);
    const tInfo = tierInfo?.[tier] || { bg: '#b34636', text: '#fff4d9' };

    const sortedStanding = useMemo(() => {
      return [...tierIds].sort((a, b) => (st.ratings[b] || 1500) - (st.ratings[a] || 1500) || a - b);
    }, [tierIds, st.ratings]);

    const seenCount = useMemo(() => tierIds.filter(id => (st.counts[id] || 0) > 0).length, [tierIds, st.counts]);

    const commitQuartet = useCallback((finalFour, stateNow) => {
      const nextRatings = applyQuartetRound(stateNow.ratings, finalFour, 22);
      const nextCounts = { ...stateNow.counts };
      for (const cid of finalFour) nextCounts[cid] = (nextCounts[cid] || 0) + 1;
      const nextQ = pickNextQuartet(tierIds, nextRatings, nextCounts, spotlightN, finalFour);
      global.GrandLineSFX?.play?.('stamp');
      return {
        ratings: nextRatings,
        counts: nextCounts,
        round: stateNow.round + 1,
        quartet: nextQ,
        picks: [],
        history: [...stateNow.history.slice(-24), { ratings: stateNow.ratings, counts: stateNow.counts, round: stateNow.round, quartet: stateNow.quartet }]
      };
    }, [tierIds, spotlightN]);

    const pickCard = useCallback(cid => {
      setSt(prev => {
        if (!prev.quartet || !prev.quartet.includes(cid)) return prev;
        if (prev.picks.includes(cid)) {
          // Clicking an already-picked card unpicks from that point
          const cut = prev.picks.indexOf(cid);
          return { ...prev, picks: prev.picks.slice(0, cut) };
        }
        const nextPicks = [...prev.picks, cid];
        if (nextPicks.length >= 3) {
          const fourth = prev.quartet.find(id => !nextPicks.includes(id));
          const ordered4 = fourth !== undefined ? [...nextPicks, fourth] : nextPicks;
          return commitQuartet(ordered4, prev);
        }
        global.GrandLineSFX?.play?.('page-flip');
        return { ...prev, picks: nextPicks };
      });
    }, [commitQuartet]);

    const undoRound = useCallback(() => {
      setSt(prev => {
        if (prev.picks.length > 0) {
          return { ...prev, picks: prev.picks.slice(0, -1) };
        }
        if (!prev.history.length) return prev;
        const last = prev.history[prev.history.length - 1];
        return { ...last, picks: [], history: prev.history.slice(0, -1) };
      });
    }, []);

    const skipQuartet = useCallback(() => {
      setSt(prev => {
        const nextQ = pickNextQuartet(tierIds, prev.ratings, prev.counts, spotlightN, prev.quartet);
        return { ...prev, quartet: nextQ, picks: [] };
      });
    }, [tierIds, spotlightN]);

    useEffect(() => {
      const onKey = ev => {
        if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
        if (['1', '2', '3', '4'].includes(ev.key)) {
          const slot = Number(ev.key) - 1;
          if (st.quartet && st.quartet[slot] !== undefined) {
            ev.preventDefault();
            pickCard(st.quartet[slot]);
          }
        } else if (ev.key === 'z' || ev.key === 'Z' || ev.key === 'Backspace') {
          ev.preventDefault();
          undoRound();
        }
      };
      global.addEventListener('keydown', onKey);
      return () => global.removeEventListener('keydown', onKey);
    }, [st.quartet, pickCard, undoRound]);

    const handleApply = () => {
      onApplyOrder(tier, sortedStanding);
      onExit();
    };

    const nextSlotLabel = st.picks.length === 0 ? 'Pick 1st (Best of 4)' : st.picks.length === 1 ? 'Pick 2nd' : 'Pick 3rd (4th auto-fills)';
    const modeTitle = spotlightN > 0 ? `Top-${spotlightN} Spotlight` : '4-Card Quartet';

    return e('div', { className: 'to-quartet-wrap' },
      e('header', { className: 'duel-toolbar' },
        e('div', { className: 'duel-title' },
          e('h2', { id: 'duel-title' }, 'Duel'),
          e('span', { className: 'to-tier-pill', style: { background: tInfo.bg, color: tInfo.text } }, tier),
          e('span', { className: 'duel-kind' }, modeTitle)
        ),
        e('div', { className: 'duel-toolbar-actions' },
          e('button', { type: 'button', className: 'duel-action', disabled: st.picks.length === 0 && st.history.length === 0, onClick: undoRound }, 'Undo'),
          e('button', { type: 'button', className: 'duel-action is-primary', disabled: st.round === 0, onClick: handleApply }, `Apply Order (${st.round * 6} matchups)`),
          e('button', { type: 'button', className: 'duel-action', onClick: onExit }, 'Back')
        )
      ),

      e('div', { className: 'duel-progress' },
        e('span', { role: 'status', 'aria-live': 'polite' },
          `Round ${st.round + 1} · ${seenCount}/${tierIds.length} seen · ${st.round * 6} pairwise Elo updates`
        ),
        e('div', { className: 'duel-progress-track' },
          e('span', { style: { width: `${Math.min(100, (seenCount / Math.max(1, tierIds.length)) * 100)}%` } })
        )
      ),

      e('div', { className: 'to-quartet-prompt' },
        e('strong', null, nextSlotLabel),
        e('span', null, spotlightN > 0
          ? `Focusing heats on locking in your Top ${spotlightN} of Tier ${tier}. Tap cards or press 1–4.`
          : 'Each 4-card heat settles 6 pairwise duels at once. Tap cards in order or press 1–4.')
      ),

      st.quartet && e('div', { className: 'to-quartet-grid' },
        st.quartet.map((cid, slotIdx) => {
          const ch = charactersById[cid];
          if (!ch) return null;
          const pickPos = st.picks.indexOf(cid);
          const estRank = sortedStanding.indexOf(cid) + 1;
          return e('button', {
            key: cid,
            type: 'button',
            className: `to-q-card${pickPos >= 0 ? ' is-picked' : ''}`,
            onClick: () => pickCard(cid)
          },
            e('span', { className: 'to-q-key' }, String(slotIdx + 1)),
            pickPos >= 0 && e('span', { className: 'to-q-order-badge' }, `#${pickPos + 1}`),
            e('div', { className: 'to-q-portrait' },
              e(PortraitComponent, { char: ch, size: 140, rounded: 4 })
            ),
            e('strong', null, ch.name),
            e('span', { className: 'to-q-sub' }, `${getAffiliation?.(ch) || ch.saga} · Est #${estRank}`)
          );
        })
      ),

      e('div', { className: 'to-quartet-subbar' },
        e('button', { type: 'button', className: 'duel-tie', onClick: skipQuartet }, 'Shuffle New 4')
      ),

      e('details', { className: 'duel-standings', open: st.round >= 2 || undefined },
        e('summary', null, spotlightN > 0 ? `Live Top-${spotlightN} Standings` : 'Live Estimated Standings', e('span', null, sortedStanding.length)),
        e('ol', null,
          sortedStanding.slice(0, Math.max(12, spotlightN || 15)).map((id, i) =>
            e('li', { key: id, className: st.quartet?.includes(id) ? 'is-current' : undefined },
              e('span', { className: 'duel-standing-position' }, `#${i + 1}`),
              e('span', null, charactersById[id]?.name),
              e('span', { className: 'duel-rating' }, Math.round(st.ratings[id] || 1500))
            )
          )
        )
      )
    );
  }

  // ==================== UNIFIED WITHIN-TIER FINE-TUNING STUDIO ====================
  // Combines 4-Card Quartet, 1v1 Head-to-Head, 3-Bucket Triage, Quick Order, and
  // Full / Top-10 / Top-20 Spotlight focus onto ONE shared persistent Elo & order model.
  function UnifiedTierDuelPanel({
    tier,
    tierIds,
    tierInfo,
    charactersById,
    favorites,
    iconicWeight,
    PortraitComponent,
    getAffiliation,
    onApplyOrder,
    onOpenDossier,
    onLaunchPrecise,
    onExit
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useCallback, useMemo, useRef } = React;

    const canQuartet = tierIds.length >= 4;
    const canTriage = tierIds.length >= 4;
    const canSpotlight = tierIds.length >= 6;
    const [method, setMethod] = useState(() => (canQuartet ? 'quartet' : 'h2h'));
    const [spotlightN, setSpotlightN] = useState(0);

    // Load & reconcile shared persistent Elo state for this tier
    const [shared, setShared] = useState(() => {
      const store = readUnifiedDuelStore();
      const rec = reconcileUnifiedState(store[tier], tierIds);
      const q = canQuartet ? pickNextQuartet(tierIds, rec.ratings, rec.counts, 0, []) : null;
      const p = tierIds.length >= 2 ? pickNextPair(tierIds, rec.ratings, rec.counts, 0, []) : null;
      return {
        ratings: rec.ratings,
        counts: rec.counts,
        comparisons: rec.comparisons,
        quartet: q,
        picks: [],
        pair: p,
        history: [],
        lastActionNote: ''
      };
    });

    // Inline 3-Bucket Triage working state
    const [triage, setTriage] = useState(null);
    // Inline Quick Order working UI state
    const [qoQuery, setQoQuery] = useState('');
    const [qoEditingId, setQoEditingId] = useState(null);
    const [qoRankDraft, setQoRankDraft] = useState('');
    const [qoDragId, setQoDragId] = useState(null);
    const [qoSeedBusy, setQoSeedBusy] = useState(false);

    const tInfo = tierInfo?.[tier] || { bg: '#b34636', text: '#fff4d9' };
    const tierIdsRef = useRef(tierIds);
    tierIdsRef.current = tierIds;

    const sortedStanding = useMemo(
      () => sortedFromRatings(tierIds, shared.ratings),
      [tierIds, shared.ratings]
    );

    const seenCount = useMemo(
      () => tierIds.filter(id => (shared.counts[id] || 0) > 0).length,
      [tierIds, shared.counts]
    );

    // Persist shared state + live-sync order to Board & Ledger
    const persistAndSync = useCallback((nextRatings, nextCounts, nextComparisons, explicitOrder) => {
      const ids = tierIdsRef.current;
      const nextOrder = explicitOrder || sortedFromRatings(ids, nextRatings);
      const store = readUnifiedDuelStore();
      store[tier] = {
        ratings: nextRatings,
        counts: nextCounts,
        comparisons: nextComparisons,
        updatedAt: Date.now()
      };
      writeUnifiedDuelStore(store);
      onApplyOrder?.(tier, nextOrder);
      return nextOrder;
    }, [tier, onApplyOrder]);

    // When focus scope (Full / Top 10 / Top 20) changes, refresh upcoming matchup without touching ratings
    const changeSpotlight = useCallback(nextN => {
      setSpotlightN(nextN);
      setShared(prev => ({
        ...prev,
        quartet: canQuartet ? pickNextQuartet(tierIdsRef.current, prev.ratings, prev.counts, nextN, []) : null,
        picks: [],
        pair: tierIdsRef.current.length >= 2 ? pickNextPair(tierIdsRef.current, prev.ratings, prev.counts, nextN, []) : null
      }));
    }, [canQuartet]);

    // ---- 4-CARD QUARTET ACTIONS ----
    const commitQuartet = useCallback((finalFour, prev) => {
      const nextRatings = applyQuartetRound(prev.ratings, finalFour, 22);
      const nextCounts = { ...prev.counts };
      for (const cid of finalFour) nextCounts[cid] = (nextCounts[cid] || 0) + 1;
      const nextComparisons = prev.comparisons + 6;
      const ids = tierIdsRef.current;
      persistAndSync(nextRatings, nextCounts, nextComparisons);
      global.GrandLineSFX?.play?.('stamp');
      return {
        ...prev,
        ratings: nextRatings,
        counts: nextCounts,
        comparisons: nextComparisons,
        quartet: pickNextQuartet(ids, nextRatings, nextCounts, spotlightN, finalFour),
        pair: pickNextPair(ids, nextRatings, nextCounts, spotlightN, prev.pair || []),
        picks: [],
        lastActionNote: `Quartet settled (+6 checks) · live order updated`,
        history: [...prev.history.slice(-29), {
          ratings: prev.ratings,
          counts: prev.counts,
          comparisons: prev.comparisons,
          quartet: prev.quartet,
          pair: prev.pair
        }]
      };
    }, [persistAndSync, spotlightN]);

    const pickQuartetCard = useCallback(cid => {
      setShared(prev => {
        if (!prev.quartet || !prev.quartet.includes(cid)) return prev;
        if (prev.picks.includes(cid)) {
          return { ...prev, picks: prev.picks.slice(0, prev.picks.indexOf(cid)) };
        }
        const nextPicks = [...prev.picks, cid];
        if (nextPicks.length >= 3) {
          const fourth = prev.quartet.find(id => !nextPicks.includes(id));
          return commitQuartet(fourth !== undefined ? [...nextPicks, fourth] : nextPicks, prev);
        }
        global.GrandLineSFX?.play?.('page-flip');
        return { ...prev, picks: nextPicks };
      });
    }, [commitQuartet]);

    const shuffleQuartet = useCallback(() => {
      setShared(prev => ({
        ...prev,
        quartet: pickNextQuartet(tierIdsRef.current, prev.ratings, prev.counts, spotlightN, prev.quartet || []),
        picks: []
      }));
    }, [spotlightN]);

    // ---- 1v1 HEAD-TO-HEAD ACTIONS ----
    const pickH2H = useCallback((winnerId, loserId, isTie = false) => {
      setShared(prev => {
        const nextRatings = applyPairwiseMatch(prev.ratings, winnerId, loserId, isTie, 26);
        const nextCounts = { ...prev.counts };
        nextCounts[winnerId] = (nextCounts[winnerId] || 0) + 1;
        nextCounts[loserId] = (nextCounts[loserId] || 0) + 1;
        const nextComparisons = prev.comparisons + 1;
        const ids = tierIdsRef.current;
        persistAndSync(nextRatings, nextCounts, nextComparisons);
        global.GrandLineSFX?.play?.('stamp');
        const wName = charactersById[winnerId]?.name?.split(' / ')[0] || 'Winner';
        return {
          ...prev,
          ratings: nextRatings,
          counts: nextCounts,
          comparisons: nextComparisons,
          pair: pickNextPair(ids, nextRatings, nextCounts, spotlightN, [winnerId, loserId]),
          quartet: canQuartet ? pickNextQuartet(ids, nextRatings, nextCounts, spotlightN, prev.quartet || []) : null,
          picks: [],
          lastActionNote: isTie ? 'Recorded equal preference · live order updated' : `${wName} moved up · live order updated`,
          history: [...prev.history.slice(-29), {
            ratings: prev.ratings,
            counts: prev.counts,
            comparisons: prev.comparisons,
            quartet: prev.quartet,
            pair: prev.pair
          }]
        };
      });
    }, [persistAndSync, spotlightN, canQuartet, charactersById]);

    const skipH2H = useCallback(() => {
      setShared(prev => ({
        ...prev,
        pair: pickNextPair(tierIdsRef.current, prev.ratings, prev.counts, spotlightN, prev.pair || [])
      }));
    }, [spotlightN]);

    // ---- INLINE 3-BUCKET TRIAGE ACTIONS ----
    const startInlineTriage = useCallback((subsetIds, prefixIds = [], suffixIds = [], passNum = 1) => {
      const work = subsetIds || sortedFromRatings(tierIdsRef.current, shared.ratings);
      setTriage({
        workingIds: [...work],
        prefixIds: [...prefixIds],
        suffixIds: [...suffixIds],
        idx: 0,
        high: [],
        mid: [],
        low: [],
        undo: [],
        passNumber: passNum
      });
    }, [shared.ratings]);

    const chooseTriageBucket = useCallback(bucket => {
      setTriage(prev => {
        if (!prev || prev.idx >= prev.workingIds.length) return prev;
        const cid = prev.workingIds[prev.idx];
        global.GrandLineSFX?.play?.('page-flip');
        return {
          ...prev,
          idx: prev.idx + 1,
          high: bucket === 'high' ? [...prev.high, cid] : prev.high,
          mid: bucket === 'mid' ? [...prev.mid, cid] : prev.mid,
          low: bucket === 'low' ? [...prev.low, cid] : prev.low,
          undo: [...prev.undo, { bucket, cid, prevIdx: prev.idx }]
        };
      });
    }, []);

    const undoTriageStep = useCallback(() => {
      setTriage(prev => {
        if (!prev || !prev.undo.length) return prev;
        const last = prev.undo[prev.undo.length - 1];
        return {
          ...prev,
          idx: last.prevIdx,
          high: last.bucket === 'high' ? prev.high.slice(0, -1) : prev.high,
          mid: last.bucket === 'mid' ? prev.mid.slice(0, -1) : prev.mid,
          low: last.bucket === 'low' ? prev.low.slice(0, -1) : prev.low,
          undo: prev.undo.slice(0, -1)
        };
      });
    }, []);

    const applyInlineTriage = useCallback((switchToMode = null) => {
      if (!triage) return;
      const remaining = triage.workingIds.slice(triage.idx);
      const triagedCount = triage.high.length + triage.mid.length + triage.low.length;
      if (triagedCount === 0) return;

      setShared(prev => {
        // Compute updated ratings across the full tier respecting prefix/suffix if recursive pass
        const fullHigh = [...triage.prefixIds, ...triage.high];
        const fullMid = [...triage.mid, ...remaining];
        const fullLow = [...triage.low, ...triage.suffixIds];
        const { ratings: nextRatings, order: nextOrder } = applyTriagePassToRatings(
          prev.ratings,
          tierIdsRef.current,
          fullHigh,
          fullMid,
          fullLow
        );
        const nextCounts = { ...prev.counts };
        for (const cid of [...triage.high, ...triage.mid, ...triage.low]) {
          nextCounts[cid] = (nextCounts[cid] || 0) + 1;
        }
        const nextComparisons = prev.comparisons + triagedCount;
        persistAndSync(nextRatings, nextCounts, nextComparisons, nextOrder);
        global.GrandLineSFX?.play?.('stamp');
        return {
          ...prev,
          ratings: nextRatings,
          counts: nextCounts,
          comparisons: nextComparisons,
          quartet: canQuartet ? pickNextQuartet(tierIdsRef.current, nextRatings, nextCounts, spotlightN, []) : null,
          pair: pickNextPair(tierIdsRef.current, nextRatings, nextCounts, spotlightN, []),
          picks: [],
          lastActionNote: `3-Bucket Triage merged (${triage.high.length} High · ${triage.mid.length} Mid · ${triage.low.length} Low) into shared standings`,
          history: [...prev.history.slice(-29), {
            ratings: prev.ratings,
            counts: prev.counts,
            comparisons: prev.comparisons,
            quartet: prev.quartet,
            pair: prev.pair
          }]
        };
      });
      setTriage(null);
      if (switchToMode) setMethod(switchToMode);
    }, [triage, persistAndSync, canQuartet, spotlightN]);

    // ---- INLINE QUICK ORDER ACTIONS ----
    const commitQuickOrder = useCallback((nextOrder, note) => {
      setShared(prev => {
        const nextRatings = reanchorRatingsToOrder(prev.ratings, nextOrder);
        persistAndSync(nextRatings, prev.counts, prev.comparisons, nextOrder);
        global.GrandLineSFX?.play?.('page-flip');
        return {
          ...prev,
          ratings: nextRatings,
          quartet: canQuartet ? pickNextQuartet(tierIdsRef.current, nextRatings, prev.counts, spotlightN, prev.quartet || []) : null,
          pair: pickNextPair(tierIdsRef.current, nextRatings, prev.counts, spotlightN, prev.pair || []),
          lastActionNote: note || 'Order updated & synced to shared Elo ratings',
          history: [...prev.history.slice(-29), {
            ratings: prev.ratings,
            counts: prev.counts,
            comparisons: prev.comparisons,
            quartet: prev.quartet,
            pair: prev.pair
          }]
        };
      });
    }, [persistAndSync, canQuartet, spotlightN]);

    const handleQuickSeed = useCallback(async seedMode => {
      if (!seedMode) return;
      setQoSeedBusy(true);
      try {
        let communityScores = {};
        if (seedMode === 'consensus') communityScores = await loadCommunityScoreMap();
        const seeded = computeSeedOrder(sortedStanding, seedMode, {
          charactersById,
          favorites,
          iconicWeight,
          communityScores
        });
        const labels = {
          consensus: 'Crew Consensus',
          iconic: 'Major & Iconic First',
          favorites: 'Favorites First',
          chrono: 'Chronological Debut',
          reverse: 'Reversed'
        };
        commitQuickOrder(seeded, `Auto-seeded Tier ${tier} by ${labels[seedMode] || seedMode}.`);
      } finally {
        setQoSeedBusy(false);
      }
    }, [sortedStanding, charactersById, favorites, iconicWeight, tier, commitQuickOrder]);

    // ---- SHARED CROSS-MODE UNDO ----
    const undoUnified = useCallback(() => {
      if (method === 'triage' && triage && triage.undo.length > 0) {
        undoTriageStep();
        return;
      }
      setShared(prev => {
        if (method === 'quartet' && prev.picks.length > 0) {
          return { ...prev, picks: prev.picks.slice(0, -1) };
        }
        if (!prev.history.length) return prev;
        const last = prev.history[prev.history.length - 1];
        persistAndSync(last.ratings, last.counts, last.comparisons);
        return {
          ...prev,
          ratings: last.ratings,
          counts: last.counts,
          comparisons: last.comparisons,
          quartet: last.quartet,
          pair: last.pair,
          picks: [],
          lastActionNote: 'Undid last change',
          history: prev.history.slice(0, -1)
        };
      });
    }, [method, triage, undoTriageStep, persistAndSync]);

    // Auto-start triage pass when switching to Triage tab
    useEffect(() => {
      if (method === 'triage' && !triage && canTriage) {
        startInlineTriage();
      }
    }, [method, triage, canTriage, startInlineTriage]);

    // Keyboard shortcuts per active method
    useEffect(() => {
      const onKey = ev => {
        if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
        if (ev.key === 'z' || ev.key === 'Z' || ev.key === 'Backspace') {
          ev.preventDefault();
          undoUnified();
          return;
        }
        if (method === 'quartet' && shared.quartet) {
          if (['1', '2', '3', '4'].includes(ev.key)) {
            const cid = shared.quartet[Number(ev.key) - 1];
            if (cid !== undefined) { ev.preventDefault(); pickQuartetCard(cid); }
          }
        } else if (method === 'h2h' && shared.pair) {
          const [aId, bId] = shared.pair;
          if (ev.key === '1' || ev.key === 'ArrowLeft') { ev.preventDefault(); pickH2H(aId, bId, false); }
          else if (ev.key === '2' || ev.key === 'ArrowRight') { ev.preventDefault(); pickH2H(bId, aId, false); }
          else if (ev.key === 't' || ev.key === 'T') { ev.preventDefault(); pickH2H(aId, bId, true); }
          else if (ev.key === 's' || ev.key === 'S') { ev.preventDefault(); skipH2H(); }
        } else if (method === 'triage' && triage && triage.idx < triage.workingIds.length) {
          if (ev.key === '1' || ev.key === 'ArrowUp') { ev.preventDefault(); chooseTriageBucket('high'); }
          else if (ev.key === '2' || ev.key === 'ArrowRight') { ev.preventDefault(); chooseTriageBucket('mid'); }
          else if (ev.key === '3' || ev.key === 'ArrowDown') { ev.preventDefault(); chooseTriageBucket('low'); }
        }
      };
      global.addEventListener('keydown', onKey);
      return () => global.removeEventListener('keydown', onKey);
    }, [method, shared.quartet, shared.pair, triage, pickQuartetCard, pickH2H, skipH2H, chooseTriageBucket, undoUnified]);

    const visibleQoItems = useMemo(() => {
      const q = qoQuery.trim().toLowerCase();
      return sortedStanding
        .map((id, idx) => ({ id, rank: idx + 1, char: charactersById[id] }))
        .filter(item => {
          if (!item.char) return false;
          if (!q) return true;
          return `${item.char.name} ${getAffiliation?.(item.char) || ''} ${item.char.saga || ''}`.toLowerCase().includes(q);
        });
    }, [sortedStanding, qoQuery, charactersById, getAffiliation]);

    const canUndoNow = (method === 'triage' && triage && triage.undo.length > 0)
      || (method === 'quartet' && shared.picks.length > 0)
      || shared.history.length > 0;

    const modeTabs = [
      { id: 'quartet', label: '4-Card Quartet', disabled: !canQuartet, hint: '4+ needed' },
      { id: 'h2h', label: '1v1 Head-to-Head', disabled: tierIds.length < 2 },
      { id: 'triage', label: '3-Bucket Triage', disabled: !canTriage, hint: '4+ needed' },
      { id: 'quickorder', label: 'Quick Order', disabled: tierIds.length < 2 }
    ];

    const nextQuartetPrompt = shared.picks.length === 0
      ? 'Pick 1st (Best of 4)'
      : shared.picks.length === 1 ? 'Pick 2nd' : 'Pick 3rd (4th auto-fills)';

    return e('div', { className: 'to-unified-wrap' },
      e('header', { className: 'duel-toolbar' },
        e('div', { className: 'duel-title' },
          e('h2', { id: 'duel-title' }, 'Duel'),
          e('span', { className: 'to-tier-pill', style: { background: tInfo.bg, color: tInfo.text } }, tier),
          e('span', { className: 'duel-kind' }, 'Unified Fine-Tuning')
        ),
        e('div', { className: 'duel-toolbar-actions' },
          e('button', { type: 'button', className: 'duel-action', disabled: !canUndoNow, onClick: undoUnified }, 'Undo'),
          e('button', { type: 'button', className: 'duel-action is-primary', onClick: onExit }, 'Done')
        )
      ),

      e('div', { className: 'to-unified-controls' },
        e('div', { className: 'to-unified-modes', role: 'tablist', 'aria-label': 'Fine-tuning method (shared progress)' },
          modeTabs.map(tab => e('button', {
            key: tab.id,
            type: 'button',
            role: 'tab',
            disabled: tab.disabled,
            'aria-selected': method === tab.id,
            onClick: () => {
              setMethod(tab.id);
              if (tab.id === 'triage' && !triage && canTriage) startInlineTriage();
            }
          }, tab.label))
        ),
        (method === 'quartet' || method === 'h2h') && canSpotlight && e('div', { className: 'to-unified-scope', role: 'group', 'aria-label': 'Focus scope' },
          e('span', { className: 'to-scope-label' }, 'Focus:'),
          [
            { n: 0, label: 'Full Tier' },
            { n: 10, label: 'Top 10' },
            { n: 20, label: 'Top 20' }
          ].map(opt => e('button', {
            key: opt.n,
            type: 'button',
            'aria-pressed': spotlightN === opt.n,
            onClick: () => changeSpotlight(opt.n)
          }, opt.label))
        )
      ),

      e('div', { className: 'duel-progress' },
        e('span', { role: 'status', 'aria-live': 'polite' },
          `${shared.comparisons} shared checks · ${seenCount}/${tierIds.length} compared · All methods sync live`
        ),
        e('div', { className: 'duel-progress-track' },
          e('span', { style: { width: `${Math.min(100, (seenCount / Math.max(1, tierIds.length)) * 100)}%` } })
        )
      ),

      shared.lastActionNote && e('div', { className: 'to-unified-toast', role: 'status' }, shared.lastActionNote),

      // ---- MODE 1: 4-CARD QUARTET ----
      method === 'quartet' && shared.quartet && e('div', { className: 'to-method-panel' },
        e('div', { className: 'to-quartet-prompt' },
          e('strong', null, nextQuartetPrompt),
          e('span', null, spotlightN > 0
            ? `Locking in your Top ${spotlightN} of Tier ${tier}. Tap cards or press 1–4.`
            : 'Each 4-card heat settles 6 pairwise duels at once. Tap cards in order or press 1–4.')
        ),
        e('div', { className: 'to-quartet-grid' },
          shared.quartet.map((cid, slotIdx) => {
            const ch = charactersById[cid];
            if (!ch) return null;
            const pickPos = shared.picks.indexOf(cid);
            const estRank = sortedStanding.indexOf(cid) + 1;
            return e('button', {
              key: cid,
              type: 'button',
              className: `to-q-card${pickPos >= 0 ? ' is-picked' : ''}`,
              onClick: () => pickQuartetCard(cid)
            },
              e('span', { className: 'to-q-key' }, String(slotIdx + 1)),
              pickPos >= 0 && e('span', { className: 'to-q-order-badge' }, `#${pickPos + 1}`),
              e('div', { className: 'to-q-portrait' },
                e(PortraitComponent, { char: ch, size: 132, rounded: 4 })
              ),
              e('strong', null, ch.name),
              e('span', { className: 'to-q-sub' }, `${getAffiliation?.(ch) || ch.saga} · #${estRank}`)
            );
          })
        ),
        e('div', { className: 'to-quartet-subbar' },
          e('button', { type: 'button', className: 'duel-tie', onClick: shuffleQuartet }, 'Shuffle New 4')
        )
      ),

      // ---- MODE 2: 1v1 HEAD-TO-HEAD ----
      method === 'h2h' && shared.pair && (() => {
        const [aId, bId] = shared.pair;
        const leftChar = charactersById[aId];
        const rightChar = charactersById[bId];
        if (!leftChar || !rightChar) return null;
        const leftRank = sortedStanding.indexOf(aId) + 1;
        const rightRank = sortedStanding.indexOf(bId) + 1;
        return e('div', { className: 'to-method-panel' },
          e('div', { className: 'to-quartet-prompt' },
            e('strong', null, 'Who ranks higher?'),
            e('span', null, spotlightN > 0
              ? `1v1 Spotlight on Top ${spotlightN}. Keys: 1 / 2 · T = Equal · S = Skip`
              : 'Updates the exact same ratings & standings as Quartet, Triage, and Quick Order. Keys: 1 / 2 · T = Equal')
          ),
          e('div', { className: 'to-h2h-grid' },
            [
              { char: leftChar, id: aId, opp: bId, rank: leftRank, key: '1' },
              { char: rightChar, id: bId, opp: aId, rank: rightRank, key: '2' }
            ].map((side, idx) => e(React.Fragment, { key: side.id },
              idx === 1 && e('span', { className: 'to-h2h-vs', 'aria-hidden': true }, 'VS'),
              e('div', { className: 'to-h2h-col' },
                e('button', {
                  type: 'button',
                  className: `to-h2h-card tier-${tier}`,
                  'aria-label': `Rank ${side.char.name} higher`,
                  onClick: () => pickH2H(side.id, side.opp, false)
                },
                  e('span', { className: 'to-q-key' }, side.key),
                  e('span', { className: 'to-h2h-rank' }, `Current #${side.rank}`),
                  e('div', { className: 'to-h2h-portrait' },
                    e(PortraitComponent, { char: side.char, size: 200, rounded: 4 })
                  ),
                  e('strong', null, side.char.name),
                  e('span', { className: 'to-q-sub' }, getAffiliation?.(side.char) || side.char.saga),
                  e('span', { className: 'to-h2h-cta' }, 'Choose →')
                ),
                onOpenDossier && e('button', {
                  type: 'button',
                  className: 'duel-dossier-open',
                  onClick: ev => onOpenDossier(side.id, ev)
                }, 'View dossier')
              )
            ))
          ),
          e('div', { className: 'duel-tie-row' },
            e('button', { type: 'button', className: 'duel-tie', onClick: () => pickH2H(aId, bId, true) }, 'Equal preference (T)'),
            e('button', { type: 'button', className: 'duel-tie', onClick: skipH2H }, 'Not sure yet (S)')
          )
        );
      })(),

      // ---- MODE 3: INLINE 3-BUCKET TRIAGE ----
      method === 'triage' && triage && (() => {
        const done = triage.idx >= triage.workingIds.length;
        const currentId = !done ? triage.workingIds[triage.idx] : null;
        const currentChar = currentId != null ? charactersById[currentId] : null;
        return e('div', { className: 'to-method-panel to-inline-triage' },
          e('div', { className: 'to-triage-progress' },
            e('div', { className: 'to-triage-counts' },
              e('span', { className: 'to-pill-high' }, `High: ${triage.high.length}`),
              e('span', { className: 'to-pill-mid' }, `Mid: ${triage.mid.length}`),
              e('span', { className: 'to-pill-low' }, `Low: ${triage.low.length}`),
              e('span', { className: 'to-pill-rem' }, `${Math.min(triage.idx, triage.workingIds.length)} / ${triage.workingIds.length} sorted`)
            ),
            e('div', { className: 'to-progress-bar' },
              e('span', { style: { width: `${(triage.idx / Math.max(1, triage.workingIds.length)) * 100}%` } })
            )
          ),
          !done && currentChar
            ? e('div', { className: 'to-triage-stage' },
                e('div', { className: 'to-triage-card' },
                  e('div', { className: 'to-triage-portrait' },
                    e(PortraitComponent, { char: currentChar, size: 150, rounded: 4 })
                  ),
                  e('h4', null, currentChar.name),
                  e('p', { className: 'to-triage-meta' }, [getAffiliation?.(currentChar), currentChar.saga].filter(Boolean).join(' · '))
                ),
                e('div', { className: 'to-bucket-actions' },
                  e('button', { type: 'button', className: 'to-bucket-btn is-high', onClick: () => chooseTriageBucket('high') },
                    e('kbd', null, '1'), e('strong', null, `High ${tier}`), e('span', null, 'Top of tier')
                  ),
                  e('button', { type: 'button', className: 'to-bucket-btn is-mid', onClick: () => chooseTriageBucket('mid') },
                    e('kbd', null, '2'), e('strong', null, `Mid ${tier}`), e('span', null, 'Heart of tier')
                  ),
                  e('button', { type: 'button', className: 'to-bucket-btn is-low', onClick: () => chooseTriageBucket('low') },
                    e('kbd', null, '3'), e('strong', null, `Low ${tier}`), e('span', null, 'Bottom of tier')
                  )
                ),
                e('div', { className: 'to-triage-foot' },
                  e('button', { type: 'button', className: 'to-btn', disabled: triage.undo.length === 0, onClick: undoTriageStep }, '↶ Undo (Z)'),
                  e('button', {
                    type: 'button',
                    className: 'to-btn is-primary',
                    disabled: triage.high.length + triage.mid.length + triage.low.length === 0,
                    onClick: () => applyInlineTriage('quartet')
                  }, 'Merge Progress & Continue →')
                )
              )
            : e('div', { className: 'to-triage-done' },
                e('h4', null, `Pass ${triage.passNumber} Ready to Merge!`),
                e('p', null, `${triage.high.length} High · ${triage.mid.length} Mid · ${triage.low.length} Low — merging updates the shared Elo bands so Quartet & 1v1 immediately refine inside each band.`),
                e('div', { className: 'to-done-actions' },
                  e('button', { type: 'button', className: 'to-btn is-primary', onClick: () => applyInlineTriage('quartet') }, 'Merge & Refine in Quartet'),
                  e('button', { type: 'button', className: 'to-btn is-accent', onClick: () => applyInlineTriage('h2h') }, 'Merge & Refine in 1v1'),
                  triage.high.length >= 6 && e('button', {
                    type: 'button',
                    className: 'to-btn',
                    onClick: () => startInlineTriage(
                      triage.high,
                      triage.prefixIds,
                      [...triage.mid, ...triage.low, ...triage.suffixIds],
                      triage.passNumber + 1
                    )
                  }, `Split Top Band (${triage.high.length}) Again →`)
                )
              )
        );
      })(),

      // ---- MODE 4: INLINE QUICK ORDER ----
      method === 'quickorder' && e('div', { className: 'to-method-panel to-inline-quickorder' },
        e('div', { className: 'to-toolbar' },
          e('input', {
            type: 'search',
            className: 'to-search',
            value: qoQuery,
            placeholder: `Filter ${sortedStanding.length} characters in Tier ${tier}…`,
            'aria-label': `Filter Tier ${tier} characters`,
            onChange: ev => setQoQuery(ev.target.value)
          }),
          e('select', {
            className: 'to-seed-select',
            value: '',
            disabled: qoSeedBusy,
            'aria-label': 'Auto-seed tier order',
            onChange: ev => { const v = ev.target.value; ev.target.value = ''; if (v) handleQuickSeed(v); }
          },
            e('option', { value: '' }, qoSeedBusy ? 'Seeding…' : '⚡ Auto-Seed…'),
            e('option', { value: 'consensus' }, 'Crew Consensus (Highest First)'),
            e('option', { value: 'iconic' }, 'Major & Iconic Characters First'),
            e('option', { value: 'favorites' }, 'My ★ Favorites First'),
            e('option', { value: 'chrono' }, 'Chronological Debut Order'),
            e('option', { value: 'reverse' }, 'Reverse Current Order')
          )
        ),
        e('div', { className: 'to-studio-list to-studio-list--inline', role: 'list' },
          visibleQoItems.map(({ id, rank, char }) => {
            const isEditing = qoEditingId === id;
            const applyJump = () => {
              const parsed = Number(qoRankDraft);
              setQoEditingId(null);
              setQoRankDraft('');
              if (!Number.isFinite(parsed) || parsed < 1) return;
              const next = moveIdToPosition(sortedStanding, id, parsed);
              commitQuickOrder(next, `Pinned ${char.name.split(' / ')[0]} to #${Math.min(next.length, Math.max(1, Math.floor(parsed)))}.`);
            };
            return e('div', {
              key: id,
              role: 'listitem',
              draggable: true,
              className: `to-item${qoDragId === id ? ' is-dragging' : ''}`,
              onDragStart: ev => { setQoDragId(id); ev.dataTransfer?.setData('text/plain', String(id)); },
              onDragOver: ev => ev.preventDefault(),
              onDrop: ev => {
                ev.preventDefault();
                const raw = ev.dataTransfer?.getData('text/plain');
                const srcId = raw ? Number(raw) : qoDragId;
                setQoDragId(null);
                if (!Number.isInteger(srcId) || srcId === id) return;
                const targetRank = sortedStanding.indexOf(id) + 1;
                if (targetRank >= 1) commitQuickOrder(moveIdToPosition(sortedStanding, srcId, targetRank));
              },
              onDragEnd: () => setQoDragId(null)
            },
              isEditing
                ? e('input', {
                    type: 'number',
                    className: 'to-rank-input',
                    min: 1,
                    max: sortedStanding.length,
                    autoFocus: true,
                    value: qoRankDraft,
                    'aria-label': `Exact rank for ${char.name}`,
                    onChange: ev => setQoRankDraft(ev.target.value),
                    onBlur: applyJump,
                    onKeyDown: ev => {
                      if (ev.key === 'Enter') { ev.preventDefault(); applyJump(); }
                      else if (ev.key === 'Escape') { ev.preventDefault(); setQoEditingId(null); }
                    }
                  })
                : e('button', {
                    type: 'button',
                    className: 'to-rank-badge',
                    title: 'Click to type an exact rank #',
                    onClick: () => { setQoEditingId(id); setQoRankDraft(String(rank)); }
                  }, `#${rank}`),
              e('div', { className: 'to-item-portrait' },
                e(PortraitComponent, { char, size: 38, rounded: 3 })
              ),
              e('div', { className: 'to-item-copy' },
                e('strong', null, char.name),
                e('span', null, `${getAffiliation?.(char) || char.saga} · Elo ${Math.round(shared.ratings[id] || 1500)}`)
              ),
              e('div', { className: 'to-item-btns' },
                e('button', {
                  type: 'button',
                  className: 'to-mini-btn',
                  disabled: rank === 1,
                  onClick: () => commitQuickOrder(moveIdToPosition(sortedStanding, id, 1), `Pinned ${char.name.split(' / ')[0]} to #1.`)
                }, '↑ Top'),
                e('button', {
                  type: 'button',
                  className: 'to-mini-btn',
                  disabled: rank === sortedStanding.length,
                  onClick: () => commitQuickOrder(moveIdToPosition(sortedStanding, id, sortedStanding.length), `Sent ${char.name.split(' / ')[0]} to bottom.`)
                }, '↓ End')
              )
            );
          })
        )
      ),

      // ---- LIVE SHARED STANDINGS DRAWER ----
      e('details', { className: 'duel-standings', open: shared.comparisons >= 6 || undefined },
        e('summary', null,
          spotlightN > 0 ? `Live Tier ${tier} Top-${spotlightN} Standings` : `Live Tier ${tier} Standings`,
          e('span', null, sortedStanding.length)
        ),
        e('ol', null,
          sortedStanding.slice(0, Math.max(15, spotlightN || 15)).map((id, i) => {
            const inActive = (method === 'quartet' && shared.quartet?.includes(id))
              || (method === 'h2h' && shared.pair?.includes(id));
            return e('li', { key: id, className: inActive ? 'is-current' : undefined },
              e('span', { className: 'duel-standing-position' }, `#${i + 1}`),
              e('span', null, charactersById[id]?.name),
              e('span', { className: 'duel-rating' }, `${Math.round(shared.ratings[id] || 1500)}${(shared.counts[id] || 0) > 0 ? ` · ${shared.counts[id]}×` : ''}`)
            );
          })
        ),
        onLaunchPrecise && e('div', { className: 'to-standings-foot' },
          e('button', {
            type: 'button',
            className: 'to-mini-btn is-muted',
            onClick: () => onLaunchPrecise(tier)
          }, 'Run Exact 1v1 Binary Pass instead →')
        )
      )
    );
  }

  // ==================== OPT-IN JUDGE QUICK-PLACE ANCHOR BAR ====================
  function JudgeQuickPlaceBar({ pending, charactersById, tierInfo, onPlace, onDismiss }) {
    const React = global.React;
    const e = React.createElement;
    if (!pending || !charactersById[pending.charId] || !charactersById[pending.anchorId]) return null;
    const ch = charactersById[pending.charId];
    const anchor = charactersById[pending.anchorId];
    const tInfo = tierInfo?.[pending.tier] || { bg: '#b34636', text: '#fff4d9' };

    return e('div', { className: 'to-quickplace-bar', role: 'region', 'aria-label': 'Quick place within tier' },
      e('div', { className: 'to-quickplace-copy' },
        e('span', { className: 'to-tier-pill is-sm', style: { background: tInfo.bg, color: tInfo.text } }, pending.tier),
        e('span', null,
          'Place ',
          e('strong', null, ch.name.split(' / ')[0]),
          ' vs ',
          e('strong', null, anchor.name.split(' / ')[0]),
          ` (#${pending.anchorRank} in ${pending.tier})?`
        )
      ),
      e('div', { className: 'to-quickplace-btns' },
        e('button', { type: 'button', className: 'to-mini-btn is-strong', onClick: () => onPlace('above') }, `↑ Above`),
        e('button', { type: 'button', className: 'to-mini-btn', onClick: () => onPlace('below') }, `↓ Below`),
        e('button', { type: 'button', className: 'to-mini-btn is-muted', onClick: onDismiss }, 'End')
      )
    );
  }

  // ==================== ADAPTIVE <20MB BOARD PNG / WEBP EXPORT ====================
  function computeBoardExportLayout(totalCharsCount) {
    const n = Math.max(0, Number(totalCharsCount) || 0);
    if (n <= 150) {
      return { COLS: 10, CHIP: 88, CHIP_GAP: 10, NAME_H: 20, ROW_GAP: 6, TIER_PAD: 14, TIER_LABEL_W: 126, HEADER_H: 176, FOOTER_H: 64, PAGE_PAD: 28, NAME_FONT: 11, MAX_NAME_CHARS: 14, TIER_FONT: 48 };
    }
    if (n <= 420) {
      return { COLS: 16, CHIP: 72, CHIP_GAP: 8, NAME_H: 18, ROW_GAP: 5, TIER_PAD: 12, TIER_LABEL_W: 114, HEADER_H: 164, FOOTER_H: 60, PAGE_PAD: 24, NAME_FONT: 10, MAX_NAME_CHARS: 12, TIER_FONT: 44 };
    }
    if (n <= 850) {
      return { COLS: 22, CHIP: 60, CHIP_GAP: 7, NAME_H: 16, ROW_GAP: 5, TIER_PAD: 10, TIER_LABEL_W: 106, HEADER_H: 156, FOOTER_H: 56, PAGE_PAD: 22, NAME_FONT: 9.5, MAX_NAME_CHARS: 11, TIER_FONT: 40 };
    }
    return { COLS: 26, CHIP: 52, CHIP_GAP: 6, NAME_H: 15, ROW_GAP: 4, TIER_PAD: 10, TIER_LABEL_W: 100, HEADER_H: 150, FOOTER_H: 54, PAGE_PAD: 20, NAME_FONT: 9, MAX_NAME_CHARS: 10, TIER_FONT: 36 };
  }

  async function exportBoardImage({
    assignments,
    tierOrders,
    bountyText,
    titleText,
    options = {},
    orderedTierEntries,
    charactersById,
    getEmbeddedPortrait,
    loadImageCrossOrigin,
    drawPortraitDisplay
  }) {
    const format = options.format === 'webp' ? 'webp' : 'png';
    const maxBytes = typeof options.maxBytes === 'number' && options.maxBytes > 0 ? options.maxBytes : 19.5 * 1024 * 1024;
    const TIERS_LOCAL = ['S+', 'S', 'A', 'B', 'C', 'D', 'F', '?'];
    const tierLists = {};
    let totalExported = 0;
    for (const t of TIERS_LOCAL) {
      const ordered = orderedTierEntries(assignments, tierOrders, t).map(entry => entry.id);
      tierLists[t] = ordered;
      totalExported += ordered.length;
    }

    const L = computeBoardExportLayout(totalExported);
    const { COLS, CHIP, CHIP_GAP, NAME_H, ROW_GAP, TIER_PAD, TIER_LABEL_W, HEADER_H, FOOTER_H, PAGE_PAD, NAME_FONT, MAX_NAME_CHARS, TIER_FONT } = L;
    const ROW_STEP_H = CHIP + NAME_H + ROW_GAP;
    const CHIPS_BOX_W = COLS * (CHIP + CHIP_GAP) - CHIP_GAP + TIER_PAD * 2;
    const W = PAGE_PAD * 2 + TIER_LABEL_W + 10 + CHIPS_BOX_W;
    const tierColors = { 'S+': '#D4A017', S: '#B92128', A: '#D4651E', B: '#D4A82A', C: '#7A8A4E', D: '#3D6AAA', F: '#6B4A8F', '?': '#8A8275' };
    const tierLabels = { 'S+': 'PIRATE KING', S: 'LEGENDARY', A: 'NOTORIOUS', B: 'SOLID', C: 'MEMORABLE', D: 'FORGETTABLE', F: 'DROP', '?': "DON'T CARE" };
    const tierTextColors = { 'S+': '#1B1103', S: '#F5E1A4', A: '#F5E1A4', B: '#1B130D', C: '#F5E1A4', D: '#F5E1A4', F: '#F5E1A4', '?': '#F5E1A4' };

    const tierRows = {};
    let totalH = HEADER_H + FOOTER_H + PAGE_PAD * 2;
    for (const t of TIERS_LOCAL) {
      const ordered = tierLists[t];
      const rows = Math.max(1, Math.ceil(ordered.length / COLS));
      const h = Math.max(ROW_STEP_H + TIER_PAD * 2, rows * ROW_STEP_H - ROW_GAP + TIER_PAD * 2);
      tierRows[t] = { ordered, rows, h };
      totalH += h + 8;
    }

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = totalH;
    const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';

    ctx.fillStyle = '#143347';
    ctx.fillRect(0, 0, W, totalH);
    ctx.fillStyle = '#0D2638';
    ctx.fillRect(0, 0, W, HEADER_H);
    ctx.fillStyle = '#D4A82A';
    ctx.fillRect(0, HEADER_H - 5, W, 2);
    ctx.fillRect(0, HEADER_H - 2, W, 2);

    ctx.fillStyle = '#E8C15A';
    ctx.font = `bold ${totalExported > 420 ? 52 : 60}px "Pirata One", cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('One Piece Ranker', W / 2, 48);

    ctx.fillStyle = '#E5F2F8';
    ctx.font = 'bold 15px "Cinzel", serif';
    ctx.fillText(`${bountyText}  ·  ${titleText}`, W / 2, 92);

    ctx.fillStyle = '#D4B576';
    ctx.font = '13px "Cinzel", serif';
    const rankedOnly = Object.keys(assignments).filter(k => assignments[k] && assignments[k] !== '?').length;
    ctx.fillText(`Egghead Edition (Ep. 1138 / Ch. 1104) · ${rankedOnly.toLocaleString()} characters ranked`, W / 2, 118);
    ctx.font = '11px "Cinzel", serif';
    ctx.fillStyle = '#A8C0CE';
    ctx.fillText('Within-tier positions reflect current board order.', W / 2, 138);

    const drawBox = (x, y, w, h, fill, stroke) => {
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2); }
    };

    const allIds = TIERS_LOCAL.flatMap(t => tierRows[t].ordered);
    const imageMap = {};
    const BATCH = 64;
    for (let start = 0; start < allIds.length; start += BATCH) {
      const slice = allIds.slice(start, start + BATCH);
      const res = await Promise.all(slice.map(async id => {
        const portrait = getEmbeddedPortrait(id);
        return { id, img: portrait ? await loadImageCrossOrigin(portrait.src) : null };
      }));
      for (const r of res) imageMap[r.id] = r.img;
    }

    let y = HEADER_H + PAGE_PAD;
    const x0 = PAGE_PAD;
    const sagaFallbackColors = {
      'East Blue': '#C28828', 'Alabasta': '#B65B28', 'Sky Island': '#3D6AAA', 'Water 7': '#3D6F3D',
      'Thriller Bark': '#5B3E87', 'Summit War': '#A24A30', 'Fishman Island': '#1F5A7C',
      'Dressrosa': '#A02E32', 'Four Emperors': '#5A4A8A', 'Final Saga': '#1D6B7E', 'Multiple': '#665A45'
    };

    for (const t of TIERS_LOCAL) {
      const row = tierRows[t];
      const tierH = row.h;
      drawBox(x0, y, TIER_LABEL_W, tierH, tierColors[t], '#1B130D');
      ctx.fillStyle = tierTextColors[t];
      ctx.font = `bold ${TIER_FONT}px "Cinzel", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(t, x0 + TIER_LABEL_W / 2, y + tierH / 2 - 14);
      ctx.font = 'bold 10px "Cinzel", serif';
      ctx.fillText(tierLabels[t], x0 + TIER_LABEL_W / 2, y + tierH / 2 + 16);
      ctx.font = '11px "EB Garamond", serif';
      ctx.fillText(`${row.ordered.length} chars`, x0 + TIER_LABEL_W / 2, y + tierH / 2 + 32);

      const chipsX = x0 + TIER_LABEL_W + 10;
      const chipsY = y + TIER_PAD;
      drawBox(chipsX, y, CHIPS_BOX_W, tierH, '#EFE0BC', '#1B130D');

      if (row.ordered.length === 0) {
        ctx.fillStyle = '#6B4F36';
        ctx.font = 'italic 15px "EB Garamond", serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('— empty —', chipsX + CHIPS_BOX_W / 2, y + tierH / 2);
      } else {
        for (let i = 0; i < row.ordered.length; i++) {
          const id = row.ordered[i];
          const c = charactersById[id];
          if (!c) continue;
          const col = i % COLS;
          const rowI = Math.floor(i / COLS);
          const cx = chipsX + TIER_PAD + col * (CHIP + CHIP_GAP);
          const cy = chipsY + rowI * ROW_STEP_H;

          const img = imageMap[id];
          if (img) {
            ctx.save();
            ctx.beginPath();
            ctx.rect(cx, cy, CHIP, CHIP);
            ctx.clip();
            drawPortraitDisplay(ctx, img, getEmbeddedPortrait(id), id, cx, cy, CHIP, '#DFCDA2');
            ctx.restore();
            ctx.strokeStyle = '#1B130D';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(cx, cy, CHIP, CHIP);
          } else {
            const bg = sagaFallbackColors[c.saga] || sagaFallbackColors['Multiple'];
            drawBox(cx, cy, CHIP, CHIP, bg, '#1B130D');
            const initials = c.name.replace(/[^A-Za-z\s]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase() || '').join('');
            ctx.fillStyle = '#FFF8E8';
            ctx.font = `bold ${Math.round(CHIP * 0.4)}px "Cinzel", serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(initials, cx + CHIP / 2, cy + CHIP / 2);
          }
          ctx.fillStyle = '#2B1F14';
          ctx.font = `600 ${NAME_FONT}px "EB Garamond", serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          let nm = c.name.split(' / ')[0];
          if (nm.length > MAX_NAME_CHARS) nm = nm.substring(0, MAX_NAME_CHARS - 1) + '…';
          ctx.fillText(nm, cx + CHIP / 2, cy + CHIP + 2);
        }
      }
      y += tierH + 8;
    }

    ctx.fillStyle = '#0D2638';
    ctx.fillRect(0, totalH - FOOTER_H, W, FOOTER_H);
    ctx.fillStyle = '#E8C15A';
    ctx.font = 'bold 13px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('One Piece Ranker · Grand Line Edition', W / 2, totalH - FOOTER_H / 2 - 7);
    ctx.fillStyle = '#C7AE76';
    ctx.font = 'italic 11px "EB Garamond", serif';
    ctx.fillText('Generated ' + new Date().toLocaleDateString(), W / 2, totalH - FOOTER_H / 2 + 10);

    const canvasToBlob = (cv, mime, quality) => new Promise(res => cv.toBlob(b => res(b), mime, quality));
    let outCanvas = canvas;
    let mime = format === 'webp' ? 'image/webp' : 'image/png';
    let ext = format === 'webp' ? 'webp' : 'png';
    let blob = await canvasToBlob(outCanvas, mime, format === 'webp' ? 0.88 : undefined);
    if (!blob && format === 'webp') {
      mime = 'image/png';
      ext = 'png';
      blob = await canvasToBlob(outCanvas, mime);
    }
    let pass = 0;
    while (blob && mime === 'image/png' && blob.size > maxBytes && pass < 3) {
      pass += 1;
      const scale = Math.max(0.65, Math.min(0.88, Math.sqrt(maxBytes / blob.size) * 0.92));
      const scaled = document.createElement('canvas');
      scaled.width = Math.max(640, Math.round(outCanvas.width * scale));
      scaled.height = Math.max(640, Math.round(outCanvas.height * scale));
      const sctx = scaled.getContext('2d', { alpha: false }) || scaled.getContext('2d');
      sctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in sctx) sctx.imageSmoothingQuality = 'high';
      sctx.drawImage(outCanvas, 0, 0, scaled.width, scaled.height);
      outCanvas = scaled;
      blob = await canvasToBlob(outCanvas, mime);
    }
    if (!blob) return null;
    if (!options.dryRun) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `one-piece-tier-list-${new Date().toISOString().slice(0, 10)}.${ext}`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    return blob;
  }

  global.TierOrganizer = Object.freeze({
    readQuickPlacePref,
    writeQuickPlacePref,
    computeSeedOrder,
    moveIdToPosition,
    batchMoveIds,
    combineTriageBuckets,
    applyQuartetRound,
    pickNextQuartet,
    readUnifiedDuelStore,
    writeUnifiedDuelStore,
    reconcileUnifiedState,
    sortedFromRatings,
    applyPairwiseMatch,
    reanchorRatingsToOrder,
    applyTriagePassToRatings,
    pickNextPair,
    syncOrderIntoUnifiedState,
    getTierUnifiedStats,
    computeBoardExportLayout,
    exportBoardImage,
    QuickOrderTierModal,
    BucketTriageModal,
    QuartetDuelPanel,
    UnifiedTierDuelPanel,
    JudgeQuickPlaceBar
  });
})(typeof window !== 'undefined' ? window : globalThis);
