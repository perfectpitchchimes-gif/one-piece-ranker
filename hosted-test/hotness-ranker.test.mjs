import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createCommunityStore } from '../server/community.mjs';

function loadHotnessModule() {
  const src = fs.readFileSync('public/assets/hotness-ranker.js', 'utf8');
  const ctx = { window: {}, TextEncoder, TextDecoder, btoa, atob, Uint8Array };
  vm.runInNewContext(src, ctx);
  return ctx.window.HotnessRanker;
}

function loadFullRosterById() {
  const html = fs.readFileSync('public/index.html', 'utf8');
  const rawCode = html.slice(html.indexOf('const RAW = '), html.indexOf('\nconst CHARACTERS ='));
  const eggSrc = fs.readFileSync('public/assets/egghead-expansion.js', 'utf8');
  const ctx = { window: {} };
  vm.runInNewContext(eggSrc, ctx);
  const RAW = vm.runInNewContext(rawCode + '\nRAW;');
  const all = [...RAW, ...(ctx.window.EGGHEAD_ROSTER_ADDITIONS || [])];
  const byId = Object.create(null);
  for (const r of all) {
    byId[r[5]] = { id: r[5], name: r[0], crew: r[1], race: r[2], saga: r[3], note: r[4] };
  }
  return byId;
}

test('HotnessRanker expanded baseline (152) + 3 preset packs have zero duplicate keys, valid roster IDs, and valid WebP portraits', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  assert.equal(HR.BASELINE.length, 154);
  assert.equal(HR.LEGACY_BASELINE_LENGTH, 116);
  assert.equal(HR.PACKS.length, 4);

  const keys = new Set();
  const charIds = new Set();
  const extraSlugs = new Set();

  let rosterCount = 0;
  let extraCount = 0;
  let ageVariantCount = 0;

  for (const item of HR.BASELINE) {
    assert.ok(!keys.has(item.key), `Duplicate baseline key: ${item.key}`);
    keys.add(item.key);
    if (item.isAgeVariant) ageVariantCount++;

    if (item.charId !== null) {
      rosterCount++;
      assert.ok(!charIds.has(item.charId), `Duplicate baseline charId: ${item.charId}`);
      charIds.add(item.charId);
      assert.ok(byId[item.charId], `Missing roster charId ${item.charId} for ${item.name}`);
    } else {
      extraCount++;
      assert.ok(item.extraSlug, `Missing extraSlug for ${item.name}`);
      assert.ok(!extraSlugs.has(item.extraSlug), `Duplicate extraSlug: ${item.extraSlug}`);
      extraSlugs.add(item.extraSlug);
      const filePath = `public/${item.portrait}`;
      assert.ok(fs.existsSync(filePath), `Missing portrait file ${filePath}`);
      const buf = fs.readFileSync(filePath);
      assert.ok(buf.length > 1000, `Portrait too small: ${filePath}`);
      assert.equal(buf.toString('ascii', 0, 4), 'RIFF', `Not WebP RIFF: ${filePath}`);
      assert.equal(buf.toString('ascii', 8, 12), 'WEBP', `Not WebP: ${filePath}`);
    }
  }

  assert.equal(rosterCount, 126);
  assert.equal(extraCount, 28);
  assert.equal(ageVariantCount, 18); // Big Mom (3), Shinobu (3), Alvida (2), Gloriosa (2), Kokoro (2), Tsuru (2), Carrot (2), Wanda (2)

  // Verify every pack ID and extraEntry WebP is unique and valid
  for (const pack of HR.PACKS) {
    const totalInPack = (pack.charIds?.length || 0) + (pack.extraEntries?.length || 0);
    assert.ok(totalInPack >= 7, `Pack ${pack.id} too small (${totalInPack})`);
    for (const cid of pack.charIds || []) {
      assert.ok(byId[cid], `Pack ${pack.id} references missing charId ${cid}`);
      const k = `c:${cid}`;
      assert.ok(!keys.has(k), `Pack ${pack.id} collides with existing key ${k} (${byId[cid].name})`);
      keys.add(k);
    }
    for (const ex of pack.extraEntries || []) {
      const k = `hot:${ex.extraSlug}`;
      assert.ok(!keys.has(k), `Pack ${pack.id} extraEntry collides with ${k}`);
      keys.add(k);
      const filePath = `public/assets/hotness-portraits/${ex.extraSlug}.webp`;
      assert.ok(fs.existsSync(filePath), `Missing altform portrait ${filePath}`);
      const buf = fs.readFileSync(filePath);
      assert.ok(buf.length > 1000, `Altform portrait too small: ${filePath}`);
      assert.equal(buf.toString('ascii', 0, 4), 'RIFF');
      assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
    }
  }

  // Verify separate age/form variants exist with expected display labels
  const { map } = HR.resolvePool(HR.makeEmptyState(), byId);
  assert.equal(map['c:63'].name, 'Alvida (Post-Sube Sube)');
  assert.equal(map['hot:alvida-pre-df'].name, 'Alvida (Pre-Devil Fruit)');
  assert.equal(map['hot:big-mom-28'].name, 'Big Mom (Prime · Rocks Era)');
  assert.equal(map['hot:big-mom-48'].name, 'Big Mom (Age 48)');
  assert.equal(map['c:380'].name, 'Big Mom (Present · Age 68)');
  assert.equal(map['c:529'].name, 'Shinobu (Present Wano)');
  assert.equal(map['hot:shinobu-29'].name, 'Shinobu (Prime · Age 29)');
  assert.equal(map['hot:shinobu-slim'].name, 'Shinobu (Post-Wano Slim)');
  assert.equal(map['hot:carrot-sulong'].name, 'Carrot (Sulong Form)');
  assert.equal(map['hot:wanda-sulong'].name, 'Wanda (Sulong Form)');
});

