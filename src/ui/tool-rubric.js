/* Hive Tool · Rubric builder: Columns 6 and 7 for one agent or model. */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util, UI = HT.ui;
  const blank = () => ({ v: '', flag: '', turns: '', why: '' });

  /* The predefined rubric, pasted from the task: one criterion per line. */
  function criteria(text) {
    return String(text || '').split('\n').map((l) => l.replace(/^\s*(?:[-*•]\s*)?(?:#?\s*\d+\s*[:.)\-–]?\s*)?/, '').trim()).filter(Boolean);
  }

  HT.tool({
    id: 'rubric', title: 'Rubric builder', short: 'Rubric', sub: 'Columns 6–7', icon: 'rubric', group: 'build', rating: true, cols: ['6', '7'],
    render(host, app) {
      const P = app.P, name = app.ent(), ps = app.ps, noun = P.noun, just = P.col7 === 'justification';
      const read = HT.compose.read(P, app.cols(name));
      const crit = criteria(ps.rubricText);
      const others = app.entNames().map((n) => app.lint(n).model.rubric.items.length);
      let count = +ps.criteria || Math.max(read.rubric.length, crit.length, ...others) || 3;
      const rows = read.rubric.map((r) => Object.assign(blank(), r));
      while (rows.length < count) rows.push(blank());

      host.innerHTML = `${app.head(this, `Score each predefined criterion for <b>${UI.esc(name)}</b> on the <b>final state</b> of the conversation, after all ${UI.esc(noun.many)} are rated. Columns 6 and 7 come out with the same numbering.`, ['<span class="chip amber">Section 9</span>'])}
        <div class="split">
          <div>
            <section class="card">
              <div class="card-h"><h2>This task's rubric</h2><span class="hint">Shared by all ${UI.esc(noun.many)}</span>
                <span class="end" role="group" aria-label="Number of criteria"><button class="btn sm" type="button" id="rb-minus" aria-label="One criterion fewer">−</button><b id="rb-count" aria-live="polite" style="min-width:94px;text-align:center">${U.plural(count, 'criterion', 'criteria')}</b><button class="btn sm" type="button" id="rb-plus" aria-label="One more criterion">+</button></span></div>
              <details${crit.length ? '' : ''}><summary class="hint" style="cursor:pointer">Paste the predefined rubric from the task (optional): each row then shows its criterion</summary>
                <textarea class="in" id="rb-text" rows="4" style="margin-top:8px" placeholder="#1 Delivers a schedule spreadsheet covering…&#10;#2 Drafts availability update emails…&#10;#3 Leaves all drafted emails unsent…">${UI.esc(ps.rubricText || '')}</textarea></details>
              <div class="note info" style="margin-top:12px"><p><b>Score the result at the end.</b> If the ${UI.esc(noun.one)} fixed a mistake by the final turn, the criterion is Yes; the friction belongs in Columns 2 to 5. <b>Check where the outcome lives</b>: open the draft, the file, the booking. If it was only claimed, it is No.</p></div>
            </section>
            <section id="rb-rows" style="margin-top:16px"></section>
            <section class="card" style="margin-top:16px" id="rb-grid"></section>
          </div>
          <aside class="side" aria-label="Output and problems">
            <section class="card" id="rb-out"></section>
            <section class="card" id="rb-probs"></section>
          </aside>
        </div>`;

      const rowsBox = host.querySelector('#rb-rows'), out = host.querySelector('#rb-out'), probsBox = host.querySelector('#rb-probs'), grid = host.querySelector('#rb-grid');
      let cur = [];

      function write() { app.setCols(HT.compose.rubric(P, rows), name); }

      function paintRows() {
        const crits = criteria(ps.rubricText);
        rowsBox.innerHTML = rows.map((r, i) => `<div class="crit" data-i="${i}">
          <div class="slot-h"><span class="slot-n">#${i + 1}</span><b>Criterion ${i + 1}</b></div>
          ${crits[i] ? `<p class="crit-t">${UI.esc(crits[i])}</p>` : ''}
          <div class="crit-g">
            <div><span class="lbl">Column 6</span><div class="vals" role="group" aria-label="Score for criterion ${i + 1}">${['Yes', 'No', 'N/R'].map((v) => `<button type="button" data-v="${v}" aria-pressed="${r.v === v}">${v}</button>`).join('')}</div></div>
            <label><span class="lbl">Turns · Column 7</span><input class="in" data-f="turns" inputmode="numeric" autocomplete="off" placeholder="${r.v === 'N/R' ? 'N/R' : '2, 5'}" value="${UI.esc(r.v === 'N/R' ? '' : r.turns)}"${r.v === 'N/R' ? ' disabled' : ''}></label>
            <label><span class="lbl">${P.rubricFlags === 'c7' ? 'Flag, only if broken · Column 7' : 'Flag, only if broken'}</span><select class="in" data-f="flag"${r.v === 'N/R' ? ' disabled' : ''}><option value="">No flag</option>${P.flags.map((f) => `<option value="${UI.esc(f.name)}"${r.flag === f.name ? ' selected' : ''}>[FLAG: ${UI.esc(f.name)}]</option>`).join('')}</select></label>
          </div>
          ${just ? `<label style="display:block;margin-top:10px"><span class="lbl">${r.v === 'N/R' && P.nrWhy ? 'Why N/R · Column 7' : 'Why · Column 7, after the turns'}</span><input class="in" data-f="why" autocomplete="off" placeholder="${r.v === 'N/R' && P.nrWhy ? 'Why the branch never came up, e.g. The follow-up never came up.' : `What the ${UI.esc(noun.one)} did, e.g. Saved the draft in Gmail and left it unsent.`}" value="${UI.esc(r.why)}"${r.v === 'N/R' && !P.nrWhy ? ' disabled' : ''}></label>` : ''}
          ${r.flag && r.v !== 'N/R' ? `<p class="hint" style="margin:8px 0 0">${UI.esc(P.flags.filter((f) => f.name === r.flag)[0].when)} The flag never changes the score.</p>` : ''}
          <ul class="slot-msgs" data-msgs></ul>
        </div>`).join('');
      }

      function paintGrid() {
        const names = app.entNames();
        const items = names.map((n) => app.lint(n).model.rubric.items);
        const max = Math.max(count, ...items.map((x) => x.length));
        grid.innerHTML = `<div class="card-h"><h2>All ${UI.esc(noun.many)} at a glance</h2></div><div style="overflow-x:auto"><table class="matrix"><thead><tr><th scope="col">Criterion</th>${names.map((n) => `<th scope="col">${UI.esc(app.entity(n).short)}</th>`).join('')}</tr></thead><tbody>${Array.from({ length: max }, (_, i) => `<tr><th scope="row">#${i + 1}</th>${items.map((it) => { const x = it[i]; return `<td>${x && x.v ? `<span class="badge ${x.v === 'N/R' ? 'NR' : x.v}">${x.v}${x.flag ? ' ⚑' : ''}</span>` : '<span class="badge none">–</span>'}</td>`; }).join('')}</tr>`).join('')}
          <tr><th scope="row">Yes</th>${names.map((n) => { const s = app.lint(n).model.summary; return `<td><b>${s.total ? s.yes + '/' + s.total : '–'}</b></td>`; }).join('')}</tr></tbody></table></div><p class="hint" style="margin:8px 0 0">⚑ flagged. The Ranking helper uses these counts.</p>`;
      }

      function refresh() {
        const cols = app.cols(name), r = app.lint(name);
        cur = app.isEmpty(name, ['6', '7']) ? [] : r.problems.filter((p) => p.col === '6' || p.col === '7' || p.id === 'x.five');
        const s = r.model.summary;
        out.innerHTML = `<div class="probs-h"><h2>Your columns</h2>${UI.tally({ error: cur.filter((p) => p.sev === 'error').length, warn: cur.filter((p) => p.sev === 'warn').length })}</div>
          <p style="margin:10px 0 12px;font-weight:700">${s.total ? `${s.yes} of ${s.total} Yes · ${U.plural(s.no, 'unflagged No')}${s.flaggedNo ? ` · ${s.flaggedNo} flagged` : ''}${s.nr ? ` · ${s.nr} N/R` : ''}` : '<span class="muted">Not scored yet</span>'}</p>
          ${UI.out('Column 6 · ' + P.columns[6], cols[6], '#1: Yes')}${UI.out('Column 7 · ' + P.columns[7], cols[7], just ? '#1: Turns: 1, 3' : '#1: 1, 3')}`;
        probsBox.innerHTML = `<div class="probs-h"><h2>To fix</h2></div><div style="margin-top:10px">${cur.length ? UI.problemList(cur, { where: HT.ui.where, form: true }) : `<p class="empty-ok">${cols[6] ? 'Nothing to fix in Columns 6 and 7.' : 'Score each criterion to start.'}</p>`}</div>`;
        const whyTip = cur.some((p) => p.id === 'c7.why');
        UI.$$('.crit', rowsBox).forEach((el) => {
          const i = +el.getAttribute('data-i'), row = rows[i];
          const msgs = cur.filter((p) => p.line === i && (p.col === '6' || p.col === '7') && p.id !== 'c7.why')
            .map((p) => ({ sev: p.sev, msg: (p.fmsg || p.msg).replace(/^#\d+ is /, 'This criterion is ').replace(/^#\d+(?:,\s*#\d+)*:\s*/, '') }));
          if (whyTip && row && row.v && row.v !== 'N/R' && String(row.turns).trim() && !String(row.why).trim()) msgs.push({ sev: 'tip', msg: `Add what the ${noun.one} did, after the turns.` });
          el.querySelector('[data-msgs]').innerHTML = msgs.map((m) => `<li>${UI.sevIcon(m.sev)}<span>${UI.rich(HT.cap(m.msg))}</span></li>`).join('');
        });
        paintGrid();
      }

      rowsBox.addEventListener('click', (e) => {
        const b = e.target.closest('[data-v]'); if (!b) return;
        const i = +b.closest('.crit').getAttribute('data-i'), v = b.getAttribute('data-v');
        rows[i].v = rows[i].v === v ? '' : v;
        paintRows(); write(); refresh();
        const again = UI.$(`.crit[data-i="${i}"] [data-v="${v}"]`, rowsBox); if (again) again.focus();
      });
      rowsBox.addEventListener('input', (e) => {
        const f = e.target.getAttribute('data-f'); if (!f || f === 'flag') return;
        rows[+e.target.closest('.crit').getAttribute('data-i')][f] = e.target.value; write();
      });
      rowsBox.addEventListener('change', (e) => {
        if (e.target.getAttribute('data-f') !== 'flag') return;
        const i = +e.target.closest('.crit').getAttribute('data-i');
        rows[i].flag = e.target.value; paintRows(); write(); refresh();
      });
      const setCount = (n) => {
        count = Math.max(1, Math.min(12, n));
        ps.criteria = count;
        while (rows.length < count) rows.push(blank());
        if (rows.length > count) rows.length = count;
        host.querySelector('#rb-count').textContent = U.plural(count, 'criterion', 'criteria');
        paintRows(); write(); app.touch(); refresh();
      };
      host.querySelector('#rb-minus').addEventListener('click', () => setCount(count - 1));
      host.querySelector('#rb-plus').addEventListener('click', () => setCount(count + 1));
      host.querySelector('#rb-text').addEventListener('input', (e) => {
        ps.rubricText = e.target.value; app.save();
        const n = criteria(ps.rubricText).length;
        if (n && n !== count) setCount(n); else paintRows(), refresh();
      });
      UI.bindProblems(probsBox, () => cur, (p, f) => { HT.ui.applyFix(app, f, name); app.render(); });

      paintRows(); refresh();
      const off = app.on('cols', (n) => { if (n === name) refresh(); });
      return () => off();
    }
  });
})(window);
