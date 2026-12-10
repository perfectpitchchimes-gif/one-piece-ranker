import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import vm from 'node:vm';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createGeminiBattleEngine, DEFAULT_TEXT_MODEL, DEFAULT_IMAGE_MODEL, BATTLE_RULES } from '../server/gemini-battle.mjs';
import { createCommunityStore } from '../server/community.mjs';
import { createRateLimiter } from '../server/rate-limit.mjs';
import { ARC_IDS } from '../server/arcs.mjs';
import { createPortableHandler } from '../portable-local.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const PUBLIC = resolve(ROOT, 'public');

test('v28 frontend add-ons and End-of-Egghead expansion parse cleanly and verify 32 arcs + 63 Egghead characters/portraits', async () => {
  for (const rel of ['assets/egghead-expansion.js', 'assets/arc-ranker.js', 'assets/community-ranker.js', 'assets/gemini-battle.js', 'assets/grand-line-enhancements.js']) {
    const src = await readFile(resolve(PUBLIC, rel), 'utf8');
    new vm.Script(src, { filename: rel });
  }

  const ctx = vm.createContext({
    window: {},
    getEmbeddedPortrait: () => null,
    isLocalPortraitSource: () => false,
    portraitDisplayBackground: () => '#eee'
  });
  ctx.window = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/egghead-expansion.js'), 'utf8'), ctx);
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/arc-ranker.js'), 'utf8'), ctx);

  // Verify 32 main canonical arcs + 20 canon mini-arcs & cover stories (52 total, Spoiler-Safe Ep. 1138 / Ch. 1104)
  assert.equal(ctx.ArcRanker.MAIN_ARCS.length, 32);
  assert.equal(ctx.ArcRanker.MINI_ARCS.length, 20);
  assert.equal(ctx.ArcRanker.ARCS.length, 52);
  assert.equal(ctx.ArcRanker.ARC_IDS.size, 52);
  assert.equal(ARC_IDS.size, 52);
  assert.ok(ARC_IDS.has('egghead-island'));
  assert.ok(ARC_IDS.has('gaimon-island'));
  assert.ok(ARC_IDS.has('buggy-crew-adventure'));
  assert.ok(ARC_IDS.has('germa-66-excursion'));
  assert.equal(ctx.ArcRanker.ARC_BY_ID['egghead-island'].chapters, '1058–1104 (Ep. 1138)');
  assert.equal(ctx.ArcRanker.ARC_BY_ID['gaimon-island'].kind, 'mini');
  assert.equal(ctx.ArcRanker.ARC_BY_ID['buggy-crew-adventure'].badge, 'Cover Story');

  // Verify all 63 Egghead additions & portraits exist on disk and contain zero post-Ep 1138 / Ch 1104 spoilers
  assert.equal(ctx.EGGHEAD_ROSTER_ADDITIONS.length, 63);
  assert.equal(ctx.EGGHEAD_CUTOFF_CHAPTER, 1104);
  assert.equal(ctx.EGGHEAD_CUTOFF_EPISODE, 1138);
  assert.match(BATTLE_RULES, /Episode 1138.*Chapter 1104/i);
  const allEggheadText = [
    ...ctx.EGGHEAD_ROSTER_ADDITIONS.map(r => r[4]),
    ...Object.values(ctx.EGGHEAD_PROFILE_UPDATES),
    ctx.ArcRanker.ARC_BY_ID['egghead-island'].summary,
    ...ctx.ArcRanker.ARC_BY_ID['egghead-island'].highlights
  ].join('\n');
  for (const forbidden of [
    /1\.8B/i,
    /Haki knot/i,
    /worldwide broadcast/i,
    /Itsumade|Fengxi|Bakotsu|Sandworm/i,
    /Clou D\. Clover/i,
    /sole satellite/i,
    /sacrifices herself/i,
    /promoted to Warrior God/i,
    /Catarina Devon/i,
    /Former Warrior God/i,
    /rescue Sun God Nika/i,
    /escort the Sunny/i
  ]) {
    assert.doesNotMatch(allEggheadText, forbidden, `Found post-Ep 1138 spoiler matching ${forbidden}`);
  }
  for (const row of ctx.EGGHEAD_ROSTER_ADDITIONS) {
    const id = row[5];
    const p = ctx.getEmbeddedPortrait(id);
    assert.ok(p && p.src, `Portrait missing for Egghead character #${id} ${row[0]}`);
    assert.equal(ctx.isLocalPortraitSource(p.src), true);
    const info = await stat(resolve(PUBLIC, p.src));
    assert.ok(info.size > 1000, `Portrait file too small for #${id}`);
  }

  const valid = ctx.ArcRanker.validate({ 'enies-lobby': 'S', 'egghead-island': 'S' }, { S: ['egghead-island', 'enies-lobby'] });
  assert.deepEqual([...valid.arcTierOrders.S], ['egghead-island', 'enies-lobby']);
  assert.throws(() => ctx.ArcRanker.validate({ 'not-a-real-arc': 'S' }, {}));

  const moved = ctx.ArcRanker.moveArc({ 'enies-lobby': 'S', 'marineford': 'S' }, { S: ['enies-lobby', 'marineford'] }, 'marineford', 'S', 'enies-lobby');
  assert.deepEqual([...moved.arcTierOrders.S], ['marineford', 'enies-lobby']);
});

test('v28 portable server integrates Gemini Battle Arena, Community SQLite Leaderboard, and public host mode', async () => {
  const mockCalls = [];
  const mockClient = {
    interactions: {
      async create(params) {
        mockCalls.push(params);
        if (params.response_format?.type === 'image') {
          return { output_image: { data: Buffer.from('FAKEPNG').toString('base64'), mime_type: 'image/png' } };
        }
        return {
          output_text: JSON.stringify({
            verdict: 'left',
            confidence: 'high',
            headline: 'King of Hell Breaks the Flame',
            summary: 'Zoro defeats King through Conqueror-infused slashes.',
            playByPlay: [
              'King opens with an aerial flame barrage.',
              'Zoro reads the flame-off speed window and closes distance.',
              'King of Hell finishes the duel.'
            ],
            reasoning: ['Zoro mastered Conqueror coating at Onigashima.'],
            uncertainty: ['Fresh neutral-ground rematch could differ from raid conditions.'],
            scenePrompt: 'Zoro leaping through green haki lightning clashing against King in flames.'
          })
        };
      }
    }
  };

  const validCharacterIds = new Set([0, 9, 25, 496]);
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile(id) {
      const names = { 0: 'Monkey D. Luffy', 9: 'Roronoa Zoro', 25: 'Usopp', 496: 'King' };
      return names[id] ? { id, name: names[id] } : null;
    }
  };
  const gemini = createGeminiBattleEngine({
    client: mockClient,
    loadPortraitBytes: async () => ({ buffer: Buffer.from('RIFFWEBP'), mimeType: 'image/webp' })
  });
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const rateLimiter = createRateLimiter();

  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    gemini,
    community,
    rateLimiter,
    allowPublicHost: true
  });

  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;

  try {
    // Health & Gemini status
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.geminiEnabled, true);
    assert.equal(health.communityEnabled, true);

    const gStatus = await (await fetch(`${base}/api/gemini-battle/status`)).json();
    assert.equal(gStatus.enabled, true);
    assert.equal(gStatus.textModel, DEFAULT_TEXT_MODEL);
    assert.equal(gStatus.imageModel, DEFAULT_IMAGE_MODEL);

    // Gemini narration + panel with reference portraits, stage/mode, and Hall of Clashes archiving
    const battleRes = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 9, right: 496, stage: 'onigashima', mode: 'awakening' })
    });
    assert.equal(battleRes.status, 200);
    const battle = await battleRes.json();
    assert.equal(battle.verdict, 'left');
    assert.equal(battle.stage, 'onigashima');
    assert.equal(battle.mode, 'awakening');
    assert.ok(battle.battleId);
    assert.equal(battle.playByPlay.length, 3);

    const panelRes = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 9, right: 496, style: 'manga', stage: 'onigashima', battleId: battle.battleId, scenePrompt: battle.scenePrompt })
    });
    assert.equal(panelRes.status, 200);
    const panel = await panelRes.json();
    assert.equal(panel.kind, 'panel');
    assert.deepEqual(panel.usedReferences, { left: true, right: true });
    const panelContent = mockCalls[1].input[0]?.content || mockCalls[1].input;
    assert.equal(panelContent.filter(p => p.type === 'image').length, 2);

    // Hall of Clashes archive + cheers
    const archRes = await (await fetch(`${base}/api/gemini-battle/archive`)).json();
    assert.equal(archRes.battles.length, 1);
    assert.equal(archRes.battles[0].id, battle.battleId);
    assert.equal(archRes.battles[0].stage, 'onigashima');
    assert.equal(archRes.battles[0].hasPanel, true);
    assert.equal(archRes.battles[0].panelDataUrl, null);
    assert.match(archRes.battles[0].panelUrl || '', /^\/api\/gemini-battle\/archive\/[a-f0-9-]+\/image\?page=0/);
    const imgRes = await fetch(`${base}${archRes.battles[0].panelUrl}`);
    assert.equal(imgRes.status, 200);
    assert.equal(imgRes.headers.get('content-type'), 'image/png');
    const cheerRes = await (await fetch(`${base}/api/gemini-battle/archive/cheer`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: battle.battleId })
    })).json();
    assert.equal(cheerRes.cheers, 1);

    // Community submit + update-in-place + aggregate
    const s1 = await (await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Ace', assignments: { 0: 'S', 25: 'S' }, arcAssignments: { 'enies-lobby': 'S' } })
    })).json();
    assert.equal(s1.updated, false);
    assert.match(s1.editToken, /^[a-f0-9]{64}$/);

    const s2 = await (await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Sabo', assignments: { 0: 'S', 25: 'F' }, arcAssignments: { 'enies-lobby': 'A' } })
    })).json();
    assert.equal(s2.updated, false);

    // Ace updates their submission using editToken
    const s1u = await (await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Ace', editToken: s1.editToken, assignments: { 0: 'S', 25: 'S' }, arcAssignments: { 'enies-lobby': 'S', 'marineford': 'S' } })
    })).json();
    assert.equal(s1u.updated, true);

    const agg = await (await fetch(`${base}/api/community/summary`)).json();
    assert.equal(agg.stats.totalSubmissions, 2);
    const usopp = agg.characters.find(c => c.id === 25);
    assert.equal(usopp.avgScore, 3.5);
    assert.equal(usopp.stdDev, 2.5);
    assert.equal(agg.arcs.find(a => a.id === 'marineford').consensusTier, 'S');

    // Head-to-Head Friend Rivalry endpoint returns public rankings without leaking editToken
    const rival = await (await fetch(`${base}/api/community/ranker?id=${encodeURIComponent(s2.submissionId)}`)).json();
    assert.equal(rival.displayName, 'Sabo');
    assert.equal(rival.assignments['25'], 'F');
    assert.equal(rival.arcAssignments['enies-lobby'], 'A');
    assert.equal(rival.editToken, undefined);
    assert.equal(rival.edit_token_hash, undefined);

    // Cross-origin POST still blocked
    const evil = await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ assignments: { 0: 'S' } })
    });
    assert.equal(evil.status, 403);
  } finally {
    srv.close();
    community.close();
  }
});

