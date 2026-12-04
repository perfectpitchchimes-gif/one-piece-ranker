#!/usr/bin/env node
// Generates public/assets/character-db-index.js directly from worker/data/catalog.json,
// public/index.html RAW roster, and public/assets/egghead-expansion.js + server/egghead-vitals.mjs.
// Safe, read-only metadata index: never mutates character IDs or saved rankings.

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { EGGHEAD_VITALS } from '../server/egghead-vitals.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

const ERA_ORDER = [
  'East Blue',
  'Alabasta',
  'Sky Island',
  'Water 7',
  'Thriller Bark',
  'Summit War',
  'Fishman Island',
  'Punk Hazard',
  'Dressrosa',
  'Zou',
  'Whole Cake Island',
  'Levely',
  'Wano Country',
  'Final Saga',
  'Special & Recurring',
];

const SAGA_BANDS = {
  'East Blue': [1, 100],
  'Alabasta': [101, 217],
  'Sky Island': [218, 302],
  'Water 7': [303, 441],
  'Thriller Bark': [442, 489],
  'Summit War': [490, 597],
  'Fishman Island': [598, 653],
  'Dressrosa': [654, 801],
  'Four Emperors': [802, 1057],
  'Final Saga': [1058, 1104],
};

// Verified manga debut chapter & era overrides for characters whose catalog citations
// referenced later feats or whose legacy saga label differed from their true main arc.
const CHRONO_OVERRIDES = {
  0: 1, 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1,
  9: 3, 10: 2, 11: 3, 12: 3, 13: 3, 14: 3,
  15: 8, 16: 8, 17: 9, 18: 8, 19: 9, 20: 12, 21: 22, 22: 22, 23: 13,
  24: 8, 25: 23, 26: 24, 27: 25, 28: 25, 29: 31, 30: 31, 31: 24,
  32: 23, 33: 23, 34: 23, 35: 41,
  36: 43, 37: 43, 38: 43, 39: 44, 40: 46, 41: 43, 42: 44, 43: 54,
  44: 42, 45: 42, 46: 43, 47: 49,
  48: 69, 49: 69, 50: 69, 51: 69, 52: 71, 53: 71,
  54: 77, 55: 70, 56: 71, 57: 74,
  58: 97, 59: 96, 60: 100, 61: 98, 62: 98, 63: 2, 64: 100, 65: 100, 66: 100,
  106: 99,
  122: { ch: 303, era: 'Water 7' }, // Aokiji / Kuzan (Long Ring Long Land / Water 7 debut)
  161: 1,
  162: 19,
  199: 41,
  200: 254,
  217: 233,
  218: 594,
  278: 544,
  279: 154,
  287: 234,
  290: 440,
  302: 553,
  310: 552,
  333: 583,
  336: 585,
  338: 586,
  341: 543,
  372: { ch: 830, era: 'Whole Cake Island' }, // Charlotte Praline
  397: { ch: 684, era: 'Punk Hazard' }, // Momonosuke
  476: { ch: 804, era: 'Zou' }, // Tristan
  483: { ch: 802, era: 'Zou' }, // Sheepshead
  484: { ch: 802, era: 'Zou' }, // Ginrummy
  495: { ch: 795, era: 'Dressrosa' }, // Kaidou (tail of Dressrosa before Zou)
  544: { ch: 828, era: 'Whole Cake Island' }, // Charlotte Pudding
  553: { ch: 860, era: 'Whole Cake Island' }, // Charlotte Katakuri
  606: { ch: 904, era: 'Levely' }, // Karasu
  656: { ch: 846, era: 'Whole Cake Island' }, // Charlotte Myukuru
  659: { ch: 838, era: 'Whole Cake Island' }, // Napoleon
  791: 1, 792: 1, 793: 1, 794: 1,
  859: { ch: 860, era: 'Whole Cake Island' }, // Charlotte Kanten
  905: { ch: 846, era: 'Whole Cake Island' }, // Charlotte Mondée
  914: { ch: 866, era: 'Whole Cake Island' }, // Raideen
  965: { ch: 846, era: 'Whole Cake Island' }, // Charlotte Hachée
  966: { ch: 846, era: 'Whole Cake Island' }, // Charlotte Angel
  970: { ch: 846, era: 'Whole Cake Island' }, // Charlotte Melise
  973: { ch: 860, era: 'Whole Cake Island' }, // Charlotte Maple
  974: { ch: 860, era: 'Whole Cake Island' }, // Charlotte Panna
  1010: { ch: 827, era: 'Whole Cake Island' }, // Nitro
  1181: 450, 1182: 450,
  1214: 0, 1215: 0,
  1240: 375,
  1257: 96,
};

