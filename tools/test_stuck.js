// Stuck words (set aside, another verse), repeated-miss note on parsing, and the check-in note: node tools/test_stuck.js (server on :8123)
const { chromium } = require('playwright');
const URL = 'http://localhost:8123/lexiko/';
let fails = 0; const ok = (c, m, x = '') => { console.log((c ? '  ok  ' : '  FAIL ') + m + (x ? ' ' + x : '')); if (!c) fails++; };
process.on('unhandledRejection', (e) => { console.log('UNHANDLED', e && e.message); process.exit(1); });
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  const ready = async () => { await p.waitForSelector('#nav a[data-tab]', { timeout: 60000 }); await p.waitForFunction(() => !document.getElementById('loading')); };
  await p.goto(URL); await ready();
  await p.evaluate(async () => { const k = await import('./js/know.js'); await k.setLevel(500); await k.setSetting('levelAsked', true); await k.setSetting('parseAsked', true); await k.setSetting('mode', 'flash'); });
  // 1) what counts as stuck
  const t = await p.evaluate(async () => { const k = await import('./js/know.js'); const c = (o) => ({ id: 'w:1', state: 'review', lapses: 4, stability: 2, ...o });
    return [k.isStuck(c({})), k.isStuck(c({ lapses: 3 })), k.isStuck(c({ stability: 5 })), k.isStuck(c({ state: 'new' })), k.isStuck(c({ aside: Date.now() + 1e6 })), k.isStuck({ ...c({}), id: 'f:x:1' })]; });
  ok(JSON.stringify(t) === JSON.stringify([true, false, false, false, false, false]), 'stuck = studied, 4+ lapses, memory strength under 5 days, not already set aside, words only', JSON.stringify(t));
  // 2) a stuck word on a card: note, another verse, set aside, undo
  const n = await p.evaluate(async () => { const k = await import('./js/know.js'), d = await import('./js/data.js'); const L = d.D.lex.find((x) => x.freq >= 600 && x.freq < 900 && x.pos !== 'V') || d.D.lex[100];
    const base = { id: 'w:' + L.n, state: 'review', due: Date.now() - 7200000, stability: 2, difficulty: 6, reps: 30, lapses: 5, last: Date.now() - 4 * 86400000 };
    const L2 = d.D.lex.find((x) => x.freq >= 600 && x.freq < 900 && x.pos !== 'V' && x.n !== L.n), other = { ...base, id: 'w:' + L2.n, due: Date.now() - 1800000 };
    k.K.cards.set(base.id, base); k.K.cards.set(other.id, other); const s = await import('./js/store.js'); await s.store.putCards([base, other]); return L.n; });
  await p.goto(URL + '#/home'); await p.goto(URL + '#/learn/review'); await p.waitForSelector('.qwrap');
  let found = false; for (let i = 0; i < 40 && !found; i++) { const b1 = await p.$('button:has-text("Show answer")'); if (!b1) break; await b1.click(); await p.waitForTimeout(80); if (await p.$('.stucknote')) { found = true; break; } await p.click('.grades .g3'); await p.waitForTimeout(80); }
  ok(found, 'the stuck word shows a "Stuck word" note on the answer side');
  if (found) {
    const txt = await p.textContent('.stucknote'); ok(/Stuck word/.test(txt) && /30 times/.test(txt) && /forgotten it 5 times/.test(txt), 'it says how often the word was seen and forgotten', txt.replace(/\s+/g, ' ').slice(0, 120));
    const ref1 = await p.textContent('.qctx .ref'); await p.click('button:has-text("Show another verse")'); await p.waitForTimeout(100);
    const ref2 = await p.textContent('.qctx .ref'); ok(ref1 !== ref2 || (await p.$$('.qctx')).length === 1, 'Show another verse swaps the verse', ref1 + ' -> ' + ref2);
    const shown = await p.textContent('.qgreek'); const before = await p.evaluate(async () => { const k = await import('./js/know.js'); return { d: k.dueCards().length, dues: Object.fromEntries([...k.K.cards.values()].filter((c) => c.reps === 30).map((c) => [c.id, c.due])) }; });
    await p.click('button:has-text("Set aside for 2 weeks")'); await p.waitForTimeout(300);
    const after = await p.evaluate(async () => { const k = await import('./js/know.js'); const c = [...k.K.cards.values()].find((x) => x.aside); return { id: c.id, due: c.due, aside: c.aside, d: k.dueCards().length, lapses: c.lapses, reps: c.reps }; });
    ok(after.due - Date.now() > 13 * 86400000 && after.aside === after.due, 'set aside moves the next review about 2 weeks out', ((after.due - Date.now()) / 86400000).toFixed(1) + ' days');
    ok(after.d === before.d - 1 && after.lapses === 5 && after.reps === 30, 'it leaves today’s due list and keeps its history');
    ok(/Undo set aside/.test(await p.textContent('.undorow')), 'the undo link says what it undoes');
    await p.click('.undorow button'); await p.waitForTimeout(300);
    const back = await p.evaluate(async (id) => { const k = await import('./js/know.js'); const c = k.K.cards.get(id); return { due: c.due, aside: c.aside }; }, after.id);
    ok(back.due === before.dues[after.id] && back.aside === undefined, 'undo puts the card back as it was');
  }
  // 3) the repeated-miss note on parsing
  const fm = await p.evaluate(async () => { const m = await import('./js/parse.js'); const log = [{ k: 'parse', id: 'f:a:1', g: 1, w: 'tense' }, { k: 'parse', id: 'f:a:1', g: 4, w: '' }, { k: 'parse', id: 'f:a:1', g: 1, w: 'voice' }, { k: 'review', id: 'f:a:1', g: 1 }, { k: 'parse', id: 'f:b:1', g: 1, w: 'x' }]; return [m.formMisses(log, 'f:a:1'), m.MISS_NOTE_AT]; });
  ok(fm[0].asked === 3 && fm[0].missed === 2 && fm[1] === 3, 'a form’s misses are counted from parse answers only', JSON.stringify(fm));
  const ml = await p.evaluate(async () => {
    const m = await import('./js/parse.js'), d = await import('./js/data.js'), s = await import('./js/store.js'), box = (els) => els.map((e) => e.textContent + '|' + [...e.querySelectorAll('a')].map((a) => a.getAttribute('href')).join(','));
    let f = null, a = null; for (const x of d.D.forms) { a = (x.an || []).find((q) => q.m === 'V-2AAI-3S'); if (a) { f = x; break; } }
    const id = 'f:' + f.plain + ':' + a.s, miss = (i) => ({ t: Date.now() - i * 1000, id, g: 1, k: 'parse', ms: 5000, w: 'tense' });
    await s.store.addLog([miss(3), miss(2)]);
    const two = box(await m.missLines(id, { strongs: a.s }, { perSlot: { voice: { ok: true } } }));
    await s.store.addLog([miss(1)]);
    const three = box(await m.missLines(id, { strongs: a.s }, { perSlot: { voice: { ok: true } } }));
    const dep = d.D.lex.find((L) => L.pos === 'V' && /μαι$/.test(L.head.split(',')[0].trim())), act = d.D.lex.find((L) => L.pos === 'V' && /ω$/.test(L.head.split(',')[0].trim()));
    const v1 = box(await m.missLines('f:none:1', { strongs: dep.n }, { perSlot: { voice: { ok: false } } })), v2 = box(await m.missLines('f:none:1', { strongs: act.n }, { perSlot: { voice: { ok: false } } })), v3 = box(await m.missLines('f:none:1', { strongs: dep.n }, { perSlot: { voice: { ok: true } } }));
    return { two, three, v1, v2, v3, dep: dep.head };
  });
  ok(ml.two.length === 0, 'two misses: no note');
  ok(ml.three.length === 1 && /missed this form 3 of the 3 times it was asked\./.test(ml.three[0]) && /#\/learn\/charts\/run\/aor2-act/.test(ml.three[0]) && /Drill the .* forms/.test(ml.three[0]), 'three misses: the count and a drill on its paradigm', ml.three[0].slice(0, 200));
  ok(ml.v1.length === 1 && /Active meaning, middle or passive form/.test(ml.v1[0]) && /-μαι ending/.test(ml.v1[0]), 'a voice miss on a -μαι verb: the active-meaning note', ml.dep);
  ok(ml.v2.length === 0 && ml.v3.length === 0, 'no such note for a verb without -μαι, or when voice was right');
  // 5) a failure while showing an answer never strands the learner
  await p.evaluate(async () => { const k = await import('./js/know.js'); await k.setSetting('parseMode', 'quick'); await k.setGate('verbs', true); });
  await p.goto(URL + '#/home'); await p.goto(URL + '#/parse/run/mix/noun'); await p.reload(); await p.waitForSelector('.srow');
  await p.evaluate(async () => { const m = await import('./js/know.js'); m.K.cards.clear(); });
  await p.evaluate(async () => { const s = await import('./js/store.js'); const orig = s.store.set; s.store.set = async (k, v) => { if (k === 'daily') throw new Error('disk full'); return orig.call(s.store, k, v); }; });
  for (const row of await p.locator('.srow').all()) await row.locator('button').first().click();
  await p.click('button.primary.block:has-text("Check")'); await p.waitForSelector('.fb', { timeout: 5000 }).catch(() => {});
  const fbText = (await p.locator('.fb').first().textContent().catch(() => '')) || '';
  ok(/Something went wrong showing this answer\.disk full/.test(fbText.replace(/\s+/g, '')) || /Something went wrong/.test(fbText), 'a failure while recording the answer shows a message', fbText.slice(0, 80));
  const cont = p.locator('#view .btn.primary').first(); ok(await cont.count() === 1, 'and a Continue button'); 
  // 4) the check-in note in Settings
  await p.evaluate(async () => { const k = await import('./js/know.js'), s = await import('./js/store.js'); await k.setSetting('probeRate', 0.2);
    const rows = Array.from({ length: 100 }, (_, i) => ({ t: Date.now() - (200 - i) * 1000, id: 'w:' + (3000 + i), g: i < 2 ? 1 : 4, k: 'probe', ms: 3000 })); await s.store.addLog(rows); });
  await p.goto(URL + '#/home'); await p.goto(URL + '#/settings'); await p.waitForSelector('.tipnote', { state: 'attached', timeout: 8000 }).catch(() => {}); await p.evaluate(() => document.querySelectorAll('details').forEach((d) => { d.open = true; }));
  const tip = await p.$('.tipnote'); ok(!!tip, 'Settings offers fewer check-ins when 98 of the last 100 were right');
  if (tip) { ok(/Right 98 of your last 100\./.test(await tip.textContent()), 'with the real count', (await tip.textContent()).trim()); await p.click('.tipnote button'); await p.waitForTimeout(500);
    ok((await p.evaluate(async () => (await import('./js/know.js')).setting('probeRate'))) === 0.06 && !(await p.$('.tipnote')), 'Switch to Light sets Light and the note goes away'); }
  ok(/Check-ins/.test(await p.textContent('#view')) && !/Spot-checks/.test(await p.textContent('#view')), 'the setting is called Check-ins');
  ok(errs.length === 0, 'no page errors', errs.join('|'));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
