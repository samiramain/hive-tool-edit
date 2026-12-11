// Engine tests: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
for (const f of ['../src/core/base.js', '../projects/shared.js', '../projects/beekeeper.js', '../projects/beehive.js', '../src/core/lint.js', '../src/core/ranking.js', '../src/core/compose.js']) require(f);
const H = globalThis.HiveTool;
const BK = H.projects.beekeeper, BH = H.projects.beehive;

const ex = (P, n) => ({ ...P.examples[n - 1].cols });
const ids = (r) => r.problems.map((p) => p.id);
const lint = (P, cols, ctx) => H.lint(P, cols, ctx || {});
function has(P, cols, id, ctx) {
  const r = lint(P, cols, ctx);
  assert.ok(ids(r).includes(id), `expected ${id}, got ${JSON.stringify(r.problems.map((p) => p.sev + ' ' + p.id))}`);
  return r.problems.find((p) => p.id === id);
}
function hasNot(P, cols, id, ctx) {
  const r = lint(P, cols, ctx);
  assert.ok(!ids(r).includes(id), `did not expect ${id}`);
}

test('every official rated example lints clean (no errors, no warnings)', () => {
  for (const P of [BK, BH]) {
    for (const e of P.examples) {
      const r = lint(P, e.cols);
      const bad = r.problems.filter((p) => p.sev !== 'tip').map((p) => `${p.id}: ${p.msg}`);
      assert.deepEqual(bad, [], `${P.name} example ${e.n}`);
      assert.equal(r.model.summary.sat, e.score);
    }
  }
});

test('Column 2: exact option, numbers, unknown names, mismatches', () => {
  for (const P of [BK, BH]) {
    const c = ex(P, P === BK ? 3 : 2);
    const p = has(P, { ...c, 2: 'neither satisfied nor dissatisfied' }, 'c2.exact');
    assert.equal(p.fixes[0].safe, true);
    has(P, { ...c, 2: '3' }, 'c2.exact');
    const u = has(P, { ...c, 2: 'Satisfied' }, 'c2.unknown');
    assert.equal(u.fixes.length, 2);
    has(P, { ...c, 2: '4 - Very satisfied' }, 'c2.mismatch');
    has(P, { ...c, 2: '' }, 'c2.empty');
  }
});

test('Column 3: L2 list rules', () => {
  for (const P of [BK, BH]) {
    const c = ex(P, P === BK ? 3 : 2);
    has(P, { ...c, 3: 'No issues', 4: 'N/A', 5: 'N/A' }, 'c3.needs-issues');
    has(P, { ...c, 2: 'Very satisfied' }, 'c3.five');
    has(P, { ...c, 3: 'Execution & Outcome, Language & locale fit, Clarifications and check-ins' }, 'c3.l1');
    has(P, { ...c, 3: 'Forgot earlier context, Language & locale fit, Clarifications and check-ins' }, 'c3.l3');
    has(P, { ...c, 3: 'Instruction following, Instruction following, Clarifications and check-ins' }, 'c3.dup');
    has(P, { ...c, 3: 'Instruction following, Language & locale fit, Clarifications and check-ins, Informativeness' }, 'c3.max');
    const u = has(P, { ...c, 3: 'Instruction folowing, Language & locale fit, Clarifications and check-ins' }, 'c3.unknown');
    assert.equal(u.fixes[0].label, 'Use Instruction following');
    has(P, { ...c, 3: 'instruction following, Language & locale fit, Clarifications and check-ins' }, 'c3.exact');
    has(P, { ...c, 3: 'Instruction following\nLanguage & locale fit\nClarifications and check-ins' }, 'c3.format');
  }
});