const MONTHS = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

function parseBirthday(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  const m = s.match(/([A-Za-z]+)\s+(\d{1,2})/);
  if (!m) return null;
  const mo = MONTHS[m[1].toLowerCase()];
  const day = Number(m[2]);
  if (!mo || !day || day < 1 || day > 31) return null;
  return [mo, day];
}

function normalizeBloodType(raw) {
  if (!raw) return null;
  const s = String(raw).trim().toUpperCase().replace(/\s+/g, ' ');
  if (s === 'S RH-' || s === 'S (RH−)' || s === 'S (RH-)') return 'S (RH-)';
  if (['F', 'XF', 'X', 'S'].includes(s)) return s;
  return s;
}

function cleanText(s) {
  if (!s) return '';
  return String(s).replace(/\s+/g, ' ').trim().replace(/\.+$/, '');
}

function categorizeSpecies(raceRaw, fallbackSpecies) {
  const s = `${raceRaw || ''} ${fallbackSpecies || ''}`.toLowerCase();
  if (/mink/.test(s)) return 'Mink';
  if (/fish-?man|fishman|merman|mermaid|merfolk|wotans?/.test(s)) return 'Fish-Man & Merfolk';
  if (/buccaneer|giant(?!\s+(?:squid|bird|crab|snake|dog|cat|rat|boar|bear|wolf|tiger|lion|ant|bee|worm|shark|whale|frog|fish|octopus|spider|dragon|duck|turtle|monkey|ape|beetle|bat|mole|elephant|hippo|camel|crocodile))|elbaf|ancient giant/.test(s)) return 'Giant & Buccaneer';
  if (/dwarf|tontatta/.test(s)) return 'Dwarf / Tontatta';
  if (/shandia|skypiean|birkan|sky island/.test(s)) return 'Sky Islander';
  if (/cyborg|satellite|robot|automaton|automata|pacifista|seraphim|lunarian|object|ship/.test(s)) return 'Cyborg & Special';
  if (/homie|zombie|skeleton|spirit|klabautermann|oni|three-eye|longarm|longleg|snakeneck|kingbaum/.test(s)) return 'Homie & Special';
  if (/animal|lion|dog|cat|bird|duck|reindeer|bear|wolf|gorilla|monkey|ape|dragon|whale|shark|squid|octopus|crab|sea king|sea cow|bison|bull|horse|camel|fox|otter|vulture|mouse|rat|pig|boar|frog|toad|snake|spider|fly|beetle|rabbit|bunny|sheep|goat|tiger|panther|leopard|jaguar|elephant|mammoth|hippo|rhino|alligator|crocodile|turtle|snail|den den|slug|lynx|tanuki|baboon|mandrill|penguin|seal|walrus|clam|fish|jellyfish|eel|ray|angler|sphinx|manticore|basilisk|minotaur|cerberus|pegasus|unicorn|kraken/.test(s)) return 'Animal & Beast';
  if (/human/.test(s)) return 'Human';
  return 'Other';
}

