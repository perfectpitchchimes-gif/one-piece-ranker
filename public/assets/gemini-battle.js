/* Gemini Live Battle Arena add-on:
   - Stage & Fight Mode selectors (Egghead Labophase, Onigashima Rooftop, Marineford, Enies Lobby, Sabaody; Canon/Prime/Awakening/Banquet Chaos)
   - Copyable Matchup Deep Link (#battle?a=X&b=Y)
   - Staggered Manga Beat-by-Beat Reveal + Fullscreen Lightbox
   - Shared SQLite "Hall of Clashes" Archive with live Cheers!
*/
(function (global) {
  'use strict';

  const STAGES = [
    ['neutral', 'Stage: Neutral Dry Ground'],
    ['egghead', 'Stage: Egghead Labophase'],
    ['onigashima', 'Stage: Onigashima Skull Rooftop'],
    ['marineford', 'Stage: Marineford Crescent Bay'],
    ['enieslobby', 'Stage: Enies Lobby Bridge'],
    ['sabaody', 'Stage: Sabaody Mangrove Grove']
  ];
  const STAGE_LABEL = Object.fromEntries(STAGES.map(([k, v]) => [k, v.replace(/^Stage:\s*/, '')]));

  const MODES = [
    ['canon', 'Mode: Canon (Ep. 1138 / Ch. 1104)'],
    ['prime', 'Mode: All-Time Prime'],
    ['awakening', 'Mode: All-Out Haki & Awakening'],
    ['comedy', 'Mode: Oda Banquet Chaos']
  ];
  const MODE_LABEL = Object.fromEntries(MODES.map(([k, v]) => [k, v.replace(/^Mode:\s*/, '')]));

  const ICONIC_MATCHUPS = [
    { label: 'Luffy vs. Kizaru', left: 0, right: 254, stage: 'egghead' },
    { label: 'Zoro vs. S-Hawk', left: 9, right: 1258, stage: 'egghead' },
    { label: 'Luffy vs. Saturn', left: 0, right: 1305, stage: 'egghead' },
    { label: 'Shanks vs. Kid', left: 1, right: 245, stage: 'neutral' },
    { label: 'Garp vs. Kuzan', left: 202, right: 122, stage: 'marineford' },
    { label: 'Blackbeard vs. Law', left: 131, right: 244, stage: 'neutral' }
  ];

  function formatWait(sec) {
    const s = Math.max(1, Math.ceil(Number(sec) || 1));
    if (s < 60) return `${s}s`;
    const mins = Math.ceil(s / 60);
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    const rem = mins % 60;
    return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
  }

  function GeminiBattlePanel({ left, right, charactersById, PortraitComponent, onSelectMatchup }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect, useRef, useCallback } = React;

    const [status, setStatus] = useState(null);
    const [quota, setQuota] = useState(null);
    const [busy, setBusy] = useState(false);
    const [analysis, setAnalysis] = useState(null);
    const [revealedBeats, setRevealedBeats] = useState(0);
    const [error, setError] = useState('');

    const [stage, setStage] = useState('egghead');
    const [mode, setMode] = useState('canon');
    const [style, setStyle] = useState('manga');
    const [panelBusy, setPanelBusy] = useState(false);
    const [panel, setPanel] = useState(null);
    const [panelError, setPanelError] = useState('');
    const [lightboxUrl, setLightboxUrl] = useState(null);
    const [lightboxCaption, setLightboxCaption] = useState('');

    const [archive, setArchive] = useState([]);
    const [archiveLoading, setArchiveLoading] = useState(false);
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

    // Staggered beat-by-beat curtain reveal
    useEffect(() => {
      const total = Array.isArray(analysis?.playByPlay) ? analysis.playByPlay.length : 0;
      if (!total) { setRevealedBeats(0); return; }
      const reduced = global.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (reduced) { setRevealedBeats(total); return; }
      setRevealedBeats(1);
      const timers = [];
      for (let i = 2; i <= total; i++) {
        timers.push(setTimeout(() => setRevealedBeats(i), (i - 1) * 280));
      }
      return () => timers.forEach(clearTimeout);
    }, [analysis]);

    // Reset results when fighter selection changes
    useEffect(() => {
      reqRef.current?.abort();
      reqRef.current = null;
      panelReqRef.current?.abort();
      panelReqRef.current = null;
      setBusy(false);
      setPanelBusy(false);
      setAnalysis(null);
      setError('');
      setPanel(null);
      setPanelError('');
    }, [left, right]);

    const runNarration = async () => {
      if (busy || left === right) return;
      reqRef.current?.abort();
      const ac = new AbortController();
      reqRef.current = ac;
      setBusy(true);
      setError('');
      setAnalysis(null);
      setPanel(null);
      setPanelError('');
      global.GrandLineUI?.audio?.playClashImpact?.();
      try {
        const res = await fetch('/api/gemini-battle/analyze', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          signal: ac.signal,
          body: JSON.stringify({ left, right, stage, mode })
        });
        const body = await res.json();
        if (reqRef.current !== ac) return;
        if (body?.quota) setQuota(body.quota);
        if (!res.ok) {
          setError(body.error || 'Gemini battle narration failed.');
          return;
        }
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
    };

    const runPanel = async () => {
      if (panelBusy || left === right) return;
      panelReqRef.current?.abort();
      const ac = new AbortController();
      panelReqRef.current = ac;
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
            style,
            stage,
            battleId: analysis?.battleId || undefined,
            scenePrompt: analysis?.scenePrompt || ''
          })
        });
        const body = await res.json();
        if (panelReqRef.current !== ac) return;
        if (body?.quota) setQuota(body.quota);
        if (!res.ok) {
          setPanelError(body.error || 'Battle panel generation failed.');
          return;
        }
        setPanel(body);
        if (analysis?.battleId) fetchArchive();
      } catch {
        if (panelReqRef.current === ac) setPanelError('Battle panel generation cancelled or unreachable.');
      } finally {
        if (panelReqRef.current === ac) {
          panelReqRef.current = null;
          setPanelBusy(false);
        }
      }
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
    const enabled = status?.enabled === true;
    const isSniperMatch = left === 25 || right === 25 || left === 757 || right === 757;

    useEffect(() => {
      if (isSniperMatch) global.GrandLineSecrets?.unlockSecret?.('sniper-island', { silent: true });
    }, [isSniperMatch]);

    return e('section', { className: 'opx-gemini-arena', 'aria-label': 'Gemini Live Battle Arena' },
      e('div', { className: 'opx-gemini-top' },
        e('div', null,
          e('div', { className: 'opx-gemini-kicker' },
            'MANGA CLASH SPREAD · EGGHEAD (EP. 1138 / CH. 1104)',
            isSniperMatch && e('span', { className: 'gl-sniper-tag' }, ' · Sniper Island')
          ),
          e('h3', null, 'Gemini Live Battle Arena')
        ),
        e('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          global.GrandLineUI?.CopyLinkButton && e(global.GrandLineUI.CopyLinkButton, {
            hashPath: `battle?a=${left}&b=${right}`,
            label: 'Share Matchup',
            ariaLabel: `Copy shareable link for ${leftChar?.name || 'Fighter 1'} vs ${rightChar?.name || 'Fighter 2'}`
          }),
          e('span', {
            className: 'opx-gemini-badge ' + (enabled ? 'is-live' : 'is-off'),
            title: enabled ? `Live narration & spread engine (${status.textModel} · ${status.imageModel})` : 'Server API key not configured'
          },
            e('span', { className: 'gl-live-dot', 'aria-hidden': true }),
            e('span', null, enabled ? 'Arena Ready' : 'Arena Offline')
          )
        )
      ),
      e('p', { className: 'opx-gemini-lead' },
        enabled
          ? `Choose a Grand Line battlefield & ruleset for ${leftChar?.name || 'Fighter 1'} vs. ${rightChar?.name || 'Fighter 2'}, narrate the clash spoiler-safe through Ep. 1138 (Ch. 1104), and illustrate a 16:9 manga spread.`
          : 'Configure a server API key to unlock live battle narration, illustrated 16:9 manga clash spreads, and the shared Hall of Clashes.'
      ),

      onSelectMatchup && e('div', { className: 'gl-battle-presets', role: 'group', 'aria-label': 'Iconic matchup presets' },
        e('span', { className: 'gl-battle-presets-label' }, 'Iconic Clashes:'),
        ICONIC_MATCHUPS.filter(m => charactersById[m.left] && charactersById[m.right]).map(m => e('button', {
          key: `${m.left}-${m.right}`,
          type: 'button',
          className: 'gl-preset-chip' + ((left === m.left && right === m.right) ? ' is-active' : ''),
          disabled: busy || panelBusy,
          onClick: () => {
            setStage(m.stage);
            onSelectMatchup(m.left, m.right);
          }
        }, m.label))
      ),

      e('div', { className: 'gl-battle-staging', role: 'group', 'aria-label': 'Battle stage and rules' },
        e('select', {
          'aria-label': 'Battlefield stage',
          value: stage,
          disabled: busy || panelBusy,
          onChange: ev => setStage(ev.target.value)
        }, STAGES.map(([k, lbl]) => e('option', { key: k, value: k }, lbl))),
        e('select', {
          'aria-label': 'Battle ruleset mode',
          value: mode,
          disabled: busy,
          onChange: ev => setMode(ev.target.value)
        }, MODES.map(([k, lbl]) => e('option', { key: k, value: k }, lbl))),
        e('select', {
          'aria-label': 'Battle panel art style',
          value: style,
          disabled: panelBusy,
          onChange: ev => setStyle(ev.target.value)
        },
          e('option', { value: 'manga' }, 'Art: Shonen Manga Ink'),
          e('option', { value: 'color' }, 'Art: Anime Color Spread'),
          e('option', { value: 'poster' }, 'Art: Epic Clash Illustration')
        )
      ),

      enabled && quota && e('div', { className: 'gl-quota-bar', role: 'status', 'aria-live': 'polite' },
        e('span', { className: 'gl-quota-pill' + (quota.battle?.remaining === 0 ? ' is-capped' : '') },
          e('img', { src: 'assets/ui-icons/crossed-swords.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 15, height: 15 } }),
          e('span', null, quota.battle?.remaining === 0
            ? `Battles capped · resets in ${formatWait(quota.battle.retryAfterSec)}`
            : `Battles left: ${quota.battle.hourlyRemaining}/${quota.battle.hourlyLimit} hr · ${quota.battle.dailyRemaining}/${quota.battle.dailyLimit} day`)
        ),
        e('span', { className: 'gl-quota-pill' + (quota.panel?.remaining === 0 ? ' is-capped' : '') },
          e('img', { src: 'assets/ui-icons/wanted-scroll.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 15, height: 15 } }),
          e('span', null, quota.panel?.remaining === 0
            ? `Panels capped · resets in ${formatWait(quota.panel.retryAfterSec)}`
            : `Panels left: ${quota.panel.hourlyRemaining}/${quota.panel.hourlyLimit} hr · ${quota.panel.dailyRemaining}/${quota.panel.dailyLimit} day`)
        )
      ),

      e('div', { className: 'opx-gemini-actions' },
        e('button', {
          type: 'button',
          className: 'opx-comm-btn gl-btn-with-icon',
          disabled: !enabled || busy || left === right || quota?.battle?.remaining === 0,
          title: quota?.battle?.remaining === 0 ? `Hourly/daily battle cap reached. Resets in ${formatWait(quota.battle.retryAfterSec)}.` : undefined,
          onClick: runNarration
        },
          e('img', { src: 'assets/ui-icons/crossed-swords.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 18, height: 18 } }),
          e('span', null, busy ? 'Narrating clash…' : quota?.battle?.remaining === 0 ? `Battle cap · ${formatWait(quota.battle.retryAfterSec)}` : 'Narrate & Decide Clash')
        ),
        busy && e('button', {
          type: 'button',
          className: 'opx-comm-btn is-danger',
          onClick: () => { reqRef.current?.abort(); setBusy(false); }
        }, 'Cancel'),
        e('button', {
          type: 'button',
          className: 'opx-comm-btn gl-btn-with-icon',
          disabled: !enabled || panelBusy || left === right || quota?.panel?.remaining === 0,
          title: quota?.panel?.remaining === 0 ? `Hourly/daily panel cap reached. Resets in ${formatWait(quota.panel.retryAfterSec)}.` : undefined,
          onClick: runPanel
        },
          e('img', { src: 'assets/ui-icons/wanted-scroll.png', alt: '', 'aria-hidden': true, className: 'gl-ui-icon', style: { width: 18, height: 18 } }),
          e('span', null, panelBusy ? 'Drawing manga spread…' : quota?.panel?.remaining === 0 ? `Panel cap · ${formatWait(quota.panel.retryAfterSec)}` : 'Illustrate 16:9 Battle Spread')
        ),
        panelBusy && e('button', {
          type: 'button',
          className: 'opx-comm-btn is-danger',
          onClick: () => { panelReqRef.current?.abort(); setPanelBusy(false); }
        }, 'Cancel')
      ),

      error && e('div', { className: 'opx-error', role: 'alert' }, error),

      analysis && e('div', { className: 'opx-gemini-result', role: 'status', 'aria-live': 'polite' },
        e('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          e('strong', { style: { fontSize: 22 } },
            analysis.verdict === 'uncertain'
              ? 'Too uncertain to call'
              : analysis.verdict === 'draw'
                ? 'Deadlock / Draw'
                : `${charactersById[analysis.verdict === 'left' ? left : right]?.name} favored`
          ),
          e('span', { className: 'opx-pill', style: { background: '#1f3c40', textTransform: 'uppercase' } }, `${analysis.confidence} confidence`),
          analysis.stageLabel && e('span', { className: 'opx-pill', style: { background: '#7b4f1d' } }, analysis.stageLabel),
          analysis.modeLabel && e('span', { className: 'opx-pill', style: { background: '#6e2121' } }, analysis.modeLabel)
        ),
        e('div', { className: 'opx-gemini-headline' }, analysis.headline),
        e('p', { style: { margin: '0 0 10px' } }, analysis.summary),

        Array.isArray(analysis.playByPlay) && analysis.playByPlay.length > 0 && e('div', { className: 'opx-gemini-beats' },
          e('strong', null, 'Play-by-Play Manga Beats'),
          e('ol', { className: 'opx-gemini-beat-list' },
            analysis.playByPlay.slice(0, Math.max(1, revealedBeats)).map((beat, i) => e('li', { key: i, className: 'opx-gemini-beat-item is-revealed' },
              e('span', { className: 'opx-beat-num', 'aria-hidden': true }, String(i + 1).padStart(2, '0')),
              e('span', null, beat)
            ))
          )
        ),

        e('details', { open: true },
          e('summary', { style: { cursor: 'pointer', fontWeight: 700 } }, 'Tactical Breakdown & Caveats'),
          (analysis.reasoning || []).map((r, i) => e('p', { key: 'r' + i, style: { margin: '6px 0' } }, '• ' + r)),
          (analysis.uncertainty || []).map((u, i) => e('p', { key: 'u' + i, style: { margin: '6px 0', color: '#6b4c1e' } }, '⚠ ' + u))
        )
      ),

      panelError && e('div', { className: 'opx-error', role: 'alert' }, panelError),

      panel?.dataUrl && e('figure', { className: 'opx-gemini-figure' },
        e('img', {
          src: panel.dataUrl,
          className: 'is-expandable',
          alt: `${leftChar?.name || 'Fighter 1'} vs ${rightChar?.name || 'Fighter 2'} — ${panel.styleLabel}`,
          title: 'Click to inspect fullscreen',
          onClick: () => {
            setLightboxUrl(panel.dataUrl);
            setLightboxCaption(`${leftChar?.name || 'Fighter 1'} vs ${rightChar?.name || 'Fighter 2'} · ${panel.styleLabel}`);
          }
        }),
        e('figcaption', null,
          e('span', null, `${panel.styleLabel}${panel.usedReferences?.left || panel.usedReferences?.right ? ' · Official Portrait Reference' : ''}`),
          e('span', { style: { display: 'inline-flex', gap: 12, alignItems: 'center' } },
            e('button', {
              type: 'button',
              className: 'opx-comm-btn',
              style: { padding: '5px 10px', fontSize: 11 },
              onClick: () => {
                setLightboxUrl(panel.dataUrl);
                setLightboxCaption(`${leftChar?.name || 'Fighter 1'} vs ${rightChar?.name || 'Fighter 2'} · ${panel.styleLabel}`);
              }
            }, 'Fullscreen'),
            e('a', { href: panel.dataUrl, download: `one-piece-battle-${left}-vs-${right}.png` }, 'Download Panel')
          )
        )
      ),

      /* ---------- Shared "Hall of Clashes" SQLite Battle Archive ---------- */
      e('section', { className: 'gl-hall-of-clashes', 'aria-label': 'Hall of Clashes Battle Archive' },
        e('div', { className: 'gl-hall-head' },
          e('div', null,
            e('div', { className: 'opx-folio-kicker' }, 'SHARED CREW REPLAY GALLERY'),
            e('h4', null, `Hall of Clashes (${archive.length})`)
          ),
          e('button', {
            type: 'button',
            className: 'opx-comm-btn',
            style: { padding: '6px 12px', fontSize: 11 },
            disabled: archiveLoading,
            onClick: fetchArchive
          }, archiveLoading ? 'Refreshing…' : '↻ Refresh Archive')
        ),
        archive.length === 0
          ? e('p', { className: 'gl-hall-empty' }, 'No clashes archived yet. Every Gemini battle generated on this server is automatically recorded here for your crew to replay and cheer!')
          : e('div', { className: 'gl-hall-grid' },
              archive.map(b => {
                const lc = charactersById[b.leftId];
                const rc = charactersById[b.rightId];
                const isExpanded = expandedBattleId === b.id;
                const winnerText = b.verdict === 'left'
                  ? `${b.leftName} favored`
                  : b.verdict === 'right'
                    ? `${b.rightName} favored`
                    : b.verdict === 'draw' ? 'Draw' : 'Uncertain';
                return e('article', { key: b.id, className: 'gl-hall-card' },
                  e('div', { className: 'gl-hall-card-top' },
                    PortraitComponent && lc && e(PortraitComponent, { char: lc, size: 40, rounded: 4 }),
                    e('span', { className: 'gl-hall-vs' }, 'VS'),
                    PortraitComponent && rc && e(PortraitComponent, { char: rc, size: 40, rounded: 4 }),
                    e('div', { style: { flex: 1, minWidth: 0 } },
                      e('strong', { style: { display: 'block', fontSize: 16, lineHeight: 1.15 } }, `${b.leftName} vs. ${b.rightName}`),
                      e('small', { style: { opacity: 0.78, fontSize: 11.5 } }, `${winnerText} · ${STAGE_LABEL[b.stage] || b.stage} · ${MODE_LABEL[b.mode] || b.mode}`)
                    )
                  ),
                  e('div', { className: 'gl-hall-headline' }, b.headline),
                  b.panelDataUrl && e('img', {
                    src: b.panelDataUrl,
                    className: 'gl-hall-thumb is-expandable',
                    alt: `${b.leftName} vs ${b.rightName} battle panel`,
                    onClick: () => {
                      setLightboxUrl(b.panelDataUrl);
                      setLightboxCaption(`${b.leftName} vs ${b.rightName} · ${b.headline}`);
                    }
                  }),
                  isExpanded && e('div', { className: 'gl-hall-details' },
                    e('p', { style: { margin: '6px 0' } }, b.summary),
                    Array.isArray(b.playByPlay) && b.playByPlay.length > 0 && e('ol', { className: 'opx-gemini-beat-list' },
                      b.playByPlay.map((beat, i) => e('li', { key: i, className: 'opx-gemini-beat-item' },
                        e('span', { className: 'opx-beat-num', 'aria-hidden': true }, String(i + 1).padStart(2, '0')),
                        e('span', null, beat)
                      ))
                    )
                  ),
                  e('div', { className: 'gl-hall-foot' },
                    e('button', {
                      type: 'button',
                      className: 'gl-hall-action',
                      onClick: () => setExpandedBattleId(isExpanded ? null : b.id)
                    }, isExpanded ? 'Hide Replay' : 'Read Clash'),
                    onSelectMatchup && e('button', {
                      type: 'button',
                      className: 'gl-hall-action',
                      onClick: () => onSelectMatchup(b.leftId, b.rightId)
                    }, 'Rematch'),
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
            )
      ),

      lightboxUrl && e('div', {
        className: 'gl-lightbox',
        role: 'dialog',
        'aria-modal': 'true',
        'aria-label': 'Fullscreen Battle Panel',
        onClick: ev => { if (ev.target === ev.currentTarget) setLightboxUrl(null); },
        onKeyDown: ev => { if (ev.key === 'Escape') setLightboxUrl(null); }
      },
        e('img', { src: lightboxUrl, alt: lightboxCaption }),
        e('div', { className: 'gl-lightbox-bar' },
          e('span', null, lightboxCaption),
          e('a', { href: lightboxUrl, download: `one-piece-battle-${left}-vs-${right}.png`, style: { color: '#f3d68e' } }, 'Download PNG'),
          e('button', { type: 'button', className: 'gl-cmd-close', onClick: () => setLightboxUrl(null) }, 'Close (ESC)')
        )
      )
    );
  }

  global.GeminiBattle = Object.freeze({ Panel: GeminiBattlePanel, STAGES, MODES });
})(typeof window !== 'undefined' ? window : globalThis);
