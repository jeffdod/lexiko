// "Drill the paradigm" for one kind of participle: practice on the model paradigm itself (8 case-and-number rows by 3 genders), not on forms from the text.
// Two kinds of question are mixed: which form is a given cell (case, number, gender), and which cell is a given form.
// The cells you have missed most in your participle answers come first. Practice only: nothing is scheduled and no counts change.
import { store } from './store.js';
import { PTCB, CELL_ROWS } from './ptcdata.js';
import { ptcCellOfCard } from './parse.js';
import { h, clear, icon, shuffle, pct } from './util.js';

const CASES = ['nominative', 'genitive', 'dative', 'accusative'], GENDER = ['masculine', 'feminine', 'neuter'], GSHORT = ['masc.', 'fem.', 'neut.'];
export const CELLS_PER_SESSION = 12;
const cellName = (i, g) => CASES[i % 4] + (i < 4 ? ' singular ' : ' plural ') + GENDER[g], cellShort = (i, g) => CELL_ROWS[i] + ' ' + GSHORT[g];
const close = (c, i, g) => ((c.i % 4 === i % 4) + (c.i < 4 === i < 4) + (c.g === g)) ;     // how much a cell has in common with another (more = a more tempting wrong answer)

/** How often each cell of this kind was missed in your answers: Map 'row,gender' -> misses. */
async function cellMisses(key) {
  const miss = new Map();
  for (const e of await store.allLog()) {
    if (e.k !== 'parse' || !e.id.startsWith('f:') || e.g >= 3) continue;
    const c = ptcCellOfCard(e.id); if (!c || c.kind !== key) continue;
    const row = 'NGDA'.indexOf(c.cell[0]) + (c.cell[1] === 'P' ? 4 : 0), g = 'MFN'.indexOf(c.cell[2]); if (row < 0 || g < 0) continue;
    const k = row + ',' + g; miss.set(k, (miss.get(k) || 0) + 1);
  }
  return miss;
}
/** The questions: up to CELLS_PER_SESSION cells, the most-missed first, then others at random. */
export function planCells(r, miss) {
  const cells = []; for (let i = 0; i < 8; i++) for (let g = 0; g < 3; g++) cells.push({ i, g, form: r.forms[i][g], n: miss.get(i + ',' + g) || 0 });
  const dup = (f) => cells.filter((c) => c.form === f).length > 1;
  const missed = cells.filter((c) => c.n).sort((a, b) => b.n - a.n).slice(0, Math.floor(CELLS_PER_SESSION / 2)), rest = shuffle(cells.filter((c) => !missed.includes(c)));
  const picked = shuffle([...missed, ...rest.slice(0, CELLS_PER_SESSION - missed.length)]);
  return picked.map((c) => {
    const reverse = !dup(c.form) && Math.random() < 0.5;             // a form that is also another cell's form (λύοντος, λύοντα…) is only asked from the cell side
    const others = shuffle(cells.filter((o) => o !== c && o.form !== c.form)).sort((a, b) => close(c, b.i, b.g) - close(c, a.i, a.g));
    const wrong = reverse ? others.filter((o, k, a) => a.findIndex((x) => x.i === o.i && x.g === o.g) === k).slice(0, 3)
      : others.filter((o, k, a) => a.findIndex((x) => x.form === o.form) === k).slice(0, 3);
    const options = shuffle([{ v: 'r', label: reverse ? cellShort(c.i, c.g) : c.form }, ...wrong.map((o, k) => ({ v: 'w' + k, label: reverse ? cellShort(o.i, o.g) : o.form }))]);
    return { cell: c, reverse, options, tries: 0 };
  });
}

