// Participle paradigm drill: node tools/test_ptccells.js (server on :8123)
const { chromium } = require('playwright');
const URL = 'http://localhost:8123/lexiko/';
let fails = 0; const ok = (c, m, x = '') => { console.log((c ? '  ok  ' : '  FAIL ') + m + (x ? ' ' + x : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#nav a[data-tab]', { timeout: 60000 });
  // the plan
  const r = await p.evaluate(async () => {
    const { planCells, CELLS_PER_SESSION } = await import('./js/ptcparadigm.js'), { PTCB } = await import('./js/ptcdata.js'), kinds = [...PTCB.keys()];
    const out = { kinds: kinds.length, bad: [], rev: 0, plans: 0 };
    for (const k of kinds) for (let n = 0; n < 6; n++) {
      const kd = PTCB.get(k), plan = planCells(kd, new Map([['1,1', 9]])); out.plans++;
      if (plan.length !== CELLS_PER_SESSION) out.bad.push(k + ': ' + plan.length + ' questions');
      if (!plan.some((q) => q.cell.i === 1 && q.cell.g === 1)) out.bad.push(k + ': the most-missed cell was not asked');
      for (const q of plan) {
        const labels = q.options.map((o) => o.label);
        if (q.options.length !== 4 || new Set(labels).size !== 4 || q.options.filter((o) => o.v === 'r').length !== 1) out.bad.push(k + ': options ' + labels.join('/'));
        const dups = kd.forms.flat().filter((f) => f === q.cell.form).length > 1;
        if (q.reverse) { out.rev++; if (dups) out.bad.push(k + ': reverse question on a shared form ' + q.cell.form); }
        else if (labels.filter((l) => l === q.cell.form).length !== 1) out.bad.push(k + ': correct form missing or repeated');
      }
    }
    return out;
  });
  ok(r.kinds === 10 && r.bad.length === 0, 'every kind: 12 questions, 4 different options, one right, the most-missed cell first', JSON.stringify(r.bad.slice(0, 3)));
  ok(r.rev > 0, 'both directions are used', 'reverse questions: ' + r.rev + ' of ' + r.plans * 12);
  // the screens
  await p.goto(URL + '#/home'); await p.goto(URL + '#/learn/charts/participle/pres-act'); await p.waitForSelector('a:has-text("Drill the paradigm")');
  ok(true, 'the kind page has a "Drill the paradigm" button');
  await p.click('a:has-text("Drill the paradigm")'); await p.waitForSelector('.qcard');
  ok(/Participle paradigm · Present active/.test(await p.textContent('.qmeta')), 'the drill opens', await p.textContent('.qmeta'));
  let steps = 0, shown = 0;
  while (steps++ < 60 && !(await p.$('h1:has-text("Paradigm practice complete")'))) {
    if (await p.$('.opt:not([disabled])')) { shown++; await p.click('.opt:not([disabled]) >> nth=0'); await p.waitForSelector('.fb'); }
    await p.click('.qwrap .btn.primary.block'); await p.waitForTimeout(40);
  }
  ok(await p.$('h1:has-text("Paradigm practice complete")') !== null && shown >= 12, 'the session runs to the end', 'questions seen ' + shown);
  const txt = await p.textContent('#view'); ok(/cells done/.test(txt) && /right first time/.test(txt) && /Back to participles/.test(txt), 'the end screen');
  // Suggested practice's destinations
  const d = await p.evaluate(async () => { const s = await import('./js/suggest.js'); return ['ptc:pres-act', 'row:impf-act', 'sub:pres-act', 'imp:pres-act', 'inf:pres-act'].map(s.paradigmDrill); });
  ok(JSON.stringify(d) === JSON.stringify(['#/learn/charts/participles/cells/pres-act', '#/learn/charts/run/impf-act', '#/learn/charts/subjunctive/run/pres-act', '#/learn/charts/imperative/run/pres-act', '#/learn/charts/infinitives/run']), 'each kind of weak spot goes to its paradigm quiz', JSON.stringify(d));
  ok(errs.length === 0, 'no page errors', errs.join('|'));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