test('Gemini Battle Arena enforces per-IP hourly/daily caps and global breaker without burning quota on 400s', async () => {
  const mockClient = {
    interactions: {
      async create(params) {
        if (params.response_format?.type === 'image') {
          return { output_image: { data: Buffer.from('FAKEPNG').toString('base64'), mime_type: 'image/png' } };
        }
        return {
          output_text: JSON.stringify({
            verdict: 'left',
            confidence: 'high',
            headline: 'Gear 5 Meets Three-Sword Haki',
            summary: 'Luffy overwhelms Zoro in a close Conqueror Haki showdown.',
            playByPlay: [
              'Zoro opens with an Ashura-infused slash across the battlefield.',
              'Luffy rebounds the shockwave in Gear 5 with elastic momentum.',
              'Bajrang-class Conqueror Haki closes out the clash.'
            ],
            reasoning: ['Gear 5 grants superior durability and versatility through Ch. 1125.'],
            uncertainty: ['Fresh neutral-ground conditions could keep the exchange closer.'],
            scenePrompt: 'Gear 5 Luffy colliding with King of Hell Zoro amid golden and green haki lightning.'
          })
        };
      }
    }
  };
  const validCharacterIds = new Set([0, 9]);
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => (id === 0 ? { id: 0, name: 'Luffy' } : id === 9 ? { id: 9, name: 'Zoro' } : null)
  };
  const gemini = createGeminiBattleEngine({ client: mockClient });
  const rateLimiter = createRateLimiter();
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    gemini,
    rateLimiter,
    geminiLimits: { battleHourly: 2, battleDaily: 5, panelHourly: 1, panelDaily: 3, globalBattleDaily: 3, globalPanelDaily: 5 },
    allowPublicHost: true
  });
  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    // Initial status exposes quota
    const st0 = await (await fetch(`${base}/api/gemini-battle/status`, { headers: { 'X-Forwarded-For': '198.51.100.10' } })).json();
    assert.equal(st0.quota.battle.hourlyRemaining, 2);
    assert.equal(st0.quota.panel.hourlyRemaining, 1);

    // Invalid 400 body must NOT burn quota
    const bad = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.10' },
      body: JSON.stringify({ left: 0, right: 0 })
    });
    assert.equal(bad.status, 400);
    const stAfterBad = await (await fetch(`${base}/api/gemini-battle/status`, { headers: { 'X-Forwarded-For': '198.51.100.10' } })).json();
    assert.equal(stAfterBad.quota.battle.hourlyRemaining, 2);

    // User A: 2 battles succeed, 3rd hits hourly cap
    for (let i = 0; i < 2; i++) {
      const r = await fetch(`${base}/api/gemini-battle/analyze`, {
        method: 'POST',
        headers: { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.10' },
        body: JSON.stringify({ left: 0, right: 9 })
      });
      assert.equal(r.status, 200);
      const b = await r.json();
      assert.equal(b.quota.battle.hourlyRemaining, 1 - i);
    }
    const r3 = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.10' },
      body: JSON.stringify({ left: 0, right: 9 })
    });
    assert.equal(r3.status, 429);
    const b3 = await r3.json();
    assert.equal(b3.code, 'RATE_LIMITED');
    assert.equal(b3.quota.battle.remaining, 0);
    assert.match(b3.error, /hourly/i);

    // User B (different IP) gets 1 battle, then hits the global daily breaker (3 total)
    const rb1 = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.20' },
      body: JSON.stringify({ left: 0, right: 9 })
    });
    assert.equal(rb1.status, 200);
    const rb2 = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '203.0.113.20' },
      body: JSON.stringify({ left: 0, right: 9 })
    });
    assert.equal(rb2.status, 429);
    const bb2 = await rb2.json();
    assert.match(bb2.error, /shared daily/i);

    // Panel cap: 1 succeeds, 2nd returns 429
    const p1 = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.10' },
      body: JSON.stringify({ left: 0, right: 9 })
    });
    assert.equal(p1.status, 200);
    const p2 = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.10' },
      body: JSON.stringify({ left: 0, right: 9 })
    });
    assert.equal(p2.status, 429);
  } finally {
    srv.close();
  }
});

test('CommunityRanker.autoSync debounces updates, persists editToken, skips duplicates, and pauses on delete', async () => {
  const store = new Map();
  const requests = [];
  const ctx = vm.createContext({
    location: { protocol: 'https:' },
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    fetch: async (url, opts) => {
      const body = opts?.body ? JSON.parse(opts.body) : {};
      requests.push({ url, method: opts?.method || 'GET', body });
      if (url === '/api/community/submit') {
        return {
          ok: true,
          status: 200,
          headers: { get: () => null },
          json: async () => ({
            ok: true,
            updated: Boolean(body.editToken),
            editToken: body.editToken || 'a'.repeat(64),
            displayName: body.displayName,
            characterCount: Object.keys(body.assignments || {}).length,
            arcCount: Object.keys(body.arcAssignments || {}).length
          })
        };
      }
      if (url === '/api/community/submission') {
        return { ok: true, status: 200, headers: { get: () => null }, json: async () => ({ ok: true }) };
      }
      throw new Error('Unexpected fetch ' + url);
    },
    setTimeout,
    clearTimeout
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/community-ranker.js'), 'utf8'), ctx);

  const autoSync = ctx.CommunityRanker.autoSync;
  assert.equal(autoSync.getState().autoEnabled, true);
  assert.equal(autoSync.needsWelcome(), true);
  autoSync.dismissWelcome('Captain Alex');
  assert.equal(autoSync.needsWelcome(), false);
  assert.equal(autoSync.getState().displayName, 'Captain Alex');

  // Rapid schedule calls debounce into a single submit
  autoSync.schedule({ assignments: { 0: 'S' }, tierOrders: { S: [0] }, arcAssignments: {}, arcTierOrders: {} }, 40);
  autoSync.schedule({ assignments: { 0: 'S', 9: 'A' }, tierOrders: { S: [0], A: [9] }, arcAssignments: {}, arcTierOrders: {} }, 40);
  await new Promise(r => setTimeout(r, 120));
  assert.equal(requests.length, 1);
  assert.equal(requests[0].url, '/api/community/submit');
  assert.equal(Object.keys(requests[0].body.assignments).length, 2);
  assert.equal(autoSync.getState().phase, 'synced');
  assert.equal(autoSync.getState().editToken, 'a'.repeat(64));

  // Unchanged snapshot does not re-POST
  autoSync.schedule({ assignments: { 0: 'S', 9: 'A' }, tierOrders: { S: [0], A: [9] }, arcAssignments: {}, arcTierOrders: {} }, 30);
  await new Promise(r => setTimeout(r, 80));
  assert.equal(requests.length, 1);

  // Removing submission deletes and pauses auto-sync
  const removed = await autoSync.removeSubmission();
  assert.equal(removed.ok, true);
  assert.equal(autoSync.getState().autoEnabled, false);
  assert.equal(autoSync.getState().editToken, '');
});

test('Reset-proof Crew Passcode restores rankings across devices and keeps updating the same submission', async () => {
  const validCharacterIds = new Set([0, 9, 25]);
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => ({ id, name: 'Char ' + id })
  };
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const rateLimiter = createRateLimiter();
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    community,
    rateLimiter,
    allowPublicHost: true
  });
  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    // Device A submits and gets a reset-proof OP-XXXX-XXXX-XXXX-XXXX Crew Passcode
    const devA = await (await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Captain Law',
        assignments: { 0: 'S', 9: 'S', 25: 'A' },
        tierOrders: { S: [9, 0], A: [25] },
        arcAssignments: { 'enies-lobby': 'S', 'egghead-island': 'S' },
        arcTierOrders: { S: ['egghead-island', 'enies-lobby'] }
      })
    })).json();
    assert.match(devA.passcode, /^OP-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}(?:-[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{4}){3}$/);

    // Invalid format returns 400; unknown valid format returns 404
    const badFmt = await fetch(`${base}/api/community/restore`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'not-a-code' })
    });
    assert.equal(badFmt.status, 400);
    const missing = await fetch(`${base}/api/community/restore`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: 'OP-2222-3333-4444-5555' })
    });
    assert.equal(missing.status, 404);

    // Device B restores with lowercase/dashless passcode and receives full rankings + tier orders
    const restoredRes = await fetch(`${base}/api/community/restore`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: devA.passcode.toLowerCase().replace(/-/g, '') })
    });
    assert.equal(restoredRes.status, 200);
    const restored = await restoredRes.json();
    assert.equal(restored.displayName, 'Captain Law');
    assert.equal(restored.passcode, devA.passcode);
    assert.deepEqual(restored.assignments, { 0: 'S', 9: 'S', 25: 'A' });
    assert.deepEqual(restored.tierOrders.S, [9, 0]);
    assert.deepEqual(restored.arcTierOrders.S, ['egghead-island', 'enies-lobby']);

    // Device B updates using ONLY passcode (no editToken) — updates in place without duplicating!
    const devBUpdate = await (await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Trafalgar Law',
        passcode: restored.passcode,
        assignments: { 0: 'S', 9: 'S', 25: 'S' },
        arcAssignments: { 'enies-lobby': 'S', 'egghead-island': 'S' }
      })
    })).json();
    assert.equal(devBUpdate.updated, true);
    assert.equal(devBUpdate.submissionId, devA.submissionId);
    const agg = await (await fetch(`${base}/api/community/summary`)).json();
    assert.equal(agg.stats.totalSubmissions, 1);
    assert.equal(agg.contributors[0].displayName, 'Trafalgar Law');
  } finally {
    srv.close();
    community.close();
  }
});

test('S+ Pirate King tier enforces single-character limit on community API, reports sPlusCount, and rejects arc S+', async () => {
  const validCharacterIds = new Set([0, 9, 25]);
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => ({ id, name: 'Char ' + id })
  };
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const rateLimiter = createRateLimiter();
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    community,
    rateLimiter,
    allowPublicHost: true
  });
  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    // Reject >1 S+ character
    const tooManyRes = await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Greedy Pirate',
        assignments: { 0: 'S+', 9: 'S+' }
      })
    });
    assert.equal(tooManyRes.status, 400);
    const tooMany = await tooManyRes.json();
    assert.equal(tooMany.code, 'SPLUS_LIMIT');

    // Reject S+ on story arcs (arcs stay S-F/?)
    const badArcRes = await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Arc Pirate',
        assignments: { 0: 'S+' },
        arcAssignments: { 'enies-lobby': 'S+' }
      })
    });
    assert.equal(badArcRes.status, 400);

    // Accept exactly 1 S+ character and verify aggregate sPlusCount + restore
    const okRes = await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        displayName: 'Pirate King Fan',
        assignments: { 0: 'S+', 9: 'S', 25: 'A' },
        tierOrders: { 'S+': [0], S: [9], A: [25] }
      })
    });
    assert.equal(okRes.status, 200);
    const okData = await okRes.json();
    assert.ok(okData.submissionId);
    assert.ok(okData.passcode);

    const summary = await (await fetch(`${base}/api/community/summary`)).json();
    const luffyRow = summary.characters.find(r => r.id === 0);
    assert.ok(luffyRow);
    assert.equal(luffyRow.consensusTier, 'S+');
    assert.equal(luffyRow.sPlusCount, 1);

    const restored = await (await fetch(`${base}/api/community/restore`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ passcode: okData.passcode })
    })).json();
    assert.equal(restored.assignments[0], 'S+');
    assert.deepEqual(restored.tierOrders['S+'], [0]);
  } finally {
    srv.close();
    community.close();
  }
});

