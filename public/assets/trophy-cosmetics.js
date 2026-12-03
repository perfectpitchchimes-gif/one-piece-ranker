/* Captain's Locker — Unlockable One Piece Cursors & Interactive Canvas Mouse Trails.
   Purely decorative, persisted in localStorage, respects prefers-reduced-motion. */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'op-ranker-cosmetics-v1';
  const STYLE_ID = 'gl-cosmetic-cursor-style';

  function svgCursor(svg, hotX = 4, hotY = 4) {
    return `url("data:image/svg+xml,${encodeURIComponent(svg.trim())}") ${hotX} ${hotY}, auto`;
  }

  const CURSORS = [
    {
      id: 'default',
      name: 'Standard Pointer',
      reqTrophies: 0,
      desc: 'Classic system pointer.',
      preview: '↖',
      css: ''
    },
    {
      id: 'straw-hat',
      name: 'Straw Hat Crest',
      reqTrophies: 1,
      desc: 'Luffy’s iconic straw hat pointer. Unlocked with your very first trophy!',
      preview: '👒',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><ellipse cx="16" cy="21" rx="13" ry="4.2" fill="#f3c63f" stroke="#1b120a" stroke-width="2"/><path d="M7.5 19.5Q8 8 16 8Q24 8 24.5 19.5Z" fill="#f6cf4e" stroke="#1b120a" stroke-width="2"/><path d="M8 16.5Q16 19 24 16.5L24.4 19.8Q16 22 7.6 19.8Z" fill="#c92920" stroke="#1b120a" stroke-width="1.3"/></svg>`, 6, 10)
    },
    {
      id: 'katana',
      name: 'Wado Ichimonji Blade',
      reqTrophies: 3,
      desc: 'Zoro’s master-grade white-hilted katana.',
      preview: '⚔',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 3 L12 8 L25 21 L21 25 L8 12 Z" fill="#eef6fb" stroke="#15212b" stroke-width="1.8"/><path d="M5 5 L22 22" stroke="#9ec5dc" stroke-width="1.2"/><rect x="19" y="18" width="6" height="3" rx="1" transform="rotate(45 22 19.5)" fill="#d4a017" stroke="#1b120a" stroke-width="1.3"/><path d="M23 23 L29 29" stroke="#f7f4ec" stroke-width="4" stroke-linecap="round"/><path d="M23 23 L29 29" stroke="#1b120a" stroke-width="1.2" stroke-dasharray="2 2"/></svg>`, 3, 3)
    },
    {
      id: 'log-pose',
      name: 'Grand Line Log Pose',
      reqTrophies: 8,
      desc: 'Brass magnetic needle pointing toward Laugh Tale.',
      preview: '🧭',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#133447" stroke="#e2b44f" stroke-width="2.6"/><circle cx="16" cy="16" r="8.5" fill="#d9f4fb" stroke="#6f4e16" stroke-width="1.2"/><polygon points="16,4 19,16 16,14 13,16" fill="#c92920" stroke="#1b120a" stroke-width="1"/><polygon points="16,28 19,16 16,18 13,16" fill="#f7eed8" stroke="#1b120a" stroke-width="1"/><circle cx="16" cy="16" r="2" fill="#d4a017"/></svg>`, 16, 4)
    },
    {
      id: 'nika-swirl',
      name: 'Gear 5 Nika Spiral',
      reqTrophies: 15,
      desc: 'Radiant Sun God devil-fruit swirl.',
      preview: '☀',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="#fffdf6" stroke="#d4a017" stroke-width="2.4"/><path d="M16 7a9 9 0 1 1-7.5 13.8a6.5 6.5 0 1 1 9.8-8.2a3.8 3.8 0 1 1-3.4 4.8" fill="none" stroke="#b92128" stroke-width="2.2" stroke-linecap="round"/><circle cx="16" cy="16" r="2.2" fill="#d4a017"/></svg>`, 16, 16)
    },
    {
      id: 'pirate-king',
      name: 'Pirate King Crown',
      reqTrophies: 25,
      allowSPlusUnlock: true,
      desc: 'Solid gold sovereign crown. Unlock at 25 trophies — or by crowning an S+ #1 Favorite!',
      preview: '👑',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M4 23 L6 9 L12 15 L16 6 L20 15 L26 9 L28 23 Z" fill="#f6c744" stroke="#3b2304" stroke-width="2" stroke-linejoin="round"/><rect x="5" y="23" width="22" height="4" rx="1.5" fill="#d49617" stroke="#3b2304" stroke-width="1.6"/><circle cx="16" cy="18" r="2.2" fill="#c92920"/></svg>`, 16, 6)
    }
  ];

  const TRAILS = [
    {
      id: 'none',
      name: 'No Trail',
      reqTrophies: 0,
      desc: 'Clean, distraction-free navigation.',
      preview: '—',
      swatch: 'linear-gradient(135deg, #d7ceb8, #bcae92)'
    },
    {
      id: 'sea-spray',
      name: 'Grand Line Sea Spray',
      reqTrophies: 2,
      desc: 'Shimmering turquoise sea foam & golden compass glints.',
      preview: '🌊',
      swatch: 'linear-gradient(135deg, #43c6db, #e9faff)'
    },
    {
      id: 'sakura',
      name: 'Drum Island Sakura',
      reqTrophies: 5,
      desc: 'Drifting Hiriluk pink cherry blossom petals.',
      preview: '🌸',
      swatch: 'linear-gradient(135deg, #ff9ebb, #ffd6e6)'
    },
    {
      id: 'mera-mera',
      name: 'Mera Mera Flames',
      reqTrophies: 10,
      desc: 'Rising fiery embers of Ace & Sabo.',
      preview: '🔥',
      swatch: 'linear-gradient(135deg, #ff511a, #ffd24d)'
    },
    {
      id: 'ope-ope',
      name: 'Ope Ope ROOM Sparks',
      reqTrophies: 18,
      desc: 'Electric cyan spatial rings & surgical arcs.',
      preview: '⚡',
      swatch: 'linear-gradient(135deg, #1ad1ff, #7df9ff)'
    },
    {
      id: 'haki',
      name: 'Conqueror’s Haki',
      reqTrophies: 30,
      desc: 'Crackling black-and-crimson Haoshoku lightning bolts.',
      preview: '🌩',
      swatch: 'linear-gradient(135deg, #1b0a0c, #d91c26)'
    },
    {
      id: 'nika-clouds',
      name: 'Gear 5 Sun God Clouds',
      reqTrophies: 45,
      desc: 'Buoyant white Nika steam puffs & golden stardust.',
      preview: '☁',
      swatch: 'linear-gradient(135deg, #ffffff, #f5cf63)'
    }
  ];

  function loadPrefs() {
    try {
      const parsed = JSON.parse(global.localStorage?.getItem(STORAGE_KEY) || '{}');
      return {
        cursor: typeof parsed.cursor === 'string' ? parsed.cursor : 'default',
        trail: typeof parsed.trail === 'string' ? parsed.trail : 'none'
      };
    } catch {
      return { cursor: 'default', trail: 'none' };
    }
  }

  function savePrefs(prefs) {
    try { global.localStorage?.setItem(STORAGE_KEY, JSON.stringify(prefs)); } catch {}
  }

  function isItemUnlocked(item, trophyCount, hasSPlus) {
    if (item.reqTrophies <= 0) return true;
    if (item.allowSPlusUnlock && hasSPlus) return true;
    return trophyCount >= item.reqTrophies;
  }

  let currentPrefs = loadPrefs();
  let activeTrailId = currentPrefs.trail;
  let canvas = null;
  let ctx = null;
  let particles = [];
  let rafId = null;
  let lastSpawn = 0;

  function applyCursorCss(cursorId) {
    if (typeof global.document === 'undefined') return;
    const item = CURSORS.find(c => c.id === cursorId) || CURSORS[0];
    let el = global.document.getElementById(STYLE_ID);
    if (!item.css) {
      el?.remove();
      return;
    }
    if (!el) {
      el = global.document.createElement('style');
      el.id = STYLE_ID;
      global.document.head.appendChild(el);
    }
    el.textContent = `html, body, body * { cursor: ${item.css} !important; } input[type="text"], input[type="search"], textarea { cursor: text !important; }`;
  }

  function ensureCanvas() {
    if (canvas || typeof global.document === 'undefined') return;
    canvas = global.document.createElement('canvas');
    canvas.id = 'gl-cosmetic-trail-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9990;';
    const resize = () => {
      const dpr = Math.min(2, global.devicePixelRatio || 1);
      canvas.width = Math.floor(global.innerWidth * dpr);
      canvas.height = Math.floor(global.innerHeight * dpr);
      ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    global.document.body.appendChild(canvas);
    resize();
    global.addEventListener('resize', resize);
  }

  function spawnParticles(x, y, trailId) {
    const now = performance.now();
    if (now - lastSpawn < 22) return;
    lastSpawn = now;
    const count = trailId === 'haki' ? 2 : trailId === 'nika-clouds' ? 2 : 3;
    for (let i = 0; i < count; i++) {
      if (particles.length > 90) particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const speed = 0.4 + Math.random() * 1.4;
      const base = {
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1,
        decay: 0.025 + Math.random() * 0.02,
        size: 3 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.14,
        kind: trailId
      };
      if (trailId === 'mera-mera') {
        base.vy = -(1.1 + Math.random() * 1.8);
        base.vx = (Math.random() - 0.5) * 1.1;
        base.size = 4 + Math.random() * 5;
      } else if (trailId === 'sakura') {
        base.vy = 0.5 + Math.random() * 1.1;
        base.vx = (Math.random() - 0.5) * 1.5;
        base.decay = 0.016 + Math.random() * 0.012;
        base.size = 5 + Math.random() * 4;
      } else if (trailId === 'nika-clouds') {
        base.vy = -(0.4 + Math.random() * 0.8);
        base.size = 6 + Math.random() * 6;
        base.decay = 0.02 + Math.random() * 0.015;
      } else if (trailId === 'haki') {
        base.size = 9 + Math.random() * 10;
        base.decay = 0.06 + Math.random() * 0.04;
      }
      particles.push(base);
    }
    if (!rafId) rafId = global.requestAnimationFrame(tickTrail);
  }

  function tickTrail() {
    rafId = null;
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);

      if (p.kind === 'sea-spray') {
        ctx.fillStyle = p.life > 0.5 ? '#7ce8f5' : '#fff7dc';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'sakura') {
        ctx.fillStyle = p.life > 0.4 ? '#ff9ebb' : '#ffdbe8';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'mera-mera') {
        ctx.fillStyle = p.life > 0.65 ? '#fff08a' : p.life > 0.35 ? '#ff8b1f' : '#cc2214';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + p.life * 0.7), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ope-ope') {
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1.8 - p.life), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'haki') {
        ctx.strokeStyle = '#140507';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.lineTo(-p.size * 0.25, -p.size * 0.45);
        ctx.lineTo(p.size * 0.25, p.size * 0.45);
        ctx.lineTo(p.size, 0);
        ctx.stroke();
        ctx.strokeStyle = '#e52431';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      } else if (p.kind === 'nika-clouds') {
        ctx.fillStyle = p.life > 0.35 ? '#fffef8' : '#f7d560';
        ctx.beginPath();
        ctx.arc(-p.size * 0.35, 0, p.size * 0.55, 0, Math.PI * 2);
        ctx.arc(p.size * 0.35, 0, p.size * 0.5, 0, Math.PI * 2);
        ctx.arc(0, -p.size * 0.25, p.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (particles.length > 0) {
      rafId = global.requestAnimationFrame(tickTrail);
    }
  }

  let pointerBound = false;
  function bindTrailListener() {
    if (pointerBound || typeof global.addEventListener !== 'function') return;
    pointerBound = true;
    global.addEventListener('pointermove', ev => {
      if (!activeTrailId || activeTrailId === 'none') return;
      if (global.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      ensureCanvas();
      spawnParticles(ev.clientX, ev.clientY, activeTrailId);
    }, { passive: true });
  }

  function applyPreferences(prefs, trophyCount, hasSPlus) {
    const cur = CURSORS.find(c => c.id === prefs.cursor);
    const tr = TRAILS.find(t => t.id === prefs.trail);
    const validCursor = cur && isItemUnlocked(cur, trophyCount, hasSPlus) ? cur.id : 'default';
    const validTrail = tr && isItemUnlocked(tr, trophyCount, hasSPlus) ? tr.id : 'none';
    currentPrefs = { cursor: validCursor, trail: validTrail };
    activeTrailId = validTrail;
    applyCursorCss(validCursor);
    if (validTrail !== 'none') bindTrailListener();
    return currentPrefs;
  }

  function LockerPanel({ trophyCount = 0, hasSPlus = false }) {
    const React = global.React;
    const e = React.createElement;
    const { useState, useEffect } = React;
    const [prefs, setPrefs] = useState(() => loadPrefs());

    useEffect(() => {
      const applied = applyPreferences(prefs, trophyCount, hasSPlus);
      if (applied.cursor !== prefs.cursor || applied.trail !== prefs.trail) {
        setPrefs(applied);
      }
    }, [trophyCount, hasSPlus]);

    const equipCursor = id => {
      const next = { ...prefs, cursor: id };
      setPrefs(next);
      savePrefs(next);
      applyPreferences(next, trophyCount, hasSPlus);
      global.GrandLineUI?.audio?.playStamp?.('S');
    };

    const equipTrail = id => {
      const next = { ...prefs, trail: id };
      setPrefs(next);
      savePrefs(next);
      applyPreferences(next, trophyCount, hasSPlus);
      global.GrandLineUI?.audio?.playDenDenMushi?.();
    };

    const unlockedCursors = CURSORS.filter(c => isItemUnlocked(c, trophyCount, hasSPlus)).length;
    const unlockedTrails = TRAILS.filter(t => isItemUnlocked(t, trophyCount, hasSPlus)).length;

    return e('section', { className: 'gl-locker', 'aria-labelledby': 'gl-locker-title' },
      e('header', { className: 'gl-locker-head' },
        e('div', null,
          e('div', { className: 'opx-folio-kicker' }, 'TROPHY REWARDS · UNLOCKABLE FLAIR'),
          e('h3', { id: 'gl-locker-title' }, 'Captain’s Locker — Cursors & Mouse Trails')
        ),
        e('span', { className: 'gl-locker-count' }, `${unlockedCursors}/${CURSORS.length} Cursors · ${unlockedTrails}/${TRAILS.length} Trails`)
      ),
      e('p', { className: 'gl-locker-sub' }, 'Discover trophies as you rank characters to unlock custom Grand Line cursors and animated pointer trails. Saved in this browser.'),
      e('div', { className: 'gl-locker-group' },
        e('h4', null, 'Custom Cursors'),
        e('div', { className: 'gl-locker-grid' },
          CURSORS.map(item => {
            const unlocked = isItemUnlocked(item, trophyCount, hasSPlus);
            const active = prefs.cursor === item.id;
            return e('button', {
              key: item.id,
              type: 'button',
              className: 'gl-cosmetic-card' + (active ? ' is-equipped' : '') + (unlocked ? '' : ' is-locked'),
              disabled: !unlocked,
              'aria-pressed': active,
              onClick: () => unlocked && equipCursor(item.id)
            },
              e('span', { className: 'gl-cosmetic-icon', 'aria-hidden': true }, unlocked ? item.preview : '🔒'),
              e('span', { className: 'gl-cosmetic-copy' },
                e('strong', null, item.name),
                e('small', null, unlocked ? (active ? 'Equipped ✓' : item.desc) : `Unlock at ${item.reqTrophies} trophies (${trophyCount}/${item.reqTrophies})${item.allowSPlusUnlock ? ' or crown S+' : ''}`)
              )
            );
          })
        )
      ),
      e('div', { className: 'gl-locker-group' },
        e('h4', null, 'Pointer Trails'),
        e('div', { className: 'gl-locker-grid' },
          TRAILS.map(item => {
            const unlocked = isItemUnlocked(item, trophyCount, hasSPlus);
            const active = prefs.trail === item.id;
            return e('button', {
              key: item.id,
              type: 'button',
              className: 'gl-cosmetic-card' + (active ? ' is-equipped' : '') + (unlocked ? '' : ' is-locked'),
              disabled: !unlocked,
              'aria-pressed': active,
              onClick: () => unlocked && equipTrail(item.id)
            },
              e('span', { className: 'gl-cosmetic-icon', style: unlocked ? { background: item.swatch } : undefined, 'aria-hidden': true }, unlocked ? item.preview : '🔒'),
              e('span', { className: 'gl-cosmetic-copy' },
                e('strong', null, item.name),
                e('small', null, unlocked ? (active ? 'Active Trail ✓' : item.desc) : `Unlock at ${item.reqTrophies} trophies (${trophyCount}/${item.reqTrophies})`)
              )
            );
          })
        )
      )
    );
  }

  global.TrophyCosmetics = Object.freeze({
    CURSORS,
    TRAILS,
    isItemUnlocked,
    applyPreferences,
    loadPrefs,
    LockerPanel
  });
})(typeof window !== 'undefined' ? window : globalThis);
