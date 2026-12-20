import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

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

test('HotnessRanker baseline contains all 116 unique entries with valid roster links and bundled extra WebP portraits', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  assert.equal(HR.BASELINE.length, 116);
  const keys = new Set();
  const charIds = new Set();
  const extraSlugs = new Set();

  let rosterCount = 0;
  let extraCount = 0;

  for (const item of HR.BASELINE) {
    assert.ok(!keys.has(item.key), `Duplicate key: ${item.key}`);
    keys.add(item.key);
    if (item.charId !== null) {
      rosterCount++;
      assert.ok(!charIds.has(item.charId), `Duplicate charId: ${item.charId}`);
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

  assert.equal(rosterCount, 98);
  assert.equal(extraCount, 18);
});

test('HotnessRanker enforces strict 1-10 integer scale, ordering, custom additions, and summary export', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  assert.deepEqual([...HR.SCORES_ASC], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  assert.deepEqual([...HR.SCORES_DESC], [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);

  let s = HR.makeEmptyState();
  s = HR.setScore(s, 'c:24', 10);
  s = HR.setScore(s, 'c:93', 10);
  s = HR.setScore(s, 'hot:ripley', 9);
  s = HR.setScore(s, 'hot:uta', 8);
  s = HR.setScore(s, 'c:256', 1);

  // Invalid scores are ignored
  const beforeInvalid = s;
  assert.equal(HR.setScore(s, 'c:24', 11), beforeInvalid);
  assert.equal(HR.setScore(s, 'c:24', 0), beforeInvalid);
  assert.equal(HR.setScore(s, 'c:24', 7.5), beforeInvalid);

  // Reorder inside 10/10 bucket
  s = HR.setScore(s, 'c:93', 10, 0);
  assert.deepEqual([...HR.getOrderedKeysInScore(s, 10)], ['c:93', 'c:24']);

  // Custom character from main roster (Luffy id 0)
  s = HR.addCustomCharacter(s, 0);
  assert.deepEqual([...s.customCharIds], [0]);
  // Cannot duplicate baseline character (Nami id 24)
  s = HR.addCustomCharacter(s, 24);
  assert.deepEqual([...s.customCharIds], [0]);

  s = HR.setScore(s, 'c:0', 7);
  const { list, map } = HR.resolvePool(s, byId);
  assert.equal(list.length, 117);
  assert.equal(map['c:0'].name, 'Monkey D. Luffy');

  const stats = HR.computeStats(s, list.length);
  assert.equal(stats.ratedCount, 6);
  assert.equal(stats.counts[10], 2);
  assert.equal(stats.counts[1], 1);

  // Validate sanitizes bad data cleanly
  const validated = JSON.parse(JSON.stringify(HR.validate({
    ratings: { 'c:24': 10, 'c:93': 11, 'hot:uta': 0, 'bad:key': 5, 'hot:ripley': 8 },
    orders: { '10': ['c:24', 'c:24', 'hot:ripley'], '8': [] },
    skipped: ['c:24', 'c:256', 'c:256'],
    customCharIds: [0, -5, 24],
    notes: { 'c:24': '  Navigator  ' }
  })));
  assert.deepEqual(validated.ratings, { 'c:24': 10, 'hot:ripley': 8 });
  assert.deepEqual(validated.orders['10'], ['c:24']);
  assert.deepEqual(validated.orders['8'], ['hot:ripley']);
  assert.deepEqual(validated.skipped, ['c:256']);
  assert.deepEqual(validated.customCharIds, [0]);
  assert.equal(validated.notes['c:24'], 'Navigator');

  const text = HR.formatSummaryText(s, map, list.length);
  assert.match(text, /One Piece Hotness Ranker \(1–10 Scale\)/);
  assert.match(text, /=== 10 \/ 10 \(2\) ===/);
  assert.match(text, /#1 Nico Robin/);
  assert.match(text, /#2 Nami/);

  // Remove custom character cleans up its rating
  s = HR.removeCustomCharacter(s, 0);
  assert.deepEqual([...s.customCharIds], []);
  assert.equal(s.ratings['c:0'], undefined);
});

test('public/index.html wires the separate Hotness section cleanly', () => {
  const html = fs.readFileSync('public/index.html', 'utf8');
  assert.match(html, /assets\/hotness-ranker\.css/);
  assert.match(html, /assets\/hotness-ranker\.js/);
  assert.match(html, /hotness:'hotness'/);
  assert.match(html, /\['hotness','Hotness'\]/);
  assert.match(html, /window\.HotnessRanker\.View/);
});

test('HotnessRanker interactive badges, share codec, friend compatibility, and Discord export work end-to-end', () => {
  const HR = loadHotnessModule();
  const byId = loadFullRosterById();

  assert.equal(HR.BADGES.length, 16);

  let s = HR.makeEmptyState();
  s.captainName = 'Sanji';
  s = HR.setScore(s, 'c:24', 10);  // Nami
  s = HR.setScore(s, 'c:93', 10);  // Nico Robin
  s = HR.setScore(s, 'c:256', 10); // Boa Hancock
  s = HR.setScore(s, 'hot:ripley', 9);
  s = HR.setScore(s, 'hot:uta', 8);
  s = HR.setScore(s, 'c:616', 7);
  s = HR.setScore(s, 'c:418', 6);
  s = HR.setScore(s, 'c:386', 5);
  s = HR.setScore(s, 'c:55', 4);
  s = HR.setScore(s, 'c:63', 3);
  s = HR.setScore(s, 'c:529', 2);
  s = HR.setScore(s, 'c:557', 1);
  s = HR.addCustomCharacter(s, 0);
  s = HR.setScore(s, 'c:0', 8);
  s.duelsCompleted = 1;

  const { list, map } = HR.resolvePool(s, byId);
  const results = HR.evaluateBadges(s, list, map);
  const byBadgeId = Object.fromEntries(results.map(r => [r.id, r]));

  assert.equal(byBadgeId['first-spark'].earned, true);
  assert.equal(byBadgeId['mero-victim'].earned, true);
  assert.equal(byBadgeId['navigators-devotee'].earned, true);
  assert.equal(byBadgeId['ohara-scholar'].earned, true);
  assert.equal(byBadgeId['full-spectrum'].earned, true);
  assert.equal(byBadgeId['duelist'].earned, true);
  assert.equal(byBadgeId['wildcard'].earned, true);
  assert.equal(byBadgeId['master-116'].earned, false);

  // Pinning caps at 3
  s = HR.togglePinBadge(s, 'mero-victim');
  s = HR.togglePinBadge(s, 'navigators-devotee');
  s = HR.togglePinBadge(s, 'ohara-scholar');
  s = HR.togglePinBadge(s, 'full-spectrum');
  assert.deepEqual([...s.pinnedBadges], ['navigators-devotee', 'ohara-scholar', 'full-spectrum']);

  // Share code round-trip
  const code = HR.encodeShareCode(s, 'Sanji');
  assert.ok(code.length > 40 && code.length < 450, `Expected compact share code, got len=${code.length}`);
  const decoded = HR.decodeShareCode(code);
  assert.ok(decoded);
  assert.equal(decoded.captainName, 'Sanji');
  assert.equal(decoded.state.ratings['c:24'], 10);
  assert.equal(decoded.state.ratings['hot:ripley'], 9);
  assert.equal(decoded.state.ratings['c:0'], 8);
  assert.deepEqual([...decoded.state.pinnedBadges], ['navigators-devotee', 'ohara-scholar', 'full-spectrum']);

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

  const discord = HR.formatDiscordPost(s, map, list.length, `https://example.com/#hotness?share=${code}`);
  assert.match(discord, /Sanji's/);
  assert.match(discord, /Full Spectrum Judge/);
  assert.match(discord, /#hotness\?share=/);
});

test('compressImageDataUrl shrinks large PNGs to crisp WebP and preserves alpha for cutouts', async () => {
  const { compressImageDataUrl } = await import('../server/image-compress.mjs');
  const sharp = (await import('sharp')).default;

  // Convert real anime portrait to uncompressed high-res PNG (>200 KB) like Gemini returns
  const bigPng = await sharp('public/assets/hotness-portraits/uta.webp')
    .resize(1200, 1200, { fit: 'inside' })
    .png({ compressionLevel: 6 })
    .toBuffer();
  const dataUrl = `data:image/png;base64,${bigPng.toString('base64')}`;

  const res = await compressImageDataUrl(dataUrl, { preserveAlpha: false, quality: 80 });
  assert.equal(res.compressed, true);
  assert.equal(res.mimeType, 'image/webp');
  assert.ok(res.afterBytes < res.beforeBytes * 0.5, `Expected >50% savings, got ${res.beforeBytes} -> ${res.afterBytes}`);

  // Transparent RGBA PNG cutout (with actual transparent pixels)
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
  s = HR.setScore(s, 'c:24', 10);   // Nami (East Blue)
  s = HR.setScore(s, 'c:93', 10);   // Nico Robin (Alabasta)
  s = HR.setScore(s, 'c:256', 9);   // Boa Hancock (Summit War)
  s = HR.setScore(s, 'hot:ripley', 9); // Ripley (Elbaph)
  s = HR.setScore(s, 'c:616', 8);   // Black Maria (Four Emperors)
  s = HR.setScore(s, 'c:63', 4);    // Alvida (East Blue)
  s = HR.setScore(s, 'c:557', 2);   // Charlotte Flampe (Four Emperors)

  const { list, map } = HR.resolvePool(s, byId);
  const bk = HR.computeBreakdownAnalytics(s, map, list);

  assert.equal(bk.median, 9);
  assert.equal(bk.medianText, '9');
  assert.equal(bk.topPicks.length, 5);
  assert.equal(bk.topPicks[0].key, 'c:24');
  assert.equal(bk.bottomPicks.length, 3);
  assert.equal(bk.bottomPicks[0].key, 'c:557');
  assert.ok(bk.sagaAverages.length >= 3);
  assert.equal(bk.tierRows.length, 5); // scores 10, 9, 8, 4, 2
  assert.equal(bk.tierRows[0].score, 10);
  assert.equal(bk.tierRows[0].entries.length, 2);
});
