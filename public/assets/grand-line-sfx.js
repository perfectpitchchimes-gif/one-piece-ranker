/* Grand Line Studio SFX Engine — Real pre-rendered acoustic One Piece audio buffers.
   Zero generic oscillator beeps; strictly opt-in via JournalAppearance.read().sound. */
(function (global) {
  'use strict';

  const SOUND_FILES = Object.freeze({
    'stamp-tier': 'assets/sfx/stamp-tier.wav',
    'crown-splus': 'assets/sfx/crown-splus.wav',
    'trophy-unlock': 'assets/sfx/trophy-unlock.wav',
    'saga-fanfare': 'assets/sfx/saga-fanfare.wav',
    'page-flip': 'assets/sfx/page-flip.wav',
    'den-den-mushi': 'assets/sfx/den-den-mushi.wav',
    'clash-impact': 'assets/sfx/clash-impact.wav',
    'equip-cosmetic': 'assets/sfx/equip-cosmetic.wav'
  });

  const DEFAULT_VOLUMES = Object.freeze({
    'stamp-tier': 0.72,
    'crown-splus': 0.78,
    'trophy-unlock': 0.70,
    'saga-fanfare': 0.68,
    'page-flip': 0.56,
    'den-den-mushi': 0.64,
    'clash-impact': 0.74,
    'equip-cosmetic': 0.68
  });

  let audioCtx = null;
  let masterGain = null;
  const decodedCache = new Map();
  const inflightFetches = new Map();

  function isEnabled() {
    try {
      return Boolean(global.JournalAppearance && global.JournalAppearance.read().sound);
    } catch {
      return false;
    }
  }

  function ensureContext() {
    if (!isEnabled()) return null;
    const Ctor = global.AudioContext || global.webkitAudioContext;
    if (!Ctor) return null;
    try {
      if (!audioCtx || audioCtx.state === 'closed') {
        audioCtx = new Ctor();
        masterGain = audioCtx.createGain();
        masterGain.gain.value = 0.88;
        masterGain.connect(audioCtx.destination);
      }
      if (audioCtx.state === 'suspended') {
        audioCtx.resume().catch(() => {});
      }
      return audioCtx;
    } catch {
      return null;
    }
  }

  async function loadBuffer(key) {
    if (decodedCache.has(key)) return decodedCache.get(key);
    const url = SOUND_FILES[key];
    if (!url || typeof global.fetch !== 'function') return null;
    if (inflightFetches.has(key)) return inflightFetches.get(key);
    const p = (async () => {
      try {
        const ctx = ensureContext();
        if (!ctx) return null;
        const res = await global.fetch(url, { credentials: 'same-origin' });
        if (!res.ok) return null;
        const arrBuf = await res.arrayBuffer();
        const decoded = await ctx.decodeAudioData(arrBuf);
        decodedCache.set(key, decoded);
        return decoded;
      } catch {
        return null;
      } finally {
        inflightFetches.delete(key);
      }
    })();
    inflightFetches.set(key, p);
    return p;
  }

  function preloadAll() {
    if (!isEnabled()) return;
    if (!ensureContext()) return;
    for (const key of Object.keys(SOUND_FILES)) {
      loadBuffer(key);
    }
  }

  function play(key, opts = {}) {
    if (!isEnabled()) return false;
    if (!SOUND_FILES[key]) return false;
    const ctx = ensureContext();
    if (!ctx || !masterGain) return false;

    const trigger = buffer => {
      if (!buffer || !isEnabled() || !audioCtx || audioCtx.state === 'closed') return;
      try {
        const src = audioCtx.createBufferSource();
        const gain = audioCtx.createGain();
        src.buffer = buffer;

        // Organic micro pitch variation so repeated clicks/stamps feel alive and tactile
        let rate = Number(opts.rate) || 1.0;
        if (opts.jitter) {
          rate *= 1 + (Math.random() - 0.5) * opts.jitter;
        } else if (key === 'stamp-tier') {
          const tierRates = { 'S+': 1.06, S: 1.04, A: 1.02, B: 1.0, C: 0.98, D: 0.95, F: 0.92, '?': 1.01, skip: 1.08 };
          rate = (tierRates[opts.tier] || 1.0) * (1 + (Math.random() - 0.5) * 0.04);
        } else if (key === 'page-flip') {
          rate = 1 + (Math.random() - 0.5) * 0.08;
        }
        src.playbackRate.value = Math.max(0.7, Math.min(1.4, rate));

        const vol = typeof opts.volume === 'number' ? opts.volume : (DEFAULT_VOLUMES[key] || 0.7);
        gain.gain.value = vol;
        src.connect(gain);
        gain.connect(masterGain);
        src.start(0);
      } catch {}
    };

    const cached = decodedCache.get(key);
    if (cached) {
      trigger(cached);
    } else {
      loadBuffer(key).then(buf => { if (buf) trigger(buf); });
    }
    return true;
  }

  function setMuted(muted) {
    if (muted && masterGain && audioCtx && audioCtx.state !== 'closed') {
      try {
        masterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.01);
      } catch {}
    } else if (!muted) {
      const ctx = ensureContext();
      if (ctx && masterGain) {
        try {
          masterGain.gain.setTargetAtTime(0.88, ctx.currentTime, 0.015);
        } catch {}
      }
      preloadAll();
    }
  }

  global.GrandLineSFX = Object.freeze({
    SOUND_FILES,
    isEnabled,
    preloadAll,
    play,
    setMuted
  });
})(typeof window !== 'undefined' ? window : globalThis);