test('HotnessRanker enforces strict 1-10 integer scale, preset packs, custom additions, and summary export', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  assert.deepEqual([...HR.SCORES_ASC], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual([...HR.SCORES_DESC], [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);

  let s = HR.makeEmptyState();
  s = HR.setScore(s, 'c:24', 10);
  s = HR.setScore(s, 'c:93', 10);
  s = HR.setScore(s, 'hot:ripley', 9);
  s = HR.setScore(s, 'hot:big-mom-28', 8);
  s = HR.setScore(s, 'c:256', 1);

  // Invalid scores are ignored
  const beforeInvalid = s;
  assert.equal(HR.setScore(s, 'c:24', 11), beforeInvalid);
  assert.equal(HR.setScore(s, 'c:24', 0), beforeInvalid);
  assert.equal(HR.setScore(s, 'c:24', 7.5), beforeInvalid);

  // Reorder inside 10/10 bucket
  s = HR.setScore(s, 'c:93', 10, 0);
  assert.deepEqual([...HR.getOrderedKeysInScore(s, 10)], ['c:93', 'c:24']);

  // Toggle Husbando pack adds 52 iconic men without losing baseline
  s = HR.togglePack(s, 'husbandos');
  assert.deepEqual([...s.enabledPacks], ['husbandos']);
  let poolWithPack = HR.resolvePool(s, byId);
  assert.equal(poolWithPack.list.length, 154 + 52);
  assert.equal(poolWithPack.map['c:9'].name, 'Roronoa Zoro');
  s = HR.setScore(s, 'c:9', 10);

  // Toggle pack off preserves rating in state, excludes from active pool stats cleanly
  s = HR.togglePack(s, 'husbandos');
  assert.deepEqual([...s.enabledPacks], []);
  assert.equal(s.ratings['c:9'], 10);
  const poolOff = HR.resolvePool(s, byId);
  assert.equal(poolOff.list.length, 154);
  assert.equal(HR.computeStats(s, poolOff.list).ratedCount, 5);

  // Custom character outside baseline & packs (Wapol id 84)
  s = HR.addCustomCharacter(s, 84);
  assert.deepEqual([...s.customCharIds], [84]);
  // Cannot duplicate baseline character (Nami id 24)
  s = HR.addCustomCharacter(s, 24);
  assert.deepEqual([...s.customCharIds], [84]);

  s = HR.setScore(s, 'c:84', 7);
  const { list, map } = HR.resolvePool(s, byId);
  assert.equal(list.length, 155);
  assert.equal(map['c:84'].name, 'Wapol');

  const stats = HR.computeStats(s, list);
  assert.equal(stats.ratedCount, 6);
  assert.equal(stats.counts[10], 2);
  assert.equal(stats.counts[1], 1);

  const text = HR.formatSummaryText(s, map, list);
  assert.match(text, /One Piece Hotness Ranker \(1–10 Scale\)/);
  assert.match(text, /=== 10 \/ 10 \(2\) ===/);
  assert.match(text, /#1 Nico Robin/);
  assert.match(text, /#2 Nami/);

  // Remove custom character cleans up its rating
  s = HR.removeCustomCharacter(s, 84);
  assert.deepEqual([...s.customCharIds], []);
  assert.equal(s.ratings['c:84'], undefined);
});

test('public/index.html wires the separate Hotness section cleanly with cache-busting and share-link welcome skip', () => {
  const html = fs.readFileSync('public/index.html', 'utf8');
  assert.match(html, /assets\/hotness-ranker\.css\?v=/);
  assert.match(html, /assets\/hotness-ranker\.js\?v=/);
  assert.match(html, /hotness:'hotness'/);
  assert.match(html, /\['hotness','Hotness'\]/);
  assert.match(html, /window\.HotnessRanker\.View/);
  const cr = fs.readFileSync('public/assets/community-ranker.js', 'utf8');
  assert.match(cr, /#\s*hotness\\\?\.\*share=/);
});

test('HotnessRanker 20 interactive badges, v2 & legacy v1 share codec, friend compatibility, and Discord export work end-to-end', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  assert.equal(HR.BADGES.length, 20);

  let s = HR.makeEmptyState();
  s.captainName = 'Sanji';
  s = HR.togglePack(s, 'husbandos');
  s = HR.setScore(s, 'c:24', 10);  // Nami
  s = HR.setScore(s, 'c:93', 10);  // Nico Robin
  s = HR.setScore(s, 'c:256', 10); // Boa Hancock
  s = HR.setScore(s, 'hot:big-mom-28', 9);
  s = HR.setScore(s, 'hot:big-mom-48', 7);
  s = HR.setScore(s, 'c:380', 2);
  s = HR.setScore(s, 'hot:alvida-pre-df', 3);
  s = HR.setScore(s, 'c:63', 8);
  s = HR.setScore(s, 'hot:shinobu-29', 9);
  s = HR.setScore(s, 'hot:ripley', 9);
  s = HR.setScore(s, 'hot:uta', 8);
  s = HR.setScore(s, 'c:616', 6);
  s = HR.setScore(s, 'c:418', 5);
  s = HR.setScore(s, 'c:386', 4);
  s = HR.setScore(s, 'c:557', 1);
  // 3 pack characters
  s = HR.setScore(s, 'c:9', 10);
  s = HR.setScore(s, 'c:36', 9);
  s = HR.setScore(s, 'c:244', 10);
  // 1 custom character
  s = HR.addCustomCharacter(s, 84);
  s = HR.setScore(s, 'c:84', 6);
  s.duelsCompleted = 1;
  s.bracketsCompleted = 1;
  s.lastBracketChampion = 'c:24';
  s.publishedToCrew = true;

  const { list, map } = HR.resolvePool(s, byId);
  const results = HR.evaluateBadges(s, list, map);
  const byBadgeId = Object.fromEntries(results.map(r => [r.id, r]));

  assert.equal(byBadgeId['first-spark'].earned, true);
  assert.equal(byBadgeId['age-connoisseur'].earned, true);
  assert.equal(byBadgeId['mero-victim'].earned, true);
  assert.equal(byBadgeId['navigators-devotee'].earned, true);
  assert.equal(byBadgeId['ohara-scholar'].earned, true);
  assert.equal(byBadgeId['full-spectrum'].earned, true);
  assert.equal(byBadgeId['duelist'].earned, true);
  assert.equal(byBadgeId['bracket-champ'].earned, true);
  assert.equal(byBadgeId['crew-publisher'].earned, true);
  assert.equal(byBadgeId['pack-explorer'].earned, true);
  assert.equal(byBadgeId['wildcard'].earned, true);
  assert.equal(byBadgeId['master-116'].earned, false);

  // Pinning caps at 3
  s = HR.togglePinBadge(s, 'mero-victim');
  s = HR.togglePinBadge(s, 'age-connoisseur');
  s = HR.togglePinBadge(s, 'bracket-champ');
  s = HR.togglePinBadge(s, 'full-spectrum');
  assert.deepEqual([...s.pinnedBadges], ['age-connoisseur', 'bracket-champ', 'full-spectrum']);

  // v2 Share code round-trip (includes age variants + packs + custom)
  const code = HR.encodeShareCode(s, 'Sanji');
  assert.ok(code.length > 40 && code.length < 600, `Expected compact v2 share code, got len=${code.length}`);
  const decoded = HR.decodeShareCode(code);
  assert.ok(decoded);
  assert.equal(decoded.captainName, 'Sanji');
  assert.equal(decoded.state.ratings['c:24'], 10);
  assert.equal(decoded.state.ratings['hot:big-mom-28'], 9);
  assert.equal(decoded.state.ratings['c:9'], 10);
  assert.equal(decoded.state.ratings['c:84'], 6);
  assert.ok(decoded.state.enabledPacks.includes('husbandos'));
  assert.deepEqual([...decoded.state.pinnedBadges], ['age-connoisseur', 'bracket-champ', 'full-spectrum']);

  // Legacy v1 Share code (116-char b string) still decodes cleanly!
  const legacyB = 'A' + '9' + '0'.repeat(114);
  const legacyJson = JSON.stringify({ v: 1, n: 'LegacyFan', b: legacyB, t: [0, 1], p: ['navigators-devotee'] });
  const legacyToken = Buffer.from(legacyJson, 'utf8').toString('base64url');
  const decodedLegacy = HR.decodeShareCode(legacyToken);
  assert.ok(decodedLegacy);
  assert.equal(decodedLegacy.captainName, 'LegacyFan');
  assert.equal(decodedLegacy.state.ratings['c:24'], 10);
  assert.equal(decodedLegacy.state.ratings['c:93'], 9);

  // Friend Taste Compatibility
  let friend = HR.makeEmptyState();
  friend = HR.setScore(friend, 'c:24', 10);
  friend = HR.setScore(friend, 'c:93', 10);
  friend = HR.setScore(friend, 'c:256', 4); // clash Δ6!
  const cmp = HR.compareHotnessLists(s, friend, map);
  assert.equal(cmp.sharedCount, 3);
  assert.equal(cmp.compatibilityPct, 78);
  assert.equal(cmp.clashes[0].key, 'c:256');
  assert.equal(cmp.clashes[0].diff, 6);

  const discord = HR.formatDiscordPost(s, map, list, `https://example.com/#hotness?share=${code}`);
  assert.match(discord, /Sanji's/);
  assert.match(discord, /Timeline Connoisseur/);
  assert.match(discord, /#hotness\?share=/);
});

test('Hotness Cup Knockout Bracket runs 8-contender tournament to Champion and maps scores 10->7', () => {
  const HR = loadHotnessModule();
  const entrants = ['c:24', 'c:93', 'c:256', 'c:347', 'c:616', 'c:418', 'hot:ripley', 'hot:big-mom-28'];
  let b = HR.createBracket(entrants, 8, { shuffle: false });
  assert.ok(b);
  assert.equal(b.size, 8);
  assert.equal(b.totalRounds, 3);
  assert.equal(HR.getBracketRoundLabel(8, 0), 'Quarterfinals');
  assert.equal(HR.getBracketRoundLabel(8, 1), 'Semifinals');
  assert.equal(HR.getBracketRoundLabel(8, 2), 'Grand Finals');

  // Play all 7 matches (always picking side 'a')
  for (let i = 0; i < 7; i++) {
    assert.equal(b.champion, null);
    b = HR.pickBracketWinner(b, 'a');
  }
  assert.equal(b.champion, 'c:24');
  assert.ok(b.runnerUp);
  assert.equal(b.semifinalists.length, 2);

  const mapped = HR.bracketToScores(b);
  assert.equal(Object.keys(mapped).length, 8);
  assert.equal(mapped[b.champion], 10);
  assert.equal(mapped[b.runnerUp], 9);
  for (const sf of b.semifinalists) assert.equal(mapped[sf], 8);
});

test('SQLite Crew Hotness Consensus API stores, aggregates, ranks Civil Wars/Crowns, updates, and deletes submissions', () => {
  const store = createCommunityStore({ dbPath: ':memory:' });
  try {
    const sub1 = store.upsertHotnessSubmission({
      displayName: 'Sanji',
      ratings: { 'c:24': 10, 'c:93': 10, 'hot:big-mom-28': 9, 'c:380': 2 },
      pinnedBadges: ['navigators-devotee', 'age-connoisseur'],
      topOrder: ['c:24', 'c:93']
    });
    assert.ok(sub1.id);
    assert.ok(sub1.editToken.length >= 32);
    assert.equal(sub1.ratedCount, 4);

    const sub2 = store.upsertHotnessSubmission({
      displayName: 'Zoro',
      ratings: { 'c:24': 10, 'c:93': 9, 'hot:big-mom-28': 3, 'c:380': 8 },
      pinnedBadges: ['ohara-scholar'],
      topOrder: ['c:24']
    });

    const summary = store.getHotnessSummary();
    assert.equal(summary.submissionCount, 2);
    assert.equal(summary.totalVotes, 8);
    assert.equal(summary.leaderboard[0].key, 'c:24');
    assert.equal(summary.leaderboard[0].avg, 10);
    assert.equal(summary.leaderboard[0].tens, 2);
    // Unanimous crowns should include Nami (10.0) and Robin (9.5, stddev 0.5)
    assert.ok(summary.unanimousCrowns.some(x => x.key === 'c:24'));
    assert.ok(summary.unanimousCrowns.some(x => x.key === 'c:93'));
    // Most controversial should be Big Mom Prime (9 vs 3, σ=3) and Big Mom Present (2 vs 8, σ=3)
    assert.equal(summary.mostControversial[0].stddev, 3);

    // Update existing submission via editToken
    const updated = store.upsertHotnessSubmission({
      editToken: sub1.editToken,
      displayName: 'Black Leg Sanji',
      ratings: { 'c:24': 10, 'c:93': 10 },
      pinnedBadges: ['navigators-devotee']
    });
    assert.equal(updated.id, sub1.id);
    assert.equal(updated.displayName, 'Black Leg Sanji');
    assert.equal(updated.ratedCount, 2);

    // Reject delete with wrong token
    assert.throws(() => store.deleteHotnessSubmission(sub1.id, 'wrong-token-1234567890'), { code: 'NOT_FOUND' });

    // Delete with valid token
    const del = store.deleteHotnessSubmission(sub1.id, sub1.editToken);
    assert.equal(del.deleted, true);
    assert.equal(store.getHotnessSummary().submissionCount, 1);
  } finally {
    store.close();
  }
});

test('All 7 final polish upgrades: Alt-Forms pack codec, moveInScore, Bracket Road, Cross-Insights & Passcode Restore', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  // 1. Alt-Forms pack + v2 share codec round-trip for hot:* pack entries
  let s = HR.makeEmptyState();
  s = HR.togglePack(s, 'altforms');
  const pool = HR.resolvePool(s, byId);
  assert.equal(pool.list.length, 154 + 7);
  assert.equal(pool.map['hot:nami-pre-ts'].name, 'Nami (Pre-Timeskip)');
  assert.equal(pool.map['hot:carrot-sulong'].name, 'Carrot (Sulong Form)');
  assert.equal(pool.map['hot:wanda-sulong'].name, 'Wanda (Sulong Form)');
  assert.equal(pool.map['hot:buckin-prime'].name, 'Miss Buckin (Prime · Rocks Era)');

  s = HR.setScore(s, 'c:24', 10);
  s = HR.setScore(s, 'c:93', 10);
  s = HR.setScore(s, 'hot:nami-pre-ts', 10);
  s = HR.setScore(s, 'c:557', 9);
  s = HR.setScore(s, 'c:380', 3);

  // 2. Mobile intra-tier reorder helper (moveInScore)
  assert.deepEqual([...HR.getOrderedKeysInScore(s, 10)], ['c:24', 'c:93', 'hot:nami-pre-ts']);
  s = HR.moveInScore(s, 'hot:nami-pre-ts', 0);
  assert.deepEqual([...HR.getOrderedKeysInScore(s, 10)], ['hot:nami-pre-ts', 'c:24', 'c:93']);
  s = HR.moveInScore(s, 'hot:nami-pre-ts', 1);
  assert.deepEqual([...HR.getOrderedKeysInScore(s, 10)], ['c:24', 'hot:nami-pre-ts', 'c:93']);

  // v2 Share code preserves altforms hot:* ratings
  const token = HR.encodeShareCode(s, 'ViviFan');
  const dec = HR.decodeShareCode(token);
  assert.ok(dec);
  assert.equal(dec.state.ratings['hot:nami-pre-ts'], 10);
  assert.ok(dec.state.enabledPacks.includes('altforms'));

  // 3. Hotness vs Main Character Tier Cross-Insights
  const mainAssignments = { 24: 'S+', 93: 'S', 557: 'F', 380: 'A' };
  const cross = HR.computeCrossInsights(s, mainAssignments, pool.map);
  assert.equal(cross.overlapCount, 4);
  assert.equal(cross.totalPackage.length, 2); // Nami + Robin
  assert.equal(cross.guiltyPleasures.length, 1); // Flampe (F tier, 9/10 hotness)
  assert.equal(cross.guiltyPleasures[0].key, 'c:557');
  assert.equal(cross.pureRespect.length, 1); // Big Mom Present (A tier, 3/10 hotness)
  assert.equal(cross.pureRespect[0].key, 'c:380');

  // 4. Bracket Champion Road path
  const entrants = ['c:24', 'c:93', 'c:256', 'c:347', 'c:616', 'c:418', 'hot:ripley', 'hot:big-mom-28'];
  let b = HR.createBracket(entrants, 8, { shuffle: false });
  for (let i = 0; i < 7; i++) b = HR.pickBracketWinner(b, 'a');
  const road = HR.getBracketChampionPath(b);
  assert.equal(road.length, 3);
  assert.equal(road[0].roundLabel, 'Quarterfinals');
  assert.equal(road[2].roundLabel, 'Grand Finals');
  assert.equal(road[2].opponentKey, b.runnerUp);

  // 5. SQLite Hotness Restore Passcode round-trip
  const store = createCommunityStore({ dbPath: ':memory:' });
  try {
    const pub = store.upsertHotnessSubmission({
      displayName: 'Sanji',
      ratings: { 'c:24': 10, 'hot:nami-pre-ts': 9 },
      pinnedBadges: ['navigators-devotee'],
      topOrder: ['c:24', 'hot:nami-pre-ts'],
      enabledPacks: ['altforms']
    });
    assert.match(pub.passcode, /^OP-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/);

    const restored = store.restoreHotnessByPasscode(pub.passcode);
    assert.equal(restored.id, pub.id);
    assert.equal(restored.displayName, 'Sanji');
    assert.equal(restored.ratings['hot:nami-pre-ts'], 9);
    assert.deepEqual(restored.enabledPacks, ['altforms']);
    assert.notEqual(restored.editToken, pub.editToken); // fresh token issued for restored device!

    assert.throws(() => store.restoreHotnessByPasscode('BAD-CODE'), { code: 'INVALID_PASSCODE' });
  } finally {
    store.close();
  }
});

test('compressImageDataUrl shrinks large PNGs to crisp WebP and preserves alpha for cutouts', async () => {
  const { compressImageDataUrl } = await import('../server/image-compress.mjs');
  const sharp = (await import('sharp')).default;

  const bigPng = await sharp('public/assets/hotness-portraits/uta.webp')
    .resize(1200, 1200, { fit: 'inside' })
    .png({ compressionLevel: 6 })
    .toBuffer();
  const dataUrl = `data:image/png;base64,${bigPng.toString('base64')}`;

  const res = await compressImageDataUrl(dataUrl, { preserveAlpha: false, quality: 80 });
  assert.equal(res.compressed, true);
  assert.equal(res.mimeType, 'image/webp');
  assert.ok(res.afterBytes < res.beforeBytes * 0.5, `Expected >50% savings, got ${res.beforeBytes} -> ${res.afterBytes}`);

  const bigAlphaPng = await sharp('public/assets/ui-icons/hot-flame.png')
    .resize(900, 900, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  const alphaRes = await compressImageDataUrl(`data:image/png;base64,${bigAlphaPng.toString('base64')}`, { preserveAlpha: true });
  assert.equal(alphaRes.compressed, true);
  assert.equal(alphaRes.mimeType, 'image/webp');
  const meta = await sharp(alphaRes.buffer).metadata();
  assert.equal(meta.hasAlpha, true);
});

test('computeBreakdownAnalytics computes median, archetype, saga averages, top/bottom picks, and 10->1 tier rows', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  let s = HR.makeEmptyState();
  s = HR.setScore(s, 'c:24', 10);
  s = HR.setScore(s, 'c:93', 10);
  s = HR.setScore(s, 'c:256', 9);
  s = HR.setScore(s, 'hot:ripley', 9);
  s = HR.setScore(s, 'c:616', 8);
  s = HR.setScore(s, 'c:63', 4);
  s = HR.setScore(s, 'c:557', 2);

  const { list, map } = HR.resolvePool(s, byId);
  const bk = HR.computeBreakdownAnalytics(s, map, list);

  assert.equal(bk.median, 9);
  assert.equal(bk.medianText, '9');
  assert.equal(bk.topPicks.length, 5);
  assert.equal(bk.topPicks[0].key, 'c:24');
  assert.equal(bk.bottomPicks.length, 3);
  assert.equal(bk.bottomPicks[0].key, 'c:557');
  assert.ok(bk.sagaAverages.length >= 3);
  assert.equal(bk.tierRows.length, 5);
  assert.equal(bk.tierRows[0].score, 10);
  assert.equal(bk.tierRows[0].entries.length, 2);
});
