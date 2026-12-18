// A day's vocabulary reviews are one round; the rest wait for "Study more today" (and those count): node tools/test_dayround.js (server on :8123)
const { chromium } = require('playwright');
const URL = 'http://localhost:8123/lexiko/';
let fails = 0; const ok = (c, m, x = '') => { console.log((c ? '  ok  ' : '  FAIL ') + m + (x ? ' ' + x : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#nav a[data-tab]', { timeout: 60000 });
  await p.evaluate(async () => {
    const k = await import('./js/know.js'), F = await import('./js/fsrs.js'), { clockNow } = await import('./js/clock.js'), { D } = await import('./js/data.js');
    await k.setLevel(100); await k.setSetting('levelAsked', true); await k.setSetting('sessionSize', 25); await k.setSetting('wordsPace', 'fixed'); await k.setSetting('newPerDay', 0);
    const now = clockNow(); let i = 0;
    for (const L of D.lex.slice(0, 80)) { const c = { ...F.newCard('w:' + L.n), state: 'review', stability: 20, reps: 3, last: now - 5 * 864e5, due: now - (80 - i++) * 3600e3 / 4 }; k.K.cards.set(c.id, c); }
  });
  const st = () => p.evaluate(async () => { const k = await import('./js/know.js'); const due = k.dueCards(); return { due: due.length, ids: due.map((c) => c.id), plan: k.dailyPlan(), prog: k.wordsDayProgress(), sl: (k.K.daily[Object.keys(k.K.daily).pop()] || {}).sl }; });
  const s0 = await st();
  ok(s0.due === 30 && s0.plan.due === 30, '80 are overdue: today is one round of 30', s0.due + ' / plan ' + s0.plan.due);
  ok(s0.prog.total === 30 && s0.prog.done === 0, 'the day total is the round, not the backlog', JSON.stringify(s0.prog));
  const oldest = await p.evaluate(async () => { const k = await import('./js/know.js'); return [...k.K.cards.values()].filter((c) => c.id.startsWith('w:') && k.liveWord(c)).sort((a, b) => a.due - b.due).slice(0, 30).map((c) => c.id); });
  ok(JSON.stringify([...s0.ids].sort()) === JSON.stringify([...oldest].sort()), 'the round is the 30 most overdue');
  await p.evaluate(async () => { const k = await import('./js/know.js'); for (const c of k.dueCards()) await k.rate(+c.id.slice(2), 3, 'review'); });
  const s1 = await st();
  ok(s1.due === 0 && s1.plan.due === 0, 'after the round nothing is due: the day is done, no second round', s1.due + ' / plan ' + s1.plan.due);
  await p.goto(URL + '#/learn/words'); await p.waitForTimeout(600);
  const t = await p.evaluate(() => document.body.innerText);
  ok(/done for today/i.test(t) && /Want to keep going\?/.test(t), 'the page says done and offers more as a choice', '');
  ok(/Study \d+ more words/.test(t), 'a button offers the extra round', (t.match(/Study \d+ more words?/) || [''])[0]);
  const extra = await p.evaluate(async () => { const k = await import('./js/know.js'); await k.unlockMore('words'); const n0 = k.dueCards().length, live = [...k.K.cards.values()].filter((c) => k.liveWord(c)).length; const ids = k.dueCards().slice(0, 5).map((c) => +c.id.slice(2)); const before = k.K.cards.get('w:' + ids[0]).reps; for (const n of ids) await k.rate(n, 3, 'review'); return { live, n0, before, after: k.K.cards.get('w:' + ids[0]).reps, last: k.K.cards.get('w:' + ids[0]).last > Date.now() - 6e4, log: (await (await import('./js/store.js')).allReviews?.().catch(() => null) || []).length }; });
  ok(extra.n0 === 30, 'Study more today adds one round of 30, not the whole backlog', extra.n0 + ' of ' + (extra.live - 30) + ' waiting');
  ok(extra.after === extra.before + 1 && extra.last, 'an extra review is scheduled and counted like any other', JSON.stringify(extra));
  const again = await p.evaluate(async () => { const k = await import('./js/know.js'); for (const c of k.dueCards()) await k.rate(+c.id.slice(2), 3, 'review'); const left = k.dueCards().length; await k.unlockMore('words'); return { left, next: k.dueCards().length, waiting: [...k.K.cards.values()].filter((c) => k.liveWord(c) && c.state === 'review' && c.last < Date.now() - 864e5).length }; });
  ok(again.left === 0, 'finishing the extra round ends it: nothing runs on by itself', String(again.left));
  ok(again.next === again.waiting, 'a second press adds the next round (what is left)', again.next + ' / ' + again.waiting);
  ok(errs.length === 0, 'no page errors', errs.join('|'));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
