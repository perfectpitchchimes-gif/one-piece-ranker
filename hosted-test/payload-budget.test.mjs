import test from 'node:test';
import assert from 'node:assert/strict';
import { heaviestCombatFighters, maximumJudgment, maximumScene, measurePair, response, png, bytes } from './fixtures/payload-budget.mjs';
import { rosterGrounding } from '../worker/engine/roster-grounding.mjs';
import { scriptBattle, generateBattleImage } from '../worker/engine/battle-pipeline.mjs';
import { fitScriptPayload, fitImagePayload } from '../worker/engine/battle-payload.mjs';
import { createSingleBattleTest, singleBattleBudget } from '../worker/engine/single-battle-test.mjs';

function assertCompleteGrounding(result) {
  const input = JSON.parse(result.payloads[1].input);
  for (const side of ['left', 'right']) {
    assert.deepEqual(input.fighters[side].grounding.facts, result.match[side].grounding.facts);
    assert.equal(input.judgment.identity[side].status, result.judgment.identity[side].status);
    assert.deepEqual(input.fighters[side].grounding.sources.map(({ id, reviewStatus }) => ({ id, reviewStatus })), result.match[side].grounding.sources.map(({ id, reviewStatus }) => ({ id, reviewStatus })));
  }
  for (const key of ['verdict', 'probability', 'uncertainty', 'evidenceIds']) assert.deepEqual(input.judgment[key], result.judgment[key]);
  assert.equal(result.judgment.summary, result.rawJudgment.summary);
  assert.deepEqual(result.judgment.reasoning, result.rawJudgment.reasoning);
  assert.deepEqual(result.judgment.uncertainty.slice(1), result.rawJudgment.uncertainty.slice(0, 7));
  assert.deepEqual(result.script.beats, result.rawScene.beats);
  const prompt = result.payloads[2].prompt;
  assert.ok(prompt.includes(JSON.stringify(result.script.imagePrompt)));
  if (result.row.layout === 'dynamic-spread') assert.ok(prompt.includes(JSON.stringify(result.script.ending)));
  const facts = JSON.parse(prompt.split('Source-backed character facts: ')[1].split(' Some story actions')[0]);
  for (const side of ['left', 'right']) assert.deepEqual(facts[side].facts, result.match[side].grounding.facts
    .filter(fact => ['identityNotes', 'appearance', 'abilities', 'limitations', 'equipment', 'scope'].includes(fact.field))
    .map(({ id, field, value, status }) => ({ id, field, value, status })));
}

test('all 120 largest combat-profile pairs fit unchanged paid byte caps with schema-maximum judgment and dynamic story', async () => {
  const fighters = heaviestCombatFighters();
  let count = 0;
  for (let i = 0; i < fighters.length; i++) for (let j = i + 1; j < fighters.length; j++) {
    const result = await measurePair(fighters[i], fighters[j]);
    assert.ok(result.row.judgmentBytes <= 32768, JSON.stringify(result.row));
    assert.ok(result.row.scriptBytes <= 32768, JSON.stringify(result.row));
    assert.ok(result.row.imageBytes <= 16384, JSON.stringify(result.row));
    assertCompleteGrounding(result);
    count++;
  }
  assert.equal(count, 120);
});

test('maximum single-scene and four-panel inputs keep full results and canonical facts', async () => {
  for (const layout of ['single-scene', 'four-panel']) {
    const result = await measurePair(rosterGrounding.resolveFighter(380), rosterGrounding.resolveFighter(495), layout, { decisive: true });
    assert.ok(result.row.scriptBytes <= 32768); assert.ok(result.row.imageBytes <= 16384);
    assertCompleteGrounding(result);
    assert.equal(JSON.parse(result.payloads[1].input).judgment.verdict, 'left');
  }
});

test('image excerpt sizing counts UTF-8 and JSON escaping and never mutates full story or outcome', async () => {
  const left = rosterGrounding.resolveFighter(380), right = rosterGrounding.resolveFighter(495);
  const result = await measurePair(left, right);
  for (const fill of ['界', '\\"']) {
    const scene = maximumScene('dynamic-spread', fill);
    // Exercise maximum action/dialogue lengths without making immutable outcome
    // constraints alone exceed the cap (separate fail-closed test below).
    scene.ending = 'The encounter remains unresolved.'; scene.imagePrompt = 'Use only the supplied visual facts.';
    const before = structuredClone(scene); let payload;
    await generateBattleImage({ match: result.match, script: scene, layout: 'dynamic-spread', imageModel: 'gpt-image-dummy-budget', getApiKey: () => 'DUMMY-ONLY', fetchImpl: async (_, init) => { payload = JSON.parse(init.body); assert.ok(Buffer.byteLength(init.body) <= 16384); return Response.json({ data: [{ b64_json: png }] }); } });
    assert.deepEqual(scene, before); assert.ok(payload.prompt.includes(scene.ending));
    assert.match(payload.prompt, /marked omissions/);
    assert.ok(!payload.prompt.includes('\ufffd'));
  }
});