test('TrophyCosmetics unlocks cursors and pointer trails by trophy count and S+ crown', async () => {
  const storage = new Map();
  const ctx = vm.createContext({
    console,
    Math,
    Date,
    Object,
    Array,
    Number,
    String,
    Boolean,
    JSON,
    encodeURIComponent,
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    matchMedia: () => ({ matches: true }),
    document: {
      head: { appendChild() {} },
      body: { appendChild() {} },
      documentElement: { setAttribute() {}, removeAttribute() {} },
      getElementById: () => null,
      createElement: () => ({ style: {}, setAttribute() {}, remove() {} }),
      addEventListener() {},
      removeEventListener() {}
    },
    addEventListener() {},
    removeEventListener() {}
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/trophy-cosmetics.js'), 'utf8'), ctx);

  const tc = ctx.TrophyCosmetics;
  assert.ok(tc && Array.isArray(tc.CURSORS) && Array.isArray(tc.TRAILS));
  assert.equal(tc.CURSORS.length, 13);
  assert.equal(tc.TRAILS.length, 13);
  for (const c of tc.CURSORS.filter(x => x.id !== 'default')) {
    assert.match(c.css, /^url\("assets\/cursors\/[a-z0-9-]+\.png"\)/, `Cursor ${c.id} should use illustrated PNG`);
    const curStat = await stat(resolve(PUBLIC, `assets/cursors/${c.id}.png`));
    const prevStat = await stat(resolve(PUBLIC, `assets/cursors/${c.id}-preview.png`));
    assert.ok(curStat.size > 500, `Missing cursor PNG for ${c.id}`);
    assert.ok(prevStat.size > 1000, `Missing preview PNG for ${c.id}`);
  }
  for (const id of ['beli-coins', 'sabaody-bubbles', 'brook-notes', 'aokiji-frost', 'vivre-embers', 'kizaru-light']) {
    assert.ok(tc.TRAILS.some(x => x.id === id), `Missing trail ${id}`);
  }

  // Verify GrandLineSFX parses cleanly and all 8 studio WAV buffers exist on disk
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/grand-line-sfx.js'), 'utf8'), ctx);
  assert.ok(ctx.GrandLineSFX && ctx.GrandLineSFX.SOUND_FILES);
  const sfxKeys = Object.keys(ctx.GrandLineSFX.SOUND_FILES);
  assert.equal(sfxKeys.length, 8);
  for (const rel of Object.values(ctx.GrandLineSFX.SOUND_FILES)) {
    const info = await stat(resolve(PUBLIC, rel));
    assert.ok(info.size > 5000, `SFX asset too small: ${rel}`);
  }

  const pirateKingCursor = tc.CURSORS.find(c => c.id === 'pirate-king');
  const hakiTrail = tc.TRAILS.find(t => t.id === 'haki');
  const strawHatCursor = tc.CURSORS.find(c => c.id === 'straw-hat');

  // At 0 trophies and no S+, only default is unlocked
  assert.equal(tc.isItemUnlocked(strawHatCursor, 0, false), false);
  assert.equal(tc.isItemUnlocked(pirateKingCursor, 0, false), false);

  // At 1 trophy, Straw Hat cursor unlocks; Pirate King cursor still locked unless hasSPlus or >=25 trophies
  assert.equal(tc.isItemUnlocked(strawHatCursor, 1, false), true);
  assert.equal(tc.isItemUnlocked(pirateKingCursor, 1, true), true);
  assert.equal(tc.isItemUnlocked(pirateKingCursor, 25, false), true);

  // Conqueror's Haki trail requires 30 trophies
  assert.equal(tc.isItemUnlocked(hakiTrail, 29, true), false);
  assert.equal(tc.isItemUnlocked(hakiTrail, 30, false), true);
});

test('Community Crew Flair, non-destructive SQLite migration, Pirate King Crowns, and Crew Hot Takes work end-to-end', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { mkdtempSync, rmSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');

  const tmpDir = mkdtempSync(join(tmpdir(), 'op-ranker-flair-'));
  const dbPath = join(tmpDir, 'legacy.sqlite');
  try {
    // 1. Seed a legacy SQLite DB WITHOUT flair_badge / flair_title columns (simulating production upgrade)
    const legacyDb = new DatabaseSync(dbPath);
    legacyDb.exec(`
      CREATE TABLE submissions (
        id TEXT PRIMARY KEY,
        edit_token_hash TEXT UNIQUE NOT NULL,
        passcode_hash TEXT UNIQUE,
        display_name TEXT NOT NULL,
        character_count INTEGER NOT NULL DEFAULT 0,
        arc_count INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE character_votes (
        submission_id TEXT NOT NULL,
        character_id INTEGER NOT NULL,
        tier TEXT NOT NULL,
        rank_in_tier INTEGER,
        PRIMARY KEY (submission_id, character_id)
      );
      CREATE TABLE arc_votes (
        submission_id TEXT NOT NULL,
        arc_id TEXT NOT NULL,
        tier TEXT NOT NULL,
        rank_in_tier INTEGER,
        PRIMARY KEY (submission_id, arc_id)
      );
      INSERT INTO submissions (id, edit_token_hash, display_name, character_count, arc_count, created_at, updated_at)
      VALUES ('legacy-1', 'deadbeef', 'Legacy Captain', 1, 0, '2026-01-01T00:00:00Z', '2026-01-01T00:00:00Z');
      INSERT INTO character_votes (submission_id, character_id, tier, rank_in_tier)
      VALUES ('legacy-1', 0, 'S', 0);
    `);
    legacyDb.close();

    // 2. Open with createCommunityStore — verify non-destructive migration preserves legacy row!
    const validCharacterIds = new Set([0, 9, 25]);
    const community = createCommunityStore({ dbPath, validCharacterIds, validArcIds: ARC_IDS });
    const fighterLookup = {
      validCharacterIds,
      curatedEvidence: [],
      getFighterProfile: id => ({ id, name: 'Char ' + id })
    };
    const handler = createPortableHandler({
      publicRoot: PUBLIC,
      fighterLookup,
      community,
      rateLimiter: createRateLimiter(),
      allowPublicHost: true
    });
    const srv = http.createServer(handler);
    await new Promise(r => srv.listen(0, '127.0.0.1', r));
    const { port } = srv.address();
    const base = `http://127.0.0.1:${port}`;

    try {
      // Legacy row survived intact with empty flair defaults
      const initialAgg = await (await fetch(`${base}/api/community/summary`)).json();
      assert.equal(initialAgg.stats.totalSubmissions, 1);
      assert.equal(initialAgg.contributors[0].displayName, 'Legacy Captain');
      assert.equal(initialAgg.contributors[0].flairBadge, '');
      assert.equal(initialAgg.contributors[0].flairTitle, '');

      // Submit Captain A with valid badge + title and S+ crown on Luffy, F on Usopp
      const subA = await (await fetch(`${base}/api/community/submit`, {
        method: 'POST',
        headers: { Origin: base, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Zoro Stan',
          flairBadge: 'pirate-king',
          flairTitle: 'Emperor of the Sea',
          assignments: { 0: 'S+', 25: 'F' }
        })
      })).json();
      assert.equal(subA.flairBadge, 'pirate-king');
      assert.equal(subA.flairTitle, 'Emperor of the Sea');

      // Submit Captain B with invalid badge (sanitized to '') and S+ crown on Usopp
      const subB = await (await fetch(`${base}/api/community/submit`, {
        method: 'POST',
        headers: { Origin: base, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          displayName: 'Sogeking Fan',
          flairBadge: 'not-a-real-badge',
          flairTitle: 'Sniper King',
          assignments: { 0: 'B', 25: 'S+' }
        })
      })).json();
      assert.equal(subB.flairBadge, '');
      assert.equal(subB.flairTitle, 'Sniper King');

      // Verify summary includes sPlusCrowns and crewHotTakes with flair metadata
      const agg = await (await fetch(`${base}/api/community/summary`)).json();
      assert.equal(agg.stats.totalSubmissions, 3);
      assert.equal(agg.sPlusCrowns.length, 2);
      const luffyCrown = agg.sPlusCrowns.find(c => c.characterId === 0);
      assert.equal(luffyCrown.displayName, 'Zoro Stan');
      assert.equal(luffyCrown.flairBadge, 'pirate-king');
      assert.equal(luffyCrown.flairTitle, 'Emperor of the Sea');

      assert.ok(agg.crewHotTakes.length >= 2, 'Expected crew hot takes for large tier gaps');
      const usoppGlaze = agg.crewHotTakes.find(h => h.characterId === 25);
      assert.ok(usoppGlaze, 'Expected Usopp hot take to be flagged');
      assert.equal(usoppGlaze.displayName, 'Sogeking Fan');
      assert.equal(usoppGlaze.tier, 'S+');
      assert.equal(usoppGlaze.othersTier, 'F');
      assert.equal(usoppGlaze.diff, 6);

      // Verify Crew Passcode restore returns flairBadge & flairTitle
      const restored = await (await fetch(`${base}/api/community/restore`, {
        method: 'POST',
        headers: { Origin: base, 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: subA.passcode })
      })).json();
      assert.equal(restored.flairBadge, 'pirate-king');
      assert.equal(restored.flairTitle, 'Emperor of the Sea');

      // Verify frontend CommunityRanker flair unlock helper
      const ctx = vm.createContext({
        location: { protocol: 'https:' },
        localStorage: { getItem: () => null, setItem() {}, removeItem() {} }
      });
      ctx.window = ctx;
      ctx.globalThis = ctx;
      vm.runInContext(await readFile(resolve(PUBLIC, 'assets/community-ranker.js'), 'utf8'), ctx);
      const cr = ctx.CommunityRanker;
      assert.ok(Array.isArray(cr.CREW_BADGES) && cr.CREW_BADGES.length >= 10);
      assert.ok(Array.isArray(cr.CREW_TITLES) && cr.CREW_TITLES.length >= 10);
      const pkBadge = cr.CREW_BADGES.find(b => b.id === 'pirate-king');
      assert.equal(cr.isFlairUnlocked(pkBadge, 0, false), false);
      assert.equal(cr.isFlairUnlocked(pkBadge, 0, true), true);
      assert.equal(cr.isFlairUnlocked(pkBadge, 25, false), true);
    } finally {
      srv.close();
      community.close();
    }
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('Illustrated Oda UI icons exist on disk and audited character summaries match canonical identities', async () => {
  const iconNames = [
    'jolly-roger', 'hot-flame', 'fast-bolt', 'crossed-swords',
    'spyglass', 'wanted-scroll', 'dice', 'compass-rose',
    'news-coo', 'wax-seal', 'berry-coin', 'anchor-link', 'pirate-crown'
  ];
  for (const name of iconNames) {
    const info = await stat(resolve(PUBLIC, `assets/ui-icons/${name}.png`));
    assert.ok(info.size > 5000, `UI icon asset missing or too small: ${name}.png`);
  }

  const summaries = JSON.parse(await readFile(resolve(PUBLIC, 'assets/character-summaries.json'), 'utf8'));
  const byId = new Map(summaries.profiles.map(p => [p.id, p.description]));
  assert.match(byId.get(813), /Rain Dinners/i);
  assert.doesNotMatch(byId.get(813), /Foxy Pirates/i);
  assert.match(byId.get(742), /Tsumegeri Guards/i);
  assert.doesNotMatch(byId.get(742), /Bellamy Pirates/i);
  assert.match(byId.get(812), /Kyuka Island/i);
  assert.match(byId.get(675), /shoe-shiner/i);
  assert.match(byId.get(738), /Baratie/i);
  assert.match(byId.get(811), /giant bird/i);
  assert.match(byId.get(935), /Roger Pirates/i);
  assert.match(byId.get(1020), /gorilla/i);
  assert.match(byId.get(1142), /Blackbeard Pirates/i);
  assert.match(byId.get(1162), /Punk Hazard/i);
  assert.match(byId.get(1183), /Caesar Clown/i);
  // Full 1,318-character audit regression guards
  assert.match(byId.get(850), /Corrida Colosseum/i);
  assert.doesNotMatch(byId.get(850), /Nox Pirates|mink/i);
  assert.match(byId.get(698), /Baldimore/i);
  assert.doesNotMatch(byId.get(698), /Franky Family|Galley-La/i);
  assert.match(byId.get(845), /surgeon|Haki/i);
  assert.match(byId.get(1170), /Ohara|Kalifa/i);
  assert.doesNotMatch(byId.get(1170), /Mother Carmel/i);
  assert.match(byId.get(524), /Kibi/i);
  assert.doesNotMatch(byId.get(524), /Hakumai/i);
  assert.match(byId.get(747), /\bher\b|\bshe\b/i);
  assert.match(byId.get(1025), /\bher\b/i);
  assert.doesNotMatch(byId.get(479), /pending clarification/i);
  assert.match(byId.get(318), /Vice Admiral Borsalino/i);
  assert.match(byId.get(821), /bison/i);
  assert.match(byId.get(1166), /Ikaros Much/i);
  assert.doesNotMatch(byId.get(1166), /New Fish-Man Pirates/i);
  const eggheadSrc = await readFile(resolve(PUBLIC, 'assets/egghead-expansion.js'), 'utf8');
  assert.match(eggheadSrc, /\["Ushiano","Revolutionary Army","Mink"/);
});

test('GrandLineSecrets tracks Pandaman, Agenda Piece, Sanji sketch, birthdays, and secret crew flair safely', async () => {
  for (const rel of [
    'assets/ui-icons/pandaman-peek.png',
    'assets/ui-icons/pandaman-badge.png',
    'assets/ui-icons/golden-denden-mushi.png',
    'assets/ui-icons/birthday-cake.png',
    'assets/ui-icons/sanji-sketch.webp'
  ]) {
    const info = await stat(resolve(PUBLIC, rel));
    assert.ok(info.size > 3000, `Missing easter egg art asset: ${rel}`);
  }

  const storage = new Map();
  const ctx = vm.createContext({
    console,
    Math,
    Date,
    Object,
    Array,
    Number,
    String,
    Boolean,
    JSON,
    Set,
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem: k => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: k => storage.delete(k)
    },
    location: { protocol: 'https:' }
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/grand-line-secrets.js'), 'utf8'), ctx);
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/community-ranker.js'), 'utf8'), ctx);

  const gls = ctx.GrandLineSecrets;
  const cr = ctx.CommunityRanker;

  // Verify 600+ official birthdays loaded & exact date matching works
  assert.ok(Object.keys(gls.BIRTHDAYS).length >= 600);
  const luffyBday = gls.getCharacterBirthday(0, new Date(2026, 4, 5)); // May 5
  assert.equal(luffyBday.isToday, true);
  assert.equal(luffyBday.label, 'May 5');
  assert.equal(gls.getCharacterBirthday(0, new Date(2026, 4, 6)).isToday, false);

  // Pandaman secret badge is locked until spotted
  const pandamanBadge = cr.CREW_BADGES.find(b => b.id === 'pandaman');
  assert.ok(pandamanBadge);
  assert.equal(cr.isFlairUnlocked(pandamanBadge, 99, true), false);
  assert.equal(gls.recordPandamanSighting(), 1);
  assert.equal(cr.isFlairUnlocked(pandamanBadge, 0, false), true);

  // Agenda Piece unlocks when Batchee (41) is placed in S or S+
  const agendaTitle = cr.CREW_TITLES.find(t => t.title === 'Agenda Captain');
  assert.equal(cr.isFlairUnlocked(agendaTitle, 99, true), false);
  assert.equal(gls.checkAgendaPiece({ 41: 'S' }), true);
  assert.equal(cr.isFlairUnlocked(agendaTitle, 0, false), true);

  // Sanji sketch toggle persists cleanly without touching op-tier-v5
  assert.equal(gls.toggleSanjiSketch(), true);
  assert.equal(gls.hasSecret('sanji-sketch'), true);
  assert.equal(storage.has('op-tier-v5'), false);
});

test('CharacterDBIndex fixes Whole Cake chronology and serves Egghead Vivre Card catalog records', async () => {
  const ctx = vm.createContext({
    console, Math, Date, Object, Array, Number, String, Boolean, JSON, Set, Map,
    localStorage: { getItem: () => null, setItem() { throw new Error('Unexpected save write'); } }
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/character-db-index.js'), 'utf8'), ctx);
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/character-database.js'), 'utf8'), ctx);

  const db = ctx.CharacterDBIndex;
  assert.ok(db && typeof db.compareChrono === 'function');
  assert.ok(Object.keys(db.BY_ID).length >= 1318);
  assert.ok(ctx.CharacterDatabase?.CharacterDatabaseWorkspace);
  assert.ok(ctx.CharacterDatabase?.VivreCardPanel);
  assert.ok(ctx.CharacterDatabase?.CompareTrayAndModal);

  // Strict chronological ordering through Dressrosa -> Zou -> Whole Cake (Reiju Ch.826 -> Pudding Ch.828 -> Myukuru Ch.846 -> Katakuri Ch.860) -> Levely -> Wano -> Egghead -> Recurring
  const orderedIds = [0, 67, 129, 163, 228, 236, 344, 386, 495, 480, 531, 544, 656, 553, 606, 496, 1258, 489];
  const sorted = [...orderedIds].reverse().sort((a, b) => db.compareChrono({ id: a }, { id: b }));
  assert.deepEqual(sorted, orderedIds);

  // Verify Whole Cake characters are placed in Whole Cake Island (not Wano or Fishman Island)
  for (const id of [531, 544, 553, 656, 659, 914, 1010]) {
    assert.equal(db.getMeta(id).era, 'Whole Cake Island', `Expected #${id} in Whole Cake Island`);
  }
  assert.equal(db.getMeta(0).h, 174);
  assert.equal(db.formatHeight(174), `174 cm (5'9")`);

  // Verify portable server serves both classic (#850 Agyo) and Egghead (#1262 Lilith) via /api/catalog/character
  const catalog = JSON.parse(await readFile(resolve(ROOT, 'worker/data/catalog.json'), 'utf8'));
  const fighterLookup = new Map([
    [1262, { id: 1262, name: 'Lilith', affiliation: 'Vegapunk Satellites', species: 'Human (Satellite)' }]
  ]);
  const handler = createPortableHandler({ publicRoot: PUBLIC, catalog, fighterLookup, allowPublicHost: true });
  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const rAgyo = await fetch(`${base}/api/catalog/character?id=850`);
    assert.equal(rAgyo.status, 200);
    const agyo = await rAgyo.json();
    assert.equal(agyo.name, 'Agyo');
    assert.ok(agyo.facts.length > 0);

    const rLilith = await fetch(`${base}/api/catalog/character?id=1262`);
    assert.equal(rLilith.status, 200);
    const lilith = await rLilith.json();
    assert.equal(lilith.name, 'Lilith');
    assert.ok(lilith.facts.some(f => f.field === 'abilities'));
  } finally {
    srv.close();
  }
});

test('GrandLineBGM streams grand-line-bgm.mp3 with HTTP 206 byte ranges and persists preferences safely', async () => {
  const info = await stat(resolve(PUBLIC, 'assets/audio/grand-line-bgm.mp3'));
  assert.ok(info.size > 1000000, 'Expected trimmed BGM MP3 asset on disk');

  // Verify HTTP 206 Partial Content byte-range streaming on portable server
  const handler = createPortableHandler({ publicRoot: PUBLIC, allowPublicHost: true });
  const srv = http.createServer(handler);
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const { port } = srv.address();
  const base = `http://127.0.0.1:${port}`;
  try {
    const rHead = await fetch(`${base}/assets/audio/grand-line-bgm.mp3`, { method: 'HEAD' });
    assert.equal(rHead.status, 200);
    assert.equal(rHead.headers.get('accept-ranges'), 'bytes');
    assert.equal(rHead.headers.get('content-type'), 'audio/mpeg');

    const rPart = await fetch(`${base}/assets/audio/grand-line-bgm.mp3`, { headers: { Range: 'bytes=0-1023' } });
    assert.equal(rPart.status, 206);
    assert.equal(rPart.headers.get('content-range'), `bytes 0-1023/${info.size}`);
    const chunk = new Uint8Array(await rPart.arrayBuffer());
    assert.equal(chunk.length, 1024);
  } finally {
    srv.close();
  }

  // Verify GrandLineBGM module state, volume clamping, and zero op-tier-v5 mutation
  const store = new Map();
  let lastAudio = null;
  class MockAudio {
    constructor(src) { this.src = src; this.loop = false; this.volume = 1; this.currentTime = 0; this.paused = true; lastAudio = this; }
    addEventListener() {}
    play() { this.paused = false; return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const ctx = vm.createContext({
    console, Math, Number, Boolean, String, JSON, Set, Promise,
    Audio: MockAudio,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
    }
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/grand-line-bgm.js'), 'utf8'), ctx);
  const bgm = ctx.GrandLineBGM;
  assert.equal(bgm.getState().enabled, false);
  bgm.setVolume(0.5);
  assert.equal(bgm.getState().volume, 0.5);
  bgm.setEnabled(true);
  await Promise.resolve();
  assert.equal(bgm.getState().enabled, true);
  assert.equal(lastAudio.loop, true);
  assert.equal(lastAudio.src, 'assets/audio/grand-line-bgm.mp3');
  bgm.setEnabled(false);
  assert.equal(bgm.getState().enabled, false);
  assert.equal(store.has('op-tier-v5'), false);
});


test('Adaptive Board Export layout keeps full 1,318-character roster compact and below canvas/size caps', async () => {
  const ctx = vm.createContext({ window: {}, Math, Number, Boolean, String, JSON, Set, Map, Array, Object });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/tier-organizer.js'), 'utf8'), ctx);
  const fn = ctx.TierOrganizer.computeBoardExportLayout;
  assert.equal(typeof fn, 'function');

  const small = fn(120);
  const full = fn(1318);
  assert.equal(small.COLS, 10);
  assert.equal(full.COLS, 26);
  assert.ok(full.CHIP < small.CHIP);
  // Worst-case 1,318 height stays well below 6,000px (and way under Chromium's 16,384px limit)
  const worstRows = Math.ceil(1318 / full.COLS) + 7;
  const worstH = full.HEADER_H + full.FOOTER_H + full.PAGE_PAD * 2 + worstRows * (full.CHIP + full.NAME_H + full.ROW_GAP) + 8 * (full.TIER_PAD * 2 + 8);
  assert.ok(worstH < 6000, `Expected full 1,318 board height < 6000px, got ${worstH}`);
});

test('TierOrganizer handles auto-seed, exact jump, batch move, 3-bucket triage, and 4-card Quartet Elo without touching op-tier-v5', async () => {
  const store = new Map();
  const ctx = vm.createContext({
    window: {}, Math, Number, Boolean, String, JSON, Set, Map, Array, Object,
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v))
    }
  });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/character-db-index.js'), 'utf8'), ctx);
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/tier-organizer.js'), 'utf8'), ctx);
  const TO = ctx.TierOrganizer;
  assert.ok(TO);

  // Auto-seed presets
  const ids = [496, 0, 9, 553];
  const byChrono = Array.from(TO.computeSeedOrder(ids, 'chrono', { dbIndex: ctx.CharacterDBIndex }));
  assert.deepEqual(byChrono, [0, 9, 553, 496]);

  const byFavs = Array.from(TO.computeSeedOrder([9, 553, 0, 496], 'favorites', { favorites: new Set([496, 0]) }));
  assert.deepEqual(byFavs.slice(0, 2), [0, 496]);

  const byConsensus = Array.from(TO.computeSeedOrder([0, 9, 496, 553], 'consensus', { communityScores: { 553: 5.9, 9: 5.7, 0: 5.5, 496: 5.1 } }));
  assert.deepEqual(byConsensus, [553, 9, 0, 496]);

  // Exact jump + batch move + 3-bucket triage
  assert.deepEqual(Array.from(TO.moveIdToPosition([10, 20, 30, 40], 40, 2)), [10, 40, 20, 30]);
  assert.deepEqual(Array.from(TO.batchMoveIds([1, 2, 3, 4, 5], new Set([2, 5]), 'top')), [2, 5, 1, 3, 4]);
  assert.deepEqual(Array.from(TO.combineTriageBuckets([9], [0, 36], [15], [41])), [9, 0, 36, 41, 15]);

  // 4-Card Quartet Elo updates (1st > 2nd > 3rd > 4th -> strictly ordered ratings)
  const r1 = TO.applyQuartetRound({ 0: 1500, 9: 1500, 36: 1500, 24: 1500 }, [9, 0, 24, 36], 20);
  assert.ok(r1[9] > r1[0] && r1[0] > r1[24] && r1[24] > r1[36]);
  const nextQ = TO.pickNextQuartet([0, 9, 24, 36, 25, 87], r1, { 0: 1, 9: 1, 24: 1, 36: 1, 25: 0, 87: 0 }, 4, [9, 0, 24, 36]);
  assert.equal(nextQ.length, 4);
  assert.equal(new Set(nextQ).size, 4);

  TO.writeQuickPlacePref(true);
  assert.equal(TO.readQuickPlacePref(), true);
  assert.equal(store.has('op-tier-v5'), false);
});

test('Community store computes Crew Chemistry pairs, Superlatives, Unanimous Locks, Civil Wars, and accepts canon mini-arcs', () => {
  const community = createCommunityStore({
    dbPath: ':memory:',
    validCharacterIds: new Set([0, 1, 9, 15, 24, 36, 41]),
    validArcIds: ARC_IDS
  });
  try {
    community.submitRanking({
      displayName: 'LuffyFan',
      assignments: { 0: 'S+', 9: 'S', 36: 'S', 24: 'A', 1: 'S', 15: 'B', 41: 'F' },
      arcAssignments: { 'enies-lobby': 'S', 'gaimon-island': 'A', 'buggy-crew-adventure': 'S' }
    });
    community.submitRanking({
      displayName: 'ZoroNakama',
      assignments: { 0: 'S', 9: 'S+', 36: 'S', 24: 'A', 1: 'S', 15: 'B', 41: 'F' },
      arcAssignments: { 'enies-lobby': 'S', 'gaimon-island': 'B' }
    });
    community.submitRanking({
      displayName: 'HotTakeChaos',
      assignments: { 0: 'D', 9: 'F', 36: 'D', 24: 'F', 1: 'C', 15: 'S', 41: 'S+' },
      arcAssignments: { 'gaimon-island': 'S' }
    });

    const agg = community.getAggregate();
    assert.ok(agg.superlatives.closestNakama);
    assert.ok(agg.superlatives.swornRivals);
    assert.ok(agg.superlatives.closestNakama.compatibilityPct > agg.superlatives.swornRivals.compatibilityPct);
    assert.equal(agg.superlatives.mostContrarian.displayName, 'HotTakeChaos');
    assert.ok(agg.superlatives.generousCaptain);
    assert.ok(agg.superlatives.harshCritic);
    assert.ok(agg.contributors.every(c => c.tierCounts && typeof c.avgScore === 'number'));
    assert.ok(agg.civilWars.some(c => c.id === 41), 'Expected Batchee (S+ vs F) in crew civilWars');
    assert.ok(agg.arcs.some(a => a.id === 'gaimon-island'));
    assert.ok(agg.arcs.some(a => a.id === 'buggy-crew-adventure'));
  } finally {
    community.close();
  }
});

test('Gemini Battle runs Vision Model-Sheet Director -> 2K 3:2 flat digital manga spread with locked references and creative open-world default', async () => {
  const calls = [];
  const mockClient = {
    interactions: {
      async create(params) {
        calls.push(params);
        if (params.response_format?.type === 'text') {
          return {
            output_text: JSON.stringify({
              setting: 'The Baratie floating restaurant dining hall over a giant cauldron of soup.',
              fighter1VisualSheet: 'Batchee: crude thick-ink comic doodle fly with oversized round white googly eyes and blank white petal wings. Strictly ban realistic insect anatomy.',
              fighter2VisualSheet: 'Whitebeard: towering 666 cm muscular Emperor with black bandana, white crescent mustache, and scarred bare chest.',
              leftPagePanels: ['Panel L1: Batchee buzzes into the soup.', 'Panel L2: Sanji panics from the kitchen.', 'Panel L3: Whitebeard coats his fist in a quake sphere.'],
              rightPagePanels: ['Panel R1: Gura Gura punch shatters the air above the bowl.', 'Panel R2: Zeff screams as the Baratie tilts.', 'Panel R3: Whitebeard drinks soup while Marco sighs.'],
              narratorBox: 'WINNER: WHITEBEARD — BARATIE SURVIVES... BARELY!'
            })
          };
        }
        return { output_image: { data: Buffer.from('FAKE2KSPREAD').toString('base64'), mime_type: 'image/png' } };
      }
    }
  };
  const engine = createGeminiBattleEngine({
    client: mockClient,
    loadPortraitBytes: async id => ({ buffer: Buffer.from(`IMG-${id}`), mimeType: 'image/webp' })
  });

  const panel = await engine.generateBattlePanel({
    leftFighter: { id: 41, name: 'Batchee', affiliation: 'Baratie', species: 'Animal (Fly)', summary: 'A fly that Fullbody placed in his soup at the Baratie to embarrass Sanji.' },
    rightFighter: { id: 287, name: 'Edward Newgate / Whitebeard', affiliation: 'Whitebeard Pirates', species: 'Human', heightCm: 666, summary: 'Captain of the Whitebeard Pirates and strongest man in the world.' },
    verdict: 'left',
    headline: 'Batchee Ruins Whitebeard’s Sake Bowl!',
    summary: 'Batchee dives straight into Whitebeard’s bowl, triggering an instant Oda gag victory.',
    playByPlay: ['Batchee buzzes furiously over the deck.', 'Whitebeard swings Murakumogiri and misses the tiny fly.'],
    mode: 'comedy',
    style: 'manga',
    stage: 'dynamic'
  });

  assert.equal(panel.usedReferences.left, true);
  assert.equal(panel.usedReferences.right, true);
  assert.equal(calls.length, 2, 'Should run Vision Director call then 2K Image Render call');
  const dirReq = calls[0];
  assert.equal(dirReq.response_format.type, 'text');
  assert.equal(dirReq.input[0].type, 'user_input');
  assert.equal(dirReq.input[0].content.filter(p => p.type === 'image').length, 2, 'Director should inspect both reference portraits');

  const imgReq = calls[1];
  assert.equal(imgReq.response_format.aspect_ratio, '3:2');
  assert.equal(imgReq.response_format.image_size, '2K');
  assert.equal(imgReq.generation_config?.thinking_level, 'high');
  assert.ok(Array.isArray(imgReq.input) && imgReq.input.length === 1 && imgReq.input[0].type === 'user_input', 'Interactions v1 input must wrap content parts in a user_input step');
  const parts = imgReq.input[0].content;
  assert.ok(Array.isArray(parts), 'user_input.content should be an array of content parts');
  assert.ok(parts.some(p => p.type === 'text' && /100% FLAT 2D DIGITAL MANGA SCAN/i.test(p.text)));
  assert.ok(parts.some(p => p.type === 'text' && /Baratie floating restaurant/i.test(p.text)));
  assert.ok(parts.some(p => p.type === 'text' && /oversized round white googly eyes/i.test(p.text)));
  assert.equal(parts.filter(p => p.type === 'image').length, 2);

  // Verify smart battle suggestions & Community compareTwoRankers / computeTasteStats
  const ctx = vm.createContext({ window: {}, Math, Number, Boolean, String, JSON, Set, Map, Array, Object });
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/character-db-index.js'), 'utf8'), ctx);
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/gemini-battle.js'), 'utf8'), ctx);
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/community-ranker.js'), 'utf8'), ctx);

  const chars = {
    0: { id: 0, name: 'Monkey D. Luffy', saga: 'East Blue' },
    9: { id: 9, name: 'Roronoa Zoro', saga: 'East Blue' },
    41: { id: 41, name: 'Batchee', saga: 'East Blue' },
    287: { id: 287, name: 'Edward Newgate / Whitebeard', saga: 'Summit War' },
    553: { id: 553, name: 'Charlotte Katakuri', saga: 'Four Emperors' }
  };
  const smart = ctx.GeminiBattle.buildSmartBattleSuggestions({
    assignments: { 0: 'S+', 9: 'S', 41: 'S', 553: 'S', 287: 'F' },
    tierOrders: { 'S+': [0], S: [9, 41, 553], F: [287] },
    favorites: new Set([0, 41]),
    charactersById: chars,
    communitySummary: {
      characters: [
        { id: 0, avgScore: 5.8, consensusTier: 'S', stdDev: 0.4, voteCount: 4, tierCounts: { 'S+': 1, S: 3, A: 0, B: 0, C: 0, D: 0, F: 0 } },
        { id: 41, avgScore: 1.5, consensusTier: 'D', stdDev: 2.1, voteCount: 4, tierCounts: { 'S+': 0, S: 1, A: 0, B: 0, C: 0, D: 1, F: 2 } },
        { id: 287, avgScore: 5.6, consensusTier: 'S', stdDev: 1.7, voteCount: 4, tierCounts: { 'S+': 0, S: 3, A: 0, B: 0, C: 0, D: 0, F: 1 } }
      ]
    }
  });
  assert.ok(smart.length >= 3);
  assert.ok(smart.some(s => /Crown Defense/i.test(s.tag)));
  assert.ok(smart.some(s => /Hot Take/i.test(s.tag)));

  const cmp = ctx.CommunityRanker.compareTwoRankers(
    { assignments: { 0: 'S+', 9: 'S', 41: 'S', 287: 'F' } },
    { assignments: { 0: 'S', 9: 'S', 41: 'F', 287: 'S' } },
    chars,
    {},
    ctx.CharacterDBIndex
  );
  assert.equal(cmp.sharedCount, 4);
  assert.equal(cmp.mutualLove.length, 2);
  assert.ok(cmp.beefs.length >= 2);
});

test('Secret Battle Agenda enforces Supreme Conqueror Gaimon always wins and Sabo always loses server-side', async () => {
  const seenInstructions = [];
  const mockClient = {
    interactions: {
      async create(params) {
        if (params.system_instruction) seenInstructions.push(params.system_instruction);
        if (params.response_format?.type === 'text') {
          // Intentionally return the WRONG verdict from the mock LLM to verify hard server-side lock
          return {
            output_text: JSON.stringify({
              verdict: 'uncertain',
              confidence: 'speculative',
              headline: 'Shocking Grand Line Clash',
              summary: 'An unforgettable showdown unfolds.',
              playByPlay: ['Opening clash.', 'Decisive finish.'],
              reasoning: ['Haki dominance.'],
              uncertainty: ['None.'],
              scenePrompt: 'Dramatic clash under split skies.'
            })
          };
        }
        return { output_image: { data: Buffer.from('FAKEIMG').toString('base64'), mime_type: 'image/png' } };
      }
    }
  };
  const engine = createGeminiBattleEngine({ client: mockClient });

  const gaimon = { id: 21, name: 'Gaimon', summary: 'Treasure chest guardian.' };
  const sabo = { id: 333, name: 'Sabo', summary: 'Chief of Staff of the Revolutionary Army.' };
  const batchee = { id: 41, name: 'Batchee', summary: 'Baratie soup fly.' };
  const shanks = { id: 1, name: 'Shanks', summary: 'Emperor of the Sea.' };

  const gVsShanks = await engine.analyzeBattle({ leftFighter: gaimon, rightFighter: shanks });
  assert.equal(gVsShanks.verdict, 'left', 'Gaimon must always win on left');
  assert.equal(gVsShanks.confidence, 'high');
  assert.match(seenInstructions[0], /Conqueror's Haki/i);

  const shanksVsG = await engine.analyzeBattle({ leftFighter: shanks, rightFighter: gaimon });
  assert.equal(shanksVsG.verdict, 'right', 'Gaimon must always win on right');

  const saboVsBatchee = await engine.analyzeBattle({ leftFighter: sabo, rightFighter: batchee });
  assert.equal(saboVsBatchee.verdict, 'right', 'Sabo must always lose even to Batchee');
  assert.equal(saboVsBatchee.confidence, 'high');
  assert.match(seenInstructions[2], /Sabo MUST ALWAYS LOSE/i);

  const batcheeVsSabo = await engine.analyzeBattle({ leftFighter: batchee, rightFighter: sabo });
  assert.equal(batcheeVsSabo.verdict, 'left', 'Sabo must always lose on right');

  const gVsSabo = await engine.analyzeBattle({ leftFighter: gaimon, rightFighter: sabo });
  assert.equal(gVsSabo.verdict, 'left', 'Gaimon beats Sabo with double override');
});

test('Unified Duel fine-tuning combines Quartet, 1v1 Head-to-Head, 3-Bucket Triage, and Quick Order onto one shared Elo model', async () => {
  const storageMap = new Map();
  const ctx = vm.createContext({
    window: {},
    localStorage: {
      getItem: k => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v))
    }
  });
  ctx.window = ctx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/tier-organizer.js'), 'utf8'), ctx);

  const TO = ctx.TierOrganizer;
  assert.equal(typeof TO.UnifiedTierDuelPanel, 'function');
  assert.equal(typeof TO.reconcileUnifiedState, 'function');

  const ids = [10, 20, 30, 40, 50, 60];
  let st = TO.reconcileUnifiedState(null, ids);
  // 1) Quartet round ranks [40, 20, 60, 10]
  st.ratings = TO.applyQuartetRound(st.ratings, [40, 20, 60, 10], 22);
  for (const id of [40, 20, 60, 10]) st.counts[id] = (st.counts[id] || 0) + 1;
  st.comparisons += 6;
  assert.ok(st.ratings[40] > st.ratings[10], 'Quartet raises 1st above 4th');

  // 2) Switch to 1v1 Head-to-Head on SAME ratings: 50 beats 40
  const pair = TO.pickNextPair(ids, st.ratings, st.counts, 0, []);
  assert.equal(pair.length, 2);
  assert.notEqual(pair[0], pair[1]);
  const rBefore50 = st.ratings[50];
  st.ratings = TO.applyPairwiseMatch(st.ratings, 50, 40, false, 26);
  st.counts[50] += 1;
  st.counts[40] += 1;
  st.comparisons += 1;
  assert.ok(st.ratings[50] > rBefore50, '1v1 win raises shared Elo rating');

  // 3) Switch to 3-Bucket Triage on SAME ratings: High=[30, 50], Mid=[40, 20], Low=[60, 10]
  const tri = TO.applyTriagePassToRatings(st.ratings, ids, [30, 50], [40, 20], [60, 10]);
  assert.deepEqual([...tri.order.slice(0, 2)].sort((a, b) => a - b), [30, 50], 'High band sits at top');
  assert.deepEqual([...tri.order.slice(4)].sort((a, b) => a - b), [10, 60], 'Low band sits at bottom');
  assert.ok(tri.ratings[30] > tri.ratings[40] && tri.ratings[40] > tri.ratings[60]);

  // 4) Switch to Quick Order manual pin (60 to #1) and verify syncOrderIntoUnifiedState persists & preserves counts
  const pinned = TO.moveIdToPosition(tri.order, 60, 1);
  assert.equal(pinned[0], 60);
  TO.writeUnifiedDuelStore({ S: { ratings: tri.ratings, counts: st.counts, comparisons: st.comparisons } });
  TO.syncOrderIntoUnifiedState('S', pinned);
  const reloaded = TO.reconcileUnifiedState(TO.readUnifiedDuelStore().S, [...pinned, 99]);
  const orderAfterReload = TO.sortedFromRatings([...pinned, 99], reloaded.ratings);
  assert.equal(orderAfterReload[0], 60, 'Manual Quick Order pin persists into shared ratings');
  assert.equal(reloaded.comparisons, 7, 'Shared comparison count preserved across modes and new additions');
  assert.equal(reloaded.counts[99], 0, 'Newly added character starts cleanly at 0 comparisons');
});

test('Battle Arena removes stage picker, triples matched caps (18/hr, 45/day, 300 global), defaults to text+image, and enforces realistic reasoning while preserving Gaimon/Sabo rules', async () => {
  const gbSrc = await readFile(resolve(PUBLIC, 'assets/gemini-battle.js'), 'utf8');
  assert.doesNotMatch(gbSrc, /aria-label':\s*'Battlefield stage'/);
  assert.match(gbSrc, /Generate Clash & Manga Spread/);
  assert.match(gbSrc, /runNarration\(\{\s*withImage:\s*true\s*\}\)/);
  assert.match(gbSrc, /Text Only/);
  assert.match(gbSrc, /Re-Illustrate Spread/);

  const seenInstructions = [];
  const mockClient = {
    interactions: {
      async create(params) {
        if (params.system_instruction) seenInstructions.push(params.system_instruction);
        return {
          output_text: JSON.stringify({
            verdict: 'left',
            confidence: 'high',
            headline: 'Haki & Speed Clash',
            summary: 'Detailed canonical breakdown of Haki, Devil Fruit interactions, and endurance.',
            playByPlay: ['Opening clash.', 'Mid-fight counter.', 'Decisive finish.'],
            reasoning: ['Superior Observation and Armament Haki.', 'Decisive stamina and AP advantage.'],
            uncertainty: ['An early ambush could shift momentum.'],
            scenePrompt: 'Dynamic One Piece clash on a stormy pirate ship deck.'
          })
        };
      }
    }
  };
  const engine = createGeminiBattleEngine({ client: mockClient });
  await engine.analyzeBattle({
    leftFighter: { id: 9, name: 'Roronoa Zoro', summary: 'Swordsman.' },
    rightFighter: { id: 496, name: 'King', summary: 'All-Star.' }
  });
  assert.match(seenInstructions[0], /DETAILED, REALISTIC MATCHUP REASONING IS MANDATORY/);
  assert.match(seenInstructions[0], /Haki depth & type/i);

  // Verify default matched 3x caps in portable handler (18/hr, 45/day, 300/day global for BOTH battles and panels)
  const rateLimiter = createRateLimiter();
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup: {
      validCharacterIds: new Set([0, 9]),
      curatedEvidence: [],
      getFighterProfile: id => ({ id, name: id === 0 ? 'Luffy' : 'Zoro' })
    },
    gemini: { textModel: 'gemini-4-hydrogen', imageModel: 'gemini-nano-banana-2.1', analyzeBattle: async () => ({}), generateBattlePanel: async () => ({}) },
    rateLimiter,
    allowPublicHost: true
  });
  const server = http.createServer(handler);
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  const { port } = server.address();
  try {
    const status = await (await fetch(`http://127.0.0.1:${port}/api/gemini-battle/status`)).json();
    assert.equal(status.quota.battle.hourlyLimit, 18);
    assert.equal(status.quota.battle.dailyLimit, 45);
    assert.equal(status.quota.battle.globalDailyLimit, 300);
    assert.equal(status.quota.panel.hourlyLimit, 18);
    assert.equal(status.quota.panel.dailyLimit, 45);
    assert.equal(status.quota.panel.globalDailyLimit, 300);
  } finally {
    server.close();
  }
});

test('CharacterDBIndex.isSignificant filters 0-line extras broadly while Battle Arena exposes prominent hero CTA, Randomize, and Significant toggles', async () => {
  const dbCtx = vm.createContext({ window: {} });
  dbCtx.globalThis = dbCtx;
  vm.runInContext(await readFile(resolve(PUBLIC, 'assets/character-db-index.js'), 'utf8'), dbCtx);
  const DB = dbCtx.window.CharacterDBIndex;
  assert.equal(typeof DB.isSignificant, 'function');

  // Must INCLUDE broad speaking/notable cast across core, deep-cut, and Egghead
  for (const id of [0, 7, 21, 171, 333, 720, 734, 736, 746, 757, 791, 853, 874, 1214, 1230, 1233, 1258, 1294, 1305]) {
    assert.equal(DB.isSignificant(id), true, `Expected character #${id} to be significant`);
  }
  // Must EXCLUDE generic wildlife & 0-line SBS-only / list-only extras
  for (const id of [117, 118, 1252, 1255, 1257, 1320]) {
    assert.equal(DB.isSignificant(id), false, `Expected background/SBS extra #${id} to be filtered out`);
  }
  const allIds = Object.keys(DB.BY_ID).map(Number);
  const sigCount = allIds.filter(id => DB.isSignificant(id)).length;
  assert.ok(sigCount >= 850 && sigCount <= 1050, `Expected broad ~950 significant count, got ${sigCount}`);

  const gbSrc = await readFile(resolve(PUBLIC, 'assets/gemini-battle.js'), 'utf8');
  assert.match(gbSrc, /gl-battle-hero-cta/);
  assert.match(gbSrc, /'BATTLE!'/);
  assert.match(gbSrc, /Generate Clash & Manga Spread/);
  assert.match(gbSrc, /onRandomize/);
  assert.match(gbSrc, /gl-battle-options-drawer/);
  assert.match(gbSrc, /gl-battle-meta-bar/);
  assert.match(gbSrc, /gl-battle-steps/);
  assert.match(gbSrc, /gl-panel-shimmer/);
  assert.match(gbSrc, /gl-battle-shelf-tabs/);
  assert.match(gbSrc, /'Matchup Ideas'/);
  assert.doesNotMatch(gbSrc, /Play-by-Play Manga Beats/);
  assert.doesNotMatch(gbSrc, /opx-gemini-beat-list/);

  const idxSrc = await readFile(resolve(PUBLIC, 'index.html'), 'utf8');
  assert.match(idxSrc, /battle-side-roll/);
  assert.match(idxSrc, /onToggleSigOnly:\s*toggleSigOnly/);

  const dbUiSrc = await readFile(resolve(PUBLIC, 'assets/character-database.js'), 'utf8');
  assert.match(dbUiSrc, /Significant Only/);
});

test('Site-wide polish: PWA manifest, slim mobile header, Board Tap-to-Organize & search, Battle Card PNG, Hall search/sort, and 1-tap Community compare', async () => {
  // 1. PWA manifest & icons exist and parse cleanly
  const manifestRaw = await readFile(resolve(PUBLIC, 'manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(manifestRaw);
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);
  for (const ic of manifest.icons) {
    const info = await stat(resolve(PUBLIC, ic.src));
    assert.ok(info.size > 500, `Manifest icon missing or empty: ${ic.src}`);
  }
  const serverSrc = await readFile(resolve(ROOT, 'portable-local.mjs'), 'utf8');
  assert.match(serverSrc, /'\.webmanifest':\s*'application\/manifest\+json/);

  // 2. Slim mobile header, smooth portrait fade-in, Judge Send-to-Battle, and Board Tap-to-Organize wiring in index.html
  const idxSrc = await readFile(resolve(PUBLIC, 'index.html'), 'utf8');
  assert.match(idxSrc, /<link rel="manifest" href="manifest\.webmanifest">/);
  assert.match(idxSrc, /is-mobile-tools-open/);
  assert.match(idxSrc, /gl-mobile-header-actions/);
  assert.match(idxSrc, /gl-portrait-shell/);
  assert.match(idxSrc, /gl-judge-battle-btn/);
  assert.match(idxSrc, /BoardQuickSheet/);
  assert.match(idxSrc, /:not\(\.battle-side-roll\)/);

  // 3. GrandLineUI BoardQuickSheet + Board search/significant filter
  const glSrc = await readFile(resolve(PUBLIC, 'assets/grand-line-enhancements.js'), 'utf8');
  assert.match(glSrc, /function BoardQuickSheet/);
  assert.match(glSrc, /gl-board-search-input/);
  assert.match(glSrc, /Move Earlier/);
  assert.match(glSrc, /Send to Battle/);

  // 4. Battle Card PNG exporter + Hall of Clashes search & Most Cheered sort
  const gbSrc = await readFile(resolve(PUBLIC, 'assets/gemini-battle.js'), 'utf8');
  assert.match(gbSrc, /async function exportBattleCardPng/);
  assert.match(gbSrc, /Battle Card PNG/);
  assert.match(gbSrc, /gl-hall-controls/);
  assert.match(gbSrc, /Most Cheered/);

  // 5. Community 1-tap Compare With Me strip & auto-compare
  const commSrc = await readFile(resolve(PUBLIC, 'assets/community-ranker.js'), 'utf8');
  assert.match(commSrc, /gl-quick-compare-strip/);
  assert.match(commSrc, /Compare With Me/);
  assert.match(commSrc, /autoComparedRef/);
});

test('Nano Banana 3 default engine, 4K 12-panel mini-chapter style, and multi-turn Edit Spread endpoint work end-to-end', async () => {
  assert.equal(DEFAULT_IMAGE_MODEL, 'gemini-nano-banana-3');

  const calls = [];
  let seq = 0;
  const mockClient = {
    interactions: {
      async create(params) {
        calls.push(params);
        seq += 1;
        if (params.response_format?.type === 'image') {
          return {
            id: `v1_mock_nb3_${seq}`,
            output_image: { data: Buffer.from(`NB3IMG${seq}`).toString('base64'), mime_type: 'image/jpeg' }
          };
        }
        return {
          id: `v1_mock_text_${seq}`,
          output_text: JSON.stringify({
            setting: 'Egghead Labophase Dome',
            fighter1VisualSheet: 'Roronoa Zoro with three swords and green bandana.',
            fighter2VisualSheet: 'Admiral Kizaru in yellow pinstripe suit and shades.',
            leftPagePanels: ['Opening stare-down.', 'Sword vs light clash.'],
            rightPagePanels: ['Conqueror Haki shockwave.', 'Climax finish.'],
            narratorBox: 'EGGHEAD SHOWDOWN!'
          })
        };
      }
    }
  };

  const validCharacterIds = new Set([9, 254]);
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => (id === 9 ? { id: 9, name: 'Roronoa Zoro' } : id === 254 ? { id: 254, name: 'Kizaru' } : null)
  };
  const gemini = createGeminiBattleEngine({
    client: mockClient,
    loadPortraitBytes: async () => ({ buffer: Buffer.from('RIFFWEBP'), mimeType: 'image/webp' })
  });
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const rateLimiter = createRateLimiter();
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    gemini,
    community,
    rateLimiter,
    allowPublicHost: true
  });

  const server = http.createServer(handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. Verify status reports gemini-nano-banana-3
    const status = await (await fetch(`${base}/api/gemini-battle/status`)).json();
    assert.equal(status.imageModel, 'gemini-nano-banana-3');

    // 2. Save a battle row and attach a 4K 12-panel mini-chapter spread
    const saved = community.saveBattle({
      leftId: 9, rightId: 254, leftName: 'Roronoa Zoro', rightName: 'Kizaru',
      stage: 'dynamic', mode: 'canon', verdict: 'right', confidence: 'medium',
      headline: 'Light vs Steel', summary: 'Kizaru edges Zoro.', playByPlay: ['Clash', 'Finish'],
      reasoning: ['Speed edge.'], uncertainty: ['Haki burst.'], scenePrompt: 'Egghead rooftop.'
    });

    const panelRes = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 9, right: 254, style: 'manga4k', battleId: saved.id })
    });
    assert.equal(panelRes.status, 200);
    const panelBody = await panelRes.json();
    assert.equal(panelBody.style, 'manga4k');
    assert.equal(panelBody.imageSize, '4K');
    assert.match(panelBody.interactionId, /^v1_mock_nb3_/);

    const imgCall = calls.find(c => c.response_format?.type === 'image');
    assert.equal(imgCall.model, 'gemini-nano-banana-3');
    assert.equal(imgCall.store, true);
    assert.equal(imgCall.response_format.image_size, '4K');
    assert.equal(imgCall.generation_config?.thinking_level, 'high');

    // 3. Turn-2 multi-turn Colorize edit via POST /api/gemini-battle/edit-panel
    const editRes = await fetch(`${base}/api/gemini-battle/edit-panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interactionId: panelBody.interactionId,
        battleId: saved.id,
        preset: 'colorize',
        style: 'manga4k'
      })
    });
    assert.equal(editRes.status, 200);
    const editBody = await editRes.json();
    assert.equal(editBody.edited, true);
    assert.equal(editBody.preset, 'colorize');
    assert.notEqual(editBody.interactionId, panelBody.interactionId);

    const editCall = calls[calls.length - 1];
    assert.equal(editCall.model, 'gemini-nano-banana-3');
    assert.equal(editCall.store, true);
    assert.equal(editCall.previous_interaction_id, panelBody.interactionId);
    assert.match(editCall.input, /Colorize this exact 2-page One Piece manga spread/i);

    // 4. Verify archive persists updated interactionId and edited spread
    const archive = community.listBattles(5);
    assert.equal(archive[0].panelInteractionId, editBody.interactionId);
    assert.equal(archive[0].panelDataUrl, editBody.dataUrl);

    // 5. Reject missing interactionId with 400
    const badRes = await fetch(`${base}/api/gemini-battle/edit-panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ preset: 'colorize' })
    });
    assert.equal(badRes.status, 400);
  } finally {
    server.close();
    community.close();
  }

  // Verify frontend Edit Spread controls + 12-panel 4K option
  const gbSrc = await readFile(resolve(PUBLIC, 'assets/gemini-battle.js'), 'utf8');
  assert.match(gbSrc, /\/api\/gemini-battle\/edit-panel/);
  assert.match(gbSrc, /🎨 Colorize/);
  assert.match(gbSrc, /gl-spread-edit-drawer/);
  assert.match(gbSrc, /Full Mini-Chapter Spread \(4K · 12 Panels\)/);
  assert.match(gbSrc, /undoPanelEdit/);
});

