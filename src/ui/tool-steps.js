/* Hive Tool · Step by step: the whole task one step at a time, with pass or fail at every step.
 *
 * It reuses the builders: each step shows one of them for one model, and the bar at the bottom
 * says whether that step passes, what's left, and where to go next. The last step is the result
 * for the whole task, with every field ready to copy into the task.
 */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util, UI = HT.ui;
  const tool = (id) => HT.tools.filter((t) => t.id === id)[0];

  /* The steps for the project and task type in use. */
  function plan(app) {
    const P = app.P, names = app.entNames(), sxs = app.isSxs(), rank = app.hasRanking();
    const sh = (n) => (app.entity(n) || {}).short || n;
    const s = [{ id: 'type', title: 'Your task', short: 'Your task' }];
    names.forEach((n) => {
      s.push({ id: 'rate', ent: n, tool: 'issues', cols: ['2', '3', '4', '5'], title: `${n}: satisfaction and issues`, short: `${sh(n)} · issues` });
      s.push({ id: 'fit', ent: n, tool: 'fit', cols: ['8', '9', '10'], title: `${n}: country fit`, short: `${sh(n)} · country fit` });
    });
    names.forEach((n) => s.push({ id: 'rubric', ent: n, tool: 'rubric', cols: ['6', '7'], title: `Rubric for ${n}`, short: `Rubric · ${sh(n)}` }));
    if (sxs) s.push({ id: 'rank', tool: 'ranking', title: 'Side by side (SxS)', short: 'SxS' });
    else if (rank) s.push({ id: 'rank', tool: 'ranking', title: `Rank the ${names.length} ${P.noun.many}`, short: 'Ranking' });
    s.push({ id: 'result', title: 'Result', short: 'Result' });
    return s;
  }

  /* Where a step stands: empty, part, error, warn or ok, with its problems. */
  function check(app, st) {
    if (st.id === 'type') return { state: 'ok', probs: [] };
    if (st.id === 'rank') {
      const sxs = app.isSxs();
      if (sxs && !app.ps.sxsPick && !String(app.ps.sxsWhy || '').trim()) return { state: 'empty', probs: [] };
      const { r, problems } = app.rankingProblems();
      if (!sxs && r.missing && r.missing.length) return { state: 'empty', probs: [], missing: r.missing };
      const probs = problems.filter((p) => p.sev !== 'tip');
      return { state: probs.some((p) => p.sev === 'error') ? 'error' : probs.length ? 'warn' : 'ok', probs };
    }
    if (st.id === 'result') return { state: 'ok', probs: [] };
    const state = app.status(st.ent, st.cols);
    const probs = state === 'empty' ? [] : app.lint(st.ent).problems.filter((p) => st.cols.indexOf(p.col) >= 0 && p.sev !== 'tip');
    return { state, probs };
  }
  const WORD = { empty: 'Not started', part: 'In progress', error: 'Has errors', warn: 'Has warnings', ok: 'Passes' };

  HT.tool({
    id: 'steps', title: 'Step by step', short: 'Step by step', sub: 'Guided, with pass or fail', icon: 'steps', group: 'start', cols: null,
    render(host, app) {
      const P = app.P, ps = app.ps;
      let inner = null;
      host.innerHTML = `<div class="wz">
        <div class="wz-top">
          <div class="wz-title"><span class="th-ic">${UI.icon('steps', 22)}</span><div><h1>Step by step</h1><p class="hint">${UI.esc(P.name)}${P.taskTypes ? ' · ' + UI.esc(P.taskType(ps.type).name) : ''} · one step at a time, with pass or fail at each step.</p></div></div>
          <div class="wz-prog"><div class="wz-bar"><i></i></div><span id="wz-n"></span></div>
          <nav class="wz-nav" aria-label="Steps" id="wz-nav"></nav>
        </div>
        <div class="wz-body" id="wz-body"></div>
        <div class="wz-foot" id="wz-foot" role="region" aria-label="This step"></div>
      </div>`;
      const nav = host.querySelector('#wz-nav'), body = host.querySelector('#wz-body'), foot = host.querySelector('#wz-foot');

      const steps = () => plan(app);
      const at = () => Math.max(0, Math.min(steps().length - 1, +ps.step || 0));

      function paintNav() {
        const ss = steps(), k = at();
        nav.innerHTML = ss.map((st, i) => {
          const c = check(app, st);
          return `<button type="button" data-step="${i}"${i === k ? ' aria-current="step"' : ''} title="${UI.esc(st.title)}: ${WORD[c.state]}"><i class="dot ${st.id === 'type' || st.id === 'result' ? '' : c.state}" aria-hidden="true"></i><b>${i + 1}</b><span>${UI.esc(st.short)}</span></button>`;
        }).join('');
        host.querySelector('.wz-bar i').style.width = ((k + 1) / ss.length) * 100 + '%';
        host.querySelector('#wz-n').textContent = `Step ${k + 1} of ${ss.length}`;
        const cur = nav.querySelector('[aria-current]'); if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
      }

      function paintFoot() {
        const ss = steps(), k = at(), st = ss[k], c = check(app, st);
        const next = ss[k + 1], prev = ss[k - 1];
        let verdict = '';
        if (st.id === 'type') verdict = `<span class="wz-v">${UI.icon('list', 18)} ${U.plural(ss.length - 2, 'step')} to go, then the result.</span>`;
        else if (st.id === 'result') verdict = '';
        else if (c.state === 'empty') verdict = `<span class="wz-v">${UI.icon('list', 18)} Not filled in yet${c.missing && c.missing.length ? `: rate ${UI.esc(c.missing.join(' and '))} first` : ''}.</span>`;
        else if (c.state === 'ok') verdict = `<span class="wz-v ok">${UI.icon('ok', 18)} This step passes.</span>`;
        else {
          const e = c.probs.filter((p) => p.sev === 'error').length, w = c.probs.length - e;
          verdict = `<button type="button" class="wz-v ${c.state === 'error' ? 'error' : 'warn'}" data-why>${UI.icon('alert', 18)} ${c.state === 'part' ? 'In progress: ' : ''}${e ? U.plural(e, 'error') : ''}${e && w ? ', ' : ''}${w ? U.plural(w, 'warning') : ''}${!e && !w ? 'not finished' : ''} · <u>why</u></button>`;
        }
        foot.innerHTML = `${prev ? `<button class="btn" type="button" data-go="${k - 1}">${UI.icon('back', 16)} Back</button>` : '<span></span>'}
          ${verdict}
          ${next ? `<button class="btn pri" type="button" data-go="${k + 1}">${k === 0 ? 'Start' : 'Next'} ${UI.icon('arrow', 16)}<small>${UI.esc(next.short)}</small></button>` : '<span></span>'}`;
      }

      function paintBody() {
        if (inner) { try { inner(); } catch (e) { /* ignore */ } inner = null; }
        const ss = steps(), k = at(), st = ss[k];
        body.innerHTML = '';
        body.className = 'wz-body wz-' + st.id;
        if (st.id === 'type') return typeStep();
        if (st.id === 'result') return resultStep();
        if (st.ent) ps.ent = st.ent;
        const box = UI.h(`<section class="wz-step"><div class="wz-h"><span class="wz-k">${k + 1}</span><div><h2>${UI.esc(st.title)}</h2><p class="hint">${UI.esc(intro(st))}</p></div></div><div class="wz-tool"></div></section>`);
        body.appendChild(box);
        const t = tool(st.tool);
        inner = t.render(box.querySelector('.wz-tool'), app) || null;
      }
      function intro(st) {
        const n = P.noun;
        if (st.id === 'rate') return `Pick the satisfaction for ${st.ent}, then each issue: describe it in your own words to find the exact tag, then what went wrong and the turns.`;
        if (st.id === 'fit') return `How well ${st.ent} fitted your country across the whole conversation, and the [Category]: Comment lines.`;
        if (st.id === 'rubric') return `Score each criterion for ${st.ent} on the final state of the conversation, with the turns. Flag a criterion only if it is broken.`;
        if (st.id === 'rank') return app.isSxs() ? 'Pick one of the five options, then say which model you preferred and why, with the turns.' : `Rank by Overall satisfaction first. If ${n.many} are tied, it walks the tie-breakers with you.`;
        return '';
      }

      function typeStep() {
        const ss = steps();
        body.innerHTML = `<section class="wz-step">
          <div class="wz-h"><span class="wz-k">1</span><div><h2>Your task</h2><p class="hint">${HT.projectOrder.length > 1 ? 'Pick the project and the task type.' : P.taskTypes ? `Pick your ${UI.esc(P.name)} task type.` : `A ${UI.esc(P.name)} task.`} Everything after follows the rules for it.</p></div></div>
          ${HT.projectOrder.length > 1 ? `<div class="wz-pick" role="group" aria-label="Project">${HT.projectOrder.map((id) => { const X = HT.projects[id]; return `<button type="button" data-proj="${id}" aria-pressed="${id === app.state.project}"><b>${UI.esc(X.name)}</b><small>${UI.esc(X.tagline)}</small></button>`; }).join('')}</div>` : ''}
          ${P.taskTypes ? `<h3 class="wz-sub">Task type</h3><div class="wz-pick" role="group" aria-label="Task type">${P.taskTypes.map((t) => `<button type="button" data-ttype="${t.id}" aria-pressed="${t.id === ps.type}"><b>${UI.esc(t.name)}</b><small>${UI.esc(t.note)}</small></button>`).join('')}</div>` : ''}
          <h3 class="wz-sub">What you’ll do</h3>
          <ol class="wz-list">${ss.slice(1).map((st) => `<li>${UI.esc(st.title)}</li>`).join('')}</ol>
          <p class="hint">Your drafts are saved in this browser as you go. To start a new task, use <b>New task</b> at the top: you can undo it.</p>
        </section>`;
      }

      function resultStep() {
        const ss = steps(), names = app.entNames();
        const checks = ss.map((st, i) => ({ st, i, c: check(app, st) })).filter((x) => x.st.id !== 'type' && x.st.id !== 'result');
        const bad = checks.filter((x) => x.c.state === 'error'), warn = checks.filter((x) => x.c.state === 'warn'), todo = checks.filter((x) => x.c.state === 'empty' || x.c.state === 'part');
        let head;
        if (!bad.length && !warn.length && !todo.length) head = `<div class="big-state ok"><span class="bee-ok">${UI.bee(34)}</span><div>Ready to submit<small>Every step passes. Copy each field into the task.</small></div></div>`;
        else if (bad.length || todo.length) head = `<div class="big-state error">${UI.icon('alert', 26)}<div>Not ready yet<small>${[bad.length ? U.plural(bad.length, 'step') + ' with errors' : '', todo.length ? U.plural(todo.length, 'step') + ' not finished' : '', warn.length ? U.plural(warn.length, 'step') + ' with warnings' : ''].filter(Boolean).join(' · ')}</small></div></div>`;
        else head = `<div class="big-state warn">${UI.icon('alert', 26)}<div>Almost: ${U.plural(warn.length, 'step')} with warnings<small>No errors. Check the warnings before you submit.</small></div></div>`;
        const left = checks.filter((x) => x.c.state !== 'ok');
        const fields = (n) => {
          const c = app.cols(n), out = [];
          [['2', P.columns[2]], ['3', P.columns[3]], ['4', P.columns[4]], ['5', P.columns[5]], ['8', P.columns[8]], ['9', P.columns[9]], ['10', P.columns[10]], ['6', P.columns[6]], ['7', P.columns[7]]].forEach(([k, label]) => out.push(UI.out(label, c[k] || '', 'Empty')));
          return out.join('');
        };
        body.innerHTML = `<section class="wz-step">
          <div class="wz-h"><span class="wz-k">${ss.length}</span><div><h2>Result</h2><p class="hint">The whole task at a glance: what passes, what’s left, and every field to copy.</p></div></div>
          ${head}
          ${left.length ? `<ul class="wz-left">${left.map((x) => `<li><i class="dot ${x.c.state}" aria-hidden="true"></i><span><b>${UI.esc(x.st.title)}</b><small>${UI.esc(WORD[x.c.state])}${x.c.probs.length ? ': ' + UI.esc(x.c.probs[0].fmsg || x.c.probs[0].msg).replace(/`/g, '') : ''}</small></span><button class="btn sm" type="button" data-go="${x.i}">Go to step ${x.i + 1}</button></li>`).join('')}</ul>` : ''}
          <h3 class="wz-sub">Fields to copy into the task</h3>
          <div class="wz-copy">${names.map((n) => `<details class="card"${n === names[0] ? ' open' : ''}><summary><b>${UI.esc(n)}</b> <span class="chip">${UI.esc(WORD[app.status(n)] || '')}</span></summary>${fields(n)}</details>`).join('')}</div>
          ${app.hasRanking() || app.isSxs() ? `<p class="hint" style="margin-top:12px">The ${app.isSxs() ? 'SxS fields are' : 'ranking fields are'} on the <a href="#" data-go="${ss.findIndex((x) => x.id === 'rank')}">${app.isSxs() ? 'SxS' : 'ranking'} step</a>, ready to copy.</p>` : ''}
        </section>`;
      }

      function show(i, focus) {
        ps.step = i; app.save();
        paintNav(); paintBody(); paintFoot();
        if (focus) { const h = body.querySelector('h2'); if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } root.scrollTo(0, 0); }
      }

      host.addEventListener('click', (e) => {
        const go = e.target.closest('[data-go]'), step = e.target.closest('[data-step]');
        if (go) { e.preventDefault(); show(+go.getAttribute('data-go'), true); return; }
        if (step) { show(+step.getAttribute('data-step'), true); return; }
        if (e.target.closest('[data-why]')) {
          const p = body.querySelector('#is-probs, #rb-probs, #cf-probs, #rk-probs, #sx-probs');
          if (p) p.scrollIntoView({ block: 'start', behavior: 'smooth' });
          return;
        }
        const pj = e.target.closest('[data-proj]');
        if (pj && pj.getAttribute('data-proj') !== app.state.project) { app.state.project = pj.getAttribute('data-proj'); app.ps.step = 0; app.save(); app.touch(); app.render(); return; }
        const tt = e.target.closest('[data-ttype]');
        if (tt && tt.getAttribute('data-ttype') !== ps.type) { ps.type = tt.getAttribute('data-ttype'); ps.step = 0; app.save(); app.touch(); app.render(); }
      });
      const off = app.on('cols', () => { paintNav(); paintFoot(); });
      const offRank = app.on('rank', () => { paintNav(); paintFoot(); });
      show(at(), false);
      return () => { off(); offRank(); if (inner) { try { inner(); } catch (e) { /* ignore */ } } };
    }
  });
})(window);
