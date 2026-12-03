// Entirely offline. Test-only prices and credentials are not market price claims.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSingleBattleTest, singleBattleBudget } from '../worker/engine/single-battle-test.mjs';
const match = { left: { id: 9, name: 'Zoro' }, right: { id: 496, name: 'King' } };
const approval = { approved: true, currency: 'USD', maxTotalUSD: 1, textModel: 'dummy-text', imageModel: 'gpt-image-dummy', rosterIds: [9, 496] };
const reviewedPrices = { currency: 'USD', textModel: approval.textModel, imageModel: approval.imageModel, reviewedAt: 'TEST-ONLY', source: 'DUMMY', textInputPerMillionUSD: 1, textOutputPerMillionUSD: 2, imageTextInputPerMillionUSD: 1, imageLow1024OutputUSD: 0.01 };
const judgment = { probability: {left: null, right: null, confidence: 'unknown', basis: 'Insufficient evidence for a subjective estimate.'}, identity: {left: {status: 'identified', details: 'Test character identity.'}, right: {status: 'identified', details: 'Test character identity.'}}, verdict: 'uncertain', summary: 'Unclear.', reasoning: [], uncertainty: ['Evidence is incomplete.'], evidenceIds: [] };
const script = { title: 'Imagined duel', beats: [{ caption: 'Clash', action: 'They clash.', dialogue: '' }], ending: 'Unresolved.', imagePrompt: 'Two fighters clash.' };
const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=';
const reply = n => Response.json(n === 2 ? { data: [{ b64_json: png }] } : { status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify(n === 0 ? judgment : script) }] }] });
function setup(overrides = {}) {
  const calls = []; let cleared = false;
  const runner = createSingleBattleTest({ approval, reviewedPrices,
    withCredential: async cb => { let key = 'DUMMY-NOT-A-KEY'; try { return await cb(key); } finally { key = undefined; cleared = true; } },
    fetchImpl: async (url, init) => { const n = calls.length; calls.push({ url, init }); return reply(n); }, ...overrides });
  return { runner, calls, cleared: () => cleared };
}
test('disabled by default, no raw credential getter', async () => {
  const runner = createSingleBattleTest();
  assert.deepEqual(Object.keys(runner), ['run', 'cancel', 'dispose', 'snapshot']);
  await assert.rejects(runner.run({ match }), { code: 'TEST_DISABLED' });
});
test('three bounded stages, exact once, immutable snapshots and cleared credential scope', async () => {
  const { runner, calls, cleared } = setup();
  const result = await runner.run({ match });
  assert.equal(result.status, 'completed'); assert.equal(calls.length, 3); assert.equal(cleared(), true);
  assert.ok(result.judgment); assert.ok(result.script); assert.ok(result.image);
  for (const { init } of calls) { assert.equal(init.redirect, 'error'); assert.equal(init.credentials, 'omit'); assert.ok(!JSON.parse(init.body).tools); }
  assert.equal(JSON.parse(calls[0].init.body).store, false);
  assert.equal(JSON.parse(calls[0].init.body).max_output_tokens, 2000);
  assert.equal(JSON.parse(calls[1].init.body).max_output_tokens, 3200);
  assert.equal(JSON.parse(calls[2].init.body).n, 1);
  result.judgment.summary = 'changed'; assert.notEqual(runner.snapshot().judgment.summary, 'changed');
  assert.ok(!JSON.stringify(result).includes('DUMMY-NOT-A-KEY'));
  await assert.rejects(runner.run({ match }), { code: 'TEST_ALREADY_USED' });
});
test('approval and total limit fail closed before credential access', () => {
  for (const invalid of [{ ...approval, currency: 'EUR' }, { ...approval, approved: false }, { ...approval, rosterIds: [9, 9] }, { ...approval, maxTotalUSD: 0.0001 }]) {
    assert.throws(() => setup({ approval: invalid }));
  }
  assert.throws(() => setup({ reviewedPrices: null }));
  const forecast = singleBattleBudget({ approval, reviewedPrices });
  assert.ok(forecast.estimatedCeilingUSD < 1); assert.equal(forecast.estimateOnly, true);
  assert.equal(forecast.maximumUSD, undefined);
});
test('unapproved match consumes session but makes zero calls', async () => {
  const { runner, calls } = setup();
  const result = await runner.run({ match: { left: match.right, right: match.left } });
  assert.equal(result.error.code, 'UNAPPROVED_MATCH'); assert.equal(calls.length, 0);
  await assert.rejects(runner.run({ match }), { code: 'TEST_ALREADY_USED' });
});
test('failure retains completed judgment without retry or leaked error', async () => {
  let count = 0;
  const { runner, cleared } = setup({ fetchImpl: async () => { if (count++ === 0) return reply(0); throw new Error('DUMMY-NOT-A-KEY'); } });
  const result = await runner.run({ match });
  assert.equal(count, 2); assert.equal(result.status, 'failed'); assert.ok(result.judgment); assert.equal(result.script, null); assert.equal(cleared(), true);
  assert.ok(!JSON.stringify(result).includes('DUMMY-NOT-A-KEY'));
});
test('concurrent run rejected; cancel stops later stages even with noncooperative transport', async () => {
  let release, entered;
  const started = new Promise(r => { entered = r; });
  const { runner } = setup({ fetchImpl: () => { entered(); return new Promise(r => { release = r; }); } });
  const running = runner.run({ match }); await started;
  await assert.rejects(runner.run({ match }), { code: 'TEST_ALREADY_USED' });
  runner.cancel(); const result = await running;
  assert.equal(result.status, 'cancelled'); assert.equal(result.attempts, 1);
  release(reply(0)); await new Promise(r => setTimeout(r, 10));
  assert.equal(runner.snapshot().attempts, 1); assert.equal(runner.snapshot().judgment, null);
});
test('pre-aborted run never opens credential callback', async () => {
  let count = 0; const { runner } = setup({ withCredential: () => { count++; } });
  const c = new AbortController(); c.abort();
  assert.equal((await runner.run({ match, signal: c.signal })).status, 'cancelled'); assert.equal(count, 0);
});
test('image failure retains both text results', async () => {
  let count = 0; const { runner } = setup({ fetchImpl: async () => count++ < 2 ? reply(count - 1) : Response.json({ error: {} }, { status: 401 }) });
  const result = await runner.run({ match }); assert.equal(count, 3); assert.ok(result.judgment); assert.ok(result.script); assert.equal(result.error.code, 'AUTH_FAILED');
});
test('model and price contracts are snapshotted; reasoning is explicitly bounded', async () => {
  const a = { ...approval, rosterIds: [...approval.rosterIds], reasoningEffort: 'none' };
  const { runner, calls } = setup({ approval: a }); a.textModel = 'changed'; a.rosterIds[0] = 0;
  assert.equal((await runner.run({ match })).status, 'completed');
  assert.equal(JSON.parse(calls[0].init.body).model, approval.textModel);
  assert.deepEqual(JSON.parse(calls[0].init.body).reasoning, { effort: 'none' });
});
test('public snapshot is JSON-safe metadata only, full run retains image for protected route', async () => {
  const { runner } = setup(); const full = await runner.run({ match });
  assert.ok(full.image.bytes.byteLength); const snapshot = runner.snapshot();
  assert.equal(snapshot.image.bytes, undefined); assert.equal(snapshot.image.byteLength, full.image.bytes.byteLength);
  assert.ok(JSON.stringify(snapshot).length < 5000);
});
test('full JSON byte cap blocks oversized evidence before any provider attempt', async () => {
  const evidence = Array.from({ length: 12 }, (_, i) => ({ id: `test-${i}`, ids: [9, 496], chapters: [1], fact: 'x'.repeat(2000), feat: 'x'.repeat(2000), caveat: 'x'.repeat(2000) }));
  const { runner, calls, cleared } = setup({ evidence }); const result = await runner.run({ match });
  assert.equal(result.status, 'failed'); assert.equal(result.attempts, 0); assert.equal(calls.length, 0); assert.equal(cleared(), true);
});
test('credential owner cannot invoke callback repeatedly to restart pipeline', async () => {
  const { runner, calls } = setup({ withCredential: async cb => { await cb('DUMMY-KEY'); await cb('DUMMY-KEY'); } });
  const result = await runner.run({ match }); assert.equal(result.status, 'failed'); assert.equal(calls.length, 3);
});

