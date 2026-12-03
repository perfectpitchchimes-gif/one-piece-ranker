/* Community Aggregate Ranking UI (Characters + Story Arcs + Hot Takes + Contributors) */
(function (global) {
  'use strict';

  const TIER_SCORE = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
  const ORDERED_TIERS = ['S', 'A', 'B', 'C', 'D', 'F'];
  const TOKEN_KEY = 'op-community-edit-token-v1';
  const NAME_KEY = 'op-community-display-name-v1';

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
    PortraitComponent
  }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useMemo, useCallback } = React;
    const arcById = (global.ArcRanker && global.ArcRanker.ARC_BY_ID) || {};

    const [subTab, setSubTab] = useState('characters');
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [rivalLoading, setRivalLoading] = useState('');
    const [rivalData, setRivalData] = useState(null);
    const [rivalError, setRivalError] = useState('');

    const [displayName, setDisplayName] = useState(() => {
      try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; }
    });
    const [editToken, setEditToken] = useState(() => {
      try { return localStorage.getItem(TOKEN_KEY) || ''; } catch { return ''; }
    });
    const [submitBusy, setSubmitBusy] = useState(false);
    const [submitStatus, setSubmitStatus] = useState('');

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

    useEffect(() => { fetchSummary(); }, [fetchSummary]);

    const handlePublish = async ev => {
      ev.preventDefault();
      if (submitBusy || (myCharCount === 0 && myArcCount === 0)) return;
      setSubmitBusy(true);
      setSubmitStatus('');
      try {
        const cleanName = displayName.trim();
        try { localStorage.setItem(NAME_KEY, cleanName); } catch {}
        const res = await fetch('/api/community/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({
            displayName: cleanName || 'Anonymous Pirate',
            editToken: editToken || undefined,
            assignments,
            tierOrders,
            arcAssignments,
            arcTierOrders
          })
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'Could not publish ranking.');
        if (body.editToken) {
          setEditToken(body.editToken);
          try { localStorage.setItem(TOKEN_KEY, body.editToken); } catch {}
        }
        setSubmitStatus(
          body.updated
            ? `Updated your submission (${body.characterCount} chars, ${body.arcCount} arcs)!`
            : `Published as "${body.displayName}" (${body.characterCount} chars, ${body.arcCount} arcs)!`
        );
        global.GrandLineUI?.audio?.playDenDenMushi?.();
        await fetchSummary();
      } catch (err) {
        setSubmitStatus(`Publish failed: ${err.message}`);
      } finally {
        setSubmitBusy(false);
      }
    };

    const handleDelete = async () => {
      if (!editToken || submitBusy) return;
      if (!window.confirm('Remove your ranking from the community aggregate?')) return;
      setSubmitBusy(true);
      setSubmitStatus('');
      try {
        const res = await fetch('/api/community/submission', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ editToken })
        });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'Could not remove submission.');
        setEditToken('');
        try { localStorage.removeItem(TOKEN_KEY); } catch {}
        setSubmitStatus('Your submission was removed.');
        await fetchSummary();
      } catch (err) {
        setSubmitStatus(`Remove failed: ${err.message}`);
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
        if (myTier === 'S' && theirTier === 'S') sharedS.push(c);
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
          e('span', null, 'CH. 1–1125 EDITION')
        ),
        e('div', { className: 'opx-wej-crest' },
          e('svg', { viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true },
            e('circle', { cx: 18, cy: 18, r: 15, stroke: 'currentColor', strokeWidth: 1.8 }),
            e('path', { d: 'M8 20c4-6 9-8 10-8s6 2 10 8c-3-1-6-1-10 1-4-2-7-2-10-1z', fill: 'currentColor', opacity: 0.85 }),
            e('circle', { cx: 18, cy: 13, r: 2.3, fill: 'currentColor' })
          ),
          e('h2', { className: 'opx-wej-title' }, 'Grand Line Consensus'),
          e('svg', { viewBox: '0 0 36 36', fill: 'none', 'aria-hidden': true },
            e('circle', { cx: 18, cy: 18, r: 15, stroke: 'currentColor', strokeWidth: 1.8 }),
            e('path', { d: 'M18 6l2.8 9.2L30 18l-9.2 2.8L18 30l-2.8-9.2L6 18l9.2-2.8z', fill: 'currentColor', opacity: 0.85 })
          )
        ),
        e('p', { className: 'opx-wej-deck' }, 'Live crew-wide character & story arc standings, Bayesian-weighted rankings, and your sharpest hot takes against the fleet.')
      ),
      e('div', { className: 'opx-card opx-wej-dispatch' },
        e('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 } },
          e('div', null,
            e('h3', { className: 'opx-dispatch-title' }, 'Dispatch Your Logbook to Morgans'),
            e('p', { style: { margin: 0, fontSize: 14 } }, 'Publish your Character & Story Arc rankings to combine everyone\'s lists into one shared consensus leaderboard.')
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
            placeholder: 'Your pirate / display name',
            'aria-label': 'Display name',
            value: displayName,
            onChange: ev => setDisplayName(ev.target.value)
          }),
          e('button', {
            type: 'submit',
            className: 'opx-comm-btn',
            disabled: submitBusy || (myCharCount === 0 && myArcCount === 0)
          }, submitBusy
            ? 'Saving…'
            : editToken
              ? `Update Mine (${myCharCount} chars · ${myArcCount} arcs)`
              : `Publish Ranking (${myCharCount} chars · ${myArcCount} arcs)`),
          editToken && e('button', {
            type: 'button',
            className: 'opx-comm-btn is-danger',
            disabled: submitBusy,
            onClick: handleDelete
          }, 'Remove Mine')
        ),
        submitStatus && e('p', { role: 'status', style: { margin: '10px 0 0', fontWeight: 600, fontSize: 13 } }, submitStatus)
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
          ['hottakes', `My Hot Takes (${hotTakes.length})`],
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
                      e('div', { className: 'opx-row-name' }, c.name),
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

      !loading && data && subTab === 'hottakes' && (
        hotTakes.length === 0
          ? e('div', { className: 'opx-empty' }, 'No major disagreements with the group yet — publish rankings with your friends to see your spicy takes!')
          : e('div', { className: 'opx-list' },
              hotTakes.map(t => e('div', { key: t.key, className: 'opx-row' },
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
                    e('h3', null, `You vs. ${rivalData.displayName}`)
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
                    e('div', { className: 'opx-row-name' }, c.displayName),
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

  global.CommunityRanker = Object.freeze({ View: CommunityView });
})(typeof window !== 'undefined' ? window : globalThis);
