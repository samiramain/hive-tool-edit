// Layout at phone, tablet and laptop widths: every tool, both projects, both themes, and the default view (Beekeeper only).
const { chromium } = require('playwright');
const path = require('path');
/* Beehive is hidden for now; these checks run with every project on show. */
const URL0 = 'file://' + path.resolve(__dirname, '../dist/hive-tool.html') + '?projects=all';
const URLD = 'file://' + path.resolve(__dirname, '../dist/hive-tool.html');
const OUT = require('os').tmpdir() + '/';
(async () => {
  const b = await chromium.launch();
  const errs = [], issues = [];
  for (const vp of [{ width: 390, height: 844 }, { width: 820, height: 1100 }, { width: 1280, height: 800 }]) {
    const ctx = await b.newContext({ viewport: vp });
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(`${vp.width}: ${e.message}`));
    await p.goto(URL0); await p.waitForSelector('.tour [data-t="later"]'); await p.click('.tour [data-t="later"]'); await p.waitForTimeout(300);
    for (const theme of ['dark', 'light']) {
      await p.evaluate((t) => { const s = JSON.parse(localStorage.getItem('hivetool:v1') || '{}'); s.theme = t; localStorage.setItem('hivetool:v1', JSON.stringify(s)); }, theme);
      await p.reload(); await p.waitForTimeout(250);
      for (const proj of ['beehive', 'beekeeper']) {
        await p.click(`[data-project="${proj}"]`); await p.waitForTimeout(120);
        // load an example into the first entity so screens have content
        await p.evaluate(() => { location.hash = '#/check'; }); await p.waitForTimeout(150);
        await p.click('#ck-load'); await p.click('.menu-pop button >> nth=2'); await p.waitForTimeout(150);
        for (const t of ['overview', 'steps', 'check', 'issues', 'rubric', 'fit', 'ranking', 'tags', 'files']) {
          await p.evaluate((t) => { location.hash = '#/' + t; }, t); await p.waitForTimeout(160);
          const o = await p.evaluate(() => {
            const de = document.documentElement;
            const wide = Array.from(document.querySelectorAll('.main *')).filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > de.clientWidth + 1 && getComputedStyle(e).position !== 'fixed'; }).slice(0, 3).map((e) => e.className || e.tagName);
            return { over: de.scrollWidth - de.clientWidth, wide };
          });
          if (o.over > 1) issues.push(`${vp.width} ${theme} ${proj} ${t}: overflow ${o.over} ${JSON.stringify(o.wide)}`);
          if (vp.width === 390 && theme === 'dark' && proj === 'beehive' && ['check', 'issues', 'ranking', 'overview'].includes(t)) await p.screenshot({ path: OUT + `m-${t}.png` });
        }
      }
    }
    /* The default view: Beehive hidden, a project label instead of the switch. */
    await p.goto(URLD); await p.waitForTimeout(300);
    for (const t of ['overview', 'steps', 'check', 'ranking']) {
      await p.evaluate((t) => { location.hash = '#/' + t; }, t); await p.waitForTimeout(160);
      const o = await p.evaluate(() => {
        const de = document.documentElement, vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
        const mid = Array.from(document.querySelectorAll('.top-mid > *')).filter(vis), end = Array.from(document.querySelectorAll('.top-end > *')).filter(vis);
        const gap = mid.length && end.length ? Math.min(...end.map((e) => e.getBoundingClientRect().left)) - Math.max(...mid.map((e) => e.getBoundingClientRect().right)) : 99;
        return { over: de.scrollWidth - de.clientWidth, gap, projects: document.querySelectorAll('[data-project]').length, label: (document.querySelector('.top .proj-one') || {}).textContent };
      });
      if (o.over > 1) issues.push(`${vp.width} default ${t}: overflow ${o.over}`);
      if (o.gap < 0) issues.push(`${vp.width} default ${t}: the top bar overlaps by ${-o.gap}px`);
      if (o.projects || o.label !== 'Beekeeper') issues.push(`${vp.width} default ${t}: expected the Beekeeper label and no project switch ${JSON.stringify(o)}`);
    }
    await ctx.close();
  }
  console.log('layout issues:', issues.length ? '\n' + issues.join('\n') : 'none');
  console.log('ERRORS:', errs.length ? errs.join('\n') : 'none');
  process.exitCode = issues.length || errs.length ? 1 : 0;
  await b.close();
})();
