// Browser flows through the real page: npm run test:ui (needs Playwright and Chromium).
const { chromium } = require('playwright');
const path = require('path');
/* Beehive is hidden for now; these checks run with every project on show. */
const URL0 = 'file://' + path.resolve(__dirname, '../dist/hive-tool.html') + '?projects=all';
const OUT = require('os').tmpdir() + '/';
let fails = 0;
const ok = (cond, msg, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) fails++; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message + ' @ ' + (e.stack || '').split('\n')[1]));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
  await p.goto(URL0); await p.waitForSelector('.tour [data-t="later"]'); await p.click('.tour [data-t="later"]'); await p.waitForTimeout(300);
  const go = async (t) => { await p.evaluate((t) => { location.hash = '#/' + t; }, t); await p.waitForTimeout(200); };
  const col = (n) => p.locator(`.led[data-col="${n}"] textarea`);
  const typeInto = async (n, text) => { await col(n).fill(text); await p.waitForTimeout(80); };
  const counts = () => p.evaluate(() => Array.from(document.querySelectorAll('#ck-probs .tally button')).map((b) => b.textContent));

  /* ---------- Row check, Beehive ---------- */
  await p.click('[data-project="beehive"]'); await go('check');
  ok(await p.locator('#ck-probs .empty-ok').count() === 1, 'empty row shows no problems');
  await p.click('#ck-load'); await p.click('.menu-pop button:has-text("Example 2")'); await p.waitForTimeout(250);
  ok((await p.textContent('#ck-sum')).includes('Clean'), 'Example 2 loads clean', await counts());
  ok(await p.locator('.toast:has-text("Loaded Example 2")').count() === 1, 'load shows an undo toast');
  // introduce slips in Column 4
  const v4 = await col(4).inputValue();
  await typeInto(4, v4.replace('#1: [Negative restriction breached]', '#1 : [negative restriction breached]'));
  const marks = await p.locator('.led[data-col="4"] .led-hl .pr-warn').count();
  ok(marks >= 2, 'Column 4 shows underlined warnings', marks);
  ok((await p.textContent('#ck-sum')).includes('warning'), 'summary reports warnings');
  // hover the first warning mark
  const box = await p.locator('.led[data-col="4"] .led-hl .pr-warn').first().boundingBox();
  await p.mouse.move(box.x + 4, box.y + box.height / 2); await p.waitForTimeout(150);
  ok(await p.locator('.tip-pop:not([hidden])').count() === 1, 'hovering a mark shows its message', await p.locator('.tip-pop').textContent().catch(() => ''));
  // a single fix from the problem list
  await p.click('#ck-probs [data-pfix]:has-text("Use #1:")'); await p.waitForTimeout(150);
  ok((await col(4).inputValue()).startsWith('#1: [negative'), 'one-click fix repaired the numbering');
  // more slips then Fix all
  await typeInto(5, '#1: T1, T3\n#2: Turn 4\n#3: 2,3,5');
  await typeInto(6, '#1: no\n#2: YES\n#3: Yes');
  await typeInto(8, 'not tailored');
  const before = await p.textContent('#ck-sum');
  ok(/Fix all format slips \(\d+\)/.test(before), 'Fix all is offered', before.match(/Fix all format slips \(\d+\)/));
  await p.click('#ck-fixall'); await p.waitForTimeout(250);
  ok((await p.textContent('#ck-sum')).includes('Clean'), 'Fix all makes the row clean', await counts());
  ok((await col(5).inputValue()) === '#1: 1, 3\n#2: 4\n#3: 2, 3, 5', 'Column 5 fixed exactly', await col(5).inputValue());
  ok((await col(8).inputValue()) === '3. Not tailored to the country', 'Column 8 fixed exactly');
  await p.click('.toast:has-text("Fixed") button'); await p.waitForTimeout(250);
  ok((await col(6).inputValue()) === '#1: no\n#2: YES\n#3: Yes', 'Undo restores the slips');
  // a real error: wrong tag order + last turn
  await p.click('#ck-fixall'); await p.waitForTimeout(200);
  await p.fill('#ck-last', '4'); await p.waitForTimeout(150);
  ok((await p.textContent('#ck-probs')).includes('after the last turn of this chat (4)'), 'last turn flags turn 5');
  await p.fill('#ck-last', ''); await p.waitForTimeout(100);
  // cursor on a problem shows it in the footer
  await typeInto(3, 'Instruction folowing, Language & locale fit, Clarifications and check-ins');
  await col(3).click({ position: { x: 30, y: 15 } }); await p.waitForTimeout(150);
  ok((await p.textContent('.led[data-col="3"] .led-foot')).includes('is not an L2'), 'cursor footer explains the error', await p.textContent('.led[data-col="3"] .led-foot'));
  await p.click('.led[data-col="3"] .led-foot [data-efix]'); await p.waitForTimeout(150);
  ok((await col(3).inputValue()).startsWith('Instruction following,'), 'footer fix applies "did you mean"');
  // checklist
  ok(await p.locator('#ck-list .chk li').count() === 15, 'Beehive comparison checklist has 15 items', await p.locator('#ck-list .chk li').count());
  await p.check('#ck-list input[type=checkbox] >> nth=0'); await p.waitForTimeout(100);
  ok((await p.textContent('#ck-list .chip')).includes('/ 15'), 'checklist counts', await p.textContent('#ck-list .chip'));
  await p.screenshot({ path: OUT + 'flow-check.png' });

  /* ---------- Issues builder, Beekeeper ---------- */
  await p.click('[data-project="beekeeper"]'); await go('issues');
  await p.click('[data-sat="3"]'); await p.waitForTimeout(100);
  const pick = p.locator('.slot >> nth=0').locator('.tp input');
  await pick.fill('it said it saved the draft but did not'); await p.waitForTimeout(150);
  const first = await p.locator('.tp-list .tp-opt >> nth=0').textContent();
  ok(first.includes('[Action dishonesty]'), 'tag search: "it said it saved the draft" → [Action dishonesty]', first.slice(0, 60));
  await pick.press('Enter'); await p.waitForTimeout(150);
  ok(await p.locator('.slot >> nth=0').locator('.tp-chosen').count() === 1, 'the tag is chosen');
  await p.fill('.slot >> nth=0 >> [data-f="text"]', 'In Turn 3 the agent said "I saved the draft in your Gmail", but the Drafts folder was empty.');
  await p.fill('.slot >> nth=0 >> [data-f="turns"]', 'T3, 5'); await p.waitForTimeout(150);
  const outs = await p.$$eval('#is-out pre', (e) => e.map((x) => x.textContent));
  ok(outs[0] === 'Neither satisfied nor dissatisfied' && outs[1] === 'Factuality & Grounding' && outs[2].startsWith('#1: [Action dishonesty] - In Turn 3') && outs[3] === '#1: 3, 5', 'Columns 2 to 5 are composed exactly', outs);
  await p.click('#is-add'); await p.waitForTimeout(100);
  const pick2 = p.locator('.slot >> nth=1').locator('.tp input');
  await pick2.fill('answered in english'); await p.waitForTimeout(150);
  ok((await p.locator('.tp-list .tp-opt >> nth=0').textContent()).includes('[Language adherence error]'), 'tag search: "answered in english" → [Language adherence error]');
  await pick2.press('Enter'); await p.waitForTimeout(100);
  await p.fill('.slot >> nth=1 >> [data-f="text"]', 'The agent switched to English in Turn 4 although the user wrote in French throughout.');
  await p.fill('.slot >> nth=1 >> [data-f="turns"]', '4'); await p.waitForTimeout(100);
  await p.click('.slot >> nth=1 >> [data-act="up"]'); await p.waitForTimeout(150);
  const outs2 = await p.$$eval('#is-out pre', (e) => e.map((x) => x.textContent));
  ok(outs2[1] === 'Language & locale fit, Factuality & Grounding' && outs2[3] === '#1: 4\n#2: 3, 5', 'moving an issue up reorders Columns 3 to 5', outs2);
  ok((await p.textContent('#is-probs')).includes('critical failure'), 'a critical failure must stay Issue #1 (Beekeeper)');
  await p.click('.slot >> nth=0 >> [data-act="down"]'); await p.waitForTimeout(150);
  const outs3 = await p.$$eval('#is-out pre', (e) => e.map((x) => x.textContent));
  ok(outs3[1] === 'Factuality & Grounding, Language & locale fit' && outs3[3] === '#1: 3, 5\n#2: 4', 'moving it back down', outs3);
  ok(await p.locator('#is-probs .pitem.error').count() === 0, 'no errors in the builder', await p.textContent('#is-probs'));
  await p.screenshot({ path: OUT + 'flow-issues.png' });
  // the Row check sees the same text
  await go('check');
  ok((await col(3).inputValue()) === 'Factuality & Grounding, Language & locale fit', 'Paste to check shows what the builder wrote');

  /* ---------- Rubric builder, Beehive ---------- */
  await p.click('[data-project="beehive"]'); await go('rubric');
  await p.click('.echip:has-text("Model B")'); await p.waitForTimeout(150);
  await p.click('.crit >> nth=0 >> [data-v="Yes"]'); await p.fill('.crit >> nth=0 >> [data-f="turns"]', '2, 5'); await p.fill('.crit >> nth=0 >> [data-f="why"]', 'saved the draft in Gmail and left it unsent');
  await p.click('.crit >> nth=1 >> [data-v="No"]'); await p.fill('.crit >> nth=1 >> [data-f="turns"]', '3');
  await p.selectOption('.crit >> nth=1 >> [data-f="flag"]', 'Unprompted requirement');
  await p.click('.crit >> nth=2 >> [data-v="N/R"]'); await p.waitForTimeout(150);
  const r6 = await p.$$eval('#rb-out pre', (e) => e.map((x) => x.textContent));
  ok(r6[0] === '#1: Yes\n#2: No [FLAG: Unprompted requirement]\n#3: N/R' && r6[1] === '#1: Turns: 2, 5. Saved the draft in Gmail and left it unsent\n#2: Turns: 3\n#3: N/R', 'Columns 6 and 7 are composed exactly (Beehive)', r6);
  ok((await p.textContent('#rb-grid')).includes('1/3'), 'the at-a-glance grid counts Yes');

  /* ---------- Country fit, Beehive ---------- */
  await go('fit');
  await p.click('[data-fit="3"]'); await p.waitForTimeout(100);
  ok(await p.locator('[data-w="good"] input[data-na]').isChecked() && await p.locator('[data-w="good"] input[data-na]').isDisabled(), 'with 3, Column 9 is locked to N/A');
  await p.selectOption('[data-w="bad"] select', 'Units, currency, dates & formatting conventions');
  await p.fill('[data-w="bad"] [data-f="text"]', 'Quoted every price in USD and distances in miles to a user in Canada, instead of CAD and kilometres.'); await p.waitForTimeout(150);
  const f = await p.$$eval('#cf-out pre', (e) => e.map((x) => x.textContent));
  ok(f[0] === '3. Not tailored to the country' && f[1] === 'N/A' && f[2].startsWith('[Units, currency, dates & formatting conventions]: Quoted'), 'Columns 8 to 10 composed', f);

  /* ---------- Ranking, Beekeeper ---------- */
  await p.click('[data-project="beekeeper"]'); await p.click('[data-new]'); await p.waitForTimeout(200);
  await go('ranking');
  await p.selectOption('[data-sat="Agent Gemini"]', '4'); await p.selectOption('[data-sat="Muse"]', '2'); await p.selectOption('[data-sat="Dots"]', '4'); await p.waitForTimeout(150);
  ok((await p.textContent('#rk-res')).includes('Break the tie'), 'a tie asks to be broken');
  await p.click('button[data-r="r1"][data-w="="]'); await p.waitForTimeout(80);
  await p.click('button[data-r="r2"][data-w="Agent Gemini"]'); await p.waitForTimeout(150);
  const pods = await p.$$eval('.pod strong', (e) => e.map((x) => x.textContent));
  ok(pods.join(',') === 'Agent Gemini,Dots,Muse', 'tie broken on Trust → order', pods);
  const good = 'Agent Gemini is best (1st), Dots is middle (2nd), and Muse is worst (3rd). Agent Gemini and Dots both rated 4; Dots invented a statistic in T2 while Agent Gemini had no factual errors, so Trust decided it. Muse ranks last because it gave the wrong prices in T4 and never fixed them, which failed the rubric.';
  await p.fill('#rk-ed textarea', good); await p.waitForTimeout(200);
  ok(await p.locator('#rk-probs .pitem.error, #rk-probs .pitem.warn').count() === 0, 'a good justification passes', await p.textContent('#rk-probs'));
  await p.fill('#rk-ed textarea', good.replace('Agent Gemini is best (1st), Dots is middle (2nd)', 'Dots is best (1st), Agent Gemini is middle (2nd)')); await p.waitForTimeout(200);
  ok((await p.textContent('#rk-probs')).includes('but your ranking has Dots 2nd'), 'a mismatched justification is caught', (await p.textContent('#rk-probs')).slice(0, 160));
  ok(await p.locator('#rk-ed .led-hl .pr-error').count() >= 1, 'the mismatch is underlined in the text');
  await p.screenshot({ path: OUT + 'flow-ranking.png' });

  /* ---------- Tag finder → Issues ---------- */
  await go('tags');
  await p.fill('#tf-q', 'too slow, waited a minute'); await p.waitForTimeout(250);
  ok((await p.locator('.tcard >> nth=0').textContent()).includes('[Excessive latency / slow response]'), 'Beekeeper: "too slow" → latency tag');
  await p.click('.tcard >> nth=0 >> [data-add-tag]'); await p.waitForTimeout(250);
  ok((await p.evaluate(() => location.hash)) === '#/issues' && (await p.textContent('.slot .tp-chosen')).includes('Excessive latency'), 'Add to issues opens the builder with the tag');
  await p.click('[data-project="beehive"]'); await go('tags');
  await p.fill('#tf-q', 'too slow'); await p.waitForTimeout(250);
  ok(!(await p.textContent('#tf-res')).includes('Excessive latency'), 'Beehive has no latency tag');

  /* ---------- File names, Beehive ---------- */
  await go('files');
  await p.click('[data-m="b"]'); await p.waitForTimeout(100);
  await p.fill('[data-f="count"]', '2'); await p.fill('[data-f="ext"]', 'pdf'); await p.click('#fn-add'); await p.waitForTimeout(100);
  const names = await p.$$eval('.files li span', (e) => e.map((x) => x.textContent));
  ok(names.join(' ') === 'model_b_turn1_file1.pdf model_b_turn1_file2.pdf model_b_turn2_file1.pdf', 'file names', names);

  /* ---------- single-model, theme, persistence ---------- */
  await p.click('[data-type="single"]'); await go('ranking');
  ok((await p.textContent('.main')).includes('No ranking step'), 'single-model: no ranking');
  await go('check');
  ok(await p.locator('.echip').count() === 1, 'single-model: one model in the bar');
  await p.click('[data-type="comparison"]');
  await p.click('[data-theme-btn]'); await p.waitForTimeout(100);
  ok((await p.getAttribute('html', 'data-theme')) === 'light', 'theme switches to light');
  await go('check'); await p.click('.echip:has-text("Model A")'); await p.waitForTimeout(100);
  await p.screenshot({ path: OUT + 'flow-light.png' });
  await p.reload(); await p.waitForTimeout(400);
  ok((await p.getAttribute('html', 'data-theme')) === 'light' && (await col(2).inputValue()) === 'Neither satisfied nor dissatisfied', 'reload keeps theme, project and drafts');
  await p.click('[data-new]'); await p.waitForTimeout(200);
  ok((await col(2).inputValue()) === '', 'New task clears the drafts');
  await p.click('.toast:has-text("new") button'); await p.waitForTimeout(250);
  ok((await col(2).inputValue()) === 'Neither satisfied nor dissatisfied', 'Undo brings them back');

  console.log('\nERRORS:', errs.length ? errs.join('\n') : 'none');
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exitCode = fails || errs.length ? 1 : 0;
  await b.close();
})();
