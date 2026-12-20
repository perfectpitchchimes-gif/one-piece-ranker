import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

function loadHotnessModule() {
  const src = fs.readFileSync('public/assets/hotness-ranker.js', 'utf8');
  const ctx = { window: {} };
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
