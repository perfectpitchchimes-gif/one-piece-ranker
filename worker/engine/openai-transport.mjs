import { BattleError } from './battle.mjs';

export const OPENAI_RESPONSES_URL = 'https://api.openai.com/v1/responses';

// The default local server leaves this factory unused; explicit live startup installs it.
// Callers must have authorized network access and credential use, and
// supply a server-side, request-scoped credential source. There is deliberately
// no global fetch fallback, environment lookup, browser key entry, or key cache.
export function createOpenAITransport({ fetchImpl, getApiKey } = {}) {
  if (typeof fetchImpl !== 'function' || typeof getApiKey !== 'function') {
    throw new BattleError('LIVE_UNAVAILABLE', 'An approved transport and credential source must be configured.', 503);
  }
  return async (payload, signal, options = { redirect: 'error' }) => {
    if (!signal || typeof signal.throwIfAborted !== 'function' || options.redirect !== 'error') {
      throw new BattleError('INVALID_TRANSPORT', 'The analysis transport requires cancellation and redirect protection.', 503);
    }
    signal.throwIfAborted();
    let apiKey;
    try {
      apiKey = await getApiKey(signal);
    } catch {
      signal.throwIfAborted();
      throw new BattleError('CREDENTIAL_UNAVAILABLE', 'The server credential could not be loaded.', 503);
    }
    // Credential lookup may finish after a cancellation or deadline.
    signal.throwIfAborted();
    if (typeof apiKey !== 'string' || !apiKey.length || apiKey.length > 512 || /\s/.test(apiKey)) {
      apiKey = undefined;
      throw new BattleError('CREDENTIAL_UNAVAILABLE', 'A valid server credential must be configured.', 503);
    }
    try {
      return await fetchImpl(OPENAI_RESPONSES_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(payload),
        signal,
        redirect: 'error',
        credentials: 'omit',
        cache: 'no-store',
        referrerPolicy: 'no-referrer'
      });
    } catch {
      signal.throwIfAborted();
      // Do not pass through provider, transport, or credential-bearing errors.
      throw new BattleError('CONNECTION_FAILED', 'Could not reach the analysis service. Try again.', 502);
    } finally {
      // Drop this reference; JavaScript/transport memory cannot be zeroized.
      apiKey = undefined;
    }
  };
}
