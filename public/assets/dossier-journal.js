/* Personal notes and saved ranking moments. No inferred events or network access. */
(function (root) {
  'use strict';
  const MAX_NOTE_LENGTH = 4000, MAX_TOTAL_LENGTH = 500000;
  const TIERS = ['S', 'A', 'B', 'C', 'D', 'F'];
  function validateNotes(value, validId) {
    if (value === undefined) return {};
    const fail = () => { throw new Error('Invalid character notes. Notes must use known character IDs, with at most 4,000 characters each and 500,000 in total.'); };
    if (value === null || typeof value !== 'object' || Array.isArray(value)) fail();
    let total = 0;
    const entries = Object.entries(value);
    for (const [id, text] of entries) {
      if (!/^(0|[1-9]\d*)$/.test(id) || !Number.isSafeInteger(Number(id)) || !validId(Number(id)) || typeof text !== 'string' || text.length > MAX_NOTE_LENGTH) fail();
      total += text.length;
      if (total > MAX_TOTAL_LENGTH) fail();
    }
    return Object.fromEntries(entries);
  }
  function noteCount(notes = {}) { return Object.values(notes).filter(text => typeof text === 'string' && text.trim().length > 0).length; }
  function updateNote(notes, id, text) {
    if (typeof text !== 'string' || text.length > MAX_NOTE_LENGTH || Object.values(notes).reduce((sum, value) => sum + value.length, 0) - (notes[id]?.length || 0) + text.length > MAX_TOTAL_LENGTH) return notes;
    if (notes[id] === text || (text === '' && !Object.prototype.hasOwnProperty.call(notes, id))) return notes;
    const next = {...notes};
    if (text === '') delete next[id]; else next[id] = text;
    return next;
  }
  function describeRanking(id, state = {}) {
    const tier = state.assignments?.[id];
    if (tier === '?') return {tier, title:'Don’t care', detail:'Not tier-ranked.'};
    if (!TIERS.includes(tier)) return {tier:null, title:'Unranked', detail:''};
    const order = state.tierOrders?.[tier] || [], evidence = state.tierEvidence?.[tier];
    const members = Object.keys(state.assignments).filter(key => state.assignments[key] === tier).map(Number);
    const complete = evidence?.kind === 'precise' && order.length === members.length && new Set(order).size === members.length && order.every(member => members.includes(member));
    if (complete && order.includes(id)) {
      const tie = (evidence.ties || []).find(group => group.includes(id));
      const first = tie ? Math.min(...tie.map(member => order.indexOf(member))) : order.indexOf(id);
      return {tier, title:(tie?.length > 1 ? 'Shared #' : '#') + (first + 1) + ' in tier ' + tier, detail:'Completed Precise tier.'};
    }
    return {tier, title:'Tier ' + tier, detail:evidence?.kind === 'estimate' ? 'Quick Rank estimate; no exact position.' : 'No completed precise position recorded.'};
  }
  function characterHistory(id, snapshots = [], current = {}) {
    return [{id:'current', label:'Current ranking', createdAt:null, ...describeRanking(id,current)}, ...snapshots.map((snapshot,index) => ({snapshot,index})).sort((a,b) => b.snapshot.createdAt-a.snapshot.createdAt || b.index-a.index).map(({snapshot}) => ({id:snapshot.id, label:snapshot.label || 'Saved snapshot', createdAt:snapshot.createdAt, ...describeRanking(id,snapshot)}))];
  }
  function DossierJournal({characterId, characterName, notes = {}, setNotes, snapshots = [], assignments = {}, tierOrders = {}, tierEvidence = {}, saveBlocked = false, saveError = false}) {
    const React = root.React, e = React.createElement;
    const note = notes[characterId] || '';
    const total = Object.values(notes).reduce((sum, text) => sum + text.length, 0);
    const available = Math.min(MAX_NOTE_LENGTH, MAX_TOTAL_LENGTH-total+note.length);
    const history = characterHistory(characterId,snapshots,{assignments,tierOrders,tierEvidence});
    return e('section',{className:'dossier-sections dossier-journal','aria-labelledby':'dossier-journal-title'},
      e('h3',{id:'dossier-journal-title',className:'dossier-section-title'},'Your journal'),
      e('label',{className:'dossier-note-label',htmlFor:'dossier-personal-note'},'Personal notes'),
      e('textarea',{id:'dossier-personal-note',value:note,maxLength:available,rows:4,disabled:saveBlocked || typeof setNotes !== 'function','aria-label':'Personal notes for '+characterName,'aria-describedby':'dossier-note-status dossier-note-count',onChange:event=>{const text=event.target.value;setNotes(previous=>updateNote(previous,characterId,text));}}),
      e('div',{className:'dossier-note-footer'},e('p',{id:'dossier-note-status',role:saveBlocked || saveError?'status':undefined},saveBlocked?'Saving is paused. Restore a valid backup before editing notes.':saveError?'Browser saving failed. Export a JSON backup to keep your notes.':'Saved with your rankings. Included in JSON backups and private sync when enabled.'),e('span',{id:'dossier-note-count'},note.length.toLocaleString()+' / '+available.toLocaleString())),
      e('details',{className:'dossier-history'},e('summary',null,'Ranking history',e('span',null,snapshots.length ? snapshots.length+' saved moments' : 'No saved moments yet')),
        e('p',{className:'dossier-history-explainer'},'These are your Ledger snapshots, not a record of every change. Save a snapshot in Ledger to keep a moment.'),
        e('ol',null,history.map(moment=>e('li',{key:moment.id},e('div',{className:'dossier-history-moment'},e('strong',null,moment.label),moment.createdAt !== null && e('time',{dateTime:new Date(moment.createdAt).toISOString()},new Date(moment.createdAt).toLocaleString())),e('div',{className:'dossier-history-ranking'},e('span',null,moment.title),moment.detail && e('small',null,moment.detail)))))));
  }
  const api = {MAX_NOTE_LENGTH, MAX_TOTAL_LENGTH, validateNotes, updateNote, noteCount, describeRanking, characterHistory, DossierJournal};
  root.DossierJournal = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
