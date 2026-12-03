// Public, source-owned roster metadata only. This module never reads credentials,
// calls a provider, changes roster IDs, or treats imported candidates as evidence.
import rosterData from '../data/data.json' with { type: 'json' };
import catalog from '../data/character-grounding.json' with { type: 'json' };

export const CUTOFF_CHAPTER = 1057;
export const CLAIM_STATUSES = Object.freeze(['verified', 'canon_undisclosed', 'not_verified']);
const FIELDS = new Set(['canonicalName', 'identityNotes', 'appearance', 'abilities', 'limitations', 'history', 'equipment', 'affiliation', 'race', 'origin', 'occupation', 'role', 'residence', 'firstAppearance', 'debut', 'scope', 'canonStatus']);
const CORE_FIELDS = ['identityNotes', 'appearance', 'abilities'];
const text = (v, max = 2000) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const idText = v => text(v, 80) && /^[a-zA-Z0-9_-]+$/.test(v);
const copy = v => structuredClone(v);
const fail = message => { throw new Error('INVALID_GROUNDING_CATALOG: ' + message); };
const safeURL = value => {
  if (value === undefined) return true;
  try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password; } catch { return false; }
};

export function createRosterGrounding({ roster, catalog }) {
  if (!Array.isArray(roster) || !object(catalog) || catalog.schemaVersion !== 1 || catalog.cutoffChapter !== CUTOFF_CHAPTER || !object(catalog.sources) || !object(catalog.profiles) || (catalog.evidence !== undefined && !Array.isArray(catalog.evidence))) fail('version or shape');
  const entries = new Map();
  for (const entry of roster) {
    if (!Number.isSafeInteger(entry?.id) || entry.id < 0 || !text(entry.name, 160) || entries.has(entry.id)) fail('roster identity');
    entries.set(entry.id, { id: entry.id, name: entry.name });
  }
  const sources = copy(catalog.sources), profiles = copy(catalog.profiles), records = copy(catalog.evidence || []);
  for (const [id, source] of Object.entries(sources)) {
    if (!idText(id) || !object(source) || !text(source.title, 300) || !text(source.kind, 80) || !['reviewed', 'unverified'].includes(source.reviewStatus) || !safeURL(source.url) || (source.note !== undefined && !text(source.note, 2000))) fail('source');
  }
  const seen = new Set();
  const validateClaim = claim => {
    if (!object(claim) || !idText(claim.id) || seen.has(claim.id) || !CLAIM_STATUSES.includes(claim.status) || !Array.isArray(claim.sourceIds) || claim.sourceIds.length > 12 || new Set(claim.sourceIds).size !== claim.sourceIds.length || claim.sourceIds.some(id => !Object.hasOwn(sources, id)) || !object(claim.cutoff) || !['eligible', 'post_cutoff', 'unverified'].includes(claim.cutoff.status)) fail('claim');
    seen.add(claim.id);
    const cutoff = claim.cutoff;
    if (cutoff.chapter !== undefined && (!Number.isInteger(cutoff.chapter) || cutoff.chapter < 0)) fail('claim chapter');
    if (cutoff.note !== undefined && !text(cutoff.note, 2000)) fail('claim cutoff explanation');
    if (cutoff.status === 'eligible' && (cutoff.chapter > CUTOFF_CHAPTER || (cutoff.chapter === undefined && !text(cutoff.note, 2000)))) fail('post-cutoff or unexplained eligible claim');
    if (claim.status !== 'not_verified' && (!claim.sourceIds.length || claim.sourceIds.some(id => sources[id].reviewStatus !== 'reviewed') || cutoff.status !== 'eligible')) fail('verified claim lacks reviewed cutoff-eligible support');
  };
  for (const [id, profile] of Object.entries(profiles)) {
    if (!/^(0|[1-9][0-9]*)$/.test(id) || !entries.has(Number(id)) || !object(profile) || !Array.isArray(profile.claims) || profile.claims.length > 64) fail('profile identity or claims');
    for (const claim of profile.claims) {
      validateClaim(claim);
      if (!FIELDS.has(claim.field) || !text(claim.value, 2000)) fail('profile field');
    }
  }
  for (const record of records) {
    validateClaim(record);
    if (!Array.isArray(record.ids) || !record.ids.length || record.ids.length > 4 || new Set(record.ids).size !== record.ids.length || record.ids.some(id => !entries.has(id)) || !Array.isArray(record.chapters) || record.chapters.length > 12 || record.chapters.some(ch => !Number.isInteger(ch) || ch < 0 || ch > CUTOFF_CHAPTER) || !['fact', 'feat', 'caveat'].every(field => text(record[field], 2000)) || (record.favored !== undefined && !record.ids.includes(record.favored))) fail('evidence record');
  }
  const eligible = claim => claim.status !== 'not_verified' && claim.cutoff.status === 'eligible' && claim.sourceIds.length > 0 && claim.sourceIds.every(id => sources[id].reviewStatus === 'reviewed');
  const publicSource = id => ({ id, ...copy(sources[id]) });
  const profile = id => {
    if (!entries.has(id)) return null;
    const claims = profiles[id]?.claims || [];
    const facts = claims.filter(eligible);
    const rawIdentityStatus = profiles[id]?.identityStatus;
    const identityReviewStatus = rawIdentityStatus === 'ambiguous' ? 'ambiguous' : rawIdentityStatus === 'mentioned_only' ? 'mentioned_only' : ['unverified', 'not_verified', 'identity_unverified'].includes(rawIdentityStatus) || !facts.length ? 'not_verified' : 'reviewed';
    return { ...entries.get(id), schemaVersion: 1, cutoffChapter: CUTOFF_CHAPTER,
      identityReviewStatus,
      coverage: facts.length ? 'source_backed' : 'not_verified',
      claims: copy(claims), eligibleClaims: copy(facts),
      fieldStates: Object.fromEntries([...FIELDS].map(field => [field, facts.some(claim => claim.field === field && claim.status === 'verified') ? 'verified' : facts.some(claim => claim.field === field && claim.status === 'canon_undisclosed') ? 'canon_undisclosed' : 'not_verified'])),
      unknownFields: CORE_FIELDS.filter(field => !facts.some(claim => claim.field === field)),
      sources: [...new Set(claims.flatMap(claim => claim.sourceIds))].map(publicSource) };
  };
  const resolveFighter = id => {
    const metadata = profile(id); if (!metadata) return null;
    const facts = metadata.claims.filter(eligible).map(claim => ({ id: claim.id, field: claim.field, value: claim.value, status: claim.status, sourceIds: [...claim.sourceIds], cutoff: copy(claim.cutoff) }));
    const valueFor = field => facts.filter(claim => claim.field === field && claim.status === 'verified').map(claim => claim.value).join(' ').slice(0, 1000);
    const fields = Object.fromEntries(['canonicalName', 'identityNotes', 'appearance', 'abilities'].flatMap(field => valueFor(field) ? [[field, valueFor(field)]] : []));
    return { ...entries.get(id), ...fields, grounding: { schemaVersion: 1, cutoffChapter: CUTOFF_CHAPTER,
      identityStatus: !['ambiguous', 'not_verified'].includes(metadata.identityReviewStatus) && facts.some(f => f.field === 'identityNotes' && f.status === 'verified') ? 'verified' : 'not_verified',
      identityReviewStatus: metadata.identityReviewStatus,
      facts, unknownFields: metadata.unknownFields,
      sources: [...new Set(facts.flatMap(f => f.sourceIds))].map(publicSource) } };
  };
  const selectEvidence = (left, right) => {
    if (!entries.has(left) || !entries.has(right) || left === right) return [];
    const selected = records.filter(record => eligible(record) && record.status === 'verified' && record.ids.some(id => id === left || id === right));
    // Include both fighters' individual facts. Take turns so one verbose profile
    // cannot silently consume the entire bounded evidence budget.
    const perFighter = [left, right].map(id => (profiles[id]?.claims || []).filter(claim => eligible(claim) && claim.status === 'verified' && ['identityNotes', 'abilities', 'limitations', 'equipment', 'history'].includes(claim.field)).sort((a, b) => ['abilities', 'identityNotes', 'limitations', 'equipment', 'history'].indexOf(a.field) - ['abilities', 'identityNotes', 'limitations', 'equipment', 'history'].indexOf(b.field)).map(claim => ({
      id: claim.id, ids: [id], chapters: claim.cutoff.chapter === undefined ? [] : [claim.cutoff.chapter],
      fact: claim.value, feat: claim.field === 'abilities' ? claim.value : 'Character ' + claim.field + ' only; not a comparative combat feat.',
      caveat: 'Source-backed ' + claim.field + '. A hypothetical duel is not an observed canon result.',
      status: claim.status, sourceIds: claim.sourceIds, cutoff: claim.cutoff, field: claim.field
    })));
    const output = [];
    for (let i = 0; i < 6; i++) for (const list of perFighter) if (list[i]) output.push(list[i]);
    // Direct-pair observations lead, followed by balanced individual coverage,
    // then observations involving one fighter and a different opponent.
    const ordered = [...selected.filter(record => [left, right].every(id => record.ids.includes(id))), ...output, ...selected.filter(record => ![left, right].every(id => record.ids.includes(id)))];
    return [...new Map(ordered.map(record => [record.id, record])).values()].slice(0, 12).map(record => ({ ...copy(record), sources: record.sourceIds.map(publicSource), origin: 'source_catalog' }));
  };
  // Hosted requests resolve only their two fighters. Avoid eagerly duplicating the
  // entire source catalog on every Worker cold start; diagnostics can still read roster.
  let resolvedRoster;
  return Object.freeze({ resolveFighter, selectEvidence, profile, get roster() { return resolvedRoster ||= new Map([...entries.keys()].map(id => [id, resolveFighter(id)])); }, publicCatalog: () => ({ schemaVersion: 1, cutoffChapter: CUTOFF_CHAPTER, sourcePolicy: catalog.sourcePolicy || '', profiles: [...entries.keys()].map(profile) }) });
}


