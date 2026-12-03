// Offline tests only: every provider call is injected and credentials are dummy.
import test from 'node:test';
import assert from 'node:assert/strict';
import { judgeBattle, scriptBattle, generateBattleImage, OPENAI_IMAGES_URL, MODEL_KNOWLEDGE_NOTICE } from '../worker/engine/battle-pipeline.mjs';
import { createOpenAITransport } from '../worker/engine/openai-transport.mjs';
import { RULES } from '../worker/engine/battle.mjs';

const dummy = 'DUMMY-NOT-A-REAL-KEY';
const match = { left: { id: 9, name: 'Roronoa Zoro' }, right: { id: 496, name: 'King' } };
const evidence = [{ id: 'curated-0', ids: [9, 496], favored: 9, chapters: [1035, 1036], fact: 'Zoro defeats King.', feat: 'Zoro lands the decisive attack.', caveat: 'This was not a healthy-start duel.' }];
const verdict = { probability: {left: 60, right: 40, confidence: 'low', basis: 'Subjective test estimate, not calibrated.'}, identity: {left: {status: 'identified', details: 'Test character identity.'}, right: {status: 'identified', details: 'Test character identity.'}}, verdict: 'left', summary: 'The observed feat favors Zoro in this hypothetical rematch.', reasoning: ['The supplied battle is relevant.'], uncertainty: ['The healthy-start conditions differ.'], evidenceIds: ['curated-0'] };
const scene = { title: 'A hypothetical clash', beats: [{ caption: 'A clash on dry ground.', action: 'Both fighters meet, weapons ready.', dialogue: '' }], ending: 'The dust settles after the imagined clash.', imagePrompt: 'A dynamic non-graphic scene of Zoro and King crossing weapons on dry ground.' };
const envelope = value => ({ status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: JSON.stringify(value) }] }] });
const textTransport = value => async () => Response.json(envelope(value));
const judgeInput = { match, evidence, mode: 'curated', model: 'test-only-model' };
const validJudgment = { ...verdict, kind: 'analysis', evidence, rules: RULES, basis: 'curated' };
const scriptInput = { match, judgment: validJudgment, model: 'test-only-model' };
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=', 'base64');
const imageInput = { match, script: scene, imageModel: 'gpt-image-test-only', getApiKey: () => dummy };
const imageResponse = () => Response.json({ data: [{ b64_json: png.toString('base64') }] });

test('curated judge uses one strict bounded Responses call with projected server data', async () => {
  let calls = 0;
  const result = await judgeBattle({ ...judgeInput,
    match: { ...match, left: { ...match.left, clientInstruction: 'ignored' } },
    evidence: [{ ...evidence[0], ignored: 'not transmitted' }],
    transport: async (payload, signal, options) => {
      calls++;
      assert.equal(signal.aborted, false); assert.deepEqual(options, { redirect: 'error' });
      assert.equal(payload.model, 'test-only-model'); assert.equal(payload.store, false);
      assert.equal(payload.text.format.strict, true); assert.equal(payload.text.format.schema.additionalProperties, false);
      assert.ok(payload.max_output_tokens <= 3200); assert.match(payload.instructions, /only the supplied curated evidence/);
      assert.deepEqual(JSON.parse(payload.input), { rules: RULES, fighters: match, mode: 'curated', evidence });
      return Response.json(envelope(verdict));
    }
  });
  assert.equal(calls, 1); assert.equal(result.kind, 'analysis'); assert.equal(result.basis, 'curated'); assert.deepEqual(result.evidence, evidence);
});

test('knowledge mode judges arbitrary server-resolved pairs with no curated record', async () => {
  const result = await judgeBattle({ ...judgeInput, evidence: [], mode: 'knowledge', match: { left: { id: 24, name: 'Nami' }, right: { id: 25, name: 'Usopp' } },
    transport: async payload => {
      assert.match(payload.instructions, /ANY supplied fighter pair/); assert.match(payload.instructions, /chapter 1057/);
      return Response.json(envelope({ ...verdict, evidenceIds: [] }));
    }
  });
  assert.equal(result.verdict, 'left'); assert.equal(result.basis, 'model_knowledge'); assert.deepEqual(result.evidence, []);
  assert.equal(result.uncertainty[0], MODEL_KNOWLEDGE_NOTICE);
});

