import { Buffer } from 'buffer';
// Model-facing copies only. Never change stored analysis, story, canonical facts,
// outcome or uncertainty to make a paid request fit its existing byte ceiling.
import { BattleError } from './battle.mjs';

// Leave room for the runner's optional reasoning setting. The runner remains the
// authority for its unchanged 32768-byte text / 16384-byte image limits.
const TEXT_BYTES = 32768 - 128;
const IMAGE_BYTES = 16384;
const bytes = value => Buffer.byteLength(JSON.stringify(value));
const tooLarge = () => new BattleError('REQUEST_TOO_LARGE', 'The complete character facts and outcome constraints exceed the generation request limit. No request was sent.');

export function fitScriptPayload(payload) {
  if (bytes(payload) <= TEXT_BYTES) return payload;
  const input = JSON.parse(payload.input);
  // These descriptive fields repeat grounding.facts. Keep every fact (including
  // its status, cutoff and source IDs) and all source identities/review statuses.
  for (const [side, fighter] of Object.entries(input.fighters)) {
    if (!fighter.grounding) continue;
    const { id, name, grounding } = fighter;
    input.fighters[side] = { id, name, grounding: { ...grounding,
      sources: grounding.sources.map(({ id, title, kind, reviewStatus }) => ({ id, title, kind, reviewStatus }))
    } };
    // Source-backed identity details are already present in the fact whitelist.
    input.judgment.identity[side] = { status: input.judgment.identity[side].status };
  }
  // Rules are already supplied at the top level; source provenance is available
  // in the validated result, not needed again in each cited evidence record.
  delete input.judgment.rules;
  input.judgment.evidence = input.judgment.evidence.map(({ sources, ...record }) => record);
  let projected = { ...payload, input: JSON.stringify(input) };
  if (bytes(projected) <= TEXT_BYTES) return projected;

  // Presentation prose can be omitted without inventing a summary or clipping a
  // limitation mid-sentence. Preserve probability/basis, verdict, identities,
  // every uncertainty item, evidence and the complete canonical fact whitelist.
  delete input.judgment.summary;
  delete input.judgment.reasoning;
  projected = { ...payload, input: JSON.stringify(input), instructions: payload.instructions + ' Detailed summary and reasoning prose is omitted from this illustration input only. Honor the complete supplied verdict, probability basis, uncertainty and canonical facts; omitted prose does not license additional claims.' };
  if (bytes(projected) > TEXT_BYTES) throw tooLarge();
  return projected;
}

// Preserve both ends, not an arbitrary byte prefix that can split UTF-8 or drop
// a final restriction. Explicitly mark the gap and never print omitted dialogue.
function excerpt(value, limit) {
  const points = Array.from(value);
  if (points.length <= limit) return value;
  const half = Math.floor(limit / 2);
  return points.slice(0, half).join('') + ' [middle omitted] ' + points.slice(-half).join('');
}

export function fitImagePayload(makePayload, scene) {
  let payload = makePayload(scene);
  if (bytes(payload) <= IMAGE_BYTES) return payload;
  // Remove only duplicate profile descriptions before abridging any story text.
  payload = makePayload(scene, true);
  if (bytes(payload) <= IMAGE_BYTES) return payload;
  const candidate = limit => makePayload({ ...scene,
    beats: scene.beats.map(beat => ({ ...beat, action: excerpt(beat.action, limit), dialogue: '' }))
  }, true, true);
  // Continuity, complete outcome and canonical visual facts are irreducible.
  // Fail closed if even minimal story excerpts cannot fit; never clip them.
  payload = candidate(16);
  if (bytes(payload) > IMAGE_BYTES) throw tooLarge();
  let low = 16, high = Math.max(...scene.beats.map(beat => Array.from(beat.action).length));
  while (low < high) {
    const mid = Math.ceil((low + high) / 2), proposed = candidate(mid);
    if (bytes(proposed) <= IMAGE_BYTES) { low = mid; payload = proposed; }
    else high = mid - 1;
  }
  return payload;
}
