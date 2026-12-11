/* Hive Tool · the tour for first-timers.
 *
 * A welcome card on the first visit, then a short walk through the real tools: each step
 * spotlights one part of the page and explains it in a sentence or two. The tour runs on
 * sample text (one row with a few slips, so the linter has something to show) and puts every
 * draft back exactly as it was when it ends. Nothing is saved while it runs, and it adds
 * nothing to the browser history: the Back button simply ends it.
 *
 * Start it: HiveTool.tour.start(), the ? button, the phone menu, or a link ending in #/tour.
 */
(function (root) {
  'use strict';
  const HT = root.HiveTool, UI = HT.ui, doc = root.document;
  const T = HT.tour = {};
  let app = null, el = null, steps = [], at = 0, snap = null, returnTo = '', raf = 0, busy = false, refocus = null, spoken = false;

  const mq = (q) => root.matchMedia(q).matches;
  const phone = () => mq('(max-width: 760px)');
  const narrow = () => mq('(max-width: 1023px)');
  const short = () => mq('(max-height: 520px)');
  const reduced = () => mq('(prefers-reduced-motion: reduce)');
  const pinned = (e) => /^(sticky|fixed)$/.test(root.getComputedStyle(e).position);
  const frame = () => new Promise((r) => root.requestAnimationFrame(() => r()));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- the steps ---------- */
  function buildSteps() {
    const P = app.P, n = P.noun, small = phone();
    const sxs = !!app.isSxs && app.isSxs(), ranked = app.hasRanking();
    const many = HT.projectOrder.length > 1;
    const s = [
      many ? {
        id: 'project', route: 'overview', target: '.top .seg[aria-label="Project"]',
        title: 'Pick your project',
        body: 'Beehive and Beekeeper have different rules, such as the Column 7 format and the ranking fields. Every tool follows the project you pick, and each project keeps its own drafts.' +
          (P.taskTypes ? (small ? ` ${P.name} task types are in the ⋯ menu.` : ` ${P.name} task types are next to it.`) : '')
      } : P.taskTypes ? {
        id: 'project', route: 'overview', target: small ? '#top-more' : '.top .seg[aria-label="Task type"]',
        title: 'Pick your task type',
        body: P.taskTypes.map((t) => t.note).join('. ') + '. Every tool follows the type you pick' + (small ? ': it is in the ⋯ menu.' : '.')
      } : {
        id: 'project', route: 'overview', target: '.top .proj-one',
        title: `Made for ${P.name}`,
        body: `Every tool follows the ${P.name} rules, and your drafts are saved in this browser as you go.`
      },
      {
        id: 'steps', route: 'overview', target: '.rail [data-tool="steps"]',
        title: 'New here? Go step by step',
        body: 'Step by step walks you through the whole task, one step at a time: each ' + n.one + ', then the rubric, then the ' + (sxs ? 'side by side' : 'ranking') + '. Every step tells you pass or fail, why, and what to fix. Already wrote it? Paste to check does the same for what you paste.'
      },
      {
        id: 'tools', route: 'overview', target: '.rail',
        title: 'All the tools, in one place',
        body: 'The builders write each column in the exact format, Paste to check lints what you already wrote, and the Tag finder looks up tags. A tool\'s dot shows how its columns look: green is right, amber has warnings, red has errors, a ring means in progress.'
      },
      {
        id: 'rating', route: 'issues', target: '.ebar',
        title: `Choose the ${n.one} you're rating`,
        body: `Each ${n.one} keeps its own columns as you switch between them, and its dot shows where it stands.`
      },
      {
        id: 'issues', route: 'issues', target: '#is-issues .slot',
        title: 'Build the issues',
        body: 'Pick the satisfaction, then find each L3 tag by describing the problem in your own words, like “it said it saved the draft but didn\'t”. The columns come out in the exact format, ready to copy.'
      },
      {
        id: 'lint', route: 'check', target: '.led[data-col="4"]',
        title: 'Mistakes are underlined',
        body: 'Paste what you wrote into Paste to check, and each mistake is underlined where it is. ' +
          (small ? 'Tap one to read what\'s wrong, just under the box.' : 'Point at one, or put the cursor on it, to read what\'s wrong.') + ' This sample has a few slips on purpose.'
      },
      {
        id: 'fix', route: 'check', target: '#ck-sum',
        title: 'Fix the format in one click',
        body: '“Fix all format slips” repairs numbering, spacing, brackets and exact names, never your wording, and you can undo it. Further down, the pre-submission checklist ticks itself from your columns.'
      }
    ];
    if (sxs) s.push({
      id: 'ranking', route: 'ranking', target: '#rk-res',
      title: 'Give the side by side',
      body: 'UK tasks compare two models: pick one of the five options, then say which you preferred and why, with the turns. It checks the preference against your scores.'
    });
    else if (ranked) s.push({
      id: 'ranking', route: 'ranking', target: '#rk-res',
      title: `Rank the three ${n.many}`,
      body: `It orders the ${n.many} by Overall satisfaction, walks the tie-breakers with you, checks the rubric guardrail, and lints your justification against your ranks.`
    });
    s.push({
      id: 'tags', route: 'tags', target: '.tf-search',
      title: 'Find any tag',
      body: 'Search the L3 tags, the country fit categories and the rubric flags in plain words.' + (small ? '' : ' Press / anywhere to come here.')
    });
    s.push({
      id: 'done', kind: 'done', title: 'You\'re ready',
      body: 'The sample is gone and your drafts are back exactly as they were. Take the tour again any time from ' + (small ? 'the ⋯ menu at the top.' : 'the ? button at the top.')
    });
    return s;
  }

  /* ---------- sample text: one row with slips, two clean rows for the ranking ---------- */
  function loadSample() {
    const P = app.P, ps = app.ps, names = app.entNames();
    const ex = (score) => P.examples.filter((e) => e.score === score)[0] || P.examples[0];
    const pick = P.id === 'beehive' ? [ex(3), ex(2), ex(1)] : [ex(3), ex(4), ex(2)];
    names.forEach((name, k) => {
      const cols = {};
      for (let c = 2; c <= 10; c++) cols[c] = pick[k % pick.length].cols[c];
      if (k === 0) {
        cols[4] = cols[4].replace(/^#1: \[([^\]]+)\]/, (m, tag) => '#1 : [' + tag.toLowerCase() + ']');
        cols[5] = cols[5].replace(/^#1: (\d+), (\d+)/, '#1: T$1, T$2');
        cols[8] = cols[8].replace(/^\d\.\s*/, '').toLowerCase();
      }
      ps.ents[name] = { cols, lastTurn: '' };
    });
    ps.ent = names[0]; ps.pairs = {}; ps.just = ''; ps.guardrail = ''; ps.criteria = 0;
  }

  /* ---------- the overlay ---------- */
  function mount() {
    el = UI.h(`<div class="tour" role="dialog" aria-modal="true" aria-labelledby="tour-t" aria-describedby="tour-b">
      <div class="tour-shade"></div>
      <div class="tour-spot" aria-hidden="true"></div>
      <div class="tour-card">
        <div class="tour-top"><span class="tour-n"></span><button type="button" class="tour-x" data-t="close" aria-label="Close the tour" title="Close the tour">${UI.icon('x', 16)}</button></div>
        <div class="tour-art" aria-hidden="true"></div>
        <h2 id="tour-t"></h2>
        <p id="tour-b"></p>
        <div class="tour-foot"><div class="tour-dots" aria-hidden="true"></div><div class="tour-acts"></div></div>
      </div>
      <p class="sr-only tour-say" aria-live="polite"></p>
    </div>`);
    doc.body.appendChild(el);
    doc.documentElement.classList.add('touring');
    spoken = false;
    el.addEventListener('click', onClick);
    doc.addEventListener('keydown', onKey, true);
    root.addEventListener('resize', place);
    root.addEventListener('scroll', place, true);
    /* popstate: Back can land on the same address the tour last showed, which fires no hashchange. */
    root.addEventListener('popstate', onLeave);
    root.addEventListener('hashchange', onLeave);
  }
  function unmount() {
    if (!el) return;
    doc.removeEventListener('keydown', onKey, true);
    root.removeEventListener('resize', place);
    root.removeEventListener('scroll', place, true);
    root.removeEventListener('popstate', onLeave);
    root.removeEventListener('hashchange', onLeave);
    root.cancelAnimationFrame(raf);
    el.remove(); el = null;
    doc.documentElement.classList.remove('touring');
  }

  /* Screen readers hear the dialog when it opens; after that, each new step is read out. */
  function say(text) {
    const live = el.querySelector('.tour-say');
    live.textContent = '';
    if (!spoken) { spoken = true; return; }
    setTimeout(() => { if (el) live.textContent = text; }, 80);
  }

  function paint(s) {
    const content = steps.filter((x) => !x.kind);
    const k = content.indexOf(s);
    const label = s.kind === 'welcome' ? 'Tour · about a minute' : s.kind === 'done' ? 'Tour finished' : `Step ${k + 1} of ${content.length}`;
    el.querySelector('.tour-n').textContent = label;
    el.querySelector('.tour-art').innerHTML = s.kind ? `<span class="tour-logo">${UI.logo('')}</span><span class="tour-bee">${UI.bee(40)}</span>` : '';
    el.querySelector('#tour-t').textContent = s.title;
    el.querySelector('#tour-b').textContent = s.body;
    el.querySelector('.tour-dots').innerHTML = s.kind ? '' : content.map((x, j) => `<i class="${j === k ? 'on' : j < k ? 'past' : ''}"></i>`).join('');
    let acts;
    if (s.kind === 'welcome') acts = '<button type="button" class="btn ghost" data-t="later">Not now</button><button type="button" class="btn pri" data-t="go">Show me around</button>';
    else if (s.kind === 'done') acts = '<button type="button" class="btn pri" data-t="finish">Start using Hive Tool</button>';
    else acts = (k > 0 ? '<button type="button" class="btn ghost" data-t="back">Back</button>' : '') + `<button type="button" class="btn pri" data-t="next">${k === content.length - 1 ? 'Finish' : 'Next'}</button>`;
    el.querySelector('.tour-acts').innerHTML = acts;
    say(`${s.kind ? '' : label + '. '}${s.title}. ${s.body}`);
  }

  /* How the card sits: centred (no target), a bottom sheet (a phone held upright), or beside the target. */
  function setMode(t) {
    const m = !t ? 'center' : phone() && !short() ? 'sheet' : 'beside';
    el.classList.toggle('is-center', m === 'center');
    el.classList.toggle('is-sheet', m === 'sheet');
    return m;
  }

  /* Spotlight the target and put the card where it hides none of the spotlight. */
  function place() {
    if (!el) return;
    root.cancelAnimationFrame(raf);
    raf = root.requestAnimationFrame(() => {
      if (!el) return;
      const s = steps[at], spot = el.querySelector('.tour-spot'), card = el.querySelector('.tour-card');
      const t = s && s.target ? doc.querySelector(s.target) : null;
      const m = setMode(t);
      card.style.left = card.style.top = '';
      if (m === 'center') { spot.style.opacity = '0'; return; }
      const vw = doc.documentElement.clientWidth, vh = root.innerHeight, pad = 6, gap = 14, edge = 12;
      const r = t.getBoundingClientRect(), cw = card.offsetWidth, ch = card.offsetHeight;
      const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
      /* The spotlight: the target with a little room around it, kept on screen. */
      const x1 = Math.max(4, r.left - pad), y1 = Math.max(4, r.top - pad);
      let x2 = Math.min(vw - 4, r.right + pad), y2 = Math.min(vh - 4, r.bottom + pad);
      let left = null, top = null;
      if (m === 'sheet') y2 = Math.min(y2, vh - edge - ch - 8);
      else if (y2 + gap + ch <= vh - edge) { top = y2 + gap; left = clamp(x1, edge, vw - cw - edge); }
      else if (y1 - gap - ch >= edge) { top = y1 - gap - ch; left = clamp(x1, edge, vw - cw - edge); }
      else if (x2 + gap + cw <= vw - edge) { left = x2 + gap; top = clamp(y1, edge, vh - ch - edge); }
      else if (x1 - gap - cw >= edge) { left = x1 - gap - cw; top = clamp(y1, edge, vh - ch - edge); }
      else {
        /* No room beside it (a wide target on a short screen): the card takes the bottom right
           corner and the spotlight stops at its left edge. Cutting across the target instead would
           slice through its text, so that's only for when too little width would be left. */
        left = vw - cw - edge; top = vh - ch - edge;
        if (left - gap - x1 >= Math.min(160, x2 - x1)) x2 = Math.min(x2, left - gap); else y2 = Math.min(y2, top - gap);
      }
      Object.assign(spot.style, { opacity: '1', left: x1 + 'px', top: y1 + 'px', width: Math.max(24, x2 - x1) + 'px', height: Math.max(24, y2 - y1) + 'px' });
      if (left !== null) { card.style.left = left + 'px'; card.style.top = top + 'px'; }
    });
  }

  /* Bring a target into view below the bars that stay put (and above the card on phones). */
  function reveal(t) {
    const bar = t.closest('.top, .rail, .ebar');
    if (bar && pinned(bar)) return;
    const stuck = ['.top', '.ebar'].concat(narrow() ? ['.rail'] : []).map((q) => doc.querySelector(q)).filter((e) => e && pinned(e));
    const safeTop = stuck.reduce((b, e) => Math.max(b, e.getBoundingClientRect().bottom), 0) + 14;
    const safeBottom = root.innerHeight - (el.classList.contains('is-sheet') ? el.querySelector('.tour-card').offsetHeight + 24 : 14);
    const r = t.getBoundingClientRect();
    /* On a short screen, lift it to the top so the card has room below it. */
    if (short() || r.top < safeTop || r.bottom > safeBottom) root.scrollBy({ top: r.top - safeTop, behavior: 'instant' });
  }

  /* Open a tool without adding a history entry (the Back button should end the tour, not step through it). */
  function goTo(route) {
    if ((root.location.hash.match(/^#\/([\w-]+)/) || [])[1] === route) return;
    root.history.replaceState(null, '', '#/' + route);
    app.render();
    root.scrollTo(0, 0);
  }

  async function show(k) {
    if (busy || !el) return;
    busy = true;
    try {
      at = Math.max(0, Math.min(steps.length - 1, k));
      const s = steps[at];
      if (s.route) { goTo(s.route); await frame(); }
      if (!el) return;
      paint(s);
      const t = s.target ? doc.querySelector(s.target) : null;
      setMode(t);
      if (t) { await frame(); if (!el) return; reveal(t); await frame(); }
      place();
      if (!reduced()) await wait(40);
      const btn = el && el.querySelector('[data-t="next"], [data-t="go"], [data-t="finish"]');
      if (btn) btn.focus({ preventScroll: true });
    } finally { busy = false; }
  }

  /* ---------- starting and ending ---------- */
  /* Where focus goes when the tour ends: back to what opened it, found again after the page redraws. */
  function rememberFocus(from) {
    const a = doc.activeElement;
    if (from) refocus = () => doc.querySelector(from);
    else if (!a || a === doc.body || a === doc.documentElement) refocus = null;
    else if (a.id) { const id = a.id; refocus = () => doc.getElementById(id); }
    else refocus = () => (a.isConnected ? a : null);
  }
  function begin() {
    if (snap !== null) return;
    snap = JSON.stringify(app.state.p);
    returnTo = root.location.hash || '#/overview';
    app.quiet(true);
    loadSample();
    app.touch();
  }
  function finish() {
    if (!el) return;
    unmount();
    const toured = snap !== null;
    if (toured) {
      app.state.p = JSON.parse(snap);
      snap = null;
      app.quiet(false);
      app.touch();
    }
    app.state.tour = { seen: true };
    app.save();
    if (toured) {
      if (returnTo && root.location.hash !== returnTo) root.history.replaceState(null, '', returnTo);
      app.render();
      root.scrollTo(0, 0);
    }
    returnTo = '';
    const f = refocus && refocus(); refocus = null;
    if (f && f.getClientRects().length) f.focus({ preventScroll: true });
  }
  /* Back (or any other way off the page) ends the tour where the person went. */
  function onLeave() { returnTo = root.location.hash; finish(); }
  T.active = () => !!el;

  /** The welcome card (first visit). */
  T.welcome = function (a) {
    app = a || HT.app;
    if (el) return;
    rememberFocus();
    steps = [{ id: 'welcome', kind: 'welcome', title: 'Welcome to Hive Tool', body: 'Take a one-minute tour of the tools. It runs on a sample, so your own drafts stay exactly as they are.' }];
    mount();
    at = 0;
    paint(steps[0]); place();
    setTimeout(() => { const b = el && el.querySelector('[data-t="go"]'); if (b) b.focus({ preventScroll: true }); }, 30);
  };

  /** The tour itself, from its first step. `from` is where focus goes when it ends (a CSS selector). */
  T.start = function (a, from) {
    app = a || HT.app;
    if (!el) { rememberFocus(from); mount(); }
    begin();
    steps = buildSteps();
    show(0);
  };

  function onClick(e) {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const act = b.getAttribute('data-t');
    if (act === 'go') { begin(); steps = buildSteps(); show(0); }
    else if (act === 'next') show(at + 1);
    else if (act === 'back') show(at - 1);
    else if (act === 'later' || act === 'close' || act === 'finish') finish();
  }
  function onKey(e) {
    if (!el) return;
    /* The page's own shortcuts wait until the tour ends. */
    e.stopPropagation();
    const s = steps[at], card = el.querySelector('.tour-card');
    if (e.key === 'Escape') { e.preventDefault(); finish(); return; }
    if (e.key === 'ArrowRight' && s && !s.kind) { e.preventDefault(); show(at + 1); return; }
    if (e.key === 'ArrowLeft' && s && !s.kind && at > 0) { e.preventDefault(); show(at - 1); return; }
    if (e.key === 'Tab') {
      const f = UI.$$('button', card);
      if (!f.length) return;
      e.preventDefault();
      const i = f.indexOf(doc.activeElement);
      const next = e.shiftKey ? (i <= 0 ? f.length - 1 : i - 1) : (i === f.length - 1 ? 0 : i + 1);
      f[next].focus({ preventScroll: true });
      return;
    }
    /* Keys outside the card do nothing while the tour is open. */
    if (!card.contains(e.target)) e.preventDefault();
  }
})(window);
