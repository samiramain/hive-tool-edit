// The first-timer tour: npm run test:ui (needs Playwright and Chromium).
const { chromium } = require('playwright');
const path = require('path');
/* Beehive is hidden for now; these checks run with every project on show. */
const URL0 = 'file://' + path.resolve(__dirname, '../dist/hive-tool.html') + '?projects=all';
const URLD = 'file://' + path.resolve(__dirname, '../dist/hive-tool.html');
let fails = 0;
const ok = (cond, msg, extra) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); if (!cond) fails++; };

/* Where the spotlight, the card and the step's target are. */
const geometry = (p) => p.evaluate(() => {
  const r = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height }; };
  const tour = document.querySelector('.tour');
  const card = tour && tour.querySelector('.tour-card');
  return {
    open: !!tour, center: !!tour && tour.classList.contains('is-center'), sheet: !!tour && tour.classList.contains('is-sheet'),
    n: tour ? tour.querySelector('.tour-n').textContent : '', title: tour ? tour.querySelector('#tour-t').textContent : '',
    spot: r(tour && tour.querySelector('.tour-spot')), spotOn: !!tour && getComputedStyle(tour.querySelector('.tour-spot')).opacity === '1',
    card: r(card), cardScrolls: !!card && card.scrollHeight > card.clientHeight + 1, btn: r(tour && tour.querySelector('.tour-acts .btn.pri')),
    textB: tour ? tour.querySelector('#tour-b').getBoundingClientRect().bottom : 0, footT: tour ? tour.querySelector('.tour-foot').getBoundingClientRect().top : 0,
    vw: document.documentElement.clientWidth, iw: innerWidth, vh: innerHeight,
    focus: document.activeElement && document.activeElement.textContent.trim(), hash: location.hash,
    over: document.documentElement.scrollWidth - document.documentElement.clientWidth
  };
});
const TARGETS = { 'Pick your project': '.top .seg[aria-label="Project"]', 'New here? Go step by step': '.rail [data-tool="steps"]', 'All the tools, in one place': '.rail', 'Build the issues': '#is-issues .slot', 'Mistakes are underlined': '.led[data-col="4"]', 'Fix the format in one click': '#ck-sum', 'Find any tag': '.tf-search' };
const targetFor = (title, vw) => title === 'Pick your task type' ? (vw <= 760 ? '#top-more' : '.top .seg[aria-label="Task type"]') : TARGETS[title] || (/rating/.test(title) ? '.ebar' : /^Rank|side by side/.test(title) ? '#rk-res' : null);
const rectOf = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom }; }, sel);

/* What a person would notice: the card off screen or covering the spotlight, the spotlight
   off the target or cut short for no reason, the page wider than the screen. */
function judge(g, t, opts) {
  const bad = [];
  if (g.over > 1 || g.iw > g.vw + 1) bad.push('page wider than the screen');
  if (!(g.card.l >= 0 && g.card.t >= 0 && g.card.r <= g.vw + 1 && g.card.b <= g.vh + 1)) bad.push('card off screen');
  if (!(g.btn && g.btn.r <= g.card.r + 1 && g.btn.b <= g.card.b + 1 && g.btn.t >= g.card.t)) bad.push('button hidden');
  if (g.cardScrolls && !opts.mayScroll) bad.push('card has to scroll');
  if (!g.cardScrolls && g.textB > g.footT + 0.5) bad.push('text runs under the buttons');
  if (!t) { bad.push('no target'); return bad; }
  const s = g.spot, c = g.card;
  if (!g.spotOn) bad.push('no spotlight');
  /* The spotlight may be held a few pixels inside the screen edges. */
  if (!(s.l <= Math.max(t.l, 4) + 1 && s.t <= Math.max(t.t, 4) + 1)) bad.push('spotlight not on the target');
  if (s.l < c.r && s.r > c.l && s.t < c.b && s.b > c.t) bad.push('card covers the spotlight');
  if (!(s.r >= Math.min(t.r, g.vw - 4) - 1 || s.r >= c.l - 16)) bad.push('spotlight cut short on the right');
  if (!(s.b >= Math.min(t.b, g.vh - 4) - 1 || s.b >= c.t - 16)) bad.push('spotlight cut short at the bottom');
  const visH = Math.min(t.b, g.vh) - Math.max(t.t, 0), visW = Math.min(t.r, g.vw) - Math.max(t.l, 0);
  if (visH <= 0 || visW <= 0) bad.push('target off screen');
  else if (s.b - s.t < Math.min(visH, 40) || s.r - s.l < Math.min(visW, 120)) bad.push('spotlight too small');
  return bad;
}