test('irreducible constraints fail before transport or credential access rather than clipping uncertainty or facts', async () => {
  const result = await measurePair(rosterGrounding.resolveFighter(380), rosterGrounding.resolveFighter(495));
  const judgment = { ...result.judgment, uncertainty: Array.from({ length: 8 }, (_, i) => String(i) + '界'.repeat(1199)) };
  const before = structuredClone(judgment); let calls = 0;
  await assert.rejects(scriptBattle({ match: result.match, judgment, layout: 'dynamic-spread', model: 'dummy-budget', transport: async () => { calls++; } }), { code: 'REQUEST_TOO_LARGE' });
  assert.deepEqual(judgment, before); assert.equal(calls, 0);
  let credentialsOpened = 0;
  await assert.rejects(generateBattleImage({ match: result.match, script: maximumScene('dynamic-spread', '\u0001'), layout: 'dynamic-spread', imageModel: 'gpt-image-dummy-budget',
    getApiKey: () => { credentialsOpened++; return 'DUMMY-ONLY'; }, fetchImpl: async () => { calls++; }
  }), { code: 'REQUEST_TOO_LARGE' });
  assert.equal(credentialsOpened, 0);
  assert.throws(() => fitImagePayload(() => ({ prompt: '界'.repeat(6000) }), maximumScene()), { code: 'REQUEST_TOO_LARGE' });
  assert.equal(calls, 0);
});

test('already-small model payloads remain untouched', () => {
  const payload = { input: '{}' };
  assert.equal(fitScriptPayload(payload), payload);
  assert.equal(fitImagePayload(() => payload, maximumScene()), payload);
});

test('real single-battle guard completes exactly three dummy attempts and leaves budget, output tokens and full analysis intact', async () => {
  const match = { left: rosterGrounding.resolveFighter(380), right: rosterGrounding.resolveFighter(495) };
  const evidence = rosterGrounding.selectEvidence(380, 495), rawJudgment = maximumJudgment(evidence), rawScene = maximumScene();
  const approval = { approved: true, currency: 'USD', maxTotalUSD: 2, textModel: 'dummy-budget-text', imageModel: 'gpt-image-dummy-budget', rosterIds: [380, 495], layout: 'dynamic-spread', reasoningEffort: 'none' };
  const reviewedPrices = { currency: 'USD', textModel: approval.textModel, imageModel: approval.imageModel, reviewedAt: 'DUMMY-ONLY', source: 'DUMMY-ONLY', textInputPerMillionUSD: 1, textOutputPerMillionUSD: 2, imageTextInputPerMillionUSD: 1, imageLow1024OutputUSD: 0.01 };
  const expectedBudget = singleBattleBudget({ approval, reviewedPrices });
  const calls = []; let opened = 0;
  const runner = createSingleBattleTest({ approval, reviewedPrices, evidence,
    withCredential: async callback => { opened++; return callback('DUMMY-NOT-A-CREDENTIAL'); },
    fetchImpl: async (url, init) => { const body = JSON.parse(init.body); calls.push({ url, body }); return calls.length === 1 ? response(rawJudgment) : calls.length === 2 ? response(rawScene) : Response.json({ data: [{ b64_json: png }] }); }
  });
  const result = await runner.run({ match });
  assert.equal(result.status, 'completed', JSON.stringify(result.error));
  assert.equal(result.attempts, 3); assert.equal(calls.length, 3); assert.equal(opened, 1);
  assert.deepEqual(result.budget, expectedBudget);
  assert.equal(expectedBudget.textRequestMaxBytes, 32768); assert.equal(expectedBudget.imageRequestMaxBytes, 16384);
  assert.deepEqual(calls.slice(0, 2).map(call => call.body.max_output_tokens), [2000, 3200]);
  assert.equal(result.judgment.summary, rawJudgment.summary); assert.deepEqual(result.judgment.reasoning, rawJudgment.reasoning);
  assert.deepEqual(result.script, rawScene);
  assert.ok(bytes(calls[1].body) <= 32768); assert.ok(bytes(calls[2].body) <= 16384);
  await assert.rejects(runner.run({ match }), { code: 'TEST_ALREADY_USED' });
  assert.equal(calls.length, 3);
});