let keyHandler = null;
const stop = () => { if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; } };
export function runPtcCells(view, key) {
  const r = PTCB.get(key); if (!r) { location.hash = '#/learn/charts/participles'; return; }
  let live = true;
  clear(view).append(h('div.card', h('p.muted', 'Getting ready…')));
  cellMisses(key).then((miss) => { if (live) start(view, r, miss); });
  return () => { live = false; stop(); };
}
function start(view, r, miss) {
  const queue = planCells(r, miss), total = queue.length, retryQ = [], S = { shown: 0, done: 0, good: 0, missed: [], round: 0, R: 0, rk: 0 };
  const back = '#/learn/charts/participles';
  const finish = () => {
    stop();
    clear(view).append(h('div.pagehead', h('h1', 'Paradigm practice complete')),
      h('div.card.stack', h('div.kpis', h('div.kpi', h('b', S.done), h('span', 'cells done')), h('div.kpi', h('b', S.done ? pct(S.good / S.done) : '—'), h('span', 'right first time'))),
        S.missed.length ? h('div.stack', h('div.sec', 'To review'), h('div.list', S.missed.map((c) => h('div.li', h('span.grow', h('b', { lang: 'grc' }, c.form), h('div.muted.small', cellName(c.i, c.g))))))) : h('p', 'All first time. Nice.'),
        h('div.row.wrap', h('button.btn' + (S.missed.length ? '' : '.primary'), { onclick: () => runPtcCells(view, r.key) }, 'Drill again'), h('a.btn', { href: '#/parse/run/ptc/' + r.key }, 'Parse forms like this'), h('a.btn', { href: back }, 'Back to participles'))));
  };
  const next = () => {
    stop(); let c = queue.shift();
    if (!c && retryQ.length) { queue.push(...retryQ.splice(0)); S.round = 1; S.R = queue.length; S.rk = 0; c = queue.shift(); }      // missed cells come back once, after the last one
    if (!c) return finish();
    if (S.round) S.rk++; else S.shown++;
    show(c);
  };
  const after = (c, right) => {
    if (!c.tries) { S.done++; if (right) S.good++; else { S.missed.push(c.cell); retryQ.push({ ...c, tries: 1, options: c.options.map((o) => ({ ...o })) }); } }
    next();
  };
  function show(c) {
    const { i, g, form } = c.cell, opts = h('div.opts'), tail = h('div');
    const asks = c.reverse ? ['What is', form, '?'] : ['Which form is the', cellName(i, g)];
    const card = h('div.qcard', h('div.qmeta', c.tries ? 'Try again' : 'Participle paradigm · ' + r.name), h('div.qask', asks[0]), h('div.qgreek', c.reverse ? { style: { fontSize: '1.5rem' }, lang: 'grc' } : { style: { fontSize: '1.5rem' } }, asks[1]), c.reverse ? h('div.qask', asks[2]) : h('div.qof', h('span', 'of'), h('span.qverb', { lang: 'grc' }, r.verb), h('span', '?')));
    c.options.forEach((o) => opts.append(h('button.opt', { onclick: (ev) => {
      const right = o.v === 'r'; [...opts.children].forEach((b, k) => { b.disabled = true; const isR = c.options[k].v === 'r'; b.classList.toggle('right', isR); if (b === ev.currentTarget && !isR) b.classList.add('wrong'); b.querySelector('.mark').textContent = isR ? '✓' : (b === ev.currentTarget ? '✗' : ''); });
      const btn = h('button.btn.primary.block', { onclick: () => after(c, right) }, 'Continue');
      tail.append(h('div.fb.' + (right ? 'ok' : 'bad'), h('b', right ? 'Right.' : 'Not quite.'), ' ', h('span', { lang: 'grc' }, form), ' is the ' + cellName(i, g) + ' of ' + r.verb + '.'), btn);
      btn.focus({ preventScroll: true });
      keyHandler = (e) => { if (e.key === 'Enter') { e.preventDefault(); btn.click(); } }; document.removeEventListener('keydown', keyHandler); document.addEventListener('keydown', keyHandler);
      tail.scrollIntoView({ block: 'nearest' });
    } }, h('span', c.reverse ? {} : { lang: 'grc' }, o.label), h('span.mark', ''))));
    keyHandler = (e) => { const n = +e.key; if (!n) return; const b = [...view.querySelectorAll('.opt')].filter((x) => !x.disabled)[n - 1]; if (b) b.click(); }; document.addEventListener('keydown', keyHandler);
    clear(view).append(h('div.qwrap',
      h('div.qtop', h('button.btn.ghost.icon.sm', { 'aria-label': 'End practice', onclick: finish }, icon('close', 20)), h('div.bar.accent.grow', h('i', { style: { width: (100 * (S.round ? S.rk / S.R : S.shown / total)) + '%' } })), h('span.qcount', { 'aria-label': S.round ? 'Retry ' + S.rk + ' of ' + S.R : 'Card ' + S.shown + ' of ' + total }, S.round ? '↻ ' + S.rk + ' / ' + S.R : S.shown + ' / ' + total)),
      card, opts, tail));
  }
  next();
}
