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

  // Verify 32 canonical arcs through Egghead Island (Ch. 1–1125)
  assert.equal(ctx.ArcRanker.ARCS.length, 32);
  assert.equal(ctx.ArcRanker.ARC_IDS.size, 32);
  assert.ok(ARC_IDS.has('egghead-island'));
  assert.equal(ctx.ArcRanker.ARC_BY_ID['egghead-island'].chapters, '1058–1125');

  // Verify all 63 Egghead additions & portraits exist on disk
  assert.equal(ctx.EGGHEAD_ROSTER_ADDITIONS.length, 63);
  assert.equal(ctx.EGGHEAD_CUTOFF_CHAPTER, 1125);
  assert.match(BATTLE_RULES, /chapter 1125/i);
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
    assert.ok(archRes.battles[0].panelDataUrl?.startsWith('data:image/png;base64,'));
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
