/* Optional, local-only Ledger history. No network access or inferred ranks. */
(function (root) {
  'use strict';
  const TIERS = ['S+', 'S', 'A', 'B', 'C', 'D', 'F'];
  const MAX_SNAPSHOTS = 20;
  const MAX_LABEL = 60;
  const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const ranked = tier => TIERS.includes(tier);
  function rankingState(assignments = {}, tierOrders = {}, tierEvidence = {}) {
    const clean = Object.fromEntries(Object.entries(assignments).filter(([, tier]) => ranked(tier) || tier === '?').sort(([a], [b]) => Number(a) - Number(b)));
    const orders = {};
    for (const tier of TIERS) {
      const seen = new Set();
      orders[tier] = (tierOrders[tier] || []).filter(id => clean[id] === tier && !seen.has(id) && seen.add(id));
    }
    const evidence = {};
    for (const tier of TIERS) {
      const raw = tierEvidence?.[tier];
      const kind = ['precise', 'estimate', 'legacy'].includes(raw?.kind) ? raw.kind : orders[tier].length ? 'legacy' : null;
      if (!kind) continue;
      const excludedIds=Array.isArray(raw?.excludedIds)?raw.excludedIds.filter(id=>clean[id]===tier):undefined;
      const evidenceOrder=orders[tier].filter(id=>!excludedIds?.includes(id));
      const used = new Set(), ties = [];
      if (kind === 'precise') for (const group of Array.isArray(raw?.ties) ? raw.ties : []) {
        if (!Array.isArray(group) || group.length < 2 || new Set(group).size !== group.length || group.some(id => !evidenceOrder.includes(id) || used.has(id))) continue;
        const ordered = evidenceOrder.filter(id => group.includes(id));
        const start = evidenceOrder.indexOf(ordered[0]);
        if (ordered.some((id, index) => evidenceOrder[start + index] !== id)) continue;
        ordered.forEach(id => used.add(id)); ties.push(ordered);
      }
      evidence[tier] = { kind, ties, ...(Array.isArray(raw?.archiveSlots)?{archiveSlots:raw.archiveSlots.map(pair=>[...pair])}:{}), ...(excludedIds?{excludedIds:[...excludedIds]}:{}) };
    }
    return { assignments: clean, tierOrders: orders, tierEvidence: evidence };
  }
  const fingerprint = state => JSON.stringify(rankingState(state.assignments, state.tierOrders, state.tierEvidence));
  function validate(value, validId) {
    if (value === undefined) return [];
    const fail = () => { throw new Error('Invalid Ledger snapshots. Each backup can contain up to 20 valid snapshots.'); };
    if (!Array.isArray(value) || value.length > MAX_SNAPSHOTS) fail();
    const seen = new Set();
    return value.map(snapshot => {
      if (!object(snapshot) || snapshot.version !== 1 || typeof snapshot.id !== 'string' || !/^[a-zA-Z0-9_-]{1,80}$/.test(snapshot.id) || seen.has(snapshot.id) || typeof snapshot.label !== 'string' || snapshot.label.length > MAX_LABEL || /[\u0000-\u001f\u007f]/.test(snapshot.label) || !Number.isSafeInteger(snapshot.createdAt) || snapshot.createdAt < 0 || snapshot.createdAt > 8640000000000000 || !object(snapshot.assignments) || !object(snapshot.tierOrders)) fail();
      seen.add(snapshot.id);
      for (const [id, tier] of Object.entries(snapshot.assignments)) if (!/^(0|[1-9]\d*)$/.test(id) || !validId(Number(id)) || (!ranked(tier) && tier !== '?')) fail();
      if (!Object.values(snapshot.assignments).some(ranked)) fail();
      for (const [tier, order] of Object.entries(snapshot.tierOrders)) {
        if (!ranked(tier) || !Array.isArray(order) || new Set(order).size !== order.length || order.some(id => !Number.isSafeInteger(id) || !validId(id) || snapshot.assignments[id] !== tier)) fail();
      }
      if (snapshot.tierEvidence !== undefined) {
        if (!object(snapshot.tierEvidence)) fail();
        for (const [tier, evidence] of Object.entries(snapshot.tierEvidence)) {
          if (!ranked(tier) || !object(evidence) || !['precise', 'estimate', 'legacy'].includes(evidence.kind) || !Array.isArray(evidence.ties)) fail();
          if(evidence.archiveSlots!==undefined&&(!Array.isArray(evidence.archiveSlots)||new Set(evidence.archiveSlots.map(pair=>pair?.[0])).size!==evidence.archiveSlots.length||evidence.archiveSlots.some(pair=>!Array.isArray(pair)||pair.length!==2||![273,450,451].includes(pair[0])||snapshot.assignments[pair[0]]!==tier||!Number.isSafeInteger(pair[1])||pair[1]<0||pair[1]>2000)))fail();
          if(evidence.excludedIds!==undefined&&(!Array.isArray(evidence.excludedIds)||new Set(evidence.excludedIds).size!==evidence.excludedIds.length||evidence.excludedIds.some(id=>!Number.isSafeInteger(id)||!validId(id)||![273,450,451].includes(id)||snapshot.assignments[id]!==tier)))fail();
          const used = new Set(), order = (snapshot.tierOrders[tier] || []).filter(id=>!evidence.excludedIds?.includes(id));
          for (const group of evidence.ties) {
            if (evidence.kind !== 'precise' || !Array.isArray(group) || group.length < 2 || new Set(group).size !== group.length || group.some(id => !Number.isSafeInteger(id) || !validId(id) || !order.includes(id) || used.has(id))) fail();
            const positions = group.map(id => order.indexOf(id)).sort((a, b) => a - b);
            if (positions.some((index, i) => index !== positions[0] + i)) fail();
            group.forEach(id => used.add(id));
          }
        }
      }
      return { version: 1, id: snapshot.id, label: snapshot.label.trim(), createdAt: snapshot.createdAt, ...rankingState(snapshot.assignments, snapshot.tierOrders, snapshot.tierEvidence) };
    });
  }
  function create(assignments, tierOrders, label = '', createdAt = Date.now(), id, tierEvidence = {}) {
    return { version: 1, id: id || ('ledger-' + createdAt.toString(36) + '-' + Math.random().toString(36).slice(2, 10)), label: label.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, MAX_LABEL), createdAt, ...rankingState(assignments, tierOrders, tierEvidence) };
  }
  function positionInfo(state) {
    const result = {}, clean = rankingState(state.assignments, state.tierOrders, state.tierEvidence);
    let offset = 0;
    for (const tier of TIERS) {
      const evidence = clean.tierEvidence[tier];
      const members = Object.keys(clean.assignments).filter(id => clean.assignments[id] === tier&&!evidence?.excludedIds?.includes(Number(id))).map(Number);
      const order = clean.tierOrders[tier].filter(id=>!evidence?.excludedIds?.includes(id));
      // Full order is not proof: Quick Rank estimates and legacy order are not precise.
      if (evidence?.kind === 'precise' && order.length === members.length) {
        order.forEach((id, index) => {
          const group = evidence.ties.find(tie => tie.includes(id)) || [id];
          result[id] = { rank: offset + order.indexOf(group[0]) + 1, ...(evidence.excludedIds?{scope:evidence.excludedIds.join(',')}:{}), shared: group.length > 1, group };
        });
      }
      offset += Object.values(clean.assignments).filter(value=>value===tier).length;
    }
    return result;
  }
  function exactPositions(state) {
    return Object.fromEntries(Object.entries(positionInfo(state)).map(([id, info]) => [id, info.rank]));
  }
  function compare(before, after) {
    const oldState = rankingState(before.assignments, before.tierOrders, before.tierEvidence), newState = rankingState(after.assignments, after.tierOrders, after.tierEvidence);
    const oldPositions = positionInfo(oldState), newPositions = positionInfo(newState);
    const result = { rises: [], falls: [], added: [], removed: [], positions: [], newlyRefined: [], provisional: 0, orderChanges: [], otherDecisions: 0, unchanged: true };
    const ids = new Set([...Object.keys(oldState.assignments), ...Object.keys(newState.assignments)]);
    for (const key of ids) {
      const id = Number(key), from = oldState.assignments[id], to = newState.assignments[id];
      if (!ranked(from) && ranked(to)) result.added.push({ id, to });
      else if (ranked(from) && !ranked(to)) result.removed.push({ id, from, to: to === '?' ? 'Don’t Care' : 'Unranked' });
      else if (ranked(from) && ranked(to)) {
        const tiers = TIERS.indexOf(from) - TIERS.indexOf(to);
        if (tiers) (tiers > 0 ? result.rises : result.falls).push({ id, from, to, delta: Math.abs(tiers) });
        // Separate exact position movements from tier movements: never compare different units.
        if (oldPositions[id] !== undefined && newPositions[id] !== undefined) {
          const beforePosition = oldPositions[id], afterPosition = newPositions[id];
          const delta = beforePosition.rank - afterPosition.rank;
          if((beforePosition.scope||'')!==(afterPosition.scope||'')){result.provisional++;continue;}
          if (delta || JSON.stringify([...beforePosition.group].sort((a, b) => a - b)) !== JSON.stringify([...afterPosition.group].sort((a, b) => a - b))) result.positions.push({ id, from: beforePosition.rank, to: afterPosition.rank, fromShared: beforePosition.shared, toShared: afterPosition.shared, delta });
        } else if (oldPositions[id] === undefined && newPositions[id] !== undefined) result.newlyRefined.push({ id, to: newPositions[id].rank, toShared: newPositions[id].shared });
        else result.provisional++;
      } else if (from !== to) result.otherDecisions++;
    }
    const byChange = (a, b) => b.delta - a.delta || a.id - b.id;
    result.rises.sort(byChange); result.falls.sort(byChange);
    result.positions.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.id - b.id);
    result.added.sort((a, b) => TIERS.indexOf(a.to) - TIERS.indexOf(b.to) || a.id - b.id);
    result.orderChanges = TIERS.filter(tier => JSON.stringify([oldState.tierOrders[tier], oldState.tierEvidence[tier]]) !== JSON.stringify([newState.tierOrders[tier], newState.tierEvidence[tier]]));
    result.unchanged = fingerprint(oldState) === fingerprint(newState);
    return result;
  }
  function SnapshotPanel({ snapshots, setSnapshots, assignments, tierOrders, tierEvidence = {}, characters, saveBlocked = false, saveError = false }) {
    const React = root.React, e = React.createElement;
    const [label, setLabel] = React.useState('');
    const [fromId, setFromId] = React.useState(snapshots[snapshots.length - 1]?.id || '');
    const [toId, setToId] = React.useState('current');
    const [notice, setNotice] = React.useState('');
    const operationLock = React.useRef(false);
    const byId = React.useMemo(() => Object.fromEntries(characters.map(c => [c.id, c])), [characters]);
    const current = React.useMemo(() => rankingState(assignments, tierOrders, tierEvidence), [assignments, tierOrders, tierEvidence]);
    const from = snapshots.find(s => s.id === fromId) || snapshots[snapshots.length - 1];
    const to = toId === 'current' ? current : snapshots.find(s => s.id === toId) || current;
    const changes = from ? compare(from, to) : null;
    const duplicate = snapshots.length && fingerprint(snapshots[snapshots.length - 1]) === fingerprint(current);
    const count = Object.values(assignments).filter(ranked).length;
    const title = snapshot => snapshot.label || new Date(snapshot.createdAt).toLocaleString(undefined, { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    const safeFromId = from?.id || '';
    const safeToId = to === current ? 'current' : to.id;
    const save = event => {
      event.preventDefault();
      if (operationLock.current || !count || duplicate || snapshots.length >= MAX_SNAPSHOTS || saveBlocked) return;
      operationLock.current = true;
      const snapshot = create(assignments, tierOrders, label, Date.now(), undefined, tierEvidence);
      setSnapshots(previous => previous.length >= MAX_SNAPSHOTS || (previous.length && fingerprint(previous[previous.length - 1]) === fingerprint(snapshot)) ? previous : [...previous, snapshot]);
      setFromId(snapshot.id); setToId('current'); setLabel(''); setNotice('Snapshot added.');
      setTimeout(() => { operationLock.current = false; }, 0);
    };
    const remove = () => {
      if (!from || !root.confirm('Delete “' + title(from) + '” from your Ledger history? Your current rankings will not change. Keep a JSON backup first if you may want this snapshot later.')) return;
      setSnapshots(previous => previous.filter(s => s.id !== from.id));
      setFromId(''); if (toId === from.id) setToId('current'); setNotice('Snapshot deleted. Current rankings are unchanged.');
    };
    const name = id => byId[id]?.name || 'Character ' + id;
    const list = (items, description, empty, limit = 5) => items.length ? e(React.Fragment, null, e('ul', null, items.slice(0, limit).map(item => e('li', { key: item.id }, e('strong', null, name(item.id)), e('span', null, description(item))))), items.length > limit && e('p', { className: 'snapshot-more' }, '+', items.length - limit, ' more')) : e('p', { className: 'snapshot-none' }, empty);
    return e('details', { className: 'ledger-snapshots' },
      e('summary', null, e('span', null, 'Snapshots'), e('span', { className: 'snapshot-count' }, snapshots.length ? snapshots.length + ' / ' + MAX_SNAPSHOTS : 'Keep a moment'), e('span', { 'aria-hidden': 'true', className: 'snapshot-chevron' }, '⌄')),
      e('div', { className: 'snapshot-content' },
        e('p', { className: 'snapshot-intro' }, 'Keep today’s rankings, then see what changes. Stored only in this browser and included in JSON backups.'),
        e('form', { className: 'snapshot-create', onSubmit: save },
          e('label', null, e('span', { className: 'sr-only' }, 'Snapshot name (optional)'), e('input', { type: 'text', value: label, maxLength: MAX_LABEL, placeholder: 'Name this moment (optional)', onChange: event => setLabel(event.target.value), 'aria-label': 'Snapshot name (optional)' })),
          e('button', { type: 'submit', disabled: !count || !!duplicate || snapshots.length >= MAX_SNAPSHOTS || saveBlocked }, 'Save snapshot')),
        e('p', { className: 'snapshot-state', role: 'status' }, saveBlocked ? 'Browser saving is paused. Restore a valid backup before adding history.' : saveError ? 'Browser saving failed. Export JSON now to keep your snapshots.' : snapshots.length >= MAX_SNAPSHOTS ? 'Your 20 snapshots are safe. Export a backup, then delete one to make room.' : !count ? 'Judge a character to start your history.' : notice || (duplicate ? 'Your latest snapshot already matches these rankings.' : '')),
        from && e(React.Fragment, null,
          e('div', { className: 'snapshot-compare-controls' },
            e('label', null, e('span', null, 'From'), e('select', { value: safeFromId, onChange: event => { setFromId(event.target.value); setNotice(''); }, 'aria-label': 'Compare from snapshot' }, [...snapshots].reverse().map(s => e('option', { key: s.id, value: s.id }, title(s))))),
            e('label', null, e('span', null, 'To'), e('select', { value: safeToId, onChange: event => { setToId(event.target.value); setNotice(''); }, 'aria-label': 'Compare to snapshot or current rankings' }, e('option', { value: 'current' }, 'Current rankings'), [...snapshots].reverse().map(s => e('option', { key: s.id, value: s.id }, title(s))))),
            e('button', { type: 'button', className: 'snapshot-delete', onClick: remove, 'aria-label': 'Delete selected From snapshot' }, 'Delete snapshot')),
          e('p', { className: 'snapshot-baseline' }, e('time', { dateTime: new Date(from.createdAt).toISOString() }, new Date(from.createdAt).toLocaleString()), ' · ', Object.values(from.assignments).filter(ranked).length, ' tier-ranked'),
          changes.unchanged ? e('p', { className: 'snapshot-no-changes' }, safeFromId === safeToId ? 'Choose a different snapshot to compare.' : 'No ranking changes between these moments.') : e(React.Fragment, null,
            e('div', { className: 'snapshot-changes' },
              e('section', null, e('h4', null, 'Biggest rises', e('span', null, changes.rises.length)), list(changes.rises, item => item.from + ' → ' + item.to + ' · up ' + item.delta + (item.delta === 1 ? ' tier' : ' tiers'), 'No tier rises.')),
              e('section', null, e('h4', null, 'Biggest falls', e('span', null, changes.falls.length)), list(changes.falls, item => item.from + ' → ' + item.to + ' · down ' + item.delta + (item.delta === 1 ? ' tier' : ' tiers'), 'No tier falls.')),
              e('section', null, e('h4', null, 'Newly ranked', e('span', null, changes.added.length)), list(changes.added, item => 'New in tier ' + item.to, 'No new tier rankings.'))),
            (changes.positions.length > 0 || changes.newlyRefined.length > 0) && e('details', { className: 'snapshot-detail' }, e('summary', null, 'Exact positions', e('span', null, changes.positions.length, ' changed', changes.newlyRefined.length ? ' · ' + changes.newlyRefined.length + ' newly established' : '')),
              e('p', null, 'Only fully completed Precise tiers establish positions. Equal groups share a rank. Quick Rank estimates and older orders do not. Joining or leaving characters can also change positions.'),
              list(changes.positions, item => (item.fromShared ? 'joint #' : '#') + item.from + ' → ' + (item.toShared ? 'joint #' : '#') + item.to + ' · ' + (item.delta ? (item.delta > 0 ? 'up ' : 'down ') + Math.abs(item.delta) : 'equal group changed'), 'No comparable position changes.', 10),
              changes.newlyRefined.length > 0 && e(React.Fragment, null, e('h4', null, 'Newly established positions'), list(changes.newlyRefined, item => (item.toShared ? 'joint #' : '#') + item.to + ' · no earlier exact position', '', 10))),
            changes.removed.length > 0 && e('details', { className: 'snapshot-detail' }, e('summary', null, 'No longer tier-ranked', e('span', null, changes.removed.length)), list(changes.removed, item => item.from + ' → ' + item.to, '', 10)),
            changes.orderChanges.length > 0 && changes.positions.length === 0 && e('p', { className: 'snapshot-caveat' }, 'Within-tier ordering changed in ', changes.orderChanges.join(', '), '. No comparable exact position changes.'),
            changes.otherDecisions > 0 && e('p', { className: 'snapshot-caveat' }, changes.otherDecisions, ' other Don’t Care ', changes.otherDecisions === 1 ? 'decision changed.' : 'decisions changed.'),
            e('p', { className: 'snapshot-caveat' }, 'Rises and falls compare tiers, not roster-list numbers. Estimates, older orders and incomplete tiers never receive inferred exact positions.')))));
  }
  const api = { MAX_SNAPSHOTS, MAX_LABEL, rankingState, fingerprint, validate, create, positionInfo, exactPositions, compare, SnapshotPanel };
  root.LedgerSnapshots = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
