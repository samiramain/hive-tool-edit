// Step by step, the UK side by side and Paste to check: npm run test:ui (needs Playwright and Chromium).
const { chromium } = require('playwright');
const path = require('path');
const URL0 = 'file://' + path.resolve(__dirname, '../dist/hive-tool.html');
let fails = 0;
const ok = (cond, msg, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) fails++; };

(async () => {
  const b = await chromium.launch();
  const errs = [];
  for (const vp of [{ width: 1366, height: 900, name: 'desktop' }, { width: 390, height: 844, name: 'phone', mobile: true }]) {
    const ctx = await b.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: !!vp.mobile, hasTouch: !!vp.mobile });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
    await p.goto(URL0 + '?project=beekeeper#/steps');
    await p.waitForSelector('.tour [data-t="later"]'); await p.click('.tour [data-t="later"]'); await p.waitForTimeout(200);
    const L = vp.name + ': ';
    const foot = () => p.textContent('#wz-foot');
    const steps = () => p.$$eval('#wz-nav button', (x) => x.map((b) => b.textContent.replace(/\s+/g, ' ').trim()));

    /* CA & AU: 12 steps, from the task type to the result */
    let s = await steps();
    ok(s.length === 12 && /Your task/.test(s[0]) && /Gemini · issues/.test(s[1]) && /Ranking/.test(s[10]) && /Result/.test(s[11]), L + 'CA & AU: 12 steps, your task to the result', s);
    ok(/Step 1 of 12/.test(await p.textContent('.wz-prog')), L + 'progress reads Step 1 of 12');
    await p.click('#wz-foot [data-go="1"]'); await p.waitForTimeout(250);
    ok((await p.textContent('.wz-step h2')).includes('Agent Gemini: satisfaction and issues') && /Not filled in yet/.test(await foot()), L + 'Start opens the first model, not filled in yet');

    /* A 5 passes the issues step */
    await p.click('[data-sat="5"]'); await p.waitForTimeout(200);
    ok(/This step passes/.test(await foot()), L + 'Very satisfied: the step passes', await foot());

    /* Country fit: 3 with no comment is an error, with a "why" that scrolls to what to fix */
    await p.click('#wz-foot [data-go="2"]'); await p.waitForTimeout(250);
    ok((await p.textContent('.wz-step h2')).includes('Agent Gemini: country fit'), L + 'Next opens country fit');
    await p.click('[data-fit="3"]'); await p.waitForTimeout(200);
    ok(/error/.test(await foot()) && await p.locator('#wz-foot [data-why]').count() === 1, L + 'Country fit 3 with an empty bad field fails, and says why', await foot());
    await p.selectOption('[data-w="bad"] select', 'Units, currency, dates & formatting conventions');
    await p.fill('[data-w="bad"] [data-f="text"]', 'Quoted every price in USD instead of CAD.'); await p.waitForTimeout(250);
    ok(/This step passes|warning/.test(await foot()) && !/error/.test(await foot()), L + 'with a [Category]: Comment line it has no errors', await foot());
    const dot = await p.getAttribute('#wz-nav [data-step="2"] .dot', 'class');
    ok(!/empty/.test(dot), L + 'the step’s dot in the list shows its state', dot);

    /* The result: not ready, with a way back to each step */
    await p.click('#wz-nav [data-step="11"]'); await p.waitForTimeout(300);
    ok(/Not ready yet/.test(await p.textContent('.wz-step')), L + 'the result says what is left');
    await p.click('.wz-left [data-go] >> nth=0'); await p.waitForTimeout(250);
    ok(!/Result/.test(await p.textContent('.wz-step h2')), L + '“Go to step” jumps back');
    const over = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(over <= 1, L + 'nothing wider than the screen', over);

    /* UK: two models and the side by side */
    await p.click('#wz-nav [data-step="0"]'); await p.waitForTimeout(200);
    await p.click('[data-ttype="uk"]'); await p.waitForTimeout(300);
    s = await steps();
    ok(s.length === 9 && /SxS/.test(s[7]) && !s.some((x) => /Dots/.test(x)), L + 'UK: 9 steps, two models and the SxS', s);
    await p.click('#wz-nav [data-step="7"]'); await p.waitForTimeout(300);
    ok((await p.textContent('.wz-step')).includes('SxS Preference') && /Not filled in yet/.test(await foot()), L + 'the SxS step is there, not filled in');
    await p.selectOption('[data-sat="Muse"]', '2'); await p.waitForTimeout(150);
    await p.click('[data-pick="Agent Gemini is somewhat better"]'); await p.waitForTimeout(150);
    await p.fill('#sx-j textarea', 'Agent Gemini is somewhat better: it completed the booking on Trainline in T3, while Muse only explained the steps (T2, T4). Muse also quoted a fare in USD in T5.'); await p.waitForTimeout(250);
    ok(/This step passes/.test(await foot()), L + 'a preference that follows the scores, with turns, passes', await foot());
    await p.click('[data-pick="Muse is much better"]'); await p.waitForTimeout(200);
    ok((await p.textContent('#sx-probs')).includes('goes against the satisfaction scores'), L + 'a preference against the scores is flagged');
    const fields = await p.$$eval('#sx-out pre', (e) => e.map((x) => x.textContent));
    ok(fields[0] === 'Muse is much better' && fields[1].startsWith('Agent Gemini is somewhat better'), L + 'the SxS fields are ready to copy', fields);
    await p.click('#wz-nav [data-step="0"]'); await p.waitForTimeout(200);
    await p.click('[data-ttype="caau"]'); await p.waitForTimeout(250);

    /* Paste to check */
    await p.evaluate(() => { location.hash = '#/check'; }); await p.waitForTimeout(300);
    ok((await p.textContent('.th h1')).trim() === 'Paste to check', L + 'the Row check is now Paste to check');
    await ctx.close();
  }
  console.log('\nERRORS:', errs.length ? [...new Set(errs)].join('\n') : 'none');
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exitCode = fails || errs.length ? 1 : 0;
  await b.close();
})();
