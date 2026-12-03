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
    onOpenDossier
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useMemo, useCallback } = React;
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
    const [rivalData, setRivalData] = useState(null);
    const [rivalError, setRivalError] = useState('');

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

    const handleCompareFriend = async contributor => {
      if (!contributor?.id) return;
      setRivalLoading(contributor.id);
      setRivalError('');
      try {
        const res = await fetch(`/api/community/ranker?id=${encodeURIComponent(contributor.id)}`, {
          credentials: 'same-origin',
          cache: 'no-store'
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'Could not load ranker.');
        setRivalData(body);
        global.GrandLineUI?.audio?.playPageFlip?.();
      } catch (err) {
        setRivalError(err.message || 'Could not compare rankings.');
      } finally {
        setRivalLoading('');
      }
    };

    const rivalrySummary = useMemo(() => {
      if (!rivalData) return null;
      const shared = [];
      const sharedS = [];
      for (const [rawId, theirTier] of Object.entries(rivalData.assignments || {})) {
        const myTier = assignments[rawId];
        if (!myTier || !TIER_SCORE[myTier] || !TIER_SCORE[theirTier]) continue;
        const c = charactersById[rawId];
        if (!c) continue;
        const delta = Math.abs(TIER_SCORE[myTier] - TIER_SCORE[theirTier]);
        shared.push({ key: 'c-' + rawId, name: c.name, sub: c.saga + ' Saga', char: c, myTier, theirTier, delta });
        if ((myTier === 'S' || myTier === 'S+') && (theirTier === 'S' || theirTier === 'S+')) sharedS.push(c);
      }
      for (const [arcId, theirTier] of Object.entries(rivalData.arcAssignments || {})) {
        const myTier = arcAssignments[arcId];
        if (!myTier || !TIER_SCORE[myTier] || !TIER_SCORE[theirTier]) continue;
        const a = arcById[arcId];
        if (!a) continue;
        const delta = Math.abs(TIER_SCORE[myTier] - TIER_SCORE[theirTier]);
        shared.push({ key: 'a-' + arcId, name: `${a.name} (Arc)`, sub: `${a.saga} · Ch. ${a.chapters}`, char: charactersById[a.featuredCharId], myTier, theirTier, delta });
      }
      if (shared.length === 0) {
        return { sharedCount: 0, matchPct: null, title: 'Uncharted Waters', sharedS: [], clashes: [] };
      }
      const avgDelta = shared.reduce((s, x) => s + x.delta, 0) / shared.length;
      const matchPct = Math.max(0, Math.min(100, Math.round((1 - avgDelta / 5) * 100)));
      const title = matchPct >= 88
        ? 'Sworn Nakama!'
        : matchPct >= 72
          ? 'Grand Line Allies'
          : matchPct >= 54
            ? 'Friendly Supernova Rivals'
            : 'Marine vs. Yonko Beef!';
      const clashes = shared.filter(x => x.delta >= 1).sort((a, b) => b.delta - a.delta).slice(0, 6);
      return { sharedCount: shared.length, matchPct, title, sharedS: sharedS.slice(0, 8), clashes };
    }, [rivalData, assignments, arcAssignments, charactersById, arcById]);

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
          (syncInfo.flairBadge || syncInfo.flairTitle) && e('div', { className: 'gl-flair-preview' },
            e('strong', null, autoSync.getResolvedName()),
            renderFlair(syncInfo.flairBadge, syncInfo.flairTitle)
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

      e('div', { className: 'opx-tabs', role: 'tablist', 'aria-label': 'Community views', style: { marginBottom: 14 } },
        [
          ['characters', `Characters (${data?.characters?.length || 0})`],
          ['arcs', `Story Arcs (${data?.arcs?.length || 0})`],
          ['controversial', `Controversial (${controversial.length})`],
          ['hottakes', e('span', { className: 'gl-inline-icon-label' },
            e('img', { src: 'assets/ui-icons/hot-flame.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 15, height: 15 } }),
            e('span', null, `Hot Takes (${(data?.crewHotTakes?.length || 0) + hotTakes.length})`)
          )],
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

      !loading && data && subTab === 'contributors' && (
        data.contributors.length === 0
          ? e('div', { className: 'opx-empty' }, 'No submissions yet. Publish your ranking above, then invite friends to compare crews!')
          : e('div', { className: 'gl-rivalry-wrap' },
              rivalError && e('div', { className: 'opx-error', role: 'alert' }, rivalError),
              rivalData && rivalrySummary && e('section', { className: 'gl-rivalry-card', 'aria-label': `Crew Comparison with ${rivalData.displayName}` },
                e('div', { className: 'gl-rivalry-head' },
                  e('div', null,
                    e('div', { className: 'opx-folio-kicker' }, 'HEAD-TO-HEAD PIRATE RIVALRY'),
                    e('h3', null, `You vs. ${rivalData.displayName}`, renderFlair(rivalData.flairBadge, rivalData.flairTitle))
                  ),
                  e('div', { className: 'gl-rivalry-score' },
                    rivalrySummary.matchPct !== null
                      ? e(React.Fragment, null,
                          e('strong', null, `${rivalrySummary.matchPct}%`),
                          e('span', null, `${rivalrySummary.title} · ${rivalrySummary.sharedCount} shared`)
                        )
                      : e('span', null, 'Rank some of the same characters or arcs to calculate match %!'),
                    e('button', { type: 'button', className: 'opx-comm-btn', style: { padding: '6px 10px', fontSize: 11 }, onClick: () => setRivalData(null) }, 'Close')
                  )
                ),
                rivalrySummary.sharedS.length > 0 && e('div', { className: 'gl-rivalry-section' },
                  e('h4', null, `Shared S-Tier Legends (${rivalrySummary.sharedS.length})`),
                  e('div', { className: 'gl-rivalry-shared-s' },
                    rivalrySummary.sharedS.map(c => e('div', { key: c.id, className: 'gl-rivalry-chip' },
                      e(PortraitComponent, { char: c, size: 36, rounded: 4 }),
                      e('span', null, c.name)
                    ))
                  )
                ),
                rivalrySummary.clashes.length > 0 && e('div', { className: 'gl-rivalry-section' },
                  e('h4', null, 'Biggest Disagreements & Beef'),
                  e('div', { className: 'gl-rivalry-clashes' },
                    rivalrySummary.clashes.map(cl => e('div', { key: cl.key, className: 'gl-clash-item' },
                      cl.char && e(PortraitComponent, { char: cl.char, size: 42, rounded: 4 }),
                      e('div', { style: { flex: 1, minWidth: 0 } },
                        e('strong', null, cl.name),
                        e('small', { style: { display: 'block', opacity: 0.78 } }, cl.sub)
                      ),
                      e('span', { className: 'gl-clash-delta' }, `You: ${cl.myTier} vs. ${rivalData.displayName}: ${cl.theirTier}`),
                      e('span', { className: 'opx-hot-stamp' }, `${cl.delta}-TIER CLASH`)
                    ))
                  )
                )
              ),
              e('div', { className: 'opx-list' },
                data.contributors.map(c => e('div', { key: c.id, className: 'opx-row' },
                  e('div', { className: 'opx-row-main' },
                    e('div', { className: 'opx-row-name', style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
                      e('span', null, c.displayName),
                      renderFlair(c.flairBadge, c.flairTitle)
                    ),
                    e('div', { className: 'opx-row-sub' }, `${c.characterCount} characters · ${c.arcCount} arcs · Updated ${new Date(c.updatedAt).toLocaleString()}`)
                  ),
                  e('button', {
                    type: 'button',
                    className: 'opx-comm-btn',
                    disabled: rivalLoading === c.id,
                    onClick: () => handleCompareFriend(c)
                  }, rivalLoading === c.id ? 'Loading…' : rivalData?.id === c.id ? '✓ Comparing' : '⚔ Compare Crews')
                ))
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
    const [open, setOpen] = useState(() => autoSync.needsWelcome());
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

  global.CommunityRanker = Object.freeze({ View: CommunityView, TopBarSyncBox, WelcomeModal, PasscodePanel, autoSync, CREW_BADGES, CREW_TITLES, isFlairUnlocked });
})(typeof window !== 'undefined' ? window : globalThis);
