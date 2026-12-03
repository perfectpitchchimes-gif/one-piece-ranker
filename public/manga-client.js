(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const options = { credentials: 'same-origin', cache: 'no-store', redirect: 'error' };
  let config = null, result = null, runUsed = false, busy = false, checking = false, timer = null, ended = false, panel = 0, focus = false, imageLoaded = false;
  const say = (badge, message) => { $('state-badge').textContent = badge; $('manga-status').textContent = message; };
  const money = value => typeof value === 'number' && Number.isFinite(value) ? '$' + value.toFixed(2) + ' USD' : 'Not configured';
  function controls() {
    $('generate').disabled = busy || ended || runUsed || !config?.test?.enabled || config.state !== 'received';
    $('clear').disabled = ended || !config?.nonce;
    $('refresh').disabled = checking || ended;
    $('result-export').hidden = ended || !result;
    $('key-link').hidden = ended || !config?.test?.enabled || config.state !== 'ready';
  }
  function resetResult(message) {
    result = null; imageLoaded = false; focus = false; panel = 0;
    $('result-json').textContent = ''; $('result-export').open = false;
    $('image-frame').hidden = true; $('manga-image').removeAttribute('src');
    $('empty-page').hidden = false; $('beats').replaceChildren();
    $('ending').textContent = ''; $('ending').hidden = true;
    $('judgment-text').textContent = ''; $('judgment').hidden = true;
    $('focus-mode').disabled = true; $('reader-title').textContent = 'Session ended.';
    showView(); $('image-note').textContent = message; controls();
  }
  function showConfig() {
    const test = config.test || {};
    $('match-title').textContent = test.match || 'Manga page';
    $('text-model').textContent = test.textModel || 'Not configured';
    $('image-model').textContent = test.imageModel || 'Not configured';
    $('budget').textContent = money(test.maxTotalUSD);
    $('estimate').textContent = money(test.estimatedCeilingUSD);
  }
  function renderState() {
    controls();
    if (ended) return;
    const state = result?.status;
    if (state === 'completed') { say('COMPLETED', 'Generation completed. ' + (result.imageAvailable ? 'Your manga page is ready below. ' : 'No artwork was returned. ') + 'API attempts: ' + result.attempts + '.'); return; }
    if (['failed', 'cancelled'].includes(state)) { say('ERROR', 'Generation ' + state + (result.error?.code ? ' (' + result.error.code + ')' : '') + '. Earlier results are shown below. No retry will be made.'); return; }
    if (state === 'running' || busy || ['running', 'starting-test'].includes(config?.state)) { say('GENERATING', result?.script ? 'Drawing all four panels in one image request. This can take a few minutes.' : 'Generating the battle judgment and sequential story, then one manga page. No retries.'); return; }
    if (!config?.test?.enabled) { say('AWAITING APPROVAL', 'Generation is not enabled. A specific model and spending approval must be configured before this page can run. Nothing has been generated.'); return; }
    if (config.state === 'ready') say('AWAITING KEY', 'The run is approved. Use protected key entry, then return here and check the session. Nothing has been generated.');
    else if (config.state === 'received' && runUsed) say('OUTCOME UNCERTAIN', 'A generation request has already been attempted. No retry is allowed. Check the session for its final result.');
    else if (config.state === 'received') say('READY TO GENERATE', 'Key received by the protected session. Select Generate to run once using the approved estimated budget. The amount is not a provider-enforced dollar cap.');
    else if (['closed', 'expired', 'used', 'completed', 'failed'].includes(config.state)) { runUsed = true; controls(); say('SESSION ENDED', 'This one-use session has ended. No new generation will run. Any available result is shown below.'); }
    else say('EMPTY SESSION', 'No active generation is available. Nothing has been generated.');
  }
  function renderResult() {
    if (!result) return;
    $('result-json').textContent = JSON.stringify(result, null, 2);
    if (result.status !== 'ready' && result.status !== 'disabled') runUsed = true;
    if (result.script) {
      $('reader-title').textContent = result.script.title || 'Your manga page';
      $('beats').replaceChildren();
      (result.script.beats || []).forEach((beat, index) => {
        const li = document.createElement('li'), number = document.createElement('span'), content = document.createElement('div'), heading = document.createElement('h4'), action = document.createElement('p');
        number.textContent = String(index + 1).padStart(2, '0'); heading.textContent = beat.caption; action.textContent = beat.action;
        content.append(heading, action);
        if (beat.dialogue) { const dialogue = document.createElement('p'); dialogue.className = 'dialogue'; dialogue.textContent = beat.dialogue; content.append(dialogue); }
        li.append(number, content); $('beats').append(li);
      });
      $('ending').textContent = result.script.ending || ''; $('ending').hidden = !result.script.ending;
    }
    if (result.judgment) { $('judgment').hidden = false; $('judgment-text').textContent = [result.judgment.summary, ...(result.judgment.reasoning || []), ...(result.judgment.uncertainty || [])].filter(Boolean).join('\n\n'); }
    if (result.imageAvailable && !$('manga-image').getAttribute('src')) { $('manga-image').src = '/key-entry/image'; $('image-note').textContent = 'Loading generated artwork…'; }
    renderState();
  }
  function schedule() { clearTimeout(timer); if (!ended && (busy || result?.status === 'running' || config?.state === 'running')) timer = setTimeout(check, 2500); }
  async function check() {
    if (checking || ended) return;
    checking = true; controls();
    try {
      const response = await fetch('/key-entry/config', options);
      if (!response.ok) throw new Error('Session unavailable');
      const nextConfig = await response.json(); if (ended) return; config = nextConfig; showConfig();
      if (['running', 'starting-test', 'completed', 'failed'].includes(config.state)) runUsed = true;
      const responseResult = await fetch('/key-entry/result', options);
      if (responseResult.ok) { const nextResult = await responseResult.json(); if (ended) return; result = nextResult; renderResult(); }
      else if (responseResult.status !== 404) throw new Error('Result unavailable');
      else if (!ended && ['expired', 'closed', 'failed'].includes(config.state)) {
        ended = true; busy = false; runUsed = true; clearTimeout(timer);
        resetResult('The server session has ended. Its result and artwork are no longer available.');
        say('SESSION ENDED', 'This session expired or was cleared. Its results are no longer available. No new generation will run.');
      }
      renderState();
    } catch { if (ended) return; $('generate').disabled = true; say('UNAVAILABLE', 'The session could not be checked. No generation was started by this check. Use Check session to read its current state; do not repeat an interrupted run.'); }
    finally { checking = false; $('refresh').disabled = ended; schedule(); }
  }
  $('generate').addEventListener('click', async () => {
    if (busy || ended || runUsed || !config?.test?.enabled || config.state !== 'received') return;
    runUsed = true; busy = true; renderState(); schedule();
    try {
      const response = await fetch('/key-entry/run', { ...options, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Handoff-Nonce': config.nonce }, body: '{}' });
      if (ended) return;
      if (!response.ok) throw new Error('Run unavailable');
      const nextResult = await response.json();
      if (ended) return;
      result = nextResult; busy = false; renderResult();
    } catch { if (!ended) { busy = false; say('OUTCOME UNCERTAIN', 'The generation request was interrupted or rejected. Charges and completion may be uncertain. No retry will be made. Check session to read the result.'); } }
    finally { busy = false; controls(); schedule(); }
  });
  $('refresh').addEventListener('click', check);
  $('clear').addEventListener('click', async () => {
    if (ended || !config?.nonce || !window.confirm('End this one-use session and clear its key and generated results? This cannot be undone.')) return;
    ended = true; clearTimeout(timer); controls();
    try {
      const response = await fetch('/key-entry/clear', { ...options, method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Handoff-Nonce': config.nonce }, body: '{}' });
      if (!response.ok) throw new Error('Clear unavailable');
      config = null; resetResult('Session cleared. No generated artwork is retained here.'); say('SESSION ENDED', 'Session and results cleared. No new generation will run.');
    } catch { say('CLEAR UNCONFIRMED', 'Session clearing could not be confirmed. Do not submit another key or run. Return to the protected entry page to check the session.'); }
  });
  function showView() {
    $('image-frame').classList.toggle('focus', focus); $('image-frame').dataset.panel = String(panel);
    $('page-mode').setAttribute('aria-pressed', String(!focus)); $('focus-mode').setAttribute('aria-pressed', String(focus)); $('panel-nav').hidden = !focus;
    $('panel-counter').textContent = 'Panel ' + (panel + 1) + ' of 4'; $('previous').disabled = panel === 0; $('next').disabled = panel === 3;
    [...$('beats').children].forEach((li, index) => li.classList.toggle('current', focus && panel === index));
    if (imageLoaded) $('image-note').textContent = focus ? 'Panel focus crops the same generated page into quadrants. Panel borders may not align exactly.' : 'One generated image, four sequential panels. Imagined, non-canon artwork.';
  }
  $('page-mode').addEventListener('click', () => { focus = false; showView(); });
  $('focus-mode').addEventListener('click', () => { if (imageLoaded) { focus = true; showView(); } });
  $('previous').addEventListener('click', () => { panel = Math.max(0, panel - 1); showView(); });
  $('next').addEventListener('click', () => { panel = Math.min(3, panel + 1); showView(); });
  $('manga-image').addEventListener('load', () => { if (ended || !result?.imageAvailable) return; imageLoaded = true; $('empty-page').hidden = true; $('image-frame').hidden = false; $('focus-mode').disabled = result?.script?.beats?.length !== 4; showView(); });
  $('manga-image').addEventListener('error', () => { if (ended) return; $('image-note').textContent = 'The generated image could not be loaded. The script is preserved. No generation retry has been made.'; });
  window.addEventListener('pagehide', () => clearTimeout(timer));
  check();
})();
