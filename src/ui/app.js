/* Hive Tool · the app shell: state (saved in this browser), routing, header, tool rail and
   the bar that picks which agent or model you are rating. Tools register with HiveTool.tool(). */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util, UI = HT.ui, doc = root.document;
  const KEY = 'hivetool:v1';
  const TOOLS = HT.tools = [];
  HT.tool = (def) => { TOOLS.push(def); };
  HT.links = {
    beehive: { name: 'Beehive Hub', short: 'Guidelines & examples', url: 'https://jp-999.github.io/beehive-cbs-hub/', desc: 'Onboarding, guidelines, common errors, examples, webinars, and help for Beehive.' },
    beekeeper: { name: 'Beekeeper Hub', short: 'Guidelines & taxonomy', url: 'https://jp-999.github.io/beekeeper-hub/', desc: 'Onboarding, guidelines, taxonomy, common errors, checklist, and help for Beekeeper.' }
  };
  /* The projects on show. Beehive is hidden for now: add ?projects=all to the address to show
     every project (a link with ?project=beehive opens it too). Hidden projects keep their drafts. */
  const qs = new URLSearchParams(root.location.search), qProj = qs.get('project');
  HT.allProjects = HT.projectOrder.slice();
  HT.hiddenProjects = qs.get('projects') === 'all' ? [] : ['beehive'].filter((id) => id !== qProj);
  const onShow = HT.projectOrder.filter((id) => HT.hiddenProjects.indexOf(id) < 0);
  if (onShow.length) HT.projectOrder.splice(0, HT.projectOrder.length, ...onShow);
  HT.hubs = () => HT.projectOrder.filter((id) => HT.links[id]).map((id) => HT.links[id]);
  const app = HT.app = {};

  /* ---------- state ---------- */
  function blankTask(P, keep) {
    const ents = {};
    P.entities.forEach((e) => { ents[e.name] = { cols: {}, lastTurn: '' }; });
    return { type: keep && keep.type ? keep.type : (P.taskTypes ? P.taskTypes[0].id : null), ent: keep && keep.ent ? keep.ent : P.entities[0].name, ents, criteria: 0, rubricText: '', pairs: {}, just: '', guardrail: '', sxsPick: '', sxsWhy: '', checks: {}, step: 0 };
  }
  function read() { try { return JSON.parse(root.localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  const S = read();
  S.v = 1;
  S.theme = ['dark', 'light', 'auto'].indexOf(S.theme) >= 0 ? S.theme : 'dark';
  if (qProj && HT.projectOrder.indexOf(qProj) >= 0) S.project = qProj;
  S.project = HT.projectOrder.indexOf(S.project) >= 0 ? S.project : HT.projectOrder[0];
  S.p = S.p || {};
  HT.projectOrder.forEach((id) => {
    const P = HT.projects[id], cur = S.p[id] || {};
    const t = Object.assign(blankTask(P), cur);
    P.entities.forEach((e) => { t.ents[e.name] = Object.assign({ cols: {}, lastTurn: '' }, (cur.ents || {})[e.name] || {}); });
    /* A project that gained task types keeps working: pick the first type for drafts saved before. */
    if (P.taskTypes && !P.taskTypes.some((x) => x.id === t.type)) t.type = P.taskTypes[0].id;
    S.p[id] = t;
  });
  app.state = S;
  let saveT = 0, quiet = false;
  app.save = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      if (quiet) return;
      try { root.localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* private mode: keep going */ }
    }, 200);
  };
  /* While the tour runs on its sample, nothing is saved. */
  app.quiet = (on) => { quiet = !!on; if (on) clearTimeout(saveT); };

  /* ---------- accessors ---------- */
  Object.defineProperty(app, 'P', { get: () => HT.projects[S.project] });
  Object.defineProperty(app, 'ps', { get: () => S.p[S.project] });
  app.entNames = () => app.P.entityNames(app.ps.type);
  app.ent = () => { const n = app.entNames(); if (n.indexOf(app.ps.ent) < 0) app.ps.ent = n[0]; return app.ps.ent; };
  app.entity = (name) => app.P.entities.filter((e) => e.name === name)[0];
  app.cols = (name) => app.ps.ents[name || app.ent()].cols;
  app.hasRanking = () => app.P.hasRanking(app.ps.type);
  /* UK Beekeeper tasks: a side-by-side preference instead of the ranking. */
  app.isSxs = () => { const t = app.P.taskType(app.ps.type); return !!(t && t.sxs); };
  app.noun = () => app.P.noun;
  let version = 0; const cache = {};
  const bust = () => { version++; };
  app.setCols = (patch, name) => {
    const c = app.cols(name);
    let changed = false;
    Object.keys(patch).forEach((k) => { const v = patch[k] == null ? '' : String(patch[k]).replace(/\r\n?/g, '\n'); if ((c[k] || '') !== v) { c[k] = v; changed = true; } });
    if (!changed) return;
    bust(); app.save(); app.emit('cols', name || app.ent());
  };
  app.touch = () => { bust(); app.save(); app.emit('cols', app.ent()); };
  const lineCount = (s) => (String(s || '').match(/^\s*#\s*\d+/gm) || []).length;
  app.ctx = (name) => {
    name = name || app.ent();
    const ps = app.ps, others = app.entNames().filter((n) => n !== name).map((n) => ({ name: n, cols: ps.ents[n].cols }));
    let criteria = +ps.criteria || 0, from = criteria ? "set in the Rubric builder" : '';
    if (!criteria) {
      others.forEach((o) => { const c = lineCount(o.cols[6]); if (c > criteria) { criteria = c; from = 'as scored for ' + o.name; } });
    }
    return { lastTurn: ps.ents[name].lastTurn, others, criteria, criteriaFrom: from };
  };
  app.lint = (name) => {
    name = name || app.ent();
    const k = `${S.project}|${app.ps.type}|${name}`;
    if (cache[k] && cache[k].v === version) return cache[k].r;
    const r = HT.lint(app.P, app.cols(name), app.ctx(name));
    cache[k] = { v: version, r };
    return r;
  };
  app.isEmpty = (name, cols) => (cols || ['2', '3', '4', '5', '6', '7', '8', '9', '10']).every((k) => !String(app.cols(name)[k] || '').trim());
  /* error | warn | ok | empty, for some columns */
  app.status = (name, cols) => {
    const want = cols || ['2', '3', '4', '5', '6', '7', '8', '9', '10'];
    if (app.isEmpty(name, want)) return 'empty';
    const ps = app.lint(name).problems.filter((p) => want.indexOf(p.col) >= 0);
    const filled = (p) => String(app.cols(name)[p.col] || '').trim();
    /* Problems in columns not written yet don't count: the row is just unfinished. */
    if (ps.some((p) => p.sev === 'error' && filled(p) && !/\.empty$/.test(p.id))) return 'error';
    if (!app.isEmpty(name, want) && want.some((k) => !String(app.cols(name)[k] || '').trim())) return 'part';
    if (ps.some((p) => p.sev === 'error')) return 'error';
    return ps.some((p) => p.sev === 'warn') ? 'warn' : 'ok';
  };
  app.rows = () => app.entNames().map((n) => {
    const s = app.lint(n).model.summary;
    return { name: n, sat: s.sat, yes: s.total ? s.yes : null, no: s.total ? s.no : null, flaggedNo: s.flaggedNo, total: s.total || null };
  });
  app.ranking = () => HT.ranking.compute(app.P, app.rows(), app.ps.pairs);
  app.rankingProblems = () => {
    if (app.isSxs()) {
      const rows = app.rows();
      return { r: { missing: rows.filter((x) => !x.sat).map((x) => x.name), sxs: true }, problems: HT.ranking.lintSxs(app.P, rows, app.ps.sxsPick || '', app.ps.sxsWhy || '') };
    }
    const r = app.ranking();
    if (r.missing.length) return { r, problems: [] };
    const g = r.inversions && r.inversions.length ? app.ps.guardrail : (app.P.ranking.guardrailField ? app.P.ranking.guardrailField.none : '');
    const out = HT.ranking.lintFields(app.P, r, { guardrail: g }).concat(HT.ranking.lintJustification(app.P, app.ps.just, r));
    if (!app.ps.just.trim() && !r.undecided) out.push({ sev: 'error', id: 'j.empty', col: 'J', at: null, line: null, msg: 'Write the Ranking Justification.', why: '', fixes: [] });
    if (r.undecided) out.push({ sev: 'error', id: 'r.undecided', col: 'R', at: null, line: null, msg: 'Break the tie: decide the tied pair rule by rule.', why: '', fixes: [] });
    return { r, problems: out };
  };

  /* ---------- events ---------- */
  const handlers = {};
  app.on = (ev, fn) => { (handlers[ev] = handlers[ev] || []).push(fn); return () => { handlers[ev] = handlers[ev].filter((f) => f !== fn); }; };
  app.emit = (ev, data) => { (handlers[ev] || []).slice().forEach((f) => f(data)); };

  /* Do something that can be undone from a toast. */
  app.undoable = (msg, run) => {
    const before = JSON.stringify(S.p[S.project]), project = S.project;
    run();
    bust(); app.save();
    UI.toast(msg, { label: 'Undo', run: () => { S.p[project] = JSON.parse(before); bust(); app.save(); app.render(); } });
    app.render();
  };

  /* ---------- theme ---------- */
  const mq = root.matchMedia ? root.matchMedia('(prefers-color-scheme: light)') : null;
  function applyTheme() {
    const t = S.theme === 'auto' ? (mq && mq.matches ? 'light' : 'dark') : S.theme;
    doc.documentElement.setAttribute('data-theme', t);
    const meta = UI.$('meta[name="theme-color"]'); if (meta) meta.setAttribute('content', t === 'light' ? '#FFFCF4' : '#171108');
  }
  if (mq && mq.addEventListener) mq.addEventListener('change', applyTheme);

  /* ---------- routing ---------- */
  const available = (t) => !t.only || t.only === S.project;
  const current = () => {
    const id = (root.location.hash.match(/^#\/([\w-]+)/) || [])[1];
    if (id === 'tour') return TOOLS[0];
    return TOOLS.filter((t) => t.id === id && available(t))[0] || TOOLS[0];
  };
  app.go = (id) => { if (root.location.hash !== '#/' + id) root.location.hash = '#/' + id; else app.render(); };
  root.addEventListener('hashchange', () => { app.render(); root.scrollTo(0, 0); });

  /* ---------- shell ---------- */
  let shell, top, rail, main, cleanup = null;
  function build() {
    /* Clear only this app's own nodes: a page host may have put its own there, and they must stay. */
    UI.$$('body > .skip, body > .top, body > .shell, body > noscript').forEach((n) => n.remove());
    doc.body.appendChild(UI.h('<a class="skip" href="#main">Skip to the tool</a>'));
    top = UI.h('<header class="top"></header>');
    shell = UI.h('<div class="shell"><nav class="rail" aria-label="Tools"></nav><main class="main" id="main" tabindex="-1"></main></div>');
    doc.body.appendChild(top); doc.body.appendChild(shell);
    rail = shell.querySelector('.rail'); main = shell.querySelector('.main');
    top.addEventListener('click', (e) => {
      const p = e.target.closest('[data-project]'), ty = e.target.closest('[data-type]'), th = e.target.closest('[data-theme-btn]'), nw = e.target.closest('[data-new]');
      if (p && p.getAttribute('data-project') !== S.project) { S.project = p.getAttribute('data-project'); app.save(); bust(); app.render(); UI.toast(`Switched to ${app.P.name}. Its drafts are kept separately.`); }
      if (ty && ty.getAttribute('data-type') !== app.ps.type) { app.ps.type = ty.getAttribute('data-type'); app.save(); bust(); app.render(); }
      if (th) { S.theme = { dark: 'light', light: 'auto', auto: 'dark' }[S.theme]; app.save(); applyTheme(); renderTop(); }
      if (nw) app.undoable(`Started a new ${app.P.name} task: every draft for it was cleared.`, () => { S.p[S.project] = blankTask(app.P, app.ps); });
    });
    rail.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#/"]'); if (a && a.getAttribute('href') === root.location.hash) { e.preventDefault(); app.render(); } });
    doc.addEventListener('click', (e) => { const b = e.target.closest('[data-tour]'); if (b && HT.tour) { e.preventDefault(); HT.tour.start(app, b.closest('.top') ? '.top [data-tour]' : '.main [data-tour]'); } });
    doc.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(doc.activeElement && doc.activeElement.tagName) || (doc.activeElement && doc.activeElement.isContentEditable);
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey) { e.preventDefault(); app.go('tags'); setTimeout(() => { const i = UI.$('#tf-q'); if (i) i.focus(); }, 30); }
    });
    app.on('cols', () => { paintDots(); });
  }

  function renderTop() {
    const P = app.P, themeIcon = { dark: 'moon', light: 'sun', auto: 'auto' }[S.theme];
    top.innerHTML = `<div class="top-in">
      <a class="brand" href="#/overview" aria-label="Hive Tool, overview">${UI.logo('brand-mark')}<span class="brand-name">Hive Tool<small>CB toolkit</small></span></a>
      <div class="top-mid">
        ${HT.projectOrder.length > 1 ? `<div class="seg" role="group" aria-label="Project">${HT.projectOrder.map((id) => `<button type="button" data-project="${id}" aria-pressed="${id === S.project}">${UI.esc(HT.projects[id].name)}</button>`).join('')}</div>` : `<span class="proj-one" title="${UI.esc(P.tagline)}">${UI.esc(P.name)}</span>`}
        ${P.taskTypes ? `<div class="seg sm top-type" role="group" aria-label="Task type">${P.taskTypes.map((t) => `<button type="button" data-type="${t.id}" aria-pressed="${t.id === app.ps.type}" title="${UI.esc(t.note)}">${UI.esc(t.name)}</button>`).join('')}</div>` : `<span class="hint tagline hide-sm">${UI.esc(P.tagline)}</span>`}
      </div>
      <div class="top-end">
        ${HT.hubs().map((h) => `<a class="btn ghost hide-sm hide-md" href="${h.url}" target="_blank" rel="noopener noreferrer" title="Open ${UI.esc(h.name)} in a new tab">${UI.esc(h.name)} ${UI.icon('ext', 14)}</a>`).join('')}
        <button class="btn hide-sm" type="button" data-new title="Clear every draft of this ${UI.esc(P.name)} task">${UI.icon('fresh', 16)} New task</button>
        <button class="ibtn hide-sm" type="button" data-tour aria-label="Take the tour" title="Take the tour">${UI.icon('help', 19)}</button>
        <button class="ibtn hide-sm" type="button" data-theme-btn aria-label="Theme: ${S.theme}. Change the theme" title="Theme: ${S.theme}">${UI.icon(themeIcon, 19)}</button>
        <span class="menu show-sm"><button class="ibtn" type="button" id="top-more" aria-label="More: task type, theme, new task, tour">${UI.icon('list', 19)}</button></span>
      </div>
    </div>`;
    UI.menu(top.querySelector('#top-more'), () => (P.taskTypes ? P.taskTypes.map((t) => ({ label: `${t.name}${t.id === app.ps.type ? '  ✓' : ''}`, sub: t.note, run: () => { app.ps.type = t.id; app.save(); bust(); app.render(); } })).concat(['-']) : []).concat(
      HT.hubs().map((h) => ({ label: h.name, sub: 'Open it in a new tab: ' + h.short.toLowerCase(), icon: 'ext', run: () => { root.open(h.url, '_blank', 'noopener,noreferrer'); } })), [
      '-',
      { label: `Theme: ${S.theme}`, sub: 'Dark, light, or follow the device', icon: themeIcon, run: () => { S.theme = { dark: 'light', light: 'auto', auto: 'dark' }[S.theme]; app.save(); applyTheme(); renderTop(); } },
      { label: 'New task', sub: `Clear every draft of this ${P.name} task`, icon: 'fresh', run: () => app.undoable(`Started a new ${P.name} task: every draft for it was cleared.`, () => { S.p[S.project] = blankTask(app.P, app.ps); }) },
      '-',
      { label: 'Take the tour', sub: 'A one-minute walk through the tools', icon: 'help', run: () => HT.tour.start(app, '#top-more') }
    ]));
  }

  const GROUPS = [['start', 'Start'], ['check', 'Check'], ['build', 'Build'], ['look', 'Look up']];
  function renderRail(cur) {
    rail.innerHTML = GROUPS.map(([g, label]) => {
      const ts = TOOLS.filter((t) => t.group === g && available(t));
      if (!ts.length) return '';
      return `<div class="rail-h">${label}</div>` + ts.map((t) => `<a class="nav-a" href="#/${t.id}"${t === cur ? ' aria-current="page"' : ''} data-tool="${t.id}">${UI.icon(t.icon, 20)}<span>${UI.esc(t.short || t.title)}${t.sub ? `<small>${UI.esc(typeof t.sub === 'function' ? t.sub(app) : t.sub)}</small>` : ''}</span>${t.cols ? '<i class="dot" aria-hidden="true"></i>' : ''}</a>`).join('');
    }).join('') +
      `<div class="rail-h">${HT.hubs().length > 1 ? 'Contributor Hubs' : 'Contributor Hub'}</div>` +
      HT.hubs().map((h) => `<a class="nav-a" href="${h.url}" target="_blank" rel="noopener noreferrer">${UI.icon('ext', 18)}<span>${UI.esc(h.name)}<small>${UI.esc(h.short)}</small></span></a>`).join('') +
      `<p class="rail-foot">${UI.icon('lock', 14)} Private: everything you type stays in this browser. Nothing is sent anywhere.</p><p class="rail-foot credit">Made by Taha H</p>`;
    paintDots();
  }

  function paintDots() {
    if (!rail) return;
    TOOLS.forEach((t) => {
      const a = rail.querySelector(`[data-tool="${t.id}"] .dot`); if (!a) return;
      let st;
      if (t.id === 'ranking') {
        if (!app.hasRanking() && !app.isSxs()) st = 'empty';
        else if (app.isSxs() && !app.ps.sxsPick && !String(app.ps.sxsWhy || '').trim()) st = 'empty';
        else { const { r, problems } = app.rankingProblems(); st = r.missing.length && !r.sxs ? 'empty' : problems.some((p) => p.sev === 'error') ? 'error' : problems.some((p) => p.sev === 'warn') ? 'warn' : 'ok'; }
      } else st = app.status(app.ent(), t.cols);
      a.className = 'dot ' + st;
      a.title = { empty: 'Not started', part: 'In progress', error: 'Has errors', warn: 'Has warnings', ok: 'Looks right' }[st];
    });
    UI.$$('.echip', main).forEach((b) => {
      const n = b.getAttribute('data-ent'), d = b.querySelector('.dot');
      if (!app.ps.ents[n]) return;
      const st = app.status(n);
      d.className = 'dot ' + st;
      d.title = { empty: 'Not started', part: 'In progress', error: 'Has errors', warn: 'Has warnings', ok: 'Looks right' }[st];
    });
  }
  app.paintDots = paintDots;

  /* The bar for choosing the agent or model being rated. extra: HTML for the right side. */
  app.entityBar = (extra) => {
    const names = app.entNames(), cur = app.ent();
    const bar = UI.h(`<div class="ebar" role="group" aria-label="${UI.esc(HT.cap(app.P.noun.one))} you are rating"><span class="ebar-l">Rating</span>${names.map((n) => {
      const e = app.entity(n);
      return `<button type="button" class="echip" data-ent="${UI.esc(n)}" aria-pressed="${n === cur}"><span class="eav ${e.tone}" aria-hidden="true">${UI.esc(e.short.charAt(0))}</span>${UI.esc(n)}<i class="dot" aria-hidden="true"></i></button>`;
    }).join('')}<div class="ebar-x">${extra || ''}</div></div>`);
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('[data-ent]'); if (!b) return;
      app.ps.ent = b.getAttribute('data-ent'); app.save(); app.render();
      const again = UI.$(`.echip[data-ent="${CSS.escape(app.ps.ent)}"]`); if (again) again.focus();
    });
    return bar;
  };

  /* Standard tool header. */
  app.head = (t, desc, chips) => `<div class="th"><div class="th-ic">${UI.icon(t.icon, 24)}</div><div><h1>${UI.esc(t.title)}</h1>${desc ? `<p>${desc}</p>` : ''}${chips && chips.length ? `<div class="chips">${chips.join('')}</div>` : ''}</div></div>`;

  app.render = () => {
    applyTheme();
    renderTop();
    const t = current();
    S.tool = t.id;
    if (cleanup) { try { cleanup(); } catch (e) { /* ignore */ } cleanup = null; }
    main.innerHTML = '';
    UI.hideTip();
    renderRail(t);
    const host = UI.h(`<div class="tool tool-${t.id}"></div>`);
    if (t.rating) main.appendChild(app.entityBar(t.barExtra ? t.barExtra(app) : ''));
    main.appendChild(host);
    cleanup = t.render(host, app) || null;
    doc.title = `${t.id === 'overview' ? 'Hive Tool' : t.title + ' · Hive Tool'} · ${app.P.name}`;
    paintDots();
    app.emit('render', t.id);
    /* A link ending in #/tour starts the tour. */
    if (/^#\/tour\b/.test(root.location.hash) && HT.tour && !HT.tour.active()) {
      root.history.replaceState(null, '', '#/overview');
      setTimeout(() => HT.tour.start(app), 60);
    }
  };

  app.start = () => {
    build();
    app.render();
    /* First visit: offer the tour. */
    if (!(S.tour && S.tour.seen) && HT.tour && !HT.tour.active() && !/^#\/tour\b/.test(root.location.hash)) setTimeout(() => HT.tour.welcome(app), 350);
  };
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', () => setTimeout(app.start, 0));
  else setTimeout(app.start, 0);
})(window);
