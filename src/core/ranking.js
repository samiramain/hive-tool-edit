/* Hive Tool · ranking (section 11).
 *
 * compute(P, rows, pairs) orders the agents or models by Overall satisfaction and breaks ties
 * with the four rules, in order. Rule 1 (unflagged rubric No) is decided from the counts; rules
 * 2 to 4 are decided by the contributor, pair by pair, in `pairs`.
 * lintFields() and lintJustification() check the ranking step.
 */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util;
  const R = HT.ranking = {};
  const num = (v) => (v === '' || v == null || isNaN(+v)) ? null : +v;
  const rx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

  R.pairKey = (names, a, b) => (names.indexOf(a) < names.indexOf(b) ? a + '|' + b : b + '|' + a);

  /* rows: [{ name, sat, yes, no, flaggedNo, total }] in run order. */
  R.compute = function (P, rows, pairs) {
    pairs = pairs || {};
    const names = rows.map((r) => r.name), by = {};
    rows.forEach((r) => { by[r.name] = r; });
    const out = { names, rows, missing: rows.filter((r) => num(r.sat) == null).map((r) => r.name), order: [], steps: [], tied: false, undecided: false, cycle: false, lastRule: null, inversions: [], tieField: null, groups: [] };
    if (out.missing.length) return out;

    /* Decide one tied pair: { winner, rule, auto, keep } or null while undecided. */
    function decide(a, b) {
      const p = pairs[R.pairKey(names, a, b)] || {}, A = by[a], B = by[b];
      for (let i = 0; i < P.tiebreak.length; i++) {
        const T = P.tiebreak[i];
        if (i === 0) {
          const na = num(A.no), nb = num(B.no);
          if (na != null && nb != null) {
            if (na !== nb) return { winner: na < nb ? a : b, loser: na < nb ? b : a, rule: T, auto: true, detail: `${Math.min(na, nb)} vs ${Math.max(na, nb)} unflagged No` };
            continue;
          }
        }
        const v = p['r' + T.n];
        if (!v) return null;
        if (v !== '=') return { winner: v, loser: v === a ? b : a, rule: T };
      }
      if (p.keep) return { winner: p.keep, loser: p.keep === a ? b : a, rule: P.tiebreak[P.tiebreak.length - 1], keep: true };
      return null;
    }
    R._decide = decide;

    const groups = {};
    rows.forEach((r) => { (groups[num(r.sat)] = groups[num(r.sat)] || []).push(r.name); });
    Object.keys(groups).map(Number).sort((x, y) => y - x).forEach((s) => {
      const g = groups[s];
      out.groups.push({ sat: s, names: g });
      if (g.length === 1) { out.order.push(g[0]); return; }
      out.tied = true;
      const wins = {}; g.forEach((a) => { wins[a] = 0; });
      let und = false;
      for (let i = 0; i < g.length; i++) for (let j = i + 1; j < g.length; j++) {
        const d = decide(g[i], g[j]);
        if (d) wins[d.winner]++; else und = true;
      }
      if (und) out.undecided = true;
      const sorted = g.slice().sort((x, y) => wins[y] - wins[x] || names.indexOf(x) - names.indexOf(y));
      if (!und && g.length === 3 && wins[sorted[0]] === wins[sorted[1]]) out.cycle = true;
      out.order = out.order.concat(sorted);
    });
    if (out.undecided) return out;

    for (let k = 0; k < out.order.length - 1; k++) {
      const x = out.order[k], y = out.order[k + 1], sx = num(by[x].sat), sy = num(by[y].sat);
      if (sx !== sy) out.steps.push({ hi: x, lo: y, by: 'sat', detail: `${P.satByScore(sx).name} (${sx}) vs ${P.satByScore(sy).name} (${sy})` });
      else {
        const d = decide(x, y);
        out.steps.push({ hi: x, lo: y, by: 'tie', rule: d.rule, keep: !!d.keep, auto: !!d.auto, detail: d.detail || '' });
        if (!out.lastRule || d.rule.n > out.lastRule.n) out.lastRule = d.rule;
      }
    }
    out.tieField = out.lastRule ? out.lastRule.name : (P.ranking.tieField ? P.ranking.tieField.none : null);

    /* Rubric guardrail: fewer rubric Yes ranked above more. */
    for (let i = 0; i < out.order.length; i++) for (let j = i + 1; j < out.order.length; j++) {
      const hi = by[out.order[i]], lo = by[out.order[j]], yh = num(hi.yes), yl = num(lo.yes);
      if (yh != null && yl != null && yh < yl) {
        out.inversions.push({ hi: hi.name, lo: lo.name, yh, yl, total: num(hi.total) || num(lo.total), flaggedMiss: (num(hi.flaggedNo) || 0) > 0 && yh + num(hi.flaggedNo) >= yl });
      }
    }
    const sats = rows.map((r) => num(r.sat));
    out.allSame = sats.length === 3 && sats.every((s) => s === sats[0]);
    return out;
  };

  /* The Beehive fields (Tie-breaker used, Rubric guardrail) and the guardrail rule. */
  R.lintFields = function (P, r, fields) {
    const out = [], noun = P.noun.many;
    fields = fields || {};
    const add = (sev, id, msg, why) => out.push({ sev, id, col: 'R', at: null, line: null, msg, why: why || '', fixes: [] });
    if (r.missing && r.missing.length) return out;
    if (r.cycle) add('error', 'r.cycle', 'Your answers for the three-way tie go round in a circle: each one beat another.', 'Look at the pairs again.');
    if (r.inversions.length) {
      const v = r.inversions[0];
      const t = v.total ? '/' + v.total : '';
      if (P.ranking.guardrailField) {
        const g = fields.guardrail || '';
        if (!g || g === P.ranking.guardrailField.none) add('error', 'r.guardrail', `Rubric guardrail: ${v.hi} (${v.yh}${t} Yes) is ranked above ${v.lo} (${v.yl}${t} Yes). Select the exception that applies, or recheck your scores.`, `Allowed only for: ${P.guardrail.exceptions.map((e) => '(' + e.id + ') ' + e.text).join('; ')}. Explain it in the justification.`);
      } else {
        add('warn', 'r.guardrail', `Rubric guardrail: ${v.hi} (${v.yh}${t} Yes) is ranked above ${v.lo} (${v.yl}${t} Yes).`, `Allowed only for: ${P.guardrail.exceptions.map((e) => '(' + e.id + ') ' + e.text).join('; ')}. Explain the exception in the justification.`);
      }
    } else if (P.ranking.guardrailField && fields.guardrail && fields.guardrail !== P.ranking.guardrailField.none) {
      add('warn', 'r.guardrail-none', `No ${P.noun.one} with fewer rubric Yes is ranked above one with more: select ${P.ranking.guardrailField.none}.`);
    }
    if (r.allSame) add('tip', 'r.same', `All three ${noun} have the same Overall satisfaction.`, 'Give them the same score only if they really are equal; don\'t compress to 4-4-4.');
    return out;
  };

  const PLACE_WORDS = 'best|1st|first|top|middle|2nd|second|worst|3rd|third|last|bottom|weakest';
  const PLACE = (w) => /^(best|1st|first|top)$/i.test(w) ? 1 : /^(middle|2nd|second)$/i.test(w) ? 2 : 3;
  const TB_WORDS = [/outcome|rubric|criteri/i, /trust|factual|grounding|safety|hallucinat|invent|false/i, /effort|trajectory|pushback|correction|wasted turns?|re-?prompt/i, /communication|country fit|polish|clarity|tone|rather keep using|keep using/i];
  const NO_TIE = /\bno (?:agents?|models?|two \w+) (?:were|was|are|is) tied\b|\bnot tied\b|\bno ties?\b|\bwithout (?:a|any) ties?\b|\bno tie-?breaker\b|\bnone (?:of them )?(?:were|was) tied\b|\bdifferent (?:overall )?satisfaction scores?\b/i;

  /* Where the justification places each agent or model: [{ name, place, at }]. */
  R.placements = function (P, text, names) {
    const alt = names.slice().sort((a, b) => b.length - a.length).map(rx).join('|');
    const found = [], canon = (s) => names.filter((n) => n.toLowerCase() === s.toLowerCase().replace(/\s+/g, ' '))[0];
    const pats = [
      [new RegExp(`\\b(${alt})\\s+(?:is|was|ranks?|ranked|comes?|came|places?|placed|finishe[sd]|takes?|took|lands?|landed|sits?|ends? up|stays?)\\s+(?:in\\s+)?(?:the\\s+)?(?:clear\\s+|overall\\s+|very\\s+)?(${PLACE_WORDS})\\b`, 'gi'), 1, 2],
      [new RegExp(`\\b(${alt})\\s*\\((${PLACE_WORDS})\\)`, 'gi'), 1, 2],
      [new RegExp(`\\b(${PLACE_WORDS})(?:\\s+place)?\\s*(?:is|was|goes to|went to|:)\\s+(${alt})\\b`, 'gi'), 2, 1]
    ];
    pats.forEach(([re, ni, pi]) => {
      let m;
      while ((m = re.exec(text))) {
        const name = canon(m[ni]); if (!name) continue;
        found.push({ name, place: PLACE(m[pi]), at: [m.index, m.index + m[0].length] });
      }
    });
    return found.sort((a, b) => a.at[0] - b.at[0]);
  };

  /* r: the result of compute(). Problems carry ranges in the justification text (col 'J'). */
  R.lintJustification = function (P, text, r) {
    const out = [], t = String(text || ''), names = r.names || [], noun = P.noun;
    const add = (sev, id, at, msg, why) => out.push({ sev, id, col: 'J', at: at || null, line: null, msg, why: why || '', fixes: [] });
    if (!t.trim()) return out;
    const sents = U.sentences(t);
    if (sents.length < 3) add('error', 'j.sentences', null, `${U.plural(sents.length, 'sentence')}: write 3 to 5.`, `Explain both boundaries: why #1 beat #2, and why #2 beat #3.`);
    else if (sents.length > 5) add('warn', 'j.sentences', [sents[5].start, t.length], `${sents.length} sentences: keep it to 3 to 5.`);

    const missing = names.filter((n) => !new RegExp(`\\b${rx(n)}\\b`, 'i').test(t));
    const short = missing.filter((n) => n === 'Agent Gemini' && /\bGemini\b/i.test(t));
    const realMissing = missing.filter((n) => short.indexOf(n) < 0);
    if (realMissing.length) add('error', 'j.names', null, `Name all three ${noun.many}. Missing: ${realMissing.join(', ')}.`, `Write their names as in the rank fields (${names.join(', ')}).`);
    if (short.length) add('tip', 'j.gemini', null, 'Write `Agent Gemini`, as the guidelines and the rank fields do.');

    const pl = R.placements(P, t, names);
    if (r.order && r.order.length === names.length && !r.undecided) {
      const seen = {};
      pl.forEach((p) => {
        if (seen[p.name]) return; seen[p.name] = 1;
        const want = r.order.indexOf(p.name) + 1;
        if (want && want !== p.place) {
          const ord = ['1st', '2nd', '3rd'];
          add('error', 'j.mismatch', p.at, `This puts ${p.name} ${ord[p.place - 1]}, but your ranking has ${p.name} ${ord[want - 1]} (Rank #${want}).`, 'The justification must name the same best, middle and worst as the rank fields.');
        }
      });
    }
    const placed = {}; pl.forEach((p) => { placed[p.place] = 1; });
    const words = [/\b(best|1st|first|top)\b/i, /\b(middle|2nd|second)\b/i, /\b(worst|3rd|third|last|bottom|weakest)\b/i];
    if (!(placed[1] && placed[2] && placed[3]) && !words.every((w) => w.test(t))) {
      add('warn', 'j.placement', null, `State the placement of all three: best (1st), middle (2nd) and worst (3rd).`, `For example: "${names[0]} is best (1st), ${names[2] || names[1]} is middle (2nd), and ${names[1]} is worst (3rd)."`);
    }
    if (!/\bT\d+\b|\bturns?\s+\d+/i.test(t)) add('error', 'j.turns', null, 'Cite the turns where the decisive differences happened (T1, T3…).');

    if (!r.undecided && r.steps) {
      const tieSteps = r.steps.filter((s) => s.by === 'tie');
      if (tieSteps.length) {
        const need = [];
        tieSteps.forEach((s) => { if (!TB_WORDS[s.rule.n - 1].test(t) && need.indexOf(s.rule.name) < 0) need.push(s.rule.name); });
        if (need.length) add('warn', 'j.tiebreak', null, `Name the tie-breaker you needed: ${need.join(', ')}.`, tieSteps.some((s) => s.keep) ? 'Still tied after rule 4: say you rank higher the one you would rather keep using.' : '');
      } else if (P.ranking.sayNoTie && r.order.length > 1 && !NO_TIE.test(t)) {
        add('warn', 'j.no-tie', null, `No ${noun.many} were tied: say so.`, 'Section 11: name the tie-breaker, or say that none was needed.');
      }
      if (r.inversions && r.inversions.length && !/exception|guardrail|despite|although|even though|outweigh|more severe|flagged|broken criterion|pushback/i.test(t)) {
        const v = r.inversions[0];
        add('warn', 'j.guardrail', null, `Explain the guardrail exception: ${v.hi} (${v.yh} rubric Yes) is above ${v.lo} (${v.yl}).`);
      }
    }
    if (!/rubric|criteri|#\d|\[[^\]]+\]/i.test(t) && !P.l2Names.some((n) => t.toLowerCase().indexOf(n.toLowerCase()) >= 0)) {
      add('tip', 'j.support', null, 'Support the order with what you logged: the rubric results and the issues (L2s or [L3 tags]).', 'QC looks for a verdict backed by the issues identified for each one.');
    }
    if (/\b(?:longer|more detailed|more thorough|ran (?:it )?first|ran (?:it )?last)\b/i.test(t)) {
      add('tip', 'j.length', null, `A longer response isn't a better one, and run order never decides.`);
    }
    return out;
  };

  /* UK tasks: the side-by-side (SxS) preference between two models, and its rationale.
     Which side a pick favours: 0 = the first model, 1 = the second, -1 = about the same. */
  R.sxsSide = function (P, pick) {
    const o = (P.sxs && P.sxs.options) || [], i = o.indexOf(pick);
    if (i < 0) return null;
    return i < 2 ? 0 : i === 2 ? -1 : 1;
  };
  R.lintSxs = function (P, rows, pick, why) {
    const out = [];
    const add = (sev, id, col, msg, w) => out.push({ sev, id, col, at: null, line: null, msg, why: w || '', fixes: [] });
    const t = String(why || '').trim();
    if (!pick) add('error', 'x.pick', 'X', 'Pick one of the five SxS options.');
    if (!t) add('error', 'y.empty', 'Y', 'Write the SxS Rationale.');
    const side = pick ? R.sxsSide(P, pick) : null;
    const a = rows[0], b = rows[1];
    if (side !== null && a && b && a.sat && b.sat) {
      if ((side === 0 && b.sat > a.sat) || (side === 1 && a.sat > b.sat)) add('warn', 'x.sat', 'X', `Your preference goes against the satisfaction scores (${a.name} ${a.sat}, ${b.name} ${b.sat}).`, 'Base the preference on your Overall Satisfaction and the rubric. Re-check one of them, or say in the rationale what outweighs the scores.');
      else if (side === -1 && Math.abs(a.sat - b.sat) >= 2) add('warn', 'x.same', 'X', `“About the same”, but the satisfaction scores are ${a.sat} and ${b.sat}.`, 'Two points apart is a real difference. Re-check the preference or the scores.');
    }
    if (t) {
      const ents = P.entities;
      if (side === 0 || side === 1) {
        const e = ents[side], hit = [e.name, e.short].some((n) => n && t.toLowerCase().indexOf(n.toLowerCase()) >= 0);
        if (!hit) add('warn', 'y.name', 'Y', `Name the model you preferred (${e.name}) in the rationale.`);
      }
      if (!/\b(?:T\s?\d+|turns?\s*\d+)/i.test(t)) add('warn', 'y.turns', 'Y', 'Point to the turns where the difference showed (T1, T3…).');
      if (U.sentences(t).length < 2) add('tip', 'y.short', 'Y', 'Say why, not only which: the issues and the turns where the difference showed.');
      if (/\b(?:longer|more detailed|more thorough|ran (?:it )?first|ran (?:it )?last)\b/i.test(t)) add('tip', 'y.length', 'Y', 'A longer response isn’t a better one, and run order never decides.');
    }
    return out;
  };

  /* A starting outline for the justification. */
  R.outline = function (P, r) {
    if (!r || r.missing.length || r.undecided || r.order.length < 2) return '';
    const o = r.order, by = {};
    r.rows.forEach((x) => { by[x.name] = x; });
    if (o.length === 1) return '';
    const head = o.length === 3 ? `${o[0]} is best (1st), ${o[1]} is middle (2nd), and ${o[2]} is worst (3rd).` : `${o[0]} is best (1st) and ${o[1]} is worst (2nd).`;
    const why = r.steps.map((s) => {
      if (s.by === 'sat') return `${s.hi} ranks above ${s.lo} because […the decisive difference, and what it meant for the user…] (T…).`;
      if (s.keep) return `${s.hi} and ${s.lo} both rated ${by[s.hi].sat} and were still tied after ${s.rule.name}, so ${s.hi} ranks higher as the one I would rather keep using: […why…] (T…).`;
      if (s.auto) return `${s.hi} and ${s.lo} both rated ${by[s.hi].sat}, and ${s.hi} has fewer unflagged rubric No (${s.detail}, Outcome): […what it missed…] (T…).`;
      return `${s.hi} and ${s.lo} both rated ${by[s.hi].sat}, and ${s.hi} ranks higher on ${s.rule.short}: […what separated them…] (T…).`;
    });
    let tail = '';
    if (r.tied) tail = ` Tie-breaker: ${r.lastRule.name}.`;
    else if (P.ranking.sayNoTie) tail = ` No ${P.noun.many} were tied.`;
    if (r.inversions.length) tail += ` Guardrail exception: […which one applies and why…].`;
    return head + ' ' + why.join(' ') + tail;
  };
})(typeof window !== 'undefined' ? window : globalThis);
