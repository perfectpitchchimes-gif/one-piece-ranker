/* Community Aggregate Ranking UI (Characters + Story Arcs + Hot Takes + Contributors) */
(function (global) {
  'use strict';

  const TIER_SCORE = { 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
  const ORDERED_TIERS = ['S+', 'S', 'A', 'B', 'C', 'D', 'F'];
  const TOKEN_KEY = 'op-community-edit-token-v1';
  const PASSCODE_KEY = 'op-community-passcode-v1';
  const NAME_KEY = 'op-community-display-name-v1';
  const AUTO_KEY = 'op-community-autosync-v1';
  const HANDLE_KEY = 'op-community-default-handle-v1';
  const LAST_SIG_KEY = 'op-community-last-sig-v1';
  const WELCOME_KEY = 'op-community-welcome-seen-v1';
  const BADGE_KEY = 'op-community-flair-badge-v1';
  const TITLE_KEY = 'op-community-flair-title-v1';

  const CREW_BADGES = Object.freeze([
    { id: '', label: 'No Badge', icon: '—', reqTrophies: 0 },
    { id: 'straw-hat', label: 'Straw Hat', icon: '👒', img: 'assets/cursors/straw-hat-preview.png', reqTrophies: 0 },
    { id: 'heart', label: 'Heart Pirates', icon: '💛', reqTrophies: 2 },
    { id: 'red-hair', label: 'Red-Hair', icon: '⚔', img: 'assets/cursors/katana-preview.png', reqTrophies: 4 },
    { id: 'whitebeard', label: 'Whitebeard', icon: '⚓', reqTrophies: 6 },
    { id: 'marine', label: 'Marine Justice', icon: '🕊', img: 'assets/cursors/marine-gull-preview.png', reqTrophies: 8 },
    { id: 'revolutionary', label: 'Revolutionary', icon: '🐉', reqTrophies: 12 },
    { id: 'cross-guild', label: 'Cross Guild', icon: '🃏', reqTrophies: 15 },
    { id: 'wano', label: 'Wano Samurai', icon: '🗡', img: 'assets/cursors/enma-preview.png', reqTrophies: 18 },
    { id: 'nika', label: 'Sun God Nika', icon: '☀', img: 'assets/cursors/nika-swirl-preview.png', reqTrophies: 22 },
    { id: 'pirate-king', label: 'Pirate King', icon: '👑', img: 'assets/cursors/pirate-king-preview.png', reqTrophies: 25, allowSPlusUnlock: true },
    { id: 'pandaman', label: 'Pandaman', icon: '🐼', img: 'assets/ui-icons/pandaman-badge.png', reqTrophies: 0, reqSecret: 'pandaman' }
  ]);

  const CREW_TITLES = Object.freeze([
    { title: '', reqTrophies: 0 },
    { title: 'East Blue Rookie', reqTrophies: 0 },
    { title: 'Grand Line Navigator', reqTrophies: 2 },
    { title: 'Supernova', reqTrophies: 5 },
    { title: 'Sniper King', reqTrophies: 8 },
    { title: 'Warlord of the Sea', reqTrophies: 12 },
    { title: 'First Mate', reqTrophies: 16 },
    { title: "World's Greatest Critic", reqTrophies: 20 },
    { title: 'Dark King', reqTrophies: 25 },
    { title: 'Emperor of the Sea', reqTrophies: 32 },
    { title: 'Pirate King', reqTrophies: 45, allowSPlusUnlock: true },
    { title: 'Agenda Captain', reqTrophies: 0, reqSecret: 'agenda-piece' },
    { title: 'Lost Swordsman', reqTrophies: 0, reqSecret: 'lost-swordsman' },
    { title: 'King of Snipers', reqTrophies: 0, reqSecret: 'sniper-island' }
  ]);

  const BADGE_BY_ID = Object.fromEntries(CREW_BADGES.map(b => [b.id, b]));

  function isFlairUnlocked(item, trophyCount, hasSPlus) {
    if (!item) return true;
    if (item.reqSecret) return Boolean(global.GrandLineSecrets?.hasSecret?.(item.reqSecret));
    if (item.reqTrophies <= 0) return true;
    if (item.allowSPlusUnlock && hasSPlus) return true;
    return trophyCount >= item.reqTrophies;
  }

  function safeGet(key, fallback = '') {
    try { return global.localStorage?.getItem(key) ?? fallback; } catch { return fallback; }
  }
  function safeSet(key, val) {
    try { global.localStorage?.setItem(key, val); } catch {}
  }
  function safeRemove(key) {
    try { global.localStorage?.removeItem(key); } catch {}
  }

  function getOrCreateDefaultHandle() {
    let existing = safeGet(HANDLE_KEY, '').trim();
    if (existing) return existing;
    const num = Math.floor(1000 + Math.random() * 9000);
    existing = `Pirate #${num}`;
    safeSet(HANDLE_KEY, existing);
    return existing;
  }

  function buildPayloadSignature(displayName, snap, flairBadge = '', flairTitle = '') {
    const a = snap?.assignments || {};
    const aa = snap?.arcAssignments || {};
    const to = snap?.tierOrders || {};
    const ato = snap?.arcTierOrders || {};
    const sortedObj = obj => Object.keys(obj).sort().map(k => `${k}:${obj[k]}`).join(',');
    const sortedOrders = obj => ORDERED_TIERS.map(t => `${t}=[${Array.isArray(obj[t]) ? obj[t].join(',') : ''}]`).join(';');
    return `${displayName}|fb:${flairBadge}|ft:${flairTitle}|c:${sortedObj(a)}|co:${sortedOrders(to)}|a:${sortedObj(aa)}|ao:${sortedOrders(ato)}`;
  }

  function createAutoSyncManager() {
    const listeners = new Set();
    let timer = null;
    let inFlight = false;
    let rerunNeeded = false;
    let latestSnap = null;
    let backoffUntil = 0;
    let restoreHandler = null;

    let state = {
      autoEnabled: safeGet(AUTO_KEY, '1') !== '0',
      displayName: safeGet(NAME_KEY, ''),
      flairBadge: safeGet(BADGE_KEY, ''),
      flairTitle: safeGet(TITLE_KEY, ''),
      editToken: safeGet(TOKEN_KEY, ''),
      passcode: safeGet(PASSCODE_KEY, ''),
      lastSyncedSig: safeGet(LAST_SIG_KEY, ''),
      phase: 'idle', // idle | pending | syncing | synced | paused | offline | error
      message: '',
      lastSyncedAt: 0,
      characterCount: 0,
      arcCount: 0
    };

    const emit = patch => {
      state = { ...state, ...patch };
      listeners.forEach(fn => {
        try { fn(state); } catch {}
      });
    };

    const resolvedName = () => state.displayName.trim() || getOrCreateDefaultHandle();

    const hasVotes = snap => {
      if (!snap) return false;
      const cCount = Object.keys(snap.assignments || {}).filter(k => TIER_SCORE[snap.assignments[k]]).length;
      const aCount = Object.keys(snap.arcAssignments || {}).filter(k => TIER_SCORE[snap.arcAssignments[k]]).length;
      return (cCount + aCount) > 0;
    };

    async function doSync({ manual = false, keepalive = false } = {}) {
      if (global.location?.protocol === 'file:') {
        emit({ phase: 'offline', message: 'Local file mode — Community sync unavailable.' });
        return { ok: false };
      }
      const snap = latestSnap;
      if (!snap || !hasVotes(snap)) {
        emit({
          phase: state.autoEnabled ? 'idle' : 'paused',
          message: state.autoEnabled
            ? 'Rank any character or arc to auto-sync to Community.'
            : 'Auto-sync paused.'
        });
        return { ok: false };
      }
      const nameToSend = resolvedName();
      const sig = buildPayloadSignature(nameToSend, snap, state.flairBadge, state.flairTitle);
      if (!manual && (state.editToken || state.passcode) && sig === state.lastSyncedSig) {
        emit({
          phase: 'synced',
          message: `Synced as "${nameToSend}" (${Object.keys(snap.assignments || {}).length} chars · ${Object.keys(snap.arcAssignments || {}).length} arcs)`
        });
        return { ok: true, skipped: true };
      }
      if (inFlight && !keepalive) {
        rerunNeeded = true;
        return { ok: false, queued: true };
      }
      if (!manual && Date.now() < backoffUntil) {
        const waitMs = Math.max(1000, backoffUntil - Date.now());
        clearTimeout(timer);
        timer = setTimeout(() => { timer = null; doSync({ manual: false }); }, waitMs);
        return { ok: false, backedOff: true };
      }

      if (!keepalive) {
        inFlight = true;
        rerunNeeded = false;
        emit({ phase: 'syncing', message: 'Syncing to Community…' });
      }
      try {
        const payload = {
          displayName: nameToSend,
          flairBadge: state.flairBadge || '',
          flairTitle: state.flairTitle || '',
          editToken: state.editToken || undefined,
          passcode: state.passcode || undefined,
          assignments: snap.assignments || {},
          tierOrders: snap.tierOrders || {},
          arcAssignments: snap.arcAssignments || {},
          arcTierOrders: snap.arcTierOrders || {}
        };
        const res = await fetch('/api/community/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          keepalive,
          body: JSON.stringify(payload)
        });
        if (keepalive) return { ok: res.ok };
        const body = await res.json();
        if (!res.ok) {
          if (res.status === 429) {
            const retrySec = Number(res.headers.get('Retry-After')) || 30;
            backoffUntil = Date.now() + retrySec * 1000;
          }
          throw new Error(body.error || 'Could not sync to Community.');
        }
        const nextToken = body.editToken || state.editToken;
        const nextPasscode = body.passcode || state.passcode;
        if (nextToken) safeSet(TOKEN_KEY, nextToken);
        if (nextPasscode) safeSet(PASSCODE_KEY, nextPasscode);
        safeSet(LAST_SIG_KEY, sig);
        emit({
          editToken: nextToken,
          passcode: nextPasscode,
          lastSyncedSig: sig,
          phase: 'synced',
          lastSyncedAt: Date.now(),
          characterCount: body.characterCount ?? Object.keys(snap.assignments || {}).length,
          arcCount: body.arcCount ?? Object.keys(snap.arcAssignments || {}).length,
          message: body.updated
            ? `Auto-synced as "${body.displayName}" (${body.characterCount} chars · ${body.arcCount} arcs)`
            : `Synced as "${body.displayName}" (${body.characterCount} chars · ${body.arcCount} arcs)`
        });
        if (manual) global.GrandLineUI?.audio?.playDenDenMushi?.();
        return { ok: true, body };
      } catch (err) {
        if (!keepalive) {
          emit({
            phase: 'error',
            message: `Community sync paused: ${err.message || 'server unreachable'}`
          });
        }
        return { ok: false, error: err };
      } finally {
        if (!keepalive) {
          inFlight = false;
          if (rerunNeeded && state.autoEnabled) {
            rerunNeeded = false;
            schedule(latestSnap, 1500);
          }
        }
      }
    }

    function schedule(snap, delayMs = 2500) {
      if (snap) latestSnap = snap;
      if (global.location?.protocol === 'file:') {
        emit({ phase: 'offline', message: 'Local file mode — Community sync unavailable.' });
        return;
      }
      if (!state.autoEnabled) {
        clearTimeout(timer);
        timer = null;
        emit({ phase: 'paused', message: 'Auto-sync paused — local browser save still active.' });
        return;
      }
      if (!latestSnap || !hasVotes(latestSnap)) {
        clearTimeout(timer);
        timer = null;
        emit({ phase: 'idle', message: 'Rank any character or arc to auto-sync to Community.' });
        return;
      }
      const sig = buildPayloadSignature(resolvedName(), latestSnap, state.flairBadge, state.flairTitle);
      if ((state.editToken || state.passcode) && sig === state.lastSyncedSig) {
        if (state.phase !== 'synced') {
          emit({
            phase: 'synced',
            message: `Synced as "${resolvedName()}" (${Object.keys(latestSnap.assignments || {}).length} chars · ${Object.keys(latestSnap.arcAssignments || {}).length} arcs)`
          });
        }
        return;
      }
      clearTimeout(timer);
      emit({ phase: 'pending', message: 'Auto-sync queued…' });
      timer = setTimeout(() => {
        timer = null;
        doSync({ manual: false });
      }, delayMs);
    }

    function setDisplayName(name) {
      const clean = String(name || '').slice(0, 32);
      safeSet(NAME_KEY, clean);
      if (clean.trim()) safeSet(WELCOME_KEY, '1');
      emit({ displayName: clean });
      if (state.autoEnabled && latestSnap && hasVotes(latestSnap)) {
        schedule(latestSnap, 900);
      }
    }

    function setFlair(badge, title) {
      const nextBadge = badge !== undefined ? String(badge || '') : state.flairBadge;
      const nextTitle = title !== undefined ? String(title || '').slice(0, 32) : state.flairTitle;
      safeSet(BADGE_KEY, nextBadge);
      safeSet(TITLE_KEY, nextTitle);
      emit({ flairBadge: nextBadge, flairTitle: nextTitle });
      if (state.autoEnabled && latestSnap && hasVotes(latestSnap)) {
        schedule(latestSnap, 650);
      }
    }

    function needsWelcome() {
      if (safeGet(WELCOME_KEY, '') === '1') return false;
      if (safeGet(NAME_KEY, '').trim()) {
        safeSet(WELCOME_KEY, '1');
        return false;
      }
      return true;
    }

    function dismissWelcome(chosenName) {
      safeSet(WELCOME_KEY, '1');
      if (typeof chosenName === 'string' && chosenName.trim()) {
        setDisplayName(chosenName.trim());
      } else {
        getOrCreateDefaultHandle();
        emit({});
      }
    }

    function setAutoEnabled(enabled) {
      const next = Boolean(enabled);
      safeSet(AUTO_KEY, next ? '1' : '0');
      clearTimeout(timer);
      timer = null;
      emit({
        autoEnabled: next,
        phase: next ? (hasVotes(latestSnap) ? 'pending' : 'idle') : 'paused',
        message: next ? 'Auto-sync enabled.' : 'Auto-sync paused — local browser save still active.'
      });
      if (next && latestSnap && hasVotes(latestSnap)) {
        schedule(latestSnap, 400);
      }
    }

    async function removeSubmission() {
      if (!state.editToken && !state.passcode) return { ok: false };
      clearTimeout(timer);
      timer = null;
      emit({ phase: 'syncing', message: 'Removing your submission…' });
      try {
        const res = await fetch('/api/community/submission', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            editToken: state.editToken || undefined,
            passcode: state.passcode || undefined
          })
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'Could not remove submission.');
        safeRemove(TOKEN_KEY);
        safeRemove(PASSCODE_KEY);
        safeRemove(LAST_SIG_KEY);
        safeSet(AUTO_KEY, '0');
        emit({
          editToken: '',
          passcode: '',
          lastSyncedSig: '',
          autoEnabled: false,
          phase: 'paused',
          lastSyncedAt: Date.now(),
          message: 'Removed from Community (auto-sync paused).'
        });
        return { ok: true };
      } catch (err) {
        emit({ phase: 'error', message: `Remove failed: ${err.message}` });
        return { ok: false, error: err };
      }
    }

    async function restoreWithPasscode(rawCode) {
      if (global.location?.protocol === 'file:') {
        return { ok: false, error: 'Crew Passcode restore requires the online server.' };
      }
      const trimmed = String(rawCode || '').trim();
      if (!trimmed) return { ok: false, error: 'Enter your Crew Passcode (OP-XXXX-XXXX-XXXX-XXXX).' };
      clearTimeout(timer);
      timer = null;
      emit({ phase: 'syncing', message: 'Restoring logbook from Crew Passcode…' });
      try {
        const res = await fetch('/api/community/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ passcode: trimmed })
        });
        const body = await res.json();
        if (!res.ok) {
          const msg = body.error || 'Could not restore logbook.';
          emit({ phase: 'error', message: msg });
          return { ok: false, error: msg };
        }
        const restoredSnap = {
          assignments: body.assignments || {},
          tierOrders: body.tierOrders || {},
          arcAssignments: body.arcAssignments || {},
          arcTierOrders: body.arcTierOrders || {}
        };
        const cleanName = String(body.displayName || '').trim().slice(0, 32);
        const restoredBadge = String(body.flairBadge || '');
        const restoredTitle = String(body.flairTitle || '').slice(0, 32);
        const sig = buildPayloadSignature(cleanName || getOrCreateDefaultHandle(), restoredSnap, restoredBadge, restoredTitle);
        if (body.passcode) safeSet(PASSCODE_KEY, body.passcode);
        if (body.editToken) safeSet(TOKEN_KEY, body.editToken);
        else safeRemove(TOKEN_KEY);
        if (cleanName) safeSet(NAME_KEY, cleanName);
        safeSet(BADGE_KEY, restoredBadge);
        safeSet(TITLE_KEY, restoredTitle);
        safeSet(WELCOME_KEY, '1');
        safeSet(AUTO_KEY, '1');
        safeSet(LAST_SIG_KEY, sig);
        latestSnap = restoredSnap;
        if (typeof restoreHandler === 'function') {
          restoreHandler({
            ...restoredSnap,
            displayName: cleanName || body.displayName,
            characterCount: body.characterCount,
            arcCount: body.arcCount
          });
        }
        emit({
          displayName: cleanName,
          flairBadge: restoredBadge,
          flairTitle: restoredTitle,
          editToken: body.editToken || '',
          passcode: body.passcode || trimmed.toUpperCase(),
          lastSyncedSig: sig,
          autoEnabled: true,
          phase: 'synced',
          lastSyncedAt: Date.now(),
          characterCount: body.characterCount || Object.keys(restoredSnap.assignments).length,
          arcCount: body.arcCount || Object.keys(restoredSnap.arcAssignments).length,
          message: `Restored "${body.displayName}" (${body.characterCount} chars · ${body.arcCount} arcs)!`
        });
        global.GrandLineUI?.audio?.playDenDenMushi?.();
        return { ok: true, data: body };
      } catch (err) {
        const msg = err.message || 'Could not reach server to restore passcode.';
        emit({ phase: 'error', message: msg });
        return { ok: false, error: msg };
      }
    }

    function setRestoreHandler(fn) {
      restoreHandler = typeof fn === 'function' ? fn : null;
    }

    function flushIfPending() {
      if (!state.autoEnabled || !timer || !latestSnap || !hasVotes(latestSnap)) return;
      clearTimeout(timer);
      timer = null;
      doSync({ manual: false, keepalive: true });
    }

    if (typeof global.addEventListener === 'function') {
      global.addEventListener('pagehide', flushIfPending);
      if (typeof global.document?.addEventListener === 'function') {
        global.document.addEventListener('visibilitychange', () => {
          if (global.document.visibilityState === 'hidden') flushIfPending();
        });
      }
    }

    return {
      getState: () => state,
      getResolvedName: resolvedName,
      subscribe(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      schedule,
      syncNow: snap => {
        if (snap) latestSnap = snap;
        clearTimeout(timer);
        timer = null;
        return doSync({ manual: true });
      },
      setDisplayName,
      setFlair,
      setAutoEnabled,
      removeSubmission,
      restoreWithPasscode,
      setRestoreHandler,
      needsWelcome,
      dismissWelcome
    };
  }

  const autoSync = createAutoSyncManager();

  function scoreToTierLetter(score) {
    if (score >= 6.25) return 'S+';
    if (score >= 5.5) return 'S';
    if (score >= 4.5) return 'A';
    if (score >= 3.5) return 'B';
    if (score >= 2.5) return 'C';
    if (score >= 1.5) return 'D';
    return 'F';
  }

  function compareTwoRankers(rankerA, rankerB, charactersById, arcById, dbIndex) {
    const shared = [];
    const mutualLove = [];
    const mutualTrash = [];
    const eraBuckets = new Map();
    const mapA = rankerA?.assignments || {};
    const mapB = rankerB?.assignments || {};
    const arcsA = rankerA?.arcAssignments || {};
    const arcsB = rankerB?.arcAssignments || {};

    for (const [rawId, tierB] of Object.entries(mapB)) {
      const tierA = mapA[rawId];
      if (!tierA || !TIER_SCORE[tierA] || !TIER_SCORE[tierB]) continue;
      const c = charactersById[rawId];
      if (!c) continue;
      const sA = TIER_SCORE[tierA];
      const sB = TIER_SCORE[tierB];
      const delta = Math.abs(sA - sB);
      const item = { key: 'c-' + rawId, id: Number(rawId), name: c.name, sub: c.saga + ' Saga', char: c, tierA, tierB, delta, signedDelta: sA - sB };
      shared.push(item);
      if ((tierA === 'S' || tierA === 'S+') && (tierB === 'S' || tierB === 'S+')) {
        mutualLove.push(item);
      }
      if ((tierA === 'D' || tierA === 'F') && (tierB === 'D' || tierB === 'F')) {
        mutualTrash.push(item);
      }
      const meta = dbIndex?.getMeta?.(Number(rawId));
      const era = meta?.era || c.saga;
      if (era && era !== 'Special & Recurring') {
        const cur = eraBuckets.get(era) || { era, eraIdx: meta?.eraIdx ?? 99, sumA: 0, sumB: 0, count: 0 };
        cur.sumA += sA;
        cur.sumB += sB;
        cur.count += 1;
        eraBuckets.set(era, cur);
      }
    }

    for (const [arcId, tierB] of Object.entries(arcsB)) {
      const tierA = arcsA[arcId];
      if (!tierA || !TIER_SCORE[tierA] || !TIER_SCORE[tierB]) continue;
      const a = arcById[arcId];
      if (!a) continue;
      const sA = TIER_SCORE[tierA];
      const sB = TIER_SCORE[tierB];
      const delta = Math.abs(sA - sB);
      const item = { key: 'a-' + arcId, name: `${a.name} (Arc)`, sub: `${a.saga} · Ch. ${a.chapters}`, char: charactersById[a.featuredCharId], tierA, tierB, delta, signedDelta: sA - sB };
      shared.push(item);
      if (tierA === 'S' && tierB === 'S') mutualLove.push(item);
      if ((tierA === 'D' || tierA === 'F') && (tierB === 'D' || tierB === 'F')) mutualTrash.push(item);
    }

    if (shared.length === 0) {
      return { sharedCount: 0, exactMatches: 0, matchPct: null, title: 'Uncharted Waters', mutualLove: [], mutualTrash: [], beefs: [], eraDeltas: [] };
    }
    const avgDelta = shared.reduce((s, x) => s + x.delta, 0) / shared.length;
    const exactMatches = shared.filter(x => x.delta === 0).length;
    const matchPct = Math.max(0, Math.min(100, Math.round((1 - avgDelta / 5) * 100)));
    const title = matchPct >= 88
      ? 'Sworn Nakama'
      : matchPct >= 72
        ? 'Grand Line Allies'
        : matchPct >= 54
          ? 'Supernova Rivals'
          : 'Marine vs. Yonko Beef';
    const beefs = shared.filter(x => x.delta >= 1).sort((a, b) => b.delta - a.delta || Math.abs(b.signedDelta) - Math.abs(a.signedDelta)).slice(0, 12);
    mutualLove.sort((a, b) => (TIER_SCORE[b.tierA] + TIER_SCORE[b.tierB]) - (TIER_SCORE[a.tierA] + TIER_SCORE[a.tierB]));
    mutualTrash.sort((a, b) => (TIER_SCORE[a.tierA] + TIER_SCORE[a.tierB]) - (TIER_SCORE[b.tierA] + TIER_SCORE[b.tierB]));
    const eraDeltas = [...eraBuckets.values()]
      .filter(x => x.count >= 2)
      .sort((a, b) => a.eraIdx - b.eraIdx)
      .map(x => ({
        era: x.era,
        count: x.count,
        avgA: Number((x.sumA / x.count).toFixed(2)),
        avgB: Number((x.sumB / x.count).toFixed(2)),
        delta: Number(((x.sumA - x.sumB) / x.count).toFixed(2))
      }));

    return {
      sharedCount: shared.length,
      exactMatches,
      matchPct,
      title,
      mutualLove: mutualLove.slice(0, 12),
      mutualTrash: mutualTrash.slice(0, 12),
      beefs,
      eraDeltas
    };
  }

  function computeTasteStats(assignments, communityChars, dbIndex) {
    const myCounts = { 'S+': 0, S: 0, A: 0, B: 0, C: 0, D: 0, F: 0 };
    const crewCounts = { 'S+': 0, S: 0, A: 0, B: 0, C: 0, D: 0, F: 0 };
    let mySum = 0, myTotal = 0;
    let crewSum = 0, crewTotal = 0;
    const commById = new Map();

    for (const row of communityChars || []) {
      commById.set(Number(row.id), row);
      for (const t of ORDERED_TIERS) {
        const cnt = row.tierCounts?.[t] || 0;
        crewCounts[t] += cnt;
        crewSum += cnt * (TIER_SCORE[t] || 0);
        crewTotal += cnt;
      }
    }

    const groupAccum = () => new Map();
    const factions = groupAccum();
    const eras = groupAccum();
    const species = groupAccum();
    const origins = groupAccum();

    const addBucket = (map, key, mySc, crewSc, orderIdx = 99) => {
      if (!key) return;
      const cur = map.get(key) || { key, orderIdx, mySum: 0, myCount: 0, crewSum: 0, crewCount: 0 };
      cur.mySum += mySc;
      cur.myCount += 1;
      if (crewSc != null) {
        cur.crewSum += crewSc;
        cur.crewCount += 1;
      }
      map.set(key, cur);
    };

    for (const [rawId, tier] of Object.entries(assignments || {})) {
      const sc = TIER_SCORE[tier];
      if (!sc) continue;
      myCounts[tier] = (myCounts[tier] || 0) + 1;
      mySum += sc;
      myTotal += 1;
      const id = Number(rawId);
      const comm = commById.get(id);
      const crewSc = comm ? comm.avgScore : null;
      const meta = dbIndex?.getMeta?.(id);
      if (!meta) continue;
      if (meta.fc && meta.fc !== 'Other / Independent') addBucket(factions, meta.fc, sc, crewSc);
      if (meta.era && meta.era !== 'Special & Recurring') addBucket(eras, meta.era, sc, crewSc, meta.eraIdx ?? 99);
      if (meta.spCat) addBucket(species, meta.spCat, sc, crewSc);
      if (meta.o && !/^(Unknown|—|-)$/i.test(meta.o)) {
        const sea = meta.o.split('(')[0].split(',')[0].trim();
        if (sea) addBucket(origins, sea, sc, crewSc);
      }
    }

    const finalize = (map, minCount = 2) => [...map.values()]
      .filter(x => x.myCount >= minCount)
      .map(x => {
        const myAvg = Number((x.mySum / x.myCount).toFixed(2));
        const crewAvg = x.crewCount > 0 ? Number((x.crewSum / x.crewCount).toFixed(2)) : null;
        return {
          key: x.key,
          orderIdx: x.orderIdx,
          count: x.myCount,
          myAvg,
          myTier: scoreToTierLetter(myAvg),
          crewAvg,
          delta: crewAvg !== null ? Number((myAvg - crewAvg).toFixed(2)) : null
        };
      });

    const factionList = finalize(factions, 2).sort((a, b) => b.myAvg - a.myAvg || b.count - a.count);
    const eraList = finalize(eras, 2).sort((a, b) => a.orderIdx - b.orderIdx);
    const speciesList = finalize(species, 2).sort((a, b) => b.myAvg - a.myAvg || b.count - a.count);
    const originList = finalize(origins, 2).sort((a, b) => b.myAvg - a.myAvg || b.count - a.count);

    return {
      myTotal,
      myAvg: myTotal ? Number((mySum / myTotal).toFixed(2)) : null,
      crewTotal,
      crewAvg: crewTotal ? Number((crewSum / crewTotal).toFixed(2)) : null,
      distribution: ORDERED_TIERS.map(t => ({
        tier: t,
        myCount: myCounts[t] || 0,
        myPct: myTotal ? Number(((myCounts[t] / myTotal) * 100).toFixed(1)) : 0,
        crewPct: crewTotal ? Number(((crewCounts[t] / crewTotal) * 100).toFixed(1)) : 0
      })),
      topFactions: factionList.slice(0, 6),
      bottomFactions: factionList.length > 4 ? [...factionList].reverse().slice(0, 4) : [],
      eras: eraList,
      species: speciesList.slice(0, 8),
      origins: originList.slice(0, 8)
    };
  }

  async function loadPortraitImageForCanvas(charId) {
    const rec = typeof global.getEmbeddedPortrait === 'function' ? global.getEmbeddedPortrait(charId) : null;
    if (!rec?.src) return null;
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const t = setTimeout(() => resolve(null), 3000);
      img.onload = () => { clearTimeout(t); resolve(img.naturalWidth > 0 ? { img, rec } : null); };
      img.onerror = () => { clearTimeout(t); resolve(null); };
      img.src = rec.src;
    });
  }

  async function exportBeefCardPNG({ nameA, nameB, summary, tierInfo }) {
    const W = 1200, H = 630;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d', { alpha: false }) || canvas.getContext('2d');

    // Deep maritime parchment & navy spread
    ctx.fillStyle = '#0d2230';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#d4ae62';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.strokeStyle = 'rgba(212,174,98,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    // Header
    ctx.fillStyle = '#d4ae62';
    ctx.font = 'bold 14px "Cinzel", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('WORLD ECONOMIC JOURNAL · CREW RIVALRY DISPATCH', W / 2, 56);

    ctx.fillStyle = '#f8ecd1';
    ctx.font = 'bold 44px "Pirata One", Georgia, serif';
    ctx.fillText(`${nameA}  vs.  ${nameB}`, W / 2, 108);

    ctx.fillStyle = '#e8c15a';
    ctx.font = 'bold 24px "Cinzel", Georgia, serif';
    const matchText = summary.matchPct !== null
      ? `${summary.matchPct}% MATCH  ·  ${summary.title.toUpperCase()}  ·  ${summary.sharedCount} SHARED`
      : 'UNCHARTED WATERS';
    ctx.fillText(matchText, W / 2, 148);

    ctx.fillStyle = 'rgba(212,174,98,0.4)';
    ctx.fillRect(54, 172, W - 108, 2);

    const love = (summary.mutualLove || []).slice(0, 3);
    const beef = (summary.beefs || []).slice(0, 3);
    const neededIds = [...new Set([...love, ...beef].map(x => x.char?.id).filter(Number.isInteger))];
    const loaded = await Promise.all(neededIds.map(async id => [id, await loadPortraitImageForCanvas(id)]));
    const imgMap = new Map(loaded);

    const drawPortrait = (charId, x, y, size) => {
      ctx.fillStyle = '#1b384a';
      ctx.fillRect(x, y, size, size);
      const entry = imgMap.get(charId);
      if (entry?.img) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, size, size);
        ctx.clip();
        if (typeof global.drawPortraitDisplay === 'function') {
          global.drawPortraitDisplay(ctx, entry.img, entry.rec, charId, x, y, size, '#1b384a');
        } else {
          ctx.drawImage(entry.img, x, y, size, size);
        }
        ctx.restore();
      }
      ctx.strokeStyle = '#d4ae62';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, size, size);
    };

    const drawTierPill = (tier, x, y) => {
      const info = tierInfo?.[tier] || { bg: '#666', text: '#fff' };
      ctx.fillStyle = info.bg;
      ctx.fillRect(x, y, 42, 26);
      ctx.fillStyle = info.text;
      ctx.font = 'bold 14px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tier, x + 21, y + 13);
    };

    // Left column: Mutual S-Tier Love
    const leftX = 56;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#7de2a7';
    ctx.font = 'bold 15px "Cinzel", Georgia, serif';
    ctx.fillText('MUTUAL S-TIER FAVORITES', leftX, 212);

    if (love.length === 0) {
      ctx.fillStyle = '#9db4bd';
      ctx.font = 'italic 18px "EB Garamond", Georgia, serif';
      ctx.fillText('No shared S-tier legends yet.', leftX, 265);
    } else {
      love.forEach((item, i) => {
        const y = 230 + i * 110;
        ctx.fillStyle = '#132d3d';
        ctx.fillRect(leftX, y, 520, 94);
        ctx.strokeStyle = 'rgba(125,226,167,0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(leftX, y, 520, 94);
        if (item.char) drawPortrait(item.char.id, leftX + 12, y + 12, 70);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#f6ebd2';
        ctx.font = 'bold 22px "EB Garamond", Georgia, serif';
        ctx.fillText(item.name.split(' / ')[0].slice(0, 26), leftX + 98, y + 40);
        ctx.fillStyle = '#9db4bd';
        ctx.font = '14px "EB Garamond", Georgia, serif';
        ctx.fillText(item.sub || '', leftX + 98, y + 64);
        drawTierPill(item.tierA, leftX + 412, y + 34);
        drawTierPill(item.tierB, leftX + 462, y + 34);
      });
    }

    // Right column: Biggest Beef
    const rightX = 624;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f28478';
    ctx.font = 'bold 15px "Cinzel", Georgia, serif';
    ctx.fillText('BIGGEST CREW BEEFS', rightX, 212);

    if (beef.length === 0) {
      ctx.fillStyle = '#9db4bd';
      ctx.font = 'italic 18px "EB Garamond", Georgia, serif';
      ctx.fillText('Zero beef — total crew harmony!', rightX, 265);
    } else {
      beef.forEach((item, i) => {
        const y = 230 + i * 110;
        ctx.fillStyle = '#1b2430';
        ctx.fillRect(rightX, y, 520, 94);
        ctx.strokeStyle = 'rgba(242,132,120,0.4)';
        ctx.lineWidth = 1;
        ctx.strokeRect(rightX, y, 520, 94);
        if (item.char) drawPortrait(item.char.id, rightX + 12, y + 12, 70);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#f6ebd2';
        ctx.font = 'bold 22px "EB Garamond", Georgia, serif';
        ctx.fillText(item.name.split(' / ')[0].slice(0, 24), rightX + 98, y + 38);
        ctx.fillStyle = '#f2a298';
        ctx.font = 'bold 13px "Cinzel", Georgia, serif';
        ctx.fillText(`${item.delta}-TIER CLASH`, rightX + 98, y + 64);
        drawTierPill(item.tierA, rightX + 408, y + 34);
        ctx.fillStyle = '#d4ae62';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('vs', rightX + 458, y + 47);
        drawTierPill(item.tierB, rightX + 468, y + 34);
      });
    }

    // Footer
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#a8bec7';
    ctx.font = 'italic 14px "EB Garamond", Georgia, serif';
    ctx.fillText('One Piece Ranker · Egghead Edition (Ep. 1138 / Ch. 1104)', W / 2, H - 34);

    return new Promise(resolve => {
      canvas.toBlob(blob => {
        if (!blob) return resolve(null);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `one-piece-crew-beef-${nameA.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-vs-${nameB.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        resolve(blob);
      }, 'image/png');
    });
  }

  function CommunityView({
    assignments,
    tierOrders,
    arcAssignments,
    arcTierOrders,
    characters,
    charactersById,
    bountyLabel,
    tierInfo,
    sagaColors,
    PortraitComponent,
    trophyCount = 0,
    hasSPlus = false,
    onOpenDossier,
    onSendToBattle
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useMemo, useCallback, useRef } = React;
    const arcById = (global.ArcRanker && global.ArcRanker.ARC_BY_ID) || {};

    const renderFlair = (badgeId, title) => {
      const b = BADGE_BY_ID[badgeId];
      if ((!b || !b.id) && !title) return null;
      return e('span', { className: 'gl-crew-flair' },
        b && b.id && (b.img
          ? e('img', { src: b.img, alt: b.label, title: b.label, className: 'gl-crew-flair-img' })
          : e('span', { className: 'gl-crew-flair-emoji', title: b.label }, b.icon)),
        title && e('span', { className: 'gl-crew-flair-title' }, title)
      );
    };

    const [subTab, setSubTab] = useState('characters');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [rivalLoading, setRivalLoading] = useState('');
    const [rankerCache, setRankerCache] = useState(() => ({}));
    const [compareLeftId, setCompareLeftId] = useState('__LOCAL__');
    const [compareRightId, setCompareRightId] = useState('');
    const [compareFilter, setCompareFilter] = useState('beef'); // 'beef' | 'love' | 'trash'
    const [beefExportBusy, setBeefExportBusy] = useState(false);
    const [rivalError, setRivalError] = useState('');
    const [jollyPrompt, setJollyPrompt] = useState('');
    const [jollyBusy, setJollyBusy] = useState(false);
    const [jollyError, setJollyError] = useState('');
    const [jollyPreview, setJollyPreview] = useState(() => {
      try { return global.localStorage?.getItem('op-jolly-roger-v1') || ''; } catch { return ''; }
    });

    const [syncInfo, setSyncInfo] = useState(() => autoSync.getState());
    const [submitBusy, setSubmitBusy] = useState(false);

    useEffect(() => autoSync.subscribe(next => setSyncInfo({ ...next })), []);

    const displayName = syncInfo.displayName;
    const editToken = syncInfo.editToken;
    const autoEnabled = syncInfo.autoEnabled;
    const submitStatus = syncInfo.message;

    const [query, setQuery] = useState('');
    const [sagaFilter, setSagaFilter] = useState('All');
    const [sortBy, setSortBy] = useState('bayesian');
    const [minVotes, setMinVotes] = useState(1);
    const [limit, setLimit] = useState(50);

    const myCharCount = Object.keys(assignments || {}).length;
    const myArcCount = Object.keys(arcAssignments || {}).length;

    const fetchSummary = useCallback(async () => {
      setLoading(true);
      setError('');
      try {
        const res = await fetch('/api/community/summary', { credentials: 'same-origin', cache: 'no-store' });
        if (!res.ok) throw new Error('Unavailable');
        setData(await res.json());
      } catch {
        setError('Could not connect to the Community server. Start the Ranker via START-RANKER.cmd or npm start to view & publish aggregate rankings.');
      } finally {
        setLoading(false);
      }
    }, []);

    useEffect(() => { fetchSummary(); }, [fetchSummary, syncInfo.lastSyncedAt]);

    const handlePublish = async ev => {
      ev.preventDefault();
      if (submitBusy || (myCharCount === 0 && myArcCount === 0)) return;
      setSubmitBusy(true);
      try {
        const out = await autoSync.syncNow({ assignments, tierOrders, arcAssignments, arcTierOrders });
        if (out?.ok) await fetchSummary();
      } finally {
        setSubmitBusy(false);
      }
    };

    const handleGenerateJollyRoger = async ({ autoFromSPlus = false } = {}) => {
      if (jollyBusy) return;
      setJollyBusy(true);
      setJollyError('');
      try {
        const sPlusEntry = Object.entries(assignments || {}).find(([, t]) => t === 'S+');
        const favId = sPlusEntry ? Number(sPlusEntry[0]) : null;
        const res = await fetch('/api/community/jolly-roger', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            prompt: autoFromSPlus ? '' : jollyPrompt.trim(),
            displayName: autoSync.getResolvedName(),
            favoriteCharId: Number.isInteger(favId) ? favId : undefined,
            editToken: syncInfo.editToken || undefined,
            passcode: syncInfo.passcode || undefined
          })
        });
        const body = await res.json();
        if (!res.ok) {
          setJollyError(body.error || 'Could not generate Jolly Roger.');
          return;
        }
        const url = body.jollyRogerUrl || body.dataUrl || '';
        setJollyPreview(url);
        try { if (body.jollyRogerUrl) global.localStorage?.setItem('op-jolly-roger-v1', body.jollyRogerUrl); } catch {}
        if (body.attached) await fetchSummary();
        global.GrandLineSFX?.play?.('stamp');
      } catch {
        setJollyError('Could not reach server to generate Jolly Roger.');
      } finally {
        setJollyBusy(false);
      }
    };

    const handleDelete = async () => {
      if ((!editToken && !syncInfo.passcode) || submitBusy) return;
      if (!window.confirm('Remove your ranking from the community aggregate? Auto-sync will pause until you turn it back on.')) return;
      setSubmitBusy(true);
      try {
        const out = await autoSync.removeSubmission();
        if (out?.ok) await fetchSummary();
      } finally {
        setSubmitBusy(false);
      }
    };

    const sagas = useMemo(() => ['All', ...Object.keys(sagaColors || {})], [sagaColors]);

    const sortRows = useCallback(rows => {
      const list = [...rows];
      if (sortBy === 'avg') list.sort((a, b) => b.avgScore - a.avgScore || b.voteCount - a.voteCount);
      else if (sortBy === 'controversial') list.sort((a, b) => b.stdDev - a.stdDev || b.voteCount - a.voteCount);
      else if (sortBy === 'stier') list.sort((a, b) => b.sTierRate - a.sTierRate || b.tierCounts.S - a.tierCounts.S);
      else if (sortBy === 'votes') list.sort((a, b) => b.voteCount - a.voteCount || b.avgScore - a.avgScore);
      else list.sort((a, b) => b.bayesianScore - a.bayesianScore || b.avgScore - a.avgScore);
      return list;
    }, [sortBy]);

    const filteredChars = useMemo(() => {
      if (!data?.characters) return [];
      const q = query.trim().toLowerCase();
      return sortRows(data.characters.filter(row => {
        if (row.voteCount < minVotes) return false;
        if (sortBy === 'controversial' && row.voteCount < 2) return false;
        const c = charactersById[row.id];
        if (!c) return false;
        if (sagaFilter !== 'All' && c.saga !== sagaFilter) return false;
        if (q && !`${c.name} ${c.aff || ''} ${c.saga || ''}`.toLowerCase().includes(q)) return false;
        return true;
      }));
    }, [data, query, sagaFilter, minVotes, sortBy, sortRows, charactersById]);

    const filteredArcs = useMemo(() => {
      if (!data?.arcs) return [];
      const q = query.trim().toLowerCase();
      return sortRows(data.arcs.filter(row => {
        if (row.voteCount < minVotes) return false;
        const a = arcById[row.id];
        if (!a) return false;
        if (sagaFilter !== 'All' && a.saga !== sagaFilter) return false;
        if (q && !`${a.name} ${a.saga} ${a.chapters}`.toLowerCase().includes(q)) return false;
        return true;
      }));
    }, [data, query, sagaFilter, minVotes, sortRows, arcById]);

    const hotTakes = useMemo(() => {
      if (!data) return [];
      const takes = [];
      for (const row of data.characters || []) {
        const myTier = assignments[row.id];
        if (!myTier || !TIER_SCORE[myTier] || !row.voteCount) continue;
        const c = charactersById[row.id];
        if (!c) continue;
        const diff = TIER_SCORE[myTier] - row.avgScore;
        if (Math.abs(diff) >= 0.75) {
          takes.push({
            key: 'c-' + row.id,
            name: c.name,
            sub: `${c.aff || ''} · ${c.saga}`,
            char: c,
            myTier,
            consensusTier: row.consensusTier,
            avgScore: row.avgScore,
            diff
          });
        }
      }
      for (const row of data.arcs || []) {
        const myTier = arcAssignments[row.id];
        if (!myTier || !TIER_SCORE[myTier] || !row.voteCount) continue;
        const a = arcById[row.id];
        if (!a) continue;
        const diff = TIER_SCORE[myTier] - row.avgScore;
        if (Math.abs(diff) >= 0.75) {
          takes.push({
            key: 'a-' + row.id,
            name: `${a.name} (Arc)`,
            sub: `${a.saga} · Ch. ${a.chapters}`,
            char: charactersById[a.featuredCharId],
            myTier,
            consensusTier: row.consensusTier,
            avgScore: row.avgScore,
            diff
          });
        }
      }
      takes.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
      return takes.slice(0, 30);
    }, [data, assignments, arcAssignments, charactersById, arcById]);

    const controversial = useMemo(() => {
      if (!data) return [];
      const items = [];
      for (const row of data.characters || []) {
        if (row.voteCount < 2 || row.stdDev <= 0) continue;
        const c = charactersById[row.id];
        if (!c) continue;
        items.push({
          key: 'c-' + row.id,
          name: c.name,
          sub: `${c.aff || '—'} · ${c.saga}`,
          char: c,
          row,
          myTier: assignments[row.id]
        });
      }
      for (const row of data.arcs || []) {
        if (row.voteCount < 2 || row.stdDev <= 0) continue;
        const a = arcById[row.id];
        if (!a) continue;
        items.push({
          key: 'a-' + row.id,
          name: `${a.name} (Arc)`,
          sub: `${a.saga} · Ch. ${a.chapters}`,
          char: charactersById[a.featuredCharId],
          row,
          myTier: arcAssignments[row.id]
        });
      }
      items.sort((a, b) => b.row.stdDev - a.row.stdDev || b.row.voteCount - a.row.voteCount);
      return items.slice(0, 30);
    }, [data, assignments, arcAssignments, charactersById, arcById]);

    const loadRankerById = useCallback(async id => {
      if (!id || id === '__LOCAL__') return null;
      if (rankerCache[id]) return rankerCache[id];
      const res = await fetch(`/api/community/ranker?id=${encodeURIComponent(id)}`, {
        credentials: 'same-origin',
        cache: 'no-store'
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || 'Could not load ranker.');
      setRankerCache(prev => ({ ...prev, [id]: body }));
      return body;
    }, [rankerCache]);

    const openComparePair = useCallback(async (leftId, rightId) => {
      if (!rightId) return;
      setRivalLoading(rightId);
      setRivalError('');
      try {
        await Promise.all([
          leftId && leftId !== '__LOCAL__' ? loadRankerById(leftId) : null,
          rightId && rightId !== '__LOCAL__' ? loadRankerById(rightId) : null
        ]);
        setCompareLeftId(leftId || '__LOCAL__');
        setCompareRightId(rightId);
        global.GrandLineUI?.audio?.playPageFlip?.();
      } catch (err) {
        setRivalError(err.message || 'Could not compare rankings.');
      } finally {
        setRivalLoading('');
      }
    }, [loadRankerById]);

    const autoComparedRef = useRef(false);

    const handleCompareFriend = useCallback(async contributor => {
      if (!contributor?.id) return;
      setSubTab('contributors');
      await openComparePair('__LOCAL__', contributor.id);
    }, [openComparePair]);

    const myResolvedNameLower = (autoSync.getResolvedName() || '').trim().toLowerCase();
    const otherContributors = useMemo(() => {
      if (!Array.isArray(data?.contributors)) return [];
      return data.contributors.filter(c => (c.displayName || '').trim().toLowerCase() !== myResolvedNameLower);
    }, [data, myResolvedNameLower]);

    // Auto-open You vs. top friend immediately upon visiting Rankers & Compare
    useEffect(() => {
      if (subTab !== 'contributors' || compareRightId || rivalLoading || autoComparedRef.current) return;
      const firstOther = otherContributors[0] || data?.contributors?.[0];
      if (!firstOther?.id) return;
      autoComparedRef.current = true;
      openComparePair('__LOCAL__', firstOther.id);
    }, [subTab, compareRightId, rivalLoading, otherContributors, data, openComparePair]);

    const localRankerObj = useMemo(() => ({
      id: '__LOCAL__',
      displayName: autoSync.getResolvedName(),
      flairBadge: syncInfo.flairBadge || '',
      flairTitle: syncInfo.flairTitle || '',
      assignments,
      arcAssignments
    }), [syncInfo.displayName, syncInfo.flairBadge, syncInfo.flairTitle, assignments, arcAssignments]);

    const leftCompareObj = compareLeftId === '__LOCAL__' ? localRankerObj : (rankerCache[compareLeftId] || null);
    const rightCompareObj = compareRightId === '__LOCAL__' ? localRankerObj : (rankerCache[compareRightId] || null);

    const rivalrySummary = useMemo(() => {
      if (!leftCompareObj || !rightCompareObj || leftCompareObj.id === rightCompareObj.id) return null;
      return compareTwoRankers(leftCompareObj, rightCompareObj, charactersById, arcById, global.CharacterDBIndex);
    }, [leftCompareObj, rightCompareObj, charactersById, arcById]);

    const tasteStats = useMemo(() => {
      if (!data) return null;
      return computeTasteStats(assignments, data.characters || [], global.CharacterDBIndex);
    }, [data, assignments]);

    const renderMiniSparkbar = tierCounts => {
      if (!tierCounts) return null;
      const total = ORDERED_TIERS.reduce((s, t) => s + (tierCounts[t] || 0), 0);
      if (!total) return null;
      return e('div', {
        className: 'gl-mini-sparkbar',
        title: ORDERED_TIERS.map(t => `${t}: ${tierCounts[t] || 0}`).join(' · ')
      }, ORDERED_TIERS.map(t => {
        const cnt = tierCounts[t] || 0;
        if (!cnt) return null;
        const info = tierInfo[t] || { bg: '#666' };
        return e('span', { key: t, style: { width: `${(cnt / total) * 100}%`, background: info.bg } });
      }));
    };

    const renderBar = row => {
      const total = Math.max(1, row.voteCount);
      return e('div', {
        className: 'opx-dist-bar',
        title: ORDERED_TIERS.map(t => `${t}: ${row.tierCounts[t] || 0}`).join(' · ')
      }, ORDERED_TIERS.map(t => {
        const cnt = row.tierCounts[t] || 0;
        if (!cnt) return null;
        const info = tierInfo[t] || { bg: '#666', text: '#fff' };
        return e('div', { key: t, style: { width: `${(cnt / total) * 100}%`, background: info.bg, color: info.text } },
          cnt / total >= 0.16 ? t : ''
        );
      }));
    };

    return e('section', { className: 'opx-workspace opx-workspace--community', 'aria-label': 'Community Aggregate Rankings' },
      e('header', { className: 'opx-wej-masthead' },
        e('div', { className: 'opx-wej-kicker' },
          e('span', null, 'WORLD ECONOMIC JOURNAL'),
          e('span', { className: 'opx-wej-stamp' }, 'BIG NEWS!'),
          e('span', null, 'EP. 1138 / CH. 1104 EDITION')
        ),
        e('div', { className: 'opx-wej-crest' },
          e('img', { src: 'assets/ui-icons/news-coo.png', alt: '', 'aria-hidden': true, className: 'gl-wej-emblem is-newscoo' }),
          e('h2', { className: 'opx-wej-title' }, 'Grand Line Consensus'),
          e('img', {
            src: 'assets/ui-icons/compass-rose.png',
            alt: '',
            'aria-hidden': true,
            className: 'gl-wej-emblem is-compass',
            style: { cursor: 'pointer' },
            onClick: ev => {
              const el = ev.currentTarget;
              const now = Date.now();
              const prev = Number(el.dataset.lastTap || 0);
              const n = (now - prev < 1200) ? (Number(el.dataset.taps || 0) + 1) : 1;
              el.dataset.lastTap = String(now);
              el.dataset.taps = String(n);
              if (n >= 3) {
                el.dataset.taps = '0';
                global.GrandLineSecrets?.togglePoneglyph?.();
              } else if (global.GrandLineSecrets?.getState?.().poneglyphMode) {
                global.GrandLineSecrets.togglePoneglyph(true);
              }
            }
          })
        ),
        e('p', { className: 'opx-wej-deck' }, 'Live crew-wide character & story arc standings, Bayesian-weighted rankings, and your sharpest hot takes against the fleet.')
      ),
      e('div', { className: 'opx-card opx-wej-dispatch' },
        e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 } },
          e('div', null,
            e('h3', { className: 'opx-dispatch-title' }, 'Live Logbook Auto-Sync to Morgans'),
            e('p', { style: { margin: 0, fontSize: 14 } }, 'Your Character & Story Arc rankings automatically sync to the crew leaderboard as you rank. Set your pirate name below so friends recognize you!')
          ),
          global.GrandLineUI?.CaptainsCardButton && characters && e(global.GrandLineUI.CaptainsCardButton, {
            characters,
            assignments,
            tierOrders,
            arcAssignments,
            arcTierOrders,
            bountyLabel,
            tierInfo
          })
        ),
        e('form', { className: 'opx-comm-form', onSubmit: handlePublish },
          e('input', {
            type: 'text',
            maxLength: 32,
            placeholder: `Pirate name (currently ${autoSync.getResolvedName()})`,
            'aria-label': 'Display name',
            value: displayName,
            onChange: ev => autoSync.setDisplayName(ev.target.value)
          }),
          e('button', {
            type: 'submit',
            className: 'opx-comm-btn',
            disabled: submitBusy || syncInfo.phase === 'syncing' || (myCharCount === 0 && myArcCount === 0)
          }, submitBusy || syncInfo.phase === 'syncing'
            ? 'Syncing…'
            : `Sync Now (${myCharCount} chars · ${myArcCount} arcs)`),
          (editToken || syncInfo.passcode) && e('button', {
            type: 'button',
            className: 'opx-comm-btn is-danger',
            disabled: submitBusy || syncInfo.phase === 'syncing',
            onClick: handleDelete
          }, 'Remove Mine')
        ),
        e('div', { className: 'gl-flair-picker' },
          e('label', { className: 'gl-flair-field' },
            e('span', null, 'Crew Badge'),
            e('select', {
              'aria-label': 'Crew Badge Flair',
              value: syncInfo.flairBadge || '',
              onChange: ev => {
                autoSync.setFlair(ev.target.value, undefined);
                if (global.GrandLineSFX) global.GrandLineSFX.play('equip-cosmetic');
              }
            }, CREW_BADGES.filter(b => !b.reqSecret || isFlairUnlocked(b, trophyCount, hasSPlus)).map(b => {
              const unlocked = isFlairUnlocked(b, trophyCount, hasSPlus);
              return e('option', { key: b.id || 'none', value: b.id, disabled: !unlocked },
                unlocked
                  ? `${b.id ? b.icon + ' ' : ''}${b.label}${b.reqSecret ? ' (Secret)' : ''}`
                  : `🔒 ${b.label} (${b.reqTrophies} trophies${b.allowSPlusUnlock ? ' or S+' : ''})`
              );
            }))
          ),
          e('label', { className: 'gl-flair-field' },
            e('span', null, 'Pirate Title'),
            e('select', {
              'aria-label': 'Pirate Title Flair',
              value: syncInfo.flairTitle || '',
              onChange: ev => {
                autoSync.setFlair(undefined, ev.target.value);
                if (global.GrandLineSFX) global.GrandLineSFX.play('equip-cosmetic');
              }
            }, CREW_TITLES.filter(t => !t.reqSecret || isFlairUnlocked(t, trophyCount, hasSPlus)).map(t => {
              const unlocked = isFlairUnlocked(t, trophyCount, hasSPlus);
              return e('option', { key: t.title || 'none', value: t.title, disabled: !unlocked },
                unlocked
                  ? (t.title ? `${t.title}${t.reqSecret ? ' (Secret)' : ''}` : 'No Title')
                  : `🔒 ${t.title} (${t.reqTrophies} trophies${t.allowSPlusUnlock ? ' or S+' : ''})`
              );
            }))
          ),
          (syncInfo.flairBadge || syncInfo.flairTitle || jollyPreview) && e('div', { className: 'gl-flair-preview' },
            jollyPreview && e('img', { src: jollyPreview, alt: 'Your transparent Jolly Roger', className: 'gl-jolly-crest is-preview' }),
            e('strong', null, autoSync.getResolvedName()),
            renderFlair(syncInfo.flairBadge, syncInfo.flairTitle)
          )
        ),
        e('details', { className: 'gl-jolly-studio' },
          e('summary', null, '🏴‍☠️ Custom Transparent Jolly Roger (Nano Banana 3)'),
          e('div', { className: 'gl-jolly-studio-body' },
            jollyPreview && e('img', { src: jollyPreview, alt: 'Your pirate crew Jolly Roger emblem', className: 'gl-jolly-studio-img' }),
            e('div', { className: 'gl-jolly-studio-controls' },
              e('p', { style: { margin: '0 0 6px', fontSize: 13 } }, 'Generate an authentic Oda-style transparent pirate emblem saved to your Community profile.'),
              e('div', { className: 'gl-jolly-studio-row' },
                e('input', {
                  type: 'text',
                  maxLength: 200,
                  placeholder: 'e.g. "Chef skull with crossed spatulas & blue flames"',
                  'aria-label': 'Describe your Jolly Roger motif',
                  value: jollyPrompt,
                  disabled: jollyBusy,
                  onChange: ev => setJollyPrompt(ev.target.value)
                }),
                e('button', {
                  type: 'button',
                  className: 'opx-comm-btn',
                  disabled: jollyBusy,
                  onClick: () => handleGenerateJollyRoger({ autoFromSPlus: false })
                }, jollyBusy ? 'Inking Emblem…' : 'Generate Emblem'),
                hasSPlus && e('button', {
                  type: 'button',
                  className: 'opx-comm-btn is-secondary',
                  disabled: jollyBusy,
                  onClick: () => handleGenerateJollyRoger({ autoFromSPlus: true })
                }, 'Auto from S+ #1')
              ),
              jollyError && e('div', { className: 'opx-error', role: 'alert', style: { marginTop: 6 } }, jollyError)
            )
          )
        ),
        e('div', { className: 'gl-autosync-row' },
          e('label', { className: 'gl-autosync-toggle' },
            e('input', {
              type: 'checkbox',
              checked: autoEnabled,
              onChange: ev => autoSync.setAutoEnabled(ev.target.checked)
            }),
            e('span', null, 'Auto-sync rankings to Community')
          ),
          e('span', {
            className: 'gl-autosync-badge ' + (
              syncInfo.phase === 'syncing' || syncInfo.phase === 'pending' ? 'is-syncing'
                : syncInfo.phase === 'paused' ? 'is-paused'
                  : syncInfo.phase === 'offline' ? 'is-offline'
                    : syncInfo.phase === 'error' ? 'is-error'
                      : ''
            ),
            role: 'status',
            'aria-live': 'polite'
          }, submitStatus || (autoEnabled ? 'Auto-sync ON' : 'Auto-sync paused'))
        ),
        e(PasscodePanel, { syncInfo, compact: false })
      ),

      data && e('div', { className: 'opx-stats' },
        e('div', { className: 'opx-stat' }, e('strong', null, data.stats.totalSubmissions), e('span', null, 'Rankers')),
        e('div', { className: 'opx-stat' }, e('strong', null, data.stats.totalCharacterVotes.toLocaleString()), e('span', null, 'Character Votes')),
        e('div', { className: 'opx-stat' }, e('strong', null, data.stats.totalArcVotes.toLocaleString()), e('span', null, 'Arc Votes')),
        e('button', {
          type: 'button',
          className: 'opx-comm-btn',
          style: { marginLeft: 'auto' },
          onClick: fetchSummary,
          disabled: loading
        }, loading ? 'Refreshing…' : '↻ Refresh')
      ),

      error && e('div', { className: 'opx-error', role: 'alert' }, error),

      !loading && otherContributors.length > 0 && e('div', { className: 'gl-quick-compare-strip', role: 'region', 'aria-label': 'Instant 1-tap friend comparison' },
        e('span', { className: 'gl-quick-compare-label' }, '1-Tap Compare vs. You:'),
        e('div', { className: 'gl-quick-compare-pills' },
          otherContributors.slice(0, 8).map(c => e('button', {
            key: c.id,
            type: 'button',
            className: 'gl-quick-compare-pill' + (subTab === 'contributors' && compareLeftId === '__LOCAL__' && compareRightId === c.id ? ' is-active' : ''),
            disabled: rivalLoading === c.id,
            onClick: () => handleCompareFriend(c)
          },
            rivalLoading === c.id ? `Loading ${c.displayName}…` : `⚔ ${c.displayName}`
          ))
        )
      ),

      e('div', { className: 'opx-tabs', role: 'tablist', 'aria-label': 'Community views', style: { marginBottom: 14 } },
        [
          ['characters', `Characters (${data?.characters?.length || 0})`],
          ['arcs', `Story Arcs (${data?.arcs?.length || 0})`],
          ['controversial', `Controversial (${controversial.length})`],
          ['hottakes', e('span', { className: 'gl-inline-icon-label' },
            e('img', { src: 'assets/ui-icons/hot-flame.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 15, height: 15 } }),
            e('span', null, `Hot Takes (${(data?.crewHotTakes?.length || 0) + hotTakes.length})`)
          )],
          ['tastestats', 'Taste Stats'],
          ['contributors', `Rankers & Compare (${data?.contributors?.length || 0})`]
        ].map(([k, lbl]) => e('button', {
          key: k,
          type: 'button',
          role: 'tab',
          'aria-selected': subTab === k,
          onClick: () => setSubTab(k)
        }, lbl))
      ),

      (subTab === 'characters' || subTab === 'arcs') && e('div', { className: 'opx-filters' },
        e('input', {
          type: 'search',
          placeholder: subTab === 'characters' ? 'Search character or crew…' : 'Search story arc…',
          value: query,
          onChange: ev => { setQuery(ev.target.value); setLimit(50); }
        }),
        e('select', { 'aria-label': 'Filter by saga', value: sagaFilter, onChange: ev => setSagaFilter(ev.target.value) },
          sagas.map(s => e('option', { key: s, value: s }, s))
        ),
        e('select', { 'aria-label': 'Sort leaderboard', value: sortBy, onChange: ev => setSortBy(ev.target.value) },
          e('option', { value: 'bayesian' }, 'Consensus Rank (Weighted)'),
          e('option', { value: 'avg' }, 'Highest Average Tier'),
          e('option', { value: 'controversial' }, 'Most Controversial (σ)'),
          e('option', { value: 'stier' }, 'Highest S-Tier %'),
          e('option', { value: 'votes' }, 'Most Voted')
        ),
        e('label', { style: { fontSize: 13 } }, 'Min votes',
          e('input', {
            type: 'number',
            min: 1,
            max: 100,
            value: minVotes,
            onChange: ev => setMinVotes(Math.max(1, Number(ev.target.value) || 1))
          })
        )
      ),

      !loading && data && subTab === 'characters' && (
        filteredChars.length === 0
          ? e('div', { className: 'opx-empty' }, 'No community character votes yet. Publish your ranking above to start the leaderboard!')
          : e(React.Fragment, null,
              filteredChars.length >= 3 && sortBy === 'bayesian' && !query && e('div', { className: 'opx-podium', 'aria-label': 'Top 3 Community Consensus Characters' },
                [
                  { row: filteredChars[0], cls: 'is-first', medal: '#1 Pirate King' },
                  { row: filteredChars[1], cls: 'is-second', medal: '#2 Emperor' },
                  { row: filteredChars[2], cls: 'is-third', medal: '#3 Legend' }
                ].map(({ row, cls, medal }) => {
                  const c = charactersById[row.id];
                  const info = tierInfo[row.consensusTier] || tierInfo['?'] || { bg: '#666', text: '#fff' };
                  return e('article', { key: row.id, className: 'opx-podium-card ' + cls },
                    e('span', { className: 'opx-podium-medal' }, medal),
                    e(PortraitComponent, { char: c, size: 78, rounded: 6 }),
                    e('h4', null, c.name),
                    e('span', { className: 'opx-tier-badge', style: { background: info.bg, color: info.text } }, `Tier ${row.consensusTier}`),
                    e('div', { className: 'opx-score-line' }, `${row.avgScore.toFixed(2)}/6 · ${row.voteCount} vote${row.voteCount === 1 ? '' : 's'}`)
                  );
                })
              ),
              e('div', { className: 'opx-list' },
                filteredChars.slice(0, limit).map((row, idx) => {
                  const c = charactersById[row.id];
                  const myTier = assignments[row.id];
                  const info = tierInfo[row.consensusTier] || tierInfo['?'] || { bg: '#666', text: '#fff' };
                  return e('div', { key: row.id, className: 'opx-row' },
                    e('div', { className: 'opx-rank' }, '#' + (idx + 1)),
                    e(PortraitComponent, { char: c, size: 46, rounded: 4 }),
                    e('div', { className: 'opx-row-main' },
                      e('div', { style: { display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' } },
                        e('span', { className: 'opx-row-name' }, c.name),
                        row.sPlusCount > 0 && e('span', { className: 'gl-splus-crown-pill', title: `Crowned exclusive S+ #1 Favorite by ${row.sPlusCount} ${row.sPlusCount === 1 ? 'captain' : 'captains'}` },
                          e('img', { src: 'assets/ui-icons/pirate-crown.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 14, height: 14 } }),
                          e('span', null, `×${row.sPlusCount} #1`)
                        )
                      ),
                      e('div', { className: 'opx-row-sub' }, `${c.aff || ''} · ${c.saga}`),
                      renderBar(row)
                    ),
                    e('div', { className: 'opx-row-scores' },
                      e('span', { className: 'opx-tier-badge', style: { background: info.bg, color: info.text } }, row.consensusTier),
                      e('div', { className: 'opx-score-line' }, `${row.avgScore.toFixed(2)}/6 · ${row.voteCount} vote${row.voteCount === 1 ? '' : 's'}${row.voteCount >= 2 ? ` · σ ${row.stdDev.toFixed(2)}` : ''}`),
                      myTier && e('span', { className: 'opx-my-badge' }, `You: ${myTier}`)
                    )
                  );
                }),
                filteredChars.length > limit && e('button', {
                  type: 'button',
                  className: 'opx-comm-btn',
                  style: { width: '100%', borderRadius: 0 },
                  onClick: () => setLimit(n => n + 50)
                }, `Show 50 more (${filteredChars.length - limit} remaining)`)
              )
            )
      ),

      !loading && data && subTab === 'arcs' && (
        filteredArcs.length === 0
          ? e('div', { className: 'opx-empty' }, 'No story arc votes yet. Rank some arcs in the Arcs tab and publish!')
          : e('div', { className: 'opx-list' },
              filteredArcs.map((row, idx) => {
                const a = arcById[row.id];
                const fc = charactersById[a.featuredCharId];
                const myTier = arcAssignments[row.id];
                const info = tierInfo[row.consensusTier] || tierInfo['?'] || { bg: '#666', text: '#fff' };
                return e('div', { key: row.id, className: 'opx-row' },
                  e('div', { className: 'opx-rank' }, '#' + (idx + 1)),
                  fc && e(PortraitComponent, { char: fc, size: 46, rounded: 4 }),
                  e('div', { className: 'opx-row-main' },
                    e('div', { className: 'opx-row-name' }, a.name),
                    e('div', { className: 'opx-row-sub' }, `${a.saga} · Ch. ${a.chapters}`),
                    renderBar(row)
                  ),
                  e('div', { className: 'opx-row-scores' },
                    e('span', { className: 'opx-tier-badge', style: { background: info.bg, color: info.text } }, row.consensusTier),
                    e('div', { className: 'opx-score-line' }, `${row.avgScore.toFixed(2)}/6 · ${row.voteCount} vote${row.voteCount === 1 ? '' : 's'}${row.voteCount >= 2 ? ` · σ ${row.stdDev.toFixed(2)}` : ''}`),
                    myTier && e('span', { className: 'opx-my-badge' }, `You: ${myTier}`)
                  )
                );
              })
            )
      ),

      !loading && data && subTab === 'hottakes' && e('div', { className: 'gl-hottakes-stack' },
        (data.sPlusCrowns || []).length > 0 && e('section', { className: 'gl-crew-crowns-box' },
          e('h4', { className: 'gl-section-subhead gl-inline-icon-label' },
            e('img', { src: 'assets/ui-icons/pirate-crown.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 18, height: 18 } }),
            e('span', null, 'Crew Pirate King Crowns (Single #1 Favorites)')
          ),
          e('div', { className: 'gl-crew-crowns-grid' },
            data.sPlusCrowns.map(cr => {
              const ch = charactersById[cr.characterId];
              if (!ch) return null;
              return e('button', {
                key: cr.submissionId,
                type: 'button',
                className: 'gl-crew-crown-card',
                onClick: ev => onOpenDossier && onOpenDossier(ch.id, ev)
              },
                e(PortraitComponent, { char: ch, size: 46, rounded: 4 }),
                e('div', { className: 'gl-crew-crown-copy' },
                  e('strong', null, ch.name),
                  e('span', { className: 'gl-crew-crown-by' }, 'Crowned by ', cr.displayName, renderFlair(cr.flairBadge, cr.flairTitle))
                )
              );
            })
          )
        ),
        ((data.unanimousPicks || []).length > 0 || (data.civilWars || []).length > 0) && e('div', { className: 'gl-locks-wars-grid' },
          (data.unanimousPicks || []).length > 0 && e('section', { className: 'gl-subcard' },
            e('h4', { className: 'gl-section-subhead' }, 'Unanimous Crew Locks'),
            e('div', { className: 'gl-mini-pick-list' },
              data.unanimousPicks.slice(0, 6).map(row => {
                const ch = charactersById[row.id];
                if (!ch) return null;
                const info = tierInfo[row.consensusTier] || { bg: '#666', text: '#fff' };
                return e('button', { key: row.id, type: 'button', className: 'gl-mini-pick-row', onClick: ev => onOpenDossier && onOpenDossier(ch.id, ev) },
                  e(PortraitComponent, { char: ch, size: 34, rounded: 4 }),
                  e('span', { className: 'gl-mini-pick-name' }, ch.name),
                  e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text } }, row.consensusTier),
                  e('small', null, `σ ${row.stdDev.toFixed(2)} · ${row.voteCount}v`)
                );
              })
            )
          ),
          (data.civilWars || []).length > 0 && e('section', { className: 'gl-subcard' },
            e('h4', { className: 'gl-section-subhead' }, 'Biggest Crew Civil Wars'),
            e('div', { className: 'gl-mini-pick-list' },
              data.civilWars.slice(0, 6).map(row => {
                const ch = charactersById[row.id];
                if (!ch) return null;
                const info = tierInfo[row.consensusTier] || { bg: '#666', text: '#fff' };
                return e('button', { key: row.id, type: 'button', className: 'gl-mini-pick-row', onClick: ev => onOpenDossier && onOpenDossier(ch.id, ev) },
                  e(PortraitComponent, { char: ch, size: 34, rounded: 4 }),
                  e('span', { className: 'gl-mini-pick-name' }, ch.name),
                  e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text } }, row.consensusTier),
                  e('small', { className: 'is-hot' }, `σ ${row.stdDev.toFixed(2)} · ${row.voteCount}v`)
                );
              })
            )
          )
        ),
        e('section', { className: 'gl-crew-takes-box' },
          e('h4', { className: 'gl-section-subhead gl-inline-icon-label' },
            e('img', { src: 'assets/ui-icons/hot-flame.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 17, height: 17 } }),
            e('span', null, 'Wildest Crew Hot Takes')
          ),
          (data.crewHotTakes || []).length === 0
            ? e('div', { className: 'opx-empty' }, 'Needs at least 2 crew members ranking the same characters to call out spicy group-chat disagreements!')
            : e('div', { className: 'opx-list' },
                data.crewHotTakes.map((ht, idx) => {
                  const ch = charactersById[ht.characterId];
                  if (!ch) return null;
                  const tInfo = tierInfo[ht.tier] || { bg: '#666', text: '#fff' };
                  const gInfo = tierInfo[ht.othersTier] || { bg: '#666', text: '#fff' };
                  return e('div', {
                    key: `${ht.submissionId}-${ht.characterId}-${idx}`,
                    className: 'opx-row is-clickable',
                    onClick: ev => onOpenDossier && onOpenDossier(ch.id, ev)
                  },
                    e(PortraitComponent, { char: ch, size: 48, rounded: 4 }),
                    e('div', { className: 'opx-row-main' },
                      e('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                        e('span', { className: 'opx-row-name' }, ch.name),
                        e('span', { className: 'opx-hot-stamp' }, ht.diff > 0 ? `+${ht.diff.toFixed(1)} GLAZE` : `${ht.diff.toFixed(1)} SLANDER`)
                      ),
                      e('div', { className: 'opx-row-sub gl-take-callout' },
                        e('strong', null, ht.displayName),
                        renderFlair(ht.flairBadge, ht.flairTitle),
                        ` put ${ch.name.split(' / ')[0]} in `,
                        e('span', { className: 'gl-mini-tier', style: { background: tInfo.bg, color: tInfo.text } }, ht.tier),
                        ' while the rest of the crew averages ',
                        e('span', { className: 'gl-mini-tier', style: { background: gInfo.bg, color: gInfo.text } }, ht.othersTier),
                        ` (${ht.othersAvg}/6)`
                      )
                    )
                  );
                })
              )
        ),
        e('section', { className: 'gl-my-takes-box' },
          e('h4', { className: 'gl-section-subhead' }, `My Personal Hot Takes (${hotTakes.length})`),
          hotTakes.length === 0
            ? e('div', { className: 'opx-empty' }, 'No major personal disagreements with the group average yet.')
            : e('div', { className: 'opx-list' },
                hotTakes.map(t => e('div', {
                  key: t.key,
                  className: 'opx-row' + (t.char ? ' is-clickable' : ''),
                  onClick: ev => t.char && onOpenDossier && onOpenDossier(t.char.id, ev)
                },
                  t.char && e(PortraitComponent, { char: t.char, size: 46, rounded: 4 }),
                  e('div', { className: 'opx-row-main' },
                    e('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                      e('span', { className: 'opx-row-name' }, t.name),
                      e('span', { className: 'opx-hot-stamp' }, t.diff > 0 ? `+${t.diff.toFixed(1)} HOT TAKE` : `${t.diff.toFixed(1)} HOT TAKE`)
                    ),
                    e('div', { className: 'opx-row-sub' }, t.sub)
                  ),
                  e('div', { className: 'opx-row-scores' },
                    e('strong', { style: { fontSize: 13, color: t.diff > 0 ? '#1b6e2f' : '#9c251d' } },
                      t.diff > 0 ? `+${t.diff.toFixed(1)} above group` : `${t.diff.toFixed(1)} below group`
                    ),
                    e('div', { className: 'opx-score-line' }, `You: ${t.myTier} vs. Group: ${t.consensusTier} (${t.avgScore.toFixed(2)}/6)`)
                  )
                ))
              )
        )
      ),

      !loading && data && subTab === 'controversial' && (
        controversial.length === 0
          ? e('div', { className: 'opx-empty' }, 'Needs at least 2 different rankers disagreeing on a character or arc to calculate controversy (σ)!')
          : e('div', { className: 'opx-list' },
              controversial.map((item, idx) => {
                const info = tierInfo[item.row.consensusTier] || tierInfo['?'] || { bg: '#666', text: '#fff' };
                return e('div', { key: item.key, className: 'opx-row' },
                  e('div', { className: 'opx-rank' }, '#' + (idx + 1)),
                  item.char && e(PortraitComponent, { char: item.char, size: 46, rounded: 4 }),
                  e('div', { className: 'opx-row-main' },
                    e('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                      e('span', { className: 'opx-row-name' }, item.name),
                      e('span', { className: 'opx-hot-stamp' }, `σ ${item.row.stdDev.toFixed(2)} DIVIDED`)
                    ),
                    e('div', { className: 'opx-row-sub' }, item.sub),
                    renderBar(item.row)
                  ),
                  e('div', { className: 'opx-row-scores' },
                    e('span', { className: 'opx-tier-badge', style: { background: info.bg, color: info.text } }, item.row.consensusTier),
                    e('div', { className: 'opx-score-line' }, `${item.row.avgScore.toFixed(2)}/6 · ${item.row.voteCount} votes`),
                    item.myTier && e('span', { className: 'opx-my-badge' }, `You: ${item.myTier}`)
                  )
                );
              })
            )
      ),

      !loading && data && subTab === 'tastestats' && tasteStats && (
        tasteStats.myTotal === 0
          ? e('div', { className: 'opx-empty' }, 'Judge a few characters first to unlock your Vivre Card Taste Stats compared against the Crew Average!')
          : e('div', { className: 'gl-taste-wrap' },
              e('section', { className: 'gl-subcard' },
                e('div', { className: 'gl-taste-head' },
                  e('div', null,
                    e('div', { className: 'opx-folio-kicker' }, 'VIVRE CARD BIAS PROFILE'),
                    e('h3', { style: { margin: '2px 0 0', fontFamily: 'var(--gl-display)', fontSize: 28, fontWeight: 400 } }, 'Your Tier Curve vs. Crew Average')
                  ),
                  e('div', { className: 'gl-taste-avgs' },
                    e('span', null, `Your Avg: `, e('strong', null, `${tasteStats.myAvg}/6 (${scoreToTierLetter(tasteStats.myAvg)})`)),
                    tasteStats.crewAvg !== null && e('span', null, `Crew Avg: `, e('strong', null, `${tasteStats.crewAvg}/6 (${scoreToTierLetter(tasteStats.crewAvg)})`))
                  )
                ),
                e('div', { className: 'gl-curve-rows' },
                  tasteStats.distribution.map(row => {
                    const info = tierInfo[row.tier] || { bg: '#666', text: '#fff' };
                    return e('div', { key: row.tier, className: 'gl-curve-row' },
                      e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text, minWidth: 32, textAlign: 'center' } }, row.tier),
                      e('div', { className: 'gl-curve-bars' },
                        e('div', { className: 'gl-curve-bar is-mine', title: `You: ${row.myPct}% (${row.myCount})` },
                          e('span', { style: { width: `${Math.min(100, row.myPct * 2.2)}%`, background: info.bg } }),
                          e('small', null, `You ${row.myPct}%`)
                        ),
                        e('div', { className: 'gl-curve-bar is-crew', title: `Crew: ${row.crewPct}%` },
                          e('span', { style: { width: `${Math.min(100, row.crewPct * 2.2)}%` } }),
                          e('small', null, `Crew ${row.crewPct}%`)
                        )
                      )
                    );
                  })
                )
              ),

              e('div', { className: 'gl-taste-grid' },
                tasteStats.topFactions.length > 0 && e('section', { className: 'gl-subcard' },
                  e('h4', { className: 'gl-section-subhead' }, 'Top Loved Factions'),
                  e('div', { className: 'gl-bias-list' },
                    tasteStats.topFactions.map(f => {
                      const info = tierInfo[f.myTier] || { bg: '#666', text: '#fff' };
                      return e('div', { key: f.key, className: 'gl-bias-row' },
                        e('div', { className: 'gl-bias-name' }, e('strong', null, f.key), e('small', null, `${f.count} ranked`)),
                        e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text } }, `${f.myTier} · ${f.myAvg}`),
                        f.delta !== null && e('span', { className: 'gl-delta-pill ' + (f.delta >= 0 ? 'is-pos' : 'is-neg') }, `${f.delta >= 0 ? '+' : ''}${f.delta} vs crew`)
                      );
                    })
                  )
                ),
                tasteStats.bottomFactions.length > 0 && e('section', { className: 'gl-subcard' },
                  e('h4', { className: 'gl-section-subhead' }, 'Harshly Judged Factions'),
                  e('div', { className: 'gl-bias-list' },
                    tasteStats.bottomFactions.map(f => {
                      const info = tierInfo[f.myTier] || { bg: '#666', text: '#fff' };
                      return e('div', { key: f.key, className: 'gl-bias-row' },
                        e('div', { className: 'gl-bias-name' }, e('strong', null, f.key), e('small', null, `${f.count} ranked`)),
                        e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text } }, `${f.myTier} · ${f.myAvg}`),
                        f.delta !== null && e('span', { className: 'gl-delta-pill ' + (f.delta >= 0 ? 'is-pos' : 'is-neg') }, `${f.delta >= 0 ? '+' : ''}${f.delta} vs crew`)
                      );
                    })
                  )
                )
              ),

              tasteStats.eras.length > 0 && e('section', { className: 'gl-subcard' },
                e('h4', { className: 'gl-section-subhead' }, 'Story Era Taste (Chronological)'),
                e('div', { className: 'gl-era-grid' },
                  tasteStats.eras.map(er => {
                    const info = tierInfo[er.myTier] || { bg: '#666', text: '#fff' };
                    return e('div', { key: er.key, className: 'gl-era-pill' },
                      e('div', { className: 'gl-era-pill-top' },
                        e('strong', null, er.key),
                        e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text } }, er.myTier)
                      ),
                      e('small', null, `${er.myAvg}/6 (${er.count})${er.delta !== null ? ` · ${er.delta >= 0 ? '+' : ''}${er.delta} vs crew` : ''}`)
                    );
                  })
                )
              ),

              (tasteStats.species.length > 0 || tasteStats.origins.length > 0) && e('div', { className: 'gl-taste-grid' },
                tasteStats.species.length > 0 && e('section', { className: 'gl-subcard' },
                  e('h4', { className: 'gl-section-subhead' }, 'Species Affinity'),
                  e('div', { className: 'gl-bias-list' },
                    tasteStats.species.map(sp => {
                      const info = tierInfo[sp.myTier] || { bg: '#666', text: '#fff' };
                      return e('div', { key: sp.key, className: 'gl-bias-row' },
                        e('div', { className: 'gl-bias-name' }, e('strong', null, sp.key), e('small', null, `${sp.count} ranked`)),
                        e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text } }, `${sp.myTier} · ${sp.myAvg}`),
                        sp.delta !== null && e('span', { className: 'gl-delta-pill ' + (sp.delta >= 0 ? 'is-pos' : 'is-neg') }, `${sp.delta >= 0 ? '+' : ''}${sp.delta}`)
                      );
                    })
                  )
                ),
                tasteStats.origins.length > 0 && e('section', { className: 'gl-subcard' },
                  e('h4', { className: 'gl-section-subhead' }, 'Origin Sea Affinity'),
                  e('div', { className: 'gl-bias-list' },
                    tasteStats.origins.map(or => {
                      const info = tierInfo[or.myTier] || { bg: '#666', text: '#fff' };
                      return e('div', { key: or.key, className: 'gl-bias-row' },
                        e('div', { className: 'gl-bias-name' }, e('strong', null, or.key), e('small', null, `${or.count} ranked`)),
                        e('span', { className: 'gl-mini-tier', style: { background: info.bg, color: info.text } }, `${or.myTier} · ${or.myAvg}`),
                        or.delta !== null && e('span', { className: 'gl-delta-pill ' + (or.delta >= 0 ? 'is-pos' : 'is-neg') }, `${or.delta >= 0 ? '+' : ''}${or.delta}`)
                      );
                    })
                  )
                )
              )
            )
      ),

      !loading && data && subTab === 'contributors' && (
        data.contributors.length === 0
          ? e('div', { className: 'opx-empty' }, 'No submissions yet. Publish your ranking above, then invite friends to compare crews!')
          : e('div', { className: 'gl-rivalry-wrap' },
              /* Crew Chemistry & Superlatives Strip */
              data.superlatives && Object.values(data.superlatives).some(Boolean) && e('section', { className: 'gl-superlatives-strip', 'aria-label': 'Crew Chemistry and Superlatives' },
                data.superlatives.closestNakama && e('button', {
                  type: 'button',
                  className: 'gl-sup-card is-clickable',
                  onClick: () => openComparePair(data.superlatives.closestNakama.aId, data.superlatives.closestNakama.bId)
                },
                  e('small', null, 'CLOSEST NAKAMA'),
                  e('strong', null, `${data.superlatives.closestNakama.aName} & ${data.superlatives.closestNakama.bName}`),
                  e('span', null, `${data.superlatives.closestNakama.compatibilityPct}% match (${data.superlatives.closestNakama.shared} shared)`)
                ),
                data.superlatives.swornRivals && e('button', {
                  type: 'button',
                  className: 'gl-sup-card is-clickable is-hot',
                  onClick: () => openComparePair(data.superlatives.swornRivals.aId, data.superlatives.swornRivals.bId)
                },
                  e('small', null, 'SWORN RIVALS'),
                  e('strong', null, `${data.superlatives.swornRivals.aName} vs. ${data.superlatives.swornRivals.bName}`),
                  e('span', null, `${data.superlatives.swornRivals.compatibilityPct}% match (${data.superlatives.swornRivals.shared} shared)`)
                ),
                data.superlatives.generousCaptain && e('div', { className: 'gl-sup-card' },
                  e('small', null, 'GENEROUS CAPTAIN'),
                  e('strong', null, data.superlatives.generousCaptain.displayName),
                  e('span', null, `Avg ${data.superlatives.generousCaptain.avgTier} (${data.superlatives.generousCaptain.avgScore}/6)`)
                ),
                data.superlatives.harshCritic && e('div', { className: 'gl-sup-card' },
                  e('small', null, 'HARSH CRITIC'),
                  e('strong', null, data.superlatives.harshCritic.displayName),
                  e('span', null, `Avg ${data.superlatives.harshCritic.avgTier} (${data.superlatives.harshCritic.avgScore}/6)`)
                ),
                data.superlatives.mostContrarian && e('div', { className: 'gl-sup-card' },
                  e('small', null, 'MOST CONTRARIAN'),
                  e('strong', null, data.superlatives.mostContrarian.displayName),
                  e('span', null, `±${data.superlatives.mostContrarian.contrarianScore} tiers from crew`)
                )
              ),

              /* Any-vs-Any Crew Compare Selector Bar */
              e('div', { className: 'gl-any-compare-bar' },
                e('strong', null, 'Compare Any Two Crews'),
                e('div', { className: 'gl-any-compare-pickers' },
                  e('select', {
                    'aria-label': 'Ranker A',
                    value: compareLeftId,
                    onChange: ev => {
                      const v = ev.target.value;
                      if (compareRightId) openComparePair(v, compareRightId);
                      else setCompareLeftId(v);
                    }
                  },
                    e('option', { value: '__LOCAL__' }, `You (${autoSync.getResolvedName()})`),
                    data.contributors.map(c => e('option', { key: c.id, value: c.id }, `${c.displayName} (${c.characterCount})`))
                  ),
                  e('span', { className: 'gl-any-vs' }, 'vs.'),
                  e('select', {
                    'aria-label': 'Ranker B',
                    value: compareRightId,
                    onChange: ev => {
                      const v = ev.target.value;
                      if (v) openComparePair(compareLeftId, v);
                      else setCompareRightId('');
                    }
                  },
                    e('option', { value: '' }, 'Choose a crew member…'),
                    data.contributors.map(c => e('option', { key: c.id, value: c.id }, `${c.displayName} (${c.characterCount})`))
                  )
                )
              ),

              rivalError && e('div', { className: 'opx-error', role: 'alert' }, rivalError),

              leftCompareObj && rightCompareObj && rivalrySummary && e('section', { className: 'gl-rivalry-card', 'aria-label': `Crew Comparison ${leftCompareObj.displayName} vs ${rightCompareObj.displayName}` },
                e('div', { className: 'gl-rivalry-head' },
                  e('div', null,
                    e('div', { className: 'opx-folio-kicker' }, 'HEAD-TO-HEAD PIRATE RIVALRY'),
                    e('h3', null,
                      `${leftCompareObj.displayName} vs. ${rightCompareObj.displayName}`,
                      renderFlair(rightCompareObj.flairBadge, rightCompareObj.flairTitle)
                    )
                  ),
                  e('div', { className: 'gl-rivalry-score' },
                    rivalrySummary.matchPct !== null
                      ? e(React.Fragment, null,
                          e('strong', null, `${rivalrySummary.matchPct}%`),
                          e('span', null, `${rivalrySummary.title} · ${rivalrySummary.sharedCount} shared · ${rivalrySummary.exactMatches} exact`)
                        )
                      : e('span', null, 'Rank some of the same characters or arcs to calculate match %!'),
                    e('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
                      onSendToBattle && (() => {
                        const charBeefs = (rivalrySummary.beefs || []).filter(cl => cl.char && Number.isInteger(cl.char.id));
                        if (!charBeefs.length) return null;
                        const aId = charBeefs[0].char.id;
                        const bId = charBeefs[1]?.char?.id;
                        return e('button', {
                          type: 'button',
                          className: 'opx-comm-btn',
                          style: { padding: '6px 10px', fontSize: 11 },
                          title: 'Send your top disputed characters straight into Battle Arena',
                          onClick: () => onSendToBattle(aId, bId)
                        }, '⚔ Settle Beef in Battle');
                      })(),
                      rivalrySummary.sharedCount > 0 && e('button', {
                        type: 'button',
                        className: 'opx-comm-btn',
                        style: { padding: '6px 10px', fontSize: 11 },
                        disabled: beefExportBusy,
                        onClick: async () => {
                          setBeefExportBusy(true);
                          try {
                            await exportBeefCardPNG({
                              nameA: leftCompareObj.displayName,
                              nameB: rightCompareObj.displayName,
                              summary: rivalrySummary,
                              tierInfo
                            });
                          } finally { setBeefExportBusy(false); }
                        }
                      }, beefExportBusy ? 'Rendering…' : 'Export Beef Card PNG'),
                      e('button', { type: 'button', className: 'opx-comm-btn', style: { padding: '6px 10px', fontSize: 11 }, onClick: () => setCompareRightId('') }, 'Close')
                    )
                  )
                ),

                rivalrySummary.sharedCount > 0 && e(React.Fragment, null,
                  e('div', { className: 'gl-compare-tabs', role: 'tablist' },
                    [
                      ['beef', `Biggest Beef (${rivalrySummary.beefs.length})`],
                      ['love', `Mutual S-Tier Love (${rivalrySummary.mutualLove.length})`],
                      ['trash', `Mutual D/F Trash (${rivalrySummary.mutualTrash.length})`]
                    ].map(([k, lbl]) => e('button', {
                      key: k,
                      type: 'button',
                      role: 'tab',
                      'aria-selected': compareFilter === k,
                      onClick: () => setCompareFilter(k)
                    }, lbl))
                  ),

                  compareFilter === 'beef' && (
                    rivalrySummary.beefs.length === 0
                      ? e('p', { className: 'gl-compare-empty' }, 'No disagreements on shared picks yet — total crew harmony!')
                      : e('div', { className: 'gl-rivalry-clashes' },
                          rivalrySummary.beefs.map(cl => e('div', { key: cl.key, className: 'gl-clash-item' },
                            cl.char && e(PortraitComponent, { char: cl.char, size: 42, rounded: 4 }),
                            e('div', { style: { flex: 1, minWidth: 0 } },
                              e('strong', null, cl.name),
                              e('small', { style: { display: 'block', opacity: 0.78 } }, cl.sub)
                            ),
                            e('span', { className: 'gl-clash-delta' }, `${leftCompareObj.displayName}: ${cl.tierA} vs. ${rightCompareObj.displayName}: ${cl.tierB}`),
                            e('span', { className: 'opx-hot-stamp' }, `${cl.delta}-TIER CLASH`),
                            onSendToBattle && cl.char && e('button', {
                              type: 'button',
                              className: 'gl-hall-action',
                              title: `Send ${cl.name} to Battle Arena`,
                              onClick: () => onSendToBattle(cl.char.id)
                            }, '⚔ Battle')
                          ))
                        )
                  ),

                  compareFilter === 'love' && (
                    rivalrySummary.mutualLove.length === 0
                      ? e('p', { className: 'gl-compare-empty' }, 'No shared S / S+ legends yet.')
                      : e('div', { className: 'gl-rivalry-shared-s' },
                          rivalrySummary.mutualLove.map(item => e('div', { key: item.key, className: 'gl-rivalry-chip' },
                            item.char && e(PortraitComponent, { char: item.char, size: 36, rounded: 4 }),
                            e('span', null, item.name)
                          ))
                        )
                  ),

                  compareFilter === 'trash' && (
                    rivalrySummary.mutualTrash.length === 0
                      ? e('p', { className: 'gl-compare-empty' }, 'No shared D/F-tier picks yet.')
                      : e('div', { className: 'gl-rivalry-shared-s' },
                          rivalrySummary.mutualTrash.map(item => e('div', { key: item.key, className: 'gl-rivalry-chip' },
                            item.char && e(PortraitComponent, { char: item.char, size: 36, rounded: 4 }),
                            e('span', null, `${item.name} (${item.tierA}/${item.tierB})`)
                          ))
                        )
                  ),

                  rivalrySummary.eraDeltas.length > 0 && e('div', { className: 'gl-rivalry-section' },
                    e('h4', null, `Era-by-Era Taste Delta (${leftCompareObj.displayName} vs. ${rightCompareObj.displayName})`),
                    e('div', { className: 'gl-era-delta-list' },
                      rivalrySummary.eraDeltas.map(er => e('div', { key: er.era, className: 'gl-era-delta-chip' },
                        e('strong', null, er.era),
                        e('span', null, `${er.avgA} vs ${er.avgB}`),
                        e('small', { className: er.delta > 0.2 ? 'is-pos' : er.delta < -0.2 ? 'is-neg' : '' },
                          Math.abs(er.delta) < 0.15 ? 'Even' : er.delta > 0 ? `${leftCompareObj.displayName} +${er.delta}` : `${rightCompareObj.displayName} +${Math.abs(er.delta)}`
                        )
                      ))
                    )
                  )
                )
              ),

              e('div', { className: 'opx-list' },
                data.contributors.map(c => {
                  const isMe = (c.displayName || '').trim().toLowerCase() === myResolvedNameLower;
                  return e('div', { key: c.id, className: 'opx-row' },
                    e('div', { className: 'opx-row-main' },
                      e('div', { className: 'opx-row-name', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                        c.jollyRogerUrl && e('img', { src: c.jollyRogerUrl, alt: `${c.displayName} Jolly Roger`, loading: 'lazy', className: 'gl-jolly-crest' }),
                        e('span', null, c.displayName),
                        isMe && e('span', { className: 'opx-my-badge' }, 'You'),
                        renderFlair(c.flairBadge, c.flairTitle),
                        c.avgTier && e('span', { className: 'gl-avg-pill' }, `Avg ${c.avgTier} (${c.avgScore})`)
                      ),
                      e('div', { className: 'opx-row-sub' }, `${c.characterCount} characters · ${c.arcCount} arcs · Updated ${new Date(c.updatedAt).toLocaleString()}`),
                      renderMiniSparkbar(c.tierCounts)
                    ),
                    !isMe && e('button', {
                      type: 'button',
                      className: 'opx-comm-btn',
                      disabled: rivalLoading === c.id,
                      onClick: () => handleCompareFriend(c)
                    }, rivalLoading === c.id ? 'Loading…' : compareRightId === c.id && compareLeftId === '__LOCAL__' ? '✓ Comparing' : '⚔ Compare With Me')
                  );
                })
              )
            )
      )
    );
  }

  function PasscodePanel({ syncInfo, compact = false }) {
    const React = global.React;
    const e = React.createElement;
    const { useState } = React;
    const [copied, setCopied] = useState(false);
    const [codeInput, setCodeInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [feedback, setFeedback] = useState('');

    const handleCopy = async () => {
      if (!syncInfo.passcode) return;
      try {
        await global.navigator?.clipboard?.writeText(syncInfo.passcode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch {
        setFeedback('Copy manually: ' + syncInfo.passcode);
      }
    };

    const handleRestore = async ev => {
      ev.preventDefault();
      if (busy || !codeInput.trim()) return;
      setBusy(true);
      setFeedback('');
      const res = await autoSync.restoreWithPasscode(codeInput.trim());
      setBusy(false);
      if (res.ok) {
        setCodeInput('');
        setFeedback(`Restored ${res.data.displayName} (${res.data.characterCount} chars · ${res.data.arcCount} arcs)!`);
      } else {
        setFeedback(res.error || 'Could not restore passcode.');
      }
    };

    return e('div', { className: 'gl-passcode-box' + (compact ? ' is-compact' : '') },
      syncInfo.passcode
        ? e('div', { className: 'gl-passcode-row' },
            e('div', { className: 'gl-passcode-meta' },
              e('span', { className: 'gl-passcode-label' }, 'Reset-Proof Crew Passcode'),
              e('code', { className: 'gl-passcode-code' }, syncInfo.passcode)
            ),
            e('button', { type: 'button', className: 'gl-passcode-copy', onClick: handleCopy }, copied ? 'Copied ✓' : 'Copy Code')
          )
        : e('div', { className: 'gl-passcode-hint' }, 'Rank 1 character or arc to generate your reset-proof Crew Passcode for phone ↔ desktop sync.'),
      e('details', { className: 'gl-passcode-restore' },
        e('summary', null, 'Restore / continue from another device'),
        e('form', { className: 'gl-passcode-form', onSubmit: handleRestore },
          e('input', {
            type: 'text',
            maxLength: 68,
            placeholder: 'OP-XXXX-XXXX-XXXX-XXXX',
            'aria-label': 'Enter Crew Passcode',
            value: codeInput,
            onChange: ev => setCodeInput(ev.target.value)
          }),
          e('button', { type: 'submit', disabled: busy || !codeInput.trim() }, busy ? 'Restoring…' : 'Restore')
        ),
        feedback && e('div', { className: 'gl-passcode-feedback', role: 'status' }, feedback)
      )
    );
  }

  function TopBarSyncBox({ assignments, tierOrders, arcAssignments, arcTierOrders }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect } = React;
    const [syncInfo, setSyncInfo] = useState(() => autoSync.getState());
    useEffect(() => autoSync.subscribe(next => setSyncInfo({ ...next })), []);

    return e('div', { className: 'gl-autosync-tools-box' },
      e('strong', { style: { fontSize: 12, letterSpacing: '0.04em', textTransform: 'uppercase' } }, 'Community Auto-Sync'),
      e('input', {
        type: 'text',
        maxLength: 32,
        placeholder: `Pirate name (${autoSync.getResolvedName()})`,
        'aria-label': 'Community pirate name',
        value: syncInfo.displayName,
        onChange: ev => autoSync.setDisplayName(ev.target.value)
      }),
      e('label', { className: 'gl-autosync-toggle', style: { fontSize: 12.5 } },
        e('input', {
          type: 'checkbox',
          checked: syncInfo.autoEnabled,
          onChange: ev => autoSync.setAutoEnabled(ev.target.checked)
        }),
        e('span', null, 'Auto-sync my ranks to Community')
      ),
      e('div', { style: { fontSize: 11.5, opacity: 0.85 }, role: 'status' },
        syncInfo.message || (syncInfo.autoEnabled ? 'Auto-sync ON' : 'Auto-sync paused')
      ),
      e('button', {
        type: 'button',
        disabled: syncInfo.phase === 'syncing' || (Object.keys(assignments || {}).length === 0 && Object.keys(arcAssignments || {}).length === 0),
        onClick: () => autoSync.syncNow({ assignments, tierOrders, arcAssignments, arcTierOrders })
      }, syncInfo.phase === 'syncing' ? 'Syncing to Community…' : 'Sync to Community now'),
      e(PasscodePanel, { syncInfo, compact: true })
    );
  }

  function WelcomeModal() {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useRef } = React;
    const [open, setOpen] = useState(() => {
      const hash = typeof global.location?.hash === 'string' ? global.location.hash : '';
      if (/^#hotness\?.*share=/.test(hash)) return false;
      return autoSync.needsWelcome();
    });
    const [name, setName] = useState('');
    const [showRestore, setShowRestore] = useState(false);
    const [passcodeInput, setPasscodeInput] = useState('');
    const [restoreBusy, setRestoreBusy] = useState(false);
    const [restoreError, setRestoreError] = useState('');
    const inputRef = useRef(null);

    useEffect(() => {
      if (!open) return;
      const t = setTimeout(() => inputRef.current?.focus(), 60);
      const onKey = ev => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          autoSync.dismissWelcome('');
          setOpen(false);
        }
      };
      global.addEventListener?.('keydown', onKey);
      return () => {
        clearTimeout(t);
        global.removeEventListener?.('keydown', onKey);
      };
    }, [open]);

    if (!open) return null;

    const handleSubmit = ev => {
      ev.preventDefault();
      autoSync.dismissWelcome(name.trim());
      global.GrandLineUI?.audio?.playDenDenMushi?.();
      setOpen(false);
    };

    const handleRestoreSubmit = async ev => {
      ev.preventDefault();
      if (restoreBusy || !passcodeInput.trim()) return;
      setRestoreBusy(true);
      setRestoreError('');
      const res = await autoSync.restoreWithPasscode(passcodeInput.trim());
      setRestoreBusy(false);
      if (res.ok) {
        setOpen(false);
      } else {
        setRestoreError(res.error || 'Could not find a crew logbook with that passcode.');
      }
    };

    const handleSkip = () => {
      autoSync.dismissWelcome('');
      setOpen(false);
    };

    return e('div', {
      className: 'gl-welcome-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'gl-welcome-title'
    },
      e('div', { className: 'gl-welcome-card' },
        e('div', { className: 'gl-welcome-crest', 'aria-hidden': true },
          e('img', { src: 'assets/brand/straw-hat-medallion.webp', alt: '', width: 80, height: 80 })
        ),
        e('div', { className: 'gl-welcome-kicker' }, 'GRAND LINE LOGBOOK · EP. 1138 / CH. 1104'),
        e('h2', { id: 'gl-welcome-title', className: 'gl-welcome-title' }, showRestore ? 'Restore Your Logbook' : 'Welcome Aboard, Captain!'),
        !showRestore
          ? e('form', { onSubmit: handleSubmit },
              e('p', { className: 'gl-welcome-copy' }, 'Sign your pirate name so friends can recognize your rankings on the shared Community leaderboard and compare crews head-to-head.'),
              e('label', { className: 'gl-welcome-label', htmlFor: 'gl-welcome-name-input' }, 'Your Pirate Name'),
              e('input', {
                id: 'gl-welcome-name-input',
                ref: inputRef,
                type: 'text',
                maxLength: 32,
                autoComplete: 'nickname',
                placeholder: 'e.g. Captain Alex, ZoroStan, KingOfPirates…',
                value: name,
                onChange: ev => setName(ev.target.value)
              }),
              e('p', { className: 'gl-welcome-note' }, 'Your character & arc rankings save in this browser, auto-sync to Community, and generate a reset-proof Crew Passcode so you can continue on any device.'),
              e('div', { className: 'gl-welcome-actions' },
                e('button', { type: 'submit', className: 'gl-welcome-primary' }, name.trim() ? `Set Sail as ${name.trim()}` : 'Set Sail'),
                e('button', { type: 'button', className: 'gl-welcome-skip', onClick: () => { setShowRestore(true); setRestoreError(''); } }, 'Returning from another device? Enter Crew Passcode'),
                e('button', { type: 'button', className: 'gl-welcome-skip', onClick: handleSkip }, 'Skip for now')
              )
            )
          : e('form', { onSubmit: handleRestoreSubmit },
              e('p', { className: 'gl-welcome-copy' }, 'Paste your Crew Passcode from another device (or before a browser reset) to pull down all your character & arc rankings and stay synced.'),
              e('label', { className: 'gl-welcome-label', htmlFor: 'gl-welcome-code-input' }, 'Crew Passcode'),
              e('input', {
                id: 'gl-welcome-code-input',
                type: 'text',
                maxLength: 68,
                autoFocus: true,
                placeholder: 'OP-XXXX-XXXX-XXXX-XXXX',
                value: passcodeInput,
                onChange: ev => setPasscodeInput(ev.target.value)
              }),
              restoreError && e('div', { className: 'opx-error', role: 'alert', style: { marginBottom: 12, textAlign: 'left' } }, restoreError),
              e('div', { className: 'gl-welcome-actions' },
                e('button', { type: 'submit', className: 'gl-welcome-primary', disabled: restoreBusy || !passcodeInput.trim() }, restoreBusy ? 'Restoring Logbook…' : 'Restore My Rankings'),
                e('button', { type: 'button', className: 'gl-welcome-skip', onClick: () => { setShowRestore(false); setRestoreError(''); } }, '← Back to New Captain')
              )
            )
      )
    );
  }

  global.CommunityRanker = Object.freeze({ View: CommunityView, TopBarSyncBox, WelcomeModal, PasscodePanel, autoSync, CREW_BADGES, CREW_TITLES, isFlairUnlocked, compareTwoRankers, computeTasteStats, exportBeefCardPNG });
})(typeof window !== 'undefined' ? window : globalThis);