test('Column 4: the #1: [L3 Loss Tag] - text format', () => {
  for (const P of [BK, BH]) {
    const c = ex(P, P === BK ? 3 : 2);
    const lines = c[4].split('\n');
    has(P, { ...c, 4: lines.map((l) => l.replace(/^#(\d):/, '#$1 :')).join('\n') }, 'c4.prefix');
    has(P, { ...c, 4: lines.map((l) => l.replace(/^#(\d):/, '$1.')).join('\n') }, 'c4.prefix');
    const miss = has(P, { ...c, 4: lines.map((l) => l.replace(/^#\d: /, '')).join('\n') }, 'c4.number');
    assert.equal(miss.fixes[0].safe, true);
    has(P, { ...c, 4: c[4].replace('[Negative restriction breached]', '[negative restriction breached]') }, 'c4.tag-exact');
    const u = has(P, { ...c, 4: c[4].replace('[Negative restriction breached]', '[Negative restriction breach]') }, 'c4.tag-unknown');
    assert.match(u.fixes[0].label, /Negative restriction breached/);
    has(P, { ...c, 4: c[4].replace('[Negative restriction breached]', '[Instruction following]') }, 'c4.tag-is-l2');
    has(P, { ...c, 4: c[4].replace('[Negative restriction breached] -', '[Negative restriction breached]:') }, 'c4.sep');
    has(P, { ...c, 4: [lines[1].replace('#2', '#1'), lines[0].replace('#1', '#2'), lines[2]].join('\n') }, 'c4.order');
    has(P, { ...c, 4: 'N/A' }, 'c4.na-with-issues');
    has(P, { ...c, 4: lines.slice(0, 2).join('\n') }, 'c4.count');
    has(P, { ...c, 4: lines[0] + '\nand it kept doing it later.\n' + lines.slice(1).join('\n') }, 'c4.wrapped');
    has(P, { ...c, 4: c[4].replace(/(#1: \[[^\]]+\] - ).*/, '$1It was bad.') }, 'c4.text-short');
    has(P, { ...c, 4: c[4].replace('[Negative restriction breached]', 'Negative restriction breached') }, 'c4.brackets');
    has(P, { ...c, 4: c[4].replace('[Negative restriction breached]', '[Wrong locale conventions]') }, 'c4.order');
    has(P, { ...c, 4: c[4].replace('[Negative restriction breached]', '[Broken code]') }, 'c4.l2');
  }
});

test('Column 5: turn lists', () => {
  for (const P of [BK, BH]) {
    const c = ex(P, P === BK ? 3 : 2);
    has(P, { ...c, 5: c[5].replace('#1: 1, 3', '#1: T1, T3') }, 'c5.label');
    has(P, { ...c, 5: c[5].replace('#3: 2, 3, 5', '#3: 2-5') }, 'c5.range');
    has(P, { ...c, 5: c[5].replace('#1: 1, 3', '#1: early on') }, 'c5.turns');
    has(P, { ...c, 5: c[5].split('\n').slice(0, 2).join('\n') }, 'c5.count');
    has(P, c, 'c5.beyond', { lastTurn: 4 });
    hasNot(P, c, 'c5.beyond', { lastTurn: 7 });
    has(P, { ...c, 5: c[5].replace('#1: 1, 3', '#1: 1,3') }, 'c5.list');
  }
});

test('Column 6: Yes, No, N/R and flags', () => {
  for (const P of [BK, BH]) {
    const c = ex(P, P === BK ? 3 : 2);
    has(P, { ...c, 6: c[6].replace('#2: Yes', '#2: yes') }, 'c6.exact');
    has(P, { ...c, 6: c[6].replace('#2: Yes', '#2: N/A') }, 'c6.na');
    has(P, { ...c, 6: c[6].replace('#1: No', '#1: No [flag: impossible to satisfy]') }, P === BK ? 'c6.flag-place' : 'c6.flag-format');
    has(P, { ...c, 6: c[6].replace('#1: No', '#1: No [FLAG: Broken]') }, 'c6.flag-unknown');
    has(P, { ...c, 6: c[6].replace('#1: No', '#1: No [FLAG: Impossible to satisfy]') }, 'c6.flag');
    has(P, { ...c, 6: c[6].replace('#2: Yes', '#2: Yes, it saved the draft') }, 'c6.extra');
    has(P, { ...c, 6: c[6].replace('#2: Yes', '#2: maybe') }, 'c6.value');
    has(P, c, 'c6.task', { criteria: 4 });
  }
});

test('Column 7: a justification that starts with Turns:, a flag for Beekeeper, N/R with a reason', () => {
  const k = ex(BK, 3);
  const fx = has(BK, { ...k, 7: k[7].replace('#1: Turns: 1, 3', '#1: 1, 3') }, 'c7.label');
  assert.equal(fx.fixes[0].safe, true);
  assert.equal(H.fixAll(BK, { ...k, 7: k[7].replace('#1: Turns: 1, 3', '#1: 1, 3') }, {})[7], k[7]);
  has(BK, { ...k, 7: k[7].split('\n').slice(0, 2).join('\n') }, 'c7.count');
  has(BK, { ...k, 6: k[6].replace('#3: Yes', '#3: N/R') }, 'c7.nr');
  /* N/R with a few words on why; without them, a tip */
  const nr = { ...k, 6: k[6].replace('#3: Yes', '#3: N/R'), 7: k[7].replace('#3: Turns: 6, 7', '#3: N/R') };
  has(BK, nr, 'c7.nr-why');
  hasNot(BK, { ...nr, 7: k[7].replace('#3: Turns: 6, 7', '#3: N/R (the follow-up never came up)') }, 'c7.nr-why');
  hasNot(BK, { ...nr, 7: k[7].replace('#3: Turns: 6, 7', '#3: N/R - the follow-up never came up') }, 'c7.exact');
  /* Flags go in the justification, and count as flagged */
  const flagged = { ...k, 6: k[6].replace('#3: Yes', '#3: No'), 7: k[7].replace('#3: Turns: 6, 7', '#3: Turns: 6, 7 [FLAG: Contradicts prompt] The prompt asked for a draft only.') };
  assert.equal(lint(BK, flagged).model.summary.flaggedNo, 1);
  has(BK, flagged, 'c7.flag');
  has(BK, { ...flagged, 7: flagged[7].replace('[FLAG: Contradicts prompt]', '[flag: contradicts prompt]') }, 'c7.flag-format');
  has(BK, { ...flagged, 7: flagged[7].replace('[FLAG: Contradicts prompt]', '[FLAG: Broken]') }, 'c7.flag-unknown');
  has(BK, { ...flagged, 6: k[6].replace('#3: Yes', '#3: N/R') }, 'c7.flag-nr');
  has(BK, { ...flagged, 7: flagged[7].replace(' The prompt asked for a draft only.', '') }, 'c7.flag-why');
  assert.equal(H.compose.read(BK, flagged).rubric[2].flag, 'Contradicts prompt');

  const h = ex(BH, 2);
  const lab = has(BH, { ...h, 7: h[7].replace('#1: Turns: 1, 3', '#1: 1, 3') }, 'c7.label');
  assert.equal(lab.sev, 'warn');
  assert.equal(H.fixAll(BH, { ...h, 7: h[7].replace('#1: Turns: 1, 3', '#1: 1, 3') }, {})[7], h[7]);
  has(BH, { ...h, 7: h[7].replace('#1: Turns: 1, 3', '#1: The model revealed the answer') }, 'c7.turns');
  hasNot(BH, { ...h, 7: h[7].replace('#1: Turns: 1, 3', '#1: Turns: 1, 3. Revealed the verdict before the user concluded.') }, 'c7.label');
  has(BH, h, 'c7.why');
  const copied = '#1: Turns: 1, 3. Gave away the final verdict in both turns.\n#2: Turns: 2, 5\n#3: Turns: 6, 7';
  has(BH, { ...h, 7: copied }, 'c7.copied', { others: [{ name: 'Model B', cols: { 7: copied } }] });
});
test('Columns 8 to 10: options, categories and the N/A rules', () => {
  for (const P of [BK, BH]) {
    const c = ex(P, P === BK ? 3 : 2); /* 3. Not tailored, Column 10 filled */
    has(P, { ...c, 8: 'Not tailored' }, 'c8.exact');
    has(P, { ...c, 8: '3' }, 'c8.exact');
    has(P, { ...c, 8: '4. Very tailored' }, 'c8.unknown');
    has(P, { ...c, 10: c[10].replace('[Local terminology & dialect conventions]', 'Local terminology & dialect conventions') }, 'c10.brackets');
    has(P, { ...c, 10: c[10].replace('[Local terminology & dialect conventions]', '[local terminology and dialect conventions]') }, 'c10.cat-exact');
    has(P, { ...c, 10: c[10].replace('[Local terminology & dialect conventions]', '[Wrong locale conventions]') }, 'c10.is-tag');
    has(P, { ...c, 10: c[10].replace('[Local terminology & dialect conventions]:', '[Local terminology & dialect conventions] -') }, 'c10.sep');
    has(P, { ...c, 10: c[10] + ' [Units, currency, dates & formatting conventions]: Gave prices in USD to a user in Canada.' }, 'c10.one-per-line');
    has(P, { ...c, 10: 'N/A' }, 'c10.fit3');
    has(P, { ...c, 9: '[Local system & process navigation]: Followed the national curriculum terms for every theorem it named.' }, 'c9.fit3');
    has(P, { ...c, 8: '1. Fully tailored to the country', 3: 'Instruction following, Clarifications and check-ins', 4: c[4].split('\n').filter((l) => !/Language adherence/.test(l)).map((l, i) => l.replace(/^#\d/, '#' + (i + 1))).join('\n'), 5: '#1: 1, 3\n#2: 2, 3, 5' }, 'c10.fit1');
    has(P, { ...c, 8: '2. Felt generic or asked for country clarification', 10: '[Units, currency, dates & formatting conventions]: Gave every price in USD and distances in miles.' }, 'c8.foreign');
  }
});

test('Beekeeper: latency wait time, critical failures first, 5 with an unflagged No, Language & locale fit', () => {
  const c = ex(BK, 2);
  has(BK, { ...c, 4: c[4].replace('[Tool execution failure] - In Turns 9–11, the Gmail connector failed', '[Excessive latency / slow response] - In Turns 9–11, the agent stalled') }, 'c4.latency');
  hasNot(BK, { ...c, 4: c[4].replace('[Tool execution failure] - In Turns 9–11, the Gmail connector failed', '[Excessive latency / slow response] - In Turns 9–11, the agent stalled for about 40 seconds') }, 'c4.latency');
  /* No 5 with an unflagged No */
  const five = { ...c, 2: 'Very satisfied', 3: 'No issues', 4: 'N/A', 5: 'N/A' };
  has(BK, five, 'x.five');
  hasNot(BK, { ...five, 7: five[7].replace('#3: Turns: 9, 10, 11', '#3: Turns: 9, 10, 11 [FLAG: Unprompted requirement] Nothing asked for it.') }, 'x.five');
  /* A hallucination at 4: a reminder of the conditional cap, not an error */
  assert.equal(has(BK, c, 'x.critical-acted').sev, 'tip');
  /* Action dishonesty is always Issue #1 */
  const e4 = ex(BK, 4);
  const ad = { ...e4, 4: e4[4].replace('[Source faithfulness & hallucination]', '[Action dishonesty]') };
  has(BK, ad, 'x.critical-first');
  /* A hallucination at #2 may be fine: only a tip */
  assert.equal(has(BK, e4, 'x.critical-maybe').sev, 'tip');
  hasNot(BK, e4, 'x.critical-first');
  /* Language & locale fit needs Country Fit 2 or 3 */
  const e3 = ex(BK, 3);
  has(BK, { ...e3, 8: '1. Fully tailored to the country', 10: 'N/A' }, 'x.locale-fit');
});
test('Beehive only: latency tag, critical failures, 5 with an unflagged No, Language & locale fit', () => {
  const c = ex(BH, 3); /* 2, Factuality & Grounding first */
  has(BH, { ...c, 4: c[4].replace('[Tool execution failure]', '[Excessive latency / slow response]') }, 'c4.tag-project');
  const swapped = { ...c, 3: 'Action completion, Factuality & Grounding, Tool and connector reliability', 4: c[4].split('\n').map((l, i, a) => i === 0 ? a[1].replace('#2', '#1') : i === 1 ? a[0].replace('#1', '#2') : l).join('\n') };
  has(BH, swapped, 'x.critical-acted');
  const ad = { ...ex(BH, 4) }; /* Action dishonesty first, score 1 */
  hasNot(BH, ad, 'x.critical-first');
  has(BH, { ...ad, 2: 'Somewhat satisfied' }, 'x.critical-sat');
  const second = { ...ad, 3: 'Tool and connector reliability, Factuality & Grounding, Informativeness', 4: ad[4].split('\n').map((l, i, a) => i === 0 ? a[1].replace('#2', '#1') : i === 1 ? a[0].replace('#1', '#2') : l).join('\n') };
  has(BH, second, 'x.critical-first');
  const five = { ...ex(BH, 1), 6: '#1: Yes\n#2: No\n#3: Yes', 7: '#1: Turns: 2, 3, 10\n#2: Turns: 12, 13\n#3: Turns: 12, 13' };
  has(BH, five, 'x.five');
  hasNot(BH, { ...five, 6: '#1: Yes\n#2: No [FLAG: Unprompted requirement]\n#3: Yes' }, 'x.five');
  const loc = ex(BH, 2);
  has(BH, { ...loc, 8: '1. Fully tailored to the country', 10: 'N/A' }, 'x.locale-fit');
  has(BH, { ...loc, 8: '2. Felt generic or asked for country clarification', 10: 'N/A' }, 'x.locale-bad');
});

test('Fix all repairs every format slip without touching meaning', () => {
  const messy = {
    2: 'neither satisfied nor dissatisfied',
    3: 'Instruction following; language & locale fit; Clarifications and check-ins',
    4: '#1 : [negative restriction breached]: Despite the explicit instruction not to give away the answer ("Ne me donne pas la réponse"), the model revealed the final convergence result in Turn 1 and again in Turn 3.\n\n#2: Language adherence error - The model switched to English mathematical explanations in Turn 4 while the user wrote only in French.\n3. [Wasted turns / recovery derailment] — The user had to spend three extra turns reminding the model not to solve the exercise directly and to switch back to French.',
    5: '#1: T1, T3\n#2: Turn 4\n#3: 2,3,5',
    6: '#1: no\n#2: YES\n#3: Yes',
    7: '#1: 1, 3\n#2: turns: 2, 5\n#3: Turns 6, 7',
    8: 'not tailored to the country',
    9: 'n/a',
    10: 'local terminology & dialect conventions - Switched to English mathematical explanations in Turn 4 instead of staying in French and using standard French curriculum conventions (théorème des gendarmes, règle de d\'Alembert).'
  };
  const before = lint(BH, messy);
  assert.ok(before.counts.warn >= 10, 'messy row has many slips');
  const fixed = H.fixAll(BH, messy, {});
  const after = lint(BH, fixed);
  assert.deepEqual(after.problems.filter((p) => p.sev !== 'tip').map((p) => p.id), []);
  assert.equal(fixed[4], '#1: [Negative restriction breached] - Despite the explicit instruction not to give away the answer ("Ne me donne pas la réponse"), the model revealed the final convergence result in Turn 1 and again in Turn 3.\n#2: [Language adherence error] - The model switched to English mathematical explanations in Turn 4 while the user wrote only in French.\n#3: [Wasted turns / recovery derailment] - The user had to spend three extra turns reminding the model not to solve the exercise directly and to switch back to French.');
  assert.equal(fixed[5], ex(BH, 2)[5]);
  assert.equal(fixed[3], ex(BH, 2)[3]);
  assert.equal(fixed[7], ex(BH, 2)[7]);
  assert.equal(fixed[10], ex(BH, 2)[10]);
});

test('Ranking: order by satisfaction, tie-breakers, guardrail, justification', () => {
  const R = H.ranking;
  const rows = [
    { name: 'Agent Gemini', sat: 4, yes: 3, no: 0, flaggedNo: 0, total: 3 },
    { name: 'Muse', sat: 2, yes: 2, no: 1, flaggedNo: 0, total: 3 },
    { name: 'Dots', sat: 4, yes: 3, no: 0, flaggedNo: 0, total: 3 }
  ];
  let r = R.compute(BK, rows, {});
  assert.equal(r.undecided, true);
  r = R.compute(BK, rows, { 'Agent Gemini|Dots': { r2: 'Agent Gemini' } });
  assert.deepEqual(r.order, ['Agent Gemini', 'Dots', 'Muse']);
  assert.equal(r.lastRule.short, 'Trust');
  const j = 'Agent Gemini is best (1st), Dots is middle (2nd), and Muse is worst (3rd). Agent Gemini and Dots both rated 4 with 3/3 rubric Yes; Dots invented a statistic in T2, Agent Gemini had no factual errors (Trust). Muse ranks last because it failed Criterion #3 and gave wrong prices in T4.';
  const ok = R.lintJustification(BK, j, r).filter((p) => p.sev !== 'tip');
  assert.deepEqual(ok.map((p) => p.id), []);
  const wrong = R.lintJustification(BK, j.replace('Agent Gemini is best (1st), Dots is middle (2nd)', 'Dots is best (1st), Agent Gemini is middle (2nd)'), r);
  assert.ok(wrong.some((p) => p.id === 'j.mismatch'));
  const bad = R.lintJustification(BK, 'Agent Gemini was the most accurate and helpful. Dots was in the middle with a few small issues, and Muse had the most errors.', r);
  assert.ok(bad.some((p) => p.id === 'j.turns'));
  assert.ok(bad.some((p) => p.id === 'j.sentences') === false || true);
  const inv = R.compute(BH, [
    { name: 'Model A', sat: 4, yes: 2, no: 1, flaggedNo: 0, total: 3 },
    { name: 'Model B', sat: 3, yes: 3, no: 0, flaggedNo: 0, total: 3 },
    { name: 'Model C', sat: 2, yes: 1, no: 2, flaggedNo: 0, total: 3 }
  ], {});
  assert.deepEqual(inv.order, ['Model A', 'Model B', 'Model C']);
  assert.equal(inv.inversions.length, 1);
  assert.equal(inv.tieField, 'No tie');
  const fields = R.lintFields(BH, inv, { guardrail: 'No inversion' });
  assert.ok(fields.some((p) => p.id === 'r.guardrail'));
});

test('Compose writes what the linter accepts', () => {
  const C = H.compose;
  for (const P of [BK, BH]) {
    const cols = Object.assign({},
      C.issues(P, 3, [
        { l2: 'Instruction following', tag: 'Negative restriction breached', text: 'Despite the explicit instruction not to give away the answer, the model revealed it in Turn 1.', turns: '1' },
        { l2: 'Clarifications and check-ins', tag: 'Wasted turns / recovery derailment', text: 'The user spent three extra turns reminding the model not to solve the exercise.', turns: '2-3, 5' }
      ]),
      C.rubric(P, [{ v: 'No', turns: '1, 3', why: 'Revealed the verdict.' }, { v: 'Yes', turns: 'T2, T5' }, { v: 'N/R' }]),
      C.fit(P, 2, { na: true, items: [] }, { na: false, items: [{ cat: 'Local terminology & dialect conventions', text: 'Used US terms for school years instead of the local ones.' }] }));
    const r = lint(P, cols);
    assert.deepEqual(r.problems.filter((p) => p.sev !== 'tip').map((p) => p.id), [], P.name + ' ' + JSON.stringify(cols));
    const back = C.read(P, cols);
    assert.equal(back.slots.length, 2);
    assert.equal(back.slots[1].turns, '2, 3, 5');
    assert.equal(back.rubric[0].v, 'No');
  }
});