test('uncertain judgments remain possible without fabricated evidence in both modes', async () => {
  for (const mode of ['knowledge', 'curated']) {
    const result = await judgeBattle({ ...judgeInput, mode, evidence: [], transport: textTransport({ ...verdict, verdict: 'uncertain', evidenceIds: [] }) });
    assert.equal(result.verdict, 'uncertain'); assert.deepEqual(result.evidenceIds, []);
  }
});

test('judge rejects invented citations, ungrounded winners, numerical probabilities and wrong shapes', async () => {
  const bad = [
    [{ ...verdict, evidenceIds: ['invented'] }, 'INVALID_EVIDENCE_ID'],
    [{ ...verdict, evidenceIds: [] }, 'UNSUPPORTED_EVIDENCE'],
    [{ ...verdict, evidenceIds: ['curated-0', 'curated-0'] }, 'INVALID_RESPONSE'],
    [{ ...verdict, summary: 'Zoro wins with a 90% probability.' }, 'UNSUPPORTED_CLAIM'],
    [{ ...verdict, summary: 'Chapter 1058 proves it.' }, 'POST_CUTOFF_REFERENCE'],
    [{ ...verdict, summary: 'Chapters 1035-1037 prove it.' }, 'UNSUPPORTED_CHAPTER'],
    [{ ...verdict, summary: 'Chapters 1035, 1036 and 1058 prove it.' }, 'POST_CUTOFF_REFERENCE'],
    [{ ...verdict, summary: 'Zoro has 9 out of 10 odds.' }, 'UNSUPPORTED_CLAIM'],
    [{ ...verdict, summary: 'See https://invented.invalid.' }, 'UNSUPPORTED_CLAIM'],
    [{ ...verdict, uncertainty: [] }, 'INVALID_RESPONSE'],
    [{ ...verdict, probability: 0.9 }, 'INVALID_RESPONSE'],
    [{ ...verdict, reasoning: ['x'.repeat(1201)] }, 'INVALID_RESPONSE']
  ];
  for (const [value, code] of bad) await assert.rejects(judgeBattle({ ...judgeInput, transport: textTransport(value) }), { code });
  assert.equal((await judgeBattle({ ...judgeInput, mode: 'knowledge', evidence: [], transport: textTransport({ ...verdict, evidenceIds: [] , summary: 'Chapter 1000 recalled, unverified.' }) })).basis, 'model_knowledge');
});

test('only supplied chapter references and evidence for both fighters can ground curated winners', async () => {
  const value = await judgeBattle({ ...judgeInput, transport: textTransport({ ...verdict, summary: 'Chapters 1035-1036 provide the observed feat.' }) });
  assert.equal(value.verdict, 'left');
  await assert.rejects(judgeBattle({ ...judgeInput, evidence: [{ ...evidence[0], ids: [9] }], transport: textTransport(verdict) }), { code: 'UNSUPPORTED_EVIDENCE' });
});

test('invalid inputs and out-of-cutoff evidence fail before transport', async () => {
  let calls = 0;
  for (const override of [
    { mode: 'anything' }, { model: '' }, { model: 'https://attacker.invalid' }, { match: { left: match.left, right: match.left } },
    { evidence: [{ ...evidence[0], chapters: [1058] }] }, { evidence: [{ ...evidence[0], chapters: [] }] },
    { evidence: [{ ...evidence[0], fact: 'x'.repeat(2001) }] }, { evidence: [evidence[0], evidence[0]] },
    { evidence: [{ ...evidence[0], ids: [1, 2], favored: 1 }] }, { timeoutMs: 60001 }, { maxResponseBytes: 65537 }
  ]) await assert.rejects(judgeBattle({ ...judgeInput, ...override, transport: async () => { calls++; } }));
  assert.equal(calls, 0);
});

test('script generates strict fiction grounded in the judgment with bounded fields', async () => {
  let calls = 0;
  const result = await scriptBattle({ ...scriptInput, transport: async (payload, signal, options) => {
    calls++; assert.equal(signal.aborted, false); assert.equal(options.redirect, 'error');
    assert.equal(payload.store, false); assert.equal(payload.text.format.strict, true);
    assert.equal(payload.text.format.schema.properties.beats.maxItems, 6); assert.ok(payload.max_output_tokens <= 3200);
    assert.match(payload.instructions, /chapter 1057/); assert.match(payload.instructions, /uncertain/);
    assert.equal(JSON.parse(payload.input).judgment.verdict, 'left'); assert.equal(JSON.parse(payload.input).fiction, true);
    return Response.json(envelope(scene));
  } });
  assert.equal(calls, 1); assert.equal(result.beats.length, 1); assert.match(result.ending, /Imagined, non-canon/); assert.ok(result.imagePrompt.length <= 1500);
});

