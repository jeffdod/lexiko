// New words wait while a day's worth of the newest ones are unproven: node tools/test_unsolid.js (server on :8123)
const { chromium } = require('playwright');
const URL = 'http://localhost:8123/lexiko/';
let fails = 0; const ok = (c, m, x = '') => { console.log((c ? '  ok  ' : '  FAIL ') + m + (x ? ' ' + x : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 844 } })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#nav a[data-tab]', { timeout: 60000 });
  const r = await p.evaluate(async () => {
    const k = await import('./js/know.js'), F = await import('./js/fsrs.js'), { clockNow } = await import('./js/clock.js'), { D } = await import('./js/data.js');
    await k.setLevel(100); for (const [a, v] of [['levelAsked', true], ['parseAsked', true], ['newPerDay', 5], ['wordsPace', 'auto'], ['wordsPause', false]]) await k.setSetting(a, v);
    const now = clockNow(), DAY = 864e5, ids = D.lex.filter((L) => k.liveWord({ id: 'w:' + L.n })).slice(0, 60).map((L) => L.n);
    const mk = (n, o) => k.K.cards.set('w:' + n, { ...F.newCard('w:' + n), state: 'review', stability: 3, reps: 2, ...o });
    const out = {}; const left = () => k.wordsPace().left;
    out.empty = { u: k.unsolidNew(), left: left() };
    for (const n of ids.slice(0, 4)) mk(n, { born: now - DAY, last: now - DAY, due: now - 1000, src: 'review', solid: false });
    out.four = { u: k.unsolidNew(), left: left() };
    delete k.K.daily[Object.keys(k.K.daily)[0]]; 
    mk(ids[4], { born: now - DAY, last: now - DAY, due: now - 1000, src: 'review', solid: false });
    k.K.daily = {}; out.five = { u: k.unsolidNew(), left: left(), why: k.wordsPace().why, slow: k.wordsPace().slow, unsolid: k.wordsPace().unsolid };
    out.more = await (async () => { await k.unlockMore('words'); return left(); })();
    for (const n of ids.slice(0, 5)) await k.rate(n, 3, 'review');                       // answered correctly today, a later day than they were introduced
    out.after = { u: k.unsolidNew(), solid: ids.slice(0, 5).every((n) => k.K.cards.get('w:' + n).solid === true), left: left() };
    const n2 = ids[5]; mk(n2, { born: now - DAY, last: now - DAY, due: now - 1000, src: 'review', solid: false }); await k.rate(n2, 1, 'review');
    out.missed = k.K.cards.get('w:' + n2).solid;
    mk(ids[6], { born: now - 2 * DAY, last: now - 2 * DAY, due: now - 1000, src: 'probe', solid: false }); mk(ids[7], { born: now - 20 * DAY, last: now - 20 * DAY, due: now - 1000, src: 'review', solid: false }); mk(ids[8], { born: now - 3000, last: now - 3000, due: now + DAY, src: 'review', solid: false });
    mk(ids[9], { born: now - 2 * DAY, stability: 30, last: now - DAY, due: now + 20 * DAY, src: 'review' }); delete k.K.cards.get('w:' + ids[9]).solid;
    out.skips = k.unsolidNew();
    await k.setSetting('wordsPace', 'fixed'); out.fixed = k.wordsPace().n; await k.setSetting('wordsPace', 'auto');
    return out;
  });
  ok(r.empty.u === 0 && r.empty.left === 5, 'nothing unproven: five new words open', JSON.stringify(r.empty));
  ok(r.four.u === 4 && r.four.left === 5, 'four unproven is under a day’s worth: new words still open', JSON.stringify(r.four));
  ok(r.five.u === 5 && r.five.left === 0 && r.five.unsolid === 5 && r.five.slow, 'five unproven (one day’s worth): new words wait', JSON.stringify(r.five));
  ok(/^5 of your newest words aren’t solid yet, so new words wait until you answer them correctly on another day\.$/.test(r.five.why), 'the note uses the mocked wording', r.five.why);
  ok(r.more === 0, 'Study more today does not open new words while they wait', String(r.more));
  ok(r.after.u === 0 && r.after.solid && r.after.left === 5, 'answered correctly: they are solid and new words open again the same day', JSON.stringify(r.after));
  ok(r.missed === false, 'a miss does not make a word solid', String(r.missed));
  ok(r.skips === 1, 'only the missed word counts: today’s words, known words (check-ins), words older than a week and strong older cards are not counted', String(r.skips));
  ok(r.fixed === 5, 'a fixed pace ignores the rule', String(r.fixed));
  ok(errs.length === 0, 'no page errors', errs.join('|'));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