function categorizeFaction(affRaw, fallbackGroup, era) {
  const s = `${affRaw || ''} ${fallbackGroup || ''}`.toLowerCase();
  if (/straw hat pirates|straw hat grand fleet/.test(s)) return 'Straw Hat Pirates';
  if (/marine|sword\b|g-14|g-5|impel down/.test(s)) return 'Marines';
  if (/world government|cipher pol|cp0|cp8|cp9|five elders|world noble|celestial dragon|god's knights|ssg|enies lobby/.test(s)) return 'World Government & CP';
  if (/vegapunk|egghead/.test(s)) return 'Egghead & Vegapunk';
  if (/red-?hair/.test(s)) return 'Red-Hair Pirates';
  if (/whitebeard|spade pirates/.test(s)) return 'Whitebeard & Allies';
  if (/big mom|charlotte|germa 66|vinsmoke|fire tank/.test(s)) return 'Big Mom & Totto Land';
  if (/beasts pirates|gifters|pleasures|waiters|tobiroppo|all-star|numbers|onigashima/.test(s)) return 'Beasts Pirates';
  if (/blackbeard/.test(s)) return 'Blackbeard Pirates';
  if (/revolutionary/.test(s)) return 'Revolutionary Army';
  if (/baroque works/.test(s)) return 'Baroque Works';
  if (/donquixote|doflamingo/.test(s)) return 'Donquixote Family';
  if (/heart pirates|kid pirates|bonney pirates|hawkins|on air|fallen monk|worst generation/.test(s)) return 'Worst Generation Crews';
  if (/buggy|cross guild|alvida/.test(s)) return 'Buggy & Cross Guild';
  if (/kozuki|scabbard|wano|flower capital|kurozumi|shimotsuki|oniwabanshu|mimawarigumi|yakuza|kuri|hakumai|ringo|kibi|udon|ebisu/.test(s)) return 'Wano & Kozuki';
  if (/mokomo|nox pirates|zou/.test(s)) return 'Mokomo Dukedom';
  if (/corrida colosseum|dressrosa|riku|tontatta|happo navy|beautiful pirates|barto club|yonta maria|ide?o/.test(s)) return 'Dressrosa & Grand Fleet';
  if (/sun pirates|arlong|new fish-?man|ryugu|fish-?man island|flying pirates/.test(s)) return 'Fish-Man & Sun Pirates';
  if (/skypiea|shandia|god's army|white berets|weatheria/.test(s)) return 'Sky Island & Shandia';
  if (/galley-la|franky family|water 7|foxy pirates/.test(s)) return 'Water 7 & Foxy';
  if (/thriller bark/.test(s)) return 'Thriller Bark';
  if (/alabasta|arabasta|sand-sand|royal guard|tsumegeri/.test(s)) return 'Alabasta Kingdom';
  if (/amazon lily|kuja/.test(s)) return 'Kuja & Amazon Lily';
  if (/roger pirates|rocks pirates|giant warrior/.test(s)) return 'Legendary Crews';
  if (/baratie|krieg|black cat|usopp pirates|foosha|syrup village|orange town|cocoyasi|shells town|loguetown|east blue/.test(s)) return 'East Blue';
  if (era === 'Wano Country') return 'Wano & Kozuki';
  return 'Independent & Other';
}

export function buildCharacterDbIndex() {
  const html = fs.readFileSync(path.join(ROOT, 'public/index.html'), 'utf8');
  const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, 'worker/data/catalog.json'), 'utf8'));
  const eggheadSrc = fs.readFileSync(path.join(ROOT, 'public/assets/egghead-expansion.js'), 'utf8');

  const rawMatch = html.match(/const RAW = (\[[\s\S]*?\]);\r?\n/);
  if (!rawMatch) throw new Error('Could not extract RAW from public/index.html');
  const RAW = vm.runInNewContext(rawMatch[1]);

  const eggCtx = { window: {}, globalThis: {} };
  vm.runInNewContext(eggheadSrc, eggCtx);
  const EGGHEAD = eggCtx.EGGHEAD_ROSTER_ADDITIONS || eggCtx.window.EGGHEAD_ROSTER_ADDITIONS;

  const byId = {};

  // 1. Classic 1,258 characters (0..1257)
  for (const row of RAW) {
    const [name, rawGroup, rawSpecies, rawSaga, _desc, id] = row;
    const cat = catalog.characters[String(id)];
    const facts = (cat?.facts || []).filter(
      f => f.status === 'reviewed' && ['in_scope', 'not_applied'].includes(f.cutoffStatus)
    );

    const byField = {};
    for (const f of facts) {
      if (!byField[f.field]) byField[f.field] = [];
      byField[f.field].push(f);
    }

    // Debut chapter + era
    let faCh = null;
    for (const f of (byField.firstAppearance || [])) {
      const m = String(f.value || '').match(/chapter\s*(\d+)/i);
      if (m) { faCh = Number(m[1]); break; }
    }
    const allChs = [];
    for (const f of facts) {
      if (Number.isFinite(f.cutoffChapter) && f.cutoffChapter > 0) allChs.push(f.cutoffChapter);
      for (const m of String(f.locator || '').matchAll(/chapter\s*(\d+)/gi)) {
        const n = Number(m[1]);
        if (n > 0 && n <= 1104) allChs.push(n);
      }
    }
    const rawMinCh = faCh || (allChs.length ? Math.min(...allChs) : null);
    const ov = CHRONO_OVERRIDES[id];

    let era;
    let ch;
    if (rawSaga === 'Multiple' || rawSaga === 'Special Chapter 0') {
      era = 'Special & Recurring';
      ch = rawSaga === 'Special Chapter 0' ? 0 : null;
    } else {
      const saga = (ov && typeof ov === 'object' && ov.saga) ? ov.saga : rawSaga;
      ch = (ov && typeof ov === 'object' && ov.ch != null) ? ov.ch : (typeof ov === 'number' ? ov : rawMinCh);
      const band = SAGA_BANDS[saga];
      if (band && (!Number.isFinite(ch) || ch < band[0] || ch > band[1])) {
        if (!(ov && typeof ov === 'object' && ov.era)) {
          ch = band[0] + Math.min(band[1] - band[0], Math.round(((id % 100) / 100) * (band[1] - band[0])));
        }
      }
      if (ov && typeof ov === 'object' && ov.era) {
        era = ov.era;
      } else if (saga === 'Dressrosa') {
        era = ch <= 699 ? 'Punk Hazard' : 'Dressrosa';
      } else if (saga === 'Four Emperors') {
        if (ch <= 824) era = 'Zou';
        else if (ch <= 902) era = 'Whole Cake Island';
        else if (ch <= 908) era = 'Levely';
        else era = 'Wano Country';
      } else {
        era = saga;
      }
    }
    const eraIdx = ERA_ORDER.indexOf(era);

    // Height
    const hFact = (byField.height_cm || []).find(f => Number.isFinite(Number(f.value)));
    const h = hFact ? Number(hFact.value) : null;

    // Age
    const ageFact = (byField.age || []).find(f => Number.isFinite(Number(f.value)));
    const deadAgeFact = (byField.age_at_death || []).find(f => Number.isFinite(Number(f.value)));
    const histAgeFact = (byField.historical_age || []).find(f => Number.isFinite(Number(f.value)));
    let a = null;
    let aLabel = null;
    if (ageFact) {
      a = Number(ageFact.value);
    } else if (deadAgeFact) {
      a = Number(deadAgeFact.value);
      aLabel = `${a} (at death)`;
    } else if (histAgeFact) {
      a = Number(histAgeFact.value);
      aLabel = `${a} (flashback)`;
    }

    // Birthday, blood type, origin, food
    const b = parseBirthday(byField.birthday?.[0]?.value);
    const bt = normalizeBloodType(byField.blood_type?.[0]?.value);
    const o = cleanText(byField.ocean_of_origin?.[0]?.value) || null;
    const pl = cleanText(byField.place_of_origin?.[0]?.value || byField.hometown?.[0]?.value || byField.residence?.[0]?.value) || null;
    const food = cleanText(byField.favorite_food?.[0]?.value) || null;

    const affCat = cleanText(byField.affiliation?.[0]?.value);
    const aff = (affCat && affCat.toLowerCase() !== 'unknown')
      ? affCat
      : (rawGroup && rawGroup !== 'Unknown' && rawGroup !== '—' ? rawGroup : '');
    const raceCat = cleanText(byField.race?.[0]?.value);
    const sp = (raceCat && raceCat.toLowerCase() !== 'unknown')
      ? raceCat
      : (rawSpecies && rawSpecies !== 'Unknown' ? rawSpecies : '');

    const fc = categorizeFaction(aff, rawGroup, era);
    const spCat = categorizeSpecies(sp, rawSpecies);
    const ab = (byField.abilities?.length || 0) > 0 ? 1 : 0;
    const eq = (byField.equipment?.length || 0) > 0 ? 1 : 0;
    const vc = new Set(facts.map(f => f.field)).size;

    const rec = { ch, era, eraIdx, fc, spCat, vc };
    if (h != null) rec.h = h;
    if (a != null) rec.a = a;
    if (aLabel) rec.aLabel = aLabel;
    if (b) rec.b = b;
    if (bt) rec.bt = bt;
    if (o) rec.o = o;
    if (pl) rec.pl = pl;
    if (aff) rec.aff = aff.length > 72 ? aff.slice(0, 69) + '…' : aff;
    if (sp) rec.sp = sp.length > 48 ? sp.slice(0, 45) + '…' : sp;
    if (food) rec.food = food.length > 64 ? food.slice(0, 61) + '…' : food;
    if (ab) rec.ab = 1;
    if (eq) rec.eq = 1;

    byId[id] = rec;
  }

  // 2. Egghead expansion characters (1258..1320)
  for (let i = 0; i < EGGHEAD.length; i++) {
    const [name, group, species, _saga, _desc, id] = EGGHEAD[i];
    const vit = EGGHEAD_VITALS[id] || {};
    const ch = vit.ch || (1058 + Math.floor((i / Math.max(1, EGGHEAD.length)) * 46));
    const era = 'Final Saga';
    const eraIdx = ERA_ORDER.indexOf(era);
    const fc = categorizeFaction(group, group, era);
    const spCat = categorizeSpecies(species, species);
    const rec = {
      ch,
      era,
      eraIdx,
      fc,
      spCat,
      vc: 3 + (vit.o ? 1 : 0) + (vit.ab?.length ? 1 : 0) + (vit.eq?.length ? 1 : 0),
    };
    if (vit.o) rec.o = vit.o;
    if (vit.pl) rec.pl = vit.pl;
    if (group) rec.aff = group;
    if (species) rec.sp = species;
    if (vit.ab?.length) rec.ab = 1;
    if (vit.eq?.length) rec.eq = 1;
    byId[id] = rec;
  }

  return {
    version: 'v28-egghead-1104',
    cutoffChapter: 1104,
    cutoffEpisode: 1138,
    eraOrder: ERA_ORDER,
    byId,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const index = buildCharacterDbIndex();
  const outPath = path.join(ROOT, 'public/assets/character-db-index.js');
  const script = `/* Auto-generated Vivre Card & Chronology Index (Ep. 1138 / Ch. 1104). Read-only metadata. */
(function (global) {
  'use strict';
  const DATA = ${JSON.stringify(index)};
  const ERA_ORDER = DATA.eraOrder;
  const BY_ID = DATA.byId;

  function getMeta(id) {
    return BY_ID[id] || BY_ID[String(id)] || null;
  }

  function compareChrono(a, b) {
    const idA = typeof a === 'object' ? a.id : Number(a);
    const idB = typeof b === 'object' ? b.id : Number(b);
    const ma = getMeta(idA);
    const mb = getMeta(idB);
    const ea = ma ? ma.eraIdx : 99;
    const eb = mb ? mb.eraIdx : 99;
    if (ea !== eb) return ea - eb;
    const ca = ma && ma.ch != null ? ma.ch : 99999;
    const cb = mb && mb.ch != null ? mb.ch : 99999;
    if (ca !== cb) return ca - cb;
    return idA - idB;
  }

  function formatHeight(cm) {
    if (!Number.isFinite(cm) || cm <= 0) return null;
    const totalIn = cm / 2.54;
    const ft = Math.floor(totalIn / 12);
    const inch = Math.round(totalIn % 12);
    const adjFt = inch === 12 ? ft + 1 : ft;
    const adjIn = inch === 12 ? 0 : inch;
    return cm.toLocaleString() + ' cm (' + adjFt + "'" + adjIn + '")';
  }

  const MONTH_NAMES = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function formatBirthday(b) {
    if (!Array.isArray(b) || b.length < 2) return null;
    return MONTH_NAMES[b[0]] + ' ' + b[1];
  }

  global.CharacterDBIndex = Object.freeze({
    version: DATA.version,
    cutoffChapter: DATA.cutoffChapter,
    cutoffEpisode: DATA.cutoffEpisode,
    ERA_ORDER,
    BY_ID,
    getMeta,
    compareChrono,
    formatHeight,
    formatBirthday,
  });
})(typeof window !== 'undefined' ? window : globalThis);
`;
  fs.writeFileSync(outPath, script, 'utf8');
  const count = Object.keys(index.byId).length;
  console.log(`Generated ${outPath}: ${count} characters, ${(script.length / 1024).toFixed(1)} KB`);
}