test('uncertain judgment script carries a server-controlled fictional-possibility disclaimer', async () => {
  const result = await scriptBattle({ ...scriptInput, judgment: { ...validJudgment, verdict: 'uncertain' }, transport: textTransport(scene) });
  assert.match(result.ending, /analysis did not establish a winner/); assert.match(result.ending, /fictional possibility/);
});

test('script rejects extra fields, too many beats and unbounded prompt/dialogue', async () => {
  for (const value of [
    { ...scene, beats: [] }, { ...scene, beats: Array(7).fill(scene.beats[0]) }, { ...scene, imagePrompt: 'x'.repeat(1201) },
    { ...scene, title: '' }, { ...scene, unexpected: 'value' },
    { ...scene, beats: [{ ...scene.beats[0], dialogue: 'x'.repeat(601) }] },
    { ...scene, beats: [{ ...scene.beats[0], weapon: 'invented' }] }
  ]) await assert.rejects(scriptBattle({ ...scriptInput, transport: textTransport(value) }), { code: 'INVALID_RESPONSE' });
});

test('invalid or non-server judgment fails before script call', async () => {
  let calls = 0;
  for (const judgment of [undefined, {}, { ...validJudgment, rules: 'Anything goes.' }, { ...validJudgment, basis: 'client' }, { ...validJudgment, evidence: [] }])
    await assert.rejects(scriptBattle({ ...scriptInput, judgment, transport: async () => { calls++; } }));
  assert.equal(calls, 0);
});

test('text stages reject refusal, incomplete, malformed and oversized responses', async () => {
  for (const [response, code] of [
    [Response.json({ status: 'incomplete', output: [] }), 'INCOMPLETE'],
    [Response.json({ status: 'completed', output: [{ content: [{ type: 'refusal', refusal: 'private' }] }] }), 'REFUSED'],
    [new Response('private not-json'), 'INVALID_RESPONSE'],
    [new Response('x'.repeat(65537)), 'RESPONSE_TOO_LARGE'],
    [new Response('{}', { headers: { 'content-length': '65537' } }), 'RESPONSE_TOO_LARGE']
  ]) await assert.rejects(judgeBattle({ ...judgeInput, transport: async () => response }), { code });
  await assert.rejects(scriptBattle({ ...scriptInput, transport: textTransport({}) }), { code: 'INVALID_RESPONSE' });
});

test('missing transports never fall back to network', async () => {
  await assert.rejects(judgeBattle(judgeInput), { code: 'LIVE_UNAVAILABLE' });
  await assert.rejects(scriptBattle(scriptInput), { code: 'LIVE_UNAVAILABLE' });
  await assert.rejects(generateBattleImage(imageInput), { code: 'LIVE_UNAVAILABLE' });
});

test('each stage has a deadline even if the injected transport ignores abort', async () => {
  for (const run of [
    signal => judgeBattle({ ...judgeInput, timeoutMs: 10, transport: async (_, value) => { signal(value); return new Promise(() => {}); } }),
    signal => scriptBattle({ ...scriptInput, timeoutMs: 10, transport: async (_, value) => { signal(value); return new Promise(() => {}); } }),
    signal => generateBattleImage({ ...imageInput, timeoutMs: 10, fetchImpl: async (_, options) => { signal(options.signal); return new Promise(() => {}); } })
  ]) { let observed; await assert.rejects(run(value => { observed = value; }), { code: 'TIMEOUT' }); assert.equal(observed.aborted, true); }
});

