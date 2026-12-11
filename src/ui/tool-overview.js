/* Hive Tool · Overview */
(function (root) {
  'use strict';
  const HT = root.HiveTool, UI = HT.ui;

  const CARDS = [
    ['steps', 'Step by step', 'The whole task', (n) => `One step at a time: each ${n.one}, the rubric, then the ranking or the SxS. Every step says pass or fail, why, and what to fix.`],
    ['check', 'Paste to check', 'Columns 2 to 10', (n) => `Type or paste what you wrote for one ${n.one}. Every mistake is underlined where it is, and format slips fix in one click.`],
    ['issues', 'Issues builder', 'Columns 2 to 5', () => 'Pick the satisfaction, search the exact L3 tags in your own words, and write what went wrong. The columns come out perfectly formatted.'],
    ['rubric', 'Rubric builder', 'Columns 6 and 7', () => 'Yes, No or N/R per criterion, with turns and flags, numbered the same way in both columns.'],
    ['fit', 'Country fit builder', 'Columns 8 to 10', () => 'The 3-point rating and [Category]: Comment lines, with the N/A rules applied for you.'],
    ['ranking', 'Ranking helper', 'The ranking step', () => 'Orders by satisfaction, walks the tie-breakers, checks the rubric guardrail and lints your justification.'],
    ['tags', 'Tag finder', 'Every L3 tag', () => 'Describe what went wrong in your own words and find the exact tag, its L2, and what to use instead.'],
    ['files', 'File names', 'Uploads', () => 'Names for the artifacts zip (model_x_turn#_file#) and the upload rules.']
  ];

  function diffs(P) {
    const n = P.noun;
    const out = [];
    out.push(`You rate ${P.entities.map((e) => e.name).join(', ')}${P.taskTypes ? ' (single-model tasks: Model A only, no ranking)' : ''}.`);
    out.push(P.col7 === 'justification' ? 'Column 7 is the Rubric justification: `#1: Turns: 1, 3`, plus what the model did.' : 'Column 7 lists turn numbers only: `#1: 1, 3`, or `#3: N/R`.');
    out.push(P.goalBand ? 'Scores of 4 and 5 mean you reached your goal; 1 to 3 mean issues stopped you.' : 'There is no "goal reached" band: judge the whole experience.');
    if (P.rules.fiveNeedsNoUnflaggedNo) out.push('A 5 is not possible with an unflagged rubric No.');
    if (P.rules.critical) out.push('Critical failures ([Action dishonesty], [Placeholder passed as real], [Data privacy breach / data protection], an acted-on hallucination) go at Issue #1 and cap satisfaction at 3.');
    out.push(P.rules.localeFitNeedsCountryFit ? 'Language & locale fit in Column 3 means Country fit 2 or 3, and a Column 10 comment.' : 'A top-3 language or locale issue goes in Columns 3 to 5, and its country details in Columns 8 to 10 too.');
    out.push(P.rules.latencyTag ? `[${P.rules.latencyTag}] exists: note the approximate wait time.` : 'There is no latency tag: 75 tags plus [Other] in each L2.');
    out.push(P.ranking.tieField ? 'The ranking step: Rank #1 to #3, Tie-breaker used, Rubric guardrail and the Ranking Justification.' : `The ranking step: Rank #1 to #3 and a justification that names the tie-breaker, or says no ${n.many} were tied.`);
    return out;
  }

  HT.tool({
    id: 'overview', title: 'Overview', short: 'Overview', sub: 'How it works', icon: 'home', group: 'start',
    render(host, app) {
      const P = app.P, n = P.noun;
      const tools = CARDS.filter((c) => c[0] !== 'files' || P.id === 'beehive');
      const activeHub = HT.links[P.id] || HT.links.beehive;
      host.innerHTML = `
      <section class="hero">
        <svg class="hex-bg" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.2">${[[20, 20], [50, 20], [35, 46], [65, 46], [80, 20], [50, 72], [20, 72]].map(([x, y]) => `<path d="M${x} ${y - 14}l12 7v14l-12 7-12-7v-14z"/>`).join('')}</g></svg>
        <div class="hero-art">${UI.logo('')}</div>
        <h1>Build every column.<br><em>Lint every row.</em></h1>
        <p>Hive Tool is the contributor's toolkit for <b>Beehive</b> and <b>Beekeeper</b>. The builders write each column in the exact format, and the linter catches what QC would send back, before you submit.</p>
        <div class="row"><a class="btn pri" href="#/steps">${UI.icon('steps', 16)} Start step by step</a><a class="btn" href="#/check">${UI.icon('paste', 16)} Paste to check</a><button class="btn ghost" type="button" data-tour>${UI.icon('help', 16)} Take the tour</button><a class="btn ghost" href="${activeHub.url}" target="_blank" rel="noopener noreferrer">${UI.icon('ext', 15)} Open ${UI.esc(activeHub.name)}</a></div>
      </section>

      <div style="margin-top:18px">
        <section class="card">
          <div class="card-h"><h2>${UI.icon('play', 18)} How to use Hive Tool</h2><span class="chip amber">Walkthrough video</span></div>
          <p class="hint" style="margin:6px 0 12px">Watch how to use Hive Tool for ${UI.esc(P.name)} — build every column in the exact format, lint your row, and catch QC send-backs before submitting.</p>
          <video controls preload="metadata" playsinline style="width:100%;max-height:480px;border-radius:12px;background:#000;display:block">
            <source src="https://jp-999.github.io/hive-tool/assets/hive-tool-walkthrough.mp4" type="video/mp4">
            <source src="assets/hive-tool-walkthrough.mp4" type="video/mp4">
          </video>
        </section>

        <section class="card" style="margin-top:16px">
          <div class="card-h"><h2>${UI.esc(P.name)}: what's different</h2><span class="chip amber">${UI.esc(P.tagline)}</span></div>
          <ul class="diffs">${diffs(P).map((d) => `<li>${UI.icon('arrow', 16)}<span>${UI.rich(d)}</span></li>`).join('')}</ul>
          <p class="hint" style="margin:12px 0 0">Switch project at the top. Each project keeps its own drafts. Need the full guidelines? Open the <a href="${activeHub.url}" target="_blank" rel="noopener noreferrer"><b>${UI.esc(activeHub.name)}</b></a>.</p>
        </section>
        <section class="card" style="margin-top:16px">
          <h2>Before you submit, it checks</h2>
          <ul class="diffs">
            <li>${UI.icon('ok', 16)}<span>The exact dropdown values, L2 names, [L3 tags], [Categories] and [FLAG: …] notes, with "did you mean" fixes</span></li>
            <li>${UI.icon('ok', 16)}<span>The <code>#1:</code> numbering, the hyphen after each tag, and one line per entry</span></li>
            <li>${UI.icon('ok', 16)}<span>That Columns 3, 4 and 5 agree, line for line, and so do Columns 6 and 7</span></li>
            <li>${UI.icon('ok', 16)}<span>The N/A rules, satisfaction vs issues, Country fit vs Columns 9 and 10</span></li>
            <li>${UI.icon('ok', 16)}<span>The ranking: satisfaction first, the tie-breakers in order, the rubric guardrail, and a justification that matches your ranks</span></li>
          </ul>
        </section>
      </div>

      <h2 class="sec-h">Contributor Hubs</h2>
      <div class="tools">
        <a class="tool-card" href="${HT.links.beehive.url}" target="_blank" rel="noopener noreferrer"><span class="ic">${UI.icon('ext', 20)}</span><b>Beehive Hub</b><span class="chip amber">Guidelines &amp; QC</span><p>${UI.esc(HT.links.beehive.desc)}</p></a>
        <a class="tool-card" href="${HT.links.beekeeper.url}" target="_blank" rel="noopener noreferrer"><span class="ic">${UI.icon('ext', 20)}</span><b>Beekeeper Hub</b><span class="chip amber">Guidelines &amp; Taxonomy</span><p>${UI.esc(HT.links.beekeeper.desc)}</p></a>
      </div>

      <h2 class="sec-h">The flow for one task</h2>
      <ol class="flow">
        <li><a href="#/issues">${UI.icon('issues', 18)} Issues</a><p>For each ${n.one}: satisfaction, then 1 to 3 issues (Columns 2 to 5).</p></li>
        <li><a href="#/fit">${UI.icon('fit', 18)} Country fit</a><p>For each ${n.one}: the rating and the comments (Columns 8 to 10).</p></li>
        <li><a href="#/rubric">${UI.icon('rubric', 18)} Rubric</a><p>After all ${n.many} are rated: score the criteria (Columns 6 and 7).</p></li>
        <li><a href="#/ranking">${UI.icon('ranking', 18)} Ranking</a><p>${P.taskTypes ? 'Comparison tasks: ' : ''}rank by satisfaction and justify it.</p></li>
        <li><a href="#/check">${UI.icon('check', 18)} Paste to check</a><p>Paste what you wrote and fix what it finds.</p></li>
      </ol>

      <h2 class="sec-h">Tools</h2>
      <div class="tools">${tools.map(([id, title, sub, d]) => `<a class="tool-card" href="#/${id}"><span class="ic">${UI.icon(HT.tools.filter((t) => t.id === id)[0].icon, 20)}</span><b>${UI.esc(title)}</b><span class="chip">${UI.esc(sub)}</span><p>${UI.esc(d(n))}</p></a>`).join('')}</div>

      <div class="note info" style="margin-top:22px"><p>${UI.icon('lock', 15)} <b>Private by design.</b> Hive Tool runs entirely in this page: what you type is saved in this browser only, so you can switch tools mid-task. Use <b>New task</b> at the top to clear everything for the next row.</p></div>
      <p class="credits">Hive Tool · Made by <b>Taha H</b> for the Beehive and Beekeeper contributors</p>`;
    }
  });
})(window);
