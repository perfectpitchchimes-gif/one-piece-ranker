import { Buffer } from 'buffer';
// OFF by default. No environment reads, default network transport, or credential persistence.
import { judgeBattle, scriptBattle, generateBattleImage, OPENAI_IMAGES_URL } from './battle-pipeline.mjs';
const RESPONSES = 'https://api.openai.com/v1/responses';
const TEXT_BYTES = 32768, IMAGE_BYTES = 16384, TOKEN_OVERHEAD = 4096;
const fail = code => Object.assign(new Error(code), { code });
const positive = n => Number.isFinite(n) && n > 0;
const copy = value => structuredClone(value);
const safeCodes = ['UNAPPROVED_MATCH', 'REQUEST_TOO_LARGE', 'CREDENTIAL_UNAVAILABLE', 'INCOMPLETE', 'AUTH_FAILED', 'ACCESS_DENIED', 'MODEL_UNAVAILABLE', 'RATE_LIMITED', 'QUOTA_EXCEEDED', 'CREDITS_EXHAUSTED', 'SPEND_LIMIT_REACHED', 'USAGE_LIMIT_REACHED', 'TIMEOUT', 'INVALID_RESPONSE', 'INVALID_IMAGE', 'REFUSED', 'CONNECTION_FAILED', 'UPSTREAM_ERROR', 'UNSUPPORTED_EVIDENCE', 'INVALID_EVIDENCE_ID', 'UNSUPPORTED_CHAPTER', 'POST_CUTOFF_REFERENCE', 'UNSUPPORTED_CLAIM', 'RESPONSE_TOO_LARGE', 'REDIRECT_REJECTED', 'INVALID_CONFIGURATION', 'INVALID_TRANSPORT', 'INVALID_MATCH', 'INVALID_MODE', 'INVALID_EVIDENCE', 'INVALID_JUDGMENT', 'INVALID_SCRIPT', 'MODEL_NOT_CONFIGURED', 'LIVE_UNAVAILABLE', 'CANCELLED', 'REQUEST_REJECTED', 'CREDENTIAL_CALLBACK_ALREADY_USED'];

// Reviewed prices are trusted server configuration, never a browser-supplied estimate.
// Bounds count every UTF-8 JSON byte as a token plus protocol overhead, not a tokenizer estimate.
export function singleBattleBudget({ approval, reviewedPrices } = {}) {
  if (!approval) throw fail('TEST_DISABLED');
  const a = copy(approval), p = copy(reviewedPrices);
  if (a.approved !== true || a.currency !== 'USD' || !positive(a.maxTotalUSD) ||
      !/^[a-zA-Z0-9._:-]{1,100}$/.test(a.textModel ?? '') || !/^gpt-image-[a-zA-Z0-9._-]{1,100}$/.test(a.imageModel ?? '') ||
      !Array.isArray(a.rosterIds) || a.rosterIds.length !== 2 || a.rosterIds.some(id => !Number.isSafeInteger(id) || id < 0) || a.rosterIds[0] === a.rosterIds[1]) throw fail('INVALID_APPROVAL');
  for (const [key, maximum] of [['textTimeoutMs', 60000], ['imageTimeoutMs', 180000], ['runTimeoutMs', 310000]]) {
    if (a[key] !== undefined && (!Number.isInteger(a[key]) || a[key] < 1 || a[key] > maximum)) throw fail('INVALID_APPROVAL');
  }
  if (a.textOutputTokens !== undefined && (!Array.isArray(a.textOutputTokens) || a.textOutputTokens.length !== 2 || a.textOutputTokens.some(value => !Number.isInteger(value) || value < 1 || value > 20000))) throw fail('INVALID_APPROVAL');
  if (a.layout !== undefined && a.layout !== 'dynamic-spread') throw fail('INVALID_APPROVAL');
  if (a.imageSize !== undefined && !['1024x1024', '1536x1024'].includes(a.imageSize)) throw fail('INVALID_APPROVAL');
  if (a.panelCount !== undefined && a.panelCount !== 4) throw fail('INVALID_APPROVAL');
  if (a.imageComplexity !== undefined && a.imageComplexity !== 'high') throw fail('INVALID_APPROVAL');
  if (a.imageQuality !== undefined && !['low','medium','high'].includes(a.imageQuality)) throw fail('INVALID_APPROVAL');
  if (a.reasoningEffort !== undefined && !['none', 'minimal', 'low', 'medium', 'high'].includes(a.reasoningEffort)) throw fail('INVALID_APPROVAL');
  if (!p || p.currency !== 'USD' || p.textModel !== a.textModel || p.imageModel !== a.imageModel ||
      !p.reviewedAt || !p.source || !positive(p.textInputPerMillionUSD) || !positive(p.textOutputPerMillionUSD) ||
      !positive(p.imageTextInputPerMillionUSD) || !(positive(p.imageOutputEstimateUSD ?? p.imageLow1024OutputUSD) || positive(p.imageOutputTokenAllowance) && positive(p.imageOutputPerMillionUSD))) throw fail('INVALID_REVIEWED_PRICES');
  const outputEstimate = positive(p.imageOutputTokenAllowance) && positive(p.imageOutputPerMillionUSD) ? p.imageOutputTokenAllowance * p.imageOutputPerMillionUSD / 1e6 : (p.imageOutputEstimateUSD ?? p.imageLow1024OutputUSD);
  const stageBoundsUSD = (a.textOutputTokens || [2000, 3200]).map(tokens => ((TEXT_BYTES + TOKEN_OVERHEAD) * p.textInputPerMillionUSD + tokens * p.textOutputPerMillionUSD) / 1e6);
  stageBoundsUSD.push((IMAGE_BYTES + TOKEN_OVERHEAD) * p.imageTextInputPerMillionUSD / 1e6 + outputEstimate);
  const estimatedCeilingUSD = stageBoundsUSD.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(estimatedCeilingUSD) || estimatedCeilingUSD > a.maxTotalUSD) throw fail('BUDGET_EXCEEDED');
  // Image prices are estimates; the provider offers no enforced dollar/output-token cap.
  // This is a conservative forecast gate, not a guarantee about the final invoice.
  return { currency: 'USD', estimateOnly: true, estimatedCeilingUSD, stageBoundsUSD, textRequestMaxBytes: TEXT_BYTES, imageRequestMaxBytes: IMAGE_BYTES };
}