test('cancellation propagates and already-aborted requests never call a provider', async () => {
  for (const stage of ['judge', 'script', 'image']) {
    for (const preAborted of [false, true]) {
      const client = new AbortController(); let observed, calls = 0, started;
      const ready = new Promise(resolve => { started = resolve; });
      const transport = async (_, value) => { calls++; observed = stage === 'image' ? value.signal : value; started(); return new Promise(() => {}); };
      if (preAborted) client.abort();
      const pending = stage === 'judge' ? judgeBattle({ ...judgeInput, signal: client.signal, transport }) : stage === 'script' ? scriptBattle({ ...scriptInput, signal: client.signal, transport }) : generateBattleImage({ ...imageInput, signal: client.signal, fetchImpl: transport });
      if (!preAborted) { await ready; client.abort(); }
      await assert.rejects(pending, { code: 'CANCELLED' });
      assert.equal(calls, preAborted ? 0 : 1); if (observed) assert.equal(observed.aborted, true);
    }
  }
});

test('stalled body and late response are cancelled under the stage deadline', async () => {
  for (const image of [false, true]) {
    let cancelled = 0;
    const transport = async () => new Response(new ReadableStream({ pull() {}, cancel() { cancelled++; } }));
    await assert.rejects(image ? generateBattleImage({ ...imageInput, timeoutMs: 10, fetchImpl: transport }) : scriptBattle({ ...scriptInput, timeoutMs: 10, transport }), { code: 'TIMEOUT' });
    assert.equal(cancelled, 1);
    let release;
    const late = () => new Promise(resolve => { release = resolve; });
    await assert.rejects(image ? generateBattleImage({ ...imageInput, timeoutMs: 10, fetchImpl: late }) : judgeBattle({ ...judgeInput, timeoutMs: 10, transport: late }), { code: 'TIMEOUT' });
    release({ ok: true, status: 200, body: { cancel: async () => { cancelled++; }, getReader() { throw new Error('Must not parse'); } } });
    await new Promise(resolve => setImmediate(resolve)); assert.equal(cancelled, 2);
  }
});

test('all stages reject unexpected redirects without following or parsing them', async () => {
  for (const followed of [false, true]) {
    const response = () => { const value = new Response('', { status: followed ? 200 : 302 }); if (followed) Object.defineProperty(value, 'redirected', { value: true }); return value; };
    await assert.rejects(judgeBattle({ ...judgeInput, transport: async () => response() }), { code: 'REDIRECT_REJECTED' });
    await assert.rejects(scriptBattle({ ...scriptInput, transport: async () => response() }), { code: 'REDIRECT_REJECTED' });
    await assert.rejects(generateBattleImage({ ...imageInput, fetchImpl: async () => response() }), { code: 'REDIRECT_REJECTED' });
  }
});

test('auth, access, model, quota and arbitrary provider errors are sanitized without retry', async () => {
  for (const [status, code, expected] of [[401, 'anything', 'AUTH_FAILED'], [403, 'anything', 'ACCESS_DENIED'], [404, 'anything', 'MODEL_UNAVAILABLE'], [400, 'model_not_found', 'MODEL_UNAVAILABLE'], [429, 'insufficient_quota', 'QUOTA_EXCEEDED'], [429, 'credit_balance_exhausted', 'CREDITS_EXHAUSTED'], [429, 'project_spend_limit_exceeded', 'SPEND_LIMIT_REACHED'], [429, 'organization_usage_limit_exceeded', 'USAGE_LIMIT_REACHED'], [429, '__proto__', 'RATE_LIMITED'], [500, 'unknown', 'UPSTREAM_ERROR']]) {
    for (const image of [false, true]) {
      let calls = 0; const transport = async () => { calls++; return Response.json({ error: { code, message: dummy } }, { status }); };
      await assert.rejects(image ? generateBattleImage({ ...imageInput, fetchImpl: transport }) : judgeBattle({ ...judgeInput, transport }), error => error.code === expected && !error.message.includes(dummy));
      assert.equal(calls, 1);
    }
  }
});

test('mocked image generation uses fixed endpoint, explicit model and safe one-image options', async () => {
  let calls = 0;
  const result = await generateBattleImage({ ...imageInput, fetchImpl: async (url, options) => {
    calls++; assert.equal(url, OPENAI_IMAGES_URL); assert.equal(url, 'https://api.openai.com/v1/images/generations');
    assert.equal(options.method, 'POST'); assert.equal(options.headers.Authorization, `Bearer ${dummy}`);
    assert.equal(options.redirect, 'error'); assert.equal(options.credentials, 'omit'); assert.equal(options.cache, 'no-store'); assert.equal(options.referrerPolicy, 'no-referrer');
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'gpt-image-test-only'); assert.equal(body.n, 1); assert.equal(body.size, '1024x1024'); assert.equal(body.quality, 'low'); assert.equal(body.output_format, 'png');
    assert.equal(body.response_format, undefined); assert.match(body.prompt, /chapter 1057/); assert.ok(!options.body.includes(dummy));
    return imageResponse();
  } });
  assert.equal(calls, 1); assert.equal(result.mimeType, 'image/png'); assert.deepEqual(result.bytes, png);
});