export const rosterGrounding = createRosterGrounding({ roster: rosterData.roster, catalog });
export const resolveFighter = id => rosterGrounding.resolveFighter(id);
export const selectBattleEvidence = (left, right) => rosterGrounding.selectEvidence(left, right);

// A bounded model-facing projection, independent of the unverified UI catalog.
export function projectFighterGrounding(value) {
  if (!object(value) || value.schemaVersion !== 1 || value.cutoffChapter !== CUTOFF_CHAPTER || !['verified', 'not_verified'].includes(value.identityStatus) || !Array.isArray(value.facts) || value.facts.length > 64 || !Array.isArray(value.sources) || value.sources.length > 24 || !Array.isArray(value.unknownFields) || value.unknownFields.some(field => !FIELDS.has(field))) fail('model projection');
  const sources = value.sources.map(source => {
    if (!object(source) || !idText(source.id) || !text(source.title, 300) || !text(source.kind, 80) || source.reviewStatus !== 'reviewed' || !safeURL(source.url)) fail('model source');
    return { id: source.id, title: source.title, kind: source.kind, reviewStatus: source.reviewStatus, ...(source.url ? { url: source.url } : {}), ...(source.note ? { note: source.note.slice(0, 2000) } : {}) };
  });
  const seen = new Set();
  const facts = value.facts.map(fact => {
    if (!object(fact) || !idText(fact.id) || seen.has(fact.id) || !FIELDS.has(fact.field) || !text(fact.value, 2000) || !['verified', 'canon_undisclosed'].includes(fact.status) || !Array.isArray(fact.sourceIds) || !fact.sourceIds.length || fact.sourceIds.some(id => !sources.some(source => source.id === id)) || !object(fact.cutoff) || fact.cutoff.status !== 'eligible' || (fact.cutoff.chapter !== undefined && (!Number.isInteger(fact.cutoff.chapter) || fact.cutoff.chapter < 0 || fact.cutoff.chapter > CUTOFF_CHAPTER)) || (fact.cutoff.chapter === undefined && !text(fact.cutoff.note, 2000))) fail('model fact');
    seen.add(fact.id);
    return { id: fact.id, field: fact.field, value: fact.value, status: fact.status, sourceIds: [...fact.sourceIds], cutoff: copy(fact.cutoff) };
  });
  const identityReviewStatus = ['reviewed', 'ambiguous', 'mentioned_only', 'not_verified'].includes(value.identityReviewStatus) ? value.identityReviewStatus : 'reviewed';
  const identityStatus = !['ambiguous', 'not_verified'].includes(identityReviewStatus) && facts.some(fact => fact.field === 'identityNotes' && fact.status === 'verified') ? 'verified' : 'not_verified';
  return { schemaVersion: 1, cutoffChapter: CUTOFF_CHAPTER, identityStatus, identityReviewStatus, facts, sources, unknownFields: [...value.unknownFields] };
}