async function walk(p, label, expectSteps, opts = {}) {
  let g = await geometry(p);
  const m = /Step 1 of (\d+)/.exec(g.n);
  ok(!!m && +m[1] === expectSteps, `${label}: tour opens at step 1 of ${expectSteps}`, g.n);
  for (let k = 1; k <= expectSteps; k++) {
    g = await geometry(p);
    const sel = targetFor(g.title, g.vw);
    const t = sel ? await rectOf(p, sel) : null;
    const bad = judge(g, t, opts);
    ok(!bad.length, `${label} step ${k} "${g.title}": spotlight on ${sel}, card on screen${g.sheet ? ' (bottom sheet)' : ''}`, bad.length ? { bad, card: g.card, spot: g.spot, t } : undefined);
    if (k === 1) ok(/Next/.test(g.focus), `${label}: the Next button has focus`, g.focus);
    await p.click('.tour [data-t="next"]');
    await p.waitForTimeout(450);
  }
  g = await geometry(p);
  ok(g.center && /ready/.test(g.title) && g.card.t >= 0 && g.card.b <= g.vh + 1 && g.textB <= g.footT + 0.5, `${label}: the last card says you're ready`, g.title);
}

(async () => {
  const b = await chromium.launch();
  const errs = [];
  const watch = (p) => { p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); };

  /* ---------- first visit, with drafts already saved ---------- */
  const ctx = await b.newContext({ viewport: { width: 1360, height: 900 } });
  const saved = { project: 'beehive', p: { beehive: { type: 'comparison', ent: 'Model B', ents: { 'Model A': { cols: { 2: 'Somewhat satisfied', 3: 'Instruction folowing' }, lastTurn: '' }, 'Model B': { cols: { 2: 'Very satisfied' }, lastTurn: '7' } }, just: 'my own justification' } } };
  const p = await ctx.newPage(); watch(p);
  /* Seed saved drafts: load once, write them, reload (as if they were saved on an earlier visit). */
  await p.goto(URL0 + '#/check'); await p.waitForSelector('.tour [data-t="later"]');
  await p.evaluate((s) => localStorage.setItem('hivetool:v1', JSON.stringify(s)), saved);
  await p.reload(); await p.waitForTimeout(800);
  let g = await geometry(p);
  ok(g.open && g.center && /Welcome/.test(g.title) && /Show me around/.test(g.focus) && g.textB <= g.footT + 0.5, 'first visit: the welcome card opens with "Show me around" focused', g);
  const hist0 = await p.evaluate(() => history.length);
  await p.click('.tour [data-t="go"]'); await p.waitForTimeout(500);
  await walk(p, 'Beehive', 9);
  ok(await p.evaluate(() => history.length) === hist0, 'the tour adds nothing to the browser history');
  await p.click('.tour [data-t="finish"]'); await p.waitForTimeout(500);
  g = await geometry(p);
  ok(!g.open && g.hash === '#/check', 'Finish closes the tour and goes back where you were', g.hash);
  const stored = await p.evaluate(() => JSON.parse(localStorage.getItem('hivetool:v1')));
  const bh = stored.p.beehive;
  ok(stored.tour && stored.tour.seen === true, 'the tour is remembered as seen');
  ok(bh.ents['Model A'].cols[2] === 'Somewhat satisfied' && bh.ents['Model A'].cols[3] === 'Instruction folowing' && bh.ents['Model B'].cols[2] === 'Very satisfied' && bh.ents['Model B'].lastTurn === '7' && bh.just === 'my own justification' && bh.ent === 'Model B', 'every draft is back exactly as it was', { a: bh.ents['Model A'].cols, b: bh.ents['Model B'], just: bh.just, ent: bh.ent });
  ok(!bh.ents['Model C'].cols[2], 'no sample text left in Model C', bh.ents['Model C'].cols);
  ok((await p.inputValue('.led[data-col="2"] textarea')) === 'Very satisfied' && (await p.textContent('.echip[aria-pressed="true"]')).includes('Model B'), 'the page shows your own drafts again (Model B, as you left it)');

  /* ---------- it doesn't come back; the ? button and the keyboard ---------- */
  await p.reload(); await p.waitForTimeout(700);
  ok(!(await geometry(p)).open, 'after a reload the tour stays closed');
  await p.focus('.top [data-tour]'); await p.keyboard.press('Enter'); await p.waitForTimeout(600);
  g = await geometry(p);
  ok(g.open && /Step 1 of 9/.test(g.n), 'the ? button starts the tour at step 1', g.n);
  await p.keyboard.press('Enter'); await p.waitForTimeout(450);
  ok(/Step 2 of 9/.test((await geometry(p)).n), 'Enter on Next goes forward');
  ok(/Step 2 of 9\. New here\? Go step by step\. Step by step walks/.test(await p.textContent('.tour-say')), 'screen readers hear each new step');
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(450);
  ok(/Step 3 of 9/.test((await geometry(p)).n), 'the right arrow goes forward');
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(450);
  await p.keyboard.press('ArrowLeft'); await p.waitForTimeout(450);
  ok(/Step 1 of 9/.test((await geometry(p)).n), 'the left arrow goes back');
  for (let k = 0; k < 4; k++) await p.keyboard.press('Tab');
  ok(await p.evaluate(() => document.querySelector('.tour-card').contains(document.activeElement)), 'Tab stays inside the card');
  await p.keyboard.press('/'); await p.waitForTimeout(300);
  g = await geometry(p);
  ok(g.open && g.hash === '#/overview', 'shortcuts like / wait until the tour ends', g.hash);
  await p.keyboard.press('Escape'); await p.waitForTimeout(500);
  g = await geometry(p);
  ok(!g.open && (await p.evaluate(() => JSON.parse(localStorage.getItem('hivetool:v1')).p.beehive.ents['Model A'].cols[3])) === 'Instruction folowing', 'Escape closes it and keeps your drafts');
  ok(await p.evaluate(() => document.activeElement.matches('.top [data-tour]')), 'focus goes back to the ? button');

  /* ---------- Back ends the tour ---------- */
  await p.click('.rail a[href="#/issues"]'); await p.waitForTimeout(300);
  await p.click('.top [data-tour]'); await p.waitForTimeout(600);
  for (let k = 0; k < 4; k++) { await p.keyboard.press('ArrowRight'); await p.waitForTimeout(450); }
  await p.goBack(); await p.waitForTimeout(600);
  g = await geometry(p);
  ok(!g.open && g.hash === '#/check' && (await p.evaluate(() => JSON.parse(localStorage.getItem('hivetool:v1')).p.beehive.ents['Model B'].cols[2])) === 'Very satisfied', 'Back ends the tour, goes back a page and keeps your drafts', g.hash);

  /* ---------- Beehive single-model and Beekeeper ---------- */
  await p.click('[data-type="single"]'); await p.waitForTimeout(200);
  await p.click('.top [data-tour]'); await p.waitForTimeout(600);
  await walk(p, 'Beehive single-model (no ranking)', 8);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.click('[data-type="comparison"]'); await p.waitForTimeout(150);
  await p.click('[data-project="beekeeper"]'); await p.waitForTimeout(200);
  await p.click('[data-type="uk"]'); await p.waitForTimeout(200);
  await p.click('.top [data-tour]'); await p.waitForTimeout(600);
  await walk(p, 'Beekeeper UK (side by side)', 9);
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  await p.click('[data-type="caau"]'); await p.waitForTimeout(200);
  await p.click('.top [data-tour]'); await p.waitForTimeout(600);
  await walk(p, 'Beekeeper', 9);
  await p.click('.tour [data-t="finish"]'); await p.waitForTimeout(400);
  ok(!(await p.evaluate(() => JSON.parse(localStorage.getItem('hivetool:v1')).p.beekeeper.ents['Agent Gemini'].cols[2])), 'Beekeeper drafts untouched too');

  /* ---------- light theme ---------- */
  await p.click('[data-theme-btn]'); await p.waitForTimeout(100);
  await p.click('.top [data-tour]'); await p.waitForTimeout(600);
  await p.keyboard.press('ArrowRight'); await p.waitForTimeout(450);
  ok((await geometry(p)).spotOn, 'light theme: the spotlight shows');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await ctx.close();

  /* ---------- phone ---------- */
  const ph = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const q = await ph.newPage(); watch(q);
  await q.goto(URL0); await q.waitForTimeout(800);
  g = await geometry(q);
  ok(g.open && g.center && g.card.l >= 0 && g.card.r <= g.vw, 'phone: the welcome card fits the screen', g.card);
  await q.click('.tour [data-t="go"]'); await q.waitForTimeout(500);
  await walk(q, 'Phone', 9);
  ok(/⋯ menu/.test(await q.textContent('#tour-b')), 'phone: the last card points to the ⋯ menu, not the ? button');
  await q.click('.tour [data-t="finish"]'); await q.waitForTimeout(400);
  await q.click('#top-more'); await q.waitForTimeout(150);
  ok(await q.locator('.menu-pop button:has-text("Take the tour")').count() === 1, 'phone: the ⋯ menu has "Take the tour"');
  await q.click('.menu-pop button:has-text("Take the tour")'); await q.waitForTimeout(600);
  ok((await geometry(q)).open, 'phone: the menu item starts the tour');
  await q.click('.tour [data-t="close"]'); await q.waitForTimeout(400);
  ok(await q.evaluate(() => document.activeElement && document.activeElement.id === 'top-more'), 'phone: focus goes back to the ⋯ button');
  await ph.close();

  /* ---------- more screens: small phones, phones on their side, tablets ---------- */
  const SCREENS = [
    { name: 'Small phone 320×568', viewport: { width: 320, height: 568 }, mobile: true },
    { name: 'Phone 360×640', viewport: { width: 360, height: 640 }, mobile: true },
    { name: 'Phone on its side 844×390', viewport: { width: 844, height: 390 }, mobile: true },
    { name: 'Phone on its side 667×375', viewport: { width: 667, height: 375 }, mobile: true },
    { name: 'Tablet 820×1180', viewport: { width: 820, height: 1180 }, mobile: true },
    { name: 'Tablet on its side 1024×768', viewport: { width: 1024, height: 768 } },
    { name: 'Short laptop 1280×640', viewport: { width: 1280, height: 640 } }
  ];
  for (const sc of SCREENS) {
    const c = await b.newContext({ viewport: sc.viewport, hasTouch: !!sc.mobile, isMobile: !!sc.mobile });
    const s = await c.newPage(); watch(s);
    await s.goto(URL0); await s.waitForTimeout(700);
    g = await geometry(s);
    ok(g.open && g.card.t >= 0 && g.card.b <= g.vh + 1 && !g.cardScrolls && g.textB <= g.footT + 0.5, `${sc.name}: the welcome card fits`, g.card);
    await s.click('.tour [data-t="go"]'); await s.waitForTimeout(500);
    await walk(s, sc.name, 9);
    await c.close();
  }

  /* ---------- Beehive is hidden by default ---------- */
  for (const [name, vp, mobile] of [['Default (Beekeeper only)', { width: 1360, height: 900 }, false], ['Default on a phone', { width: 390, height: 844 }, true]]) {
    const dc = await b.newContext({ viewport: vp, hasTouch: mobile, isMobile: mobile });
    const d = await dc.newPage(); watch(d);
    await d.goto(URLD); await d.waitForTimeout(800);
    ok(await d.locator('[data-project]').count() === 0 && (await d.textContent('.top .proj-one')) === 'Beekeeper', `${name}: only Beekeeper is on show, as a label with no project switch`);
    ok(!/Beehive/.test(await d.evaluate(() => document.body.innerText)), `${name}: nothing on the page says Beehive`);
    await d.click('.tour [data-t="go"]'); await d.waitForTimeout(500);
    ok((await geometry(d)).title === 'Pick your task type', `${name}: the tour starts with the task type`, (await geometry(d)).title);
    await walk(d, name, 9);
    await d.click('.tour [data-t="finish"]'); await d.waitForTimeout(400);
    if (mobile) {
      await d.click('#top-more'); await d.waitForTimeout(150);
      const items = await d.locator('.menu-pop button').allTextContents();
      ok(!items.some((x) => /Beehive/.test(x)) && items.some((x) => /Beekeeper Hub/.test(x)), `${name}: the ⋯ menu has the Beekeeper Hub and no Beehive`, items);
      await d.keyboard.press('Escape');
    }
    await d.evaluate(() => { location.hash = '#/steps'; }); await d.waitForTimeout(400);
    ok(await d.locator('.wz-pick[aria-label="Project"]').count() === 0 && await d.locator('.wz-pick[aria-label="Task type"]').count() === 1, `${name}: Step by step asks for the task type only`);
    await dc.close();
  }
  const oc = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const o = await oc.newPage(); watch(o);
  await o.goto(URLD + '?project=beehive'); await o.waitForTimeout(700);
  ok(await o.locator('.top [data-project]').count() === 2 && (await o.getAttribute('.top [data-project="beehive"]', 'aria-pressed')) === 'true', 'a link with ?project=beehive still opens Beehive');
  await oc.close();

  /* ---------- a link ending in #/tour ---------- */
  const lc = await b.newContext({ viewport: { width: 1280, height: 800 } });
  const r = await lc.newPage(); watch(r);
  await r.goto(URL0 + '#/tour'); await r.waitForTimeout(900);
  g = await geometry(r);
  ok(g.open && /Step 1 of/.test(g.n), 'a link ending in #/tour opens the tour at step 1, no welcome first', g.n);
  await r.keyboard.press('Escape'); await r.waitForTimeout(400);
  ok((await r.evaluate(() => location.hash)) === '#/overview' && (await r.textContent('.credits')).includes('Taha H') && (await r.textContent('.rail')).includes('Made by Taha H'), 'credits: "Made by Taha H" on the Overview and in the tool rail');
  await lc.close();

  console.log('\nERRORS:', errs.length ? [...new Set(errs)].join('\n') : 'none');
  console.log(fails ? `\n${fails} FAILED` : '\nALL PASSED');
  process.exitCode = fails || errs.length ? 1 : 0;
  await b.close();
})();