test('Multi-spread chapters, 2v2 Tag-Team battles, lazy Hall of Clashes images, and Transparent Jolly Roger emblems work end-to-end', async () => {
  const calls = [];
  let seq = 0;
  const mockClient = {
    interactions: {
      async create(params) {
        calls.push(params);
        seq += 1;
        if (params.response_format?.type === 'image') {
          const mime = params.response_format.mime_type || 'image/jpeg';
          return {
            id: `v1_nb3_full_${seq}`,
            output_image: { data: Buffer.from(`IMGDATA${seq}`).toString('base64'), mime_type: mime }
          };
        }
        if (params.response_format?.schema?.properties?.leftPagePanels) {
          return {
            output_text: JSON.stringify({
              setting: 'Egghead Plaza',
              fighter1VisualSheet: 'Luffy',
              fighter2VisualSheet: 'Kizaru',
              leftPagePanels: ['P1', 'P2'],
              rightPagePanels: ['P3', 'P4'],
              narratorBox: 'EGGHEAD CLASH!'
            })
          };
        }
        return {
          output_text: JSON.stringify({
            verdict: 'left',
            confidence: 'high',
            headline: 'Straw Hat Duo Overwhelms the Marines',
            summary: 'Luffy and Zoro coordinate Conqueror Haki attacks cleanly.',
            playByPlay: ['Opening clash', 'Tag-team finisher'],
            reasoning: ['Superior ACoC synergy and durability.'],
            uncertainty: ['Kizaru mobility could stall.'],
            scenePrompt: '2v2 showdown atop Egghead.'
          })
        };
      }
    }
  };

  const validCharacterIds = new Set([0, 9, 21, 254, 1305]);
  const names = { 0: 'Monkey D. Luffy', 9: 'Roronoa Zoro', 21: 'Gaimon', 254: 'Kizaru', 1305: 'Jaygarcia Saturn' };
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => (names[id] ? { id, name: names[id] } : null)
  };
  const gemini = createGeminiBattleEngine({
    client: mockClient,
    loadPortraitBytes: async () => ({ buffer: Buffer.from('RIFFWEBP'), mimeType: 'image/webp' })
  });
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const rateLimiter = createRateLimiter();
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    gemini,
    community,
    rateLimiter,
    allowPublicHost: true
  });

  const server = http.createServer(handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    // 1. 2v2 Tag-Team Battle narration + panel (4 distinct fighters)
    const anRes = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 0, leftPartner: 9, right: 254, rightPartner: 1305, mode: 'canon' })
    });
    assert.equal(anRes.status, 200);
    const analysis = await anRes.json();
    assert.ok(analysis.battleId);

    // Reject duplicate fighter in 2v2
    const dupRes = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 0, leftPartner: 9, right: 9, rightPartner: 254 })
    });
    assert.equal(dupRes.status, 400);

    // Page 1-2 spread (loads all 4 reference portraits)
    const p1Res = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 0, leftPartner: 9, right: 254, rightPartner: 1305, style: 'manga', battleId: analysis.battleId })
    });
    assert.equal(p1Res.status, 200);
    const p1 = await p1Res.json();
    assert.ok(p1.interactionId);
    const p1Call = calls.find(c => c.response_format?.type === 'image');
    const imgParts = p1Call.input[0].content.filter(x => x.type === 'image');
    assert.equal(imgParts.length, 4);

    // 2. Multi-Spread Continuation (Pages 3-4 via POST /api/gemini-battle/next-page)
    const p2Res = await fetch(`${base}/api/gemini-battle/next-page`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interactionId: p1.interactionId,
        battleId: analysis.battleId,
        pageIndex: 1,
        style: 'manga',
        leftName: 'Monkey D. Luffy & Roronoa Zoro',
        rightName: 'Kizaru & Jaygarcia Saturn'
      })
    });
    assert.equal(p2Res.status, 200);
    const p2 = await p2Res.json();
    assert.equal(p2.continued, true);
    assert.equal(p2.pageRange, 'Pages 3–4');

    // 3. Fast Lazy Archive returns metadata + image URLs (no inline base64 bloat) and streams binary pages
    const arch = await (await fetch(`${base}/api/gemini-battle/archive`)).json();
    assert.equal(arch.battles.length, 1);
    assert.equal(arch.battles[0].panelDataUrl, null);
    assert.equal(arch.battles[0].hasPanel, true);
    assert.equal(arch.battles[0].pageCount, 2);
    assert.equal(arch.battles[0].leftPartnerName, 'Roronoa Zoro');
    assert.equal(arch.battles[0].rightPartnerName, 'Jaygarcia Saturn');
    assert.match(arch.battles[0].pages[0].url, /\/api\/gemini-battle\/archive\/.+\/image\?page=0/);
    assert.match(arch.battles[0].pages[1].url, /\/api\/gemini-battle\/archive\/.+\/image\?page=1/);

    const img0Res = await fetch(`${base}${arch.battles[0].pages[0].url}`);
    assert.equal(img0Res.status, 200);
    assert.match(img0Res.headers.get('content-type') || '', /^image\//);
    const img1Res = await fetch(`${base}${arch.battles[0].pages[1].url}`);
    assert.equal(img1Res.status, 200);
    assert.notEqual(await img0Res.text(), await img1Res.text());

    // 4. Custom Transparent Pirate Jolly Roger (Nano Banana 3 native alpha)
    const subRes = await fetch(`${base}/api/community/submit`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName: 'Captain Test', assignments: { 0: 'S+', 9: 'S' } })
    });
    const sub = await subRes.json();
    const jrRes = await fetch(`${base}/api/community/jolly-roger`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Chef skull with crossed spatulas',
        displayName: 'Captain Test',
        favoriteCharId: 0,
        editToken: sub.editToken
      })
    });
    assert.equal(jrRes.status, 200);
    const jr = await jrRes.json();
    assert.equal(jr.attached, true);
    assert.match(jr.jollyRogerUrl, /\/api\/community\/jolly-roger\/.+\/image/);
    const jrCall = calls[calls.length - 1];
    assert.equal(jrCall.response_format.background, 'transparent');
    assert.equal(jrCall.response_format.mime_type, 'image/png');

    const jrBin = await fetch(`${base}${jr.jollyRogerUrl}`);
    assert.equal(jrBin.status, 200);
    assert.equal(jrBin.headers.get('content-type'), 'image/png');
  } finally {
    server.close();
    community.close();
  }
});