export function hasSourceGrounding(match) {
  return !!(match?.left?.grounding && match?.right?.grounding);
}
export function hasCombatGrounding(match, evidence = []) {
  if (!hasSourceGrounding(match)) return false;
  return ['left', 'right'].every(side => {
    const fighter = match[side];
    return fighter.grounding.identityStatus === 'verified' && (fighter.grounding.facts.some(fact => fact.status === 'verified' && fact.field === 'abilities') || evidence.some(record => record.origin === 'source_catalog' && record.ids.includes(fighter.id) && (!record.field || record.field === 'abilities')));
  });
}
export function hasStoryGrounding(match, evidence = []) {
  return hasCombatGrounding(match, evidence) || hasSourceGrounding(match) && ['left', 'right'].every(side => match[side].grounding.identityStatus === 'verified' && match[side].grounding.facts.some(fact => fact.status === 'verified' && ['appearance', 'equipment', 'abilities'].includes(fact.field)));
}
export const SOURCE_GROUNDING_NOTICE = 'Source-backed facts are limited to the records shown. Secondary excerpts are not independent primary-source verification. Missing traits are unverified here, not confirmed absent. Fictional battle outcomes are not canon or calibrated odds.';

export function constrainGroundedJudgment(result, match, evidence = []) {
  if (!hasSourceGrounding(match)) return result;
  const identity = Object.fromEntries(['left', 'right'].map(side => {
    const fighter = match[side], facts = fighter.grounding.facts;
    const details = facts.filter(fact => ['identityNotes', 'appearance', 'abilities'].includes(fact.field) && fact.status === 'verified').map(fact => fact.value).join(' ');
    return [side, { status: fighter.grounding.identityStatus === 'verified' ? 'identified' : 'uncertain', details: (details || 'The roster label is ' + fighter.name + '. Identity, design and abilities have not yet been source-verified in this catalog.').slice(0, 800) }];
  }));
  if (hasCombatGrounding(match, evidence)) return { ...result, identity, uncertainty: [SOURCE_GROUNDING_NOTICE, ...(Array.isArray(result?.uncertainty) ? result.uncertainty : [])].slice(0, 8) };
  const cited = evidence.filter(record => record.origin === 'source_catalog');
  return { verdict: 'uncertain', probability: { left: null, right: null, confidence: 'unknown', basis: 'The reviewed records do not establish both identities and enough combat evidence for a responsible estimate. No numerical odds are assigned.' }, identity,
    summary: 'The available source-backed records do not establish a winner for this hypothetical matchup.',
    reasoning: cited.slice(0, 6).map(record => record.fact.slice(0, 1200)),
    uncertainty: [SOURCE_GROUNDING_NOTICE, ...['left', 'right'].map(side => match[side].name + ': ' + (match[side].grounding.unknownFields.length ? match[side].grounding.unknownFields.join(', ') + ' not yet verified in this catalog.' : 'Reviewed facts are still too sparse for a comparative combat conclusion.'))],
    evidenceIds: cited.map(record => record.id) };
}

