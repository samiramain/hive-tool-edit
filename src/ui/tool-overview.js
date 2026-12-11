/* Hive Tool · Overview: what it is, how it works, why use it, the walkthrough video, what it
   checks, and every tool. The hero picture is drawn and played by art.js. */
(function (root) {
  'use strict';
  const HT = root.HiveTool, UI = HT.ui;

  /* The walkthrough video. The build puts the poster in, and the Claude version plays its own copy. */
  const VIDEO = /*@VIDEO@*/['https://jp-999.github.io/hive-tool/assets/hive-tool-walkthrough.mp4', 'assets/hive-tool-walkthrough.mp4'];
  const POSTER = '@POSTER@';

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

  /* "How it works": the four moves of every step. */
  const HOW = [
    ['choose', 'Choose', (n) => `The task type, then the ${n.one} you’re rating.`],
    ['do', 'Do it', () => 'Pick the score and the tags. Write what went wrong.'],
    ['pass', 'Pass or fail', () => 'Every step tells you, and why.'],
    ['fix', 'Fix it', () => 'Format slips fix in one click. Then copy each field.']
  ];
  /* Why use it. */
  const WHY = [
    ['check', 'green', 'Fewer send-backs', 'It catches what QC sends back, before you submit.'],
    ['copy', 'amber', 'The exact format', 'Every field comes out the way the task expects, ready to copy.'],
    ['alert', 'red', 'Pass or fail, and why', 'Each problem says what is wrong and how to fix it.'],
    ['search', 'blue', 'Tags in plain words', 'Describe what went wrong. Get the exact L3 tag.'],
    ['steps', 'violet', 'Made for new CBs', 'The tour and Step by step show you the whole task.'],
    ['lock', 'teal', 'Private', 'What you type stays in this browser. Nothing is sent.']
  ];
  const CHECKS = [
    'The exact dropdown values, L2 names, [L3 tags], [Categories] and [FLAG: …] notes, with “did you mean” fixes',
    'The `#1:` numbering, the hyphen after each tag, and one line per entry',
    'Columns 3, 4 and 5 agree line for line, and so do Columns 6 and 7',
    'The N/A rules, satisfaction against the issues, Country fit against Columns 9 and 10',
    'The ranking or the SxS: satisfaction first, the tie-breakers in order, the rubric guardrail, and a justification that matches'
  ];

  function rules(P) {
    const n = P.noun;
    const out = [];
    out.push(`You rate ${P.entities.map((e) => e.name).join(', ')}${P.taskTypes ? ` (${P.taskTypes.map((t) => `${t.name}: ${t.entities} ${t.entities === 1 ? n.one : n.many}${t.ranking === false ? (t.sxs ? ', a side by side instead of a ranking' : ', no ranking') : ', ranked'}`).join('; ')})` : ''}.`);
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
      const names = HT.projectOrder.map((id) => HT.projects[id].name);
      const hubs = HT.hubs ? HT.hubs() : [];
      const rl = rules(P);
      host.innerHTML = `
      <section class="ov-hero">
        <div class="ov-copy">
          <span class="ov-kicker">${UI.logo('')} Hive Tool · for ${UI.esc(names.join(' and '))} CBs</span>
          <h1>Check your task<br><em>before QC does.</em></h1>
          <p>Go step by step. Each step says <b>pass or fail</b>, <b>why</b>, and <b>what to fix</b>, and every field comes out in the exact format.</p>
          <div class="row"><a class="btn pri lg" href="#/steps">${UI.icon('steps', 18)} Start step by step</a><a class="btn lg" href="#/check">${UI.icon('paste', 18)} Paste to check</a></div>
          <button class="ov-tour" type="button" data-tour>${UI.icon('help', 17)} New here? Take the one-minute tour</button>
        </div>
        <div class="ov-art">${HT.art.hero()}</div>
      </section>

      <h2 class="sec-h">How it works</h2>
      <ol class="ov-how">${HOW.map(([k, t, d]) => `<li><span class="ov-ill">${HT.art.mini(k)}</span><b>${UI.esc(t)}</b><p>${UI.esc(d(n))}</p></li>`).join('')}</ol>
      <p class="ov-or">${UI.icon('paste', 16)} Already wrote it? <a href="#/check">Paste it here to check ${UI.icon('arrow', 15)}</a></p>

      <h2 class="sec-h">Why use it</h2>
      <ul class="ov-why">${WHY.map(([ic, tone, t, d]) => `<li><span class="ic ${tone}">${UI.icon(ic, 21)}</span><span><b>${UI.esc(t)}</b><p>${UI.esc(d)}</p></span></li>`).join('')}</ul>

      <section class="card ov-video">
        <div class="ov-vtext">
          <span class="chip amber">${UI.icon('play', 13)} 7 min walkthrough</span>
          <h2>See it in action</h2>
          <p>Build each column, check your row, and fix what it finds, before you submit.</p>
        </div>
        <video controls preload="none" playsinline poster="${POSTER}" aria-label="Hive Tool walkthrough video">${VIDEO.map((s) => `<source src="${s}" type="video/mp4">`).join('')}</video>
      </section>

      <h2 class="sec-h">Before you submit</h2>
      <div class="ov-two">
        <section class="card"><h2>${UI.icon('ok', 18)} What it checks</h2><ul class="ok-list">${CHECKS.map((c) => `<li>${UI.icon('ok', 18)}<span>${UI.rich(c)}</span></li>`).join('')}</ul></section>
        <details class="card ov-rules"><summary><h2>${UI.icon('book', 18)} The ${UI.esc(P.name)} rules it follows</h2><span class="chip">${rl.length}</span>${UI.icon('down', 18)}</summary>
          <ul class="diffs">${rl.map((d) => `<li>${UI.icon('arrow', 16)}<span>${UI.rich(d)}</span></li>`).join('')}</ul></details>
      </div>

      <h2 class="sec-h">The order of a task</h2>
      <ol class="flow">
        <li><a href="#/issues">${UI.icon('issues', 18)} Issues</a><p>For each ${n.one}: satisfaction, then 1 to 3 issues (Columns 2 to 5).</p></li>
        <li><a href="#/fit">${UI.icon('fit', 18)} Country fit</a><p>For each ${n.one}: the rating and the comments (Columns 8 to 10).</p></li>
        <li><a href="#/rubric">${UI.icon('rubric', 18)} Rubric</a><p>After all ${n.many} are rated: score the criteria (Columns 6 and 7).</p></li>
        <li><a href="#/ranking">${UI.icon('ranking', 18)} ${P.taskTypes && P.taskTypes.some((t) => t.sxs) ? 'Ranking or SxS' : 'Ranking'}</a><p>${P.taskTypes && P.taskTypes.some((t) => t.sxs) ? 'Rank by satisfaction, or give the side-by-side preference, and justify it.' : 'Rank by satisfaction and justify it.'}</p></li>
        <li><a href="#/check">${UI.icon('check', 18)} Paste to check</a><p>Paste what you wrote and fix what it finds.</p></li>
      </ol>
      <p class="hint" style="margin:10px 2px 0">Next task? Press <b>New task</b> at the top: it clears every draft, and you can undo it.</p>

      <h2 class="sec-h">Every tool</h2>
      <div class="tools">${tools.map(([id, title, sub, d]) => `<a class="tool-card" href="#/${id}"><span class="ic">${UI.icon(HT.tools.filter((t) => t.id === id)[0].icon, 20)}</span><b>${UI.esc(title)}</b><span class="chip">${UI.esc(sub)}</span><p>${UI.esc(d(n))}</p></a>`).join('')}</div>

      ${hubs.map((h) => `<a class="ov-hub" href="${h.url}" target="_blank" rel="noopener noreferrer"><span class="ic">${UI.icon('book', 22)}</span><span class="t"><b>Need the full guidelines?</b><small>${UI.esc(h.desc)}</small></span><span class="go">Open ${UI.esc(h.name)} ${UI.icon('ext', 15)}</span></a>`).join('')}
      <p class="credits">Hive Tool · Made by <b>Taha H</b> for the ${UI.esc(names.join(' and '))} contributors</p>`;
      HT.art.play(host.querySelector('.ht-art'));
    }
  });
})(window);