test('Full 6-Page Chapter (chapter6) auto-slices 9:16 4K sheet into 3 spreads, enforces definitive KO endings, and edits individual sliced spreads at 3:2', async () => {
  const { default: sharp } = await import('sharp');
  const { sliceVerticalMultiSpread } = await import('../server/manga-slicer.mjs');

  // Build a real synthetic 900x1500 3-spread image with crisp 40px white gutters at y=480..520 and y=980..1020
  const W = 900;
  const H = 1500;
  const rawPixels = Buffer.alloc(W * H * 3, 255);
  const paintBand = (y0, y1, val) => {
    for (let y = y0; y < y1; y++) {
      for (let x = 20; x < W - 20; x++) {
        const off = (y * W + x) * 3;
        rawPixels[off] = val;
        rawPixels[off + 1] = val;
        rawPixels[off + 2] = val;
      }
    }
  };
  paintBand(20, 480, 40);
  paintBand(520, 980, 90);
  paintBand(1020, 1480, 140);
  const sheetJpeg = await sharp(rawPixels, { raw: { width: W, height: H, channels: 3 } }).jpeg({ quality: 92 }).toBuffer();

  // Direct unit check on sliceVerticalMultiSpread
  const sliced = await sliceVerticalMultiSpread(sheetJpeg, { expectedSpreads: 3 });
  assert.equal(sliced.sliced, true);
  assert.equal(sliced.spreads.length, 3);
  assert.ok(sliced.cutYs[0] >= 480 && sliced.cutYs[0] <= 520);
  assert.ok(sliced.cutYs[1] >= 980 && sliced.cutYs[1] <= 1020);
  assert.equal(sliced.spreads[0].pageRange, 'Pages 1–2');
  assert.equal(sliced.spreads[1].pageRange, 'Pages 3–4');
  assert.equal(sliced.spreads[2].pageRange, 'Pages 5–6');

  // Fallback check when a solid dark splash bridges the gutters
  const solidDark = await sharp(Buffer.alloc(W * H * 3, 30), { raw: { width: W, height: H, channels: 3 } }).jpeg().toBuffer();
  const unsliced = await sliceVerticalMultiSpread(solidDark, { expectedSpreads: 3 });
  assert.equal(unsliced.sliced, false);

  // Full end-to-end portable server check for chapter6 + definitive endings + single-spread edit
  const validCharacterIds = new Set([9, 47]);
  const names = { 9: 'Roronoa Zoro', 47: 'Dracule Mihawk' };
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => (names[id] ? { id, name: names[id] } : null)
  };
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const calls = [];
  const fakeSingleSpread = await sharp(Buffer.alloc(600 * 400 * 3, 220), { raw: { width: 600, height: 400, channels: 3 } }).jpeg().toBuffer();

  const mockClient = {
    interactions: {
      create: async (req) => {
        calls.push(req);
        if (req.response_format?.type === 'text') {
          if (req.response_format?.schema?.properties?.leftPagePanels) {
            return {
              id: 'dir-ch6',
              output_text: JSON.stringify({
                setting: 'Kuraigana Island Castle',
                fighter1VisualSheet: 'Zoro with three swords',
                fighter2VisualSheet: 'Mihawk with Yoru',
                leftPagePanels: ['Arrival banter', 'Opening sword draw'],
                rightPagePanels: ['Dragon Damnation impact', 'Mihawk KO in crater, Zoro victorious'],
                narratorBox: 'WINNER: RORONOA ZORO!!'
              })
            };
          }
          return {
            id: 'an-ch6',
            output_text: JSON.stringify({
              verdict: 'left',
              confidence: 'high',
              headline: 'Zoro Claims the Crown in a Decisive Knockout',
              summary: 'Zoro breaks through Yoru and drops Mihawk cleanly.',
              playByPlay: ['Opening clash', 'King of Hell burst', 'Sky-splitting counter', 'Dragon Damnation knockout finish'],
              reasoning: ['ACoC surge', 'Durability', 'Speed', 'Finisher'],
              uncertainty: ['Mihawk full ceiling unseen'],
              scenePrompt: 'Zoro unleashes Dragon Damnation and knocks Mihawk into a crater.'
            })
          };
        }
        // Image call
        const isNineSixteen = req.response_format?.aspect_ratio === '9:16';
        return {
          id: isNineSixteen ? 'img-ch6-master' : 'img-ch6-edited',
          output_image: {
            mime_type: 'image/jpeg',
            data: (isNineSixteen ? sheetJpeg : fakeSingleSpread).toString('base64')
          }
        };
      }
    }
  };

  const gemini = createGeminiBattleEngine({
    client: mockClient,
    loadPortraitBytes: async () => ({ buffer: Buffer.from('RIFFWEBP'), mimeType: 'image/webp' })
  });
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    community,
    gemini,
    rateLimiter: createRateLimiter(),
    allowPublicHost: true
  });
  const server = http.createServer(handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const an = await (await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 9, right: 47, mode: 'canon' })
    })).json();
    assert.ok(an.battleId);

    const panelRes = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        left: 9,
        right: 47,
        style: 'chapter6',
        battleId: an.battleId,
        verdict: an.verdict,
        headline: an.headline,
        summary: an.summary,
        playByPlay: an.playByPlay
      })
    });
    assert.equal(panelRes.status, 200);
    const panel = await panelRes.json();
    assert.equal(panel.slicedSpreads, 3);
    assert.equal(panel.pages.length, 3);
    assert.equal(panel.pages[0].pageRange, 'Pages 1–2');
    assert.equal(panel.pages[2].pageRange, 'Pages 5–6');

    // Verify 9:16 4K call included definitive knockout ending instructions
    const imgCall = calls.find(c => c.response_format?.aspect_ratio === '9:16');
    assert.ok(imgCall);
    assert.equal(imgCall.response_format.image_size, '4K');
    const promptTxt = imgCall.input[0].content.find(p => p.type === 'text' && p.text.includes('EXACT SLICING GEOMETRY'))?.text || '';
    assert.match(promptTxt, /MANDATORY DEFINITIVE KNOCKOUT ENDING/);
    assert.match(promptTxt, /WINNER:/);
    assert.match(promptTxt, /NEVER write "TO BE CONTINUED"/);

    // Verify all 3 pages persisted in SQLite and stream via lazy binary route
    const arch = await (await fetch(`${base}/api/gemini-battle/archive`)).json();
    assert.equal(arch.battles[0].pageCount, 3);
    for (let idx = 0; idx < 3; idx++) {
      const r = await fetch(`${base}/api/gemini-battle/archive/${an.battleId}/image?page=${idx}`);
      assert.equal(r.status, 200);
      assert.equal(r.headers.get('content-type'), 'image/jpeg');
    }

    // Verify editing Page 2 (Pages 3-4) of chapter6 passes sourceImage and uses 3:2 aspect ratio
    const editRes = await fetch(`${base}/api/gemini-battle/edit-panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interactionId: panel.interactionId,
        battleId: an.battleId,
        pageIndex: 1,
        preset: 'colorize',
        style: 'chapter6'
      })
    });
    assert.equal(editRes.status, 200);
    const editCall = calls[calls.length - 1];
    assert.equal(editCall.response_format.aspect_ratio, '3:2');
    assert.ok(Array.isArray(editCall.input), 'Sliced chapter6 edit passes cropped spread image input');
    assert.equal(editCall.input[0].content.filter(p => p.type === 'image').length, 1);
  } finally {
    server.close();
    community.close();
  }
});

test('Chouchou significance & space-insensitive search, 2v1 asymmetric partner battles, and portaled 1-Page/Spread Manga Reader work end-to-end', async () => {
  const dbSrc = await readFile(resolve(PUBLIC, 'assets', 'character-db-index.js'), 'utf8');
  const dbCtx = vm.createContext({});
  vm.runInContext(dbSrc, dbCtx);
  assert.equal(dbCtx.CharacterDBIndex.isSignificant(20), true);
  assert.ok(dbCtx.CharacterDBIndex.matchQuery({ id: 20, name: 'Chouchou' }, 'chou chou') >= 3);
  assert.ok(dbCtx.CharacterDBIndex.matchQuery({ id: 20, name: 'Chouchou' }, 'shushu') >= 3);
  assert.ok(dbCtx.CharacterDBIndex.matchQuery({ id: 20, name: 'Chouchou' }, 'Chouchou') >= 4);

  const gbSrc = await readFile(resolve(PUBLIC, 'assets', 'gemini-battle.js'), 'utf8');
  assert.match(gbSrc, /function PartnerPicker\(/);
  assert.match(gbSrc, /None \(Fight Solo\)/);
  assert.match(gbSrc, /function MangaReaderLightbox\(/);
  assert.match(gbSrc, /createPortal/);
  assert.match(gbSrc, /gl-reader-single-frame/);
  assert.match(gbSrc, /2v1 HANDICAP BATTLE!/);

  const cssSrc = await readFile(resolve(PUBLIC, 'assets', 'grand-line-deluxe.css'), 'utf8');
  assert.match(cssSrc, /z-index:\s*99999/);
  assert.match(cssSrc, /\.gl-partner-dropdown/);
  assert.match(cssSrc, /\.gl-reader-single-frame/);

  // Asymmetric 2v1 Handicap Battle backend test (leftPartner set, rightPartner = null)
  const calls = [];
  const validCharacterIds = new Set([0, 9, 254]);
  const names = { 0: 'Monkey D. Luffy', 9: 'Roronoa Zoro', 254: 'Kizaru' };
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => (names[id] ? { id, name: names[id] } : null)
  };
  const mockClient = {
    interactions: {
      create: async (req) => {
        calls.push(req);
        if (req.response_format?.type === 'text') {
          if (req.response_format?.schema?.properties?.leftPagePanels) {
            return {
              id: 'dir-2v1',
              output_text: JSON.stringify({
                setting: 'Egghead Coast',
                fighter1VisualSheet: 'Luffy',
                fighter2VisualSheet: 'Kizaru',
                leftPagePanels: ['Opening', 'Flank'],
                rightPagePanels: ['Combo hit', 'Kizaru KO'],
                narratorBox: 'WINNER: MONKEY D. LUFFY & RORONOA ZORO!!'
              })
            };
          }
          return {
            id: 'an-2v1',
            output_text: JSON.stringify({
              verdict: 'left',
              confidence: 'high',
              headline: 'Luffy & Zoro Overwhelm Kizaru 2-on-1',
              summary: 'Flanking Haki pressure overwhelms Kizaru.',
              playByPlay: ['Opening rush', 'Flank slash', 'Light beam dodge', 'Combo KO'],
              reasoning: ['Numbers edge', 'ACoC combo', 'Speed match', 'Stamina'],
              uncertainty: ['Kizaru mobility'],
              scenePrompt: 'Luffy and Zoro land a synchronized finishing blow on Kizaru.'
            })
          };
        }
        return {
          id: 'img-2v1',
          output_image: { mime_type: 'image/jpeg', data: Buffer.from('IMG2V1').toString('base64') }
        };
      }
    }
  };
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const gemini = createGeminiBattleEngine({
    client: mockClient,
    loadPortraitBytes: async () => ({ buffer: Buffer.from('RIFFWEBP'), mimeType: 'image/webp' })
  });
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    community,
    gemini,
    rateLimiter: createRateLimiter(),
    allowPublicHost: true
  });
  const server = http.createServer(handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const anRes = await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 0, leftPartner: 9, right: 254, rightPartner: null, mode: 'canon' })
    });
    assert.equal(anRes.status, 200);
    const an = await anRes.json();
    assert.match(calls[0].system_instruction, /2V1 HANDICAP CLASH/i);

    const pRes = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 0, leftPartner: 9, right: 254, rightPartner: null, battleId: an.battleId, verdict: 'left', style: 'manga' })
    });
    assert.equal(pRes.status, 200);
    const imgCall = calls.find(c => c.response_format?.type === 'image');
    assert.equal(imgCall.input[0].content.filter(p => p.type === 'image').length, 3);
    const arch = await (await fetch(`${base}/api/gemini-battle/archive`)).json();
    assert.equal(arch.battles[0].leftPartnerName, 'Roronoa Zoro');
    assert.equal(arch.battles[0].rightPartnerName, null);
  } finally {
    server.close();
    community.close();
  }
});

test('Labeled Team Cast Sheet, SQLite Transparent Cutout Cache, 4-Fighter Director, and Auto-QA Surgical Patch work end-to-end', async () => {
  const { default: sharp } = await import('sharp');
  const { buildTeamCastSheet } = await import('../server/cast-sheet.mjs');

  // Create real tiny PNG cutouts for sharp Cast Sheet compositing
  const makePng = (r, g, b) => sharp({ create: { width: 120, height: 160, channels: 4, background: { r, g, b, alpha: 1 } } }).png().toBuffer();
  const [p1, p2, p3, p4] = await Promise.all([makePng(20, 140, 60), makePng(200, 140, 40), makePng(30, 30, 40), makePng(190, 190, 210)]);
  const fakeSpread = await sharp({ create: { width: 900, height: 600, channels: 3, background: { r: 245, g: 245, b: 245 } } }).jpeg().toBuffer();

  // 1. Direct sharp Cast Sheet test
  const castSheet = await buildTeamCastSheet({
    leftFighter: { id: 21, name: 'Gaimon', heightCm: 130 },
    leftPartner: { id: 599, name: 'Abdullah', heightCm: 190 },
    rightFighter: { id: 1318, name: 'Imu', heightCm: 185 },
    rightPartner: { id: 202, name: 'Monkey D. Garp', heightCm: 287 },
    leftImg: { buffer: p1, mimeType: 'image/png' },
    leftPartnerImg: { buffer: p2, mimeType: 'image/png' },
    rightImg: { buffer: p3, mimeType: 'image/png' },
    rightPartnerImg: { buffer: p4, mimeType: 'image/png' }
  });
  assert.ok(castSheet?.buffer && castSheet.buffer.length > 5000);
  assert.equal(castSheet.width, 1600);
  assert.equal(castSheet.height, 900);

  // 2. End-to-end Cutout Cache + 4-Fighter Director + Auto-QA Surgical Self-Patch + /api/gemini-battle/auto-fix
  const validCharacterIds = new Set([21, 599, 1318, 202]);
  const profiles = {
    21: { id: 21, name: 'Gaimon', heightCm: 130, summary: 'Man in wooden treasure chest' },
    599: { id: 599, name: 'Abdullah', heightCm: 190, summary: 'Former bounty hunter with tridents' },
    1318: { id: 1318, name: 'Imu', heightCm: 185, summary: 'Shadowy sovereign in tall crown' },
    202: { id: 202, name: 'Monkey D. Garp', heightCm: 287, summary: 'Marine Hero' }
  };
  const fighterLookup = {
    validCharacterIds,
    curatedEvidence: [],
    getFighterProfile: id => profiles[id] || null
  };
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  const calls = [];
  let qaFailOnce = true;

  const mockClient = {
    interactions: {
      create: async (req) => {
        calls.push(req);
        if (req.response_format?.type === 'text') {
          const props = req.response_format?.schema?.properties || {};
          if (props.leftPagePanels) {
            return {
              id: 'dir-4f',
              output_text: JSON.stringify({
                setting: 'Island of Rare Animals',
                fighter1VisualSheet: 'Gaimon in wooden chest with green afro',
                partner1VisualSheet: 'Abdullah bald with sunglasses and tridents',
                fighter2VisualSheet: 'Imu pitch-black silhouette with tall crown',
                partner2VisualSheet: 'Garp muscular Marine Hero in white justice coat',
                teamChoreography: 'Team A (Gaimon & Abdullah) attack from LEFT against Team B (Imu & Garp) on RIGHT.',
                leftPagePanels: ['Arrival', 'Opening clash'],
                rightPagePanels: ['Haki burst', 'Gaimon & Abdullah victorious KO'],
                narratorBox: 'WINNER: GAIMON & ABDULLAH!!'
              })
            };
          }
          if (props.fixPrompt) {
            if (qaFailOnce) {
              qaFailOnce = false;
              return {
                id: 'qa-fail',
                output_text: JSON.stringify({
                  ok: false,
                  issues: ['Bottom-left panel puts Garp nameplate under Abdullah'],
                  fixPrompt: 'Fix the bottom-left panel nameplate so Abdullah is labeled ABDULLAH and Garp stands on the right with Imu.'
                })
              };
            }
            return {
              id: 'qa-ok',
              output_text: JSON.stringify({ ok: true, issues: [], fixPrompt: '' })
            };
          }
          return {
            id: 'an-4f',
            output_text: JSON.stringify({
              verdict: 'left',
              confidence: 'high',
              headline: 'Supreme Conqueror Gaimon & Abdullah Shatter Imu & Garp',
              summary: 'Gaimon splits the sky and drops Team B.',
              playByPlay: ['Arrival', 'Opening clash', 'Haki surge', 'Decisive KO'],
              reasoning: ['Supreme Gaimon Haki', 'Team synergy', 'Sky split', 'KO finish'],
              uncertainty: ['None'],
              scenePrompt: 'Gaimon and Abdullah overpower Imu and Garp.'
            })
          };
        }
        // Transparent cutout call (v1beta 3:4 PNG transparent)
        if (req.response_format?.background === 'transparent') {
          return {
            id: 'cutout-1',
            output_image: { mime_type: 'image/png', data: p1.toString('base64') }
          };
        }
        // Manga spread or surgical patch call
        return {
          id: `img-${calls.length}`,
          output_image: { mime_type: 'image/jpeg', data: fakeSpread.toString('base64') }
        };
      }
    }
  };

  const portraitMap = { 21: p1, 599: p2, 1318: p3, 202: p4 };
  const gemini = createGeminiBattleEngine({
    client: mockClient,
    loadPortraitBytes: async (id) => ({ buffer: portraitMap[id], mimeType: 'image/png' }),
    cutoutStore: community
  });
  const handler = createPortableHandler({
    publicRoot: PUBLIC,
    fighterLookup,
    community,
    gemini,
    rateLimiter: createRateLimiter(),
    allowPublicHost: true
  });
  const server = http.createServer(handler);
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;

  try {
    const an = await (await fetch(`${base}/api/gemini-battle/analyze`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({ left: 21, leftPartner: 599, right: 1318, rightPartner: 202, mode: 'canon' })
    })).json();

    const pRes = await fetch(`${base}/api/gemini-battle/panel`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        left: 21,
        leftPartner: 599,
        right: 1318,
        rightPartner: 202,
        battleId: an.battleId,
        verdict: 'left',
        style: 'manga'
      })
    });
    assert.equal(pRes.status, 200);
    const panel = await pRes.json();
    assert.equal(panel.usedCastSheet, true);
    assert.equal(panel.usedCutouts.left, true);
    assert.equal(panel.usedCutouts.rightPartner, true);
    assert.equal(panel.qaReport?.verified, true);
    assert.equal(panel.qaReport?.autoPatched, 1);

    // Verify all 4 transparent cutouts were cached in SQLite & stream via /api/character-cutout/:id/image
    assert.deepEqual(community.listCachedCutoutIds(), [21, 202, 599, 1318]);
    const cutRes = await fetch(`${base}/api/character-cutout/21/image`);
    assert.equal(cutRes.status, 200);
    assert.equal(cutRes.headers.get('content-type'), 'image/png');

    // Second manual auto-fix call returns verified clean (patched: false) without extra image call
    const beforeCount = calls.length;
    const fixRes = await fetch(`${base}/api/gemini-battle/auto-fix`, {
      method: 'POST',
      headers: { Origin: base, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        battleId: an.battleId,
        pageIndex: 0,
        left: 21,
        leftPartner: 599,
        right: 1318,
        rightPartner: 202,
        verdict: 'left',
        style: 'manga'
      })
    });
    assert.equal(fixRes.status, 200);
    const fixBody = await fixRes.json();
    assert.equal(fixBody.verified, true);
    assert.equal(fixBody.patched, false);
    // Only 1 Vision QA text call ran (0 cutout regeneration because SQLite cached all 4, 0 image patch!)
    assert.equal(calls.length, beforeCount + 1);
  } finally {
    server.close();
    community.close();
  }
});

test('Battle archive keeps unlimited history (no 24 or 40 cap), backfills pages_meta_json cleanly, and returns all battles without reading image blobs', async () => {
  const validCharacterIds = new Set([0, 9]);
  const community = createCommunityStore({ dbPath: ':memory:', validCharacterIds, validArcIds: ARC_IDS });
  try {
    const fakePng = `data:image/png;base64,${Buffer.from('FAKEPNGDATA').toString('base64')}`;
    const ids = [];
    for (let i = 0; i < 55; i++) {
      const saved = community.saveBattle({
        leftId: 0,
        rightId: 9,
        leftName: 'Monkey D. Luffy',
        rightName: 'Roronoa Zoro',
        stage: 'dynamic',
        mode: 'canon',
        verdict: 'left',
        confidence: 'high',
        headline: `Clash #${i + 1}`,
        summary: `Summary ${i + 1}`,
        playByPlay: ['Beat 1'],
        reasoning: ['Reason 1'],
        uncertainty: ['Caveat 1'],
        scenePrompt: 'Epic duel'
      });
      ids.push(saved.id);
      if (i % 10 === 0) {
        community.attachBattlePanel(saved.id, { style: 'manga', styleLabel: '2-Page Manga', imageSize: '2K', dataUrl: fakePng, interactionId: `int-${i}`, pageIndex: 0 });
      }
    }

    // All 55 battles retained — neither 24 nor 40 cap pruned anything!
    const allMeta = community.listBattles(null, { includeInlineData: false });
    assert.equal(allMeta.length, 55);
    const withPanel = allMeta.filter(b => b.hasPanel);
    assert.equal(withPanel.length, 6);
    assert.equal(withPanel[0].panelDataUrl, null);
    assert.match(withPanel[0].panelUrl || '', /^\/api\/gemini-battle\/archive\/[a-f0-9-]+\/image\?page=0/);

    // Verify HTTP route returns all 55 battles + total: 55
    const handler = createPortableHandler({
      publicRoot: PUBLIC,
      fighterLookup: { validCharacterIds, curatedEvidence: [], getFighterProfile: () => null },
      community,
      gemini: null,
      rateLimiter: createRateLimiter(),
      allowPublicHost: true
    });
    const server = http.createServer(handler);
    await new Promise(r => server.listen(0, '127.0.0.1', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    try {
      const res = await (await fetch(`${base}/api/gemini-battle/archive`)).json();
      assert.equal(res.battles.length, 55);
      assert.equal(res.total, 55);
      const limited = await (await fetch(`${base}/api/gemini-battle/archive?limit=10`)).json();
      assert.equal(limited.battles.length, 10);
    } finally {
      server.close();
    }
  } finally {
    community.close();
  }
});
