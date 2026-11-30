// "Suggested practice" on the Parsing page: the next kind to unlock (with its drill) and the kind you have been missing lately (with the quiz on its paradigm).
// Both come from the same numbers as the offer: the ranking of unopened kinds and your recent verb answers.
import { K } from './know.js';
import { store } from './store.js';
import { ranking, gateOffer } from './gateoffer.js';
import { gateKeyOfCard } from './parse.js';
import { FAMILY } from './kinds.js';
import { typeName } from './typepage.js';
import { h } from './util.js';

export const WEAK_WINDOW = 40, WEAK_MIN = 6, WEAK_MAX_ACC = 0.65;       // the last 40 verb answers; a kind needs 6 of them, and under 65% right, to count as missed
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** The most common kind not open yet that has a drill of its own (a type of participle, infinitive, subjunctive or imperative). Null when the offer card is already showing it. */
export function unlockNext() {
  const x = ranking().find((r) => !r.key.startsWith('row:')); if (!x) return null;
  const o = gateOffer(); if (o && o.key === x.key) return null;
  const [fam, kind] = x.key.split(':');
  const drill = fam === 'inf' ? '#/learn/charts/infinitives/run' : '#/learn/charts/' + FAMILY[fam].path + '/run/' + kind;
  return { key: x.key, w: x.w, href: drill };
}
/** The kind of verb form you have missed most in your last answers: { key, right, of } or null. */
export async function weakKind() {
  const log = (await store.allLog()).filter((e) => e.k === 'parse' && e.id.startsWith('f:'));
  const by = new Map(); let seen = 0;
  for (let i = log.length - 1; i >= 0 && seen < WEAK_WINDOW; i--) {
    const key = gateKeyOfCard(log[i].id); if (!key) continue;
    seen++; const a = by.get(key) || { right: 0, of: 0 }; a.of++; if (log[i].g >= 3) a.right++; by.set(key, a);
  }
  const list = [...by].map(([key, a]) => ({ key, ...a })).filter((x) => x.of >= WEAK_MIN && x.right / x.of < WEAK_MAX_ACC).sort((a, b) => a.right / a.of - b.right / b.of || b.of - a.of);
  return list[0] || null;
}
/** The quiz on the paradigm itself for a kind: the participle paradigm drill, the chart drill of an indicative row, or the kind's "Which kind is it?" drill. */
export function paradigmDrill(key) {
  const [fam, k] = key.split(':');
  return fam === 'ptc' ? '#/learn/charts/participles/cells/' + k : fam === 'row' ? '#/learn/charts/run/' + k : fam === 'inf' ? '#/learn/charts/infinitives/run' : '#/learn/charts/' + FAMILY[fam].path + '/run/' + k;
}
const row = (label, title, sub, href, btn) => h('div.stack', h('div.sec', label),
  h('div.row.between', { style: { gap: '.7rem' } }, h('span.grow', h('b', title), h('div.muted.small', sub)), h('a.btn.sm', { href }, btn)));
/** The card (a promise of it: it fills in when the answer history has been read), or null when there is nothing to suggest. */
export async function suggestCard() {
  const next = unlockNext(), weak = await weakKind(); if (!next && !weak) return null;
  const rows = [];
  if (next) rows.push(row('To unlock next', cap(typeName(next.key)), next.w.toLocaleString('en-US') + ' times in the text, among your verbs', next.href, 'Drill it'));
  if (weak) rows.push(row('Missing lately', cap(typeName(weak.key)), weak.right + ' of ' + weak.of + ' right in your recent answers', paradigmDrill(weak.key), 'Drill it'));
  return h('div.card.stack', h('h2', 'Suggested practice'), ...rows);
}