export function createSingleBattleTest({ approval, reviewedPrices, withCredential, fetchImpl, evidence = [], evidenceMode = 'curated' } = {}) {
  // Absence is a valid disabled configuration; malformed supplied configuration fails startup.
  const contract = approval ? copy(approval) : null;
  if (!['curated', 'knowledge'].includes(evidenceMode)) throw fail('INVALID_EVIDENCE_MODE');
  const fixedEvidence = copy(evidence);
  const budget = contract ? singleBattleBudget({ approval: contract, reviewedPrices }) : null;
  if (contract && (typeof withCredential !== 'function' || typeof fetchImpl !== 'function')) throw fail('TRANSPORT_NOT_CONFIGURED');
  let used = false, disposed = false, controller, state = { status: contract ? 'ready' : 'disabled', attempts: 0, judgment: null, script: null, image: null, error: null, budget, usage: {}, unvalidatedCandidates: {} };
  const snapshot = () => copy({ ...state, image: state.image ? { mimeType: state.image.mimeType, byteLength: state.image.bytes.byteLength } : null });
  function cancel() { controller?.abort(); }
  function dispose() {
    disposed = true; used = true;
    controller?.abort();
    state.image?.bytes?.fill(0);
    state.judgment = null; state.script = null; state.image = null;
    state.status = 'disposed'; state.error = null; state.usage = {}; state.unvalidatedCandidates = {};
  }
  async function run({ match, signal } = {}) {
    if (disposed) throw fail('TEST_DISPOSED');
    if (!contract) throw fail('TEST_DISABLED');
    if (used) throw fail('TEST_ALREADY_USED');
    used = true;
    controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener('abort', abort, { once: true });
    if (signal?.aborted) abort();
    const timer = setTimeout(abort, contract.runTimeoutMs || 190000);
    state.status = 'running';
    let credential, callbackUsed = false, scopeActive = true;
    let failureStage = 'validation', httpStatus, callbackFailure;
    const enterStage = stage => { failureStage = stage; httpStatus = undefined; };
    const checked = () => { if (disposed || !scopeActive || controller.signal.aborted) throw fail('CANCELLED'); };
    const send = async (url, init) => {
      checked();
      const stage = state.attempts;
      if (stage >= 3 || url !== (stage < 2 ? RESPONSES : OPENAI_IMAGES_URL) || init.method !== 'POST' || init.redirect !== 'error') throw fail('REQUEST_REJECTED');
      const body = init.body;
      if (typeof body !== 'string' || Buffer.byteLength(body) > (stage < 2 ? TEXT_BYTES : IMAGE_BYTES)) throw fail('REQUEST_TOO_LARGE');
      const payload = JSON.parse(body);
      if (stage < 2) {
        const keys = ['model', 'store', 'max_output_tokens', 'instructions', 'input', 'text', 'reasoning'];
        if (Object.keys(payload).some(k => !keys.includes(k)) || payload.model !== contract.textModel || payload.store !== false || payload.max_output_tokens !== (contract.textOutputTokens || [2000, 3200])[stage] || JSON.stringify(payload.reasoning) !== JSON.stringify(contract.reasoningEffort ? { effort: contract.reasoningEffort } : undefined)) throw fail('REQUEST_REJECTED');
      } else if (Object.keys(payload).some(k => !['model', 'n', 'size', 'quality', 'output_format', 'prompt', 'complexity'].includes(k)) || payload.model !== contract.imageModel || payload.n !== 1 || payload.size !== (contract.imageSize || '1024x1024') || payload.quality !== (contract.imageQuality || 'low') || payload.output_format !== 'png' || payload.complexity !== contract.imageComplexity) throw fail('REQUEST_REJECTED');
      state.attempts++;
      const response = await fetchImpl(url, { ...init, credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer' });
      if (Number.isInteger(response?.status) && response.status >= 100 && response.status <= 599) httpStatus = response.status;
      return response;
    };
    let abortListener;
    try {
      checked();
      // Match must already be resolved against server-owned roster data by the owner.
      if (match?.left?.id !== contract.rosterIds[0] || match?.right?.id !== contract.rosterIds[1]) throw fail('UNAPPROVED_MATCH');
      const fixedMatch = copy(match);
      const aborted = new Promise((_, reject) => {
        abortListener = () => reject(fail('CANCELLED'));
        controller.signal.addEventListener('abort', abortListener, { once: true });
        if (controller.signal.aborted) abortListener();
      });
      const work = Promise.resolve().then(() => {
        checked();
        enterStage('credential');
        return withCredential(async key => {
          if (callbackUsed) throw fail('CREDENTIAL_CALLBACK_ALREADY_USED');
          callbackUsed = true;
          checked();
          credential = key; key = undefined;
          try {
            if (typeof credential !== 'string' || !credential.length || credential.length > 512 || /\s/.test(credential)) throw fail('CREDENTIAL_UNAVAILABLE');
            const transport = (payload, signal) => send(RESPONSES, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${credential}` }, body: JSON.stringify({ ...payload, ...(contract.reasoningEffort ? { reasoning: { effort: contract.reasoningEffort } } : {}) }), signal, redirect: 'error' });
            const captureCandidate = stage => candidate => { checked(); state.unvalidatedCandidates[stage] = copy(candidate); };
            const captureUsage = stage => usage => { checked(); state.usage[stage] = copy(usage); };
            enterStage('judgment');
            const judgment = await judgeBattle({ timeoutMs: contract.textTimeoutMs, onUsage: captureUsage('judgment'), onInvalidCandidate: captureCandidate('judgment'), match: fixedMatch, maxOutputTokens: contract.textOutputTokens?.[0], mode: evidenceMode, evidence: fixedEvidence, model: contract.textModel, transport, signal: controller.signal });
            checked(); state.judgment = judgment;
            enterStage('script');
            const script = await scriptBattle({ timeoutMs: contract.textTimeoutMs, onUsage: captureUsage('script'), onInvalidCandidate: captureCandidate('script'), match: fixedMatch, judgment, maxOutputTokens: contract.textOutputTokens?.[1], model: contract.textModel, transport, signal: controller.signal, panelCount: contract.panelCount || 1, layout: contract.layout });
            checked(); state.script = script;
            enterStage('image');
            const image = await generateBattleImage({ timeoutMs: contract.imageTimeoutMs, onUsage: captureUsage('image'), match: fixedMatch, script, imageModel: contract.imageModel, panelCount: contract.panelCount || 1, layout: contract.layout, imageSize: contract.imageSize || '1024x1024', quality: contract.imageQuality || 'low', complexity: contract.imageComplexity, fetchImpl: send, getApiKey: () => { checked(); return credential; }, signal: controller.signal });
            checked(); state.image = image;
          } catch (error) {
            callbackFailure = {
              code: safeCodes.includes(error?.code) ? error.code : 'TEST_FAILED',
              errorName: ['TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'Error'].includes(error?.errorName || error?.name) ? (error.errorName || error.name) : 'UnknownError',
              origin: ['judgment_validation', 'judgment_finalize'].includes(error?.origin) ? error.origin : 'credential_callback'
            };
            throw error;
          } finally { credential = undefined; }
        }, { signal: controller.signal });
      });
      await Promise.race([work, aborted]);
      checked();
      if (!state.image || !callbackUsed) throw fail('INCOMPLETE');
      state.status = 'completed';
    } catch (error) {
      if (callbackFailure) error = callbackFailure;
      state.status = disposed ? 'disposed' : controller.signal.aborted ? 'cancelled' : 'failed';
      // Do not expose arbitrary transport errors, request bodies, or key-bearing stack traces.

      state.error = disposed ? null : { code: controller.signal.aborted ? 'CANCELLED' : safeCodes.includes(error?.code) ? error.code : 'TEST_FAILED', stage: failureStage, ...(httpStatus === undefined ? {} : { httpStatus }) };
      if (state.error?.code === 'TEST_FAILED') {
        state.error.errorName = ['TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'Error'].includes(error?.errorName || error?.name) ? (error.errorName || error.name) : 'UnknownError';
        state.error.origin = ['judgment_validation', 'judgment_finalize', 'credential_callback'].includes(error?.origin) ? error.origin : 'run_boundary';
      }
    } finally {
      scopeActive = false; credential = undefined;
      clearTimeout(timer); signal?.removeEventListener('abort', abort);
      if (abortListener) controller.signal.removeEventListener('abort', abortListener);
    }
    return copy(state);
  }
  return Object.freeze({ run, cancel, dispose, snapshot });
}
