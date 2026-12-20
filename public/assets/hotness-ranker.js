/* One Piece Hotness Ranker (1–10 Scale)
   - Dedicated website section (#hotness) with its own independent storage (op-hotness-ranker-v1)
   - 116-character baseline (98 linked to main One Piece Ranker roster + 18 bundled film/filler/prototype/Elbaph portraits)
   - Expandable: add any character from the full 1,318+ roster at any time
   - 4 sub-views: Judge (card-by-card 1–10 spotlight), 10→1 Board (drag-and-drop + quick edit),
     Tiebreak Duel (binary-insertion head-to-head within any score), and Roster & Share (search, add, copy, PNG export)
*/
(function (global) {
  'use strict';

  const STORAGE_KEY = 'op-hotness-ranker-v1';
  const SCORES_DESC = Object.freeze([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
  const SCORES_ASC = Object.freeze([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);

  const SCORE_META = Object.freeze({
    10: Object.freeze({ score: 10, label: '10', title: '10 / 10 — Peak', bg: '#b81d33', text: '#fff8ee', ring: '#f2c15a' }),
    9:  Object.freeze({ score: 9,  label: '9',  title: '9 / 10 — Stunner', bg: '#d44532', text: '#fffaf2', ring: '#f5a57a' }),
    8:  Object.freeze({ score: 8,  label: '8',  title: '8 / 10 — Smoke Show', bg: '#d96e27', text: '#fffaf2', ring: '#f6bf78' }),
    7:  Object.freeze({ score: 7,  label: '7',  title: '7 / 10 — Very Hot', bg: '#c99326', text: '#1a1409', ring: '#ebd07a' }),
    6:  Object.freeze({ score: 6,  label: '6',  title: '6 / 10 — Cute / Hot', bg: '#8d9b31', text: '#fffdf5', ring: '#c7d46e' }),
    5:  Object.freeze({ score: 5,  label: '5',  title: '5 / 10 — Solid', bg: '#388a7a', text: '#f6fffd', ring: '#7ec9ba' }),
    4:  Object.freeze({ score: 4,  label: '4',  title: '4 / 10 — Mild', bg: '#357294', text: '#f5fbff', ring: '#7db7d6' }),
    3:  Object.freeze({ score: 3,  label: '3',  title: '3 / 10 — Low', bg: '#4b5f8c', text: '#f4f7ff', ring: '#91a5d4' }),
    2:  Object.freeze({ score: 2,  label: '2',  title: '2 / 10 — Rough', bg: '#6a5275', text: '#faf5ff', ring: '#b095bd' }),
    1:  Object.freeze({ score: 1,  label: '1',  title: '1 / 10 — Bottom', bg: '#505760', text: '#f2f5f8', ring: '#9aa3ad' }),
  });

  // Complete 116-character baseline from Merlin's Musings "In Tribute to the Ladies of One Piece"
  // Entries with `charId` link to main CHARACTER_BY_ID (with bundled portraits & dossiers).
  // Entries with `extraSlug` use local WebP portraits under assets/hotness-portraits/<slug>.webp.
  const RAW_BASELINE = [
    { order: 1,   charId: 24,   name: 'Nami' },
    { order: 2,   charId: 93,   name: 'Nico Robin' },
    { order: 3,   charId: 347,  name: 'Shirahoshi' },
    { order: 4,   charId: 256,  name: 'Boa Hancock' },
    { order: 5,   charId: 616,  name: 'Black Maria' },
    { order: 6,   charId: 418,  name: 'Koala' },
    { order: 7,   extraSlug: 'ripley', name: 'Ripley', saga: 'Elbaph', crew: 'Elbaph', race: 'Giant', role: 'Elbaph giant warrior & teacher' },
    { order: 8,   extraSlug: 'carina', name: 'Carina', saga: 'Film: Gold', crew: 'Independent', race: 'Human', role: 'Songstress & former cat-burglar partner of Nami' },
    { order: 9,   charId: 386,  name: 'Monet' },
    { order: 10,  charId: 355,  name: 'Madame Sharley', alias: 'Madam Shyarly' },
    { order: 11,  charId: 55,   name: 'Nojiko' },
    { order: 12,  extraSlug: 'baccarat', name: 'Baccarat', saga: 'Film: Gold', crew: 'Gran Tesoro', race: 'Human', role: 'VIP concierge; Raki Raki no Mi user' },
    { order: 13,  charId: 453,  name: 'Viola / Violet' },
    { order: 14,  charId: 760,  name: 'Ishilly' },
    { order: 15,  charId: 235,  name: 'Shakuyaku / Shakky' },
    { order: 16,  charId: 63,   name: 'Alvida' },
    { order: 17,  charId: 261,  name: 'Margaret', alias: 'Marguerite' },
    { order: 18,  charId: 672,  name: 'Stussy' },
    { order: 19,  charId: 535,  name: 'Vinsmoke Sora' },
    { order: 20,  charId: 531,  name: 'Vinsmoke Reiju', alias: 'Reiju' },
    { order: 21,  charId: 74,   name: 'Nefertari Vivi' },
    { order: 22,  charId: 518,  name: 'Kozuki Toki' },
    { order: 23,  charId: 455,  name: 'Rebecca' },
    { order: 24,  charId: 1172, name: 'Mero' },
    { order: 25,  charId: 614,  name: 'Ulti' },
    { order: 26,  charId: 511,  name: 'Sarahebi' },
    { order: 27,  charId: 651,  name: 'Charlotte Custard' },
    { order: 28,  charId: 1262, name: 'Lilith' },
    { order: 29,  charId: 1169, name: 'Hiramera' },
    { order: 30,  charId: 656,  name: 'Charlotte Myukuru' },
    { order: 31,  charId: 1045, name: 'Seira' },
    { order: 32,  extraSlug: 'desire', name: 'Desire', saga: 'Silver Mine Arc', crew: 'Sweet Pirates', race: 'Human', role: 'Captain of the Sweet Pirates; Bartolomeo’s childhood friend' },
    { order: 33,  charId: 747,  name: 'Cho' },
    { order: 34,  extraSlug: 'lily-enstomach', name: 'Lily Enstomach', saga: "Z's Ambition Arc", crew: 'Independent', race: 'Giant', role: 'Mini Mini no Mi giantess' },
    { order: 35,  charId: 266,  name: 'Kikyo' },
    { order: 36,  charId: 622,  name: 'Belladonna' },
    { order: 37,  extraSlug: 'luca', name: 'Luca', saga: 'Fishman Island', crew: 'Mermaid Cafe', race: 'Mermaid', role: 'Red-haired Fish-Man Island mermaid' },
    { order: 38,  charId: 236,  name: 'Camie' },
    { order: 39,  charId: 1161, name: 'Adele' },
    { order: 40,  charId: 468,  name: 'Wanda' },
    { order: 41,  charId: 605,  name: 'Belo Betty' },
    { order: 42,  extraSlug: 'sora-mermaid', name: 'Sora (Mermaid)', saga: 'Fishman Island', crew: 'Mermaid Cafe', race: 'Mermaid', role: 'Blonde Fish-Man Island mermaid' },
    { order: 43,  charId: 270,  name: 'Sadi-chan', alias: 'Sadi' },
    { order: 44,  charId: 654,  name: 'Charlotte Galette' },
    { order: 45,  extraSlug: 'honey-queen', name: 'Honey Queen', saga: 'Clockwork Island', crew: 'Trump Pirates', race: 'Human', role: 'Toro Toro no Mi commander of the Trump Pirates' },
    { order: 46,  charId: 180,  name: 'Kalifa' },
    { order: 47,  charId: 1027, name: 'Caimanlady' },
    { order: 48,  extraSlug: 'anne', name: 'Anne', saga: 'Stampede', crew: 'Pirates Expo', race: 'Human', role: 'Pirates Festival idol & co-host; Bijo Bijo no Mi' },
    { order: 49,  extraSlug: 'ain', name: 'Ain', saga: 'Film: Z', crew: 'Neo Marines', race: 'Human', role: 'Neo Marines officer; Modo Modo no Mi' },
    { order: 50,  charId: 529,  name: 'Shinobu' },
    { order: 51,  charId: 724,  name: 'Gion', alias: 'Momousagi' },
    { order: 52,  charId: 544,  name: 'Charlotte Pudding' },
    { order: 53,  charId: 269,  name: 'Domino' },
    { order: 54,  charId: 780,  name: 'Some' },
    { order: 55,  charId: 469,  name: 'Carrot (Mink)', alias: 'Carrot' },
    { order: 56,  extraSlug: 'ann-prototype', name: 'Ann (Romance Dawn)', saga: 'Romance Dawn Prototype', crew: 'Prototype', race: 'Human', role: 'Early Romance Dawn prototype heroine' },
    { order: 57,  charId: 220,  name: 'Perona' },
    { order: 58,  extraSlug: 'uta', name: 'Uta', saga: 'Film: Red', crew: 'Red-Hair Pirates (former)', race: 'Human', role: 'World-famous diva; Uta Uta no Mi' },
    { order: 59,  charId: 516,  name: 'Yamato' },
    { order: 60,  charId: 251,  name: 'Jewelry Bonney' },
    { order: 61,  charId: 164,  name: 'Porche' },
    { order: 62,  charId: 191,  name: 'Mozu' },
    { order: 63,  charId: 190,  name: 'Kiwi' },
    { order: 64,  charId: 409,  name: 'Baby 5' },
    { order: 65,  charId: 59,   name: 'Tashigi' },
    { order: 66,  charId: 476,  name: 'Tristan' },
    { order: 67,  charId: 975,  name: 'Charlotte Nutmeg' },
    { order: 68,  charId: 519,  name: 'Kozuki Hiyori' },
    { order: 69,  charId: 978,  name: 'Charlotte Harumeg' },
    { order: 70,  charId: 54,   name: 'Bell-mère', alias: 'Bellemere' },
    { order: 71,  charId: 979,  name: 'Charlotte Fuyumeg' },
    { order: 72,  charId: 976,  name: 'Charlotte Akimeg' },
    { order: 73,  extraSlug: 'silk', name: 'Silk', saga: 'Romance Dawn Prototype', crew: 'Prototype', race: 'Human', role: 'Romance Dawn Version 1 prototype heroine' },
    { order: 74,  charId: 121,  name: 'Hina' },
    { order: 75,  charId: 500,  name: 'Solitaire' },
    { order: 76,  charId: 977,  name: 'Charlotte Allmeg' },
    { order: 77,  charId: 1025, name: 'Tenjo-Sagari' },
    { order: 78,  charId: 372,  name: 'Charlotte Praline', alias: 'Praline' },
    { order: 79,  extraSlug: 'ageha-woman', name: 'Ageha Woman', saga: 'Four Emperors', crew: 'Beasts Pirates', race: 'Human / SMILE', role: 'Swallowtail butterfly SMILE user in Black Maria’s troupe' },
    { order: 80,  charId: 1042, name: 'Lulis' },
    { order: 81,  extraSlug: 'beegirl', name: 'Beegirl', saga: 'Four Emperors', crew: 'Beasts Pirates', race: 'Human / SMILE', role: 'Bee SMILE Gifter' },
    { order: 82,  extraSlug: 'kamakirigirl', name: 'Kamakirigirl', saga: 'Four Emperors', crew: 'Beasts Pirates', race: 'Human / SMILE', role: 'Praying mantis SMILE Gifter' },
    { order: 83,  charId: 262,  name: 'Ran' },
    { order: 84,  charId: 627,  name: 'Rindo' },
    { order: 85,  charId: 1168, name: 'Fillonce' },
    { order: 86,  charId: 652,  name: 'Charlotte Broyé', alias: 'Charlotte Broy' },
    { order: 87,  charId: 76,   name: 'Miss Valentine' },
    { order: 88,  charId: 484,  name: 'Ginrummy' },
    { order: 89,  charId: 549,  name: 'Charlotte Smoothie' },
    { order: 90,  charId: 305,  name: 'Whitey Bay' },
    { order: 91,  charId: 157,  name: 'Laki', alias: 'Raki' },
    { order: 92,  charId: 26,   name: 'Kaya' },
    { order: 93,  extraSlug: 'rasa', name: 'Rasa', saga: 'Filler Arc', crew: 'Independent', race: 'Human', role: 'Island resident from the anime filler arc' },
    { order: 94,  charId: 536,  name: 'Cosette' },
    { order: 95,  charId: 6,    name: 'Makino' },
    { order: 96,  charId: 352,  name: 'Otohime' },
    { order: 97,  charId: 139,  name: 'Conis' },
    { order: 98,  charId: 623,  name: 'Nerine' },
    { order: 99,  charId: 264,  name: 'Aphelandra' },
    { order: 100, charId: 855,  name: 'Charlotte Cinnamon' },
    { order: 101, charId: 971,  name: 'Charlotte Prim' },
    { order: 102, charId: 969,  name: 'Charlotte Mozart' },
    { order: 103, charId: 1273, name: 'York' },
    { order: 104, charId: 444,  name: 'Bian' },
    { order: 105, charId: 628,  name: 'Daisy' },
    { order: 106, charId: 650,  name: 'Charlotte Amande' },
    { order: 107, charId: 499,  name: 'Speed' },
    { order: 108, charId: null, extraSlug: 'scorpionlady', name: 'Scorpionlady', saga: 'Four Emperors', crew: 'Beasts Pirates', race: 'Human / SMILE', role: 'Scorpion SMILE Gifter' },
    { order: 109, charId: 95,   name: 'Miss Doublefinger', alias: 'Zala' },
    { order: 110, charId: 478,  name: 'Milky' },
    { order: 111, charId: 440,  name: 'Mansherry' },
    { order: 112, charId: 443,  name: 'Wicca' },
    { order: 113, charId: 557,  name: 'Charlotte Flampe' },
    { order: 114, charId: 1038, name: 'Kairen' },
    { order: 115, charId: 505,  name: 'Mizerka' },
    { order: 116, charId: 666,  name: 'Jigoku Benten' }
  ];

  const BASELINE = Object.freeze(RAW_BASELINE.map(row => {
    const isRoster = Number.isInteger(row.charId);
    const key = isRoster ? `c:${row.charId}` : `hot:${row.extraSlug}`;
    return Object.freeze({
      key,
      articleOrder: row.order,
      charId: isRoster ? row.charId : null,
      extraSlug: row.extraSlug || null,
      name: row.name,
      alias: row.alias || null,
      saga: row.saga || null,
      crew: row.crew || null,
      race: row.race || null,
      role: row.role || null,
      portrait: row.extraSlug ? `assets/hotness-portraits/${row.extraSlug}.webp` : null,
      isBaseline: true,
      isExtra: !isRoster
    });
  }));

  const BASELINE_BY_KEY = Object.freeze(Object.fromEntries(BASELINE.map(b => [b.key, b])));
  const BASELINE_CHAR_ID_SET = new Set(BASELINE.filter(b => b.charId !== null).map(b => b.charId));

  function makeEmptyState() {
    const orders = {};
    for (const s of SCORES_DESC) orders[String(s)] = [];
    return {
      schemaVersion: 1,
      ratings: {},
      orders,
      skipped: [],
      customCharIds: [],
      notes: {}
    };
  }

  function isValidScore(v) {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 && n <= 10;
  }

  function validate(raw) {
    const base = makeEmptyState();
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return base;

    const customSet = new Set();
    if (Array.isArray(raw.customCharIds)) {
      for (const id of raw.customCharIds) {
        const n = Number(id);
        if (Number.isInteger(n) && n >= 0 && !BASELINE_CHAR_ID_SET.has(n)) {
          customSet.add(n);
        }
      }
    }
    const validKey = (k) => {
      if (typeof k !== 'string' || !k) return false;
      if (BASELINE_BY_KEY[k]) return true;
      if (k.startsWith('c:')) {
        const id = Number(k.slice(2));
        if (Number.isInteger(id) && id >= 0) {
          if (!BASELINE_CHAR_ID_SET.has(id)) customSet.add(id);
          return true;
        }
      }
      return false;
    };

    const ratings = {};
    if (raw.ratings && typeof raw.ratings === 'object' && !Array.isArray(raw.ratings)) {
      for (const [k, v] of Object.entries(raw.ratings)) {
        if (validKey(k) && isValidScore(v)) {
          ratings[k] = Number(v);
        }
      }
    }

    const orders = {};
    for (const s of SCORES_DESC) {
      const sk = String(s);
      const seen = new Set();
      const arr = [];
      const rawArr = raw.orders && Array.isArray(raw.orders[sk]) ? raw.orders[sk] : [];
      for (const k of rawArr) {
        if (typeof k === 'string' && ratings[k] === s && !seen.has(k)) {
          seen.add(k);
          arr.push(k);
        }
      }
      for (const [k, score] of Object.entries(ratings)) {
        if (score === s && !seen.has(k)) {
          seen.add(k);
          arr.push(k);
        }
      }
      orders[sk] = arr;
    }

    const skipped = [];
    const skipSeen = new Set();
    if (Array.isArray(raw.skipped)) {
      for (const k of raw.skipped) {
        if (validKey(k) && !Object.prototype.hasOwnProperty.call(ratings, k) && !skipSeen.has(k)) {
          skipSeen.add(k);
          skipped.push(k);
        }
      }
    }

    const notes = {};
    if (raw.notes && typeof raw.notes === 'object' && !Array.isArray(raw.notes)) {
      for (const [k, v] of Object.entries(raw.notes)) {
        if (validKey(k) && typeof v === 'string') {
          const clean = v.trim().slice(0, 240);
          if (clean) notes[k] = clean;
        }
      }
    }

    return {
      schemaVersion: 1,
      ratings,
      orders,
      skipped,
      customCharIds: [...customSet],
      notes
    };
  }

  function setScore(state, entryKey, score, insertIndex = null) {
    const nextRatings = { ...state.ratings };
    const nextOrders = {};
    for (const s of SCORES_DESC) {
      const sk = String(s);
      nextOrders[sk] = (state.orders[sk] || []).filter(k => k !== entryKey);
    }
    const nextSkipped = (state.skipped || []).filter(k => k !== entryKey);

    if (score === null || score === undefined) {
      delete nextRatings[entryKey];
    } else {
      const n = Number(score);
      if (!isValidScore(n)) return state;
      nextRatings[entryKey] = n;
      const sk = String(n);
      const list = [...nextOrders[sk]];
      if (typeof insertIndex === 'number' && insertIndex >= 0 && insertIndex <= list.length) {
        list.splice(insertIndex, 0, entryKey);
      } else {
        list.push(entryKey);
      }
      nextOrders[sk] = list;
    }

    return {
      ...state,
      ratings: nextRatings,
      orders: nextOrders,
      skipped: nextSkipped
    };
  }

  function skipEntry(state, entryKey) {
    if (Object.prototype.hasOwnProperty.call(state.ratings, entryKey)) return state;
    if ((state.skipped || []).includes(entryKey)) return state;
    return { ...state, skipped: [...(state.skipped || []), entryKey] };
  }

  function addCustomCharacter(state, charId) {
    const id = Number(charId);
    if (!Number.isInteger(id) || id < 0) return state;
    if (BASELINE_CHAR_ID_SET.has(id) || state.customCharIds.includes(id)) return state;
    return { ...state, customCharIds: [...state.customCharIds, id] };
  }

  function removeCustomCharacter(state, charId) {
    const id = Number(charId);
    if (BASELINE_CHAR_ID_SET.has(id)) return state;
    const key = `c:${id}`;
    const cleaned = setScore(state, key, null);
    const nextNotes = { ...cleaned.notes };
    delete nextNotes[key];
    return {
      ...cleaned,
      customCharIds: cleaned.customCharIds.filter(x => x !== id),
      notes: nextNotes
    };
  }

  function getOrderedKeysInScore(state, score) {
    const sk = String(score);
    const seen = new Set();
    const out = [];
    for (const k of (state.orders && state.orders[sk]) || []) {
      if (state.ratings[k] === score && !seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }
    for (const [k, sc] of Object.entries(state.ratings || {})) {
      if (sc === score && !seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }
    return out;
  }

  function computeStats(state, poolSize) {
    const values = Object.values(state.ratings || {}).filter(isValidScore);
    const ratedCount = values.length;
    const avg = ratedCount > 0 ? values.reduce((a, b) => a + b, 0) / ratedCount : 0;
    const counts = {};
    for (const s of SCORES_DESC) counts[s] = 0;
    for (const v of values) counts[v] = (counts[v] || 0) + 1;
    return {
      ratedCount,
      totalCount: poolSize,
      unratedCount: Math.max(0, poolSize - ratedCount),
      avg,
      avgText: ratedCount > 0 ? avg.toFixed(2) : '—',
      counts
    };
  }

  function loadState() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return makeEmptyState();
      return validate(JSON.parse(raw));
    } catch {
      return makeEmptyState();
    }
  }

  function saveState(state) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      }
    } catch {
      // Ignore quota errors silently; user can still export JSON
    }
  }

  function resolvePool(state, charactersById) {
    const map = Object.create(null);
    const list = [];
    for (const base of BASELINE) {
      const char = base.charId !== null && charactersById ? charactersById[base.charId] : null;
      const entry = {
        key: base.key,
        articleOrder: base.articleOrder,
        charId: base.charId,
        char: char || null,
        name: char ? char.name : base.name,
        alias: base.alias,
        saga: char ? char.saga : (base.saga || 'One Piece'),
        crew: char ? char.crew : (base.crew || '—'),
        race: char ? char.race : (base.race || 'Human'),
        role: char ? char.note : (base.role || ''),
        portrait: base.portrait,
        isBaseline: true,
        isExtra: base.isExtra,
        isCustom: false
      };
      map[entry.key] = entry;
      list.push(entry);
    }
    for (const cid of state.customCharIds || []) {
      const char = charactersById ? charactersById[cid] : null;
      if (!char) continue;
      const key = `c:${cid}`;
      if (map[key]) continue;
      const entry = {
        key,
        articleOrder: 1000 + cid,
        charId: cid,
        char,
        name: char.name,
        alias: null,
        saga: char.saga || 'One Piece',
        crew: char.crew || '—',
        race: char.race || 'Human',
        role: char.note || '',
        portrait: null,
        isBaseline: false,
        isExtra: false,
        isCustom: true
      };
      map[key] = entry;
      list.push(entry);
    }
    return { list, map };
  }

  function formatSummaryText(state, poolMap, poolSize) {
    const stats = computeStats(state, poolSize);
    const lines = [
      `One Piece Hotness Ranker (1–10 Scale)`,
      `Rated: ${stats.ratedCount} / ${stats.totalCount} · Average: ${stats.avgText} / 10`,
      ''
    ];
    let overall = 0;
    for (const score of SCORES_DESC) {
      const keys = getOrderedKeysInScore(state, score).filter(k => poolMap[k]);
      if (!keys.length) continue;
      lines.push(`=== ${score} / 10 (${keys.length}) ===`);
      for (const k of keys) {
        overall++;
        const entry = poolMap[k];
        const note = state.notes && state.notes[k] ? ` — "${state.notes[k]}"` : '';
        lines.push(`  #${overall} ${entry.name} (${entry.saga})${note}`);
      }
      lines.push('');
    }
    if (overall === 0) {
      lines.push('No characters rated yet.');
    }
    return lines.join('\n').trim();
  }

  function normalizeSearch(s) {
    return String(s || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function shuffleArray(arr) {
    const out = [...arr];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  // ---- REACT VIEW ----
  function HotnessRankerView(props) {
    const React = global.React;
    if (!React) return null;
    const e = React.createElement;
    const { useState, useMemo, useEffect, useRef, useCallback } = React;

    const {
      characters = [],
      charactersById = {},
      sagaColors = {},
      PortraitComponent,
      onOpenDossier
    } = props || {};

    const [state, setState] = useState(() => loadState());
    const [subView, setSubView] = useState('judge'); // 'judge' | 'board' | 'duel' | 'roster'
    const [queueOrder, setQueueOrder] = useState(() => BASELINE.map(b => b.key));
    const [queueFilter, setQueueFilter] = useState('all'); // 'all' | 'canon' | 'extras'
    const [historyStack, setHistoryStack] = useState([]);
    const [lastPulse, setLastPulse] = useState(null);
    const [noteDraft, setNoteDraft] = useState('');
    const [editingKey, setEditingKey] = useState(null);
    const [dragInfo, setDragInfo] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);
    const [unrankedOpen, setUnrankedOpen] = useState(false);
    const [unrankedQuery, setUnrankedQuery] = useState('');

    // Roster & Share state
    const [rosterQuery, setRosterQuery] = useState('');
    const [rosterScoreFilter, setRosterScoreFilter] = useState('all');
    const [addQuery, setAddQuery] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [copyNotice, setCopyNotice] = useState('');
    const [pngBusy, setPngBusy] = useState(false);
    const importInputRef = useRef(null);

    // Duel state (binary-insertion head-to-head inside a 1–10 score bucket)
    const [duelState, setDuelState] = useState(null);

    // Persist state cleanly
    useEffect(() => {
      saveState(state);
    }, [state]);

    const { list: poolList, map: poolMap } = useMemo(
      () => resolvePool(state, charactersById),
      [state.customCharIds, charactersById]
    );

    const stats = useMemo(
      () => computeStats(state, poolList.length),
      [state.ratings, poolList.length]
    );

    // Keep queueOrder synced with custom additions/removals
    useEffect(() => {
      setQueueOrder(prev => {
        const existing = new Set(prev);
        const validSet = new Set(poolList.map(x => x.key));
        const kept = prev.filter(k => validSet.has(k));
        for (const item of poolList) {
          if (!existing.has(item.key)) kept.push(item.key);
        }
        return kept;
      });
    }, [poolList]);

    const unratedQueue = useMemo(() => {
      const skipSet = new Set(state.skipped || []);
      const matching = (k) => {
        const entry = poolMap[k];
        if (!entry) return false;
        if (queueFilter === 'canon') return !entry.isExtra;
        if (queueFilter === 'extras') return entry.isExtra;
        return true;
      };
      const primary = queueOrder.filter(k => matching(k) && !Object.prototype.hasOwnProperty.call(state.ratings, k) && !skipSet.has(k));
      const deferred = queueOrder.filter(k => matching(k) && !Object.prototype.hasOwnProperty.call(state.ratings, k) && skipSet.has(k));
      return [...primary, ...deferred];
    }, [queueOrder, queueFilter, state.ratings, state.skipped, poolMap]);

    const currentKey = unratedQueue[0] || null;
    const currentEntry = currentKey ? poolMap[currentKey] : null;

    useEffect(() => {
      setNoteDraft(currentKey && state.notes[currentKey] ? state.notes[currentKey] : '');
    }, [currentKey]);

    const applyScore = useCallback((entryKey, score, insertIndex = null, withNote = undefined) => {
      setState(prev => {
        setHistoryStack(h => [...h.slice(-29), prev]);
        let next = setScore(prev, entryKey, score, insertIndex);
        if (typeof withNote === 'string') {
          const clean = withNote.trim().slice(0, 240);
          const nextNotes = { ...next.notes };
          if (clean) nextNotes[entryKey] = clean;
          else delete nextNotes[entryKey];
          next = { ...next, notes: nextNotes };
        }
        return next;
      });
      if (score !== null && score !== undefined) {
        setLastPulse({ key: entryKey, score, ts: Date.now() });
      }
    }, []);

    const handleSkip = useCallback((entryKey) => {
      if (!entryKey) return;
      setState(prev => {
        setHistoryStack(h => [...h.slice(-29), prev]);
        return skipEntry(prev, entryKey);
      });
      setQueueOrder(prev => [...prev.filter(k => k !== entryKey), entryKey]);
    }, []);

    const handleUndo = useCallback(() => {
      setHistoryStack(prev => {
        if (!prev.length) return prev;
        const last = prev[prev.length - 1];
        setState(last);
        return prev.slice(0, -1);
      });
    }, []);

    const handleShuffle = useCallback(() => {
      setQueueOrder(prev => shuffleArray(prev));
    }, []);

    const handleResetOrder = useCallback(() => {
      setQueueOrder(poolList.map(x => x.key));
    }, [poolList]);

    // Keyboard shortcuts for Judge & Duel
    useEffect(() => {
      const onKeyDown = (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable)) return;

        if (editingKey) {
          if (ev.key === 'Escape') { ev.preventDefault(); setEditingKey(null); }
          return;
        }

        if (subView === 'judge' && currentEntry) {
          if (ev.key >= '1' && ev.key <= '9') {
            ev.preventDefault();
            applyScore(currentEntry.key, Number(ev.key), null, noteDraft);
          } else if (ev.key === '0') {
            ev.preventDefault();
            applyScore(currentEntry.key, 10, null, noteDraft);
          } else if (ev.key === 's' || ev.key === 'S') {
            ev.preventDefault();
            handleSkip(currentEntry.key);
          } else if (ev.key === 'z' || ev.key === 'Z') {
            ev.preventDefault();
            handleUndo();
          } else if (ev.key === 'r' || ev.key === 'R') {
            ev.preventDefault();
            handleShuffle();
          }
        } else if (subView === 'duel' && duelState) {
          if (ev.key === 'ArrowLeft' || ev.key === '1') {
            ev.preventDefault();
            pickDuelWinner('placed');
          } else if (ev.key === 'ArrowRight' || ev.key === '2') {
            ev.preventDefault();
            pickDuelWinner('candidate');
          }
        }
      };
      global.addEventListener('keydown', onKeyDown);
      return () => global.removeEventListener('keydown', onKeyDown);
    }, [subView, currentEntry, editingKey, noteDraft, duelState, applyScore, handleSkip, handleUndo, handleShuffle]);

    // ---- DUEL HELPERS ----
    function startDuel(score) {
      const keys = getOrderedKeysInScore(state, score).filter(k => poolMap[k]);
      if (keys.length < 2) return;
      const [first, ...rest] = keys;
      setDuelState({
        score,
        placed: [first],
        pending: rest,
        candidate: rest[0],
        lo: 0,
        hi: 0,
        mid: 0
      });
    }

    function pickDuelWinner(winner) {
      setDuelState(prev => {
        if (!prev) return null;
        let lo = prev.lo;
        let hi = prev.hi;
        const mid = prev.mid;
        if (winner === 'candidate') {
          hi = mid - 1;
        } else {
          lo = mid + 1;
        }
        if (lo > hi) {
          const nextPlaced = [...prev.placed];
          nextPlaced.splice(lo, 0, prev.candidate);
          const nextPending = prev.pending.slice(1);
          if (!nextPending.length) {
            setState(s => ({
              ...s,
              orders: { ...s.orders, [String(prev.score)]: nextPlaced }
            }));
            return null;
          }
          const nextLo = 0;
          const nextHi = nextPlaced.length - 1;
          return {
            score: prev.score,
            placed: nextPlaced,
            pending: nextPending,
            candidate: nextPending[0],
            lo: nextLo,
            hi: nextHi,
            mid: Math.floor((nextLo + nextHi) / 2)
          };
        }
        return {
          ...prev,
          lo,
          hi,
          mid: Math.floor((lo + hi) / 2)
        };
      });
    }

    // ---- PORTRAIT RENDERER (ROSTER + EXTRA WEBP) ----
    function renderEntryPortrait(entry, size, opts = {}) {
      const rounded = opts.rounded !== undefined ? opts.rounded : 8;
      if (entry.char && PortraitComponent) {
        return e(PortraitComponent, {
          char: entry.char,
          size,
          rounded,
          className: opts.className || ''
        });
      }
      const style = {
        width: size,
        height: opts.tall ? Math.round(size * 1.2) : size,
        borderRadius: rounded,
        overflow: 'hidden',
        flex: 'none',
        position: 'relative',
        background: 'linear-gradient(155deg, rgba(20,46,59,0.9), rgba(14,32,42,0.95))',
        border: '1px solid rgba(177,139,72,0.45)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      };
      if (entry.portrait) {
        return e('div', { className: `hot-extra-portrait ${opts.className || ''}`, style },
          e('img', {
            src: entry.portrait,
            alt: entry.name,
            loading: opts.eager ? 'eager' : 'lazy',
            decoding: 'async',
            style: {
              width: '100%',
              height: '100%',
              objectFit: opts.contain ? 'contain' : 'cover',
              objectPosition: opts.contain ? 'center center' : '50% 14%',
              display: 'block'
            }
          })
        );
      }
      return e('div', { style },
        e('span', { style: { fontWeight: 700, fontSize: Math.max(14, Math.round(size * 0.34)), color: '#e8cb86' } },
          (entry.name || '?').slice(0, 2).toUpperCase()
        )
      );
    }

    // ---- PNG EXPORT (10 -> 1 TIER CHART) ----
    async function exportPngChart() {
      if (pngBusy) return;
      setPngBusy(true);
      setCopyNotice('Rendering 10→1 PNG chart…');
      try {
        const rows = SCORES_DESC.map(s => ({
          score: s,
          meta: SCORE_META[s],
          entries: getOrderedKeysInScore(state, s).map(k => poolMap[k]).filter(Boolean)
        })).filter(r => r.entries.length > 0);

        if (!rows.length) {
          setCopyNotice('Rate at least one character first to export a chart.');
          setPngBusy(false);
          return;
        }

        const TILE = 92;
        const GAP = 8;
        const LABEL_W = 104;
        const PAD = 18;
        const PER_ROW = 11;
        const WIDTH = PAD * 2 + LABEL_W + PER_ROW * TILE + (PER_ROW - 1) * GAP + 16;
        const HEADER_H = 74;

        let totalH = HEADER_H + PAD;
        const rowLayouts = rows.map(r => {
          const lines = Math.max(1, Math.ceil(r.entries.length / PER_ROW));
          const h = Math.max(TILE + 16, lines * (TILE + GAP) + 12);
          const y = totalH;
          totalH += h + 8;
          return { ...r, y, h };
        });
        totalH += 24;

        const canvas = document.createElement('canvas');
        canvas.width = WIDTH;
        canvas.height = totalH;
        const ctx = canvas.getContext('2d');

        // Background
        ctx.fillStyle = '#0f2531';
        ctx.fillRect(0, 0, WIDTH, totalH);

        // Header
        ctx.fillStyle = '#f5e6c5';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText('ONE PIECE HOTNESS RANKER (1–10)', PAD, 40);
        ctx.fillStyle = '#b9c9cb';
        ctx.font = '14px system-ui, sans-serif';
        ctx.fillText(`Rated ${stats.ratedCount} / ${stats.totalCount} · Average ${stats.avgText} / 10`, PAD, 62);

        const loadImage = (src) => new Promise(resolve => {
          if (!src) return resolve(null);
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => resolve(img);
          img.onerror = () => resolve(null);
          img.src = src;
        });

        const getPortraitSrc = (entry) => {
          if (entry.portrait) return entry.portrait;
          if (entry.charId !== null) {
            // Pull rendered portrait src from DOM or global lazy portrait cache if loaded
            const domImg = document.querySelector(`[data-hot-key="${entry.key}"] img`);
            if (domImg && domImg.src) return domImg.src;
            if (global.EMBEDDED_PORTRAITS && global.EMBEDDED_PORTRAITS[entry.charId]) {
              const rec = global.EMBEDDED_PORTRAITS[entry.charId];
              if (typeof rec === 'string') return rec;
              if (rec && rec.hash && global.EMBEDDED_PORTRAIT_ASSETS && global.EMBEDDED_PORTRAIT_ASSETS[rec.hash]) {
                return global.EMBEDDED_PORTRAIT_ASSETS[rec.hash];
              }
            }
            if (global.EGGHEAD_PORTRAITS && global.EGGHEAD_PORTRAITS[entry.charId]) {
              return global.EGGHEAD_PORTRAITS[entry.charId];
            }
          }
          return null;
        };

        for (const r of rowLayouts) {
          // Row backdrop
          ctx.fillStyle = '#173545';
          ctx.fillRect(PAD, r.y, WIDTH - PAD * 2, r.h);

          // Score badge
          ctx.fillStyle = r.meta.bg;
          ctx.fillRect(PAD, r.y, LABEL_W, r.h);
          ctx.fillStyle = r.meta.text;
          ctx.font = 'bold 34px Georgia, serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(r.score), PAD + LABEL_W / 2, r.y + r.h / 2 - 8);
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.fillText('/ 10', PAD + LABEL_W / 2, r.y + r.h / 2 + 18);
          ctx.textAlign = 'left';
          ctx.textBaseline = 'alphabetic';

          for (let idx = 0; idx < r.entries.length; idx++) {
            const entry = r.entries[idx];
            const col = idx % PER_ROW;
            const line = Math.floor(idx / PER_ROW);
            const tx = PAD + LABEL_W + 10 + col * (TILE + GAP);
            const ty = r.y + 8 + line * (TILE + GAP);

            ctx.fillStyle = '#0d1f2a';
            ctx.fillRect(tx, ty, TILE, TILE);

            const src = getPortraitSrc(entry);
            const img = await loadImage(src);
            if (img && img.naturalWidth > 0) {
              const iw = img.naturalWidth;
              const ih = img.naturalHeight;
              const scale = Math.max(TILE / iw, TILE / ih);
              const dw = iw * scale;
              const dh = ih * scale;
              const dx = tx + (TILE - dw) / 2;
              const dy = ty + Math.min(0, (TILE - dh) * 0.14);
              ctx.save();
              ctx.beginPath();
              ctx.rect(tx, ty, TILE, TILE);
              ctx.clip();
              ctx.drawImage(img, dx, dy, dw, dh);
              ctx.restore();
            }

            // Name bar
            ctx.fillStyle = 'rgba(7, 17, 24, 0.78)';
            ctx.fillRect(tx, ty + TILE - 20, TILE, 20);
            ctx.fillStyle = '#f8f0dc';
            ctx.font = '600 10px system-ui, sans-serif';
            const shortName = entry.name.length > 14 ? entry.name.slice(0, 13) + '…' : entry.name;
            ctx.fillText(shortName, tx + 4, ty + TILE - 6);
          }
        }

        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `one-piece-hotness-1-to-10-${new Date().toISOString().slice(0, 10)}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setCopyNotice('Downloaded 10→1 PNG chart!');
      } catch (err) {
        setCopyNotice(`PNG export failed: ${err && err.message ? err.message : 'unknown error'}`);
      } finally {
        setPngBusy(false);
      }
    }

    // ---- ADD CHARACTER CANDIDATES (ANY OF 1,318+ NOT YET IN POOL) ----
    const addCandidates = useMemo(() => {
      if (!addOpen) return [];
      const q = normalizeSearch(addQuery);
      const inPool = new Set(poolList.map(x => x.charId).filter(x => x !== null));
      const filtered = characters.filter(c => {
        if (!c || inPool.has(c.id)) return false;
        if (!q) return true;
        return normalizeSearch(`${c.name} ${c.crew || ''} ${c.saga || ''} ${c.note || ''}`).includes(q);
      });
      return filtered.slice(0, 36);
    }, [addOpen, addQuery, characters, poolList]);

    // ---- FILTERED ROSTER FOR ROSTER TAB ----
    const filteredRoster = useMemo(() => {
      const q = normalizeSearch(rosterQuery);
      return poolList.filter(entry => {
        const sc = state.ratings[entry.key];
        if (rosterScoreFilter === 'rated' && !sc) return false;
        if (rosterScoreFilter === 'unrated' && sc) return false;
        if (rosterScoreFilter === 'extras' && !entry.isExtra) return false;
        if (rosterScoreFilter === 'custom' && !entry.isCustom) return false;
        if (/^\d+$/.test(rosterScoreFilter) && sc !== Number(rosterScoreFilter)) return false;
        if (q) {
          const hay = normalizeSearch(`${entry.name} ${entry.alias || ''} ${entry.saga || ''} ${entry.crew || ''} ${entry.role || ''}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });
    }, [poolList, state.ratings, rosterQuery, rosterScoreFilter]);

    const unrankedPool = useMemo(() => {
      const q = normalizeSearch(unrankedQuery);
      return poolList.filter(entry => {
        if (Object.prototype.hasOwnProperty.call(state.ratings, entry.key)) return false;
        if (!q) return true;
        return normalizeSearch(`${entry.name} ${entry.alias || ''} ${entry.saga || ''} ${entry.crew || ''}`).includes(q);
      });
    }, [poolList, state.ratings, unrankedQuery]);

    const summaryText = useMemo(
      () => formatSummaryText(state, poolMap, poolList.length),
      [state, poolMap, poolList.length]
    );

    const editingEntry = editingKey ? poolMap[editingKey] : null;
    const pct = poolList.length > 0 ? Math.round((stats.ratedCount / poolList.length) * 100) : 0;

    return e('section', { className: 'hot-workspace', 'aria-label': 'One Piece Hotness Ranker (1–10)' },
      /* ---- HEADER ---- */
      e('header', { className: 'hot-header' },
        e('div', { className: 'hot-title-block' },
          e('div', { className: 'hot-title-row' },
            e('img', { src: 'assets/ui-icons/hot-flame.png', alt: '', 'aria-hidden': true, className: 'hot-flame-icon', width: 28, height: 28 }),
            e('h2', null, 'Hotness Ranker'),
            e('span', { className: 'hot-scale-pill' }, '1 – 10 Scale')
          ),
          e('p', { className: 'hot-subtitle' },
            `Baseline of ${BASELINE.length} One Piece ladies (plus ${state.customCharIds.length} custom added) · Completely separate from your main character tier list.`
          )
        ),
        e('div', { className: 'hot-stats-strip' },
          e('div', { className: 'hot-stat' },
            e('strong', null, `${stats.ratedCount} / ${stats.totalCount}`),
            e('span', null, 'Rated')
          ),
          e('div', { className: 'hot-stat' },
            e('strong', null, stats.avgText),
            e('span', null, 'Avg / 10')
          ),
          e('div', { className: 'hot-stat is-ten' },
            e('strong', null, String(stats.counts[10] || 0)),
            e('span', null, '10/10s')
          )
        )
      ),

      /* Progress Bar */
      e('div', { className: 'hot-progress-wrap', role: 'progressbar', 'aria-valuenow': stats.ratedCount, 'aria-valuemin': 0, 'aria-valuemax': stats.totalCount, 'aria-label': 'Hotness rating progress' },
        e('div', { className: 'hot-progress-fill', style: { width: `${pct}%` } })
      ),

      /* ---- SUB-NAVIGATION ---- */
      e('div', { className: 'hot-subnav', role: 'tablist', 'aria-label': 'Hotness Ranker views' },
        [
          ['judge', `Judge (${stats.unratedCount} left)`],
          ['board', `10→1 Board (${stats.ratedCount})`],
          ['duel', 'Tiebreak Duel'],
          ['roster', `Roster & Share (${poolList.length})`]
        ].map(([id, label]) =>
          e('button', {
            key: id,
            type: 'button',
            role: 'tab',
            'aria-selected': subView === id,
            className: 'hot-subtab' + (subView === id ? ' is-active' : ''),
            onClick: () => setSubView(id)
          }, label)
        ),
        e('button', {
          type: 'button',
          className: 'hot-add-trigger',
          onClick: () => { setAddOpen(v => !v); setAddQuery(''); }
        }, addOpen ? 'Close Add' : '+ Add Character')
      ),

      /* ---- EXPANDABLE ADD CHARACTER DRAWER ---- */
      addOpen && e('div', { className: 'hot-add-drawer' },
        e('div', { className: 'hot-add-head' },
          e('strong', null, 'Add Any One Piece Character to Your Hotness Ranker'),
          e('input', {
            type: 'search',
            value: addQuery,
            onChange: ev => setAddQuery(ev.target.value),
            placeholder: 'Search all 1,318+ characters by name, crew, or saga…',
            'aria-label': 'Search characters to add'
          })
        ),
        e('div', { className: 'hot-add-grid' },
          addCandidates.length === 0
            ? e('p', { className: 'hot-empty-note' }, 'No matching characters outside your current pool.')
            : addCandidates.map(ch =>
                e('button', {
                  key: ch.id,
                  type: 'button',
                  className: 'hot-add-chip',
                  onClick: () => {
                    setState(prev => addCustomCharacter(prev, ch.id));
                  }
                },
                  PortraitComponent && e(PortraitComponent, { char: ch, size: 36, rounded: 6 }),
                  e('span', { className: 'hot-add-chip-copy' },
                    e('b', null, ch.name),
                    e('small', null, ch.saga || ch.crew || '')
                  ),
                  e('span', { className: 'hot-add-plus' }, '+')
                )
              )
        )
      ),

      /* ================================================================
         1. JUDGE SPOTLIGHT VIEW (1–10 CARD BY CARD)
         ================================================================ */
      subView === 'judge' && e('div', { className: 'hot-judge-panel' },
        e('div', { className: 'hot-judge-toolbar' },
          e('div', { className: 'hot-filter-pills' },
            [
              ['all', `All (${poolList.length})`],
              ['canon', `Main Roster (${poolList.filter(x => !x.isExtra).length})`],
              ['extras', `Films / Specials / Extras (${poolList.filter(x => x.isExtra).length})`]
            ].map(([f, lbl]) =>
              e('button', {
                key: f,
                type: 'button',
                className: 'hot-pill-btn' + (queueFilter === f ? ' is-active' : ''),
                onClick: () => setQueueFilter(f)
              }, lbl)
            )
          ),
          e('div', { className: 'hot-toolbar-actions' },
            e('button', { type: 'button', className: 'hot-ghost-btn', onClick: handleShuffle, title: 'Shuffle remaining order (R)' }, 'Shuffle'),
            e('button', { type: 'button', className: 'hot-ghost-btn', onClick: handleResetOrder, title: 'Restore original list order' }, 'List Order'),
            e('button', { type: 'button', className: 'hot-ghost-btn', disabled: historyStack.length === 0, onClick: handleUndo, title: 'Undo last action (Z)' }, `Undo${historyStack.length ? ` (${historyStack.length})` : ''}`)
          )
        ),

        !currentEntry
          ? e('div', { className: 'hot-complete-card' },
              e('h3', null, 'All Characters in This Queue Are Rated!'),
              e('p', null, `You rated ${stats.ratedCount} of ${stats.totalCount} characters with an average score of ${stats.avgText} / 10.`),
              e('div', { className: 'hot-complete-actions' },
                e('button', { type: 'button', className: 'hot-primary-btn', onClick: () => setSubView('board') }, 'View 10→1 Board'),
                e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setSubView('duel') }, 'Run Tiebreak Duels'),
                e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setAddOpen(true) }, '+ Add More Characters')
              )
            )
          : e('div', { className: 'hot-spotlight-card', key: currentEntry.key },
              e('div', { className: 'hot-spotlight-top' },
                e('div', { className: 'hot-spotlight-portrait' },
                  renderEntryPortrait(currentEntry, 230, { rounded: 12, eager: true, contain: true })
                ),
                e('div', { className: 'hot-spotlight-meta' },
                  e('div', { className: 'hot-meta-badges' },
                    e('span', { className: 'hot-saga-badge', style: { background: (sagaColors && sagaColors[currentEntry.saga]) || '#2b596e' } }, currentEntry.saga),
                    currentEntry.isExtra && e('span', { className: 'hot-extra-badge' }, 'Bonus Entry'),
                    currentEntry.isCustom && e('span', { className: 'hot-custom-badge' }, 'Custom Added')
                  ),
                  e('h3', { className: 'hot-char-name' },
                    currentEntry.name,
                    currentEntry.alias && e('span', { className: 'hot-char-alias' }, ` (${currentEntry.alias})`)
                  ),
                  e('p', { className: 'hot-char-facts' },
                    [currentEntry.crew && currentEntry.crew !== '—' ? currentEntry.crew : null, currentEntry.race && currentEntry.race !== 'Unknown' ? currentEntry.race : null].filter(Boolean).join(' · ')
                  ),
                  currentEntry.role && e('p', { className: 'hot-char-role' }, currentEntry.role),

                  e('div', { className: 'hot-note-row' },
                    e('input', {
                      type: 'text',
                      value: noteDraft,
                      maxLength: 240,
                      onChange: ev => setNoteDraft(ev.target.value),
                      placeholder: 'Optional quick comment (saved when you pick 1–10)…',
                      'aria-label': 'Optional comment for this character'
                    })
                  ),

                  e('div', { className: 'hot-card-links' },
                    currentEntry.char && onOpenDossier && e('button', {
                      type: 'button',
                      className: 'hot-link-btn',
                      onClick: ev => onOpenDossier(currentEntry.char.id, ev)
                    }, 'Open Dossier'),
                    e('button', {
                      type: 'button',
                      className: 'hot-link-btn',
                      onClick: () => handleSkip(currentEntry.key),
                      title: 'Skip for now (S)'
                    }, 'Skip for now (S)'),
                    e('span', { className: 'hot-remaining-tag' }, `${unratedQueue.length} remaining in queue`)
                  )
                )
              ),

              /* Tactile 1–10 Number Bar */
              e('div', { className: 'hot-rating-dock' },
                e('div', { className: 'hot-rating-dock-head' },
                  e('span', null, 'Rate Hotness (1 = Lowest · 10 = Peak)'),
                  e('small', null, 'Keys: 1–9, 0 = 10 · S = Skip · Z = Undo')
                ),
                e('div', { className: 'hot-score-pad', role: 'group', 'aria-label': `Rate ${currentEntry.name} from 1 to 10` },
                  SCORES_ASC.map(s => {
                    const meta = SCORE_META[s];
                    return e('button', {
                      key: s,
                      type: 'button',
                      className: 'hot-score-btn' + (s === 10 ? ' is-peak' : ''),
                      style: { '--hot-bg': meta.bg, '--hot-fg': meta.text, '--hot-ring': meta.ring },
                      title: meta.title,
                      onClick: () => applyScore(currentEntry.key, s, null, noteDraft)
                    },
                      e('span', { className: 'hot-score-num' }, String(s)),
                      s === 10 && e('span', { className: 'hot-score-sub' }, 'PEAK'),
                      s === 1 && e('span', { className: 'hot-score-sub' }, 'LOW')
                    );
                  })
                )
              )
            ),

        /* Recent rating toast */
        lastPulse && poolMap[lastPulse.key] && e('div', { className: 'hot-last-rated', role: 'status' },
          e('span', null, `Scored `),
          e('strong', null, poolMap[lastPulse.key].name),
          e('span', null, ` → `),
          e('span', {
            className: 'hot-mini-badge',
            style: { background: SCORE_META[lastPulse.score].bg, color: SCORE_META[lastPulse.score].text }
          }, `${lastPulse.score} / 10`),
          e('button', { type: 'button', className: 'hot-inline-undo', onClick: handleUndo }, 'Undo')
        )
      ),

      /* ================================================================
         2. 10 → 1 BOARD VIEW (DRAG & DROP + TAP EDIT)
         ================================================================ */
      subView === 'board' && e('div', { className: 'hot-board-panel' },
        e('div', { className: 'hot-board-toolbar' },
          e('p', { className: 'hot-board-hint' }, 'Drag portraits between 10 and 1 (or within a row) to reorder. Click any portrait to re-score or edit note.'),
          e('div', { className: 'hot-toolbar-actions' },
            e('button', { type: 'button', className: 'hot-primary-btn', disabled: pngBusy || stats.ratedCount === 0, onClick: exportPngChart }, pngBusy ? 'Exporting…' : 'Download 10→1 PNG'),
            e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setUnrankedOpen(v => !v) }, unrankedOpen ? 'Hide Unranked' : `Unranked (${stats.unratedCount})`)
          )
        ),
        copyNotice && e('div', { className: 'hot-notice', role: 'status' }, copyNotice),

        e('div', { className: 'hot-tier-rows' },
          SCORES_DESC.map(score => {
            const meta = SCORE_META[score];
            const keys = getOrderedKeysInScore(state, score).filter(k => poolMap[k]);
            const isRowDrop = dropTarget && dropTarget.score === score && dropTarget.index === null;
            return e('div', {
              key: score,
              className: 'hot-tier-row' + (isRowDrop ? ' is-drop-active' : ''),
              onDragOver: ev => {
                ev.preventDefault();
                setDropTarget({ score, index: null });
              },
              onDragLeave: () => setDropTarget(prev => (prev && prev.score === score && prev.index === null ? null : prev)),
              onDrop: ev => {
                ev.preventDefault();
                const droppedKey = ev.dataTransfer.getData('text/plain') || (dragInfo && dragInfo.key);
                if (droppedKey && poolMap[droppedKey]) {
                  applyScore(droppedKey, score, null);
                }
                setDragInfo(null);
                setDropTarget(null);
              }
            },
              e('div', { className: 'hot-tier-label', style: { background: meta.bg, color: meta.text } },
                e('span', { className: 'hot-tier-num' }, String(score)),
                e('small', { className: 'hot-tier-count' }, `${keys.length}`)
              ),
              e('div', { className: 'hot-tier-tray' },
                keys.length === 0
                  ? e('span', { className: 'hot-tier-empty' }, `Drop characters here for ${score}/10`)
                  : keys.map((k, idx) => {
                      const entry = poolMap[k];
                      const isTileDrop = dropTarget && dropTarget.score === score && dropTarget.index === idx;
                      return e('button', {
                        key: k,
                        type: 'button',
                        draggable: true,
                        'data-hot-key': k,
                        className: 'hot-board-tile' + (isTileDrop ? ' is-insert-before' : ''),
                        title: `${entry.name} (${score}/10)${state.notes[k] ? ' — ' + state.notes[k] : ''}`,
                        onDragStart: ev => {
                          ev.dataTransfer.setData('text/plain', k);
                          ev.dataTransfer.effectAllowed = 'move';
                          setDragInfo({ key: k, fromScore: score });
                        },
                        onDragEnd: () => { setDragInfo(null); setDropTarget(null); },
                        onDragOver: ev => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          setDropTarget({ score, index: idx });
                        },
                        onDrop: ev => {
                          ev.preventDefault();
                          ev.stopPropagation();
                          const droppedKey = ev.dataTransfer.getData('text/plain') || (dragInfo && dragInfo.key);
                          if (droppedKey && poolMap[droppedKey] && droppedKey !== k) {
                            applyScore(droppedKey, score, idx);
                          }
                          setDragInfo(null);
                          setDropTarget(null);
                        },
                        onClick: () => setEditingKey(k)
                      },
                        renderEntryPortrait(entry, 74, { rounded: 6 }),
                        e('span', { className: 'hot-tile-name' }, entry.name),
                        idx < 3 && score === 10 && e('span', { className: 'hot-tile-rank' }, `#${idx + 1}`)
                      );
                    })
              )
            );
          })
        ),

        /* Unranked Pool Drawer */
        unrankedOpen && e('div', { className: 'hot-unranked-drawer' },
          e('div', { className: 'hot-unranked-head' },
            e('strong', null, `Unranked Pool (${unrankedPool.length})`),
            e('input', {
              type: 'search',
              value: unrankedQuery,
              onChange: ev => setUnrankedQuery(ev.target.value),
              placeholder: 'Filter unranked characters…',
              'aria-label': 'Filter unranked characters'
            })
          ),
          e('div', { className: 'hot-unranked-grid' },
            unrankedPool.map(entry =>
              e('button', {
                key: entry.key,
                type: 'button',
                draggable: true,
                className: 'hot-board-tile is-unranked',
                onDragStart: ev => {
                  ev.dataTransfer.setData('text/plain', entry.key);
                  setDragInfo({ key: entry.key, fromScore: null });
                },
                onDragEnd: () => { setDragInfo(null); setDropTarget(null); },
                onClick: () => setEditingKey(entry.key)
              },
                renderEntryPortrait(entry, 68, { rounded: 6 }),
                e('span', { className: 'hot-tile-name' }, entry.name)
              )
            )
          )
        )
      ),

      /* ================================================================
         3. TIEBREAK DUEL VIEW (ORDER WITHIN ANY 1–10 BUCKET)
         ================================================================ */
      subView === 'duel' && e('div', { className: 'hot-duel-panel' },
        !duelState
          ? e('div', { className: 'hot-duel-picker' },
              e('h3', null, 'Tiebreak Duel — Lock Exact Order Inside Any Score'),
              e('p', { className: 'hot-board-hint' }, 'Pick any score (10 down to 1) with 2 or more characters to duel them head-to-head and establish your exact #1, #2, #3 ranking inside that tier.'),
              e('div', { className: 'hot-duel-buckets' },
                SCORES_DESC.map(score => {
                  const meta = SCORE_META[score];
                  const count = getOrderedKeysInScore(state, score).filter(k => poolMap[k]).length;
                  return e('button', {
                    key: score,
                    type: 'button',
                    className: 'hot-duel-bucket-btn',
                    disabled: count < 2,
                    onClick: () => startDuel(score)
                  },
                    e('span', { className: 'hot-mini-badge', style: { background: meta.bg, color: meta.text } }, `${score} / 10`),
                    e('span', { className: 'hot-duel-bucket-count' }, count >= 2 ? `Duel ${count} characters` : `${count} rated`)
                  );
                })
              )
            )
          : (() => {
              const leftEntry = poolMap[duelState.placed[duelState.mid]];
              const rightEntry = poolMap[duelState.candidate];
              if (!leftEntry || !rightEntry) return null;
              return e('div', { className: 'hot-duel-stage' },
                e('div', { className: 'hot-duel-head' },
                  e('h3', null, `Who ranks higher in ${duelState.score} / 10?`),
                  e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setDuelState(null) }, 'Stop Duel')
                ),
                e('p', { className: 'hot-duel-meta' },
                  `Placed ${duelState.placed.length} of ${duelState.placed.length + duelState.pending.length} · Keyboard: ← / 1 (Left) or → / 2 (Right)`
                ),
                e('div', { className: 'hot-duel-pair' },
                  [
                    { entry: leftEntry, side: 'placed', cta: 'Pick Left (← / 1)' },
                    { entry: rightEntry, side: 'candidate', cta: 'Pick Right (→ / 2)' }
                  ].map(({ entry, side, cta }) =>
                    e('button', {
                      key: entry.key,
                      type: 'button',
                      className: 'hot-duel-card',
                      onClick: () => pickDuelWinner(side)
                    },
                      renderEntryPortrait(entry, 190, { rounded: 10, eager: true, contain: true }),
                      e('span', { className: 'hot-saga-badge', style: { background: (sagaColors && sagaColors[entry.saga]) || '#2b596e' } }, entry.saga),
                      e('h4', null, entry.name),
                      entry.role && e('p', { className: 'hot-duel-role' }, entry.role),
                      e('span', { className: 'hot-duel-cta' }, cta)
                    )
                  )
                )
              );
            })()
      ),

      /* ================================================================
         4. ROSTER & SHARE VIEW
         ================================================================ */
      subView === 'roster' && e('div', { className: 'hot-roster-panel' },
        e('div', { className: 'hot-roster-controls' },
          e('input', {
            type: 'search',
            value: rosterQuery,
            onChange: ev => setRosterQuery(ev.target.value),
            placeholder: 'Search all baseline & added characters…',
            'aria-label': 'Search hotness roster'
          }),
          e('select', {
            value: rosterScoreFilter,
            onChange: ev => setRosterScoreFilter(ev.target.value),
            'aria-label': 'Filter by score'
          },
            e('option', { value: 'all' }, `All (${poolList.length})`),
            e('option', { value: 'rated' }, `Rated (${stats.ratedCount})`),
            e('option', { value: 'unrated' }, `Unrated (${stats.unratedCount})`),
            e('option', { value: 'extras' }, `Films / Specials / Extras (${poolList.filter(x => x.isExtra).length})`),
            state.customCharIds.length > 0 && e('option', { value: 'custom' }, `Custom Added (${state.customCharIds.length})`),
            SCORES_DESC.map(s => e('option', { key: s, value: String(s) }, `Score ${s} / 10 (${stats.counts[s] || 0})`))
          )
        ),

        e('div', { className: 'hot-roster-list' },
          filteredRoster.map(entry => {
            const currentScore = state.ratings[entry.key] || null;
            return e('div', { key: entry.key, className: 'hot-roster-row', 'data-hot-key': entry.key },
              e('button', {
                type: 'button',
                className: 'hot-roster-identity',
                onClick: () => setEditingKey(entry.key)
              },
                renderEntryPortrait(entry, 52, { rounded: 6 }),
                e('div', { className: 'hot-roster-copy' },
                  e('strong', null, entry.name, entry.alias ? ` (${entry.alias})` : ''),
                  e('small', null, `${entry.saga}${entry.crew && entry.crew !== '—' ? ' · ' + entry.crew : ''}`)
                )
              ),
              e('div', { className: 'hot-inline-scores', role: 'group', 'aria-label': `Rate ${entry.name}` },
                SCORES_ASC.map(s => {
                  const active = currentScore === s;
                  const meta = SCORE_META[s];
                  return e('button', {
                    key: s,
                    type: 'button',
                    className: 'hot-inline-num' + (active ? ' is-selected' : ''),
                    style: active ? { background: meta.bg, color: meta.text, borderColor: meta.ring } : undefined,
                    onClick: () => applyScore(entry.key, active ? null : s)
                  }, String(s));
                }),
                entry.isCustom && e('button', {
                  type: 'button',
                  className: 'hot-remove-custom',
                  title: 'Remove custom character from Hotness Ranker',
                  onClick: () => setState(prev => removeCustomCharacter(prev, entry.charId))
                }, '✕')
              )
            );
          })
        ),

        /* Share & Backup Box */
        e('div', { className: 'hot-share-box' },
          e('h3', null, 'Share & Backup Your 1–10 Hotness List'),
          e('textarea', { readOnly: true, rows: 12, value: summaryText, 'aria-label': 'Hotness ranking summary' }),
          e('div', { className: 'hot-share-actions' },
            e('button', {
              type: 'button',
              className: 'hot-primary-btn',
              onClick: async () => {
                try {
                  await navigator.clipboard.writeText(summaryText);
                  setCopyNotice('Copied 1–10 Hotness summary to clipboard!');
                } catch {
                  setCopyNotice('Select and copy the text box above.');
                }
              }
            }, 'Copy Text Summary'),
            e('button', {
              type: 'button',
              className: 'hot-ghost-btn',
              disabled: pngBusy || stats.ratedCount === 0,
              onClick: exportPngChart
            }, pngBusy ? 'Exporting…' : 'Download 10→1 PNG'),
            e('button', {
              type: 'button',
              className: 'hot-ghost-btn',
              onClick: () => {
                const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `one-piece-hotness-backup-${new Date().toISOString().slice(0, 10)}.json`;
                document.body.appendChild(a);
                a.click();
                a.remove();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
                setCopyNotice('Exported Hotness JSON backup.');
              }
            }, 'Export JSON'),
            e('button', {
              type: 'button',
              className: 'hot-ghost-btn',
              onClick: () => importInputRef.current && importInputRef.current.click()
            }, 'Import JSON'),
            e('input', {
              ref: importInputRef,
              type: 'file',
              accept: '.json,application/json',
              style: { display: 'none' },
              onChange: async ev => {
                const file = ev.target.files && ev.target.files[0];
                if (!file) return;
                try {
                  const text = await file.text();
                  const parsed = validate(JSON.parse(text));
                  setState(parsed);
                  setCopyNotice(`Imported ${Object.keys(parsed.ratings).length} ratings!`);
                } catch {
                  setCopyNotice('Could not read that JSON file.');
                }
                ev.target.value = '';
              }
            }),
            e('button', {
              type: 'button',
              className: 'hot-danger-btn',
              onClick: () => {
                if (global.confirm('Clear all your 1–10 Hotness ratings? Your main One Piece character tier list will NOT be affected.')) {
                  setState(makeEmptyState());
                  setHistoryStack([]);
                  setCopyNotice('Hotness ratings cleared.');
                }
              }
            }, 'Reset Hotness List')
          ),
          copyNotice && e('p', { className: 'hot-notice', role: 'status' }, copyNotice)
        )
      ),

      /* ================================================================
         QUICK EDIT / RE-SCORE MODAL
         ================================================================ */
      editingEntry && e('div', { className: 'hot-modal-bg', role: 'dialog', 'aria-modal': 'true', onClick: () => setEditingKey(null) },
        e('div', { className: 'hot-modal', onClick: ev => ev.stopPropagation() },
          e('div', { className: 'hot-modal-head' },
            renderEntryPortrait(editingEntry, 84, { rounded: 8, eager: true, contain: true }),
            e('div', { className: 'hot-modal-title' },
              e('small', null, `${editingEntry.saga}${editingEntry.crew && editingEntry.crew !== '—' ? ' · ' + editingEntry.crew : ''}`),
              e('h3', null, editingEntry.name),
              editingEntry.role && e('p', null, editingEntry.role)
            ),
            e('button', { type: 'button', className: 'hot-modal-close', 'aria-label': 'Close', onClick: () => setEditingKey(null) }, '✕')
          ),
          e('div', { className: 'hot-modal-note' },
            e('label', { htmlFor: 'hot-modal-note-input' }, 'Note'),
            e('input', {
              id: 'hot-modal-note-input',
              type: 'text',
              maxLength: 240,
              value: state.notes[editingEntry.key] || '',
              placeholder: 'Add a short note…',
              onChange: ev => {
                const val = ev.target.value;
                setState(prev => {
                  const nextNotes = { ...prev.notes };
                  if (val.trim()) nextNotes[editingEntry.key] = val;
                  else delete nextNotes[editingEntry.key];
                  return { ...prev, notes: nextNotes };
                });
              }
            })
          ),
          e('div', { className: 'hot-score-pad is-modal' },
            SCORES_ASC.map(s => {
              const meta = SCORE_META[s];
              const active = state.ratings[editingEntry.key] === s;
              return e('button', {
                key: s,
                type: 'button',
                className: 'hot-score-btn' + (active ? ' is-current' : ''),
                style: { '--hot-bg': meta.bg, '--hot-fg': meta.text, '--hot-ring': meta.ring },
                onClick: () => { applyScore(editingEntry.key, s); setEditingKey(null); }
              }, e('span', { className: 'hot-score-num' }, String(s)));
            })
          ),
          e('div', { className: 'hot-modal-foot' },
            editingEntry.char && onOpenDossier && e('button', {
              type: 'button',
              className: 'hot-ghost-btn',
              onClick: ev => { const cid = editingEntry.char.id; setEditingKey(null); onOpenDossier(cid, ev); }
            }, 'Open Character Dossier'),
            state.ratings[editingEntry.key] && e('button', {
              type: 'button',
              className: 'hot-danger-btn',
              onClick: () => { applyScore(editingEntry.key, null); setEditingKey(null); }
            }, 'Return to Unranked'),
            editingEntry.isCustom && e('button', {
              type: 'button',
              className: 'hot-danger-btn',
              onClick: () => { setState(prev => removeCustomCharacter(prev, editingEntry.charId)); setEditingKey(null); }
            }, 'Remove from Pool')
          )
        )
      )
    );
  }

  global.HotnessRanker = Object.freeze({
    STORAGE_KEY,
    SCORES_DESC,
    SCORES_ASC,
    SCORE_META,
    BASELINE,
    BASELINE_BY_KEY,
    makeEmptyState,
    validate,
    setScore,
    skipEntry,
    addCustomCharacter,
    removeCustomCharacter,
    getOrderedKeysInScore,
    computeStats,
    resolvePool,
    formatSummaryText,
    loadState,
    saveState,
    View: HotnessRankerView
  });
})(typeof window !== 'undefined' ? window : globalThis);
