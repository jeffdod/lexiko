// Tapping a tab in the middle of a quiz asks first: node tools/test_leavequiz.js (server on :8123)
const { chromium } = require('playwright');
const URL = 'http://localhost:8123/lexiko/';
let fails = 0; const ok = (c, m, x = '') => { console.log((c ? '  ok  ' : '  FAIL ') + m + (x ? ' ' + x : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 390, height: 900 } })).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#nav a[data-tab]', { timeout: 60000 });
  await p.evaluate(async () => { const k = await import('./js/know.js'); await k.setLevel(100); await k.setSetting('levelAsked', true); await k.setSetting('parseAsked', true); await k.setSetting('gates', k.allGatesOpen()); });
  const dlg = () => p.locator('dialog[open]');
  // a scheduled session: the dialog says answers are saved
  await p.goto(URL + '#/home'); await p.goto(URL + '#/learn/daily'); await p.waitForSelector('.qwrap');
  await p.click('#nav a[data-tab="home"]'); await p.waitForTimeout(200);
  ok(await dlg().count() === 1 && /Leave this quiz\?/.test(await dlg().textContent()) && /Your answers so far are saved/.test(await dlg().textContent()), 'tapping a tab in a quiz asks first');
  ok(location_hash(await p.url()).startsWith('#/learn/daily'), 'and the quiz is still there', await p.url());
  await p.click('dialog button:has-text("Keep going")'); await p.waitForTimeout(150);
  ok(await dlg().count() === 0 && !!(await p.$('.qwrap')), 'Keep going closes the question and stays in the quiz');
  await p.click('#nav a[data-tab="settings"]'); await p.keyboard.press('Escape'); await p.waitForTimeout(150);
  ok(await dlg().count() === 0 && !!(await p.$('.qwrap')), 'Escape also keeps going');
  await p.click('#nav a[data-tab="study"]'); await p.waitForTimeout(150);
  ok(await dlg().count() === 1, 'tapping the tab you are already in asks too');
  await p.click('dialog button:has-text("Leave quiz")'); await p.waitForTimeout(400);
  ok(!(await p.$('.qwrap')) && await dlg().count() === 0, 'Leave quiz goes to the tab', await p.url());
  // practice only: no claim about saving
  await p.goto(URL + '#/home'); await p.goto(URL + '#/learn/charts/participles/cells/pres-act'); await p.waitForSelector('.qwrap');
  await p.click('#nav a[data-tab="home"]'); await p.waitForTimeout(200);
  const t = await dlg().textContent(); ok(/You are partway through this quiz\./.test(t) && !/saved/.test(t), 'a practice-only quiz does not claim its answers are saved', t.replace(/\s+/g, ' ').trim());
  await p.click('dialog button:has-text("Keep going")');
  // not in a quiz: tabs work as before; and the finish screen leaves freely
  await p.goto(URL + '#/home'); await p.goto(URL + '#/settings'); await p.waitForSelector('#nav a[data-tab]');
  await p.click('#nav a[data-tab="read"]'); await p.waitForTimeout(200);
  ok(await dlg().count() === 0 && /#\/read/.test(await p.url()), 'outside a quiz a tab tap goes straight through');
  await p.goto(URL + '#/home'); await p.goto(URL + '#/learn/charts/participles/cells/pres-act'); await p.waitForSelector('.qwrap');
  await p.click('.qtop button[aria-label="End practice"]'); await p.waitForSelector('h1:has-text("Paradigm practice complete")');
  await p.click('#nav a[data-tab="home"]'); await p.waitForTimeout(200);
  ok(await dlg().count() === 0 && /#\/home/.test(await p.url()), 'the finish screen is left without asking');
  ok(errs.length === 0, 'no page errors', errs.join('|'));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
function location_hash(u) { const i = u.indexOf('#'); return i < 0 ? '' : u.slice(i); }
