// Suggested practice card on Parsing: node tools/test_suggest.js (server on :8123)
const { chromium } = require('playwright');
const URL = 'http://localhost:8123/lexiko/';
let fails = 0; const ok = (c, m, x = '') => { console.log((c ? '  ok  ' : '  FAIL ') + m + (x ? ' ' + x : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#nav a[data-tab]', { timeout: 60000 });
  await p.evaluate(async () => { const k = await import('./js/know.js'); await k.setLevel(100); await k.setSetting('levelAsked', true); await k.setSetting('parseAsked', true); await k.setGate('verbs', true); });
  const card = async () => { await p.goto(URL + '#/home'); await p.goto(URL + '#/parse'); await p.waitForTimeout(900); return p.evaluate(() => { const c = [...document.querySelectorAll('.card')].find((x) => /Suggested practice/.test(x.textContent)); return c ? { text: c.innerText.replace(/\n+/g, ' | '), links: [...c.querySelectorAll('a')].map((a) => a.getAttribute('href')) } : null; }); };
  // 1) nothing missed: only the "unlock next" row (a drill link), no "Missing lately"
  let c = await card();
  ok(c && /to unlock next/i.test(c.text) && !/missing lately/i.test(c.text), 'with no misses: only the next kind to unlock', c && c.text);
  ok(c && c.links.length === 1 && /^#\/learn\/charts\/(participles|infinitives|subjunctive|imperative)\/run/.test(c.links[0]), 'its button opens the drill', c && c.links.join(' '));
  // 2) ten misses on one kind: it shows up as "Missing lately" with a practice link
  const key = await p.evaluate(async () => {
    const { D } = await import('./js/data.js'), P = await import('./js/parse.js'), { store } = await import('./js/store.js');
    const by = new Map(); for (const f of D.forms) { const a = (f.an || [])[0]; if (!a || !/^V-/.test(a.m)) continue; const id = 'f:' + f.w + ':' + a.s, k = P.gateKeyOfCard(id); if (!k || !k.startsWith('row:')) continue; (by.get(k) || by.set(k, []).get(k)).push(id); }
    const [k, ids] = [...by].find(([, v]) => v.length >= 10); const now = Date.now();
    await store.addLog(ids.slice(0, 10).map((id, i) => ({ t: now - 1000 * (10 - i), id, g: 1, k: 'parse', ms: 1000 })));
    return k;
  });
  c = await card();
  ok(c && /missing lately/i.test(c.text) && /0 of 10 right/.test(c.text), 'ten misses of one kind: it is suggested', c && c.text);
  ok(c && c.links.some((l) => l === '#/parse/run/row/' + key.slice(4)), 'its button opens a practice session of that kind', (c && c.links.join(' ')) + ' ' + key);
  // 3) the practice link works
  await p.goto(URL + '#/home'); await p.goto(URL + '#/parse/run/row/' + key.slice(4)); await p.waitForTimeout(800);
  ok(/Parse|WHICH|Tense|verb/i.test(await p.evaluate(() => document.querySelector('#view').innerText)), 'the practice session opens');
  ok(errs.length === 0, 'no page errors', errs.join('|'));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