test('dispose clears retained result while ordinary cancel preserves completed results', async () => {
  const { runner } = setup(); const result = await runner.run({ match });
  runner.cancel(); assert.ok(runner.snapshot().image);
  runner.dispose(); const snapshot = runner.snapshot();
  assert.equal(snapshot.status, 'disposed'); assert.equal(snapshot.judgment, null);
  assert.equal(snapshot.script, null); assert.equal(snapshot.image, null);
  await assert.rejects(runner.run({ match }), { code: 'TEST_DISPOSED' });
  // Caller-owned copies are independent; the owner must zero its own returned image too.
  assert.ok(result.image.bytes.byteLength);
});
test('dispose during a pending call prevents late result retention', async () => {
  let entered, release; const started = new Promise(r => { entered = r; });
  const { runner } = setup({ fetchImpl: () => { entered(); return new Promise(r => { release = r; }); } });
  const pending = runner.run({ match }); await started; runner.dispose();
  assert.equal((await pending).status, 'disposed');
  release(reply(0)); await new Promise(r => setTimeout(r, 10));
  assert.equal(runner.snapshot().status, 'disposed'); assert.equal(runner.snapshot().judgment, null);
  assert.equal(runner.snapshot().attempts, 1);
});

test('safe error codes and fixed stages survive without arbitrary error contents', async () => {
  const codes = ['CONNECTION_FAILED', 'UPSTREAM_ERROR', 'UNSUPPORTED_EVIDENCE', 'UNSUPPORTED_CLAIM', 'RESPONSE_TOO_LARGE', 'REDIRECT_REJECTED', 'INVALID_CONFIGURATION', 'INVALID_TRANSPORT', 'INVALID_MATCH', 'INVALID_MODE', 'INVALID_EVIDENCE', 'INVALID_JUDGMENT', 'INVALID_SCRIPT', 'MODEL_NOT_CONFIGURED', 'LIVE_UNAVAILABLE'];
  for (const code of [...codes, 'DUMMY-SECRET-UNKNOWN']) {
    const { runner } = setup({ withCredential: async () => { throw Object.assign(new Error('DUMMY-SECRET-MESSAGE'), { code, status: 'DUMMY-SECRET-STATUS', stage: 'DUMMY-SECRET-STAGE' }); } });
    const result = await runner.run({ match });
    assert.deepEqual(result.error, { code: codes.includes(code) ? code : 'TEST_FAILED', stage: 'credential', ...(codes.includes(code) ? {} : {errorName:'Error', origin:'run_boundary'}) });
    assert.ok(!JSON.stringify(result).includes('DUMMY-SECRET'));
  }
});

test('numeric provider status is reported at the failed stage without stale success status', async () => {
  const { runner } = setup({ fetchImpl: async () => Response.json({ error: { message: 'DUMMY-SECRET' } }, { status: 503 }) });
  assert.deepEqual((await runner.run({ match })).error, { code: 'UPSTREAM_ERROR', stage: 'judgment', httpStatus: 503 });
  let calls = 0;
  const later = setup({ fetchImpl: async () => { if (calls++ === 0) return reply(0); throw new Error('DUMMY-SECRET'); } });
  assert.deepEqual((await later.runner.run({ match })).error, { code: 'CONNECTION_FAILED', stage: 'script' });
});

test('unexpected exceptions expose only allowlisted names and static origin', async () => {
 const {runner}=setup({withCredential:()=>{throw Object.assign(new TypeError('DUMMY-SECRET'),{origin:'DUMMY-SECRET'});}});
 const result=await runner.run({match});
 assert.deepEqual(result.error,{code:'TEST_FAILED',stage:'credential',errorName:'TypeError',origin:'run_boundary'});
 assert.ok(!JSON.stringify(result).includes('DUMMY-SECRET'));
});