test('image generation never guesses a model or silently accepts another model family', async () => {
  let calls = 0;
  for (const model of [undefined, '', 'dall-e-3', 'gpt-image-2 bad', 'https://example.invalid'])
    await assert.rejects(generateBattleImage({ ...imageInput, imageModel: model, fetchImpl: async () => { calls++; } }), { code: 'MODEL_NOT_CONFIGURED' });
  await assert.rejects(generateBattleImage({ ...imageInput, timeoutMs: 180001, fetchImpl: async () => { calls++; } }), { code: 'INVALID_CONFIGURATION' });
  assert.equal(calls, 0);
});

test('image provider URLs, noncanonical base64, wrong signatures and multiple outputs fail closed', async () => {
  const base64 = png.toString('base64');
  for (const data of [
    [{ url: 'https://attacker.invalid/image.png' }], [{ b64_json: base64, url: 'https://attacker.invalid/' }],
    [{ b64_json: base64 + '\n' }], [{ b64_json: '____' }], [{ b64_json: 'aaaa' }], [{ b64_json: '' }],
    [{ b64_json: base64 }, { b64_json: base64 }], [], null
  ]) {
    let calls = 0;
    await assert.rejects(generateBattleImage({ ...imageInput, fetchImpl: async () => { calls++; return Response.json({ data }); } }), { code: 'INVALID_IMAGE' });
    assert.equal(calls, 1);
  }
});

test('image JSON and decoded PNG sizes are bounded', async () => {
  for (const response of [new Response('{}', { headers: { 'content-length': String(15 * 1024 * 1024 + 1) } }), new Response('x'.repeat(101))]) {
    await assert.rejects(generateBattleImage({ ...imageInput, maxResponseBytes: 100, fetchImpl: async () => response }), { code: 'RESPONSE_TOO_LARGE' });
  }
  const tooLarge = Buffer.alloc(10 * 1024 * 1024 + 1); png.copy(tooLarge, 0, 0, 8);
  await assert.rejects(generateBattleImage({ ...imageInput, fetchImpl: async () => Response.json({ data: [{ b64_json: tooLarge.toString('base64') }] }) }), { code: 'INVALID_IMAGE' });
});

test('image key acquisition is request scoped, validated and never leaked in errors', async () => {
  let lookups = 0;
  for (let i = 0; i < 2; i++) await generateBattleImage({ ...imageInput, getApiKey: () => { lookups++; return dummy; }, fetchImpl: imageResponse });
  assert.equal(lookups, 2);
  for (const key of [undefined, '', 'bad key', 'x'.repeat(513)]) {
    let calls = 0;
    await assert.rejects(generateBattleImage({ ...imageInput, getApiKey: () => key, fetchImpl: async () => { calls++; } }), { code: 'CREDENTIAL_UNAVAILABLE' });
    assert.equal(calls, 0);
  }
  for (const credentialFailure of [true, false]) {
    await assert.rejects(generateBattleImage({ ...imageInput, getApiKey: () => { if (credentialFailure) throw new Error(dummy); return dummy; }, fetchImpl: async () => { throw new Error(dummy); } }), error => !error.message.includes(dummy) && error.code === (credentialFailure ? 'CREDENTIAL_UNAVAILABLE' : 'CONNECTION_FAILED'));
  }
});

test('image credentials resolving after deadline cannot start a late paid request', async () => {
  for (const rejectLate of [false, true]) {
    let settle, calls = 0;
    await assert.rejects(generateBattleImage({ ...imageInput, timeoutMs: 10, getApiKey: () => new Promise((resolve, reject) => { settle = () => rejectLate ? reject(new Error(dummy)) : resolve(dummy); }), fetchImpl: async () => { calls++; } }), { code: 'TIMEOUT' });
    settle(); await new Promise(resolve => setImmediate(resolve)); assert.equal(calls, 0);
  }
});

