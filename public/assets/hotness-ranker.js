/* One Piece Hotness Ranker (1–10 Scale)
   - Dedicated website section (#hotness) with independent storage (op-hotness-ranker-v1)
   - 116-character baseline (98 linked to main One Piece Ranker roster + 18 bundled film/filler/prototype/Elbaph portraits)
   - Expandable: add any character from the full 1,318+ roster at any time
   - 16 Interactive Badges: track live progress, click to inspect/filter/jump to missing characters, pin up to 3 badges
   - Rich Sharing: compact shareable URL (#hotness?share=...) with live Friend Taste Compatibility Compare,
     1200×675 Social Scorecard PNG, Full 10→1 Tier Chart PNG, Discord Post Copy, and JSON Backup/Restore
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
  const BASELINE_INDEX_BY_KEY = Object.freeze(Object.fromEntries(BASELINE.map((b, i) => [b.key, i])));
  const BASELINE_CHAR_ID_SET = new Set(BASELINE.filter(b => b.charId !== null).map(b => b.charId));

  // ---- INTERACTIVE BADGE DEFINITIONS (16) ----
  const KUJA_KEYS = ['c:256', 'c:261', 'c:266', 'c:622', 'c:262', 'c:627', 'c:623', 'c:264', 'c:628'];
  const CHARLOTTE_KEYS = ['c:651', 'c:656', 'c:654', 'c:544', 'c:975', 'c:978', 'c:979', 'c:976', 'c:977', 'c:372', 'c:652', 'c:549', 'c:855', 'c:971', 'c:969', 'c:650', 'c:557'];
  const MERMAID_KEYS = ['c:347', 'c:355', 'c:760', 'c:1172', 'c:1169', 'c:1045', 'hot:luca', 'c:236', 'c:1161', 'hot:sora-mermaid', 'c:1042', 'c:1168', 'c:352', 'c:1038'];
  const EXTRA_KEYS = BASELINE.filter(b => b.isExtra).map(b => b.key);

  const BADGES = Object.freeze([
    {
      id: 'first-spark',
      icon: '💘',
      title: 'Heart-Eyes Initiate',
      tier: 'bronze',
      goal: 'Rate your first character on the 1–10 scale.',
      evaluate: (state, poolList) => {
        const rated = Object.keys(state.ratings || {});
        return {
          earned: rated.length >= 1,
          current: Math.min(rated.length, 1),
          target: 1,
          matchingKeys: rated.slice(0, 6),
          missingKeys: rated.length >= 1 ? [] : poolList.slice(0, 8).map(x => x.key)
        };
      }
    },
    {
      id: 'all-blue',
      icon: '🌊',
      title: "Sanji's All Blue",
      tier: 'bronze',
      goal: 'Rate at least 15 characters.',
      evaluate: (state, poolList) => {
        const rated = Object.keys(state.ratings || {});
        return {
          earned: rated.length >= 15,
          current: Math.min(rated.length, 15),
          target: 15,
          matchingKeys: rated.slice(0, 12),
          missingKeys: poolList.filter(x => !state.ratings[x.key]).slice(0, 15).map(x => x.key)
        };
      }
    },
    {
      id: 'connoisseur',
      icon: '🧭',
      title: 'Grand Line Connoisseur',
      tier: 'silver',
      goal: 'Rate at least 50 characters.',
      evaluate: (state, poolList) => {
        const rated = Object.keys(state.ratings || {});
        return {
          earned: rated.length >= 50,
          current: Math.min(rated.length, 50),
          target: 50,
          matchingKeys: rated.slice(0, 12),
          missingKeys: poolList.filter(x => !state.ratings[x.key]).slice(0, 20).map(x => x.key)
        };
      }
    },
    {
      id: 'master-116',
      icon: '👑',
      title: 'Master of the 116',
      tier: 'crimson',
      goal: 'Rate every single one of the 116 baseline characters.',
      evaluate: (state) => {
        const ratedBase = BASELINE.filter(b => isValidScore(state.ratings[b.key])).map(b => b.key);
        const missingBase = BASELINE.filter(b => !isValidScore(state.ratings[b.key])).map(b => b.key);
        return {
          earned: ratedBase.length >= BASELINE.length,
          current: ratedBase.length,
          target: BASELINE.length,
          matchingKeys: ratedBase.slice(0, 12),
          missingKeys: missingBase
        };
      }
    },
    {
      id: 'mero-victim',
      icon: '🐍',
      title: 'Mero Mero Victim',
      tier: 'crimson',
      goal: 'Give Boa Hancock a perfect 10 / 10.',
      evaluate: (state) => {
        const sc = state.ratings['c:256'] || 0;
        return {
          earned: sc === 10,
          current: sc === 10 ? 1 : 0,
          target: 1,
          matchingKeys: sc === 10 ? ['c:256'] : [],
          missingKeys: sc === 10 ? [] : ['c:256']
        };
      }
    },
    {
      id: 'navigators-devotee',
      icon: '🍊',
      title: "Navigator's Devotee",
      tier: 'gold',
      goal: 'Give Nami a perfect 10 / 10.',
      evaluate: (state) => {
        const sc = state.ratings['c:24'] || 0;
        return {
          earned: sc === 10,
          current: sc === 10 ? 1 : 0,
          target: 1,
          matchingKeys: sc === 10 ? ['c:24'] : [],
          missingKeys: sc === 10 ? [] : ['c:24']
        };
      }
    },
    {
      id: 'ohara-scholar',
      icon: '🌸',
      title: 'Ohara Scholar',
      tier: 'gold',
      goal: 'Give Nico Robin a perfect 10 / 10.',
      evaluate: (state) => {
        const sc = state.ratings['c:93'] || 0;
        return {
          earned: sc === 10,
          current: sc === 10 ? 1 : 0,
          target: 1,
          matchingKeys: sc === 10 ? ['c:93'] : [],
          missingKeys: sc === 10 ? [] : ['c:93']
        };
      }
    },
    {
      id: 'kuja-royalty',
      icon: '🏹',
      title: 'Amazon Lily Royalty',
      tier: 'gold',
      goal: 'Rate 5+ Kuja warriors at 7 / 10 or higher.',
      evaluate: (state) => {
        const hits = KUJA_KEYS.filter(k => (state.ratings[k] || 0) >= 7);
        const missing = KUJA_KEYS.filter(k => !state.ratings[k]);
        return {
          earned: hits.length >= 5,
          current: Math.min(hits.length, 5),
          target: 5,
          matchingKeys: hits,
          missingKeys: missing
        };
      }
    },
    {
      id: 'totto-sweet',
      icon: '🍰',
      title: 'Totto Land Sweet Tooth',
      tier: 'silver',
      goal: 'Rate 6+ daughters of the Charlotte Family.',
      evaluate: (state) => {
        const hits = CHARLOTTE_KEYS.filter(k => isValidScore(state.ratings[k]));
        const missing = CHARLOTTE_KEYS.filter(k => !isValidScore(state.ratings[k]));
        return {
          earned: hits.length >= 6,
          current: Math.min(hits.length, 6),
          target: 6,
          matchingKeys: hits,
          missingKeys: missing
        };
      }
    },
    {
      id: 'mermaid-cove',
      icon: '🧜‍♀️',
      title: 'Mermaid Cove Regular',
      tier: 'silver',
      goal: 'Rate 5+ Fish-Man Island mermaids.',
      evaluate: (state) => {
        const hits = MERMAID_KEYS.filter(k => isValidScore(state.ratings[k]));
        const missing = MERMAID_KEYS.filter(k => !isValidScore(state.ratings[k]));
        return {
          earned: hits.length >= 5,
          current: Math.min(hits.length, 5),
          target: 5,
          matchingKeys: hits,
          missingKeys: missing
        };
      }
    },
    {
      id: 'film-explorer',
      icon: '🎬',
      title: 'Beyond the Manga',
      tier: 'silver',
      goal: 'Rate 5+ Film, Filler, Prototype, or Elbaph bonus entries.',
      evaluate: (state) => {
        const hits = EXTRA_KEYS.filter(k => isValidScore(state.ratings[k]));
        const missing = EXTRA_KEYS.filter(k => !isValidScore(state.ratings[k]));
        return {
          earned: hits.length >= 5,
          current: Math.min(hits.length, 5),
          target: 5,
          matchingKeys: hits,
          missingKeys: missing
        };
      }
    },
    {
      id: 'full-spectrum',
      icon: '🌈',
      title: 'Full Spectrum Judge',
      tier: 'gold',
      goal: 'Use every single number from 1 through 10 at least once.',
      evaluate: (state, poolList, poolMap, stats) => {
        const used = SCORES_ASC.filter(s => (stats.counts[s] || 0) > 0);
        return {
          earned: used.length === 10,
          current: used.length,
          target: 10,
          matchingKeys: SCORES_DESC.map(s => getOrderedKeysInScore(state, s)[0]).filter(Boolean),
          missingKeys: poolList.filter(x => !state.ratings[x.key]).slice(0, 10).map(x => x.key)
        };
      }
    },
    {
      id: 'strict-critic',
      icon: '⚖️',
      title: 'Harsh Marine Critic',
      tier: 'silver',
      goal: 'Rate 15+ characters with an average score of 5.5 or lower.',
      evaluate: (state, poolList, poolMap, stats) => {
        const earned = stats.ratedCount >= 15 && stats.avg <= 5.5;
        return {
          earned,
          current: earned ? 15 : Math.min(stats.ratedCount, 15),
          target: 15,
          matchingKeys: Object.entries(state.ratings).filter(([, v]) => v <= 5).map(([k]) => k).slice(0, 10),
          missingKeys: []
        };
      }
    },
    {
      id: 'hopeless-simp',
      icon: '🔥',
      title: 'Sanji Mode: Down Bad',
      tier: 'crimson',
      goal: 'Rate 15+ characters with an average score of 8.0 or higher.',
      evaluate: (state, poolList, poolMap, stats) => {
        const earned = stats.ratedCount >= 15 && stats.avg >= 8.0;
        return {
          earned,
          current: earned ? 15 : Math.min(stats.ratedCount, 15),
          target: 15,
          matchingKeys: Object.entries(state.ratings).filter(([, v]) => v >= 8).map(([k]) => k).slice(0, 10),
          missingKeys: []
        };
      }
    },
    {
      id: 'duelist',
      icon: '⚔️',
      title: 'Tiebreak Duelist',
      tier: 'gold',
      goal: 'Finish a Tiebreak Duel to settle exact order inside a score.',
      evaluate: (state) => {
        const n = Number(state.duelsCompleted) || 0;
        return {
          earned: n >= 1,
          current: Math.min(n, 1),
          target: 1,
          matchingKeys: [],
          missingKeys: []
        };
      }
    },
    {
      id: 'wildcard',
      icon: '🃏',
      title: 'Off-Script Wildcard',
      tier: 'bronze',
      goal: 'Add any extra character from the 1,318+ roster and rate them.',
      evaluate: (state) => {
        const customRated = (state.customCharIds || []).map(id => `c:${id}`).filter(k => isValidScore(state.ratings[k]));
        return {
          earned: customRated.length >= 1,
          current: Math.min(customRated.length, 1),
          target: 1,
          matchingKeys: customRated,
          missingKeys: (state.customCharIds || []).map(id => `c:${id}`).filter(k => !isValidScore(state.ratings[k]))
        };
      }
    }
  ]);

  const BADGE_BY_ID = Object.freeze(Object.fromEntries(BADGES.map(b => [b.id, b])));

  function evaluateBadges(state, poolList, poolMap) {
    const stats = computeStats(state, poolList.length);
    return BADGES.map(b => {
      const res = b.evaluate(state, poolList, poolMap, stats);
      const progressPct = res.target > 0 ? Math.min(100, Math.round((res.current / res.target) * 100)) : 0;
      return {
        ...b,
        ...res,
        progressPct
      };
    });
  }

  function makeEmptyState() {
    const orders = {};
    for (const s of SCORES_DESC) orders[String(s)] = [];
    return {
      schemaVersion: 1,
      ratings: {},
      orders,
      skipped: [],
      customCharIds: [],
      notes: {},
      pinnedBadges: [],
      duelsCompleted: 0,
      captainName: ''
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

    const pinnedBadges = [];
    if (Array.isArray(raw.pinnedBadges)) {
      for (const id of raw.pinnedBadges) {
        if (typeof id === 'string' && BADGE_BY_ID[id] && !pinnedBadges.includes(id) && pinnedBadges.length < 3) {
          pinnedBadges.push(id);
        }
      }
    }

    const duelsCompleted = Number.isInteger(Number(raw.duelsCompleted)) && Number(raw.duelsCompleted) > 0
      ? Math.min(9999, Number(raw.duelsCompleted))
      : 0;

    const captainName = typeof raw.captainName === 'string'
      ? raw.captainName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 32)
      : '';

    return {
      schemaVersion: 1,
      ratings,
      orders,
      skipped,
      customCharIds: [...customSet],
      notes,
      pinnedBadges,
      duelsCompleted,
      captainName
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

  function togglePinBadge(state, badgeId) {
    if (!BADGE_BY_ID[badgeId]) return state;
    const current = Array.isArray(state.pinnedBadges) ? state.pinnedBadges : [];
    if (current.includes(badgeId)) {
      return { ...state, pinnedBadges: current.filter(id => id !== badgeId) };
    }
    const next = [...current, badgeId].slice(-3);
    return { ...state, pinnedBadges: next };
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

  function getRankedKeys(state) {
    const out = [];
    for (const s of SCORES_DESC) {
      for (const k of getOrderedKeysInScore(state, s)) {
        out.push({ key: k, score: s });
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

  // ---- COMPACT URL SHARE CODEC (#hotness?share=...) ----
  function toBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(token) {
    const pad = token.length % 4 === 0 ? '' : '='.repeat(4 - (token.length % 4));
    const bin = atob(token.replace(/-/g, '+').replace(/_/g, '/') + pad);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  // Encodes state compactly:
  // b = 116-char string ('0' unrated, '1'..'9', 'A'=10) for baseline entries
  // t = top-12 ordered keys (baseline index as int or custom 'c:ID') to preserve #1-#12 tiebreak order
  // x = array of [charId, score] for custom-added characters
  // p = pinned badge ids (<=3), n = display name
  function encodeShareCode(state, displayName = '') {
    const chars = [];
    for (let i = 0; i < BASELINE.length; i++) {
      const sc = state.ratings[BASELINE[i].key];
      chars.push(sc === 10 ? 'A' : (sc >= 1 && sc <= 9 ? String(sc) : '0'));
    }
    const ranked = getRankedKeys(state).slice(0, 18).map(({ key }) => {
      const bIdx = BASELINE_INDEX_BY_KEY[key];
      return bIdx !== undefined ? bIdx : key;
    });
    const customPairs = [];
    for (const cid of state.customCharIds || []) {
      const sc = state.ratings[`c:${cid}`];
      if (isValidScore(sc)) customPairs.push([cid, sc]);
    }
    const name = String(displayName || state.captainName || '').trim().slice(0, 32);
    const payload = {
      v: 1,
      ...(name ? { n: name } : {}),
      b: chars.join(''),
      ...(ranked.length ? { t: ranked } : {}),
      ...(customPairs.length ? { x: customPairs } : {}),
      ...(state.pinnedBadges?.length ? { p: state.pinnedBadges.slice(0, 3) } : {})
    };
    return toBase64Url(JSON.stringify(payload));
  }

  function decodeShareCode(code) {
    if (typeof code !== 'string' || !code.trim() || code.length > 4000) return null;
    try {
      const parsed = JSON.parse(fromBase64Url(code.trim()));
      if (!parsed || parsed.v !== 1 || typeof parsed.b !== 'string' || parsed.b.length !== BASELINE.length) return null;
      const ratings = {};
      const customCharIds = [];
      for (let i = 0; i < BASELINE.length; i++) {
        const ch = parsed.b[i];
        const sc = ch === 'A' ? 10 : (ch >= '1' && ch <= '9' ? Number(ch) : 0);
        if (sc >= 1 && sc <= 10) {
          ratings[BASELINE[i].key] = sc;
        }
      }
      if (Array.isArray(parsed.x)) {
        for (const pair of parsed.x.slice(0, 120)) {
          if (!Array.isArray(pair) || pair.length !== 2) continue;
          const cid = Number(pair[0]);
          const sc = Number(pair[1]);
          if (Number.isInteger(cid) && cid >= 0 && isValidScore(sc)) {
            if (!BASELINE_CHAR_ID_SET.has(cid)) customCharIds.push(cid);
            ratings[`c:${cid}`] = sc;
          }
        }
      }
      const orders = {};
      for (const s of SCORES_DESC) orders[String(s)] = [];
      if (Array.isArray(parsed.t)) {
        for (const item of parsed.t) {
          const key = typeof item === 'number' && BASELINE[item] ? BASELINE[item].key : (typeof item === 'string' ? item : null);
          if (key && ratings[key]) {
            const sk = String(ratings[key]);
            if (!orders[sk].includes(key)) orders[sk].push(key);
          }
        }
      }
      const validated = validate({
        ratings,
        orders,
        customCharIds,
        pinnedBadges: Array.isArray(parsed.p) ? parsed.p : [],
        captainName: typeof parsed.n === 'string' ? parsed.n : ''
      });
      return {
        captainName: validated.captainName || 'Fellow Pirate',
        state: validated
      };
    } catch {
      return null;
    }
  }

  function compareHotnessLists(myState, friendState, poolMap) {
    const shared = [];
    for (const [key, fScore] of Object.entries(friendState.ratings || {})) {
      const mScore = myState.ratings && myState.ratings[key];
      if (isValidScore(mScore) && isValidScore(fScore) && poolMap[key]) {
        const diff = Math.abs(mScore - fScore);
        shared.push({
          key,
          entry: poolMap[key],
          myScore: mScore,
          friendScore: fScore,
          diff
        });
      }
    }
    if (!shared.length) {
      return {
        sharedCount: 0,
        compatibilityPct: null,
        verdictLabel: 'Rate some of the same characters to unlock your Taste Compatibility %!',
        agreements: [],
        clashes: []
      };
    }
    const meanDiff = shared.reduce((acc, x) => acc + x.diff, 0) / shared.length;
    const compatibilityPct = Math.max(0, Math.min(100, Math.round((1 - meanDiff / 9) * 100)));
    const verdictLabel = compatibilityPct >= 90
      ? 'Grand Line Soulmates'
      : compatibilityPct >= 78
        ? 'Same Pirate Crew'
        : compatibilityPct >= 62
          ? 'Allied Fleet'
          : compatibilityPct >= 45
            ? 'Rival Captains'
            : 'Absolute Civil War';

    const agreements = [...shared]
      .sort((a, b) => (a.diff - b.diff) || ((b.myScore + b.friendScore) - (a.myScore + a.friendScore)))
      .slice(0, 5);
    const clashes = [...shared]
      .filter(x => x.diff >= 2)
      .sort((a, b) => b.diff - a.diff)
      .slice(0, 5);

    return {
      sharedCount: shared.length,
      compatibilityPct,
      verdictLabel,
      agreements,
      clashes
    };
  }

  function computeBreakdownAnalytics(state, poolMap, poolList) {
    const stats = computeStats(state, poolList.length);
    const vals = Object.values(state.ratings || {}).filter(isValidScore).sort((a, b) => a - b);
    let median = null;
    if (vals.length > 0) {
      const mid = Math.floor(vals.length / 2);
      median = vals.length % 2 === 1 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
    }
    const medianText = median === null ? '—' : (Number.isInteger(median) ? String(median) : median.toFixed(1));

    // Judge archetype based on rating profile
    let archetype = 'GRAND LINE EXPLORER';
    if (stats.ratedCount >= BASELINE.length) archetype = 'MASTER OF THE 116';
    else if (stats.ratedCount >= 10 && stats.avg >= 8.2) archetype = 'SANJI MODE · DOWN BAD';
    else if (stats.ratedCount >= 10 && stats.avg <= 5.4) archetype = 'HARSH MARINE CRITIC';
    else if (SCORES_ASC.every(s => (stats.counts[s] || 0) > 0)) archetype = 'FULL SPECTRUM JUDGE';
    else if ((stats.counts[10] || 0) >= 8) archetype = 'CROWN COLLECTOR';
    else if (stats.ratedCount >= 25) archetype = 'GRAND LINE CONNOISSEUR';
    else if (stats.ratedCount >= 5) archetype = 'GRAND LINE JUDGE';

    // Saga average breakdown
    const sagaMap = Object.create(null);
    for (const [k, sc] of Object.entries(state.ratings || {})) {
      if (!isValidScore(sc) || !poolMap[k]) continue;
      const saga = poolMap[k].saga || 'One Piece';
      if (!sagaMap[saga]) sagaMap[saga] = { saga, sum: 0, count: 0 };
      sagaMap[saga].sum += sc;
      sagaMap[saga].count += 1;
    }
    const sagaAverages = Object.values(sagaMap)
      .map(x => ({ saga: x.saga, count: x.count, avg: x.sum / x.count, avgText: (x.sum / x.count).toFixed(2) }))
      .sort((a, b) => (b.avg - a.avg) || (b.count - a.count))
      .slice(0, 4);

    const ranked = getRankedKeys(state).filter(r => poolMap[r.key]);
    const topPicks = ranked.slice(0, 5);
    const bottomPicks = ranked.length > 5
      ? [...ranked].reverse().slice(0, 3)
      : ranked.length > 1
        ? [...ranked].reverse().slice(0, Math.min(3, ranked.length - 1))
        : [];

    const tierRows = SCORES_DESC.map(score => {
      const keys = getOrderedKeysInScore(state, score).filter(k => poolMap[k]);
      return {
        score,
        meta: SCORE_META[score],
        entries: keys.map(k => poolMap[k]),
        pct: stats.ratedCount > 0 ? Math.round((keys.length / stats.ratedCount) * 100) : 0
      };
    }).filter(r => r.entries.length > 0);

    return {
      stats,
      median,
      medianText,
      archetype,
      sagaAverages,
      topPicks,
      bottomPicks,
      tierRows
    };
  }

  function getDefaultCaptainName() {
    try {
      const communityName = global.localStorage && global.localStorage.getItem('op-community-display-name-v1');
      if (communityName && communityName.trim()) return communityName.trim().slice(0, 32);
    } catch { /* ignore */ }
    return '';
  }

  function loadState() {
    try {
      const raw = global.localStorage && global.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const empty = makeEmptyState();
        empty.captainName = getDefaultCaptainName();
        return empty;
      }
      const parsed = validate(JSON.parse(raw));
      if (!parsed.captainName) parsed.captainName = getDefaultCaptainName();
      return parsed;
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
    const who = state.captainName ? `${state.captainName}'s ` : '';
    const pinnedLabels = (state.pinnedBadges || [])
      .map(id => BADGE_BY_ID[id])
      .filter(Boolean)
      .map(b => `${b.icon} ${b.title}`);
    const lines = [
      `${who}One Piece Hotness Ranker (1–10 Scale)`,
      `Rated: ${stats.ratedCount} / ${stats.totalCount} · Average: ${stats.avgText} / 10`,
      ...(pinnedLabels.length ? [`Badges: ${pinnedLabels.join(' · ')}`] : []),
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

  function formatDiscordPost(state, poolMap, poolSize, shareUrl = '') {
    const stats = computeStats(state, poolSize);
    const who = state.captainName ? `**${state.captainName}'s** ` : '';
    const pinnedLabels = (state.pinnedBadges || [])
      .map(id => BADGE_BY_ID[id])
      .filter(Boolean)
      .map(b => `${b.icon} ${b.title}`);
    const ranked = getRankedKeys(state).filter(r => poolMap[r.key]);
    const top10 = ranked.slice(0, 10);
    const lines = [
      `🔥 ${who}One Piece Hotness Ranker (**1–10 Scale**) 🔥`,
      `> **Rated:** ${stats.ratedCount}/${stats.totalCount} · **Avg:** ${stats.avgText}/10 · **10/10s:** ${stats.counts[10] || 0}`,
      ...(pinnedLabels.length ? [`> **Badges:** ${pinnedLabels.join(' • ')}`] : []),
      ''
    ];
    if (top10.length) {
      lines.push('**Top Picks:**');
      top10.forEach((r, idx) => {
        const medal = idx === 0 ? '👑' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
        lines.push(`${medal} **${poolMap[r.key].name}** — \`${r.score}/10\``);
      });
    } else {
      lines.push('_No ratings yet — jump in and rank all 116!_');
    }
    if (shareUrl) {
      lines.push('', `🔗 **Compare your taste with mine:** ${shareUrl}`);
    }
    return lines.join('\n');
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

  function readShareParamFromHash() {
    try {
      const hash = global.location && typeof global.location.hash === 'string' ? global.location.hash : '';
      const qIdx = hash.indexOf('?');
      if (qIdx < 0) return null;
      const params = new URLSearchParams(hash.slice(qIdx + 1));
      const code = params.get('share');
      return code ? decodeShareCode(code) : null;
    } catch {
      return null;
    }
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
    const [subView, setSubView] = useState('judge'); // 'judge' | 'board' | 'duel' | 'badges' | 'roster'
    const [queueOrder, setQueueOrder] = useState(() => BASELINE.map(b => b.key));
    const [queueFilter, setQueueFilter] = useState('all'); // 'all' | 'canon' | 'extras'
    const [badgeFocus, setBadgeFocus] = useState(null); // { badgeId, title, keys: Set }
    const [historyStack, setHistoryStack] = useState([]);
    const [lastPulse, setLastPulse] = useState(null);
    const [noteDraft, setNoteDraft] = useState('');
    const [editingKey, setEditingKey] = useState(null);
    const [dragInfo, setDragInfo] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);
    const [unrankedOpen, setUnrankedOpen] = useState(false);
    const [unrankedQuery, setUnrankedQuery] = useState('');

    // Badges UI state
    const [badgeFilter, setBadgeFilter] = useState('all'); // 'all' | 'earned' | 'progress'
    const [selectedBadgeId, setSelectedBadgeId] = useState(null);
    const [badgeToast, setBadgeToast] = useState(null);
    const prevEarnedRef = useRef(null);

    // Shared friend list state
    const [sharedFriend, setSharedFriend] = useState(() => readShareParamFromHash());
    const [shareDrawerOpen, setShareDrawerOpen] = useState(false);
    const [shareFriendFullOpen, setShareFriendFullOpen] = useState(false);

    // Roster & Share state
    const [rosterQuery, setRosterQuery] = useState('');
    const [rosterScoreFilter, setRosterScoreFilter] = useState('all');
    const [addQuery, setAddQuery] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [copyNotice, setCopyNotice] = useState('');
    const [pngBusy, setPngBusy] = useState(false);
    const importInputRef = useRef(null);

    // Duel state
    const [duelState, setDuelState] = useState(null);

    // Persist state cleanly
    useEffect(() => {
      saveState(state);
    }, [state]);

    // Watch hash for incoming ?share= links
    useEffect(() => {
      const onHash = () => {
        const incoming = readShareParamFromHash();
        if (incoming) setSharedFriend(incoming);
      };
      global.addEventListener('hashchange', onHash);
      return () => global.removeEventListener('hashchange', onHash);
    }, []);

    const { list: poolList, map: poolMap } = useMemo(
      () => resolvePool(state, charactersById),
      [state.customCharIds, charactersById]
    );

    const stats = useMemo(
      () => computeStats(state, poolList.length),
      [state.ratings, poolList.length]
    );

    const badgeResults = useMemo(
      () => evaluateBadges(state, poolList, poolMap),
      [state.ratings, state.customCharIds, state.duelsCompleted, poolList, poolMap]
    );

    const earnedBadgeIds = useMemo(
      () => badgeResults.filter(b => b.earned).map(b => b.id),
      [badgeResults]
    );

    // Trigger celebratory toast when a new badge is unlocked during this session
    useEffect(() => {
      const earnedSet = new Set(earnedBadgeIds);
      if (prevEarnedRef.current === null) {
        prevEarnedRef.current = earnedSet;
        return;
      }
      const newlyUnlocked = badgeResults.find(b => b.earned && !prevEarnedRef.current.has(b.id));
      prevEarnedRef.current = earnedSet;
      if (newlyUnlocked) {
        setBadgeToast(newlyUnlocked);
      }
    }, [earnedBadgeIds, badgeResults]);

    // Auto-clear badge toast after 7s
    useEffect(() => {
      if (!badgeToast) return;
      const t = setTimeout(() => setBadgeToast(null), 7000);
      return () => clearTimeout(t);
    }, [badgeToast]);

    // Effective pinned badges (only earned ones)
    const activePinnedBadges = useMemo(() => {
      const earnedSet = new Set(earnedBadgeIds);
      return (state.pinnedBadges || [])
        .filter(id => earnedSet.has(id) && BADGE_BY_ID[id])
        .map(id => BADGE_BY_ID[id]);
    }, [state.pinnedBadges, earnedBadgeIds]);

    // Friend pool & comparison
    const friendCompare = useMemo(() => {
      if (!sharedFriend) return null;
      const mergedState = {
        ...state,
        customCharIds: [...new Set([...(state.customCharIds || []), ...(sharedFriend.state.customCharIds || [])])]
      };
      const { map: combinedMap } = resolvePool(mergedState, charactersById);
      const friendStats = computeStats(sharedFriend.state, BASELINE.length + sharedFriend.state.customCharIds.length);
      const friendRanked = getRankedKeys(sharedFriend.state).filter(r => combinedMap[r.key]);
      const comparison = compareHotnessLists(state, sharedFriend.state, combinedMap);
      return {
        captainName: sharedFriend.captainName,
        state: sharedFriend.state,
        stats: friendStats,
        ranked: friendRanked,
        combinedMap,
        comparison,
        pinnedBadges: (sharedFriend.state.pinnedBadges || []).map(id => BADGE_BY_ID[id]).filter(Boolean)
      };
    }, [sharedFriend, state, charactersById]);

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
        if (badgeFocus && badgeFocus.keys && !badgeFocus.keys.has(k)) return false;
        if (queueFilter === 'canon') return !entry.isExtra;
        if (queueFilter === 'extras') return entry.isExtra;
        return true;
      };
      const primary = queueOrder.filter(k => matching(k) && !Object.prototype.hasOwnProperty.call(state.ratings, k) && !skipSet.has(k));
      const deferred = queueOrder.filter(k => matching(k) && !Object.prototype.hasOwnProperty.call(state.ratings, k) && skipSet.has(k));
      return [...primary, ...deferred];
    }, [queueOrder, queueFilter, badgeFocus, state.ratings, state.skipped, poolMap]);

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

    // Build current shareable URL
    const shareUrl = useMemo(() => {
      try {
        const origin = global.location ? `${global.location.origin}${global.location.pathname}` : '';
        const code = encodeShareCode(state, state.captainName);
        return `${origin}#hotness?share=${code}`;
      } catch {
        return '';
      }
    }, [state]);

    // Keyboard shortcuts for Judge & Duel
    useEffect(() => {
      const onKeyDown = (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable)) return;

        if (editingKey || selectedBadgeId) {
          if (ev.key === 'Escape') {
            ev.preventDefault();
            setEditingKey(null);
            setSelectedBadgeId(null);
          }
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
    }, [subView, currentEntry, editingKey, selectedBadgeId, noteDraft, duelState, applyScore, handleSkip, handleUndo, handleShuffle]);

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
              orders: { ...s.orders, [String(prev.score)]: nextPlaced },
              duelsCompleted: (Number(s.duelsCompleted) || 0) + 1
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

    // ---- PORTRAIT RESOLVERS FOR CANVAS EXPORTS ----
    const loadCanvasImage = (src) => new Promise(resolve => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });

    const getPortraitSrc = (entry) => {
      if (!entry) return null;
      if (entry.portrait) return entry.portrait;
      if (entry.charId !== null) {
        if (typeof global.getEmbeddedPortrait === 'function') {
          try {
            const ep = global.getEmbeddedPortrait(entry.charId);
            if (ep && ep.src) return ep.src;
          } catch { /* fallback below */ }
        }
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

    // ---- COMPLETE BREAKDOWN SCORECARD PNG (1280px wide, dynamic full breakdown) ----
    async function exportScorecardPng() {
      if (pngBusy) return;
      if (stats.ratedCount === 0) {
        setCopyNotice('Rate at least 1 character first to generate your Scorecard PNG!');
        return;
      }
      setPngBusy(true);
      setCopyNotice('Rendering Complete Breakdown Scorecard PNG…');
      try {
        const bk = computeBreakdownAnalytics(state, poolMap, poolList);
        const W = 1280;
        const PAD = 40;
        const INNER_W = W - PAD * 2;

        // Pre-compute dynamic height for Complete 10->1 Breakdown Rows
        const TILE = 74;
        const TGAP = 7;
        const TLABEL_W = 86;
        const TPER_ROW = 13;
        const HEADER_H = 122;
        const ANALYTICS_H = 152;
        const PODIUM_H = 328;
        const SECTION_TITLE_H = 38;

        let breakdownH = SECTION_TITLE_H;
        const rowLayouts = bk.tierRows.map(r => {
          const lines = Math.max(1, Math.ceil(r.entries.length / TPER_ROW));
          const h = Math.max(TILE + 16, lines * (TILE + TGAP) + 12);
          const relY = breakdownH;
          breakdownH += h + 8;
          return { ...r, relY, h };
        });

        const earnedBadges = badgeResults.filter(b => b.earned);
        const BADGE_STRIP_H = earnedBadges.length > 0 ? 74 : 0;
        const FOOTER_H = 54;
        const H = Math.min(4800, HEADER_H + ANALYTICS_H + PODIUM_H + breakdownH + BADGE_STRIP_H + FOOTER_H + 24);

        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // Helper for drawing a cover-cropped portrait cleanly
        const drawCoverPortrait = (img, x, y, w, h, radius = 6) => {
          ctx.fillStyle = '#091720';
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, radius);
          ctx.fill();
          if (img && img.naturalWidth > 0) {
            const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
            const dw = img.naturalWidth * scale;
            const dh = img.naturalHeight * scale;
            const dx = x + (w - dw) / 2;
            const dy = y + Math.min(0, (h - dh) * 0.14);
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x, y, w, h, radius);
            ctx.clip();
            ctx.drawImage(img, dx, dy, dw, dh);
            ctx.restore();
          }
        };

        // Cache loaded images so Top 5 / Bottom 3 / 10->1 rows only decode each portrait once
        const imgCache = new Map();
        const getImg = async (entry) => {
          if (!entry) return null;
          if (imgCache.has(entry.key)) return imgCache.get(entry.key);
          const loaded = await loadCanvasImage(getPortraitSrc(entry));
          imgCache.set(entry.key, loaded);
          return loaded;
        };

        // Deep Grand Line crimson-ocean backdrop
        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, '#0c202c');
        bgGrad.addColorStop(0.5, '#153142');
        bgGrad.addColorStop(1, '#231320');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        // Engraved brass double frame
        ctx.strokeStyle = 'rgba(223, 192, 124, 0.52)';
        ctx.lineWidth = 3;
        ctx.strokeRect(14, 14, W - 28, H - 28);
        ctx.strokeStyle = 'rgba(223, 192, 124, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(22, 22, W - 44, H - 44);

        // ---- 1. HEADER & IDENTITY ----
        // Measure pinned badges on top right first so title NEVER collides with them
        const pinsToDraw = activePinnedBadges.length ? activePinnedBadges : earnedBadges.slice(0, 3);
        let px = W - PAD;
        ctx.font = '700 12.5px system-ui, sans-serif';
        for (let i = pinsToDraw.length - 1; i >= 0; i--) {
          const b = pinsToDraw[i];
          const label = `${b.icon} ${b.title}`;
          const tw = ctx.measureText(label).width + 22;
          px -= tw;
          ctx.fillStyle = 'rgba(184, 29, 51, 0.36)';
          ctx.strokeStyle = '#dfc07c';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(px, 42, tw, 30, 15);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fff5e0';
          ctx.fillText(label, px + 11, 61);
          px -= 8;
        }

        const whoPrefix = state.captainName ? `${state.captainName.toUpperCase()}’S ` : '';
        const headline = `${whoPrefix}ONE PIECE HOTNESS BREAKDOWN`;
        const maxTitleW = Math.max(380, px - PAD - 14);
        let titleSize = 32;
        ctx.font = `bold ${titleSize}px Georgia, serif`;
        while (titleSize > 20 && ctx.measureText(headline).width > maxTitleW) {
          titleSize -= 2;
          ctx.font = `bold ${titleSize}px Georgia, serif`;
        }
        ctx.fillStyle = '#f8ebd0';
        ctx.fillText(headline, PAD, 66, maxTitleW);

        ctx.fillStyle = '#dfc07c';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.fillText(`1–10 SCALE · ARCHETYPE: ${bk.archetype} · ${earnedBadges.length}/${BADGES.length} BADGES`, PAD, 96);

        // ---- 2. FULL ANALYTICS STRIP (Stats + 1->10 Histogram + Top Sagas) ----
        const ay = HEADER_H;
        // Left: 5 compact stat boxes (2 rows or 1 compact block)
        const statW = 330;
        ctx.fillStyle = 'rgba(10, 24, 34, 0.72)';
        ctx.strokeStyle = 'rgba(223, 192, 124, 0.3)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(PAD, ay, statW, 134, 10);
        ctx.fill();
        ctx.stroke();

        const statItems = [
          { label: 'RATED', val: `${stats.ratedCount}/${stats.totalCount}`, color: '#f8ebd0', x: 16, y: 38 },
          { label: 'AVERAGE', val: `${stats.avgText}/10`, color: '#f2c15a', x: 124, y: 38 },
          { label: 'MEDIAN', val: `${bk.medianText}/10`, color: '#8fd7e8', x: 236, y: 38 },
          { label: 'PERFECT 10s', val: String(stats.counts[10] || 0), color: '#ff7083', x: 16, y: 102 },
          { label: '8+ ELITE', val: `${Math.round((((stats.counts[10] || 0) + (stats.counts[9] || 0) + (stats.counts[8] || 0)) / Math.max(1, stats.ratedCount)) * 100)}%`, color: '#f5a864', x: 124, y: 102 },
          { label: 'BADGES', val: `${earnedBadges.length}/${BADGES.length}`, color: '#7de3cb', x: 236, y: 102 }
        ];
        for (const si of statItems) {
          ctx.fillStyle = si.color;
          ctx.font = 'bold 21px Georgia, serif';
          ctx.fillText(si.val, PAD + si.x, ay + si.y);
          ctx.fillStyle = '#9db5b4';
          ctx.font = '700 10px system-ui, sans-serif';
          ctx.fillText(si.label, PAD + si.x, ay + si.y + 16);
        }

        // Middle: 1 -> 10 Score Distribution Histogram
        const histX = PAD + statW + 14;
        const histW = 508;
        ctx.fillStyle = 'rgba(10, 24, 34, 0.72)';
        ctx.strokeStyle = 'rgba(223, 192, 124, 0.3)';
        ctx.beginPath();
        ctx.roundRect(histX, ay, histW, 134, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#dfc07c';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillText('1 → 10 SCORE DISTRIBUTION', histX + 16, ay + 22);

        const maxBucket = Math.max(1, ...SCORES_ASC.map(s => stats.counts[s] || 0));
        SCORES_ASC.forEach((s, i) => {
          const cnt = stats.counts[s] || 0;
          const bw = 38;
          const bx = histX + 16 + i * 48;
          const maxBarH = 56;
          const bh = cnt > 0 ? Math.max(6, Math.round((cnt / maxBucket) * maxBarH)) : 2;
          const baseLineY = ay + 100;
          ctx.fillStyle = SCORE_META[s].bg;
          ctx.beginPath();
          ctx.roundRect(bx, baseLineY - bh, bw, bh, [4, 4, 0, 0]);
          ctx.fill();
          ctx.textAlign = 'center';
          ctx.fillStyle = '#f5ebd6';
          ctx.font = '800 11px system-ui, sans-serif';
          ctx.fillText(String(s), bx + bw / 2, ay + 116);
          if (cnt > 0) {
            ctx.fillStyle = '#fff8ee';
            ctx.font = '700 10.5px system-ui, sans-serif';
            ctx.fillText(String(cnt), bx + bw / 2, baseLineY - bh - 5);
          }
          const sharePct = stats.ratedCount > 0 ? Math.round((cnt / stats.ratedCount) * 100) : 0;
          if (sharePct > 0) {
            ctx.fillStyle = '#9db5b4';
            ctx.font = '600 9.5px system-ui, sans-serif';
            ctx.fillText(`${sharePct}%`, bx + bw / 2, ay + 128);
          }
        });
        ctx.textAlign = 'left';

        // Right: Top Favorite Sagas / Eras Breakdown
        const sagaX = histX + histW + 14;
        const sagaW = W - PAD - sagaX;
        ctx.fillStyle = 'rgba(10, 24, 34, 0.72)';
        ctx.strokeStyle = 'rgba(223, 192, 124, 0.3)';
        ctx.beginPath();
        ctx.roundRect(sagaX, ay, sagaW, 134, 10);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#dfc07c';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.fillText('TOP RATED SAGAS / ERAS', sagaX + 14, ay + 22);

        bk.sagaAverages.forEach((sg, idx) => {
          const sy = ay + 43 + idx * 23;
          const label = sg.saga.length > 17 ? sg.saga.slice(0, 16) + '…' : sg.saga;
          ctx.fillStyle = '#f5ebd6';
          ctx.font = '600 12px system-ui, sans-serif';
          ctx.fillText(label, sagaX + 14, sy);
          const barX = sagaX + 148;
          const barW = Math.max(40, sagaW - 236);
          ctx.fillStyle = 'rgba(255,255,255,0.1)';
          ctx.fillRect(barX, sy - 9, barW, 8);
          ctx.fillStyle = '#d99a32';
          ctx.fillRect(barX, sy - 9, Math.round(barW * (sg.avg / 10)), 8);
          ctx.fillStyle = '#f2c15a';
          ctx.font = '700 11.5px system-ui, sans-serif';
          ctx.textAlign = 'right';
          ctx.fillText(`${sg.avgText} (${sg.count})`, sagaX + sagaW - 12, sy);
          ctx.textAlign = 'left';
        });

        // ---- 3. PODIUM: CROWNED TOP 5 + COLDEST TAKES (BOTTOM 3) ----
        const py = ay + ANALYTICS_H;
        ctx.fillStyle = '#f8ebd0';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText('👑 CROWNED TOP 5', PAD, py + 16);

        const cardW = 158;
        const cardH = 282;
        const cardGap = 11;
        for (let i = 0; i < bk.topPicks.length; i++) {
          const item = bk.topPicks[i];
          const entry = poolMap[item.key];
          const cx = PAD + i * (cardW + cardGap);
          const cy = py + 28;

          ctx.fillStyle = 'rgba(11, 26, 36, 0.88)';
          ctx.strokeStyle = i === 0 ? '#f2c15a' : 'rgba(223, 192, 124, 0.38)';
          ctx.lineWidth = i === 0 ? 2.5 : 1.2;
          ctx.beginPath();
          ctx.roundRect(cx, cy, cardW, cardH, 10);
          ctx.fill();
          ctx.stroke();

          const img = await getImg(entry);
          drawCoverPortrait(img, cx + 7, cy + 7, cardW - 14, 198, 7);

          // Rank pill
          ctx.fillStyle = i === 0 ? '#b81d33' : 'rgba(10, 22, 30, 0.88)';
          ctx.beginPath();
          ctx.roundRect(cx + 12, cy + 12, 34, 22, 5);
          ctx.fill();
          ctx.fillStyle = '#fff5df';
          ctx.font = '800 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`#${i + 1}`, cx + 29, cy + 27);

          // Score pill
          const sm = SCORE_META[item.score];
          ctx.fillStyle = sm.bg;
          ctx.beginPath();
          ctx.roundRect(cx + cardW - 54, cy + 12, 42, 22, 5);
          ctx.fill();
          ctx.fillStyle = sm.text;
          ctx.fillText(`${item.score}/10`, cx + cardW - 33, cy + 27);
          ctx.textAlign = 'left';

          ctx.fillStyle = '#fff6e4';
          ctx.font = 'bold 15px Georgia, serif';
          const shortName = entry.name.length > 16 ? entry.name.slice(0, 15) + '…' : entry.name;
          ctx.fillText(shortName, cx + 9, cy + 228);

          ctx.fillStyle = '#9db5b4';
          ctx.font = '600 11px system-ui, sans-serif';
          ctx.fillText((entry.saga || '').slice(0, 20), cx + 9, cy + 247);

          const note = state.notes && state.notes[item.key] ? state.notes[item.key] : '';
          if (note) {
            ctx.fillStyle = '#dfc07c';
            ctx.font = 'italic 10.5px Georgia, serif';
            ctx.fillText(note.length > 22 ? `"${note.slice(0, 21)}…"` : `"${note}"`, cx + 9, cy + 266);
          }
        }

        // Right column: Coldest Takes (Bottom 3)
        const coldX = PAD + 5 * (cardW + cardGap) + 8;
        const coldW = W - PAD - coldX;
        ctx.fillStyle = '#a9c7d9';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText('❄️ COLDEST TAKES (LOWEST)', coldX, py + 16);

        ctx.fillStyle = 'rgba(11, 26, 36, 0.78)';
        ctx.strokeStyle = 'rgba(125, 183, 214, 0.35)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(coldX, py + 28, coldW, cardH, 10);
        ctx.fill();
        ctx.stroke();

        if (bk.bottomPicks.length === 0) {
          ctx.fillStyle = '#9db5b4';
          ctx.font = '600 12px system-ui, sans-serif';
          ctx.fillText('Rate more characters to populate', coldX + 16, py + 72);
        } else {
          for (let i = 0; i < bk.bottomPicks.length; i++) {
            const item = bk.bottomPicks[i];
            const entry = poolMap[item.key];
            const ry = py + 42 + i * 86;
            const img = await getImg(entry);
            drawCoverPortrait(img, coldX + 12, ry, 70, 70, 8);
            const sm = SCORE_META[item.score];
            ctx.fillStyle = sm.bg;
            ctx.beginPath();
            ctx.roundRect(coldX + coldW - 56, ry + 6, 44, 24, 6);
            ctx.fill();
            ctx.fillStyle = sm.text;
            ctx.font = '800 12px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`${item.score}/10`, coldX + coldW - 34, ry + 22);
            ctx.textAlign = 'left';

            ctx.fillStyle = '#f5ebd6';
            ctx.font = 'bold 15px Georgia, serif';
            const nm = entry.name.length > 18 ? entry.name.slice(0, 17) + '…' : entry.name;
            ctx.fillText(nm, coldX + 92, ry + 28);
            ctx.fillStyle = '#9db5b4';
            ctx.font = '600 11.5px system-ui, sans-serif';
            ctx.fillText((entry.saga || '').slice(0, 22), coldX + 92, ry + 48);
          }
        }

        // ---- 4. COMPLETE 10 -> 1 TIER BREAKDOWN ROWS ----
        const by = py + PODIUM_H;
        ctx.fillStyle = '#f8ebd0';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`🔥 COMPLETE 10 → 1 BREAKDOWN (${stats.ratedCount} RATED)`, PAD, by + 18);

        for (const r of rowLayouts) {
          const ry = by + r.relY;
          if (ry + r.h > H - FOOTER_H - BADGE_STRIP_H) break;
          ctx.fillStyle = 'rgba(13, 31, 42, 0.85)';
          ctx.strokeStyle = 'rgba(223, 192, 124, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(PAD, ry, INNER_W, r.h, 8);
          ctx.fill();
          ctx.stroke();

          // Left score column
          ctx.fillStyle = r.meta.bg;
          ctx.beginPath();
          ctx.roundRect(PAD, ry, TLABEL_W, r.h, [8, 0, 0, 8]);
          ctx.fill();

          ctx.fillStyle = r.meta.text;
          ctx.textAlign = 'center';
          ctx.font = 'bold 28px Georgia, serif';
          ctx.fillText(String(r.score), PAD + TLABEL_W / 2, ry + r.h / 2 - 2);
          ctx.font = '700 10.5px system-ui, sans-serif';
          ctx.fillText(`${r.entries.length} · ${r.pct}%`, PAD + TLABEL_W / 2, ry + r.h / 2 + 16);
          ctx.textAlign = 'left';

          for (let idx = 0; idx < r.entries.length; idx++) {
            const entry = r.entries[idx];
            const col = idx % TPER_ROW;
            const line = Math.floor(idx / TPER_ROW);
            const tx = PAD + TLABEL_W + 10 + col * (TILE + TGAP);
            const ty = ry + 8 + line * (TILE + TGAP);

            const img = await getImg(entry);
            drawCoverPortrait(img, tx, ty, TILE, TILE, 6);

            ctx.fillStyle = 'rgba(7, 17, 24, 0.82)';
            ctx.fillRect(tx, ty + TILE - 17, TILE, 17);
            ctx.fillStyle = '#f8f0dc';
            ctx.font = '600 9.5px system-ui, sans-serif';
            const shortName = entry.name.length > 12 ? entry.name.slice(0, 11) + '…' : entry.name;
            ctx.fillText(shortName, tx + 3, ty + TILE - 5);
          }
        }

        // ---- 5. EARNED BADGES STRIP ----
        if (earnedBadges.length > 0) {
          const bsy = H - FOOTER_H - BADGE_STRIP_H + 6;
          ctx.fillStyle = '#dfc07c';
          ctx.font = '700 11.5px system-ui, sans-serif';
          ctx.fillText(`🏅 UNLOCKED BADGES (${earnedBadges.length}/${BADGES.length})`, PAD, bsy + 14);
          let bx = PAD;
          ctx.font = '600 11.5px system-ui, sans-serif';
          for (const b of earnedBadges) {
            const label = `${b.icon} ${b.title}`;
            const tw = ctx.measureText(label).width + 18;
            if (bx + tw > W - PAD) break;
            ctx.fillStyle = 'rgba(223, 192, 124, 0.14)';
            ctx.strokeStyle = 'rgba(223, 192, 124, 0.45)';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.roundRect(bx, bsy + 24, tw, 26, 13);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#f5ebd6';
            ctx.fillText(label, bx + 9, bsy + 41);
            bx += tw + 7;
          }
        }

        // ---- 6. FOOTER ----
        ctx.fillStyle = 'rgba(223, 192, 124, 0.72)';
        ctx.font = '600 12.5px system-ui, sans-serif';
        ctx.fillText(
          `One Piece Ranker · Hotness Breakdown (1–10) · ${new Date().toISOString().slice(0, 10)} · onepiece.srv1317283.hstgr.cloud/#hotness`,
          PAD,
          H - 28
        );

        const url = canvas.toDataURL('image/png');
        const a = document.createElement('a');
        a.href = url;
        a.download = `one-piece-hotness-breakdown-${new Date().toISOString().slice(0, 10)}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setCopyNotice(`Downloaded Complete Breakdown Scorecard PNG (${W}×${H})!`);
      } catch (err) {
        setCopyNotice(`Scorecard export failed: ${err && err.message ? err.message : 'unknown error'}`);
      } finally {
        setPngBusy(false);
      }
    }

    // ---- FULL 10 -> 1 TIER CHART PNG ----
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
        const HEADER_H = 82;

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

        ctx.fillStyle = '#0f2531';
        ctx.fillRect(0, 0, WIDTH, totalH);

        const who = state.captainName ? `${state.captainName.toUpperCase()}'S ` : '';
        ctx.fillStyle = '#f5e6c5';
        ctx.font = 'bold 28px Georgia, serif';
        ctx.fillText(`${who}ONE PIECE HOTNESS RANKER (1–10)`, PAD, 40);
        const pinText = activePinnedBadges.length ? ' · ' + activePinnedBadges.map(b => `${b.icon} ${b.title}`).join(' · ') : '';
        ctx.fillStyle = '#b9c9cb';
        ctx.font = '14px system-ui, sans-serif';
        ctx.fillText(`Rated ${stats.ratedCount} / ${stats.totalCount} · Average ${stats.avgText} / 10${pinText}`, PAD, 64);

        for (const r of rowLayouts) {
          ctx.fillStyle = '#173545';
          ctx.fillRect(PAD, r.y, WIDTH - PAD * 2, r.h);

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

            const img = await loadCanvasImage(getPortraitSrc(entry));
            if (img && img.naturalWidth > 0) {
              const scale = Math.max(TILE / img.naturalWidth, TILE / img.naturalHeight);
              const dw = img.naturalWidth * scale;
              const dh = img.naturalHeight * scale;
              const dx = tx + (TILE - dw) / 2;
              const dy = ty + Math.min(0, (TILE - dh) * 0.14);
              ctx.save();
              ctx.beginPath();
              ctx.rect(tx, ty, TILE, TILE);
              ctx.clip();
              ctx.drawImage(img, dx, dy, dw, dh);
              ctx.restore();
            }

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

    async function handleCopyShareLink() {
      if (!shareUrl) return;
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopyNotice('Copied shareable Compare Link! Send it to a friend to compare your 1–10 lists.');
      } catch {
        setCopyNotice('Share link ready — copy it from the Share box.');
      }
    }

    async function handleCopyDiscord() {
      const text = formatDiscordPost(state, poolMap, poolList.length, shareUrl);
      try {
        await navigator.clipboard.writeText(text);
        setCopyNotice('Copied Discord-formatted Hotness post + compare link!');
      } catch {
        setCopyNotice('Could not access clipboard — use the text summary below.');
      }
    }

    async function handleNativeShare() {
      const text = formatDiscordPost(state, poolMap, poolList.length, '');
      if (global.navigator && typeof global.navigator.share === 'function') {
        try {
          await global.navigator.share({
            title: `${state.captainName ? state.captainName + "'s " : ''}One Piece Hotness Ranker (1–10)`,
            text,
            url: shareUrl
          });
          setCopyNotice('Shared!');
          return;
        } catch { /* user cancelled or unsupported */ }
      }
      await handleCopyShareLink();
    }

    // ---- ADD CHARACTER CANDIDATES ----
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

    const filteredBadges = useMemo(() => {
      if (badgeFilter === 'earned') return badgeResults.filter(b => b.earned);
      if (badgeFilter === 'progress') return badgeResults.filter(b => !b.earned);
      return badgeResults;
    }, [badgeResults, badgeFilter]);

    const selectedBadge = selectedBadgeId ? badgeResults.find(b => b.id === selectedBadgeId) : null;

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
            e('span', { className: 'hot-scale-pill' }, '1 – 10 Scale'),
            e('button', {
              type: 'button',
              className: 'hot-share-cta',
              onClick: () => setShareDrawerOpen(v => !v)
            }, shareDrawerOpen ? 'Close Share' : 'Share & Compare')
          ),
          e('p', { className: 'hot-subtitle' },
            `Baseline of ${BASELINE.length} One Piece ladies (plus ${state.customCharIds.length} custom added) · Completely separate from your main character tier list.`
          ),
          /* Interactive Pinned Badges Strip */
          (activePinnedBadges.length > 0 || earnedBadgeIds.length > 0) && e('div', { className: 'hot-pinned-strip' },
            activePinnedBadges.map(b =>
              e('button', {
                key: b.id,
                type: 'button',
                className: `hot-pin-pill is-${b.tier}`,
                title: `${b.title} — click to inspect or unpin`,
                onClick: () => setSelectedBadgeId(b.id)
              },
                e('span', null, b.icon),
                e('span', null, b.title)
              )
            ),
            activePinnedBadges.length === 0 && earnedBadgeIds.length > 0 && e('button', {
              type: 'button',
              className: 'hot-pin-hint-btn',
              onClick: () => setSubView('badges')
            }, `🏅 ${earnedBadgeIds.length} badge${earnedBadgeIds.length === 1 ? '' : 's'} earned — click to pin up to 3!`)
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
          ),
          e('button', {
            type: 'button',
            className: 'hot-stat is-badge-stat',
            onClick: () => setSubView('badges'),
            title: 'View your interactive Hotness Badges'
          },
            e('strong', null, `${earnedBadgeIds.length}/${BADGES.length}`),
            e('span', null, 'Badges')
          )
        )
      ),

      /* ---- QUICK SHARE DRAWER ---- */
      shareDrawerOpen && e('div', { className: 'hot-share-drawer' },
        e('div', { className: 'hot-share-drawer-top' },
          e('div', { className: 'hot-share-name-wrap' },
            e('label', { htmlFor: 'hot-captain-name' }, 'Your Name on Share Card & Link'),
            e('input', {
              id: 'hot-captain-name',
              type: 'text',
              maxLength: 32,
              value: state.captainName || '',
              placeholder: 'e.g. Captain Sanji, RedTeam…',
              onChange: ev => setState(prev => ({ ...prev, captainName: ev.target.value.slice(0, 32) }))
            })
          ),
          e('div', { className: 'hot-share-drawer-btns' },
            e('button', { type: 'button', className: 'hot-primary-btn', disabled: stats.ratedCount === 0, onClick: handleCopyShareLink }, '🔗 Copy Compare Link'),
            e('button', { type: 'button', className: 'hot-primary-btn is-gold', disabled: pngBusy || stats.ratedCount === 0, onClick: exportScorecardPng }, pngBusy ? 'Rendering…' : '🖼️ Scorecard PNG'),
            e('button', { type: 'button', className: 'hot-ghost-btn', disabled: stats.ratedCount === 0, onClick: handleCopyDiscord }, '💬 Copy Discord Post'),
            e('button', { type: 'button', className: 'hot-ghost-btn', disabled: stats.ratedCount === 0, onClick: handleNativeShare }, '📤 Share…')
          )
        ),
        copyNotice && e('p', { className: 'hot-notice', role: 'status', style: { marginBottom: 0 } }, copyNotice)
      ),

      /* ---- INCOMING FRIEND SHARED LIST & TASTE COMPATIBILITY COMPARE ---- */
      friendCompare && e('div', { className: 'hot-friend-banner' },
        e('div', { className: 'hot-friend-head' },
          e('div', null,
            e('span', { className: 'hot-scale-pill' }, 'SHARED HOTNESS LIST'),
            e('h3', null, `${friendCompare.captainName}’s 1–10 Hotness Ranking`),
            e('p', { className: 'hot-subtitle' },
              `${friendCompare.stats.ratedCount} rated · Avg ${friendCompare.stats.avgText} / 10 · ${friendCompare.stats.counts[10] || 0} perfect 10s`
            )
          ),
          e('div', { className: 'hot-compat-box' },
            friendCompare.comparison.compatibilityPct !== null
              ? e(React.Fragment, null,
                  e('strong', { className: 'hot-compat-pct' }, `${friendCompare.comparison.compatibilityPct}%`),
                  e('span', { className: 'hot-compat-label' }, friendCompare.comparison.verdictLabel),
                  e('small', null, `Across ${friendCompare.comparison.sharedCount} shared ratings`)
                )
              : e('span', { className: 'hot-compat-label' }, friendCompare.comparison.verdictLabel)
          ),
          e('button', {
            type: 'button',
            className: 'hot-modal-close',
            'aria-label': 'Dismiss shared list',
            onClick: () => {
              setSharedFriend(null);
              try {
                if (global.history && global.location && global.location.hash.includes('?share=')) {
                  global.history.replaceState(global.history.state, '', '#hotness');
                }
              } catch { /* ignore */ }
            }
          }, '✕')
        ),

        friendCompare.pinnedBadges.length > 0 && e('div', { className: 'hot-pinned-strip', style: { marginTop: 8 } },
          friendCompare.pinnedBadges.map(b =>
            e('span', { key: b.id, className: `hot-pin-pill is-${b.tier}` }, `${b.icon} ${b.title}`)
          )
        ),

        /* Friend Top Picks Strip */
        friendCompare.ranked.length > 0 && e('div', { className: 'hot-friend-picks' },
          e('strong', { className: 'hot-friend-section-label' }, `${friendCompare.captainName}’s Top Picks`),
          e('div', { className: 'hot-friend-tiles' },
            friendCompare.ranked.slice(0, shareFriendFullOpen ? 40 : 10).map((r, idx) => {
              const entry = friendCompare.combinedMap[r.key];
              const sm = SCORE_META[r.score];
              const mySc = state.ratings[r.key];
              return e('div', { key: r.key, className: 'hot-friend-tile' },
                renderEntryPortrait(entry, 58, { rounded: 6 }),
                e('span', { className: 'hot-tile-rank' }, `#${idx + 1}`),
                e('span', { className: 'hot-friend-score-pill', style: { background: sm.bg, color: sm.text } }, `${r.score}`),
                e('span', { className: 'hot-tile-name' }, entry.name),
                mySc && e('small', { className: 'hot-friend-vs' }, `You: ${mySc}`)
              );
            })
          ),
          friendCompare.ranked.length > 10 && e('button', {
            type: 'button',
            className: 'hot-link-btn',
            style: { marginTop: 8 },
            onClick: () => setShareFriendFullOpen(v => !v)
          }, shareFriendFullOpen ? 'Show Top 10' : `Show More (${Math.min(40, friendCompare.ranked.length)} of ${friendCompare.ranked.length})`)
        ),

        /* Agreements & Clashes */
        friendCompare.comparison.sharedCount > 0 && e('div', { className: 'hot-friend-diff-grid' },
          e('div', { className: 'hot-diff-col' },
            e('strong', null, '🤝 Biggest Agreements'),
            friendCompare.comparison.agreements.map(a =>
              e('div', { key: a.key, className: 'hot-diff-row' },
                e('span', null, a.entry.name),
                e('span', { className: 'hot-diff-scores' }, `You ${a.myScore} · Them ${a.friendScore}`)
              )
            )
          ),
          e('div', { className: 'hot-diff-col' },
            e('strong', null, '⚡ Biggest Hot-Take Clashes'),
            friendCompare.comparison.clashes.length === 0
              ? e('p', { className: 'hot-board-hint' }, 'Zero major clashes — you two have nearly identical taste!')
              : friendCompare.comparison.clashes.map(c =>
                  e('div', { key: c.key, className: 'hot-diff-row is-clash' },
                    e('span', null, c.entry.name),
                    e('span', { className: 'hot-diff-scores' }, `You ${c.myScore} vs ${c.friendScore} (Δ${c.diff})`)
                  )
                )
          )
        )
      ),

      /* ---- NEWLY UNLOCKED BADGE TOAST ---- */
      badgeToast && e('div', { className: 'hot-badge-toast', role: 'status' },
        e('span', { className: 'hot-badge-toast-icon' }, badgeToast.icon),
        e('div', { className: 'hot-badge-toast-copy' },
          e('small', null, 'BADGE UNLOCKED!'),
          e('strong', null, badgeToast.title)
        ),
        e('button', {
          type: 'button',
          className: 'hot-primary-btn',
          onClick: () => {
            setState(prev => togglePinBadge(prev, badgeToast.id));
            setBadgeToast(null);
          }
        }, (state.pinnedBadges || []).includes(badgeToast.id) ? 'Pinned ✓' : 'Pin Badge'),
        e('button', { type: 'button', className: 'hot-modal-close', 'aria-label': 'Dismiss', onClick: () => setBadgeToast(null) }, '✕')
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
          ['badges', `Badges (${earnedBadgeIds.length}/${BADGES.length})`],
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
                  onClick: () => setState(prev => addCustomCharacter(prev, ch.id))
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
        badgeFocus && e('div', { className: 'hot-focus-bar' },
          e('span', null, `🎯 Focusing queue on badge: `, e('strong', null, badgeFocus.title)),
          e('button', { type: 'button', className: 'hot-link-btn', onClick: () => setBadgeFocus(null) }, 'Clear Focus')
        ),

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
                onClick: () => { setQueueFilter(f); setBadgeFocus(null); }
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
              e('h3', null, badgeFocus ? `Finished Rating Characters for "${badgeFocus.title}"!` : 'All Characters in This Queue Are Rated!'),
              e('p', null, `You rated ${stats.ratedCount} of ${stats.totalCount} characters with an average score of ${stats.avgText} / 10 and unlocked ${earnedBadgeIds.length} / ${BADGES.length} badges.`),
              e('div', { className: 'hot-complete-actions' },
                badgeFocus && e('button', { type: 'button', className: 'hot-primary-btn', onClick: () => setBadgeFocus(null) }, 'Return to Full Queue'),
                e('button', { type: 'button', className: 'hot-primary-btn', onClick: () => setSubView('board') }, 'View 10→1 Board'),
                e('button', { type: 'button', className: 'hot-ghost-btn', onClick: exportScorecardPng }, '🖼️ Download Scorecard PNG'),
                e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setSubView('badges') }, '🏅 View Badges')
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
            e('button', { type: 'button', className: 'hot-primary-btn is-gold', disabled: pngBusy || stats.ratedCount === 0, onClick: exportScorecardPng }, pngBusy ? 'Exporting…' : '🖼️ Scorecard PNG'),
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
         3. TIEBREAK DUEL VIEW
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
         4. INTERACTIVE BADGES VIEW
         ================================================================ */
      subView === 'badges' && e('div', { className: 'hot-badges-panel' },
        e('div', { className: 'hot-judge-toolbar' },
          e('div', { className: 'hot-filter-pills' },
            [
              ['all', `All Badges (${BADGES.length})`],
              ['earned', `Earned (${earnedBadgeIds.length})`],
              ['progress', `In Progress (${BADGES.length - earnedBadgeIds.length})`]
            ].map(([f, lbl]) =>
              e('button', {
                key: f,
                type: 'button',
                className: 'hot-pill-btn' + (badgeFilter === f ? ' is-active' : ''),
                onClick: () => setBadgeFilter(f)
              }, lbl)
            )
          ),
          e('span', { className: 'hot-board-hint' }, `Click any badge to inspect progress, jump to missing characters, or pin up to 3 onto your Scorecard.`)
        ),

        e('div', { className: 'hot-badges-grid' },
          filteredBadges.map(b => {
            const isPinned = (state.pinnedBadges || []).includes(b.id);
            return e('button', {
              key: b.id,
              type: 'button',
              className: `hot-badge-card is-${b.tier}` + (b.earned ? ' is-earned' : ' is-locked') + (isPinned ? ' is-pinned' : ''),
              onClick: () => setSelectedBadgeId(b.id)
            },
              e('div', { className: 'hot-badge-top' },
                e('span', { className: 'hot-badge-icon' }, b.icon),
                e('div', { className: 'hot-badge-flags' },
                  isPinned && e('span', { className: 'hot-badge-pin-tag' }, 'PINNED'),
                  e('span', { className: 'hot-badge-status' }, b.earned ? 'EARNED' : `${b.current}/${b.target}`)
                )
              ),
              e('h4', null, b.title),
              e('p', null, b.goal),
              e('div', { className: 'hot-badge-meter' },
                e('div', { className: 'hot-badge-meter-fill', style: { width: `${b.progressPct}%` } })
              )
            );
          })
        )
      ),

      /* ================================================================
         5. ROSTER & SHARE VIEW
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
          e('h3', null, 'Share, Compare & Backup Your 1–10 Hotness List'),
          e('div', { className: 'hot-share-link-row' },
            e('input', {
              type: 'text',
              readOnly: true,
              value: shareUrl,
              'aria-label': 'Shareable comparison URL',
              onFocus: ev => ev.target.select()
            }),
            e('button', { type: 'button', className: 'hot-primary-btn', disabled: stats.ratedCount === 0, onClick: handleCopyShareLink }, '🔗 Copy Compare Link')
          ),
          e('textarea', { readOnly: true, rows: 11, value: summaryText, 'aria-label': 'Hotness ranking summary' }),
          e('div', { className: 'hot-share-actions' },
            e('button', { type: 'button', className: 'hot-primary-btn is-gold', disabled: pngBusy || stats.ratedCount === 0, onClick: exportScorecardPng }, pngBusy ? 'Rendering…' : '🖼️ Scorecard PNG'),
            e('button', { type: 'button', className: 'hot-ghost-btn', disabled: stats.ratedCount === 0, onClick: handleCopyDiscord }, '💬 Copy Discord Post'),
            e('button', {
              type: 'button',
              className: 'hot-ghost-btn',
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
         INTERACTIVE BADGE INSPECTOR MODAL
         ================================================================ */
      selectedBadge && e('div', { className: 'hot-modal-bg', role: 'dialog', 'aria-modal': 'true', onClick: () => setSelectedBadgeId(null) },
        e('div', { className: 'hot-modal', onClick: ev => ev.stopPropagation() },
          e('div', { className: 'hot-modal-head' },
            e('div', { className: `hot-badge-emblem is-${selectedBadge.tier}` }, selectedBadge.icon),
            e('div', { className: 'hot-modal-title' },
              e('small', null, `${selectedBadge.tier.toUpperCase()} BADGE · ${selectedBadge.earned ? 'UNLOCKED' : `${selectedBadge.current} / ${selectedBadge.target}`}`),
              e('h3', null, selectedBadge.title),
              e('p', null, selectedBadge.goal)
            ),
            e('button', { type: 'button', className: 'hot-modal-close', 'aria-label': 'Close', onClick: () => setSelectedBadgeId(null) }, '✕')
          ),

          e('div', { className: 'hot-badge-meter', style: { height: 8, marginBottom: 14 } },
            e('div', { className: 'hot-badge-meter-fill', style: { width: `${selectedBadge.progressPct}%` } })
          ),

          selectedBadge.matchingKeys.length > 0 && e('div', { className: 'hot-badge-char-group' },
            e('strong', null, 'Contributing Characters'),
            e('div', { className: 'hot-badge-chips' },
              selectedBadge.matchingKeys.slice(0, 12).map(k => {
                const entry = poolMap[k];
                if (!entry) return null;
                const sc = state.ratings[k];
                return e('button', {
                  key: k,
                  type: 'button',
                  className: 'hot-badge-char-chip',
                  onClick: () => { setSelectedBadgeId(null); setEditingKey(k); }
                },
                  renderEntryPortrait(entry, 32, { rounded: 6 }),
                  e('span', null, entry.name),
                  sc && e('b', { style: { color: SCORE_META[sc].bg } }, `${sc}/10`)
                );
              })
            )
          ),

          selectedBadge.missingKeys.length > 0 && e('div', { className: 'hot-badge-char-group' },
            e('strong', null, `Unrated Characters for This Badge (${selectedBadge.missingKeys.length})`),
            e('div', { className: 'hot-badge-chips' },
              selectedBadge.missingKeys.slice(0, 10).map(k => {
                const entry = poolMap[k];
                if (!entry) return null;
                return e('button', {
                  key: k,
                  type: 'button',
                  className: 'hot-badge-char-chip is-missing',
                  onClick: () => { setSelectedBadgeId(null); setEditingKey(k); }
                },
                  renderEntryPortrait(entry, 32, { rounded: 6 }),
                  e('span', null, entry.name)
                );
              })
            )
          ),

          e('div', { className: 'hot-modal-foot' },
            selectedBadge.earned && e('button', {
              type: 'button',
              className: 'hot-primary-btn is-gold',
              onClick: () => setState(prev => togglePinBadge(prev, selectedBadge.id))
            }, (state.pinnedBadges || []).includes(selectedBadge.id) ? 'Unpin from Header & Card' : 'Pin to Header & Scorecard (Max 3)'),
            !selectedBadge.earned && selectedBadge.missingKeys.length > 0 && e('button', {
              type: 'button',
              className: 'hot-primary-btn',
              onClick: () => {
                setBadgeFocus({ badgeId: selectedBadge.id, title: selectedBadge.title, keys: new Set(selectedBadge.missingKeys) });
                setSelectedBadgeId(null);
                setSubView('judge');
              }
            }, 'Judge Remaining for This Badge →'),
            selectedBadge.id === 'duelist' && !selectedBadge.earned && e('button', {
              type: 'button',
              className: 'hot-primary-btn',
              onClick: () => { setSelectedBadgeId(null); setSubView('duel'); }
            }, 'Go to Tiebreak Duel →'),
            selectedBadge.id === 'wildcard' && !selectedBadge.earned && e('button', {
              type: 'button',
              className: 'hot-primary-btn',
              onClick: () => { setSelectedBadgeId(null); setAddOpen(true); }
            }, '+ Add Any Character →')
          )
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
    BADGES,
    BADGE_BY_ID,
    makeEmptyState,
    validate,
    setScore,
    skipEntry,
    togglePinBadge,
    addCustomCharacter,
    removeCustomCharacter,
    getOrderedKeysInScore,
    getRankedKeys,
    computeStats,
    computeBreakdownAnalytics,
    evaluateBadges,
    encodeShareCode,
    decodeShareCode,
    compareHotnessLists,
    resolvePool,
    formatSummaryText,
    formatDiscordPost,
    loadState,
    saveState,
    View: HotnessRankerView
  });
})(typeof window !== 'undefined' ? window : globalThis);
