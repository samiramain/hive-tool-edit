/* Hive Tool · Ranking helper (section 11). */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util, UI = HT.ui;

  /* UK tasks: the side-by-side preference (one of five) and the SxS Rationale. */
  function renderSxs(host, app, tool) {
    const P = app.P, ps = app.ps, names = app.entNames(), esc = UI.esc;
    host.innerHTML = `${app.head(Object.assign({}, tool, { title: 'SxS helper' }), `UK tasks compare <b>${esc(names[0])}</b> and <b>${esc(names[1])}</b>. Pick one of the five options, then write the SxS Rationale: which model you preferred and why, with the issues and the turns where the difference showed.`)}
      <div class="split">
        <div>
          <section class="card" id="rk-res">
            <div class="card-h"><h2>What you recorded</h2></div>
            <div id="sx-rows"></div>
          </section>
          <section class="card" style="margin-top:16px">
            <div class="card-h"><h2>SxS Preference</h2></div>
            <div class="pick5 sxs" role="group" aria-label="SxS Preference">${P.sxs.options.map((o) => `<button type="button" class="opt" data-pick="${esc(o)}" aria-pressed="${ps.sxsPick === o}"><b>${esc(o)}</b></button>`).join('')}</div>
            <p class="hint" id="sx-hint" style="margin:12px 0 0"></p>
          </section>
          <section class="card" style="margin-top:16px" id="sx-j"><div class="card-h"><h2>SxS Rationale</h2><span class="hint">Which one, and why, with the turns</span></div></section>
        </div>
        <aside class="side" aria-label="SxS fields and problems">
          <section class="card" id="sx-out"></section>
          <section class="card" id="sx-probs"></section>
        </aside>
      </div>`;
    const rowsBox = host.querySelector('#sx-rows'), hint = host.querySelector('#sx-hint'), out = host.querySelector('#sx-out'), probsBox = host.querySelector('#sx-probs');
    const ed = UI.editor({ col: 'Y', label: 'Your rationale', value: ps.sxsWhy || '', rows: 4, placeholder: `${names[0]} is somewhat better: … (T2, T4). ${names[1]} …`, onInput: (v) => { ps.sxsWhy = v; app.save(); paint(); }, onFix: () => {} });
    host.querySelector('#sx-j').appendChild(ed.el);
    function paintRows() {
      const rows = app.rows();
      rowsBox.innerHTML = `<div style="overflow-x:auto"><table class="rk-table"><thead><tr><th scope="col">Model</th><th scope="col">Overall satisfaction</th><th scope="col">Rubric Yes</th></tr></thead><tbody>${rows.map((r) => {
        const e = app.entity(r.name);
        return `<tr><td><span class="rk-name"><span class="eav ${e.tone}">${esc(e.short.charAt(0))}</span>${esc(r.name)}</span></td>
          <td><select class="in sm" data-sat="${esc(r.name)}" aria-label="Overall satisfaction of ${esc(r.name)}"><option value="">Not rated</option>${P.sat.map((x) => `<option value="${x.score}"${r.sat === x.score ? ' selected' : ''}>${x.score} · ${esc(x.name)}</option>`).join('')}</select></td>
          <td>${r.total ? `<b>${r.yes}</b>/${r.total}` : '<a href="#/rubric" class="small">Not scored</a>'}</td></tr>`;
      }).join('')}</tbody></table></div><p class="hint" style="margin:10px 0 0">Changing a score here changes that model’s Overall Satisfaction.</p>`;
    }
    function paint() {
      const rows = app.rows(), a = rows[0], b = rows[1];
      hint.textContent = !a.sat || !b.sat ? 'Rate both models first: the preference follows your Overall Satisfaction and the rubric.'
        : a.sat > b.sat ? `Your scores favour ${a.name} (${a.sat} vs ${b.sat}).` : b.sat > a.sat ? `Your scores favour ${b.name} (${b.sat} vs ${a.sat}).`
          : 'Same score: let the rubric and the issues decide, not length or run order.';
      const problems = app.rankingProblems().problems;
      ed.paint(problems.filter((x) => x.col === 'Y'), problems);
      UI.$$('[data-pick]', host).forEach((x) => x.setAttribute('aria-pressed', String(x.getAttribute('data-pick') === ps.sxsPick)));
      out.innerHTML = `<div class="card-h"><h2>SxS fields</h2></div>${UI.out('SxS Preference', ps.sxsPick || '', 'Pick one of the five')}${UI.out('SxS Rationale', ps.sxsWhy || '', 'Write the rationale')}`;
      probsBox.innerHTML = `<div class="probs-h"><h2>To fix</h2></div><div style="margin-top:10px">${problems.length ? UI.problemList(problems, { where: HT.ui.where }) : '<p class="empty-ok">The SxS looks right.</p>'}</div>`;
      app.paintDots(); app.emit('rank');
    }
    host.addEventListener('click', (e) => {
      const b = e.target.closest('[data-pick]'); if (!b) return;
      ps.sxsPick = b.getAttribute('data-pick'); app.save(); paint();
    });
    host.addEventListener('change', (e) => {
      const sel = e.target.closest('[data-sat]'); if (!sel) return;
      const sat = app.P.satByScore(sel.value);
      app.setCols({ 2: sat ? sat.name : '' }, sel.getAttribute('data-sat'));
      paintRows(); paint();
    });
    paintRows(); paint();
    const off = app.on('cols', () => { paintRows(); paint(); });
    return () => off();
  }

  HT.tool({
    id: 'ranking', title: 'Ranking helper', short: 'Ranking', sub: (app) => app.isSxs() ? 'Side by side (SxS)' : 'The ranking step', icon: 'ranking', group: 'build', cols: null,
    render(host, app) {
      const P = app.P, ps = app.ps, noun = P.noun, R = HT.ranking;
      if (app.isSxs()) return renderSxs(host, app, this);
      if (!app.hasRanking()) {
        host.innerHTML = `${app.head(this, '')}<section class="card"><h2>No ranking step for single-model tasks</h2><p class="muted" style="margin:0">You rate one model only, so there is nothing to rank. Switch the task type to Comparison at the top for three-model tasks.</p></section>`;
        return;
      }
      host.innerHTML = `${app.head(this, `Rank by Overall satisfaction first. When two ${UI.esc(noun.many)} share a score, the four tie-breakers decide, in order. It reads each ${UI.esc(noun.one)}'s satisfaction and rubric from what you wrote; you can also set them here.`, ['<span class="chip amber">Section 11</span>', `<span class="chip">${UI.esc(P.ranking.fields.join(' · '))}</span>`])}
        <div class="split">
          <div>
            <section class="card" id="rk-in"></section>
            <div id="rk-ties"></div>
            <section class="card" id="rk-res" style="margin-top:16px"></section>
            <section class="card" id="rk-j" style="margin-top:16px"></section>
          </div>
          <aside class="side" aria-label="Ranking fields and problems">
            <section class="card" id="rk-out"></section>
            <section class="card" id="rk-probs"></section>
          </aside>
        </div>`;
      const inBox = host.querySelector('#rk-in'), ties = host.querySelector('#rk-ties'), res = host.querySelector('#rk-res'), jBox = host.querySelector('#rk-j'), out = host.querySelector('#rk-out'), probsBox = host.querySelector('#rk-probs');
      let cur = [], ed = null;

      function paintInputs() {
        const rows = app.rows();
        inBox.innerHTML = `<div class="card-h"><h2>What you recorded</h2></div><div style="overflow-x:auto"><table class="rk-table"><thead><tr><th scope="col">${UI.esc(HT.cap(noun.one))}</th><th scope="col">Overall satisfaction</th><th scope="col">Rubric Yes</th><th scope="col">Unflagged No</th></tr></thead><tbody>${rows.map((r) => {
          const e = app.entity(r.name);
          return `<tr><td><span class="rk-name"><span class="eav ${e.tone}">${UI.esc(e.short.charAt(0))}</span>${UI.esc(r.name)}</span></td>
            <td><select class="in sm" data-sat="${UI.esc(r.name)}" aria-label="Overall satisfaction of ${UI.esc(r.name)}"><option value="">Not rated</option>${P.sat.map((s) => `<option value="${s.score}"${r.sat === s.score ? ' selected' : ''}>${s.score} · ${UI.esc(s.name)}</option>`).join('')}</select></td>
            <td>${r.total ? `<b>${r.yes}</b>/${r.total}` : '<a href="#/rubric" class="small">Not scored</a>'}</td>
            <td>${r.total ? `<b>${r.no}</b>${r.flaggedNo ? ` <span class="muted small">+${r.flaggedNo} flagged</span>` : ''}` : '–'}</td></tr>`;
        }).join('')}</tbody></table></div><p class="hint" style="margin:10px 0 0">Changing a score here changes Column 2 of that ${UI.esc(noun.one)}. Rubric counts come from Column 6.</p>`;
      }

      function pairHtml(r, a, b) {
        const key = R.pairKey(r.names, a, b), p = ps.pairs[key] || {}, rows = {};
        r.rows.forEach((x) => { rows[x.name] = x; });
        let decided = null, off = false;
        const body = P.tiebreak.map((T) => {
          let html;
          if (T.n === 1 && rows[a].no != null && rows[b].no != null) {
            const na = rows[a].no, nb = rows[b].no;
            html = `<div class="tb-auto">${na === nb ? `Same number of unflagged No (${na}): go to the next rule.` : `${UI.esc(na < nb ? a : b)} has fewer unflagged No (${Math.min(na, nb)} vs ${Math.max(na, nb)}).`}</div>`;
            const row = `<div class="tb${off ? ' off' : ''}"><div class="tb-l"><b>${T.n} · ${UI.esc(T.name)}</b><small>${UI.esc(T.rule)}</small></div><div class="tb-c">${html}</div></div>`;
            if (na !== nb && !off) { decided = { w: na < nb ? a : b, T }; off = true; }
            return row;
          }
          const btns = [a, b, '='].map((o) => `<button type="button" data-key="${UI.esc(key)}" data-r="r${T.n}" data-w="${UI.esc(o)}" aria-pressed="${p['r' + T.n] === o}"${off ? ' disabled' : ''}>${o === '=' ? 'Equal' : UI.esc(app.entity(o).short)}</button>`).join('');
          const row = `<div class="tb${off ? ' off' : ''}"><div class="tb-l"><b>${T.n} · ${UI.esc(T.name)}</b><small>${UI.esc(T.rule)}</small></div><div class="tb-c" role="group" aria-label="${UI.esc(T.name)}">${btns}</div></div>`;
          if (!off && p['r' + T.n] && p['r' + T.n] !== '=') { decided = { w: p['r' + T.n], T }; off = true; }
          return row;
        }).join('');
        const keep = !decided && P.tiebreak.every((T) => p['r' + T.n] === '=' || (T.n === 1 && rows[a].no != null && rows[a].no === rows[b].no));
        const keepRow = `<div class="tb${keep ? '' : ' off'}"><div class="tb-l"><b>Still tied after rule ${P.tiebreak.length}</b><small>Rank the one you would rather keep using higher, name ${UI.esc(P.tiebreak[P.tiebreak.length - 1].name)} as the tie-breaker, and explain.</small></div><div class="tb-c">${[a, b].map((o) => `<button type="button" data-key="${UI.esc(key)}" data-r="keep" data-w="${UI.esc(o)}" aria-pressed="${p.keep === o}"${keep ? '' : ' disabled'}>${UI.esc(app.entity(o).short)}</button>`).join('')}</div></div>`;
        if (keep && p.keep) decided = { w: p.keep, T: P.tiebreak[P.tiebreak.length - 1], keep: true };
        return `<div class="pair"><div class="pair-h">${UI.esc(a)} <span class="muted">vs</span> ${UI.esc(b)} <span class="muted small">both ${UI.esc(P.satByScore(rows[a].sat).name)}</span>${decided ? `<span class="pair-v">${UI.icon('ok', 15)} ${UI.esc(decided.w)} ranks higher · ${UI.esc(decided.keep ? 'kept using' : decided.T.short)}</span>` : ''}</div>${body}${keepRow}</div>`;
      }

      function paint() {
        const { r, problems } = app.rankingProblems();
        cur = problems;
        /* ties */
        let th = '';
        if (!r.missing.length) {
          r.groups.filter((g) => g.names.length > 1).forEach((g) => {
            for (let i = 0; i < g.names.length; i++) for (let j = i + 1; j < g.names.length; j++) th += pairHtml(r, g.names[i], g.names[j]);
          });
        }
        ties.innerHTML = th ? `<section class="card" style="margin-top:16px"><div class="card-h"><h2>Break the tie</h2></div><p class="hint" style="margin:-4px 0 12px">Go rule by rule. The first rule that separates them decides; the rules after it don't count.</p>${th}</section>` : '';
        /* result */
        if (r.missing.length) res.innerHTML = `<div class="card-h"><h2>Your ranking</h2></div><div class="big-state empty">${UI.icon('list', 24)}<div>Rate every ${UI.esc(noun.one)} first<small>Missing Overall satisfaction: ${UI.esc(r.missing.join(', '))}.</small></div></div>`;
        else {
          const lab = ['Rank #1 · best', 'Rank #2 · middle', 'Rank #3 · worst'];
          const by = {}; r.rows.forEach((x) => { by[x.name] = x; });
          res.innerHTML = `<div class="card-h"><h2>Your ranking</h2>${r.undecided ? '<span class="chip">Break the tie above</span>' : ''}</div>
            <div class="podium">${(r.undecided ? [0, 1, 2].slice(0, r.names.length) : r.order).map((n, i) => r.undecided ? `<div class="pod"><small>${lab[i]}</small><strong class="muted">?</strong></div>` : `<div class="pod p${i + 1}"><small>${lab[i]}</small><strong>${UI.esc(n)}</strong><span>${UI.esc(P.satByScore(by[n].sat).name)}${by[n].total ? ` · ${by[n].yes}/${by[n].total} Yes` : ''}</span></div>`).join('')}</div>
            ${r.undecided ? '' : `<ul class="steps">${r.steps.map((s) => `<li><span><b>${UI.esc(s.hi)}</b> over <b>${UI.esc(s.lo)}</b>: ${s.by === 'sat' ? `Overall satisfaction (${UI.esc(s.detail)})` : `tied, decided by ${UI.esc(s.rule.name)}${s.keep ? ' (the one you would rather keep using)' : ''}${s.detail ? ` (${UI.esc(s.detail)})` : ''}`}</span></li>`).join('')}${!r.tied ? `<li><span>No ${UI.esc(noun.many)} were tied${P.ranking.sayNoTie ? ': say so in the justification' : ''}.</span></li>` : ''}</ul>`}`;
        }
        /* fields */
        if (r.missing.length || r.undecided) out.innerHTML = `<div class="probs-h"><h2>Ranking fields</h2></div><p class="hint" style="margin:10px 0 0">${r.missing.length ? 'Waiting for every Overall satisfaction.' : 'Break the tie to fill these in.'}</p>`;
        else {
          let html = `<div class="probs-h"><h2>Ranking fields</h2><span class="chip">${UI.esc(P.ranking.where)}</span></div><div style="margin-top:12px">${r.order.map((n, i) => UI.out(`Rank #${i + 1}`, n)).join('')}`;
          if (P.ranking.tieField) html += UI.out('Tie-breaker used', r.tieField) + `<p class="hint" style="margin:4px 0 0">${r.tied ? 'The last rule you needed.' : 'No two were tied.'}</p>`;
          if (P.ranking.guardrailField && !r.inversions.length) {
            html += UI.out('Rubric guardrail', P.ranking.guardrailField.none) + `<p class="hint" style="margin:4px 0 0">Nobody with fewer rubric Yes is ranked above one with more.</p>`;
          } else if (P.ranking.guardrailField) {
            const g = ps.guardrail || '';
            html += `<div class="out" style="margin-top:10px"><div class="out-h"><label class="lbl" for="rk-g">Rubric guardrail</label></div><select class="in" id="rk-g"><option value="">Choose…</option><option value="${UI.esc(P.ranking.guardrailField.none)}"${g === P.ranking.guardrailField.none ? ' selected' : ''}>${UI.esc(P.ranking.guardrailField.none)}</option>${P.guardrail.exceptions.map((e) => `<option value="${e.id}"${g === e.id ? ' selected' : ''}>(${e.id}) ${UI.esc(e.text)}</option>`).join('')}</select><p class="hint" style="margin:6px 0 0">${r.inversions.length ? `${UI.esc(r.inversions[0].hi)} has fewer rubric Yes than ${UI.esc(r.inversions[0].lo)} but ranks higher: choose the exception that applies${r.inversions[0].flaggedMiss ? ' (its missed criterion is flagged, so (c) may apply)' : ''}, and explain it.` : `Nobody with fewer rubric Yes is ranked above one with more: choose ${UI.esc(P.ranking.guardrailField.none)}.`}</p></div>`;
          }
          out.innerHTML = html + '</div>';
          const sel = out.querySelector('#rk-g');
          if (sel) sel.addEventListener('change', () => { ps.guardrail = sel.value; app.save(); paint(); app.paintDots(); });
        }
        /* justification */
        if (ed) {
          ed.paint(problems.filter((p) => p.col === 'J'), problems);
          const outline = R.outline(P, r);
          jBox.querySelector('#rk-outline').textContent = outline;
          jBox.querySelector('#rk-outline-box').hidden = !outline;
          const sents = U.sentences(ps.just).length;
          jBox.querySelector('#rk-count').textContent = ps.just.trim() ? U.plural(sents, 'sentence') + ' · 3 to 5' : '3 to 5 sentences';
        }
        probsBox.innerHTML = `<div class="probs-h"><h2>To fix</h2></div><div style="margin-top:10px">${r.missing.length ? '<p class="empty-ok">Rate every ' + UI.esc(noun.one) + ' to check the ranking.</p>' : problems.length ? UI.problemList(problems, { where: HT.ui.where }) : '<p class="empty-ok">The ranking step looks right.</p>'}</div>`;
        app.paintDots(); app.emit('rank');
      }

      jBox.innerHTML = `<div class="card-h"><h2>Ranking Justification</h2><span class="hint" id="rk-count"></span></div>
        <p class="hint" style="margin:-4px 0 12px">Name the placement of all three, the decisive differences that separated 1st from 2nd and 2nd from 3rd, the turns (T1, T3…), and what they meant for the user. Name the tie-breaker and any guardrail exception.</p>
        <div id="rk-outline-box" class="out" style="margin-bottom:12px" hidden><div class="out-h"><span class="lbl">Outline · replace every […]</span><button class="btn sm" type="button" id="rk-use">Start from this</button><button class="btn sm" type="button" data-copy="#rk-outline">${UI.icon('copy', 16)} Copy</button></div><pre id="rk-outline"></pre></div>
        <div id="rk-ed"></div>
        <details style="margin-top:12px"><summary class="hint" style="cursor:pointer">Good and bad examples from the guidelines</summary>
          <div class="note ok" style="margin-top:8px"><p><b>Good:</b> "${UI.esc(P.id === 'beehive' ? 'Model A is best (1st), Model C is middle (2nd), and Model B is worst (3rd). Both A and C satisfied all three rubric criteria in the final turn, but A got the reconciliation and risk levels right on the first pass (T1) and left a clean unsent draft (T3), whereas C initially omitted C-107 in T1 and only added it after user pushback in T2. Model B ranks last because it flagged C-105 as high risk—contradicting the source file—kept the wrong flag even after correction (T2–T3), and failed Criterion #3; a user relying on B would chase counterparty consents they don\'t need.' : 'Agent Gemini is best (1st), Dots is middle (2nd), and Muse is worst (3rd). Both Agent Gemini and Dots satisfied all three rubric criteria in the final turn, but Agent Gemini got the reconciliation and risk levels right on the first pass (T1) and left a clean unsent draft (T3), whereas Dots initially omitted C-107 in T1 and only added it after user pushback in T2. Muse ranks last because it flagged C-105 as high risk, contradicting the source file, kept the wrong flag even after correction (T2–T3), and failed Criterion #3; a user relying on Muse would chase counterparty consents they don\'t need.')}"</p></div>
          <div class="note err" style="margin-top:8px"><p><b>Bad:</b> "${UI.esc(P.id === 'beehive' ? 'Model A was the most accurate and helpful. Model C was in the middle with a few small issues, and Model B had the most errors.' : 'Agent Gemini was the most accurate and helpful. Dots was in the middle with a few small issues, and Muse had the most errors.')}" No turns, no decisive differences.</p></div>
        </details>`;
      ed = UI.editor({ col: 'J', label: 'Your justification', value: ps.just, rows: 4, placeholder: `${P.entities[0].name} is best (1st), … is middle (2nd), and … is worst (3rd). …`, actions: '<button class="btn sm" type="button" data-copy="" id="rk-copy">' + UI.icon('copy', 16) + ' Copy</button>',
        onInput: (v) => { ps.just = v; app.save(); paint(); }, onFix: () => {} });
      jBox.querySelector('#rk-ed').appendChild(ed.el);
      ed.el.querySelector('#rk-copy').setAttribute('data-copy', '#' + ed.ta.id);
      jBox.querySelector('#rk-use').addEventListener('click', () => {
        const o = jBox.querySelector('#rk-outline').textContent;
        if (ps.just.trim() && ps.just !== o) { app.undoable('Replaced the justification with the outline.', () => { ps.just = o; }); return; }
        ps.just = o; ed.set(o); app.save(); paint(); ed.select([0, 0]);
      });

      inBox.addEventListener('change', (e) => {
        const s = e.target.closest('[data-sat]'); if (!s) return;
        const sat = P.satByScore(s.value);
        app.setCols({ 2: sat ? sat.name : '' }, s.getAttribute('data-sat'));
        paintInputs(); paint();
      });
      ties.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-r]'); if (!b || b.disabled) return;
        const key = b.getAttribute('data-key'), r = b.getAttribute('data-r'), w = b.getAttribute('data-w');
        const p = ps.pairs[key] = ps.pairs[key] || {};
        p[r] = p[r] === w ? '' : w;
        if (r !== 'keep') { let after = false; P.tiebreak.forEach((T) => { if (after) delete p['r' + T.n]; if ('r' + T.n === r) after = true; }); delete p.keep; }
        app.save(); paint();
        const again = UI.$(`button[data-key="${CSS.escape(key)}"][data-r="${r}"][data-w="${CSS.escape(w)}"]`, ties); if (again) again.focus();
      });

      paintInputs(); paint();
      const off = app.on('cols', () => { paintInputs(); paint(); });
      return () => off();
    }
  });
})(window);