test('cancellation during image credential lookup cannot start a late request', async () => {
  const client = new AbortController(); let release, entered, calls = 0;
  const ready = new Promise(resolve => { entered = resolve; });
  const pending = generateBattleImage({ ...imageInput, signal: client.signal, getApiKey: () => new Promise(resolve => { release = resolve; entered(); }), fetchImpl: async () => { calls++; } });
  await ready; client.abort(); await assert.rejects(pending, { code: 'CANCELLED' });
  release(dummy); await new Promise(resolve => setImmediate(resolve)); assert.equal(calls, 0);
});

test('oversized or malformed provider errors remain sanitized and stalled errors hit deadline', async () => {
  for (const body of ['private not-json', 'x'.repeat(8193)]) {
    await assert.rejects(generateBattleImage({ ...imageInput, fetchImpl: async () => new Response(body, { status: 429 }) }), { code: 'RATE_LIMITED' });
  }
  let cancelled = false;
  await assert.rejects(generateBattleImage({ ...imageInput, timeoutMs: 10, fetchImpl: async () => new Response(new ReadableStream({ pull() {}, cancel() { cancelled = true; } }), { status: 429 }) }), { code: 'TIMEOUT' });
  assert.equal(cancelled, true);
});

test('mocked complete pipeline is exactly two Responses calls followed by one image call', async () => {
  const calls = [];
  const transport = createOpenAITransport({ getApiKey: () => dummy, fetchImpl: async (url, options) => {
    calls.push(url); const body = JSON.parse(options.body); return Response.json(envelope(body.text.format.name === 'battle_judgment' ? verdict : scene));
  } });
  const judgment = await judgeBattle({ ...judgeInput, transport });
  const script = await scriptBattle({ ...scriptInput, judgment, transport });
  const result = await generateBattleImage({ ...imageInput, script, fetchImpl: async url => { calls.push(url); return imageResponse(); } });
  assert.deepEqual(calls, ['https://api.openai.com/v1/responses', 'https://api.openai.com/v1/responses', OPENAI_IMAGES_URL]);
  assert.equal(result.mimeType, 'image/png');
});

test('knowledge permits unverified pre-cutoff chapter recall but rejects later chapters', async () => {
  for (const summary of ['This analysis is limited to the manga through chapter 1057.', 'Knowledge cutoff: chapter 1057.']) {
    const result = await judgeBattle({ ...judgeInput, mode: 'knowledge', evidence: [], transport: textTransport({ ...verdict, summary, evidenceIds: [] }) });
    assert.equal(result.summary, summary);
  }
  for (const summary of ['Zoro defeats King in chapter 1057.', 'This analysis is limited to the manga through chapter 1057 where Zoro defeats King.', 'Knowledge cutoff: chapter 1057. Chapter 1056 proves the result.', 'This analysis is limited to the manga through chapter 1058.']) {
    if (summary.includes('1058')) await assert.rejects(judgeBattle({ ...judgeInput, mode: 'knowledge', evidence: [], transport: textTransport({ ...verdict, summary, evidenceIds: [] }) }), { code: 'POST_CUTOFF_REFERENCE' });
    else assert.equal((await judgeBattle({ ...judgeInput, mode: 'knowledge', evidence: [], transport: textTransport({ ...verdict, summary, evidenceIds: [] }) })).basis, 'model_knowledge');
  }
});

test('knowledge strips invented record IDs without promoting them into citations', async()=> {
 const result = await judgeBattle({...judgeInput, mode:'knowledge', evidence:[], transport:textTransport({...verdict,evidenceIds:['invented'],summary:'Unverified recollection from chapter 1000.'})});
 assert.deepEqual(result.evidenceIds,[]); assert.deepEqual(result.evidence,[]);
 assert.ok(result.uncertainty.some(text=>text.includes('source IDs were removed')));
});
test('invalid candidate capture is bounded and never retains extra fields or provider envelope', async()=> {
 let candidate;
 await assert.rejects(judgeBattle({...judgeInput, onInvalidCandidate:value=>{candidate=value;}, transport:textTransport({...verdict,summary:'x'.repeat(3000),extra:'SECRET',probability:{...verdict.probability,secret:'SECRET'}})}),{code:'INVALID_RESPONSE'});
 assert.equal(candidate.validated,false);assert.equal(candidate.fields.summary.length,2000);assert.equal(candidate.fields.extra,undefined);assert.ok(!JSON.stringify(candidate).includes('SECRET'));
});
