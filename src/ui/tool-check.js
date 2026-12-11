/* Hive Tool · Row check: lint Columns 2 to 10 for one agent or model. */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util, UI = HT.ui;
  const COLS = ['2', '3', '4', '5', '6', '7', '8', '9', '10'];

  /* Where a problem is, in words. */
  HT.ui.where = (p) => {
    if (p.col === 'J') return 'Justification';
    if (p.col === 'R') return 'Ranking';
    const base = `Col ${p.col}`;
    if (p.line == null) return base;
    return p.col === '9' || p.col === '10' ? `${base} · line ${p.line + 1}` : `${base} · #${p.line + 1}`;
  };

  /* Apply one fix to the current agent or model. Returns the changed columns. */
  HT.ui.applyFix = (app, fix, name) => {
    const cols = app.cols(name), by = {};
    fix.edits.forEach((e) => { (by[e.col] = by[e.col] || []).push(e); });
    const patch = {};
    Object.keys(by).forEach((k) => { patch[k] = HT.applyEdits(cols[k] || '', by[k]); });
    app.setCols(patch, name);
    return patch;
  };

  function placeholder(P, c) {
    return {
      2: P.sat[1].name, 3: 'Instruction following, Language & locale fit   (or: No issues)',
      4: '#1: [L3 Loss Tag] - what went wrong\n#2: [L3 Loss Tag] - what went wrong', 5: '#1: 3, 5\n#2: 4',
      6: '#1: Yes\n#2: No\n#3: N/R', 7: P.col7 === 'justification' ? '#1: Turns: 1, 3. What the model did\n#2: Turns: 2, 5. …\n#3: N/R' : '#1: 1, 3\n#2: 2, 5\n#3: N/R',
      8: P.fit[1].label, 9: '[Category]: Comment   (or: N/A)', 10: '[Category]: Comment   (or: N/A)'
    }[c];
  }
  const SUB = { 2: 'one of 5 options', 3: 'L2s, biggest impact first', 4: '#n: [L3 Loss Tag] - …', 5: 'turns per issue', 6: 'Yes, No or N/R', 7: '', 8: 'one of 3 options', 9: '[Category]: Comment', 10: '[Category]: Comment' };

  HT.tool({
    id: 'check', title: 'Paste to check', short: 'Paste to check', sub: 'Check what you wrote', icon: 'check', group: 'check', rating: true, cols: COLS,
    render(host, app) {
      const P = app.P, name = app.ent(), noun = P.noun, ps = app.ps;
      const hide = app.state.hide = app.state.hide || { error: false, warn: false, tip: false };
      host.innerHTML = `${app.head(this, `Type or paste what you wrote for <b>${UI.esc(name)}</b>, Columns 2 to 10. Each mistake is underlined where it is: hover over it, or put the cursor on it, to read what's wrong and fix it.`)}
        <div class="row" style="margin-bottom:14px">
          <span class="menu"><button class="btn" type="button" id="ck-load">${UI.icon('book', 16)} Load a rated example ${UI.icon('down', 14)}</button></span>
          <button class="btn" type="button" id="ck-paste-t">${UI.icon('paste', 16)} ${P.sheetRow ? 'Paste a sheet row' : 'Paste cells'}</button>
          ${P.sheetRow ? `<button class="btn" type="button" id="ck-row-copy" title="Paste it into the Overall satisfaction cell of this ${UI.esc(noun.one)}'s row">${UI.icon('copy', 16)} Copy as a sheet row</button>` : ''}
          <button class="btn ghost" type="button" id="ck-clear">${UI.icon('trash', 16)} Clear</button>
          <label class="row small" style="margin-left:auto;gap:8px">Last turn of this chat <input class="in sm" id="ck-last" inputmode="numeric" autocomplete="off" placeholder="optional" style="width:92px" value="${UI.esc(ps.ents[name].lastTurn || '')}"></label>
        </div>
        <div class="card paste-box" id="ck-paste" hidden>
          <label class="lbl" for="ck-row">${P.sheetRow ? `Copy the cells from Col ${P.sheetRow.from} to Col ${P.sheetRow.to} (or Columns 2 to 10) in your sheet, and paste them here` : 'Paste 9 tab-separated cells, Columns 2 to 10'}</label>
          <textarea class="in" id="ck-row" rows="3" placeholder="Paste here"></textarea>
          <div class="row" style="margin-top:10px"><button class="btn pri" type="button" id="ck-split">Split into columns</button><span class="hint" id="ck-msg" aria-live="polite"></span></div>
        </div>
        <div class="split"><div id="ck-eds"></div>
          <aside class="side" aria-label="Problems and checklist">
            <section class="card" id="ck-sum" aria-live="polite"></section>
            <section class="card" id="ck-probs"></section>
            <section class="card" id="ck-list"></section>
          </aside>
        </div>
        <a class="btn pri fab" href="#ck-probs" id="ck-fab">${UI.icon('alert', 16)} <span>Problems</span></a>`;

      const eds = {}, box = host.querySelector('#ck-eds');
      COLS.forEach((c) => {
        const pick = c === '2' || c === '8';
        const ed = UI.editor({
          P, col: c, n: c, label: P.columns[c], sub: c === '7' ? (P.col7 === 'justification' ? '#n: Turns: … plus why' : 'turns per criterion') : SUB[c],
          value: app.cols()[c] || '', rows: pick ? 1 : 2, placeholder: placeholder(P, c),
          actions: (pick ? `<span class="menu"><button class="btn sm" type="button" data-pick="${c}">Choose ${UI.icon('down', 13)}</button></span>` : '') + `<button class="btn sm ghost" type="button" data-copy="#${'x'}" data-col-copy="${c}" title="Copy Column ${c}">${UI.icon('copy', 15)}</button>`,
          onInput: (v) => app.setCols({ [c]: v }),
          onFix: (p, f) => fixOne(f)
        });
        eds[c] = ed;
        box.appendChild(ed.el);
        const cp = ed.el.querySelector('[data-col-copy]');
        cp.setAttribute('data-copy', '#' + ed.ta.id);
        if (pick) {
          const opts = c === '2' ? P.sat.map((s) => ({ label: s.name, sub: `${s.score}${P.goalBand ? (s.goal ? ' · goal reached' : ' · goal not reached') : ''}` })) : P.fit.map((f) => ({ label: f.label }));
          UI.menu(ed.el.querySelector('[data-pick]'), () => opts.map((o) => ({ label: o.label, sub: o.sub, run: () => { ed.set(o.label); app.setCols({ [c]: o.label }); } })));
        }
      });
      requestAnimationFrame(() => COLS.forEach((c) => eds[c].grow()));

      function fixOne(f) {
        const patch = HT.ui.applyFix(app, f);
        Object.keys(patch).forEach((k) => { if (eds[k]) eds[k].set(patch[k]); });
        refresh();
      }

      const sum = host.querySelector('#ck-sum'), probs = host.querySelector('#ck-probs'), list = host.querySelector('#ck-list');
      let cur = [];
      function refresh() {
        const r0 = app.lint(name), empty = app.isEmpty(name);
        /* An untouched row isn't wrong yet: show problems once something is written. */
        const r = empty ? { problems: [], counts: { error: 0, warn: 0, tip: 0 }, model: r0.model } : r0;
        cur = r.problems;
        COLS.forEach((c) => eds[c].paint(r.problems.filter((p) => p.col === c), r.problems));
        const c = r.counts;
        const safe = r.problems.filter((p) => p.fixes.some((f) => f.safe)).length;
        let state;
        if (empty) state = `<div class="big-state empty">${UI.icon('list', 24)}<div>Nothing to check yet<small>Type or paste the columns, or load a rated example.</small></div></div>`;
        else if (c.error) state = `<div class="big-state error">${UI.icon('alert', 26)}<div>${U.plural(c.error, 'error')}${c.warn ? ', ' + U.plural(c.warn, 'warning') : ''}<small>QC would send this back. Fix the errors first.</small></div></div>`;
        else if (c.warn) state = `<div class="big-state warn">${UI.icon('alert', 26)}<div>No errors · ${U.plural(c.warn, 'warning')}<small>Format slips and likely QC flags. Fix them before you submit.</small></div></div>`;
        else state = `<div class="big-state ok"><span class="bee-ok">${UI.bee(34)}</span><div>Clean: no errors or warnings<small>${c.tip ? U.plural(c.tip, 'tip') + ' below, if you want them.' : `This ${noun.one}'s columns follow the format.`}</small></div></div>`;
        sum.innerHTML = `<div class="probs-h"><h2>${UI.esc(name)}</h2><span class="chip">Columns 2 to 10</span></div>${state}${safe ? `<button class="btn pri" type="button" id="ck-fixall">${UI.icon('wand', 16)} Fix all format slips (${safe})</button><p class="hint" style="margin:8px 0 0">Changes only the format (numbering, spacing, brackets, exact names), never what you wrote. You can undo it.</p>` : ''}`;
        const shown = r.problems.filter((p) => !hide[p.sev]);
        probs.innerHTML = `<div class="probs-h"><h2>Problems</h2><div class="tally" role="group" aria-label="Show">${['error', 'warn', 'tip'].map((s) => `<button type="button" class="${s}" data-filter="${s}" aria-pressed="${!hide[s]}">${U.plural(c[s], s === 'error' ? 'error' : s === 'warn' ? 'warning' : 'tip')}</button>`).join('')}</div></div>
          <div style="margin-top:12px">${r.problems.length ? (shown.length ? UI.problemList(r.problems, { where: HT.ui.where, hide, canShow: true }) : '<p class="empty-ok">Hidden by the filters above.</p>') : `<p class="empty-ok">${empty ? 'Problems will show up here as you type.' : 'No problems. Nice work.'}</p>`}</div>`;
        const fab = host.querySelector('#ck-fab');
        fab.querySelector('span').textContent = c.error + c.warn ? `${c.error + c.warn} to fix` : 'Problems';
        checklist();
      }

      function itemStatus(n, groups) {
        const cols = groups.filter((g) => /^c\d+$/.test(g)).map((g) => g.slice(1));
        if (cols.length ? cols.every((k) => !String(app.cols(n)[k] || '').trim()) : app.isEmpty(n)) return 'wait';
        return app.lint(n).problems.some((p) => p.sev !== 'tip' && groups.indexOf(HT.problemGroup(p)) >= 0) ? 'bad' : 'ok';
      }
      function checklist() {
        const items = P.checklist.filter((it) => !it.types || it.types.indexOf(ps.type) >= 0);
        const names = app.entNames();
        let done = 0;
        const ic = (s) => `<span class="ci ${s}" aria-hidden="true">${s === 'ok' ? '✓' : s === 'bad' ? '✕' : '–'}</span>`;
        const rows = items.map((it, i) => {
          if (!it.auto) {
            const on = !!ps.checks[it.text]; if (on) done++;
            return `<li><input type="checkbox" id="chk-${i}" data-chk="${UI.esc(it.text)}"${on ? ' checked' : ''}><label for="chk-${i}"><b>${UI.esc(it.text)}</b><small>${UI.esc(it.detail)}</small></label><span></span></li>`;
          }
          if (it.auto[0] === 'rank') {
            const { r, problems } = app.rankingProblems();
            const st = r.missing.length ? 'wait' : problems.some((p) => p.sev !== 'tip') ? 'bad' : 'ok';
            if (st === 'ok') done++;
            return `<li>${ic(st)}<div><b>${UI.esc(it.text)}</b><small>${UI.esc(it.detail)}</small></div><a class="btn sm ghost" href="#/ranking">Open</a></li>`;
          }
          const per = names.map((n) => itemStatus(n, it.auto));
          const all = per.every((s) => s === 'ok') ? 'ok' : per.some((s) => s === 'bad') ? 'bad' : 'wait';
          if (all === 'ok') done++;
          return `<li>${ic(all)}<div><b>${UI.esc(it.text)}</b><small>${UI.esc(it.detail)}</small></div><span class="per">${names.map((n, k) => `<i class="${per[k]}" title="${UI.esc(n)}: ${per[k] === 'ok' ? 'right' : per[k] === 'bad' ? 'needs a fix' : 'not filled in'}">${UI.esc(app.entity(n).short.charAt(0))}</i>`).join('')}</span></li>`;
        });
        list.innerHTML = `<div class="probs-h"><h2>Pre-submission checklist</h2><span class="chip">${done} / ${items.length}</span></div><p class="hint" style="margin:6px 0 8px">Lettered items are checked from what you wrote for each ${UI.esc(noun.one)}. Tick the others yourself.</p><ul class="chk">${rows.join('')}</ul>`;
      }

      UI.bindProblems(probs, () => cur, (p, f) => fixOne(f), (p) => eds[p.col] && eds[p.col].select(p.at));
      probs.addEventListener('click', (e) => {
        const b = e.target.closest('[data-filter]'); if (!b) return;
        const s = b.getAttribute('data-filter'); hide[s] = !hide[s]; app.save(); refresh();
      });
      sum.addEventListener('click', (e) => {
        if (!e.target.closest('#ck-fixall')) return;
        const before = app.cols(name), fixed = HT.fixAll(P, before, app.ctx(name));
        const n = cur.filter((p) => p.fixes.some((f) => f.safe)).length;
        app.undoable(`Fixed ${U.plural(n, 'format slip')} for ${name}.`, () => { app.setCols(fixed, name); });
      });
      list.addEventListener('change', (e) => {
        const c = e.target.closest('[data-chk]'); if (!c) return;
        ps.checks[c.getAttribute('data-chk')] = c.checked; app.save(); checklist();
      });

      UI.menu(host.querySelector('#ck-load'), () => P.examples.map((ex) => ({
        label: `Example ${ex.n}: ${ex.label} (${ex.score})`, sub: ex.title,
        run: () => app.undoable(`Loaded Example ${ex.n} into ${name}.`, () => { const patch = {}; COLS.forEach((k) => { patch[k] = ex.cols[k]; }); app.setCols(patch, name); })
      })));
      const rowCopy = host.querySelector('#ck-row-copy');
      if (rowCopy) rowCopy.addEventListener('click', () => {
        const cells = COLS.map((k) => app.cols(name)[k] || '');
        const tsv = cells.map((v) => /[\t\n"]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v).join('\t');
        const html = '<table><tr>' + cells.map((v) => `<td>${UI.esc(v).replace(/\n/g, '<br>')}</td>`).join('') + '</tr></table>';
        const done = () => UI.toast(`Copied Columns 2 to 10. Paste into the ${P.columns[2]} cell of ${name}'s row.`);
        if (root.ClipboardItem && root.navigator.clipboard && root.navigator.clipboard.write) {
          root.navigator.clipboard.write([new root.ClipboardItem({ 'text/html': new Blob([html], { type: 'text/html' }), 'text/plain': new Blob([tsv], { type: 'text/plain' }) })]).then(done, () => UI.copy(tsv).then(done));
        } else UI.copy(tsv).then(done);
      });
      host.querySelector('#ck-clear').addEventListener('click', () => {
        if (app.isEmpty(name)) { UI.toast('Already empty.'); return; }
        app.undoable(`Cleared Columns 2 to 10 for ${name}.`, () => { const patch = {}; COLS.forEach((k) => { patch[k] = ''; }); app.setCols(patch, name); });
      });
      const pasteBox = host.querySelector('#ck-paste');
      host.querySelector('#ck-paste-t').addEventListener('click', () => { pasteBox.hidden = !pasteBox.hidden; if (!pasteBox.hidden) host.querySelector('#ck-row').focus(); });
      host.querySelector('#ck-split').addEventListener('click', () => {
        const cells = UI.parseRow(host.querySelector('#ck-row').value), msg = host.querySelector('#ck-msg');
        let map = null;
        if (P.sheetRow && cells.length === P.sheetRow.cells.length) map = P.sheetRow.cells;
        else if (cells.length === COLS.length) map = COLS;
        if (!map) { msg.textContent = `Found ${U.plural(cells.length, 'cell')}. Copy Columns 2 to 10 (9 cells)${P.sheetRow ? ` or Col ${P.sheetRow.from} to Col ${P.sheetRow.to} (${P.sheetRow.cells.length} cells)` : ''}, then paste again.`; return; }
        app.undoable(`Split the row into Columns 2 to 10 for ${name}.`, () => { const patch = {}; map.forEach((k, i) => { if (COLS.indexOf(k) >= 0) patch[k] = cells[i].replace(/^\s+|\s+$/g, ''); }); app.setCols(patch, name); });
      });
      host.querySelector('#ck-last').addEventListener('input', (e) => { ps.ents[name].lastTurn = e.target.value.replace(/[^\d]/g, ''); app.touch(); });

      refresh();
      const off = app.on('cols', (n) => { if (n === name) refresh(); });
      return () => off();
    }
  });
})(window);
