// Deliberately schema-maximum synthetic output, not real model/token evidence.
// Every request is intercepted in process; this module has no network fallback.
import { rosterGrounding, hasCombatGrounding } from '../../worker/engine/roster-grounding.mjs';
import { judgeBattle, scriptBattle, generateBattleImage } from '../../worker/engine/battle-pipeline.mjs';

export const bytes = value => Buffer.byteLength(JSON.stringify(value));
export const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jD1sAAAAASUVORK5CYII=';
export const response = value => Response.json({ status: 'completed', output: [{ content: [{ type: 'output_text', text: JSON.stringify(value) }] }] });
export const maximumText = (length, label, fill = 'x') => {
  const suffix = ' Full constraint stays in place.';
  return label + fill.repeat(length).slice(0, length - label.length - suffix.length) + suffix;
};
export const heaviestCombatFighters = (count = 16) => [...rosterGrounding.roster.values()]
  .filter(fighter => hasCombatGrounding({ left: fighter, right: fighter }))
  .sort((a, b) => bytes(b) - bytes(a)).slice(0, count);
export function maximumJudgment(evidence = [], fill = 'x', decisive = false) {
  return { verdict: decisive ? 'left' : 'uncertain',
    probability: { left: decisive ? 60 : null, right: decisive ? 40 : null, confidence: decisive ? 'low' : 'unknown', basis: maximumText(1000, 'Subjective basis. ', fill) },
    identity: Object.fromEntries(['left', 'right'].map(side => [side, { status: 'identified', details: maximumText(800, side + ' identity. ', fill) }])),
    summary: maximumText(2000, 'Summary. ', fill),
    reasoning: Array.from({ length: 8 }, (_, i) => maximumText(1200, 'Reason ' + i + '. ', fill)),
    uncertainty: Array.from({ length: 8 }, (_, i) => maximumText(1200, 'Limitation ' + i + '. ', fill)),
    evidenceIds: evidence.map(record => record.id)
  };
}
export function maximumScene(layout = 'dynamic-spread', fill = 'x') {
  const four = layout === 'four-panel';
  return { title: maximumText(120, 'Fiction. ', fill),
    beats: Array.from({ length: four ? 4 : layout === 'dynamic-spread' ? 8 : 6 }, (_, i) => ({
      caption: maximumText(240, 'Beat ' + i + '. ', fill),
      action: maximumText(four ? 500 : 1200, 'Action ' + i + '. ', fill),
      dialogue: maximumText(four ? 90 : 600, 'Speech ' + i + '. ', fill)
    })), ending: maximumText(1200, 'Neither fighter wins. ', fill), imagePrompt: maximumText(1200, 'Only supplied visual facts. ', fill)
  };
}
export async function measurePair(left, right, layout = 'dynamic-spread', { judgmentFill = 'x', sceneFill = 'x', decisive = false } = {}) {
  const match = { left, right }, evidence = rosterGrounding.selectEvidence(left.id, right.id);
  const rawJudgment = maximumJudgment(evidence, judgmentFill, decisive), rawScene = maximumScene(layout, sceneFill);
  const settings = layout === 'dynamic-spread' ? { layout } : layout === 'four-panel' ? { panelCount: 4 } : {};
  const payloads = [];
  const judgment = await judgeBattle({ match, evidence, mode: 'curated', model: 'dummy-budget-text', transport: async payload => { payloads.push(payload); return response(rawJudgment); } });
  const script = await scriptBattle({ match, judgment, model: 'dummy-budget-text', ...settings, transport: async payload => { payloads.push(payload); return response(rawScene); } });
  await generateBattleImage({ match, script, imageModel: 'gpt-image-dummy-budget', ...settings, getApiKey: () => 'DUMMY-NOT-A-CREDENTIAL', fetchImpl: async (_, init) => { payloads.push(JSON.parse(init.body)); return Response.json({ data: [{ b64_json: png }] }); } });
  return { match, evidence, rawJudgment, rawScene, judgment, script, payloads,
    row: { ids: [left.id, right.id], names: [left.name, right.name], layout,
      judgmentBytes: bytes({ ...payloads[0], reasoning: { effort: 'none' } }),
      scriptBytes: bytes({ ...payloads[1], reasoning: { effort: 'none' } }), imageBytes: bytes(payloads[2]) } };
}
