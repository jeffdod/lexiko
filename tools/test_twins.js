// Masculine and neuter twins in the genitive and dative: node tools/test_twins.js (server on :8123)
const { chromium } = require('playwright');
const URL = 'http://localhost:8123/lexiko/';
let fails = 0; const ok = (c, m, x = '') => { console.log((c ? '  ok  ' : '  FAIL ') + m + (x ? ' ' + x : '')); if (!c) fails++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext()).newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(URL); await p.waitForSelector('#nav a[data-tab]', { timeout: 60000 });
  const r = await p.evaluate(async () => {
    const pm = await import('./js/parse-model.js'), d = await import('./js/data.js'), F = d.D.forms, { members } = pm.groupForms(F);
    const plain = (s) => s.replace(/­/g, '').normalize('NFC');
    const find = (w) => { for (const [, ids] of members) if (plain(F[ids[0]].w) === w) return pm.buildItem(pm.mergeForms(F, ids)); };
    const it = find('πιστευόντων'), codes = it.valid.map((v) => v.code);
    const ans = (g) => ({ case: 'G', number: 'P', gender: g, tense: 'P', voice: 'A', mood: 'P' });
    const neut = pm.check(it, ans('N')), masc = pm.check(it, ans('M')), fem = pm.check(it, ans('F'));
    const dep = find('ἤρξατο'), dc = dep.valid.map((v) => v.code), da = (v) => ({ tense: 'A', voice: v, mood: 'I', person: '3', number: 'S' });
    const depM = pm.check(dep, da('M')).full, depD = pm.check(dep, da('D')).full, depP = pm.check(dep, da('P')).full, depA = pm.check(dep, da('A')).full;
    const lyo = find('ἔλυσεν'); const lyoD = lyo ? pm.check(lyo, { tense: 'A', voice: 'D', mood: 'I', person: '3', number: 'S' }).full : null;
    const adel = find('ἀδελφοί'), ar = pm.check(adel, { case: 'N', number: 'P', gender: 'M' }), soft = Object.entries(ar.perSlot).filter(([, v]) => v.soft);
    let softErr = null, softTxt = null; try { softTxt = pm.softNote(soft, ar.best); } catch (e) { softErr = e.message; }
    const vsoft = pm.softNote([['voice', {}]], { slots: { voice: 'E' } });
    // every other cell is left alone: the nominative singular, the feminine, the nouns
    let wrongTwins = 0, twins = 0, total = 0;
    for (const [, ids] of members) { const x = pm.buildItem(pm.mergeForms(F, ids)); if (!x) continue; total++; for (const v of x.valid) if (v.twin) { twins++; if (!/^(V-\d?[A-Z]{2}P-|A-)[GD][SP][MN]/.test(v.code) && !/^V-\d?[PIFARL][DO]/.test(v.code)) wrongTwins++; } }
    return { softErr, softTxt, vsoft, adelFull: ar.full, dc, depM, depD, depP, depA, lyoD, codes, neut: neut.full, masc: masc.full, fem: fem.full, twin: pm.twinCode('V-PAP-GPM'), twin2: pm.twinCode('A-DSN-C'), none: [pm.twinCode('V-PAP-NSM'), pm.twinCode('V-PAP-GPF'), pm.twinCode('N-GPM'), pm.twinCode('V-PAI-3S'), pm.twinCode('A-NSM')], wrongTwins, twins, total };
  });
  ok(r.codes.includes('V-PAP-GPM') && r.codes.includes('V-PAP-GPN'), 'πιστευόντων accepts masculine and neuter', r.codes.join(' '));
  ok(r.neut && r.masc && !r.fem, 'a neuter answer is fully right, masculine too, feminine is not');
  ok(r.twin === 'V-PAP-GPN' && r.twin2 === 'A-DSM-C', 'twins keep the rest of the code', r.twin + ' ' + r.twin2);
  ok(r.none.every((x) => x === null), 'no twin where the forms differ (nominative, feminine, nouns, finite verbs)', JSON.stringify(r.none));
  ok(r.twins > 400 && r.wrongTwins === 0, 'twins are added across the data, only in those cells and deponent voices', r.twins + ' of ' + r.total + ' forms');
  ok(r.dc.includes('V-AMI-3S') && r.dc.includes('V-ADI-3S'), 'ἤρξατο lists middle and middle deponent', r.dc.join(' '));
  ok(r.depM && r.depD && !r.depP && !r.depA, 'middle and middle deponent are right; passive and active are not');
  ok(r.lyoD !== true, 'an ordinary verb gets no deponent reading', String(r.lyoD));
  ok(r.adelFull && !r.softErr && /plural, the vocative/.test(r.softTxt || ''), 'ἀδελφοί answered nominative: accepted, with a case note and no crash', r.softErr || r.softTxt);
  ok(/middle or passive/.test(r.vsoft), 'the voice note still names the voice', r.vsoft);
  ok(errs.length === 0, 'no page errors', errs.join('|'));
  await b.close(); console.log(fails ? fails + ' FAILED' : 'ALL OK'); process.exit(fails ? 1 : 0);
})();
