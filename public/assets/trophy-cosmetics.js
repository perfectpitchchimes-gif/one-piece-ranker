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
      id: 'den-den',
      name: 'Den Den Mushi',
      reqTrophies: 2,
      desc: 'Puru-puru-puru! Reliable Grand Line transponder snail.',
      preview: '🐌',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M5 24 Q10 27 24 25 Q27 24 26 21 Q22 20 12 20 Q6 20 5 24Z" fill="#e9c89b" stroke="#1b120a" stroke-width="1.8"/><circle cx="18" cy="15" r="8" fill="#529e66" stroke="#1b120a" stroke-width="1.8"/><path d="M18 10 a5 5 0 1 1 -3.8 8.2 a3 3 0 1 1 4.4 -3.8" fill="none" stroke="#1d4d2c" stroke-width="1.6" stroke-linecap="round"/><line x1="9" y1="20" x2="6" y2="11" stroke="#1b120a" stroke-width="1.8" stroke-linecap="round"/><line x1="12" y1="20" x2="11" y2="11" stroke="#1b120a" stroke-width="1.8" stroke-linecap="round"/><circle cx="6" cy="10" r="2.6" fill="#fffdf6" stroke="#1b120a" stroke-width="1.4"/><circle cx="11" cy="10" r="2.6" fill="#fffdf6" stroke="#1b120a" stroke-width="1.4"/><circle cx="6" cy="10" r="1" fill="#1b120a"/><circle cx="11" cy="10" r="1" fill="#1b120a"/><rect x="14" y="5" width="9" height="3" rx="1.5" fill="#c92920" stroke="#1b120a" stroke-width="1.3"/></svg>`, 6, 10)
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
      id: 'merry',
      name: 'Going Merry Figurehead',
      reqTrophies: 5,
      desc: 'Beloved white ram figurehead of the Straw Hats’ first ship.',
      preview: '🐏',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M9 13 Q3 9 6 19 Q9 22 11 18" fill="#d9b26f" stroke="#1b120a" stroke-width="1.7"/><path d="M23 13 Q29 9 26 19 Q23 22 21 18" fill="#d9b26f" stroke="#1b120a" stroke-width="1.7"/><ellipse cx="16" cy="16" rx="8" ry="9" fill="#fffdf7" stroke="#1b120a" stroke-width="1.8"/><circle cx="13" cy="14" r="1.4" fill="#1b120a"/><circle cx="19" cy="14" r="1.4" fill="#1b120a"/><path d="M13 19 Q16 22 19 19" fill="none" stroke="#1b120a" stroke-width="1.5" stroke-linecap="round"/><path d="M10 9 Q16 5 22 9" fill="#fffdf7" stroke="#1b120a" stroke-width="1.6"/></svg>`, 16, 7)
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
      id: 'marine-gull',
      name: 'Marine Justice Seagull',
      reqTrophies: 10,
      desc: 'Naval Headquarters emblem of Absolute Justice.',
      preview: '⚓',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="13" fill="#0d3556" stroke="#eef6ff" stroke-width="2"/><path d="M5 17 Q10 8 16 15 Q22 8 27 17 Q22 14 16 19 Q10 14 5 17Z" fill="#ffffff" stroke="#081d30" stroke-width="1.2"/><polygon points="16,20 19,25 13,25" fill="#e2b44f"/></svg>`, 16, 4)
    },
    {
      id: 'devil-fruit',
      name: 'Gomu Gomu Devil Fruit',
      reqTrophies: 12,
      desc: 'Mysterious swirled purple fruit stolen by Shanks’s crew.',
      preview: '🍇',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M16 9 Q16 3 22 4" fill="none" stroke="#47a44b" stroke-width="2.6" stroke-linecap="round"/><circle cx="16" cy="19" r="10.5" fill="#7c42b8" stroke="#241038" stroke-width="2"/><path d="M12 16 a3 3 0 1 1 3 3 M19 15 a2.5 2.5 0 1 0 2 4 M13 23 a2.5 2.5 0 1 1 4 -1" fill="none" stroke="#d8b5ff" stroke-width="1.6" stroke-linecap="round"/></svg>`, 16, 9)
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
      id: 'enma',
      name: 'Enma Demon Blade',
      reqTrophies: 18,
      desc: 'Kozuki Oden’s legendary lilac-hilted katana that draws out Haki.',
      preview: '🗡',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M3 3 L12 8 L25 21 L21 25 L8 12 Z" fill="#2d1d3a" stroke="#b96dff" stroke-width="1.8"/><path d="M5 5 L22 22" stroke="#f2dcff" stroke-width="1.4"/><circle cx="21" cy="21" r="3.4" fill="#e6b835" stroke="#1b120a" stroke-width="1.3"/><path d="M23.5 23.5 L29 29" stroke="#8f4dc4" stroke-width="4.2" stroke-linecap="round"/><path d="M24 24 L28.5 28.5" stroke="#e6b835" stroke-width="1.3" stroke-dasharray="2 2"/></svg>`, 3, 3)
    },
    {
      id: 'vivre-card',
      name: 'Glowing Vivre Card',
      reqTrophies: 22,
      desc: 'Waterproof paper of life drifting toward your nakama.',
      preview: '📜',
      css: svgCursor(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><path d="M7 5 L23 7 L25 25 L9 27 Z" fill="#fcf3d9" stroke="#5d3b14" stroke-width="1.8" stroke-linejoin="round"/><path d="M19 6 L25 12 L22 14 L18 9 Z" fill="#ff7d1a"/><circle cx="23" cy="9" r="3.2" fill="#ffd659" opacity="0.9"/><path d="M11 13 L19 14 M11 18 L18 19" stroke="#b59461" stroke-width="1.4" stroke-linecap="round"/></svg>`, 7, 5)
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
      id: 'beli-coins',
      name: 'Beli Coins (฿)',
      reqTrophies: 4,
      desc: 'Gleaming gold Belly coins & Nami-approved treasure sparkles.',
      preview: '฿',
      swatch: 'linear-gradient(135deg, #d49415, #ffe270)'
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
      id: 'sabaody-bubbles',
      name: 'Sabaody Yarukiman Bubbles',
      reqTrophies: 7,
      desc: 'Floating iridescent resin bubbles drifting up from the mangroves.',
      preview: '🫧',
      swatch: 'linear-gradient(135deg, #8ae8ff, #f2b8ff)'
    },
    {
      id: 'brook-notes',
      name: 'Soul King Musical Notes',
      reqTrophies: 9,
      desc: 'Yohohoho! Floating golden-violet Binks’ Sake notes.',
      preview: '♪',
      swatch: 'linear-gradient(135deg, #5c369c, #f4c652)'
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
      id: 'aokiji-frost',
      name: 'Ice Age Frost Crystals',
      reqTrophies: 14,
      desc: 'Spinning crystalline snowflakes & frozen Grand Line mist.',
      preview: '❄',
      swatch: 'linear-gradient(135deg, #7cd2ff, #eef9ff)'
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
      id: 'vivre-embers',
      name: 'Vivre Card Embers',
      reqTrophies: 22,
      desc: 'Drifting warm parchment scraps with glowing amber edges.',
      preview: '📜',
      swatch: 'linear-gradient(135deg, #f5e2b0, #ff7b1c)'
    },
    {
      id: 'kizaru-light',
      name: 'Pika Pika Light Sparks',
      reqTrophies: 26,
      desc: 'Blinding golden 4-point star bursts moving at lightspeed.',
      preview: '✦',
      swatch: 'linear-gradient(135deg, #ffdd2e, #fff8cc)'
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
    const count =
      trailId === 'haki' || trailId === 'nika-clouds' || trailId === 'sabaody-bubbles' || trailId === 'brook-notes' || trailId === 'beli-coins'
        ? 2
        : 3;
    for (let i = 0; i < count; i++) {
      if (particles.length > 95) particles.shift();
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
        glyph: Math.random() > 0.5 ? '♪' : '♫',
        hue: Math.floor(Math.random() * 360),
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
      } else if (trailId === 'beli-coins') {
        base.vy = -(0.8 + Math.random() * 1.4);
        base.vx = (Math.random() - 0.5) * 1.5;
        base.decay = 0.02 + Math.random() * 0.014;
        base.size = 6 + Math.random() * 3;
        base.rot = 0;
        base.vrot = (Math.random() - 0.5) * 0.12;
      } else if (trailId === 'sabaody-bubbles') {
        base.vy = -(0.55 + Math.random() * 0.95);
        base.vx = (Math.random() - 0.5) * 0.85;
        base.decay = 0.014 + Math.random() * 0.012;
        base.size = 5 + Math.random() * 6;
      } else if (trailId === 'brook-notes') {
        base.vy = -(0.7 + Math.random() * 1.0);
        base.vx = (Math.random() - 0.5) * 1.0;
        base.decay = 0.018 + Math.random() * 0.012;
        base.size = 12 + Math.random() * 5;
        base.rot = (Math.random() - 0.5) * 0.4;
        base.vrot = (Math.random() - 0.5) * 0.04;
      } else if (trailId === 'aokiji-frost') {
        base.vy = 0.35 + Math.random() * 0.85;
        base.vx = (Math.random() - 0.5) * 0.9;
        base.decay = 0.018 + Math.random() * 0.014;
        base.size = 5 + Math.random() * 5;
      } else if (trailId === 'vivre-embers') {
        base.vy = -(0.45 + Math.random() * 0.9);
        base.vx = 0.35 + (Math.random() - 0.3) * 1.2;
        base.decay = 0.017 + Math.random() * 0.012;
        base.size = 6 + Math.random() * 4;
      } else if (trailId === 'kizaru-light') {
        base.vx = Math.cos(angle) * (1.8 + Math.random() * 2.2);
        base.vy = Math.sin(angle) * (1.8 + Math.random() * 2.2);
        base.decay = 0.045 + Math.random() * 0.03;
        base.size = 6 + Math.random() * 6;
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
      } else if (p.kind === 'beli-coins') {
        const r = p.size * (0.7 + p.life * 0.35);
        ctx.fillStyle = '#f6c744';
        ctx.strokeStyle = '#7a4b04';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#5a3300';
        ctx.font = `700 ${Math.max(8, Math.round(r * 1.35))}px serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('฿', 0, 0.5);
      } else if (p.kind === 'sakura') {
        ctx.fillStyle = p.life > 0.4 ? '#ff9ebb' : '#ffdbe8';
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.52, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'sabaody-bubbles') {
        const r = p.size * (0.8 + (1 - p.life) * 0.45);
        ctx.fillStyle = `hsla(${(p.hue + (1 - p.life) * 80) % 360}, 92%, 82%, 0.28)`;
        ctx.strokeStyle = `hsla(${(p.hue + 140) % 360}, 95%, 78%, 0.85)`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.beginPath();
        ctx.arc(-r * 0.34, -r * 0.34, Math.max(1.2, r * 0.22), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'brook-notes') {
        ctx.font = `700 ${Math.round(p.size)}px Georgia, serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = p.life > 0.45 ? '#f5c84b' : '#b784ff';
        ctx.strokeStyle = '#25103d';
        ctx.lineWidth = 2;
        ctx.strokeText(p.glyph, 0, 0);
        ctx.fillText(p.glyph, 0, 0);
      } else if (p.kind === 'mera-mera') {
        ctx.fillStyle = p.life > 0.65 ? '#fff08a' : p.life > 0.35 ? '#ff8b1f' : '#cc2214';
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.4 + p.life * 0.7), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'aokiji-frost') {
        const r = p.size * (0.55 + p.life * 0.5);
        ctx.strokeStyle = p.life > 0.4 ? '#dff6ff' : '#63c5ff';
        ctx.lineWidth = 1.4;
        for (let k = 0; k < 3; k++) {
          ctx.rotate(Math.PI / 3);
          ctx.beginPath();
          ctx.moveTo(-r, 0);
          ctx.lineTo(r, 0);
          ctx.stroke();
        }
      } else if (p.kind === 'ope-ope') {
        ctx.strokeStyle = '#38e8ff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1.8 - p.life), 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'vivre-embers') {
        const w = p.size * 1.15;
        const h = p.size * 0.85;
        ctx.fillStyle = '#fcf2d4';
        ctx.strokeStyle = p.life > 0.45 ? '#ff8c24' : '#d63b13';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-w / 2, -h / 2, w, h);
        ctx.strokeRect(-w / 2, -h / 2, w, h);
      } else if (p.kind === 'kizaru-light') {
        const r = p.size * (0.5 + p.life * 0.85);
        ctx.fillStyle = p.life > 0.5 ? '#fffbe0' : '#ffda2b';
        ctx.beginPath();
        ctx.moveTo(0, -r);
        ctx.lineTo(r * 0.24, -r * 0.24);
        ctx.lineTo(r, 0);
        ctx.lineTo(r * 0.24, r * 0.24);
        ctx.lineTo(0, r);
        ctx.lineTo(-r * 0.24, r * 0.24);
        ctx.lineTo(-r, 0);
        ctx.lineTo(-r * 0.24, -r * 0.24);
        ctx.closePath();
        ctx.fill();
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
                e('small', null, unlocked ? (active ? 'Equipped ✓' : item.desc) : `Unlock at ${item.reqTrophies} ${item.reqTrophies === 1 ? 'trophy' : 'trophies'} (${trophyCount}/${item.reqTrophies})${item.allowSPlusUnlock ? ' or crown S+' : ''}`)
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
                e('small', null, unlocked ? (active ? 'Active Trail ✓' : item.desc) : `Unlock at ${item.reqTrophies} ${item.reqTrophies === 1 ? 'trophy' : 'trophies'} (${trophyCount}/${item.reqTrophies})`)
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
