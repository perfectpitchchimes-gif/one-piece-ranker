/* Grand Line Background Music Player ("We Are!" Brass Arrangement)
   - Additive localStorage key ('op-grand-line-bgm-v1'), never mutates op-tier-v5
   - Smooth fade-in / fade-out, seamless loop, MediaSession support, zero autoplay errors
   - Separate from Sound Effects (journal-sound) so users can control SFX and BGM independently
*/
(function (global) {
  'use strict';

  const STORAGE_KEY = 'op-grand-line-bgm-v1';
  const TRACK_SRC = 'assets/audio/grand-line-bgm.mp3';
  const TRACK_TITLE = 'We Are! · Grand Line Brass';
  const DEFAULT_VOL = 0.35;

  function loadPrefs() {
    try {
      const raw = global.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return { enabled: false, volume: DEFAULT_VOL };
      const parsed = JSON.parse(raw);
      const vol = Number(parsed?.volume);
      return {
        enabled: Boolean(parsed?.enabled),
        volume: Number.isFinite(vol) ? Math.min(1, Math.max(0, vol)) : DEFAULT_VOL,
      };
    } catch {
      return { enabled: false, volume: DEFAULT_VOL };
    }
  }

  function savePrefs(p) {
    try {
      global.localStorage?.setItem(STORAGE_KEY, JSON.stringify({
        enabled: Boolean(p.enabled),
        volume: Math.round(Math.min(1, Math.max(0, Number(p.volume) || 0)) * 100) / 100,
      }));
    } catch {}
  }

  let audioEl = null;
  let fadeRaf = 0;
  let resumeArmed = false;
  const listeners = new Set();

  const initial = loadPrefs();
  const state = {
    enabled: initial.enabled,
    playing: false,
    waitingGesture: false,
    volume: initial.volume,
    ready: false,
  };

  function emit() {
    const snap = getState();
    for (const fn of listeners) {
      try { fn(snap); } catch {}
    }
  }

  function getState() {
    return {
      enabled: state.enabled,
      playing: state.playing,
      waitingGesture: state.waitingGesture,
      volume: state.volume,
      ready: state.ready,
      src: TRACK_SRC,
      title: TRACK_TITLE,
    };
  }

  function cancelFade() {
    if (fadeRaf && typeof global.cancelAnimationFrame === 'function') {
      global.cancelAnimationFrame(fadeRaf);
    }
    fadeRaf = 0;
  }

  function fadeVolume(target, ms, onDone) {
    cancelFade();
    if (!audioEl || typeof global.requestAnimationFrame !== 'function' || ms <= 0) {
      if (audioEl) audioEl.volume = Math.min(1, Math.max(0, target));
      if (onDone) onDone();
      return;
    }
    const startVol = audioEl.volume;
    const diff = target - startVol;
    const t0 = performance.now();
    const tick = now => {
      const p = Math.min(1, (now - t0) / ms);
      const eased = 1 - Math.pow(1 - p, 2);
      if (audioEl) audioEl.volume = Math.min(1, Math.max(0, startVol + diff * eased));
      if (p < 1) {
        fadeRaf = global.requestAnimationFrame(tick);
      } else {
        fadeRaf = 0;
        if (onDone) onDone();
      }
    };
    fadeRaf = global.requestAnimationFrame(tick);
  }

  function ensureAudio() {
    if (audioEl || typeof global.Audio !== 'function') return audioEl;
    const el = new global.Audio(TRACK_SRC);
    el.loop = true;
    el.preload = 'none';
    el.volume = 0;
    el.addEventListener('canplay', () => { state.ready = true; emit(); });
    el.addEventListener('play', () => {
      state.playing = true;
      state.waitingGesture = false;
      emit();
    });
    el.addEventListener('pause', () => {
      state.playing = false;
      emit();
    });
    el.addEventListener('error', () => {
      state.playing = false;
      state.waitingGesture = false;
      emit();
    });
    audioEl = el;
    setupMediaSession();
    return audioEl;
  }

  function setupMediaSession() {
    try {
      const ms = global.navigator?.mediaSession;
      if (!ms) return;
      if (typeof global.MediaMetadata === 'function') {
        ms.metadata = new global.MediaMetadata({
          title: TRACK_TITLE,
          artist: 'One Piece Ranker',
          album: 'Grand Line Logbook',
          artwork: [{ src: 'assets/brand/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
        });
      }
      ms.setActionHandler('play', () => setEnabled(true));
      ms.setActionHandler('pause', () => setEnabled(false));
    } catch {}
  }

  function armGestureResume() {
    if (resumeArmed || typeof global.addEventListener !== 'function') return;
    resumeArmed = true;
    const onGesture = () => {
      resumeArmed = false;
      global.removeEventListener('pointerdown', onGesture, true);
      global.removeEventListener('keydown', onGesture, true);
      if (state.enabled && !state.playing) {
        startPlayback();
      }
    };
    global.addEventListener('pointerdown', onGesture, true);
    global.addEventListener('keydown', onGesture, true);
  }

  function startPlayback() {
    const el = ensureAudio();
    if (!el) return Promise.resolve(false);
    cancelFade();
    el.volume = 0;
    let p;
    try {
      p = el.play();
    } catch {
      state.waitingGesture = true;
      armGestureResume();
      emit();
      return Promise.resolve(false);
    }
    if (p && typeof p.then === 'function') {
      return p.then(() => {
        state.playing = true;
        state.waitingGesture = false;
        fadeVolume(state.volume, 380);
        emit();
        return true;
      }).catch(() => {
        state.playing = false;
        state.waitingGesture = true;
        armGestureResume();
        emit();
        return false;
      });
    }
    state.playing = true;
    state.waitingGesture = false;
    fadeVolume(state.volume, 380);
    emit();
    return Promise.resolve(true);
  }

  function stopPlayback() {
    state.waitingGesture = false;
    if (!audioEl) {
      state.playing = false;
      emit();
      return;
    }
    fadeVolume(0, 220, () => {
      if (audioEl && !state.enabled) {
        try { audioEl.pause(); } catch {}
      }
    });
    state.playing = false;
    emit();
  }

  function setEnabled(next) {
    const want = Boolean(next);
    state.enabled = want;
    savePrefs(state);
    if (want) {
      startPlayback();
    } else {
      stopPlayback();
    }
    emit();
  }

  function toggle() {
    if (state.enabled && state.waitingGesture && !state.playing) {
      startPlayback();
      return;
    }
    setEnabled(!state.enabled);
  }

  function setVolume(v) {
    const clamped = Math.min(1, Math.max(0, Number(v)));
    if (!Number.isFinite(clamped)) return;
    state.volume = clamped;
    savePrefs(state);
    if (audioEl && state.playing) {
      cancelFade();
      audioEl.volume = clamped;
    }
    emit();
  }

  function restart() {
    const el = ensureAudio();
    if (!el) return;
    try { el.currentTime = 0; } catch {}
    if (!state.enabled) {
      setEnabled(true);
    } else if (!state.playing) {
      startPlayback();
    }
  }

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  // If user previously enabled BGM, politely arm first-gesture resume on page load (never forces loud autoplay)
  if (state.enabled && typeof global.document !== 'undefined') {
    state.waitingGesture = true;
    armGestureResume();
  }

  /* ── React Header Control ──────────────────────────────────────────── */
  function HeaderControl() {
    const React = global.React;
    const e = React.createElement;
    const [snap, setSnap] = React.useState(getState);
    const [open, setOpen] = React.useState(false);
    const wrapRef = React.useRef(null);

    React.useEffect(() => subscribe(setSnap), []);

    React.useEffect(() => {
      if (!open) return;
      const onDown = ev => {
        if (wrapRef.current && !wrapRef.current.contains(ev.target)) setOpen(false);
      };
      const onKey = ev => { if (ev.key === 'Escape') setOpen(false); };
      document.addEventListener('pointerdown', onDown);
      document.addEventListener('keydown', onKey);
      return () => {
        document.removeEventListener('pointerdown', onDown);
        document.removeEventListener('keydown', onKey);
      };
    }, [open]);

    const pct = Math.round(snap.volume * 100);
    const label = snap.playing
      ? 'Music on'
      : snap.enabled && snap.waitingGesture
        ? 'Music · Click to resume'
        : 'Music';

    return e('div', { className: 'gl-bgm-wrap', ref: wrapRef },
      e('button', {
        type: 'button',
        className: 'gl-bgm-btn' + (snap.playing ? ' is-playing' : snap.enabled ? ' is-armed' : ''),
        'aria-pressed': snap.enabled,
        'aria-label': snap.playing ? 'Background music playing. Click to pause' : 'Play background music',
        title: snap.playing ? `${TRACK_TITLE} · Click to pause` : `Play ${TRACK_TITLE}`,
        onClick: toggle
      },
        e('span', { className: 'gl-bgm-eq' + (snap.playing ? ' is-live' : ''), 'aria-hidden': true },
          e('i', null), e('i', null), e('i', null)
        ),
        e('span', null, label)
      ),
      e('button', {
        type: 'button',
        className: 'gl-bgm-caret' + (open ? ' is-open' : ''),
        'aria-expanded': open,
        'aria-label': 'Background music volume and controls',
        title: 'Music volume',
        onClick: () => setOpen(v => !v)
      }, '▾'),
      open && e('div', { className: 'gl-bgm-popover', role: 'dialog', 'aria-label': 'Background music settings' },
        e('div', { className: 'gl-bgm-pop-head' },
          e('span', { className: 'gl-bgm-kicker' }, 'Grand Line Radio'),
          e('strong', { className: 'gl-bgm-track' }, TRACK_TITLE)
        ),
        e('label', { className: 'gl-bgm-slider-row' },
          e('span', null, `Volume · ${pct}%`),
          e('input', {
            type: 'range',
            min: 0,
            max: 100,
            step: 1,
            value: pct,
            'aria-label': 'Music volume',
            onChange: ev => setVolume(Number(ev.target.value) / 100)
          })
        ),
        e('div', { className: 'gl-bgm-pop-actions' },
          e('button', { type: 'button', className: 'gl-bgm-pop-btn is-primary', onClick: toggle },
            snap.playing ? 'Pause' : 'Play'
          ),
          e('button', { type: 'button', className: 'gl-bgm-pop-btn', onClick: restart }, 'Restart')
        )
      )
    );
  }

  global.GrandLineBGM = Object.freeze({
    TRACK_SRC,
    TRACK_TITLE,
    getState,
    setEnabled,
    toggle,
    setVolume,
    restart,
    subscribe,
    HeaderControl,
  });
})(typeof window !== 'undefined' ? window : globalThis);
