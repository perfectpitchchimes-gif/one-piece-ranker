/* One Piece Hotness Ranker (1–10 Scale)
   - Dedicated website section (#hotness) with independent storage (op-hotness-ranker-v1)
   - 152-character expanded baseline (original 116 Merlin's Musings + 24 Egghead/Final Saga & canon women + complete multi-age/form variants for Big Mom, Alvida, Shinobu, Gloriosa, Kokoro & Tsuru)
   - 3 1-Click Toggleable Preset Packs: Wildcards & Legends (+12), Remaining Charlotte Sisters (+15), Husbando Mode (+52)
   - Expandable: add any character from the full 1,321+ roster at any time
   - 20 Interactive Badges with live progress, quick-focus judge queue, and up to 3 pinned showcase badges
   - Server-Backed Crew Consensus Leaderboard (SQLite): publish/sync, Crew Avg, Civil Wars, Unanimous Crowns & 1-click Taste Compare
   - Tournament Bracket Cup Mode ("Hotness Cup" — 8 / 16 / 32 Single-Elimination Knockout) + Bracket Champion PNG
   - Live PNG Preview Modal with direct "Copy Image to Clipboard" + Download PNG + Share Compare Link (v2 & legacy v1 codec)
*/
(function (global) {
  'use strict';

  const STORAGE_KEY = 'op-hotness-ranker-v1';
  const CREW_TOKEN_KEY = 'op-hotness-edit-token-v1';
  const CREW_SUB_ID_KEY = 'op-hotness-submission-id-v1';
  const CREW_PASSCODE_KEY = 'op-hotness-passcode-v1';
  const LEGACY_BASELINE_LENGTH = 116;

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

  // ---- EXPANDED BASELINE (152 ENTRIES) ----
  // Orders 1–116 preserve the EXACT keys & indices of the original Merlin's Musings baseline for 100% save & v1-link compatibility.
  // Orders 117–140 add missing Egghead / Final Saga & major canon women.
  // Orders 141–152 add separate Age / Form Variants (with present-age counterparts so all 6 multi-age sets are complete!).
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
    { order: 16,  charId: 63,   name: 'Alvida', displayNameOverride: 'Alvida (Post-Sube Sube)', variantGroup: 'alvida', variantTag: 'Post-DF' },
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
    { order: 40,  charId: 468,  name: 'Wanda', variantGroup: 'wanda', variantTag: 'Base Mink' },
    { order: 41,  charId: 605,  name: 'Belo Betty' },
    { order: 42,  extraSlug: 'sora-mermaid', name: 'Sora (Mermaid)', saga: 'Fishman Island', crew: 'Mermaid Cafe', race: 'Mermaid', role: 'Blonde Fish-Man Island mermaid' },
    { order: 43,  charId: 270,  name: 'Sadi-chan', alias: 'Sadi' },
    { order: 44,  charId: 654,  name: 'Charlotte Galette' },
    { order: 45,  extraSlug: 'honey-queen', name: 'Honey Queen', saga: 'Clockwork Island', crew: 'Trump Pirates', race: 'Human', role: 'Toro Toro no Mi commander of the Trump Pirates' },
    { order: 46,  charId: 180,  name: 'Kalifa' },
    { order: 47,  charId: 1027, name: 'Caimanlady' },
    { order: 48,  extraSlug: 'anne', name: 'Anne', saga: 'Stampede', crew: 'Pirates Expo', race: 'Human', role: 'Pirates Festival idol & co-host; Bijo Bijo no Mi' },
    { order: 49,  extraSlug: 'ain', name: 'Ain', saga: 'Film: Z', crew: 'Neo Marines', race: 'Human', role: 'Neo Marines officer; Modo Modo no Mi' },
    { order: 50,  charId: 529,  name: 'Shinobu', displayNameOverride: 'Shinobu (Present Wano)', variantGroup: 'shinobu', variantTag: 'Present Wano' },
    { order: 51,  charId: 724,  name: 'Gion', alias: 'Momousagi' },
    { order: 52,  charId: 544,  name: 'Charlotte Pudding' },
    { order: 53,  charId: 269,  name: 'Domino' },
    { order: 54,  charId: 780,  name: 'Some' },
    { order: 55,  charId: 469,  name: 'Carrot (Mink)', alias: 'Carrot', variantGroup: 'carrot', variantTag: 'Base Mink' },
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
    { order: 116, charId: 666,  name: 'Jigoku Benten' },

    // ---- MISSING EGGHEAD / FINAL SAGA & MAJOR CANON WOMEN (Orders 117–140) ----
    { order: 117, charId: 1260, name: 'Doll' },
    { order: 118, charId: 1311, name: 'Kujaku' },
    { order: 119, charId: 1261, name: 'Hibari' },
    { order: 120, charId: 1294, name: 'Ginny' },
    { order: 121, charId: 1264, name: 'Atlas' },
    { order: 122, charId: 1289, name: 'Bluegrass' },
    { order: 123, charId: 525,  name: 'Kikunojo', alias: 'Okiku' },
    { order: 124, charId: 612,  name: 'Tsurujo', alias: 'Otsuru' },
    { order: 125, charId: 541,  name: 'Gerd' },
    { order: 126, charId: 213,  name: 'Nico Olvia' },
    { order: 127, charId: 339,  name: 'Portgas D. Rouge' },
    { order: 128, charId: 457,  name: 'Scarlett' },
    { order: 129, charId: 103,  name: 'Nefertari Titi' },
    { order: 130, charId: 223,  name: 'Victoria Cindry' },
    { order: 131, charId: 257,  name: 'Boa Sandersonia' },
    { order: 132, charId: 258,  name: 'Boa Marigold' },
    { order: 133, charId: 71,   name: 'Miss Monday' },
    { order: 134, charId: 609,  name: 'Ahiru' },
    { order: 135, charId: 683,  name: 'Moda' },
    { order: 136, charId: 463,  name: 'Russian' },
    { order: 137, charId: 503,  name: 'Bao Huang' },
    { order: 138, charId: 624,  name: 'Enishida' },
    { order: 139, charId: 691,  name: 'Miss Catherina' },
    { order: 140, charId: 1247, name: 'Gatherine' },

    // ---- SEPARATE AGE / FORM VARIANTS (Orders 141–152) ----
    { order: 141, extraSlug: 'alvida-pre-df', name: 'Alvida (Pre-Devil Fruit)', alias: 'Iron Mace Alvida', variantGroup: 'alvida', variantTag: 'Pre-DF', saga: 'East Blue', crew: 'Alvida Pirates', race: 'Human', role: 'Original Iron Mace Alvida before eating the Sube Sube no Mi' },
    { order: 142, extraSlug: 'big-mom-28', name: 'Big Mom (Prime · Rocks Era)', alias: 'Charlotte Linlin · Age 28–30', variantGroup: 'big-mom', variantTag: 'Prime · Rocks', saga: 'Four Emperors', crew: 'Rocks / Big Mom Pirates', race: 'Human', role: 'Prime young Charlotte Linlin during the Rocks & God Valley era' },
    { order: 143, extraSlug: 'big-mom-48', name: 'Big Mom (Age 48)', alias: 'Charlotte Linlin · Age 48', variantGroup: 'big-mom', variantTag: 'Age 48', saga: 'Four Emperors', crew: 'Big Mom Pirates', race: 'Human', role: 'Mid-era Emperor Charlotte Linlin at age 48' },
    { order: 144, charId: 380,  name: 'Charlotte Linlin', displayNameOverride: 'Big Mom (Present · Age 68)', alias: 'Charlotte Linlin', variantGroup: 'big-mom', variantTag: 'Age 68' },
    { order: 145, extraSlug: 'shinobu-29', name: 'Shinobu (Prime · Age 29)', alias: '20 Years Ago', variantGroup: 'shinobu', variantTag: 'Prime · Age 29', saga: 'Four Emperors', crew: 'Wano Kunoichi', race: 'Human', role: 'Bewitching kunoichi of Wano 20 years before the Onigashima raid' },
    { order: 146, extraSlug: 'shinobu-slim', name: 'Shinobu (Post-Wano Slim)', alias: 'Post-Ryokugyu', variantGroup: 'shinobu', variantTag: 'Post-Wano', saga: 'Four Emperors', crew: 'Wano Kunoichi', race: 'Human', role: 'Slender restored kunoichi form after Ryokugyu drained her' },
    { order: 147, extraSlug: 'gloriosa-prime', name: 'Gloriosa (Prime · Rocks Era)', alias: 'Young Kuja Empress', variantGroup: 'gloriosa', variantTag: 'Prime · Rocks', saga: 'Summit War', crew: 'Kuja / Rocks Pirates', race: 'Human', role: 'Former Empress of Amazon Lily during the Rocks / God Valley era' },
    { order: 148, charId: 259,  name: 'Gloriosa', displayNameOverride: 'Gloriosa / Elder Nyon (Present)', alias: 'Elder Nyon', variantGroup: 'gloriosa', variantTag: 'Present' },
    { order: 149, extraSlug: 'kokoro-young', name: 'Kokoro (Young Mermaid)', alias: 'Prime Mermaid', variantGroup: 'kokoro', variantTag: 'Young Mermaid', saga: 'Water 7', crew: 'Tom’s Workers', race: 'Mermaid', role: 'Young mermaid Kokoro from Oda’s official SBS illustration' },
    { order: 150, charId: 184,  name: 'Kokoro', displayNameOverride: 'Kokoro (Present)', variantGroup: 'kokoro', variantTag: 'Present' },
    { order: 151, extraSlug: 'tsuru-young', name: 'Tsuru (Young Marine)', alias: 'Prime Vice Admiral', variantGroup: 'tsuru', variantTag: 'Young Marine', saga: 'Summit War', crew: 'Marines', race: 'Human', role: 'Young Marine officer Tsuru alongside Garp & Sengoku' },
    { order: 152, charId: 417,  name: 'Tsuru', displayNameOverride: 'Tsuru (Present)', variantGroup: 'tsuru', variantTag: 'Present' },
    { order: 153, extraSlug: 'carrot-sulong', name: 'Carrot (Sulong Form)', alias: 'Full Moon Mink', variantGroup: 'carrot', variantTag: 'Sulong', saga: 'Four Emperors', crew: 'Mokomo Dukedom', race: 'Mink', role: 'Electrified full-moon Sulong transformation at Whole Cake & Onigashima' },
    { order: 154, extraSlug: 'wanda-sulong', name: 'Wanda (Sulong Form)', alias: 'Full Moon Musketeer', variantGroup: 'wanda', variantTag: 'Sulong', saga: 'Four Emperors', crew: 'Mokomo Dukedom', race: 'Mink', role: 'Full-moon Sulong form of Inuarashi’s Musketeer Squad warrior' }
  ];

  // ---- 4 TOGGLEABLE PRESET PACKS ----
  const PACKS = Object.freeze([
    Object.freeze({
      id: 'altforms',
      icon: '✨',
      label: 'Pre-TS & Alt-Forms',
      shortLabel: 'Alt-Forms',
      description: 'Pre-Timeskip Nami, Robin, Tashigi, Perona & Vivi + Prime Rocks-Era Miss Buckin & Shakky.',
      charIds: Object.freeze([]),
      extraEntries: Object.freeze([
        Object.freeze({ extraSlug: 'nami-pre-ts', name: 'Nami (Pre-Timeskip)', alias: 'East Blue · Short Hair', variantGroup: 'nami', variantTag: 'Pre-TS', saga: 'East Blue', crew: 'Straw Hat Pirates', race: 'Human', role: 'Classic short-hair Navigator of the Straw Hat Pirates (East Blue – Sabaody)' }),
        Object.freeze({ extraSlug: 'robin-pre-ts', name: 'Nico Robin (Pre-Timeskip)', alias: 'Miss All Sunday · Bangs', variantGroup: 'robin', variantTag: 'Pre-TS', saga: 'Alabasta', crew: 'Straw Hat Pirates', race: 'Human', role: 'Iconic Pre-Timeskip Nico Robin with bangs & Baroque Works cowboy hat' }),
        Object.freeze({ extraSlug: 'tashigi-pre-ts', name: 'Tashigi (Pre-Timeskip)', alias: 'Loguetown · Short Hair', variantGroup: 'tashigi', variantTag: 'Pre-TS', saga: 'East Blue', crew: 'Marines', race: 'Human', role: 'Short-haired Marine swordswoman under Captain Smoker' }),
        Object.freeze({ extraSlug: 'perona-pre-ts', name: 'Perona (Pre-Timeskip)', alias: 'Thriller Bark · Ghost Princess', variantGroup: 'perona', variantTag: 'Pre-TS', saga: 'Thriller Bark', crew: 'Thriller Bark Pirates', race: 'Human', role: 'Ghost Princess of Thriller Bark in her original striped gothic look' }),
        Object.freeze({ extraSlug: 'vivi-alabasta', name: 'Nefertari Vivi (Pre-Timeskip)', alias: 'Alabasta Princess', variantGroup: 'vivi', variantTag: 'Pre-TS', saga: 'Alabasta', crew: 'Alabasta Kingdom', race: 'Human', role: 'Princess Vivi during her voyage aboard the Going Merry' }),
        Object.freeze({ extraSlug: 'buckin-prime', name: 'Miss Buckin (Prime · Rocks Era)', alias: 'Young Buckingham Stussy', variantGroup: 'buckin', variantTag: 'Prime · Rocks', saga: 'Final Saga', crew: 'Rocks Pirates / MADS', race: 'Human', role: 'Young self-proclaimed Scientist of MADS & Rocks Pirate (genetic template of Stussy)' }),
        Object.freeze({ extraSlug: 'shakky-prime', name: 'Shakuyaku / Shakky (Prime Empress)', alias: 'Young Kuja Empress', variantGroup: 'shakky', variantTag: 'Prime · Kuja', saga: 'Summit War', crew: 'Kuja Pirates', race: 'Human', role: 'Former Empress of Amazon Lily & Kuja Pirates captain during her pirate prime' })
      ])
    }),
    Object.freeze({
      id: 'wildcards',
      icon: '🃏',
      label: 'Wildcards & Legends',
      shortLabel: 'Wildcards',
      description: 'Dr. Kureha, Catarina Devon, Brûlée, Lola, Chiffon, Dadan, Buckin, Ivankov, Inazuma & more.',
      charIds: Object.freeze([88, 283, 545, 381, 538, 330, 98, 410, 488, 263, 281, 282]),
      extraEntries: Object.freeze([])
    }),
    Object.freeze({
      id: 'charlottes',
      icon: '🍰',
      label: 'All Charlotte Sisters',
      shortLabel: 'Charlottes',
      description: 'Completes the entire Charlotte sisterhood: Compote, Poire, Citron, Joscarpone, Angel, Marble, Maple & more.',
      charIds: Object.freeze([649, 653, 655, 657, 856, 905, 906, 965, 966, 970, 972, 973, 974, 980, 981]),
      extraEntries: Object.freeze([])
    }),
    Object.freeze({
      id: 'husbandos',
      icon: '⚔️',
      label: 'Husbando Mode',
      shortLabel: 'Husbandos',
      description: '52 iconic One Piece men: Zoro, Sanji, Law, Shanks, Ace, Sabo, Mihawk, Katakuri, King, Marco, Crocodile, Doflamingo, Admirals & Gaimon.',
      charIds: Object.freeze([
        0, 9, 36, 279, 333, 244, 1, 47, 92, 553, 496, 288, 327, 58, 122, 254, 315, 414, 621,
        181, 179, 176, 422, 420, 245, 246, 2, 162, 161, 517, 495, 287, 411, 10, 11, 15, 189,
        25, 228, 280, 137, 144, 477, 532, 533, 534, 302, 528, 396, 250, 248, 21
      ]),
      extraEntries: Object.freeze([])
    })
  ]);

  const PACK_BY_ID = Object.freeze(Object.fromEntries(PACKS.map(p => [p.id, p])));
  const PACK_CHAR_TO_PACK = Object.create(null);
  const PACK_EXTRA_BY_KEY = Object.create(null);
  const PACK_EXTRA_TO_PACK = Object.create(null);
  for (const p of PACKS) {
    for (const cid of p.charIds) PACK_CHAR_TO_PACK[cid] = p.id;
    for (const ex of p.extraEntries || []) {
      const k = `hot:${ex.extraSlug}`;
      PACK_EXTRA_BY_KEY[k] = { ...ex, key: k, portrait: `assets/hotness-portraits/${ex.extraSlug}.webp`, packId: p.id, packLabel: p.shortLabel };
      PACK_EXTRA_TO_PACK[k] = p.id;
    }
  }
  const getPackSize = (p) => (p.charIds ? p.charIds.length : 0) + (p.extraEntries ? p.extraEntries.length : 0);

  const BASELINE = Object.freeze(RAW_BASELINE.map(row => {
    const isRoster = Number.isInteger(row.charId);
    const key = isRoster ? `c:${row.charId}` : `hot:${row.extraSlug}`;
    const isAgeVariant = Boolean(row.variantGroup);
    return Object.freeze({
      key,
      articleOrder: row.order,
      charId: isRoster ? row.charId : null,
      extraSlug: row.extraSlug || null,
      name: row.displayNameOverride || row.name,
      displayNameOverride: row.displayNameOverride || null,
      alias: row.alias || null,
      variantGroup: row.variantGroup || null,
      variantTag: row.variantTag || null,
      isAgeVariant,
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
  const VARIANT_GROUPS = Object.create(null);
  for (const b of BASELINE) {
    if (b.variantGroup) {
      if (!VARIANT_GROUPS[b.variantGroup]) VARIANT_GROUPS[b.variantGroup] = [];
      VARIANT_GROUPS[b.variantGroup].push(b.key);
    }
  }

  // ---- INTERACTIVE BADGE DEFINITIONS (20) ----
  const KUJA_KEYS = ['c:256', 'c:257', 'c:258', 'c:259', 'hot:gloriosa-prime', 'c:261', 'c:266', 'c:622', 'c:262', 'c:627', 'c:623', 'c:264', 'c:628', 'c:624'];
  const CHARLOTTE_KEYS = [
    'c:651', 'c:656', 'c:654', 'c:544', 'c:975', 'c:978', 'c:979', 'c:976', 'c:977', 'c:372', 'c:652', 'c:549',
    'c:855', 'c:971', 'c:969', 'c:650', 'c:557', 'c:380', 'hot:big-mom-28', 'hot:big-mom-48',
    ...PACK_BY_ID.charlottes.charIds.map(id => `c:${id}`)
  ];
  const MERMAID_KEYS = ['c:347', 'c:355', 'c:760', 'c:1172', 'c:1169', 'c:1045', 'hot:luca', 'c:236', 'c:1161', 'hot:sora-mermaid', 'c:1042', 'c:1168', 'c:352', 'c:1038', 'hot:kokoro-young', 'c:184'];
  const EXTRA_KEYS = BASELINE.filter(b => b.isExtra && !b.isAgeVariant).map(b => b.key);
  const AGE_VARIANT_KEYS = BASELINE.filter(b => b.isAgeVariant).map(b => b.key);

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
      title: 'Grand Line Completionist',
      tier: 'crimson',
      goal: `Rate every single one of the ${BASELINE.length} baseline characters.`,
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
      id: 'age-connoisseur',
      icon: '⏳',
      title: 'Timeline Connoisseur',
      tier: 'gold',
      goal: 'Rate 6+ separate Age / Form Variant entries (Big Mom, Alvida, Shinobu, Gloriosa, Kokoro, Tsuru).',
      evaluate: (state) => {
        const hits = AGE_VARIANT_KEYS.filter(k => isValidScore(state.ratings[k]));
        const missing = AGE_VARIANT_KEYS.filter(k => !isValidScore(state.ratings[k]));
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
      goal: 'Rate 6+ members of the Charlotte Family.',
      evaluate: (state) => {
        const hits = CHARLOTTE_KEYS.filter(k => isValidScore(state.ratings[k]));
        const missing = CHARLOTTE_KEYS.filter(k => !isValidScore(state.ratings[k]) && BASELINE_BY_KEY[k]);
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
      goal: 'Rate 5+ Fish-Man Island / Water 7 mermaids.',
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
      id: 'bracket-champ',
      icon: '🏆',
      title: 'Hotness Cup Champion',
      tier: 'crimson',
      goal: 'Complete a Hotness Cup Knockout Bracket (8, 16, or 32) and crown a champion.',
      evaluate: (state) => {
        const n = Number(state.bracketsCompleted) || 0;
        return {
          earned: n >= 1,
          current: Math.min(n, 1),
          target: 1,
          matchingKeys: state.lastBracketChampion ? [state.lastBracketChampion] : [],
          missingKeys: []
        };
      }
    },
    {
      id: 'crew-publisher',
      icon: '🌐',
      title: 'Crew Consensus Voice',
      tier: 'silver',
      goal: 'Publish your 1–10 Hotness ranking to the live Crew Consensus leaderboard.',
      evaluate: (state) => {
        const done = Boolean(state.publishedToCrew);
        return {
          earned: done,
          current: done ? 1 : 0,
          target: 1,
          matchingKeys: [],
          missingKeys: []
        };
      }
    },
    {
      id: 'pack-explorer',
      icon: '📦',
      title: 'Expansion Explorer',
      tier: 'bronze',
      goal: 'Toggle on any Preset Pack (Alt-Forms, Wildcards, Charlottes, or Husbando Mode) and rate 3+ pack characters.',
      evaluate: (state) => {
        const packKeys = PACKS.flatMap(p => [
          ...(p.charIds || []).map(id => `c:${id}`),
          ...(p.extraEntries || []).map(ex => `hot:${ex.extraSlug}`)
        ]);
        const hits = packKeys.filter(k => isValidScore(state.ratings[k]));
        return {
          earned: hits.length >= 3,
          current: Math.min(hits.length, 3),
          target: 3,
          matchingKeys: hits.slice(0, 12),
          missingKeys: []
        };
      }
    },
    {
      id: 'wildcard',
      icon: '🃏',
      title: 'Off-Script Wildcard',
      tier: 'bronze',
      goal: 'Add any extra character from the 1,321+ roster and rate them.',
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
    const stats = computeStats(state, poolList);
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
      schemaVersion: 2,
      ratings: {},
      orders,
      skipped: [],
      customCharIds: [],
      enabledPacks: [],
      notes: {},
      pinnedBadges: [],
      duelsCompleted: 0,
      bracketsCompleted: 0,
      lastBracketChampion: null,
      publishedToCrew: false,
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

    const enabledPacks = [];
    if (Array.isArray(raw.enabledPacks)) {
      for (const pid of raw.enabledPacks) {
        if (typeof pid === 'string' && PACK_BY_ID[pid] && !enabledPacks.includes(pid)) {
          enabledPacks.push(pid);
        }
      }
    }
    const enabledPackCharSet = new Set();
    for (const pid of enabledPacks) {
      for (const cid of PACK_BY_ID[pid].charIds) enabledPackCharSet.add(cid);
    }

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
      if (BASELINE_BY_KEY[k] || PACK_EXTRA_BY_KEY[k]) return true;
      if (k.startsWith('c:')) {
        const id = Number(k.slice(2));
        if (Number.isInteger(id) && id >= 0) {
          if (!BASELINE_CHAR_ID_SET.has(id) && !PACK_CHAR_TO_PACK[id]) {
            customSet.add(id);
          }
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

    const bracketsCompleted = Number.isInteger(Number(raw.bracketsCompleted)) && Number(raw.bracketsCompleted) > 0
      ? Math.min(9999, Number(raw.bracketsCompleted))
      : 0;

    const lastBracketChampion = typeof raw.lastBracketChampion === 'string' && validKey(raw.lastBracketChampion)
      ? raw.lastBracketChampion
      : null;

    const publishedToCrew = Boolean(raw.publishedToCrew);

    const captainName = typeof raw.captainName === 'string'
      ? raw.captainName.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 32)
      : '';

    return {
      schemaVersion: 2,
      ratings,
      orders,
      skipped,
      customCharIds: [...customSet],
      enabledPacks,
      notes,
      pinnedBadges,
      duelsCompleted,
      bracketsCompleted,
      lastBracketChampion,
      publishedToCrew,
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

  function moveInScore(state, entryKey, targetIndex) {
    const score = state.ratings && state.ratings[entryKey];
    if (!isValidScore(score)) return state;
    const list = getOrderedKeysInScore(state, score);
    const curIdx = list.indexOf(entryKey);
    if (curIdx < 0 || list.length < 2) return state;
    const clamped = Math.max(0, Math.min(list.length - 1, Number(targetIndex)));
    if (clamped === curIdx) return state;
    const next = [...list];
    next.splice(curIdx, 1);
    next.splice(clamped, 0, entryKey);
    return {
      ...state,
      orders: { ...state.orders, [String(score)]: next }
    };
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

  function togglePack(state, packId) {
    if (!PACK_BY_ID[packId]) return state;
    const current = Array.isArray(state.enabledPacks) ? state.enabledPacks : [];
    if (current.includes(packId)) {
      return { ...state, enabledPacks: current.filter(id => id !== packId) };
    }
    return { ...state, enabledPacks: [...current, packId] };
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

  function computeStats(state, poolOrSize) {
    const isPoolArr = Array.isArray(poolOrSize);
    const poolSize = isPoolArr ? poolOrSize.length : Number(poolOrSize || 0);
    const activeKeySet = isPoolArr ? new Set(poolOrSize.map(x => x.key)) : null;

    const values = [];
    for (const [k, v] of Object.entries(state.ratings || {})) {
      if (!isValidScore(v)) continue;
      if (activeKeySet && !activeKeySet.has(k)) continue;
      values.push(v);
    }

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

  // ---- TOURNAMENT BRACKET CUP ENGINE (8 / 16 / 32 SINGLE-ELIMINATION) ----
  function createBracket(keys, size = 16, opts = {}) {
    const allowed = [8, 16, 32];
    const targetSize = allowed.includes(size) ? size : 16;
    const unique = [...new Set((keys || []).filter(Boolean))];
    if (unique.length < targetSize) return null;
    const selected = opts.shuffle ? shuffleArray(unique).slice(0, targetSize) : unique.slice(0, targetSize);

    // Classic bracket seeding order (1 vs N, 2 vs N-1, ...)
    const matches = [];
    for (let i = 0; i < targetSize / 2; i++) {
      matches.push({ a: selected[i], b: selected[targetSize - 1 - i], winner: null });
    }
    const totalRounds = Math.log2(targetSize);
    return {
      size: targetSize,
      totalRounds,
      entrants: selected,
      rounds: [matches],
      roundIndex: 0,
      matchIndex: 0,
      eliminations: [],
      champion: null,
      runnerUp: null,
      semifinalists: []
    };
  }

  function getBracketRoundLabel(size, roundIndex) {
    const remaining = size / Math.pow(2, roundIndex);
    if (remaining <= 2) return 'Grand Finals';
    if (remaining === 4) return 'Semifinals';
    if (remaining === 8) return 'Quarterfinals';
    return `Round of ${remaining}`;
  }

  function pickBracketWinner(bracket, side) {
    if (!bracket || bracket.champion) return bracket;
    const curRound = bracket.rounds[bracket.roundIndex];
    if (!curRound) return bracket;
    const curMatch = curRound[bracket.matchIndex];
    if (!curMatch) return bracket;

    const winnerKey = side === 'a' ? curMatch.a : curMatch.b;
    const loserKey = side === 'a' ? curMatch.b : curMatch.a;
    const nextRounds = bracket.rounds.map((r, rIdx) =>
      rIdx === bracket.roundIndex
        ? r.map((m, mIdx) => (mIdx === bracket.matchIndex ? { ...m, winner: winnerKey } : m))
        : r
    );
    const nextEliminations = [...bracket.eliminations, { key: loserKey, roundIndex: bracket.roundIndex }];

    // Still more matches in current round
    if (bracket.matchIndex + 1 < curRound.length) {
      return {
        ...bracket,
        rounds: nextRounds,
        matchIndex: bracket.matchIndex + 1,
        eliminations: nextEliminations
      };
    }

    // Current round finished — check if finals
    const winners = nextRounds[bracket.roundIndex].map(m => m.winner);
    if (winners.length === 1) {
      const semiRound = bracket.totalRounds >= 2 ? nextRounds[bracket.totalRounds - 2] : [];
      const semifinalists = semiRound
        .map(m => (m.winner === m.a ? m.b : m.a))
        .filter(Boolean);
      return {
        ...bracket,
        rounds: nextRounds,
        eliminations: nextEliminations,
        champion: winners[0],
        runnerUp: loserKey,
        semifinalists
      };
    }

    // Build next round
    const upcoming = [];
    for (let i = 0; i < winners.length; i += 2) {
      upcoming.push({ a: winners[i], b: winners[i + 1], winner: null });
    }
    return {
      ...bracket,
      rounds: [...nextRounds, upcoming],
      roundIndex: bracket.roundIndex + 1,
      matchIndex: 0,
      eliminations: nextEliminations
    };
  }

  function bracketToScores(bracket) {
    if (!bracket || !bracket.champion) return {};
    const scores = {};
    scores[bracket.champion] = 10;
    if (bracket.runnerUp) scores[bracket.runnerUp] = 9;
    const lastRoundIdx = bracket.totalRounds - 1;
    for (const elim of bracket.eliminations || []) {
      if (elim.key === bracket.runnerUp) continue;
      const roundsFromFinal = lastRoundIdx - elim.roundIndex;
      // Semifinal loser -> 8, QF -> 7, R16 -> 6, R32 -> 5
      scores[elim.key] = Math.max(5, 9 - roundsFromFinal);
    }
    return scores;
  }

  function getBracketChampionPath(bracket) {
    if (!bracket || !bracket.champion) return [];
    const path = [];
    for (let r = 0; r < (bracket.rounds || []).length; r++) {
      const m = (bracket.rounds[r] || []).find(match => match.winner === bracket.champion);
      if (m) {
        const opp = m.a === bracket.champion ? m.b : m.a;
        path.push({
          roundIndex: r,
          roundLabel: getBracketRoundLabel(bracket.size, r),
          opponentKey: opp
        });
      }
    }
    return path;
  }

  // ---- COMPACT URL SHARE CODEC (#hotness?share=...) ----
  // Supports v: 2 (152 baseline + packs + custom) AND backwards-compatible v: 1 (legacy 116 baseline)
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

  function encodeShareCode(state, displayName = '') {
    const chars = [];
    for (let i = 0; i < BASELINE.length; i++) {
      const sc = state.ratings[BASELINE[i].key];
      chars.push(sc === 10 ? 'A' : (sc >= 1 && sc <= 9 ? String(sc) : '0'));
    }
    const ranked = getRankedKeys(state).slice(0, 20).map(({ key }) => {
      const bIdx = BASELINE_INDEX_BY_KEY[key];
      return bIdx !== undefined ? bIdx : key;
    });
    const extraPairs = [];
    const extraHotPairs = [];
    for (const [k, sc] of Object.entries(state.ratings || {})) {
      if (!isValidScore(sc) || BASELINE_BY_KEY[k]) continue;
      if (k.startsWith('c:')) {
        const cid = Number(k.slice(2));
        if (Number.isInteger(cid) && cid >= 0) extraPairs.push([cid, sc]);
      } else if (PACK_EXTRA_BY_KEY[k]) {
        extraHotPairs.push([k.slice(4), sc]);
      }
    }
    const name = String(displayName || state.captainName || '').trim().slice(0, 32);
    const payload = {
      v: 2,
      ...(name ? { n: name } : {}),
      b: chars.join(''),
      ...(ranked.length ? { t: ranked } : {}),
      ...(extraPairs.length ? { x: extraPairs.slice(0, 140) } : {}),
      ...(extraHotPairs.length ? { h: extraHotPairs.slice(0, 60) } : {}),
      ...(state.enabledPacks?.length ? { e: state.enabledPacks } : {}),
      ...(state.pinnedBadges?.length ? { p: state.pinnedBadges.slice(0, 3) } : {})
    };
    return toBase64Url(JSON.stringify(payload));
  }

  function decodeShareCode(code) {
    if (typeof code !== 'string' || !code.trim() || code.length > 6000) return null;
    try {
      const parsed = JSON.parse(fromBase64Url(code.trim()));
      if (!parsed || typeof parsed.b !== 'string') return null;

      let baseSliceLen = 0;
      if (parsed.v === 1 && parsed.b.length === LEGACY_BASELINE_LENGTH) {
        baseSliceLen = LEGACY_BASELINE_LENGTH;
      } else if (parsed.v === 2 && parsed.b.length >= LEGACY_BASELINE_LENGTH && parsed.b.length <= BASELINE.length) {
        baseSliceLen = parsed.b.length;
      } else {
        return null;
      }

      const ratings = {};
      const customCharIds = [];
      const enabledPacks = Array.isArray(parsed.e)
        ? parsed.e.filter(pid => typeof pid === 'string' && PACK_BY_ID[pid])
        : [];

      for (let i = 0; i < baseSliceLen; i++) {
        const ch = parsed.b[i];
        const sc = ch === 'A' ? 10 : (ch >= '1' && ch <= '9' ? Number(ch) : 0);
        if (sc >= 1 && sc <= 10) {
          ratings[BASELINE[i].key] = sc;
        }
      }
      if (Array.isArray(parsed.x)) {
        for (const pair of parsed.x.slice(0, 140)) {
          if (!Array.isArray(pair) || pair.length !== 2) continue;
          const cid = Number(pair[0]);
          const sc = Number(pair[1]);
          if (Number.isInteger(cid) && cid >= 0 && isValidScore(sc)) {
            if (!BASELINE_CHAR_ID_SET.has(cid)) {
              const packId = PACK_CHAR_TO_PACK[cid];
              if (packId) {
                if (!enabledPacks.includes(packId)) enabledPacks.push(packId);
              } else {
                customCharIds.push(cid);
              }
            }
            ratings[`c:${cid}`] = sc;
          }
        }
      }
      if (Array.isArray(parsed.h)) {
        for (const pair of parsed.h.slice(0, 60)) {
          if (!Array.isArray(pair) || pair.length !== 2) continue;
          const slug = String(pair[0] || '');
          const sc = Number(pair[1]);
          const k = `hot:${slug}`;
          if ((PACK_EXTRA_BY_KEY[k] || BASELINE_BY_KEY[k]) && isValidScore(sc)) {
            const packId = PACK_EXTRA_TO_PACK[k];
            if (packId && !enabledPacks.includes(packId)) enabledPacks.push(packId);
            ratings[k] = sc;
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
        enabledPacks,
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
    const stats = computeStats(state, poolList);
    const activeSet = new Set(poolList.map(x => x.key));
    const vals = Object.entries(state.ratings || {})
      .filter(([k, v]) => activeSet.has(k) && isValidScore(v))
      .map(([, v]) => v)
      .sort((a, b) => a - b);

    let median = null;
    if (vals.length > 0) {
      const mid = Math.floor(vals.length / 2);
      median = vals.length % 2 === 1 ? vals[mid] : (vals[mid - 1] + vals[mid]) / 2;
    }
    const medianText = median === null ? '—' : (Number.isInteger(median) ? String(median) : median.toFixed(1));

    let archetype = 'GRAND LINE EXPLORER';
    if (stats.ratedCount >= BASELINE.length) archetype = 'GRAND LINE COMPLETIONIST';
    else if (stats.ratedCount >= 10 && stats.avg >= 8.2) archetype = 'SANJI MODE · DOWN BAD';
    else if (stats.ratedCount >= 10 && stats.avg <= 5.4) archetype = 'HARSH MARINE CRITIC';
    else if (SCORES_ASC.every(s => (stats.counts[s] || 0) > 0)) archetype = 'FULL SPECTRUM JUDGE';
    else if ((stats.counts[10] || 0) >= 8) archetype = 'CROWN COLLECTOR';
    else if (stats.ratedCount >= 25) archetype = 'GRAND LINE CONNOISSEUR';
    else if (stats.ratedCount >= 5) archetype = 'GRAND LINE JUDGE';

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

  function resolvePool(state, charactersById, opts = {}) {
    const map = Object.create(null);
    const list = [];
    for (const base of BASELINE) {
      const char = base.charId !== null && charactersById ? charactersById[base.charId] : null;
      const entry = {
        key: base.key,
        articleOrder: base.articleOrder,
        charId: base.charId,
        char: char || null,
        name: base.displayNameOverride || (char ? char.name : base.name),
        alias: base.alias,
        variantGroup: base.variantGroup,
        variantTag: base.variantTag,
        isAgeVariant: base.isAgeVariant,
        saga: char ? char.saga : (base.saga || 'One Piece'),
        crew: char ? char.crew : (base.crew || '—'),
        race: char ? char.race : (base.race || 'Human'),
        role: char ? char.note : (base.role || ''),
        portrait: base.portrait,
        isBaseline: true,
        isExtra: base.isExtra,
        isCustom: false,
        packId: null,
        packLabel: null
      };
      map[entry.key] = entry;
      list.push(entry);
    }

    const packsToResolve = opts.includeAllPacks
      ? PACKS.map(p => p.id)
      : (Array.isArray(state.enabledPacks) ? state.enabledPacks : []);

    for (const pid of packsToResolve) {
      const pack = PACK_BY_ID[pid];
      if (!pack) continue;
      for (const ex of pack.extraEntries || []) {
        const key = `hot:${ex.extraSlug}`;
        if (map[key]) continue;
        const entry = {
          key,
          articleOrder: 400 + list.length,
          charId: null,
          char: null,
          name: ex.name,
          alias: ex.alias || null,
          variantGroup: ex.variantGroup || null,
          variantTag: ex.variantTag || null,
          isAgeVariant: true,
          saga: ex.saga || 'One Piece',
          crew: ex.crew || '—',
          race: ex.race || 'Human',
          role: ex.role || '',
          portrait: `assets/hotness-portraits/${ex.extraSlug}.webp`,
          isBaseline: false,
          isExtra: true,
          isCustom: false,
          packId: pack.id,
          packLabel: pack.shortLabel
        };
        map[key] = entry;
        list.push(entry);
      }
      for (const cid of pack.charIds || []) {
        const char = charactersById ? charactersById[cid] : null;
        if (!char) continue;
        const key = `c:${cid}`;
        if (map[key]) continue;
        const entry = {
          key,
          articleOrder: 500 + cid,
          charId: cid,
          char,
          name: char.name,
          alias: null,
          variantGroup: null,
          variantTag: null,
          isAgeVariant: false,
          saga: char.saga || 'One Piece',
          crew: char.crew || '—',
          race: char.race || 'Human',
          role: char.note || '',
          portrait: null,
          isBaseline: false,
          isExtra: false,
          isCustom: false,
          packId: pack.id,
          packLabel: pack.shortLabel
        };
        map[key] = entry;
        list.push(entry);
      }
    }

    for (const cid of state.customCharIds || []) {
      const char = charactersById ? charactersById[cid] : null;
      if (!char) continue;
      const key = `c:${cid}`;
      if (map[key]) continue;
      const entry = {
        key,
        articleOrder: 2000 + cid,
        charId: cid,
        char,
        name: char.name,
        alias: null,
        variantGroup: null,
        variantTag: null,
        isAgeVariant: false,
        saga: char.saga || 'One Piece',
        crew: char.crew || '—',
        race: char.race || 'Human',
        role: char.note || '',
        portrait: null,
        isBaseline: false,
        isExtra: false,
        isCustom: true,
        packId: null,
        packLabel: null
      };
      map[key] = entry;
      list.push(entry);
    }
    return { list, map };
  }

  function formatSummaryText(state, poolMap, poolOrSize) {
    const stats = computeStats(state, poolOrSize);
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

  function formatDiscordPost(state, poolMap, poolOrSize, shareUrl = '') {
    const stats = computeStats(state, poolOrSize);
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
      lines.push(`_No ratings yet — jump in and rank all ${BASELINE.length}!_`);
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

  const MAIN_TIER_WEIGHT = Object.freeze({ 'S+': 7, S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 });

  function readMainTierAssignments() {
    try {
      const raw = global.localStorage && global.localStorage.getItem('op-tier-v5');
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return (parsed && typeof parsed.assignments === 'object' && parsed.assignments) ? parsed.assignments : {};
    } catch {
      return {};
    }
  }

  function computeCrossInsights(state, mainAssignments, poolMap) {
    const overlap = [];
    for (const [key, hotScore] of Object.entries(state.ratings || {})) {
      if (!isValidScore(hotScore)) continue;
      const entry = poolMap[key];
      if (!entry || entry.charId === null) continue;
      const mainTier = mainAssignments ? (mainAssignments[entry.charId] || mainAssignments[String(entry.charId)]) : null;
      if (!mainTier || !MAIN_TIER_WEIGHT[mainTier]) continue;
      overlap.push({
        key,
        entry,
        hotScore,
        mainTier,
        tierWeight: MAIN_TIER_WEIGHT[mainTier]
      });
    }
    const totalPackage = overlap
      .filter(x => (x.mainTier === 'S+' || x.mainTier === 'S') && x.hotScore >= 9)
      .sort((a, b) => (b.hotScore + b.tierWeight) - (a.hotScore + a.tierWeight))
      .slice(0, 6);
    const guiltyPleasures = overlap
      .filter(x => x.hotScore >= 8 && x.tierWeight <= 3)
      .sort((a, b) => (b.hotScore - b.tierWeight) - (a.hotScore - a.tierWeight))
      .slice(0, 6);
    const pureRespect = overlap
      .filter(x => x.tierWeight >= 5 && x.hotScore <= 5)
      .sort((a, b) => (b.tierWeight - b.hotScore) - (a.tierWeight - a.hotScore))
      .slice(0, 6);

    const highTier = overlap.filter(x => x.tierWeight >= 5);
    const lowTier = overlap.filter(x => x.tierWeight <= 3);
    const highTierHotAvg = highTier.length ? (highTier.reduce((a, b) => a + b.hotScore, 0) / highTier.length) : null;
    const lowTierHotAvg = lowTier.length ? (lowTier.reduce((a, b) => a + b.hotScore, 0) / lowTier.length) : null;

    return {
      overlapCount: overlap.length,
      totalPackage,
      guiltyPleasures,
      pureRespect,
      highTierHotAvg,
      lowTierHotAvg
    };
  }

  function resolveSagaBg(sagaColors, saga) {
    const c = sagaColors && saga ? sagaColors[saga] : null;
    if (Array.isArray(c) && c[1]) return c[1];
    if (typeof c === 'string' && c) return c;
    return '#2b596e';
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
    const [subView, setSubView] = useState('judge'); // 'judge' | 'board' | 'duel' | 'bracket' | 'crew' | 'badges' | 'roster'
    const [queueOrder, setQueueOrder] = useState(() => BASELINE.map(b => b.key));
    const [queueFilter, setQueueFilter] = useState('all'); // 'all' | 'canon' | 'variants' | 'extras' | 'packs'
    const [badgeFocus, setBadgeFocus] = useState(null);
    const [historyStack, setHistoryStack] = useState([]);
    const [sessionVisited, setSessionVisited] = useState([]);
    const [revisitIdx, setRevisitIdx] = useState(null);
    const [lastPulse, setLastPulse] = useState(null);
    const [noteDraft, setNoteDraft] = useState('');
    const [editingKey, setEditingKey] = useState(null);
    const [zoomEntry, setZoomEntry] = useState(null);
    const [dragInfo, setDragInfo] = useState(null);
    const [dropTarget, setDropTarget] = useState(null);
    const [unrankedOpen, setUnrankedOpen] = useState(false);
    const [unrankedQuery, setUnrankedQuery] = useState('');

    // Badges UI state
    const [badgeFilter, setBadgeFilter] = useState('all');
    const [selectedBadgeId, setSelectedBadgeId] = useState(null);
    const [badgeToast, setBadgeToast] = useState(null);
    const prevEarnedRef = useRef(null);

    // Shared friend list state
    const [sharedFriend, setSharedFriend] = useState(() => readShareParamFromHash());
    const [shareDrawerOpen, setShareDrawerOpen] = useState(false);
    const [shareFriendFullOpen, setShareFriendFullOpen] = useState(false);

    // PNG Preview Modal state
    const [pngPreview, setPngPreview] = useState(null);
    const [pngCopyMsg, setPngCopyMsg] = useState('');

    // Roster & Share state
    const [rosterQuery, setRosterQuery] = useState('');
    const [rosterScoreFilter, setRosterScoreFilter] = useState('all');
    const [addQuery, setAddQuery] = useState('');
    const [addOpen, setAddOpen] = useState(false);
    const [copyNotice, setCopyNotice] = useState('');
    const [pngBusy, setPngBusy] = useState(false);
    const importInputRef = useRef(null);

    // Duel & Bracket Cup state
    const [duelState, setDuelState] = useState(null);
    const [bracketSize, setBracketSize] = useState(16);
    const [bracketSource, setBracketSource] = useState('pool'); // 'pool' | 'top' | 'unrated' | 'variants'
    const [bracketState, setBracketState] = useState(null);
    const [bracketApplied, setBracketApplied] = useState(false);
    const [bracketTreeOpen, setBracketTreeOpen] = useState(false);

    // Crew Consensus & Cross-Device Passcode state
    const [crewSummary, setCrewSummary] = useState(null);
    const [crewLoading, setCrewLoading] = useState(false);
    const [crewError, setCrewError] = useState('');
    const [crewStatus, setCrewStatus] = useState('');
    const [crewPublishing, setCrewPublishing] = useState(false);
    const [myCrewSubId, setMyCrewSubId] = useState(() => {
      try { return (global.localStorage && global.localStorage.getItem(CREW_SUB_ID_KEY)) || ''; } catch { return ''; }
    });
    const [myCrewPasscode, setMyCrewPasscode] = useState(() => {
      try { return (global.localStorage && global.localStorage.getItem(CREW_PASSCODE_KEY)) || ''; } catch { return ''; }
    });
    const [restoreCodeInput, setRestoreCodeInput] = useState('');
    const [restoreBusy, setRestoreBusy] = useState(false);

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
      [state.customCharIds, state.enabledPacks, charactersById]
    );

    // Universal lookup map (includes all packs + custom + any friend/crew IDs) for Crew Consensus & Friend Compare
    const universalMap = useMemo(() => {
      const extraIds = new Set(state.customCharIds || []);
      if (sharedFriend && sharedFriend.state) {
        for (const cid of sharedFriend.state.customCharIds || []) extraIds.add(cid);
        for (const k of Object.keys(sharedFriend.state.ratings || {})) {
          if (k.startsWith('c:')) extraIds.add(Number(k.slice(2)));
        }
      }
      if (crewSummary && Array.isArray(crewSummary.leaderboard)) {
        for (const row of crewSummary.leaderboard) {
          if (row.key && row.key.startsWith('c:')) extraIds.add(Number(row.key.slice(2)));
        }
      }
      return resolvePool({ ...state, customCharIds: [...extraIds] }, charactersById, { includeAllPacks: true }).map;
    }, [state, sharedFriend, crewSummary, charactersById]);

    const stats = useMemo(
      () => computeStats(state, poolList),
      [state.ratings, poolList]
    );

    const badgeResults = useMemo(
      () => evaluateBadges(state, poolList, poolMap),
      [state.ratings, state.customCharIds, state.enabledPacks, state.duelsCompleted, state.bracketsCompleted, state.publishedToCrew, poolList, poolMap]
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

    useEffect(() => {
      if (!badgeToast) return;
      const t = setTimeout(() => setBadgeToast(null), 7000);
      return () => clearTimeout(t);
    }, [badgeToast]);

    const activePinnedBadges = useMemo(() => {
      const earnedSet = new Set(earnedBadgeIds);
      return (state.pinnedBadges || [])
        .filter(id => earnedSet.has(id) && BADGE_BY_ID[id])
        .map(id => BADGE_BY_ID[id]);
    }, [state.pinnedBadges, earnedBadgeIds]);

    // Crew Consensus fetch
    const fetchCrewSummary = useCallback(async () => {
      setCrewLoading(true);
      setCrewError('');
      try {
        const res = await fetch('/api/hotness/summary', { headers: { Accept: 'application/json' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setCrewSummary(data);
      } catch (err) {
        setCrewError('Crew Consensus server is unavailable right now (your local rankings are still safely saved).');
      } finally {
        setCrewLoading(false);
      }
    }, []);

    useEffect(() => {
      if (subView === 'crew' && !crewSummary && !crewLoading) {
        fetchCrewSummary();
      }
    }, [subView, crewSummary, crewLoading, fetchCrewSummary]);

    async function handlePublishToCrew() {
      if (crewPublishing) return;
      if (Object.keys(state.ratings || {}).length < 1) {
        setCrewStatus('Rate at least 1 character (1–10) before publishing to Crew Consensus!');
        return;
      }
      setCrewPublishing(true);
      setCrewStatus('Publishing your 1–10 Hotness list to Crew Consensus…');
      setCrewError('');
      try {
        const existingToken = global.localStorage ? global.localStorage.getItem(CREW_TOKEN_KEY) : null;
        const existingPasscode = global.localStorage ? global.localStorage.getItem(CREW_PASSCODE_KEY) : null;
        const rankedTop = getRankedKeys(state).slice(0, 25).map(r => r.key);
        const res = await fetch('/api/hotness/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            editToken: existingToken || undefined,
            passcode: existingPasscode || undefined,
            displayName: state.captainName || 'Anonymous Pirate',
            ratings: state.ratings,
            pinnedBadges: activePinnedBadges.map(b => b.id),
            topOrder: rankedTop,
            enabledPacks: state.enabledPacks || []
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        try {
          if (global.localStorage) {
            global.localStorage.setItem(CREW_TOKEN_KEY, data.editToken);
            global.localStorage.setItem(CREW_SUB_ID_KEY, data.id);
            if (data.passcode) global.localStorage.setItem(CREW_PASSCODE_KEY, data.passcode);
          }
        } catch { /* ignore */ }
        setMyCrewSubId(data.id);
        if (data.passcode) setMyCrewPasscode(data.passcode);
        setState(prev => ({ ...prev, publishedToCrew: true }));
        setCrewStatus(`Published ${data.ratedCount} ratings as "${data.displayName}" (Avg ${data.avgScore}/10)!`);
        await fetchCrewSummary();
      } catch (err) {
        setCrewError(`Could not publish: ${err && err.message ? err.message : 'network error'}`);
        setCrewStatus('');
      } finally {
        setCrewPublishing(false);
      }
    }

    async function handleRestoreFromPasscode(ev) {
      if (ev && ev.preventDefault) ev.preventDefault();
      const raw = restoreCodeInput.trim();
      if (restoreBusy || !raw) return;
      setRestoreBusy(true);
      setCrewError('');
      setCrewStatus('Restoring your Hotness list from Crew Passcode…');
      try {
        const res = await fetch('/api/hotness/restore', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: raw })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        const orders = {};
        for (const s of SCORES_DESC) orders[String(s)] = [];
        for (const k of data.topOrder || []) {
          const sc = data.ratings && data.ratings[k];
          if (isValidScore(sc) && !orders[String(sc)].includes(k)) orders[String(sc)].push(k);
        }
        const restored = validate({
          ratings: data.ratings || {},
          orders,
          enabledPacks: data.enabledPacks || [],
          pinnedBadges: data.pinnedBadges || [],
          captainName: data.displayName || '',
          publishedToCrew: true
        });
        try {
          if (global.localStorage) {
            global.localStorage.setItem(CREW_TOKEN_KEY, data.editToken);
            global.localStorage.setItem(CREW_SUB_ID_KEY, data.id);
            global.localStorage.setItem(CREW_PASSCODE_KEY, data.passcode);
          }
        } catch { /* ignore */ }
        setMyCrewSubId(data.id);
        setMyCrewPasscode(data.passcode);
        setState(restored);
        setRestoreCodeInput('');
        setCrewStatus(`Restored ${data.ratedCount} ratings for "${data.displayName}"!`);
        await fetchCrewSummary();
      } catch (err) {
        setCrewError(`Restore failed: ${err && err.message ? err.message : 'invalid passcode'}`);
        setCrewStatus('');
      } finally {
        setRestoreBusy(false);
      }
    }

    async function handleDeleteMyCrewSubmission() {
      if (!myCrewSubId) return;
      if (!global.confirm('Remove your published 1–10 list from the Crew Consensus leaderboard? Your local browser save will stay intact.')) return;
      try {
        const existingToken = global.localStorage ? global.localStorage.getItem(CREW_TOKEN_KEY) : null;
        const res = await fetch(`/api/hotness/submissions/${encodeURIComponent(myCrewSubId)}`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ editToken: existingToken })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
        try {
          if (global.localStorage) {
            global.localStorage.removeItem(CREW_TOKEN_KEY);
            global.localStorage.removeItem(CREW_SUB_ID_KEY);
            global.localStorage.removeItem(CREW_PASSCODE_KEY);
          }
        } catch { /* ignore */ }
        setMyCrewSubId('');
        setMyCrewPasscode('');
        setCrewStatus('Removed your submission from Crew Consensus.');
        await fetchCrewSummary();
      } catch (err) {
        setCrewError(`Could not remove submission: ${err && err.message ? err.message : 'error'}`);
      }
    }

    function openCrewMemberCompare(sub) {
      if (!sub || !sub.ratings) return;
      const orders = {};
      for (const s of SCORES_DESC) orders[String(s)] = [];
      for (const k of sub.topOrder || []) {
        const sc = sub.ratings[k];
        if (isValidScore(sc) && !orders[String(sc)].includes(k)) {
          orders[String(sc)].push(k);
        }
      }
      const friendValidated = validate({
        ratings: sub.ratings,
        orders,
        pinnedBadges: sub.pinnedBadges || [],
        captainName: sub.displayName || 'Crew Member'
      });
      setSharedFriend({
        captainName: sub.displayName || 'Crew Member',
        state: friendValidated
      });
      setShareFriendFullOpen(false);
      try { global.scrollTo({ top: 0, behavior: 'smooth' }); } catch { /* ignore */ }
    }

    // Friend pool & comparison
    const friendCompare = useMemo(() => {
      if (!sharedFriend) return null;
      const friendStats = computeStats(sharedFriend.state, Object.keys(sharedFriend.state.ratings || {}).length || BASELINE.length);
      const friendRanked = getRankedKeys(sharedFriend.state).filter(r => universalMap[r.key]);
      const comparison = compareHotnessLists(state, sharedFriend.state, universalMap);
      return {
        captainName: sharedFriend.captainName,
        state: sharedFriend.state,
        stats: friendStats,
        ranked: friendRanked,
        combinedMap: universalMap,
        comparison,
        pinnedBadges: (sharedFriend.state.pinnedBadges || []).map(id => BADGE_BY_ID[id]).filter(Boolean)
      };
    }, [sharedFriend, state, universalMap]);

    // Keep queueOrder synced with pack toggles & custom additions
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
        if (queueFilter === 'canon') return !entry.isExtra && !entry.packId;
        if (queueFilter === 'variants') return entry.isAgeVariant;
        if (queueFilter === 'extras') return entry.isExtra && !entry.isAgeVariant;
        if (queueFilter === 'packs') return Boolean(entry.packId || entry.isCustom);
        return true;
      };
      const primary = queueOrder.filter(k => matching(k) && !Object.prototype.hasOwnProperty.call(state.ratings, k) && !skipSet.has(k));
      const deferred = queueOrder.filter(k => matching(k) && !Object.prototype.hasOwnProperty.call(state.ratings, k) && skipSet.has(k));
      return [...primary, ...deferred];
    }, [queueOrder, queueFilter, badgeFocus, state.ratings, state.skipped, poolMap]);

    const isRevisiting = revisitIdx !== null && sessionVisited[revisitIdx] && poolMap[sessionVisited[revisitIdx]];
    const currentKey = isRevisiting ? sessionVisited[revisitIdx] : (unratedQueue[0] || null);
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
        setSessionVisited(prev => {
          const filtered = prev.filter(k => k !== entryKey);
          return [...filtered.slice(-39), entryKey];
        });
        // If revisiting, step forward towards live queue
        setRevisitIdx(prevIdx => {
          if (prevIdx === null) return null;
          return prevIdx + 1 >= sessionVisited.length ? null : prevIdx + 1;
        });
      }
    }, [sessionVisited.length]);

    const handleSkip = useCallback((entryKey) => {
      if (!entryKey) return;
      if (revisitIdx !== null) {
        setRevisitIdx(prev => (prev + 1 >= sessionVisited.length ? null : prev + 1));
        return;
      }
      setState(prev => {
        setHistoryStack(h => [...h.slice(-29), prev]);
        return skipEntry(prev, entryKey);
      });
      setQueueOrder(prev => [...prev.filter(k => k !== entryKey), entryKey]);
    }, [revisitIdx, sessionVisited.length]);

    const handleStepPrev = useCallback(() => {
      if (!sessionVisited.length) return;
      setRevisitIdx(prev => {
        if (prev === null) return sessionVisited.length - 1;
        return Math.max(0, prev - 1);
      });
    }, [sessionVisited.length]);

    const handleStepNext = useCallback(() => {
      if (revisitIdx === null) return;
      setRevisitIdx(prev => (prev + 1 >= sessionVisited.length ? null : prev + 1));
    }, [revisitIdx, sessionVisited.length]);

    const handleUndo = useCallback(() => {
      setHistoryStack(prev => {
        if (!prev.length) return prev;
        const last = prev[prev.length - 1];
        setState(last);
        setRevisitIdx(null);
        return prev.slice(0, -1);
      });
    }, []);

    const handleShuffle = useCallback(() => {
      setRevisitIdx(null);
      setQueueOrder(prev => shuffleArray(prev));
    }, []);

    const handleResetOrder = useCallback(() => {
      setRevisitIdx(null);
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

    // Bracket launch helper
    function launchBracket(sizeOverride = null) {
      const sz = sizeOverride || bracketSize;
      let candidates = [];
      if (bracketSource === 'top') {
        candidates = getRankedKeys(state).map(r => r.key).filter(k => poolMap[k]);
        if (candidates.length < sz) {
          const rest = shuffleArray(poolList.map(x => x.key).filter(k => !candidates.includes(k)));
          candidates = [...candidates, ...rest];
        }
      } else if (bracketSource === 'unrated') {
        candidates = shuffleArray(poolList.filter(x => !state.ratings[x.key]).map(x => x.key));
      } else if (bracketSource === 'variants') {
        const vKeys = poolList.filter(x => x.isAgeVariant).map(x => x.key);
        const fill = shuffleArray(poolList.filter(x => !x.isAgeVariant).map(x => x.key));
        candidates = [...shuffleArray(vKeys), ...fill];
      } else {
        candidates = shuffleArray(poolList.map(x => x.key));
      }
      const next = createBracket(candidates, sz, { shuffle: bracketSource !== 'top' });
      if (!next) {
        setCopyNotice(`Need at least ${sz} characters in this filter to start a ${sz}-character bracket.`);
        return;
      }
      setBracketState(next);
      setBracketApplied(false);
    }

    function handlePickBracket(side) {
      setBracketState(prev => {
        if (!prev || prev.champion) return prev;
        const next = pickBracketWinner(prev, side);
        if (next && next.champion && !prev.champion) {
          setState(s => ({
            ...s,
            bracketsCompleted: (Number(s.bracketsCompleted) || 0) + 1,
            lastBracketChampion: next.champion
          }));
        }
        return next;
      });
    }

    function handleApplyBracketScores() {
      if (!bracketState || !bracketState.champion) return;
      const mapped = bracketToScores(bracketState);
      setState(prev => {
        let next = prev;
        for (const [k, sc] of Object.entries(mapped)) {
          next = setScore(next, k, sc);
        }
        return next;
      });
      setBracketApplied(true);
      setCopyNotice(`Applied 1–10 Hotness scores for all ${Object.keys(mapped).length} bracket entrants!`);
    }

    // Keyboard shortcuts for Judge, Duel & Bracket Cup
    useEffect(() => {
      const onKeyDown = (ev) => {
        if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
        const tag = ev.target && ev.target.tagName ? ev.target.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea' || tag === 'select' || (ev.target && ev.target.isContentEditable)) return;

        if (editingKey || selectedBadgeId || zoomEntry || pngPreview) {
          if (ev.key === 'Escape') {
            ev.preventDefault();
            setEditingKey(null);
            setSelectedBadgeId(null);
            setZoomEntry(null);
            setPngPreview(null);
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
          } else if (ev.key === 'ArrowLeft' || ev.key === '[') {
            ev.preventDefault();
            handleStepPrev();
          } else if (ev.key === 'ArrowRight' || ev.key === ']') {
            ev.preventDefault();
            handleStepNext();
          }
        } else if (subView === 'duel' && duelState) {
          if (ev.key === 'ArrowLeft' || ev.key === '1') {
            ev.preventDefault();
            pickDuelWinner('placed');
          } else if (ev.key === 'ArrowRight' || ev.key === '2') {
            ev.preventDefault();
            pickDuelWinner('candidate');
          }
        } else if (subView === 'bracket' && bracketState && !bracketState.champion) {
          if (ev.key === 'ArrowLeft' || ev.key === '1') {
            ev.preventDefault();
            handlePickBracket('a');
          } else if (ev.key === 'ArrowRight' || ev.key === '2') {
            ev.preventDefault();
            handlePickBracket('b');
          }
        }
      };
      global.addEventListener('keydown', onKeyDown);
      return () => global.removeEventListener('keydown', onKeyDown);
    }, [subView, currentEntry, editingKey, selectedBadgeId, zoomEntry, pngPreview, noteDraft, duelState, bracketState, applyScore, handleSkip, handleUndo, handleShuffle, handleStepPrev, handleStepNext]);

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

    // ---- PORTRAIT RENDERER (ROSTER + EXTRA/VARIANT WEBP) ----
    function renderEntryPortrait(entry, size, opts = {}) {
      const rounded = opts.rounded !== undefined ? opts.rounded : 8;
      if (entry.char && !entry.portrait && PortraitComponent) {
        return e(PortraitComponent, {
          char: entry.char,
          size,
          rounded,
          className: opts.className || ''
        });
      }
      const style = {
        width: size,
        height: opts.tall ? Math.round(size * 1.15) : size,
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

    // ---- LIVE PNG PREVIEW MODAL HELPER ----
    async function openCanvasPreview(canvas, title, filename) {
      const dataUrl = canvas.toDataURL('image/png');
      const blob = await new Promise(resolve => {
        try { canvas.toBlob(b => resolve(b || null), 'image/png'); } catch { resolve(null); }
      });
      setPngCopyMsg('');
      setPngPreview({
        title,
        filename,
        dataUrl,
        blob,
        width: canvas.width,
        height: canvas.height
      });
    }

    async function handleCopyPreviewImage() {
      if (!pngPreview || !pngPreview.blob) {
        setPngCopyMsg('Click Download PNG to save the image directly.');
        return;
      }
      try {
        if (!global.navigator || !global.navigator.clipboard || typeof global.ClipboardItem === 'undefined') {
          throw new Error('Clipboard image API unavailable in this browser');
        }
        await global.navigator.clipboard.write([new global.ClipboardItem({ 'image/png': pngPreview.blob })]);
        setPngCopyMsg('Copied PNG image to clipboard — paste straight into Discord or Messages!');
      } catch {
        setPngCopyMsg('Browser blocked direct image copy — use Download PNG below.');
      }
    }

    function handleDownloadPreviewImage() {
      if (!pngPreview || !pngPreview.dataUrl) return;
      const a = document.createElement('a');
      a.href = pngPreview.dataUrl;
      a.download = pngPreview.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setPngCopyMsg(`Downloaded ${pngPreview.filename}!`);
    }

    // ---- COMPLETE BREAKDOWN SCORECARD PNG (1280px wide, opens Live Preview Modal) ----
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

        const imgCache = new Map();
        const getImg = async (entry) => {
          if (!entry) return null;
          if (imgCache.has(entry.key)) return imgCache.get(entry.key);
          const loaded = await loadCanvasImage(getPortraitSrc(entry));
          imgCache.set(entry.key, loaded);
          return loaded;
        };

        const bgGrad = ctx.createLinearGradient(0, 0, W, H);
        bgGrad.addColorStop(0, '#0c202c');
        bgGrad.addColorStop(0.5, '#153142');
        bgGrad.addColorStop(1, '#231320');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(223, 192, 124, 0.52)';
        ctx.lineWidth = 3;
        ctx.strokeRect(14, 14, W - 28, H - 28);
        ctx.strokeStyle = 'rgba(223, 192, 124, 0.18)';
        ctx.lineWidth = 1;
        ctx.strokeRect(22, 22, W - 44, H - 44);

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

        const ay = HEADER_H;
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

          ctx.fillStyle = i === 0 ? '#b81d33' : 'rgba(10, 22, 30, 0.88)';
          ctx.beginPath();
          ctx.roundRect(cx + 12, cy + 12, 34, 22, 5);
          ctx.fill();
          ctx.fillStyle = '#fff5df';
          ctx.font = '800 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(`#${i + 1}`, cx + 29, cy + 27);

          const sm = SCORE_META[item.score];
          ctx.fillStyle = sm.bg;
          ctx.beginPath();
          ctx.roundRect(cx + cardW - 54, cy + 12, 42, 22, 5);
          ctx.fill();
          ctx.fillStyle = sm.text;
          ctx.fillText(`${item.score}/10`, cx + cardW - 33, cy + 27);
          ctx.textAlign = 'left';

          ctx.fillStyle = '#fff6e4';
          ctx.font = 'bold 14.5px Georgia, serif';
          const shortName = entry.name.length > 17 ? entry.name.slice(0, 16) + '…' : entry.name;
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
            ctx.font = 'bold 14.5px Georgia, serif';
            const nm = entry.name.length > 18 ? entry.name.slice(0, 17) + '…' : entry.name;
            ctx.fillText(nm, coldX + 92, ry + 28);
            ctx.fillStyle = '#9db5b4';
            ctx.font = '600 11.5px system-ui, sans-serif';
            ctx.fillText((entry.saga || '').slice(0, 22), coldX + 92, ry + 48);
          }
        }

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

        ctx.fillStyle = 'rgba(223, 192, 124, 0.72)';
        ctx.font = '600 12.5px system-ui, sans-serif';
        ctx.fillText(
          `One Piece Ranker · Hotness Breakdown (1–10) · ${new Date().toISOString().slice(0, 10)} · onepiece.srv1317283.hstgr.cloud/#hotness`,
          PAD,
          H - 28
        );

        await openCanvasPreview(
          canvas,
          'Complete Breakdown Scorecard PNG',
          `one-piece-hotness-breakdown-${new Date().toISOString().slice(0, 10)}.png`
        );
        setCopyNotice('');
      } catch (err) {
        setCopyNotice(`Scorecard export failed: ${err && err.message ? err.message : 'unknown error'}`);
      } finally {
        setPngBusy(false);
      }
    }

    // ---- FULL 10 -> 1 TIER CHART PNG (opens Live Preview Modal) ----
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

        await openCanvasPreview(
          canvas,
          '10 → 1 Tier Chart PNG',
          `one-piece-hotness-1-to-10-${new Date().toISOString().slice(0, 10)}.png`
        );
        setCopyNotice('');
      } catch (err) {
        setCopyNotice(`PNG export failed: ${err && err.message ? err.message : 'unknown error'}`);
      } finally {
        setPngBusy(false);
      }
    }

    // ---- BRACKET CUP CHAMPION PNG (1200x675, opens Live Preview Modal) ----
    async function exportBracketPng() {
      if (pngBusy || !bracketState || !bracketState.champion) return;
      setPngBusy(true);
      try {
        const W = 1200;
        const H = 675;
        const canvas = document.createElement('canvas');
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#0c202c');
        bg.addColorStop(0.55, '#193547');
        bg.addColorStop(1, '#2b1322');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = '#dfc07c';
        ctx.lineWidth = 3;
        ctx.strokeRect(18, 18, W - 36, H - 36);

        const who = state.captainName ? `${state.captainName.toUpperCase()}’S ` : '';
        ctx.fillStyle = '#dfc07c';
        ctx.font = '700 14px system-ui, sans-serif';
        ctx.fillText(`🏆 ${bracketState.size}-CHARACTER KNOCKOUT TOURNAMENT`, 48, 62);
        ctx.fillStyle = '#fff5e0';
        ctx.font = 'bold 34px Georgia, serif';
        ctx.fillText(`${who}ONE PIECE HOTNESS CUP CHAMPION`, 48, 104);

        const drawCard = async (entry, x, y, w, h, badgeLabel, accent) => {
          if (!entry) return;
          ctx.fillStyle = 'rgba(10, 24, 34, 0.88)';
          ctx.strokeStyle = accent;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(x, y, w, h, 14);
          ctx.fill();
          ctx.stroke();

          const img = await loadCanvasImage(getPortraitSrc(entry));
          const imgH = h - 92;
          ctx.fillStyle = '#08151d';
          ctx.beginPath();
          ctx.roundRect(x + 10, y + 10, w - 20, imgH, 10);
          ctx.fill();
          if (img && img.naturalWidth > 0) {
            const sc = Math.max((w - 20) / img.naturalWidth, imgH / img.naturalHeight);
            const dw = img.naturalWidth * sc;
            const dh = img.naturalHeight * sc;
            ctx.save();
            ctx.beginPath();
            ctx.roundRect(x + 10, y + 10, w - 20, imgH, 10);
            ctx.clip();
            ctx.drawImage(img, x + 10 + (w - 20 - dw) / 2, y + 10 + Math.min(0, (imgH - dh) * 0.14), dw, dh);
            ctx.restore();
          }

          ctx.fillStyle = accent;
          ctx.beginPath();
          ctx.roundRect(x + 18, y + 18, 128, 26, 13);
          ctx.fill();
          ctx.fillStyle = '#181005';
          ctx.font = '800 12px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(badgeLabel, x + 82, y + 35);
          ctx.textAlign = 'left';

          ctx.fillStyle = '#fff6e4';
          ctx.font = 'bold 20px Georgia, serif';
          const nm = entry.name.length > 20 ? entry.name.slice(0, 19) + '…' : entry.name;
          ctx.fillText(nm, x + 14, y + h - 46);
          ctx.fillStyle = '#9db5b4';
          ctx.font = '600 13px system-ui, sans-serif';
          ctx.fillText((entry.saga || '').slice(0, 26), x + 14, y + h - 22);
        };

        await drawCard(universalMap[bracketState.champion], 48, 126, 340, 446, '👑 CHAMPION', '#f2c15a');
        await drawCard(universalMap[bracketState.runnerUp], 418, 152, 270, 420, '🥈 RUNNER-UP', '#d4d9e2');
        if (bracketState.semifinalists[0]) {
          await drawCard(universalMap[bracketState.semifinalists[0]], 714, 184, 206, 388, '🥉 SEMIFINAL', '#d6976a');
        }
        if (bracketState.semifinalists[1]) {
          await drawCard(universalMap[bracketState.semifinalists[1]], 944, 184, 206, 388, '🥉 SEMIFINAL', '#d6976a');
        }

        // Road to the Crown mini bracket path strip
        const road = getBracketChampionPath(bracketState);
        if (road.length > 0) {
          ctx.fillStyle = 'rgba(10, 24, 34, 0.78)';
          ctx.strokeStyle = 'rgba(223, 192, 124, 0.35)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(48, 586, W - 96, 42, 8);
          ctx.fill();
          ctx.stroke();

          const pathStr = road
            .map(step => {
              const opp = universalMap[step.opponentKey];
              const oppName = opp ? (opp.name.length > 15 ? opp.name.slice(0, 14) + '…' : opp.name) : '?';
              return `${step.roundLabel.replace('Quarterfinals', 'QF').replace('Semifinals', 'SF').replace('Grand Finals', 'Final').replace('Round of ', 'R')}: def. ${oppName}`;
            })
            .join('  →  ');
          ctx.fillStyle = '#dfc07c';
          ctx.font = '700 11.5px system-ui, sans-serif';
          ctx.fillText('ROAD TO THE CROWN:', 62, 611);
          ctx.fillStyle = '#f8ebd0';
          ctx.font = '600 12px system-ui, sans-serif';
          ctx.fillText(pathStr, 206, 611, W - 266);
        }

        ctx.fillStyle = 'rgba(223, 192, 124, 0.72)';
        ctx.font = '600 12.5px system-ui, sans-serif';
        ctx.fillText(`One Piece Ranker · Hotness Cup (${bracketState.size}-Character Bracket) · onepiece.srv1317283.hstgr.cloud/#hotness`, 48, H - 24);

        await openCanvasPreview(
          canvas,
          'Hotness Cup Champion PNG',
          `one-piece-hotness-cup-${bracketState.size}-${new Date().toISOString().slice(0, 10)}.png`
        );
      } catch (err) {
        setCopyNotice(`Bracket PNG export failed: ${err && err.message ? err.message : 'unknown error'}`);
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
      const text = formatDiscordPost(state, poolMap, poolList, shareUrl);
      try {
        await navigator.clipboard.writeText(text);
        setCopyNotice('Copied Discord-formatted Hotness post + compare link!');
      } catch {
        setCopyNotice('Could not access clipboard — use the text summary below.');
      }
    }

    async function handleNativeShare() {
      const text = formatDiscordPost(state, poolMap, poolList, '');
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
        if (rosterScoreFilter === 'variants' && !entry.isAgeVariant) return false;
        if (rosterScoreFilter === 'extras' && !(entry.isExtra && !entry.isAgeVariant)) return false;
        if (rosterScoreFilter === 'packs' && !entry.packId) return false;
        if (rosterScoreFilter === 'custom' && !entry.isCustom) return false;
        if (/^\d+$/.test(rosterScoreFilter) && sc !== Number(rosterScoreFilter)) return false;
        if (q) {
          const hay = normalizeSearch(`${entry.name} ${entry.alias || ''} ${entry.variantTag || ''} ${entry.saga || ''} ${entry.crew || ''} ${entry.role || ''}`);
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
      () => formatSummaryText(state, poolMap, poolList),
      [state, poolMap, poolList]
    );

    const crossInsights = useMemo(() => {
      const mainAssignments = readMainTierAssignments();
      return computeCrossInsights(state, mainAssignments, poolMap);
    }, [state.ratings, poolMap, subView]);

    const editingEntry = editingKey ? (poolMap[editingKey] || universalMap[editingKey]) : null;
    const editingScore = editingEntry ? state.ratings[editingEntry.key] : null;
    const editingBucket = editingScore ? getOrderedKeysInScore(state, editingScore).filter(k => poolMap[k]) : [];
    const editingBucketIdx = editingEntry && editingBucket.length ? editingBucket.indexOf(editingEntry.key) : -1;

    function renderBracketTree(bracket) {
      if (!bracket || !bracket.rounds) return null;
      return e('div', { className: 'hot-bracket-tree-wrap' },
        e('div', { className: 'hot-bracket-tree' },
          bracket.rounds.map((roundMatches, rIdx) =>
            e('div', { key: rIdx, className: 'hot-bt-col' },
              e('div', { className: 'hot-bt-col-head' }, getBracketRoundLabel(bracket.size, rIdx)),
              e('div', { className: 'hot-bt-matches' },
                roundMatches.map((m, mIdx) => {
                  const isLive = !bracket.champion && rIdx === bracket.roundIndex && mIdx === bracket.matchIndex;
                  const entA = universalMap[m.a];
                  const entB = universalMap[m.b];
                  return e('div', { key: mIdx, className: 'hot-bt-match' + (isLive ? ' is-live' : '') },
                    [
                      { key: m.a, entry: entA },
                      { key: m.b, entry: entB }
                    ].map(({ key: k, entry: ent }) => {
                      const isWin = m.winner === k;
                      const isLose = Boolean(m.winner) && m.winner !== k;
                      return e('div', {
                        key: k,
                        className: 'hot-bt-slot' + (isWin ? ' is-win' : '') + (isLose ? ' is-lose' : '')
                      },
                        ent && renderEntryPortrait(ent, 22, { rounded: 4 }),
                        e('span', null, ent ? ent.name : k),
                        isWin && e('b', null, '✓')
                      );
                    })
                  );
                })
              )
            )
          ),
          bracket.champion && universalMap[bracket.champion] && e('div', { className: 'hot-bt-col is-champ-col' },
            e('div', { className: 'hot-bt-col-head' }, '👑 Champion'),
            e('div', { className: 'hot-bt-champ-node' },
              renderEntryPortrait(universalMap[bracket.champion], 44, { rounded: 8 }),
              e('strong', null, universalMap[bracket.champion].name)
            )
          )
        )
      );
    }

    function renderCrossInsightsCard() {
      if (!crossInsights || crossInsights.overlapCount < 1) {
        return e('div', { className: 'hot-cross-card is-empty' },
          e('strong', null, '🔀 Hotness vs. Main Character Tier Insights'),
          e('p', { className: 'hot-board-hint' }, 'Rank characters in both your Main Tier List (S+–F) and Hotness Ranker (1–10) to unlock Total Package, Guilty Pleasures & Pure Respect insights!')
        );
      }
      return e('div', { className: 'hot-cross-card' },
        e('div', { className: 'hot-cross-head' },
          e('div', null,
            e('strong', null, '🔀 Hotness vs. Main Character Tier Insights'),
            e('small', null, `Comparing ${crossInsights.overlapCount} characters ranked on both lists`)
          ),
          crossInsights.highTierHotAvg !== null && crossInsights.lowTierHotAvg !== null && e('div', { className: 'hot-cross-corr' },
            e('span', null, `S+/S/A Avg: `),
            e('b', null, `${crossInsights.highTierHotAvg.toFixed(1)}/10`),
            e('span', null, ` · C/D/F Avg: `),
            e('b', null, `${crossInsights.lowTierHotAvg.toFixed(1)}/10`)
          )
        ),
        e('div', { className: 'hot-cross-grid' },
          [
            { title: '👑 Total Package', sub: 'S+/S Tier & 9–10 Hotness', items: crossInsights.totalPackage, empty: 'No S/S+ + 9–10 overlaps yet.' },
            { title: '🔥 Guilty Pleasures', sub: '8–10 Hotness & C/D/F Tier', items: crossInsights.guiltyPleasures, empty: 'No high-hotness / low-tier clashes yet.' },
            { title: '⚔️ Pure Respect', sub: 'S+/S/A Tier & 1–5 Hotness', items: crossInsights.pureRespect, empty: 'No high-tier / low-hotness picks yet.' }
          ].map(col =>
            e('div', { key: col.title, className: 'hot-cross-col' },
              e('strong', null, col.title),
              e('small', null, col.sub),
              col.items.length === 0
                ? e('p', { className: 'hot-board-hint' }, col.empty)
                : col.items.map(it =>
                    e('button', {
                      key: it.key,
                      type: 'button',
                      className: 'hot-cross-row',
                      onClick: () => setEditingKey(it.key)
                    },
                      renderEntryPortrait(it.entry, 28, { rounded: 5 }),
                      e('span', { className: 'hot-cross-name' }, it.entry.name),
                      e('span', { className: 'hot-cross-pills' }, `${it.mainTier} · ${it.hotScore}/10`)
                    )
                  )
            )
          )
        )
      );
    }
    const pct = poolList.length > 0 ? Math.round((stats.ratedCount / poolList.length) * 100) : 0;
    const siblingVariants = currentEntry && currentEntry.variantGroup
      ? (VARIANT_GROUPS[currentEntry.variantGroup] || []).filter(k => k !== currentEntry.key && poolMap[k]).map(k => poolMap[k])
      : [];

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
            `${BASELINE.length} baseline entries (incl. Egghead women & separate age/form variants) · ${poolList.length} active in pool · Independent from main tier list.`
          ),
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
            e('label', { htmlFor: 'hot-captain-name' }, 'Your Name on Share Card & Crew Consensus'),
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
            e('button', { type: 'button', className: 'hot-primary-btn is-gold', disabled: pngBusy || stats.ratedCount === 0, onClick: exportScorecardPng }, pngBusy ? 'Rendering…' : '🖼️ Preview Scorecard PNG'),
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

      /* ---- 1-CLICK TOGGLEABLE PRESET PACKS BAR ---- */
      e('div', { className: 'hot-packs-bar', 'aria-label': 'Expansion Packs' },
        e('span', { className: 'hot-packs-label' }, 'Packs:'),
        PACKS.map(p => {
          const active = (state.enabledPacks || []).includes(p.id);
          return e('button', {
            key: p.id,
            type: 'button',
            className: 'hot-pack-pill' + (active ? ' is-active' : ''),
            title: p.description,
            'aria-pressed': active,
            onClick: () => setState(prev => togglePack(prev, p.id))
          },
            e('span', null, p.icon),
            e('span', null, `${p.label} (+${getPackSize(p)})`),
            e('small', null, active ? 'ON' : 'OFF')
          );
        })
      ),

      /* ---- SUB-NAVIGATION ---- */
      e('div', { className: 'hot-subnav', role: 'tablist', 'aria-label': 'Hotness Ranker views' },
        [
          ['judge', `Judge (${stats.unratedCount} left)`],
          ['board', `10→1 Board (${stats.ratedCount})`],
          ['duel', 'Tiebreak Duel'],
          ['bracket', '🏆 Cup Bracket'],
          ['crew', '🌐 Crew Consensus'],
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
            placeholder: 'Search all 1,321+ characters by name, crew, or saga…',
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
         1. JUDGE SPOTLIGHT VIEW (1–10 CARD BY CARD + PREV/NEXT + ZOOM)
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
              ['canon', `Canon Women (${poolList.filter(x => !x.isExtra && !x.packId).length})`],
              ['variants', `⏳ Age / Form Variants (${poolList.filter(x => x.isAgeVariant).length})`],
              ['extras', `Films / Specials (${poolList.filter(x => x.isExtra && !x.isAgeVariant).length})`],
              ...((state.enabledPacks.length > 0 || state.customCharIds.length > 0)
                ? [['packs', `Packs & Custom (${poolList.filter(x => x.packId || x.isCustom).length})`]]
                : [])
            ].map(([f, lbl]) =>
              e('button', {
                key: f,
                type: 'button',
                className: 'hot-pill-btn' + (queueFilter === f ? ' is-active' : ''),
                onClick: () => { setQueueFilter(f); setBadgeFocus(null); setRevisitIdx(null); }
              }, lbl)
            )
          ),
          e('div', { className: 'hot-toolbar-actions' },
            e('button', { type: 'button', className: 'hot-ghost-btn', disabled: sessionVisited.length === 0 || revisitIdx === 0, onClick: handleStepPrev, title: 'Step back to review previous character (← or [)' }, '← Prev'),
            isRevisiting && e('button', { type: 'button', className: 'hot-ghost-btn', onClick: handleStepNext, title: 'Step forward (→ or ])' }, 'Next →'),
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
                e('button', { type: 'button', className: 'hot-primary-btn is-gold', onClick: exportScorecardPng }, '🖼️ Preview Scorecard PNG'),
                e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setSubView('crew') }, '🌐 Publish to Crew Consensus')
              )
            )
          : e('div', { className: 'hot-spotlight-card' + (isRevisiting ? ' is-revisiting' : ''), key: currentEntry.key },
              isRevisiting && e('div', { className: 'hot-revisit-bar' },
                e('span', null, `Re-checking previous character (${revisitIdx + 1} of ${sessionVisited.length}) · Pick a new 1–10 score or return to live queue.`),
                e('button', { type: 'button', className: 'hot-link-btn', onClick: () => setRevisitIdx(null) }, 'Back to Unrated Queue →')
              ),
              e('div', { className: 'hot-spotlight-top' },
                e('button', {
                  type: 'button',
                  className: 'hot-spotlight-portrait is-zoomable',
                  title: 'Click to zoom full-size portrait',
                  onClick: () => setZoomEntry(currentEntry)
                },
                  renderEntryPortrait(currentEntry, 250, { rounded: 12, eager: true, contain: true }),
                  e('span', { className: 'hot-zoom-pill' }, '🔍 Zoom')
                ),
                e('div', { className: 'hot-spotlight-meta' },
                  e('div', { className: 'hot-meta-badges' },
                    e('span', { className: 'hot-saga-badge', style: { background: resolveSagaBg(sagaColors, currentEntry.saga) } }, currentEntry.saga),
                    currentEntry.isAgeVariant && e('span', { className: 'hot-variant-badge' }, `⏳ Age / Form · ${currentEntry.variantTag}`),
                    currentEntry.isExtra && !currentEntry.isAgeVariant && e('span', { className: 'hot-extra-badge' }, 'Bonus Entry'),
                    currentEntry.packLabel && e('span', { className: 'hot-pack-badge' }, `Pack: ${currentEntry.packLabel}`),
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

                  /* Related Age / Form Variants quick switcher */
                  siblingVariants.length > 0 && e('div', { className: 'hot-sibling-variants' },
                    e('small', null, 'Other Ages / Forms:'),
                    siblingVariants.map(sib => {
                      const sc = state.ratings[sib.key];
                      return e('button', {
                        key: sib.key,
                        type: 'button',
                        className: 'hot-sibling-chip',
                        onClick: () => setEditingKey(sib.key)
                      },
                        e('span', null, sib.variantTag || sib.name),
                        sc ? e('b', { style: { color: SCORE_META[sc].bg } }, `${sc}/10`) : e('em', null, 'Unrated')
                      );
                    })
                  ),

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
                    }, isRevisiting ? 'Next →' : 'Skip for now (S)'),
                    e('span', { className: 'hot-remaining-tag' }, `${unratedQueue.length} remaining in queue`)
                  )
                )
              ),

              /* Tactile 1–10 Number Bar */
              e('div', { className: 'hot-rating-dock' },
                e('div', { className: 'hot-rating-dock-head' },
                  e('span', null, 'Rate Hotness (1 = Lowest · 10 = Peak)'),
                  e('small', null, 'Keys: 1–9, 0 = 10 · ←/→ Prev/Next · S = Skip · Z = Undo')
                ),
                e('div', { className: 'hot-score-pad', role: 'group', 'aria-label': `Rate ${currentEntry.name} from 1 to 10` },
                  SCORES_ASC.map(s => {
                    const meta = SCORE_META[s];
                    const isCurrent = state.ratings[currentEntry.key] === s;
                    return e('button', {
                      key: s,
                      type: 'button',
                      className: 'hot-score-btn' + (s === 10 ? ' is-peak' : '') + (isCurrent ? ' is-current' : ''),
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
            e('button', { type: 'button', className: 'hot-primary-btn is-gold', disabled: pngBusy || stats.ratedCount === 0, onClick: exportScorecardPng }, pngBusy ? 'Rendering…' : '🖼️ Preview Scorecard PNG'),
            e('button', { type: 'button', className: 'hot-primary-btn', disabled: pngBusy || stats.ratedCount === 0, onClick: exportPngChart }, pngBusy ? 'Rendering…' : 'Preview 10→1 PNG'),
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
                      renderEntryPortrait(entry, 195, { rounded: 10, eager: true, contain: true }),
                      e('span', { className: 'hot-saga-badge', style: { background: resolveSagaBg(sagaColors, entry.saga) } }, entry.saga),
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
         4. TOURNAMENT BRACKET CUP ("HOTNESS CUP" — 8 / 16 / 32 KNOCKOUT)
         ================================================================ */
      subView === 'bracket' && e('div', { className: 'hot-bracket-panel' },
        !bracketState
          ? e('div', { className: 'hot-bracket-setup' },
              e('h3', null, '🏆 One Piece Hotness Cup — Knockout Tournament'),
              e('p', { className: 'hot-board-hint' }, 'Run a fast single-elimination bracket (8, 16, or 32 contenders) to crown an undisputed Champion — then export a Champion Graphic or apply bracket scores straight to your 1–10 list.'),
              e('div', { className: 'hot-bracket-controls' },
                e('div', { className: 'hot-bracket-group' },
                  e('label', null, 'Bracket Size'),
                  e('div', { className: 'hot-filter-pills' },
                    [8, 16, 32].map(sz =>
                      e('button', {
                        key: sz,
                        type: 'button',
                        className: 'hot-pill-btn' + (bracketSize === sz ? ' is-active' : ''),
                        onClick: () => setBracketSize(sz)
                      }, `${sz} Contenders (${sz - 1} Matches)`)
                    )
                  )
                ),
                e('div', { className: 'hot-bracket-group' },
                  e('label', null, 'Contender Pool'),
                  e('div', { className: 'hot-filter-pills' },
                    [
                      ['pool', `Random Active Pool (${poolList.length})`],
                      ['top', `My Top Rated (${stats.ratedCount})`],
                      ['unrated', `Unrated Discovery (${stats.unratedCount})`],
                      ['variants', `⏳ Age Variants + Wild Draw`]
                    ].map(([src, lbl]) =>
                      e('button', {
                        key: src,
                        type: 'button',
                        className: 'hot-pill-btn' + (bracketSource === src ? ' is-active' : ''),
                        onClick: () => setBracketSource(src)
                      }, lbl)
                    )
                  )
                )
              ),
              e('div', { style: { marginTop: 18 } },
                e('button', { type: 'button', className: 'hot-primary-btn is-gold', onClick: () => launchBracket() }, `🏆 Start ${bracketSize}-Character Hotness Cup →`)
              ),
              copyNotice && e('p', { className: 'hot-notice', role: 'status' }, copyNotice)
            )
          : bracketState.champion
            ? (() => {
                const champ = universalMap[bracketState.champion];
                const runner = universalMap[bracketState.runnerUp];
                return e('div', { className: 'hot-bracket-champ' },
                  e('span', { className: 'hot-scale-pill' }, `${bracketState.size}-CHARACTER HOTNESS CUP CHAMPION`),
                  e('h3', null, `👑 ${champ ? champ.name : 'Champion'} Wins the Cup!`),
                  e('div', { className: 'hot-champ-podium' },
                    champ && e('div', { className: 'hot-champ-card is-gold' },
                      e('span', { className: 'hot-champ-rank' }, '👑 CHAMPION'),
                      renderEntryPortrait(champ, 210, { rounded: 12, eager: true, contain: true }),
                      e('h4', null, champ.name),
                      e('small', null, champ.saga)
                    ),
                    runner && e('div', { className: 'hot-champ-card is-silver' },
                      e('span', { className: 'hot-champ-rank' }, '🥈 RUNNER-UP'),
                      renderEntryPortrait(runner, 165, { rounded: 10, eager: true, contain: true }),
                      e('h4', null, runner.name),
                      e('small', null, runner.saga)
                    ),
                    bracketState.semifinalists.map((k, idx) => {
                      const sf = universalMap[k];
                      if (!sf) return null;
                      return e('div', { key: k, className: 'hot-champ-card is-bronze' },
                        e('span', { className: 'hot-champ-rank' }, `🥉 SEMIFINAL #${idx + 1}`),
                        renderEntryPortrait(sf, 130, { rounded: 10, eager: true, contain: true }),
                        e('h4', null, sf.name),
                        e('small', null, sf.saga)
                      );
                    })
                  ),
                  e('div', { className: 'hot-complete-actions' },
                    e('button', { type: 'button', className: 'hot-primary-btn is-gold', disabled: pngBusy, onClick: exportBracketPng }, pngBusy ? 'Rendering…' : '🖼️ Preview & Copy Champion PNG'),
                    e('button', { type: 'button', className: 'hot-primary-btn', disabled: bracketApplied, onClick: handleApplyBracketScores }, bracketApplied ? 'Scores Applied ✓' : 'Apply Bracket Scores (10→5)'),
                    e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setBracketState(null) }, 'New Cup Bracket')
                  ),
                  copyNotice && e('p', { className: 'hot-notice', role: 'status' }, copyNotice),
                  renderBracketTree(bracketState)
                );
              })()
            : (() => {
                const curRound = bracketState.rounds[bracketState.roundIndex];
                const curMatch = curRound[bracketState.matchIndex];
                const leftEntry = universalMap[curMatch.a];
                const rightEntry = universalMap[curMatch.b];
                const roundLabel = getBracketRoundLabel(bracketState.size, bracketState.roundIndex);
                const matchesDone = bracketState.eliminations.length;
                const totalMatches = bracketState.size - 1;
                return e('div', { className: 'hot-duel-stage' },
                  e('div', { className: 'hot-duel-head' },
                    e('div', null,
                      e('span', { className: 'hot-scale-pill' }, `${roundLabel} · Match ${bracketState.matchIndex + 1} of ${curRound.length}`),
                      e('h3', { style: { marginTop: 6 } }, 'Who advances to the next round?')
                    ),
                    e('div', { className: 'hot-toolbar-actions' },
                      e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setBracketTreeOpen(v => !v) }, bracketTreeOpen ? 'Hide Bracket Tree' : '🗺️ Full Bracket Tree'),
                      e('button', { type: 'button', className: 'hot-ghost-btn', onClick: () => setBracketState(null) }, 'Quit Cup')
                    )
                  ),
                  e('div', { className: 'hot-progress-wrap', style: { margin: '10px 0 8px' } },
                    e('div', { className: 'hot-progress-fill', style: { width: `${Math.round((matchesDone / totalMatches) * 100)}%` } })
                  ),
                  e('p', { className: 'hot-duel-meta' },
                    `Match ${matchesDone + 1} of ${totalMatches} overall · Keyboard: ← / 1 (Left) or → / 2 (Right)`
                  ),
                  e('div', { className: 'hot-duel-pair' },
                    [
                      { entry: leftEntry, side: 'a', cta: 'Advance Left (← / 1)' },
                      { entry: rightEntry, side: 'b', cta: 'Advance Right (→ / 2)' }
                    ].map(({ entry, side, cta }) =>
                      entry && e('button', {
                        key: entry.key,
                        type: 'button',
                        className: 'hot-duel-card',
                        onClick: () => handlePickBracket(side)
                      },
                        renderEntryPortrait(entry, 210, { rounded: 12, eager: true, contain: true }),
                        e('div', { className: 'hot-meta-badges', style: { justifyContent: 'center' } },
                          e('span', { className: 'hot-saga-badge', style: { background: resolveSagaBg(sagaColors, entry.saga) } }, entry.saga),
                          entry.isAgeVariant && e('span', { className: 'hot-variant-badge' }, `⏳ ${entry.variantTag}`)
                        ),
                        e('h4', null, entry.name),
                        entry.role && e('p', { className: 'hot-duel-role' }, entry.role),
                        e('span', { className: 'hot-duel-cta' }, cta)
                      )
                    )
                  ),
                  bracketTreeOpen && renderBracketTree(bracketState)
                );
              })()
      ),

      /* ================================================================
         5. CREW CONSENSUS LEADERBOARD (SQLITE BACKED)
         ================================================================ */
      subView === 'crew' && e('div', { className: 'hot-crew-panel' },
        e('div', { className: 'hot-crew-publish-card' },
          e('div', { className: 'hot-crew-publish-copy' },
            e('h3', null, '🌐 Crew Hotness Consensus'),
            e('p', { className: 'hot-board-hint' }, 'Publish your 1–10 ratings to the shared SQLite Crew Consensus leaderboard, spot the biggest Civil Wars, and compare Taste Compatibility % with any crew member in one click.')
          ),
          e('div', { className: 'hot-crew-publish-controls' },
            e('input', {
              type: 'text',
              maxLength: 32,
              value: state.captainName || '',
              placeholder: 'Your Captain Name…',
              'aria-label': 'Captain name for Crew Consensus',
              onChange: ev => setState(prev => ({ ...prev, captainName: ev.target.value.slice(0, 32) }))
            }),
            e('button', {
              type: 'button',
              className: 'hot-primary-btn is-gold',
              disabled: crewPublishing || Object.keys(state.ratings || {}).length === 0,
              onClick: handlePublishToCrew
            }, crewPublishing ? 'Syncing…' : (myCrewSubId ? '🔄 Update My Crew List' : '🌐 Publish My 1–10 List')),
            myCrewSubId && e('button', {
              type: 'button',
              className: 'hot-danger-btn',
              onClick: handleDeleteMyCrewSubmission
            }, 'Remove Mine'),
            e('button', {
              type: 'button',
              className: 'hot-ghost-btn',
              disabled: crewLoading,
              onClick: fetchCrewSummary
            }, crewLoading ? 'Loading…' : '↻ Refresh')
          )
        ),

        crewStatus && e('p', { className: 'hot-notice', role: 'status' }, crewStatus),
        crewError && e('p', { className: 'hot-notice', style: { borderColor: '#b81d33' } }, crewError),

        /* Cross-Device Hotness Restore Passcode Bar */
        e('div', { className: 'hot-passcode-bar' },
          myCrewPasscode
            ? e('div', { className: 'hot-passcode-issued' },
                e('small', null, '🔑 YOUR CROSS-DEVICE HOTNESS PASSCODE'),
                e('div', { className: 'hot-passcode-code-row' },
                  e('code', null, myCrewPasscode),
                  e('button', {
                    type: 'button',
                    className: 'hot-link-btn',
                    onClick: async () => {
                      try {
                        await navigator.clipboard.writeText(myCrewPasscode);
                        setCrewStatus('Copied your Hotness Restore Passcode!');
                      } catch {
                        setCrewStatus('Copy your passcode from the box above.');
                      }
                    }
                  }, '📋 Copy')
                )
              )
            : e('div', { className: 'hot-passcode-issued' },
                e('small', null, '🔑 CROSS-DEVICE SYNC'),
                e('span', { className: 'hot-board-hint' }, 'Publish once to generate a reset-proof OP-XXXX passcode for restoring your Hotness list on any phone or PC.')
              ),
          e('form', { className: 'hot-passcode-restore', onSubmit: handleRestoreFromPasscode },
            e('input', {
              type: 'text',
              value: restoreCodeInput,
              onChange: ev => setRestoreCodeInput(ev.target.value),
              placeholder: 'Restore passcode (OP-XXXX-…)',
              'aria-label': 'Enter Hotness Restore Passcode'
            }),
            e('button', {
              type: 'submit',
              className: 'hot-ghost-btn',
              disabled: restoreBusy || !restoreCodeInput.trim()
            }, restoreBusy ? 'Restoring…' : 'Restore')
          )
        ),

        crewSummary && e(React.Fragment, null,
          e('div', { className: 'hot-crew-kpi-strip' },
            e('div', { className: 'hot-stat' }, e('strong', null, String(crewSummary.submissionCount || 0)), e('span', null, 'Crew Captains')),
            e('div', { className: 'hot-stat' }, e('strong', null, String(crewSummary.totalVotes || 0)), e('span', null, 'Total 1–10 Votes')),
            e('div', { className: 'hot-stat' }, e('strong', null, String(crewSummary.uniqueEntries || 0)), e('span', null, 'Characters Ranked'))
          ),

          crewSummary.submissionCount === 0
            ? e('div', { className: 'hot-complete-card', style: { marginTop: 14 } },
                e('h3', null, 'Be the First Captain on the Crew Hotness Board!'),
                e('p', null, 'Rate a few characters on the 1–10 scale and hit "Publish My 1–10 List" above to kick off the Crew Consensus.')
              )
            : e('div', { className: 'hot-crew-grid' },
                /* Left: Crew Leaderboard */
                e('div', { className: 'hot-crew-col-main' },
                  e('h4', null, '🔥 Crew Consensus Top Ranked'),
                  e('div', { className: 'hot-crew-board-list' },
                    (crewSummary.leaderboard || []).slice(0, 40).map((row, idx) => {
                      const entry = universalMap[row.key];
                      if (!entry) return null;
                      const mySc = state.ratings[row.key];
                      const roundedScore = Math.max(1, Math.min(10, Math.round(row.avg)));
                      const sm = SCORE_META[roundedScore];
                      return e('button', {
                        key: row.key,
                        type: 'button',
                        className: 'hot-crew-row',
                        onClick: () => setEditingKey(row.key)
                      },
                        e('span', { className: 'hot-crew-rank' }, `#${idx + 1}`),
                        renderEntryPortrait(entry, 44, { rounded: 6 }),
                        e('div', { className: 'hot-crew-row-copy' },
                          e('strong', null, entry.name),
                          e('small', null, `${row.votes} vote${row.votes === 1 ? '' : 's'} · ${row.tens} ten${row.tens === 1 ? '' : 's'} · range ${row.min}–${row.max}`)
                        ),
                        mySc && e('span', { className: 'hot-crew-yours' }, `You: ${mySc}`),
                        e('span', { className: 'hot-mini-badge', style: { background: sm.bg, color: sm.text } }, `${row.avg.toFixed(2)}`)
                      );
                    })
                  )
                ),

                /* Right: Civil Wars + Unanimous Crowns + Crew Captains */
                e('div', { className: 'hot-crew-col-side' },
                  (crewSummary.mostControversial || []).length > 0 && e('div', { className: 'hot-crew-side-box' },
                    e('h4', null, '⚡ Biggest Civil Wars (Most Polarizing)'),
                    crewSummary.mostControversial.slice(0, 6).map(row => {
                      const entry = universalMap[row.key];
                      if (!entry) return null;
                      return e('div', { key: row.key, className: 'hot-diff-row is-clash' },
                        e('span', null, entry.name),
                        e('span', { className: 'hot-diff-scores' }, `σ ${row.stddev.toFixed(2)} (${row.min}–${row.max})`)
                      );
                    })
                  ),

                  (crewSummary.unanimousCrowns || []).length > 0 && e('div', { className: 'hot-crew-side-box' },
                    e('h4', null, '👑 Unanimous Crowns (9.0+ Avg)'),
                    crewSummary.unanimousCrowns.slice(0, 6).map(row => {
                      const entry = universalMap[row.key];
                      if (!entry) return null;
                      return e('div', { key: row.key, className: 'hot-diff-row' },
                        e('span', null, entry.name),
                        e('span', { className: 'hot-diff-scores' }, `${row.avg.toFixed(2)}/10 (${row.votes}v)`)
                      );
                    })
                  ),

                  e('div', { className: 'hot-crew-side-box' },
                    e('h4', null, `🏴‍☠️ Crew Captains (${crewSummary.submissions.length})`),
                    crewSummary.submissions.map(sub =>
                      e('div', { key: sub.id, className: 'hot-captain-card' },
                        e('div', { className: 'hot-captain-info' },
                          e('strong', null, sub.displayName, sub.id === myCrewSubId ? ' (You)' : ''),
                          e('small', null, `${sub.ratedCount} rated · Avg ${Number(sub.avgScore || 0).toFixed(2)}/10`)
                        ),
                        e('button', {
                          type: 'button',
                          className: 'hot-link-btn',
                          onClick: () => openCrewMemberCompare(sub)
                        }, '⚔️ Compare')
                      )
                    )
                  )
                )
              )
        )
      ),

      /* ================================================================
         6. INTERACTIVE BADGES VIEW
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
        ),
        renderCrossInsightsCard()
      ),

      /* ================================================================
         7. ROSTER & SHARE VIEW
         ================================================================ */
      subView === 'roster' && e('div', { className: 'hot-roster-panel' },
        e('div', { className: 'hot-roster-controls' },
          e('input', {
            type: 'search',
            value: rosterQuery,
            onChange: ev => setRosterQuery(ev.target.value),
            placeholder: 'Search all baseline, age variants, pack & custom characters…',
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
            e('option', { value: 'variants' }, `⏳ Age / Form Variants (${poolList.filter(x => x.isAgeVariant).length})`),
            e('option', { value: 'extras' }, `Films / Specials (${poolList.filter(x => x.isExtra && !x.isAgeVariant).length})`),
            state.enabledPacks.length > 0 && e('option', { value: 'packs' }, `Active Packs (${poolList.filter(x => x.packId).length})`),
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
                  e('strong', null,
                    entry.name,
                    entry.isAgeVariant && e('span', { className: 'hot-inline-tag' }, `⏳ ${entry.variantTag}`),
                    entry.packLabel && e('span', { className: 'hot-inline-tag is-pack' }, entry.packLabel)
                  ),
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
            e('button', { type: 'button', className: 'hot-primary-btn is-gold', disabled: pngBusy || stats.ratedCount === 0, onClick: exportScorecardPng }, pngBusy ? 'Rendering…' : '🖼️ Preview Scorecard PNG'),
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
            }, pngBusy ? 'Rendering…' : 'Preview 10→1 PNG'),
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
                  setSessionVisited([]);
                  setRevisitIdx(null);
                  setCopyNotice('Hotness ratings cleared.');
                }
              }
            }, 'Reset Hotness List')
          ),
          copyNotice && e('p', { className: 'hot-notice', role: 'status' }, copyNotice)
        )
      ),

      /* ================================================================
         LIVE PNG PREVIEW MODAL (COPY TO CLIPBOARD + DOWNLOAD + LINK)
         ================================================================ */
      pngPreview && e('div', { className: 'hot-modal-bg', role: 'dialog', 'aria-modal': 'true', onClick: () => setPngPreview(null) },
        e('div', { className: 'hot-modal is-preview', onClick: ev => ev.stopPropagation() },
          e('div', { className: 'hot-modal-head' },
            e('div', { className: 'hot-modal-title' },
              e('small', null, `READY TO SHARE · ${pngPreview.width} × ${pngPreview.height} PX PNG`),
              e('h3', null, pngPreview.title)
            ),
            e('button', { type: 'button', className: 'hot-modal-close', 'aria-label': 'Close preview', onClick: () => setPngPreview(null) }, '✕')
          ),
          e('div', { className: 'hot-preview-stage' },
            e('img', { src: pngPreview.dataUrl, alt: pngPreview.title })
          ),
          pngCopyMsg && e('p', { className: 'hot-notice', role: 'status', style: { marginTop: 10, marginBottom: 4 } }, pngCopyMsg),
          e('div', { className: 'hot-modal-foot' },
            e('button', { type: 'button', className: 'hot-primary-btn is-gold', onClick: handleCopyPreviewImage }, '📋 Copy Image to Clipboard'),
            e('button', { type: 'button', className: 'hot-primary-btn', onClick: handleDownloadPreviewImage }, '⬇️ Download PNG'),
            stats.ratedCount > 0 && e('button', { type: 'button', className: 'hot-ghost-btn', onClick: handleCopyShareLink }, '🔗 Copy Compare Link')
          )
        )
      ),

      /* ================================================================
         PORTRAIT ZOOM LIGHTBOX MODAL
         ================================================================ */
      zoomEntry && e('div', { className: 'hot-modal-bg', role: 'dialog', 'aria-modal': 'true', onClick: () => setZoomEntry(null) },
        e('div', { className: 'hot-modal is-zoom', onClick: ev => ev.stopPropagation() },
          e('div', { className: 'hot-modal-head' },
            e('div', { className: 'hot-modal-title' },
              e('small', null, `${zoomEntry.saga}${zoomEntry.variantTag ? ' · ' + zoomEntry.variantTag : ''}`),
              e('h3', null, zoomEntry.name),
              zoomEntry.role && e('p', null, zoomEntry.role)
            ),
            e('button', { type: 'button', className: 'hot-modal-close', 'aria-label': 'Close zoom', onClick: () => setZoomEntry(null) }, '✕')
          ),
          e('div', { className: 'hot-zoom-stage' },
            renderEntryPortrait(zoomEntry, 380, { rounded: 14, eager: true, contain: true })
          )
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
                const entry = poolMap[k] || universalMap[k];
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
                const entry = poolMap[k] || universalMap[k];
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
                setRevisitIdx(null);
                setSubView('judge');
              }
            }, 'Judge Remaining for This Badge →'),
            selectedBadge.id === 'duelist' && !selectedBadge.earned && e('button', {
              type: 'button',
              className: 'hot-primary-btn',
              onClick: () => { setSelectedBadgeId(null); setSubView('duel'); }
            }, 'Go to Tiebreak Duel →'),
            selectedBadge.id === 'bracket-champ' && !selectedBadge.earned && e('button', {
              type: 'button',
              className: 'hot-primary-btn',
              onClick: () => { setSelectedBadgeId(null); setSubView('bracket'); }
            }, 'Start a Hotness Cup Bracket →'),
            selectedBadge.id === 'crew-publisher' && !selectedBadge.earned && e('button', {
              type: 'button',
              className: 'hot-primary-btn',
              onClick: () => { setSelectedBadgeId(null); setSubView('crew'); }
            }, 'Go to Crew Consensus →'),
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
              e('small', null, `${editingEntry.saga}${editingEntry.variantTag ? ' · ' + editingEntry.variantTag : ''}${editingEntry.crew && editingEntry.crew !== '—' ? ' · ' + editingEntry.crew : ''}`),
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
          editingScore && editingBucket.length >= 2 && editingBucketIdx >= 0 && e('div', { className: 'hot-modal-reorder' },
            e('span', null, `Order in ${editingScore}/10: `, e('strong', null, `#${editingBucketIdx + 1} of ${editingBucket.length}`)),
            e('div', { className: 'hot-modal-reorder-btns' },
              e('button', { type: 'button', className: 'hot-link-btn', disabled: editingBucketIdx === 0, onClick: () => setState(prev => moveInScore(prev, editingEntry.key, 0)) }, '⏮ #1'),
              e('button', { type: 'button', className: 'hot-link-btn', disabled: editingBucketIdx === 0, onClick: () => setState(prev => moveInScore(prev, editingEntry.key, editingBucketIdx - 1)) }, '← Left'),
              e('button', { type: 'button', className: 'hot-link-btn', disabled: editingBucketIdx >= editingBucket.length - 1, onClick: () => setState(prev => moveInScore(prev, editingEntry.key, editingBucketIdx + 1)) }, 'Right →'),
              e('button', { type: 'button', className: 'hot-link-btn', disabled: editingBucketIdx >= editingBucket.length - 1, onClick: () => setState(prev => moveInScore(prev, editingEntry.key, editingBucket.length - 1)) }, 'Last ⏭')
            )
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
    LEGACY_BASELINE_LENGTH,
    SCORES_DESC,
    SCORES_ASC,
    SCORE_META,
    BASELINE,
    BASELINE_BY_KEY,
    PACKS,
    PACK_BY_ID,
    BADGES,
    BADGE_BY_ID,
    makeEmptyState,
    validate,
    setScore,
    skipEntry,
    moveInScore,
    togglePinBadge,
    togglePack,
    addCustomCharacter,
    removeCustomCharacter,
    getOrderedKeysInScore,
    getRankedKeys,
    computeStats,
    computeBreakdownAnalytics,
    computeCrossInsights,
    evaluateBadges,
    createBracket,
    getBracketRoundLabel,
    getBracketChampionPath,
    pickBracketWinner,
    bracketToScores,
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
