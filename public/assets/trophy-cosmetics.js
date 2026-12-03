/* Captain's Locker — Studio-Grade One Piece Illustrated Cursors, Cinema Canvas Trails & Click Bursts.
   Purely decorative, persisted in localStorage, respects prefers-reduced-motion. */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'op-ranker-cosmetics-v1';
  const STYLE_ID = 'gl-cosmetic-cursor-style';

  function pngCursor(id, hotX = 6, hotY = 6) {
    return `url("assets/cursors/${id}.png") ${hotX} ${hotY}, auto`;
  }

  const CURSORS = [
    {
      id: 'default',
      name: 'Standard Pointer',
      reqTrophies: 0,
      desc: 'Classic system pointer.',
      preview: '↖',
      previewImg: '',
      css: ''
    },
    {
      id: 'straw-hat',
      name: 'Straw Hat Crest',
      reqTrophies: 1,
      desc: 'Luffy’s iconic woven straw hat pointer. Unlocked with your very first trophy!',
      preview: '👒',
      previewImg: 'assets/cursors/straw-hat-preview.png',
      css: pngCursor('straw-hat', 6, 12)
    },
    {
      id: 'den-den',
      name: 'Den Den Mushi',
      reqTrophies: 2,
      desc: 'Puru-puru-puru! Reliable Grand Line rotary transponder snail.',
      preview: '🐌',
      previewImg: 'assets/cursors/den-den-preview.png',
      css: pngCursor('den-den', 9, 9)
    },
    {
      id: 'katana',
      name: 'Wado Ichimonji',
      reqTrophies: 3,
      desc: 'Zoro’s Great Grade white-hilted katana angled straight at your target.',
      preview: '⚔',
      previewImg: 'assets/cursors/katana-preview.png',
      css: pngCursor('katana', 3, 3)
    },
    {
      id: 'beli-coin',
      name: 'Grand Line Doubloon',
      reqTrophies: 4,
      desc: 'Gleaming solid-gold pirate compass doubloon straight from Nami’s vault.',
      preview: '🪙',
      previewImg: 'assets/cursors/beli-coin-preview.png',
      css: pngCursor('beli-coin', 20, 7)
    },
    {
      id: 'merry',
      name: 'Going Merry',
      reqTrophies: 5,
      desc: 'Beloved white carved ram figurehead of the Straw Hats’ first ship.',
      preview: '🐏',
      previewImg: 'assets/cursors/merry-preview.png',
      css: pngCursor('merry', 8, 12)
    },
    {
      id: 'log-pose',
      name: 'Grand Line Log Pose',
      reqTrophies: 8,
      desc: 'Ornate antique brass wrist compass locked onto the next island.',
      preview: '🧭',
      previewImg: 'assets/cursors/log-pose-preview.png',
      css: pngCursor('log-pose', 20, 8)
    },
    {
      id: 'marine-gull',
      name: 'Marine Justice Crest',
      reqTrophies: 10,
      desc: 'Naval Headquarters gilded anchor & white seagull emblem.',
      preview: '⚓',
      previewImg: 'assets/cursors/marine-gull-preview.png',
      css: pngCursor('marine-gull', 20, 6)
    },
    {
      id: 'devil-fruit',
      name: 'Gomu Gomu Fruit',
      reqTrophies: 12,
      desc: 'Mysterious swirled purple Devil Fruit stolen by the Red-Hair Pirates.',
      preview: '🍇',
      previewImg: 'assets/cursors/devil-fruit-preview.png',
      css: pngCursor('devil-fruit', 14, 6)
    },
    {
      id: 'nika-swirl',
      name: 'Sun God Nika Crest',
      reqTrophies: 15,
      desc: 'Blazing Nika sun spiral wreathed in luminous Hagoromo steam clouds.',
      preview: '☀',
      previewImg: 'assets/cursors/nika-swirl-preview.png',
      css: pngCursor('nika-swirl', 20, 20)
    },
    {
      id: 'enma',
      name: 'Enma Demon Blade',
      reqTrophies: 18,
      desc: 'Kozuki Oden’s legendary lilac-hilted blade radiating dark violet Haki.',
      preview: '🗡',
      previewImg: 'assets/cursors/enma-preview.png',
      css: pngCursor('enma', 3, 3)
    },
    {
      id: 'vivre-card',
      name: 'Glowing Vivre Card',
      reqTrophies: 22,
      desc: 'Fluttering parchment of life with a softly burning corner ember.',
      preview: '📜',
      previewImg: 'assets/cursors/vivre-card-preview.png',
      css: pngCursor('vivre-card', 6, 10)
    },
    {
      id: 'pirate-king',
      name: 'Pirate King Crown',
      reqTrophies: 25,
      allowSPlusUnlock: true,
      desc: 'Jeweled sovereign gold crown. Unlock at 25 trophies — or by crowning an S+ #1 Favorite!',
      preview: '👑',
      previewImg: 'assets/cursors/pirate-king-preview.png',
      css: pngCursor('pirate-king', 20, 7)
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
      desc: 'Luminous ocean wake ribbon, seafoam ripples & sunlit aqua droplets.',
      preview: '🌊',
      swatch: 'linear-gradient(135deg, #0ea5c6, #8ef3ff)'
    },
    {
      id: 'beli-coins',
      name: 'Beli Coins (฿)',
      reqTrophies: 4,
      desc: '3D-tumbling gold Belly coins & gleaming treasure glints + coin shower clicks.',
      preview: '฿',
      swatch: 'linear-gradient(135deg, #c7830b, #ffe77a)'
    },
    {
      id: 'sakura',
      name: 'Drum Island Sakura',
      reqTrophies: 5,
      desc: 'Sculpted Hiriluk cherry petals tumbling gently on a winter breeze.',
      preview: '🌸',
      swatch: 'linear-gradient(135deg, #ff7aa8, #ffe0ec)'
    },
    {
      id: 'sabaody-bubbles',
      name: 'Sabaody Yarukiman Bubbles',
      reqTrophies: 7,
      desc: 'Iridescent rainbow Fresnel resin bubbles that pop into mist on click.',
      preview: '🫧',
      swatch: 'linear-gradient(135deg, #6be7ff, #f3a6ff)'
    },
    {
      id: 'brook-notes',
      name: 'Soul King Musical Notes',
      reqTrophies: 9,
      desc: 'Flowing Binks’ Sake melody ribbon with glowing golden-violet notes.',
      preview: '♫',
      swatch: 'linear-gradient(135deg, #4b2394, #f7c948)'
    },
    {
      id: 'mera-mera',
      name: 'Mera Mera Flames',
      reqTrophies: 10,
      desc: 'Additive plasma flame tongues, rising embers & fiery flare clicks.',
      preview: '🔥',
      swatch: 'linear-gradient(135deg, #e63900, #ffda57)'
    },
    {
      id: 'aokiji-frost',
      name: 'Ice Age Frost Crystals',
      reqTrophies: 14,
      desc: '6-branch dendritic snowflakes, icy diamond motes & frost bursts.',
      preview: '❄',
      swatch: 'linear-gradient(135deg, #3ea8f5, #eefaff)'
    },
    {
      id: 'ope-ope',
      name: 'Ope Ope ROOM Sparks',
      reqTrophies: 18,
      desc: 'Glowing cyan spatial ROOM domes, meridian arcs & surgical sparks.',
      preview: '⚡',
      swatch: 'linear-gradient(135deg, #0099cc, #6ef7ff)'
    },
    {
      id: 'vivre-embers',
      name: 'Vivre Card Embers',
      reqTrophies: 22,
      desc: 'Tumbling cream parchment scraps with flickering ember corners.',
      preview: '📜',
      swatch: 'linear-gradient(135deg, #f5e2b0, #ff6b14)'
    },
    {
      id: 'kizaru-light',
      name: 'Pika Pika Light Sparks',
      reqTrophies: 26,
      desc: 'Lightspeed golden laser streaks & anamorphic 8-point photon flares.',
      preview: '✦',
      swatch: 'linear-gradient(135deg, #ffbe0b, #fff9c4)'
    },
    {
      id: 'haki',
      name: 'Conqueror’s Haki',
      reqTrophies: 30,
      desc: 'Forked black-and-crimson Haoshoku lightning bolts & shockwave clicks.',
      preview: '🌩',
      swatch: 'linear-gradient(135deg, #120406, #e01b28)'
    },
    {
      id: 'nika-clouds',
      name: 'Gear 5 Sun God Clouds',
      reqTrophies: 45,
      desc: 'Cel-shaded Oda Hagoromo steam clouds & bouncy golden cartoon stars.',
      preview: '☁',
      swatch: 'linear-gradient(135deg, #fffdf6, #f5c946)'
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
  let ribbon = [];
  let rafId = null;
  let lastSpawn = 0;
  let lastX = null;
  let lastY = null;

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

  function buildBoltSegments(len, jitter) {
    const pts = [{ x: -len * 0.5, y: 0 }];
    const segs = 5;
    for (let i = 1; i < segs; i++) {
      const t = i / segs;
      pts.push({
        x: -len * 0.5 + len * t,
        y: (Math.random() - 0.5) * jitter
      });
    }
    pts.push({ x: len * 0.5, y: 0 });
    const branch = Math.random() > 0.35
      ? [pts[2], { x: pts[2].x + len * 0.22, y: pts[2].y + (Math.random() > 0.5 ? 1 : -1) * jitter * 0.85 }]
      : null;
    return { pts, branch };
  }

  function pushParticle(p) {
    if (particles.length >= 150) particles.shift();
    particles.push(p);
  }

  function spawnParticles(x, y, trailId, burst = false) {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (!burst && now - lastSpawn < 18) return;
    lastSpawn = now;

    const dx = lastX !== null ? x - lastX : 0;
    const dy = lastY !== null ? y - lastY : 0;
    const speedMag = Math.min(28, Math.hypot(dx, dy));
    const moveAngle = speedMag > 0.8 ? Math.atan2(dy, dx) : Math.random() * Math.PI * 2;
    lastX = x;
    lastY = y;

    // Velocity-reactive ribbon points for ribbon-capable trails
    if (!burst && (trailId === 'sea-spray' || trailId === 'brook-notes' || trailId === 'kizaru-light' || trailId === 'haki' || trailId === 'ope-ope')) {
      ribbon.push({ x, y, life: 1, kind: trailId, width: Math.min(7, 2.2 + speedMag * 0.16) });
      if (ribbon.length > 18) ribbon.shift();
    }

    const baseCount = burst
      ? (trailId === 'haki' ? 10 : trailId === 'ope-ope' ? 6 : 14)
      : (speedMag > 10 ? 3 : 2);

    for (let i = 0; i < baseCount; i++) {
      const angle = burst
        ? (Math.PI * 2 * i) / baseCount + (Math.random() - 0.5) * 0.35
        : Math.random() * Math.PI * 2;
      const spd = burst ? (1.8 + Math.random() * 3.4) : (0.35 + Math.random() * 1.25);

      const p = {
        x: x + (Math.random() - 0.5) * (burst ? 8 : 12),
        y: y + (Math.random() - 0.5) * (burst ? 8 : 12),
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        ax: 0,
        ay: 0,
        life: 1,
        decay: 0.022 + Math.random() * 0.018,
        size: 5 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.14,
        spin: Math.random() * Math.PI * 2,
        vspin: 0.16 + Math.random() * 0.14,
        wobble: Math.random() * Math.PI * 2,
        glyph: ['♪', '♫', '♬'][Math.floor(Math.random() * 3)],
        hue: Math.floor(Math.random() * 360),
        sub: 'main',
        kind: trailId
      };

      if (trailId === 'sea-spray') {
        p.sub = (burst && i === 0) || (!burst && Math.random() < 0.24) ? 'ripple' : (Math.random() < 0.25 ? 'glint' : 'drop');
        p.ay = p.sub === 'drop' ? 0.035 : 0;
        p.size = p.sub === 'ripple' ? (burst ? 16 : 9) : (3 + Math.random() * 4.5);
        p.decay = p.sub === 'ripple' ? 0.03 : 0.024 + Math.random() * 0.016;
      } else if (trailId === 'beli-coins') {
        p.sub = (!burst && Math.random() < 0.32) || (burst && i % 3 === 0) ? 'sparkle' : 'coin';
        p.vy = burst ? -(1.8 + Math.random() * 3.2) : -(0.9 + Math.random() * 1.4);
        p.vx = (Math.random() - 0.5) * (burst ? 4.4 : 1.7);
        p.ay = p.sub === 'coin' ? 0.09 : 0;
        p.size = p.sub === 'coin' ? (7 + Math.random() * 3.5) : (5 + Math.random() * 4);
        p.decay = 0.018 + Math.random() * 0.012;
      } else if (trailId === 'sakura') {
        p.vy = burst ? (Math.sin(angle) * spd) : (0.45 + Math.random() * 0.95);
        p.vx = burst ? (Math.cos(angle) * spd) : (0.35 + (Math.random() - 0.35) * 1.4);
        p.ay = 0.012;
        p.size = 6.5 + Math.random() * 5;
        p.decay = 0.013 + Math.random() * 0.01;
      } else if (trailId === 'sabaody-bubbles') {
        p.sub = burst && i < 3 ? 'pop' : 'bubble';
        p.vy = burst ? Math.sin(angle) * spd * 0.85 - 0.8 : -(0.55 + Math.random() * 1.05);
        p.vx = burst ? Math.cos(angle) * spd * 0.85 : (Math.random() - 0.5) * 0.8;
        p.size = p.sub === 'pop' ? 14 : (6.5 + Math.random() * 8);
        p.decay = p.sub === 'pop' ? 0.05 : 0.013 + Math.random() * 0.011;
      } else if (trailId === 'brook-notes') {
        p.sub = Math.random() < 0.3 ? 'dust' : 'note';
        p.vy = -(0.75 + Math.random() * 1.2);
        p.vx = (Math.random() - 0.5) * (burst ? 3.2 : 1.1);
        p.size = p.sub === 'note' ? (14 + Math.random() * 6) : (3 + Math.random() * 3);
        p.rot = (Math.random() - 0.5) * 0.32;
        p.vrot = (Math.random() - 0.5) * 0.035;
        p.decay = 0.016 + Math.random() * 0.012;
      } else if (trailId === 'mera-mera') {
        p.sub = Math.random() < 0.35 ? 'ember' : 'flame';
        p.vy = burst ? Math.sin(angle) * spd - 1.4 : -(1.3 + Math.random() * 2.2);
        p.vx = burst ? Math.cos(angle) * spd : (Math.random() - 0.5) * 1.3;
        p.ay = -0.04;
        p.size = p.sub === 'flame' ? (7 + Math.random() * 7) : (2.5 + Math.random() * 3);
        p.decay = p.sub === 'flame' ? (0.028 + Math.random() * 0.02) : (0.018 + Math.random() * 0.015);
      } else if (trailId === 'aokiji-frost') {
        p.sub = Math.random() < 0.42 ? 'mote' : 'flake';
        p.vy = burst ? Math.sin(angle) * spd * 0.85 : (0.3 + Math.random() * 0.85);
        p.vx = burst ? Math.cos(angle) * spd * 0.85 : (Math.random() - 0.5) * 0.9;
        p.size = p.sub === 'flake' ? (7 + Math.random() * 6) : (3 + Math.random() * 3.5);
        p.decay = 0.016 + Math.random() * 0.012;
      } else if (trailId === 'ope-ope') {
        p.sub = (burst && i === 0) || (!burst && i === 0 && Math.random() < 0.45) ? 'dome' : 'arc';
        p.size = p.sub === 'dome' ? (burst ? 26 : 13) : (10 + Math.random() * 10);
        p.vx *= p.sub === 'dome' ? 0.15 : 1.1;
        p.vy *= p.sub === 'dome' ? 0.15 : 1.1;
        p.decay = p.sub === 'dome' ? 0.032 : 0.055;
        if (p.sub === 'arc') p.bolt = buildBoltSegments(p.size * 2.1, p.size * 0.75);
      } else if (trailId === 'vivre-embers') {
        p.sub = Math.random() < 0.4 ? 'spark' : 'card';
        p.vy = -(0.45 + Math.random() * 0.95);
        p.vx = 0.25 + (Math.random() - 0.35) * (burst ? 3.2 : 1.2);
        p.size = p.sub === 'card' ? (8 + Math.random() * 4.5) : (2.2 + Math.random() * 2.5);
        p.decay = 0.015 + Math.random() * 0.011;
      } else if (trailId === 'kizaru-light') {
        p.sub = Math.random() < 0.45 ? 'streak' : 'flare';
        const dir = burst ? angle : moveAngle + (Math.random() - 0.5) * 0.5;
        const fast = burst ? (3.2 + Math.random() * 4.2) : (1.9 + Math.random() * 2.6);
        p.vx = Math.cos(dir) * fast;
        p.vy = Math.sin(dir) * fast;
        p.rot = dir;
        p.vrot = p.sub === 'flare' ? 0.08 : 0;
        p.size = p.sub === 'flare' ? (9 + Math.random() * 8) : (14 + Math.random() * 14);
        p.decay = 0.042 + Math.random() * 0.025;
      } else if (trailId === 'haki') {
        p.sub = burst && i === 0 ? 'shockwave' : 'bolt';
        p.size = p.sub === 'shockwave' ? 32 : (15 + Math.random() * 16);
        p.decay = p.sub === 'shockwave' ? 0.045 : (0.055 + Math.random() * 0.035);
        if (p.sub === 'bolt') {
          p.bolt = buildBoltSegments(p.size * 2.1, p.size * 0.95);
          p.rot = burst ? angle : (Math.random() * Math.PI * 2);
          p.vrot = (Math.random() - 0.5) * 0.04;
        }
      } else if (trailId === 'nika-clouds') {
        p.sub = Math.random() < 0.36 ? 'star' : 'cloud';
        p.vy = burst ? Math.sin(angle) * spd - 0.8 : -(0.45 + Math.random() * 0.95);
        p.vx = burst ? Math.cos(angle) * spd : (Math.random() - 0.5) * 1.1;
        p.size = p.sub === 'cloud' ? (9 + Math.random() * 8) : (6 + Math.random() * 5);
        p.decay = p.sub === 'cloud' ? (0.017 + Math.random() * 0.012) : (0.026 + Math.random() * 0.015);
      }

      pushParticle(p);
    }

    if (!rafId) rafId = global.requestAnimationFrame(tickTrail);
  }

  function drawRibbon() {
    if (ribbon.length < 2) return;
    for (let i = ribbon.length - 1; i >= 0; i--) {
      ribbon[i].life -= 0.065;
      if (ribbon[i].life <= 0) ribbon.splice(i, 1);
    }
    if (ribbon.length < 2) return;

    const kind = ribbon[ribbon.length - 1].kind;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 1; i < ribbon.length; i++) {
      const a = ribbon[i - 1];
      const b = ribbon[i];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 95) continue;
      const frac = i / ribbon.length;
      const alpha = Math.max(0, Math.min(1, b.life * frac));

      if (kind === 'sea-spray') {
        ctx.strokeStyle = `rgba(98, 232, 248, ${alpha * 0.42})`;
        ctx.lineWidth = b.width * frac * 1.6;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else if (kind === 'brook-notes') {
        ctx.strokeStyle = `rgba(182, 128, 255, ${alpha * 0.36})`;
        ctx.lineWidth = 2.2 * frac;
        ctx.beginPath(); ctx.moveTo(a.x, a.y - 3); ctx.lineTo(b.x, b.y - 3); ctx.stroke();
        ctx.strokeStyle = `rgba(247, 206, 82, ${alpha * 0.34})`;
        ctx.beginPath(); ctx.moveTo(a.x, a.y + 3); ctx.lineTo(b.x, b.y + 3); ctx.stroke();
      } else if (kind === 'kizaru-light') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 224, 72, ${alpha * 0.55})`;
        ctx.lineWidth = b.width * frac * 1.8;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = `rgba(255, 254, 230, ${alpha * 0.85})`;
        ctx.lineWidth = Math.max(1, b.width * frac * 0.55);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else if (kind === 'haki') {
        ctx.strokeStyle = `rgba(15, 3, 5, ${alpha * 0.65})`;
        ctx.lineWidth = b.width * frac * 1.5;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        ctx.strokeStyle = `rgba(232, 26, 40, ${alpha * 0.72})`;
        ctx.lineWidth = Math.max(1, b.width * frac * 0.55);
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      } else if (kind === 'ope-ope') {
        ctx.strokeStyle = `rgba(48, 232, 255, ${alpha * 0.45})`;
        ctx.lineWidth = b.width * frac * 1.1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawFourStar(r, innerFrac = 0.24) {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * innerFrac, -r * innerFrac);
    ctx.lineTo(r, 0);
    ctx.lineTo(r * innerFrac, r * innerFrac);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * innerFrac, r * innerFrac);
    ctx.lineTo(-r, 0);
    ctx.lineTo(-r * innerFrac, -r * innerFrac);
    ctx.closePath();
    ctx.fill();
  }

  function drawFiveStar(r) {
    ctx.beginPath();
    for (let k = 0; k < 10; k++) {
      const rad = k % 2 === 0 ? r : r * 0.44;
      const a = (Math.PI * k) / 5 - Math.PI / 2;
      if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
  }

  function tickTrail() {
    rafId = null;
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);

    drawRibbon();

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx += p.ax;
      p.vy += p.ay;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      p.spin += p.vspin;
      p.wobble += 0.12;
      if (p.kind === 'sakura' || p.kind === 'sabaody-bubbles' || p.kind === 'vivre-embers') {
        p.x += Math.sin(p.wobble) * 0.42;
      }
      p.life -= p.decay;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }

      const alpha = Math.max(0, Math.min(1, p.life));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y);

      if (p.kind === 'sea-spray') {
        if (p.sub === 'ripple') {
          const r = p.size * (2.2 - p.life * 1.4);
          ctx.strokeStyle = 'rgba(130, 240, 255, 0.85)';
          ctx.lineWidth = 1.6 * p.life;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
        } else if (p.sub === 'glint') {
          ctx.rotate(p.rot);
          ctx.fillStyle = '#fff9d6';
          drawFourStar(p.size * 1.15, 0.22);
        } else {
          const r = p.size * (0.45 + p.life * 0.65);
          const grad = ctx.createRadialGradient(-r * 0.25, -r * 0.25, r * 0.1, 0, 0, r);
          grad.addColorStop(0, '#ffffff');
          grad.addColorStop(0.55, '#7debf7');
          grad.addColorStop(1, 'rgba(14, 165, 198, 0.25)');
          ctx.fillStyle = grad;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.kind === 'beli-coins') {
        if (p.sub === 'sparkle') {
          ctx.rotate(p.rot);
          ctx.fillStyle = '#fff7b2';
          drawFourStar(p.size * p.life * 1.1, 0.2);
        } else {
          const r = p.size * (0.75 + p.life * 0.25);
          const scaleX = Math.max(0.22, Math.abs(Math.cos(p.spin)));
          ctx.rotate(p.rot * 0.35);
          ctx.scale(scaleX, 1);
          // Metallic coin rim depth
          ctx.fillStyle = '#a86908';
          ctx.beginPath(); ctx.arc(1.2, 0.6, r, 0, Math.PI * 2); ctx.fill();
          const cg = ctx.createLinearGradient(-r, -r, r, r);
          cg.addColorStop(0, '#fff5a6');
          cg.addColorStop(0.45, '#f4bc2e');
          cg.addColorStop(1, '#b6720c');
          ctx.fillStyle = cg;
          ctx.strokeStyle = '#6b3e02';
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          if (scaleX > 0.45) {
            ctx.fillStyle = '#5c3100';
            ctx.font = `700 ${Math.max(8, Math.round(r * 1.25))}px Georgia, serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('฿', 0, 0.5);
          }
        }
      } else if (p.kind === 'sakura') {
        ctx.rotate(p.rot);
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(p.spin)));
        const r = p.size;
        const pg = ctx.createLinearGradient(-r, -r * 0.4, r, r * 0.5);
        pg.addColorStop(0, '#fff2f7');
        pg.addColorStop(0.55, '#ff9ec0');
        pg.addColorStop(1, '#e86192');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(-r * 0.85, 0);
        ctx.bezierCurveTo(-r * 0.4, -r * 0.72, r * 0.45, -r * 0.68, r * 0.9, -r * 0.14);
        ctx.lineTo(r * 0.62, 0);
        ctx.lineTo(r * 0.9, r * 0.14);
        ctx.bezierCurveTo(r * 0.45, r * 0.68, -r * 0.4, r * 0.72, -r * 0.85, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'sabaody-bubbles') {
        if (p.sub === 'pop') {
          const r = p.size * (2.0 - p.life * 1.2);
          ctx.strokeStyle = `hsla(${p.hue}, 95%, 82%, 0.9)`;
          ctx.lineWidth = 1.4;
          ctx.setLineDash([4, 4]);
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
        } else {
          const r = p.size * (0.82 + (1 - p.life) * 0.35);
          const bg = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r);
          bg.addColorStop(0, 'rgba(255,255,255,0.42)');
          bg.addColorStop(0.62, `hsla(${(p.hue + (1 - p.life) * 90) % 360}, 95%, 82%, 0.14)`);
          bg.addColorStop(0.88, `hsla(${(p.hue + 145) % 360}, 95%, 76%, 0.45)`);
          bg.addColorStop(1, `hsla(${(p.hue + 240) % 360}, 100%, 84%, 0.72)`);
          ctx.fillStyle = bg;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `hsla(${(p.hue + 180) % 360}, 96%, 85%, 0.8)`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
          // Crisp window-curve specular highlight
          ctx.strokeStyle = 'rgba(255,255,255,0.9)';
          ctx.lineWidth = Math.max(1.2, r * 0.14);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(0, 0, r * 0.68, -Math.PI * 0.82, -Math.PI * 0.46);
          ctx.stroke();
        }
      } else if (p.kind === 'brook-notes') {
        if (p.sub === 'dust') {
          ctx.rotate(p.rot);
          ctx.fillStyle = '#ffe278';
          drawFourStar(p.size * 1.1, 0.25);
        } else {
          ctx.rotate(p.rot);
          ctx.font = `700 ${Math.round(p.size)}px Georgia, serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(182, 118, 255, 0.7)';
          ctx.shadowBlur = 7;
          ctx.strokeStyle = '#1f0b36';
          ctx.lineWidth = 2.6;
          ctx.strokeText(p.glyph, 0, 0);
          ctx.fillStyle = p.life > 0.45 ? '#ffd452' : '#c699ff';
          ctx.fillText(p.glyph, 0, 0);
        }
      } else if (p.kind === 'mera-mera') {
        ctx.globalCompositeOperation = 'lighter';
        if (p.sub === 'ember') {
          ctx.fillStyle = p.life > 0.5 ? '#fff3a1' : '#ff6f1a';
          ctx.beginPath(); ctx.arc(0, 0, p.size * p.life, 0, Math.PI * 2); ctx.fill();
        } else {
          const r = p.size * (0.45 + p.life * 0.85);
          const fg = ctx.createRadialGradient(0, r * 0.15, r * 0.08, 0, 0, r);
          fg.addColorStop(0, 'rgba(255, 252, 210, 0.95)');
          fg.addColorStop(0.38, 'rgba(255, 168, 32, 0.82)');
          fg.addColorStop(0.75, 'rgba(225, 42, 12, 0.42)');
          fg.addColorStop(1, 'rgba(160, 12, 0, 0)');
          ctx.fillStyle = fg;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.82, r * 1.22, 0, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.kind === 'aokiji-frost') {
        if (p.sub === 'mote') {
          ctx.rotate(p.rot);
          ctx.fillStyle = '#e8fbff';
          drawFourStar(p.size * 1.15, 0.22);
        } else {
          ctx.rotate(p.rot);
          const r = p.size * (0.65 + p.life * 0.45);
          ctx.shadowColor = 'rgba(105, 212, 255, 0.8)';
          ctx.shadowBlur = 6;
          ctx.strokeStyle = p.life > 0.4 ? '#f2fcff' : '#73d4ff';
          ctx.lineWidth = 1.3;
          ctx.lineCap = 'round';
          for (let k = 0; k < 6; k++) {
            ctx.rotate(Math.PI / 3);
            ctx.beginPath();
            ctx.moveTo(0, 0); ctx.lineTo(r, 0);
            ctx.moveTo(r * 0.56, 0); ctx.lineTo(r * 0.78, -r * 0.24);
            ctx.moveTo(r * 0.56, 0); ctx.lineTo(r * 0.78, r * 0.24);
            ctx.stroke();
          }
        }
      } else if (p.kind === 'ope-ope') {
        if (p.sub === 'dome') {
          const r = p.size * (1.9 - p.life * 1.15);
          ctx.shadowColor = '#28e6ff';
          ctx.shadowBlur = 10;
          const rg = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, r);
          rg.addColorStop(0, 'rgba(56, 232, 255, 0)');
          rg.addColorStop(0.85, 'rgba(56, 232, 255, 0.14)');
          rg.addColorStop(1, 'rgba(130, 248, 255, 0.45)');
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = '#75f6ff';
          ctx.lineWidth = 1.8 * p.life;
          ctx.stroke();
          // Subtle spherical meridian arc
          ctx.strokeStyle = 'rgba(180, 252, 255, 0.45)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.ellipse(0, 0, r * 0.48, r, 0.4, 0, Math.PI * 2); ctx.stroke();
        } else if (p.bolt) {
          ctx.rotate(p.rot);
          ctx.shadowColor = '#28e6ff';
          ctx.shadowBlur = 8;
          ctx.strokeStyle = '#9efaff';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          p.bolt.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
          ctx.stroke();
        }
      } else if (p.kind === 'vivre-embers') {
        if (p.sub === 'spark') {
          ctx.fillStyle = p.life > 0.5 ? '#ffe17a' : '#ff6b1a';
          ctx.beginPath(); ctx.arc(0, 0, p.size * p.life, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.rotate(p.rot);
          ctx.scale(1, 0.5 + 0.5 * Math.abs(Math.cos(p.spin)));
          const w = p.size * 1.15;
          const h = p.size * 0.92;
          ctx.fillStyle = '#fcf1d2';
          ctx.strokeStyle = '#7a4b16';
          ctx.lineWidth = 1.1;
          ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.strokeRect(-w / 2, -h / 2, w, h);
          // Burning glowing orange-gold corner ember
          const eg = ctx.createRadialGradient(w * 0.36, -h * 0.36, 0.4, w * 0.36, -h * 0.36, p.size * 0.65);
          eg.addColorStop(0, '#fff7b0');
          eg.addColorStop(0.45, '#ff7d1a');
          eg.addColorStop(1, 'rgba(255, 80, 0, 0)');
          ctx.fillStyle = eg;
          ctx.beginPath(); ctx.arc(w * 0.36, -h * 0.36, p.size * 0.65, 0, Math.PI * 2); ctx.fill();
        }
      } else if (p.kind === 'kizaru-light') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.rotate(p.rot);
        if (p.sub === 'streak') {
          const len = p.size * (0.6 + p.life * 0.9);
          const lg = ctx.createLinearGradient(-len, 0, len, 0);
          lg.addColorStop(0, 'rgba(255, 210, 40, 0)');
          lg.addColorStop(0.5, 'rgba(255, 246, 170, 0.95)');
          lg.addColorStop(1, 'rgba(255, 210, 40, 0)');
          ctx.strokeStyle = lg;
          ctx.lineWidth = 2.6 * p.life;
          ctx.beginPath(); ctx.moveTo(-len, 0); ctx.lineTo(len, 0); ctx.stroke();
        } else {
          const r = p.size * (0.55 + p.life * 0.85);
          ctx.fillStyle = '#ffe552';
          drawFourStar(r, 0.16);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#fffce0';
          drawFourStar(r * 0.58, 0.18);
        }
      } else if (p.kind === 'haki') {
        if (p.sub === 'shockwave') {
          const r = p.size * (2.4 - p.life * 1.6);
          ctx.strokeStyle = '#120305';
          ctx.lineWidth = 5 * p.life;
          ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
          ctx.strokeStyle = '#ef1f2d';
          ctx.lineWidth = 2.2 * p.life;
          ctx.shadowColor = '#ef1f2d';
          ctx.shadowBlur = 12;
          ctx.stroke();
        } else if (p.bolt) {
          ctx.rotate(p.rot);
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const trace = () => {
            ctx.beginPath();
            p.bolt.pts.forEach((pt, idx) => idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
            if (p.bolt.branch) {
              ctx.moveTo(p.bolt.branch[0].x, p.bolt.branch[0].y);
              ctx.lineTo(p.bolt.branch[1].x, p.bolt.branch[1].y);
            }
          };
          // Thick Haoshoku black aura silhouette + glowing scarlet core
          ctx.shadowColor = 'rgba(235, 24, 42, 0.95)';
          ctx.shadowBlur = 10;
          ctx.strokeStyle = '#0e0204';
          ctx.lineWidth = 4.6 * p.life;
          trace(); ctx.stroke();
          ctx.strokeStyle = '#ff2938';
          ctx.lineWidth = 1.9 * p.life;
          trace(); ctx.stroke();
          ctx.strokeStyle = '#ffd1d5';
          ctx.lineWidth = 0.8 * p.life;
          trace(); ctx.stroke();
        }
      } else if (p.kind === 'nika-clouds') {
        if (p.sub === 'star') {
          ctx.rotate(p.rot);
          const r = p.size * (0.65 + p.life * 0.55);
          ctx.fillStyle = '#ffdf5e';
          ctx.strokeStyle = '#231607';
          ctx.lineWidth = 1.2;
          drawFiveStar(r); ctx.fill(); ctx.stroke();
        } else {
          const r = p.size * (0.72 + (1 - p.life) * 0.35);
          // Cel-shaded Oda Hagoromo steam puff with crisp comic outline
          ctx.fillStyle = '#fffef8';
          ctx.strokeStyle = 'rgba(32, 24, 18, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(-r * 0.42, 0.08 * r, r * 0.52, 0, Math.PI * 2);
          ctx.arc(r * 0.42, 0.1 * r, r * 0.48, 0, Math.PI * 2);
          ctx.arc(0, -r * 0.24, r * 0.62, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(0, -r * 0.24, r * 0.62, -Math.PI * 0.85, -Math.PI * 0.15);
          ctx.stroke();
        }
      }

      ctx.restore();
    }

    if (particles.length > 0 || ribbon.length > 0) {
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
      spawnParticles(ev.clientX, ev.clientY, activeTrailId, false);
    }, { passive: true });
    global.addEventListener('pointerdown', ev => {
      if (!activeTrailId || activeTrailId === 'none') return;
      if (global.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
      ensureCanvas();
      spawnParticles(ev.clientX, ev.clientY, activeTrailId, true);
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
      if (global.GrandLineSFX) global.GrandLineSFX.play('equip-cosmetic');
      else global.GrandLineUI?.audio?.playStamp?.('S');
    };

    const equipTrail = (id, ev) => {
      const next = { ...prefs, trail: id };
      setPrefs(next);
      savePrefs(next);
      applyPreferences(next, trophyCount, hasSPlus);
      if (global.GrandLineSFX) global.GrandLineSFX.play(id === 'none' ? 'page-flip' : 'equip-cosmetic');
      else global.GrandLineUI?.audio?.playDenDenMushi?.();
      // Immediately fire a live preview burst right at the clicked card!
      if (id !== 'none' && ev && !global.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        ensureCanvas();
        spawnParticles(ev.clientX, ev.clientY, id, true);
      }
    };

    const illustratedCursors = CURSORS.filter(c => c.id !== 'default');
    const activeTrails = TRAILS.filter(t => t.id !== 'none');
    const unlockedCursors = illustratedCursors.filter(c => isItemUnlocked(c, trophyCount, hasSPlus)).length;
    const unlockedTrails = activeTrails.filter(t => isItemUnlocked(t, trophyCount, hasSPlus)).length;

    return e('section', { className: 'gl-locker', 'aria-labelledby': 'gl-locker-title' },
      e('header', { className: 'gl-locker-head' },
        e('div', null,
          e('div', { className: 'opx-folio-kicker' }, 'TROPHY REWARDS · COLLECTOR’S FLAIR'),
          e('h3', { id: 'gl-locker-title' }, 'Captain’s Locker — Illustrated Cursors & Effects')
        ),
        e('span', { className: 'gl-locker-count' }, `${unlockedCursors}/${illustratedCursors.length} Cursors · ${unlockedTrails}/${activeTrails.length} Trails`)
      ),
      e('p', { className: 'gl-locker-sub' }, 'Discover trophies as you rank characters to unlock bespoke One Piece illustrated cursors, animated pointer trails, and matching click bursts. Saved in this browser.'),
      e('div', { className: 'gl-locker-group' },
        e('div', { className: 'gl-locker-group-head' },
          e('h4', null, 'Illustrated Cursors'),
          e('button', {
            type: 'button',
            className: 'gl-locker-reset-pill' + (prefs.cursor === 'default' ? ' is-active' : ''),
            'aria-pressed': prefs.cursor === 'default',
            onClick: () => equipCursor('default')
          }, prefs.cursor === 'default' ? 'Standard Pointer Active' : 'Use Standard Pointer')
        ),
        e('div', { className: 'gl-locker-grid' },
          illustratedCursors.map(item => {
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
              e('span', { className: 'gl-cosmetic-icon' + (item.previewImg ? ' is-art' : ''), 'aria-hidden': true },
                item.previewImg
                  ? e('img', { src: item.previewImg, alt: '', className: 'gl-cosmetic-art' + (unlocked ? '' : ' is-silhouette'), loading: 'lazy' })
                  : (unlocked ? item.preview : '🔒'),
                !unlocked && item.previewImg && e('span', { className: 'gl-cosmetic-lock-pin' }, '🔒')
              ),
              e('span', { className: 'gl-cosmetic-copy' },
                e('strong', null, item.name),
                e('small', null, unlocked ? (active ? 'Equipped ✓' : item.desc) : `Unlock at ${item.reqTrophies} ${item.reqTrophies === 1 ? 'trophy' : 'trophies'} (${trophyCount}/${item.reqTrophies})${item.allowSPlusUnlock ? ' or crown S+' : ''}`)
              )
            );
          })
        )
      ),
      e('div', { className: 'gl-locker-group' },
        e('div', { className: 'gl-locker-group-head' },
          e('h4', null, 'Pointer Trails & Click Bursts'),
          e('button', {
            type: 'button',
            className: 'gl-locker-reset-pill' + (prefs.trail === 'none' ? ' is-active' : ''),
            'aria-pressed': prefs.trail === 'none',
            onClick: ev => equipTrail('none', ev)
          }, prefs.trail === 'none' ? 'Trails Disabled' : 'Disable Pointer Trail')
        ),
        e('div', { className: 'gl-locker-grid' },
          activeTrails.map(item => {
            const unlocked = isItemUnlocked(item, trophyCount, hasSPlus);
            const active = prefs.trail === item.id;
            return e('button', {
              key: item.id,
              type: 'button',
              className: 'gl-cosmetic-card' + (active ? ' is-equipped' : '') + (unlocked ? '' : ' is-locked'),
              disabled: !unlocked,
              'aria-pressed': active,
              onClick: ev => unlocked && equipTrail(item.id, ev)
            },
              e('span', { className: 'gl-cosmetic-icon is-trail-orb', style: unlocked ? { background: item.swatch } : undefined, 'aria-hidden': true }, unlocked ? item.preview : '🔒'),
              e('span', { className: 'gl-cosmetic-copy' },
                e('strong', null, item.name),
                e('small', null, unlocked ? (active ? 'Active Trail & Click Burst ✓' : item.desc) : `Unlock at ${item.reqTrophies} ${item.reqTrophies === 1 ? 'trophy' : 'trophies'} (${trophyCount}/${item.reqTrophies})`)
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