// For sparse records, do not ask the model to fill absent powers or identities.
// An unresolved atmospheric encounter is still a story, but not canon evidence.
// These are backstage fields; the image prompt explicitly forbids printed labels.
export function sparseGroundedScript(match, { panelCount = 1, layout } = {}) {
  const count = layout === 'dynamic-spread' ? 3 : panelCount === 4 ? 4 : 2;
  const actions = [
    'An empty stretch of neutral ground separates the two opponents. Neither commits to an attack.',
    'The perspective shifts across the open space between them. Tension builds without revealing an unverified technique, weapon or power.',
    'The encounter pauses before contact. Neither opponent is shown winning or suffering an injury.',
    'A wider view holds on the distance between the opponents; the outcome remains unresolved.'
  ];
  return { title: (match.left.name + ' and ' + match.right.name + ': an unresolved encounter').slice(0, 120),
    beats: actions.slice(0, count).map((action, index) => ({ caption: ['Distance', 'Pause', 'Restraint', 'Unresolved'][index], action, dialogue: '' })),
    ending: 'Neither fighter wins; the encounter remains unresolved.',
    imagePrompt: 'Create an atmospheric, unresolved encounter using only the supplied verified appearance facts. If appearance or identity is unverified, keep that opponent off-screen or use a small, featureless silhouette as a visual placeholder, never a claimed canonical design. Do not use named techniques, weapons, transformations, magical effects or powers absent from the supplied verified facts. No printed captions, labels, title, disclaimer or footer.' };
}
