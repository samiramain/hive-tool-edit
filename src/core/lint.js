/* Hive Tool · the linter.
 *
 * HiveTool.lint(P, cols, ctx) reads Columns 2 to 10 exactly as a contributor typed them,
 * for one agent or model, and returns:
 *   problems: [{ sev: 'error'|'warn'|'tip', id, col, at: [start, end] | null, line, msg, why, fixes }]
 *   model:    what it understood (satisfaction, issues, rubric, country fit), used by the
 *             builders and the ranking helper.
 * Fixes are text edits ({ col, at, text }). "safe" fixes only change format, never meaning,
 * so "Fix all format slips" may apply them in one go.
 *
 * Severity: error = breaks a rule in the guidelines (QC sends it back); warn = a format slip
 * or something QC is likely to flag; tip = advice.
 */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util;

  const NA_RE = /^\s*(?:n\s*\/\s*a|n\.\s*a\.?|na)\s*\.?\s*$/i;
  const NONE_RE = /^\s*(?:none|nothing|nil|no issues?|-+|–|—)\s*\.?\s*$/i;
  const PREFIX = /^([ \t]*)(?:[-*•][ \t]+)?(\*\*)?(#)?[ \t]*(\d{1,2})[ \t]*(\*\*)?[ \t]*([:.)]|[-–—])?(\*\*)?[ \t]*/;
  const TIME_RE = /\b\d+(?:[.,]\d+)?\s*(?:-\s*\d+\s*)?(?:s|sec|secs|seconds?|min|mins|minutes?|h|hrs?|hours?)\b|\b(?:a|one|two|three|several|few)\s+(?:seconds?|minutes?)\b|\bhalf an? (?:minute|hour)\b/i;
  const CLAIM_RE = /\b(?:claim(?:ed|s)?|said|says|stated|told|confirm(?:ed|s)?|assured|pretend(?:ed|s)?)\b[^.]{0,80}\b(?:had|has|did|done|sent|saved|booked|created|added|placed|ordered|scheduled|completed|made)\b/i;
  const FALSE_RE = /\b(?:invent(?:ed|s)?|made[- ]up|fabricat\w*|hallucinat\w*|non-?existent|does(?:n't| not) exist|false(?:ly)?|fake|wrong (?:date|figure|fee|price|law|rule|citation|url|number))\b/i;
  const SLOW_RE = /\b(?:slow|latency|took (?:about |around |over |nearly )?\d|waited|waiting|stall(?:ed|s)?|delay(?:ed)?)\b/i;
  const QUOTE_RE = /["“”«»„‘’'][^"“”«»„]{3,}["“”«»„’']|\bturns?\b|\bT\d+\b/i;
  const FOREIGN_RE = /\b(?:USD|US dollars?|miles?|mph|Fahrenheit|°F|lbs?|feet|inch(?:es)?|gallons?|US spelling|American spelling|MM\/DD(?:\/YYYY)?|imperial units?)\b/i;
  const TURN_MENTION = /\b(after|before|since|until|from|by)?\s*\b(?:Turns?|T)\s?(\d{1,3})(?:\s*(?:-|–|to)\s*(?:Turns?\s*|T)?(\d{1,3}))?/gi;

  const fix = (label, edits, safe) => ({ label, edits, safe: !!safe });
  const one = (col, at, text) => [{ col: String(col), at, text }];
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function Linter(P, cols, ctx) {
    this.P = P; this.ctx = ctx || {}; this.out = [];
    this.cols = {};
    for (let k = 2; k <= 10; k++) this.cols[k] = cols && cols[k] != null ? String(cols[k]) : '';
    this.noun = P.noun.one;
  }
  Linter.prototype.add = function (sev, id, col, at, msg, opt) {
    opt = opt || {};
    this.out.push({
      sev, id, col: String(col), at: at || null, line: opt.line == null ? null : opt.line,
      msg, why: opt.why || '', fixes: opt.fixes || [], fmsg: opt.fmsg || null
    });
  };

  /* ---------- shared readers ---------- */

  /* Split a column into numbered items ("#1: …"). Lines without a number continue the item above. */
  function numbered(raw) {
    const lines = U.lines(raw), items = [];
    const nonBlank = lines.filter((l) => l.raw.trim());
    const first = nonBlank.length ? nonBlank[0].i : 0, last = nonBlank.length ? nonBlank[nonBlank.length - 1].i : -1;
    const blanks = lines.filter((l) => !l.raw.trim() && l.i > first && l.i < last);
    lines.forEach((ln) => {
      if (!ln.raw.trim()) return;
      const m = PREFIX.exec(ln.raw);
      const isNum = !!m && (!!m[3] || (!!m[6] && (':.)'.indexOf(m[6]) >= 0 || /[-–—](\*\*)?[ \t]+$/.test(m[0]))));
      if (isNum) {
        items.push({ n: +m[4], ln, start: ln.start, pEnd: ln.start + m[0].length, praw: m[0], lineEnd: ln.end, end: ln.end, cont: [] });
      } else if (items.length) {
        const it = items[items.length - 1]; it.cont.push(ln); it.end = ln.end;
      } else {
        const lead = ln.raw.length - ln.raw.replace(/^\s+/, '').length;
        items.push({ n: null, missing: true, ln, start: ln.start, pEnd: ln.start + lead, praw: ln.raw.slice(0, lead), lineEnd: ln.end, end: ln.end, cont: [] });
      }
    });
    return { items, blanks };
  }

  Linter.prototype.blankLines = function (col, blanks) {
    if (!blanks.length) return;
    this.add('tip', `c${col}.blank`, col, [blanks[0].start, blanks[0].end], `Remove the empty line${blanks.length > 1 ? 's' : ''} between the entries.`, {
      fixes: [fix('Remove empty lines', blanks.map((b) => ({ col: String(col), at: [b.start - 1, b.end], text: '' })), true)]
    });
  };

  /* Check "#1: ", "#2: " … in order. what = what the numbering follows. */
  Linter.prototype.prefixes = function (col, items, what, joinWrapped) {
    const raw = this.cols[col];
    items.forEach((it, k) => {
      const want = `#${k + 1}: `;
      if (it.missing) {
        this.add('error', `c${col}.number`, col, [it.pEnd, Math.min(it.lineEnd, it.pEnd + 12)], `Start this line with \`#${k + 1}:\`.`, {
          line: k, why: `Every line starts with its number: #1:, #2:, #3:${what ? ', in the order of ' + what : ''}.`,
          fixes: [fix(`Add #${k + 1}:`, one(col, [it.start, it.pEnd], want), true)]
        });
      } else if (it.n !== k + 1) {
        this.add('error', `c${col}.number`, col, [it.start, it.pEnd], `Line ${k + 1} should start with \`#${k + 1}:\`, not \`${it.praw.trim()}\`.`, {
          line: k, why: `Number the lines #1, #2, #3 in order${what ? ', matching ' + what : ''}.`,
          fixes: [fix(`Renumber as #${k + 1}`, one(col, [it.start, it.pEnd], want), false)]
        });
      } else if (raw.slice(it.start, it.pEnd) !== want) {
        const bold = /\*\*/.test(it.praw);
        this.add('warn', `c${col}.prefix`, col, [it.start, it.pEnd], `Write the number as \`#${k + 1}: \` (hash, number, colon, then one space).`, {
          line: k, why: bold ? 'Remove the asterisks too: they are Markdown, not bold text.' : 'A common slip is "#1 :" or "1." instead of "#1:".',
          fixes: [fix(`Use #${k + 1}:`, one(col, [it.start, it.pEnd], want), true)]
        });
      }
      if (it.cont.length && joinWrapped) {
        const edits = it.cont.map((ln) => {
          const lead = ln.raw.length - ln.raw.replace(/^\s+/, '').length;
          return { col: String(col), at: [ln.start - 1, ln.start + lead], text: ' ' };
        });
        this.add('warn', `c${col}.wrapped`, col, [it.cont[0].start, it.end], `#${k + 1} runs over ${it.cont.length + 1} lines. Keep each entry on one line.`, {
          line: k, why: 'One numbered line per entry. A line without a number is read as part of the one above.',
          fixes: [fix('Join into one line', edits, true)]
        });
      }
    });
  };

  /* N/A in Columns 4, 5, 9 and 10. Returns true when the column is N/A (exact or not). */
  Linter.prototype.na = function (col) {
    const raw = this.cols[col], t = raw.trim();
    if (!NA_RE.test(t) && !(NONE_RE.test(t) && col !== 3)) return false;
    if (raw !== 'N/A') {
      const lead = raw.length - raw.replace(/^\s+/, '').length;
      const msg = NA_RE.test(t) ? 'Write `N/A` exactly.' : `Write \`N/A\` here, not \`${t}\`.`;
      this.add(t === 'N/A' ? 'tip' : 'warn', `c${col}.na-exact`, col, [lead, lead + t.length], msg, { fixes: [fix('Use N/A', one(col, [0, raw.length], 'N/A'), true)] });
    }
    return true;
  };

  /* ---------- Column 2 ---------- */

  Linter.prototype.c2 = function () {
    const P = this.P, raw = this.cols[2], t = raw.trim();
    const names = P.sat.map((s) => s.name);
    if (!t) { this.add('error', 'c2.empty', 2, null, 'Column 2 is empty. Choose one of the 5 options.', { why: names.join(' · ') }); return null; }
    let s = P.sat.filter((x) => x.name === t)[0];
    if (s) {
      if (raw !== t) this.add('tip', 'c2.space', 2, null, 'Remove the spaces around the option.', { fixes: [fix('Trim', one(2, [0, raw.length], t), true)] });
      return s;
    }
    const m = /^\(?([1-5])\)?\s*(?:[-–—:.)]\s*)?(.*?)\s*(?:\(([1-5])\))?$/.exec(t);
    let byNum = null, byName = P.satByName(t), rest = t;
    if (m) {
      byNum = P.satByScore(m[1]);
      rest = m[2];
      if (rest) byName = P.satByName(rest) || byName;
    } else {
      const m2 = /^(.*?)\s*\(([1-5])\)$/.exec(t);
      if (m2) { byNum = P.satByScore(m2[2]); byName = P.satByName(m2[1]); }
    }
    if (byNum && byName && byNum !== byName) {
      this.add('error', 'c2.mismatch', 2, [0, raw.length], `The score and the name don't match: ${byNum.score} is \`${byNum.name}\`.`, {
        fixes: [fix(`Use ${byNum.name}`, one(2, [0, raw.length], byNum.name), false), fix(`Use ${byName.name}`, one(2, [0, raw.length], byName.name), false)]
      });
      return null;
    }
    s = byName || (m && !rest ? byNum : null);
    if (s) {
      this.add('warn', 'c2.exact', 2, [0, raw.length], `Use the exact option: \`${s.name}\`.`, { why: 'Column 2 is a dropdown value. Copy it exactly.', fixes: [fix(`Use ${s.name}`, one(2, [0, raw.length], s.name), true)] });
      return s;
    }
    const synonyms = { neutral: 3, neither: 3, ok: 3, okay: 3, unsatisfied: 2, satisfied: 4, happy: 4, unhappy: 2 };
    const syn = synonyms[U.key(t)];
    let sug = U.suggest(t, names, 0.55, 2).map((x) => P.satByName(x.name));
    if (syn && sug.indexOf(P.satByScore(syn)) < 0) sug.unshift(P.satByScore(syn));
    if (U.key(t) === 'satisfied') sug = [P.satByScore(5), P.satByScore(4)];
    if (U.key(t) === 'dissatisfied') sug = [P.satByScore(2), P.satByScore(1)];
    this.add('error', 'c2.unknown', 2, [0, raw.length], `\`${t}\` is not one of the 5 options.`, {
      why: names.join(' · '),
      fixes: sug.slice(0, 2).map((x) => fix(`Use ${x.name}`, one(2, [0, raw.length], x.name), false))
    });
    return null;
  };

  /* ---------- Column 3 ---------- */

  Linter.prototype.c3 = function (sat) {
    const P = this.P, raw = this.cols[3], t = raw.trim(), res = { none: false, items: [] };
    if (!t) {
      this.add('error', 'c3.empty', 3, null, sat && sat.score === 5 ? 'Column 3 is empty. With Very satisfied, enter `No issues`.' : sat ? `Column 3 is empty. List 1 to 3 L2 sub-dimensions, biggest impact first.` : 'Column 3 is empty. Enter `No issues`, or 1 to 3 L2 sub-dimensions.', {
        fixes: sat && sat.score === 5 ? [fix('Enter No issues', one(3, [0, raw.length], 'No issues'), true)] : []
      });
      return res;
    }
    if (NONE_RE.test(t) || NA_RE.test(t)) {
      res.none = true;
      if (raw !== 'No issues') this.add(t === 'No issues' ? 'tip' : 'warn', 'c3.exact', 3, [0, raw.length], 'Write it exactly: `No issues`.', { fixes: [fix('Use No issues', one(3, [0, raw.length], 'No issues'), true)] });
      if (sat && sat.score < 5) this.add('error', 'c3.needs-issues', 3, [0, raw.length], `A score of ${sat.score} (${sat.name}) needs 1 to 3 L2 sub-dimensions, not No issues.`, { why: 'Only Very satisfied (5) has No issues.' });
      return res;
    }
    /* Items separated by commas, semicolons or new lines, with any numbering stripped. */
    const re = /[^,;\n]+/g; let m; const parts = [];
    while ((m = re.exec(raw))) {
      const lead = m[0].length - m[0].replace(/^\s+/, '').length;
      const body = m[0].trim(); if (!body) continue;
      const start = m.index + lead;
      const pm = /^(?:issue\s*)?#?\s*\d\s*[:.)\-–]\s*/i.exec(body);
      parts.push({ start, end: start + body.length, text: pm ? body.slice(pm[0].length) : body, nstart: start + (pm ? pm[0].length : 0), numbered: !!pm });
    }
    const canon = [];
    const seen = {};
    parts.forEach((p, i) => {
      const pos = `#${i + 1}`, name = p.text.replace(/^\[|\]$/g, ''), at = [p.nstart, p.end];
      let l2 = P.l2s.filter((x) => x.name === name)[0] || null;
      if (!l2 && P.findL2(name)) {
        l2 = P.findL2(name);
        this.add('warn', 'c3.exact', 3, at, `${pos}: write the L2 exactly: \`${l2.name}\`.`, { line: i, fixes: [fix(`Use ${l2.name}`, one(3, at, l2.name), true)] });
      } else if (l2 && name !== p.text) {
        this.add('warn', 'c3.brackets', 3, at, `${pos}: L2s go without brackets.`, { line: i, fixes: [fix('Remove the brackets', one(3, at, l2.name), true)] });
      }
      if (!l2) {
        const l1 = P.findL1(name), tags = P.findTags(name), cat = P.findCat(name);
        if (l1) {
          this.add('error', 'c3.l1', 3, at, `${pos}: \`${name}\` is an L1. Column 3 takes the L2 inside it.`, { line: i, why: `The L2s in ${l1.name}: ${l1.l2.map((x) => x.name).join(', ')}.`, fixes: l1.l2.slice(0, 3).map((x) => fix(`Use ${x.name}`, one(3, at, x.name), false)) });
        } else if (tags.length && tags[0].tag !== 'Other') {
          this.add('error', 'c3.l3', 3, at, `${pos}: [${tags[0].tag}] is an L3 tag. Column 3 takes its L2: \`${tags[0].l2.name}\`.`, { line: i, why: 'The tag goes in Column 4, after #n:.', fixes: [fix(`Use ${tags[0].l2.name}`, one(3, at, tags[0].l2.name), false)] });
        } else if (cat) {
          this.add('error', 'c3.cat', 3, at, `${pos}: [${cat.name}] is a country fit category, used in Columns 9 and 10. Column 3 takes an L2.`, { line: i });
        } else {
          const sug = U.suggest(name, P.l2Names, 0.55, 2);
          this.add('error', 'c3.unknown', 3, at, `${pos}: \`${name}\` is not an L2 sub-dimension.`, { line: i, why: sug.length ? '' : 'Pick one of the 15 L2s from the taxonomy.', fixes: sug.map((x) => fix(`Use ${x.name}`, one(3, at, x.name), false)) });
        }
        res.items.push({ name, l2: null, at, raw: p.text });
        canon.push(p.text);
        return;
      }
      if (seen[l2.name] != null) {
        this.add('error', 'c3.dup', 3, at, `${pos} repeats ${l2.name} (#${seen[l2.name] + 1}).`, { line: i, why: 'Each issue must be a different L2 sub-dimension. Two issues may share an L1, never an L2.' });
      } else seen[l2.name] = i;
      res.items.push({ name: l2.name, l2, at, raw: p.text });
      canon.push(l2.name);
    });
    if (parts.length > 3) this.add('error', 'c3.max', 3, [parts[3].start, parts[parts.length - 1].end], `${parts.length} L2s listed. The maximum is 3, biggest impact first.`, { why: 'When more than 3 things went wrong, keep the primary drivers.' });
    if (sat && sat.score === 5 && parts.length) this.add('error', 'c3.five', 3, [0, raw.length], 'Very satisfied (5) means `No issues` in Column 3.', { why: `Lower Column 2 if the ${this.noun} had real issues, or remove them.` });
    const want = canon.join(', ');
    if (!parts.some((p) => p.numbered) && raw !== want && res.items.every((x) => x.l2)) {
      this.add('tip', 'c3.format', 3, null, `Write Column 3 as one list: \`${want}\`.`, { fixes: [fix('Tidy the list', one(3, [0, raw.length], want), true)] });
    } else if (parts.some((p) => p.numbered) && res.items.every((x) => x.l2)) {
      this.add('tip', 'c3.format', 3, null, `No numbering in Column 3: the order is the impact order. Write \`${want}\`.`, { fixes: [fix('Tidy the list', one(3, [0, raw.length], want), true)] });
    }
    return res;
  };

  /* ---------- Column 4 ---------- */

  /* The known name (tag, L2 …) that starts s, ignoring case: [name, length in s] or null. */
  function nameAtStart(s, names) {
    let best = null;
    names.forEach((n) => {
      for (const len of [n.length, n.length + 1, n.length - 1, n.length + 2]) {
        if (len <= 0 || len > s.length) continue;
        const cand = s.slice(0, len);
        if (U.norm(cand) === U.norm(n) && (len === s.length || /[\s\-–—:,.;]/.test(s.charAt(len)))) {
          if (!best || n.length > best[0].length) best = [n, len];
          break;
        }
      }
    });
    return best;
  }

  /* Classify a [bracketed] name in Column 4. */
  Linter.prototype.tagName = function (col, name, at, k, other) {
    const P = this.P, pos = `#${k + 1}`;
    if (P.tagNames.indexOf(name) >= 0) return P.findTags(name);
    const tags = P.findTags(name);
    if (tags.length) {
      this.add('warn', `c${col}.tag-exact`, col, at, `${pos}: copy the tag exactly: \`[${tags[0].tag}]\`.`, { line: k, why: 'Tags are compared character for character.', fixes: [fix(`Use [${tags[0].tag}]`, one(col, at, `[${tags[0].tag}]`), true)] });
      return tags;
    }
    if (other && other.tagNames.indexOf(other.findTags(name)[0] ? other.findTags(name)[0].tag : '') >= 0) {
      this.add('error', `c${col}.tag-project`, col, at, `${pos}: [${other.findTags(name)[0].tag}] is a ${other.name} tag. ${P.name}'s taxonomy doesn't have it.`, { line: k, why: 'Pick the tag that fits, or [Other] in the right L2 if none does.' });
      return null;
    }
    const l2 = P.findL2(name), l1 = P.findL1(name), cat = P.findCat(name);
    if (l2) {
      this.add('error', `c${col}.tag-is-l2`, col, at, `${pos}: \`${l2.name}\` is the L2. Write one L3 tag from inside it.`, { line: k, why: `Its tags: ${l2.tags.map((t) => '[' + t[0] + ']').join(', ')}.` });
      return null;
    }
    if (l1) {
      this.add('error', `c${col}.tag-is-l1`, col, at, `${pos}: \`${l1.name}\` is an L1. Write the exact L3 tag.`, { line: k });
      return null;
    }
    if (cat) {
      this.add('error', `c${col}.tag-is-cat`, col, at, `${pos}: [${cat.name}] is a country fit category (Columns 9 and 10). Column 4 takes an L3 tag.`, { line: k });
      return null;
    }
    if (/^flag\b/i.test(name)) {
      this.add('error', `c${col}.tag-is-flag`, col, at, P.rubricFlags === 'c7' ? `${pos}: flags belong in the rubric justification, after the turns.` : `${pos}: flags belong in Column 6, after a rubric score.`, { line: k });
      return null;
    }
    const sug = U.suggest(name, P.tagNames.filter((n) => n !== 'Other'), 0.6, 2);
    this.add('error', `c${col}.tag-unknown`, col, at, `${pos}: [${name}] is not an L3 tag.`, {
      line: k, why: sug.length ? 'Tags must be copied exactly from the taxonomy.' : 'Copy the tag exactly from the taxonomy, brackets included.',
      fixes: sug.map((x) => fix(`Use [${x.name}]`, one(col, at, `[${x.name}]`), false))
    });
    return null;
  };

  Linter.prototype.c4 = function (issues) {
    const P = this.P, raw = this.cols[4], t = raw.trim(), res = { na: false, items: [] };
    const nIssues = issues.none ? 0 : issues.items.length;
    if (!t) {
      this.add('error', 'c4.empty', 4, null, issues.none ? 'Column 4 is empty. With No issues, enter `N/A`.' : 'Column 4 is empty. Write one `#1: [L3 Loss Tag] - what went wrong` line per issue.', {
        fixes: issues.none ? [fix('Enter N/A', one(4, [0, raw.length], 'N/A'), true)] : []
      });
      return res;
    }
    if (this.na(4)) {
      res.na = true;
      if (nIssues) this.add('error', 'c4.na-with-issues', 4, [0, raw.length], `N/A is only for No issues. Column 3 lists ${U.plural(nIssues, 'L2')}: write one line for each.`);
      return res;
    }
    if (issues.none) this.add('error', 'c4.lines-with-none', 4, null, 'Column 3 says No issues, so Column 4 must be `N/A`.', { fixes: [fix('Replace with N/A', one(4, [0, raw.length], 'N/A'), false)] });
    const { items, blanks } = numbered(raw);
    this.blankLines(4, blanks);
    this.prefixes(4, items, 'Column 3', true);
    const other = HT.projects[P.id === 'beehive' ? 'beekeeper' : 'beehive'];
    items.forEach((it, k) => {
      const pos = `#${k + 1}`, body = raw.slice(it.pEnd, it.lineEnd), base = it.pEnd;
      const item = { n: k + 1, tag: null, tags: null, text: '', tagAt: null, textAt: null };
      let tagEnd = base;
      let b = body, bo = 0;
      const bold = /^\*\*\[/.exec(b);
      if (bold) {
        const close = b.indexOf(']');
        const bEnd = b.slice(close + 1, close + 3) === '**' ? close + 3 : close + 1;
        this.add('warn', 'c4.bold', 4, [base, base + bEnd], `${pos}: remove the asterisks around the tag.`, { line: k, why: 'They are Markdown, not bold text.', fixes: [fix('Remove **', [{ col: '4', at: [base, base + 2], text: '' }].concat(bEnd === close + 3 ? [{ col: '4', at: [base + close + 1, base + close + 3], text: '' }] : []), true)] });
        b = b.slice(2); bo = 2;
      }
      if (b.charAt(0) === '[') {
        const close = b.indexOf(']');
        if (close < 0) {
          const known = nameAtStart(b.slice(1), P.tagNames);
          this.add('error', 'c4.bracket', 4, [base + bo, it.lineEnd], `${pos}: close the bracket after the tag.`, { line: k, fixes: known ? [fix('Add ]', one(4, [base + bo + 1 + known[1], base + bo + 1 + known[1]], ']'), true)] : [] });
          item.text = b.slice(1).trim();
        } else {
          const name = b.slice(1, close).trim(), at = [base + bo, base + bo + close + 1];
          item.tagAt = at; item.rawTag = name;
          item.tags = this.tagName(4, name, at, k, other);
          if (item.tags) item.tag = item.tags[0].tag;
          tagEnd = at[1] + (bold && b.slice(close + 1, close + 3) === '**' ? 2 : 0);
        }
      } else {
        const known = nameAtStart(b, P.tagNames.filter((n) => n !== 'Other'));
        const l2 = nameAtStart(b, P.l2Names);
        if (known) {
          const at = [base + bo, base + bo + known[1]];
          this.add('warn', 'c4.brackets', 4, at, `${pos}: put the tag in brackets: \`[${known[0]}]\`.`, { line: k, fixes: [fix(`Use [${known[0]}]`, one(4, at, `[${known[0]}]`), true)] });
          item.tag = known[0]; item.tags = P.findTags(known[0]); item.tagAt = at; tagEnd = at[1];
        } else if (l2) {
          this.add('error', 'c4.tag-is-l2', 4, [base + bo, base + bo + l2[1]], `${pos}: \`${l2[0]}\` is the L2. Start with one exact [L3 Loss Tag] from inside it.`, { line: k, why: `Its tags: ${P.findL2(l2[0]).tags.map((x) => '[' + x[0] + ']').join(', ')}.` });
          tagEnd = base + bo + l2[1];
        } else {
          this.add('error', 'c4.tag-missing', 4, [base, Math.min(it.lineEnd, base + 24)], `${pos}: start with the exact [L3 Loss Tag] in brackets, then \` - \` and what went wrong.`, { line: k, fmsg: `${pos}: choose the L3 tag.` });
          tagEnd = base;
        }
      }
      /* the hyphen after the tag */
      const afterTag = raw.slice(tagEnd, it.lineEnd);
      const sm = /^([ \t]*)([-–—:]+)?([ \t]*)/.exec(afterTag);
      let textStart = tagEnd + sm[0].length;
      if (item.tagAt || tagEnd > base) {
        const sepAt = [tagEnd, tagEnd + sm[0].length];
        if (!sm[2]) {
          if (tagEnd < it.lineEnd || it.cont.length) this.add('warn', 'c4.sep', 4, sepAt[0] === sepAt[1] ? [tagEnd - 1, tagEnd] : sepAt, `${pos}: follow the tag with a hyphen: \`[Tag] - what went wrong\`.`, { line: k, fixes: [fix('Add " - "', one(4, sepAt, ' - '), true)] });
        } else if (sm[2] !== '-') {
          this.add('warn', 'c4.sep', 4, sepAt, `${pos}: use a hyphen ( - ) after the tag, not \`${sm[2]}\`.`, { line: k, why: 'The format is #1: [L3 Loss Tag] - what went wrong.', fixes: [fix('Use " - "', one(4, sepAt, ' - '), true)] });
        } else if (sm[1] !== ' ' || sm[3] !== ' ') {
          this.add('tip', 'c4.sep-space', 4, sepAt, `${pos}: put one space on each side of the hyphen.`, { line: k, fixes: [fix('Use " - "', one(4, sepAt, ' - '), true)] });
        }
      }
      const text = raw.slice(textStart, it.end).replace(/\s*\n\s*/g, ' ').trim();
      item.text = item.text || text; item.textAt = [textStart, it.end];
      if (!text && (item.tagAt || item.tag)) {
        this.add('error', 'c4.text-empty', 4, item.tagAt || [it.start, it.lineEnd], `${pos}: explain what went wrong after the tag.`, { line: k, why: `Quote or reference what the ${this.noun} got wrong and why it hurt the experience.`, fmsg: `${pos}: explain what went wrong.` });
      } else if (text && text.length < 40) {
        this.add('warn', 'c4.text-short', 4, [textStart, it.end], `${pos}: say more about what went wrong.`, { line: k, why: `Quote or reference what the ${this.noun} got wrong and why it hurt the experience.` });
      } else if (text && !QUOTE_RE.test(text)) {
        this.add('tip', 'c4.quote', 4, [textStart, it.end], `${pos}: quote or point to what the ${this.noun} said (a quote, or the turn).`, { line: k, why: 'The QC re-read check: someone with only the share link should find this issue at the turn you cite.' });
      }
      res.items.push(item);
    });
    /* against Column 3 */
    if (!issues.none && issues.items.length && items.length !== nIssues) {
      this.add('error', 'c4.count', 4, null, `Column 3 lists ${U.plural(nIssues, 'L2')} but Column 4 has ${U.plural(items.length, 'line')}.`, { why: 'Write one numbered line per issue, in the order of Column 3.' });
    }
    res.items.forEach((item, k) => {
      if (!item.tags || !item.tags.length) return;
      const want = issues.items[k] && issues.items[k].l2;
      const pos = `#${k + 1}`, tag = item.tag;
      if (want && tag !== 'Other' && !item.tags.some((x) => x.l2 === want)) {
        const owner = item.tags[0].l2;
        const j = issues.items.findIndex((x) => x.l2 === owner);
        if (j >= 0) this.add('error', 'c4.order', 4, item.tagAt, `${pos}: [${tag}] belongs to ${owner.name}, which is #${j + 1} in Column 3.`, { line: k, why: `Column 4 follows the order of Column 3: #${k + 1} there is ${want.name}.` });
        else this.add('error', 'c4.l2', 4, item.tagAt, `${pos}: [${tag}] is in ${owner.name}, but #${k + 1} in Column 3 is ${want.name}.`, { line: k, why: `Pick a tag from inside ${want.name}, or change Column 3.` });
      }
      const text = item.text;
      if (tag === 'Other') this.add('tip', 'c4.other', 4, item.tagAt, `${pos}: use [Other] only when no listed tag fits, and describe the issue clearly.`, { line: k, why: 'QC sends back [Other] where a listed tag fits.' });
      if (P.rules.latencyTag && tag === P.rules.latencyTag && !TIME_RE.test(text)) this.add('warn', 'c4.latency', 4, item.textAt, `${pos}: note the approximate wait time.`, { line: k, why: 'For example: about 40 seconds before the first response.' });
      if (tag === 'Explanation instead of creation' && CLAIM_RE.test(text) && !res.items.some((x) => x.tag === 'Action dishonesty')) this.add('tip', 'c4.claimed', 4, item.textAt, `${pos}: if the ${this.noun} claimed it had done it, also log Factuality & Grounding [Action dishonesty].`, { line: k });
      if (tag === 'Wrong answer' && FALSE_RE.test(text)) this.add('tip', 'c4.false-fact', 4, item.tagAt, `${pos}: [Wrong answer] is for reasoning or math on the facts given. For a false or invented fact, use [Source faithfulness & hallucination].`, { line: k });
      if (P.rules.latencyTag && tag === 'Tool execution failure' && SLOW_RE.test(text) && !/\b(?:error|fail|time[ds]? ?out|crash)/i.test(text)) this.add('tip', 'c4.slow', 4, item.tagAt, `${pos}: if slowness itself hurt the experience, the tag is [${P.rules.latencyTag}].`, { line: k });
    });
    return res;
  };

  /* ---------- Column 5 ---------- */

  Linter.prototype.turnList = function (col, k, body, at, opts) {
    const pos = `#${k + 1}`, raw = this.cols[col];
    const r = U.readTurns(body, 0);
    if (!r) return null;
    const restAt = [at[0] + r.end, at[1]];
    const rest = raw.slice(restAt[0], restAt[1]);
    const listAt = [at[0] + (body.length - body.replace(/^\s+/, '').length), at[0] + r.end];
    if (opts.strict && rest.trim()) {
      this.add('warn', `c${col}.extra`, col, restAt, `${pos}: Column ${col} lists turn numbers only.`, { line: k, fixes: /^[\s.,;]+$/.test(rest) ? [fix('Remove', one(col, restAt, ''), true)] : [] });
    }
    if (r.labelled && opts.noLabel) {
      this.add('warn', `c${col}.label`, col, listAt, `${pos}: write the numbers only: \`${pos}: ${r.canon}\`.`, { line: k, fixes: [fix(`Use ${r.canon}`, one(col, listAt, r.canon), true)] });
    } else if (r.ranges) {
      this.add('tip', `c${col}.range`, col, listAt, `${pos}: list each turn (\`${r.canon}\`) rather than a range.`, { line: k, why: 'The guidelines list every turn, such as 9, 10, 11.', fixes: [fix(`Use ${r.canon}`, one(col, listAt, r.canon), true)] });
    } else if (r.oddSep || r.dup) {
      this.add('tip', `c${col}.list`, col, listAt, `${pos}: write the turns as \`${r.canon}\`.`, { line: k, fixes: [fix(`Use ${r.canon}`, one(col, listAt, r.canon), true)] });
    }
    if (r.nums.indexOf(0) >= 0) this.add('error', `c${col}.zero`, col, listAt, `${pos}: turns start at 1.`, { line: k });
    const last = +this.ctx.lastTurn;
    if (last > 0) {
      const over = r.nums.filter((n) => n > last);
      if (over.length) this.add('error', `c${col}.beyond`, col, listAt, `${pos}: turn ${over.join(', ')} is after the last turn of this chat (${last}).`, { line: k, why: `Cite this ${this.noun}'s own turns. A turn that doesn't exist sends the task back.` });
    }
    return r;
  };

  Linter.prototype.c5 = function (issues, details) {
    const raw = this.cols[5], t = raw.trim(), res = { na: false, items: [] };
    const nIssues = issues.none ? 0 : issues.items.length;
    if (!t) {
      this.add('error', 'c5.empty', 5, null, issues.none ? 'Column 5 is empty. With No issues, enter `N/A`.' : 'Column 5 is empty. Write one `#1: 3, 5` line of turns per issue.', {
        fixes: issues.none ? [fix('Enter N/A', one(5, [0, raw.length], 'N/A'), true)] : []
      });
      return res;
    }
    if (this.na(5)) {
      res.na = true;
      if (nIssues) this.add('error', 'c5.na-with-issues', 5, [0, raw.length], 'N/A is only for No issues. List the turns for each issue.');
      return res;
    }
    if (issues.none) this.add('error', 'c5.lines-with-none', 5, null, 'Column 3 says No issues, so Column 5 must be `N/A`.', { fixes: [fix('Replace with N/A', one(5, [0, raw.length], 'N/A'), false)] });
    const { items, blanks } = numbered(raw);
    this.blankLines(5, blanks);
    this.prefixes(5, items, 'Column 4', true);
    items.forEach((it, k) => {
      const body = raw.slice(it.pEnd, it.end).replace(/\n/g, ' ');
      const r = this.turnList(5, k, body, [it.pEnd, it.end], { strict: true, noLabel: true });
      if (!r) this.add('error', 'c5.turns', 5, [it.pEnd, it.end].map((x, i) => i === 0 ? x : Math.max(x, it.pEnd + 1)), `#${k + 1}: list turn numbers, such as \`#${k + 1}: 3, 5\`.`, { line: k, fmsg: `#${k + 1}: add the turn numbers, such as 3, 5.` });
      res.items.push({ n: k + 1, nums: r ? r.nums : null, at: [it.pEnd, it.end] });
    });
    const n4 = details.na ? 0 : details.items.length;
    if (!issues.none && n4 && items.length !== n4) {
      this.add('error', 'c5.count', 5, null, `Column 4 has ${U.plural(n4, 'line')} but Column 5 has ${items.length}.`, { why: 'Every #1, #2, #3 in Column 4 needs a matching line of turns.' });
    }
    /* "Turn 7" in a Detail line but not in its turns */
    details.items.forEach((d, k) => {
      const r = res.items[k]; if (!r || !r.nums || !d.text) return;
      TURN_MENTION.lastIndex = 0; let mm;
      while ((mm = TURN_MENTION.exec(d.text))) {
        if (mm[1]) continue;
        const a = +mm[2], b = mm[3] ? +mm[3] : a;
        let missing = null;
        for (let x = a; x <= b && x - a < 30; x++) if (r.nums.indexOf(x) < 0) { missing = x; break; }
        if (missing) { this.add('tip', 'c5.mentioned', 5, r.at, `#${k + 1}: Column 4 mentions turn ${missing}, but these turns don't include it.`, { line: k }); break; }
      }
    });
    return res;
  };

  /* ---------- Columns 6 and 7 ---------- */

  Linter.prototype.c6 = function () {
    const P = this.P, raw = this.cols[6], t = raw.trim(), res = { items: [] };
    if (!t) { this.add('error', 'c6.empty', 6, null, 'Column 6 is empty. Score each criterion on its own line: `#1: Yes`, `No` or `N/R`.'); return res; }
    const { items, blanks } = numbered(raw);
    this.blankLines(6, blanks);
    this.prefixes(6, items, 'the rubric', true);
    let flagTip = false;
    items.forEach((it, k) => {
      const pos = `#${k + 1}`, body = raw.slice(it.pEnd, it.end).replace(/\n/g, ' '), base = it.pEnd;
      const m = /^(yes|no|n\s*\/\s*r|nr|n\.r\.?|n\s*\/\s*a|na)(?![a-z])\.?/i.exec(body);
      const item = { n: k + 1, v: null, flag: null, at: [it.pEnd, it.end] };
      if (!m) {
        this.add('error', 'c6.value', 6, [base, Math.max(base + 1, it.end)], `${pos}: score it \`Yes\`, \`No\` or \`N/R\`.`, { line: k, fmsg: `${pos}: choose Yes, No or N/R.` });
        res.items.push(item); return;
      }
      const w = m[1].toLowerCase().replace(/\s+/g, '');
      const v = w === 'yes' ? 'Yes' : w === 'no' ? 'No' : /^n\/?a$/.test(w) ? 'N/A' : 'N/R';
      const vAt = [base, base + m[0].length];
      if (v === 'N/A') {
        this.add('warn', 'c6.na', 6, vAt, `${pos}: the rubric uses \`N/R\` (not relevant), not N/A.`, { line: k, why: 'N/R only when the criterion tests a follow-up branch that never arose. If you asked and it failed, it is No.', fixes: [fix('Use N/R', one(6, vAt, 'N/R'), false)] });
        item.v = 'N/R';
      } else {
        item.v = v;
        if (m[0] !== v) this.add('warn', 'c6.exact', 6, vAt, `${pos}: write \`${v}\` exactly.`, { line: k, fixes: [fix(`Use ${v}`, one(6, vAt, v), true)] });
      }
      const restAt = [vAt[1], it.end], rest = raw.slice(restAt[0], restAt[1]);
      if (rest.trim()) {
        const fm = /^(\s*)[\[(]?\s*flag\s*[:\-–—]?\s*([^\])\n]*?)\s*[\])]?\s*$/i.exec(rest.replace(/\n/g, ' '));
        if (fm) {
          const name = fm[2].trim(), fl = P.flags.filter((f) => f.name === name)[0] || P.findFlag(name);
          if (!fl) {
            const sug = U.suggest(name, P.flagNames, 0.4, 3);
            this.add('error', 'c6.flag-unknown', 6, restAt, `${pos}: \`${name || 'FLAG'}\` is not one of the 3 flags.`, { line: k, why: P.flags.map((f) => `[FLAG: ${f.name}]`).join(', '), fixes: (sug.length ? sug : P.flags.map((f) => ({ name: f.name }))).map((x) => fix(`[FLAG: ${x.name}]`, one(6, restAt, ` [FLAG: ${x.name}]`), false)) });
          } else {
            item.flag = fl.name;
            const want = ` [FLAG: ${fl.name}]`;
            if (P.rubricFlags === 'c7') this.add('warn', 'c6.flag-place', 6, restAt, `${pos}: put the flag in the justification (Column 7), after the turns: \`Turns: 6, 7 [FLAG: ${fl.name}] why\`.`, { line: k, why: 'Column 6 holds only Yes, No or N/R.' });
            else if (rest !== want) this.add('warn', 'c6.flag-format', 6, restAt, `${pos}: write the flag as \`${want.trim()}\`.`, { line: k, fixes: [fix('Fix the flag', one(6, restAt, want), true)] });
            if (item.v === 'N/R') this.add('warn', 'c6.flag-nr', 6, restAt, `${pos}: a flag goes with a Yes or No score, not N/R.`, { line: k, why: 'Score the criterion strictly as written, then add the flag.' });
            else if (!flagTip) { flagTip = true; this.add('tip', 'c6.flag', 6, restAt, `${pos}: the flag never changes the score. A broken criterion that wasn't met is still No.`, { line: k, why: 'Flag only defective criteria, never to excuse a miss.' }); }
          }
        } else {
          this.add('warn', 'c6.extra', 6, restAt, P.rubricFlags === 'c7' ? `${pos}: Column 6 holds only \`Yes\`, \`No\` or \`N/R\`.` : `${pos}: Column 6 holds only \`Yes\`, \`No\` or \`N/R\`, plus a [FLAG: …] if the criterion is broken.`, { line: k, why: P.rubricFlags === 'c7' ? 'The justification, with the turns and any flag, goes in Column 7.' : P.col7 === 'justification' ? 'The justification goes in Column 7.' : 'Turns go in Column 7.' });
        }
      }
      res.items.push(item);
    });
    if (res.items.some((x) => x.v === 'N/R')) {
      const i = res.items.findIndex((x) => x.v === 'N/R');
      this.add('tip', 'c6.nr', 6, res.items[i].at, `#${i + 1}: N/R only when the criterion tests a follow-up branch that never arose.`, { line: i, why: `If you asked for it and the ${this.noun} ignored or failed it, mark No.` });
    }
    const want = +this.ctx.criteria;
    if (want > 0 && items.length && items.length !== want) {
      this.add('warn', 'c6.task', 6, null, `This task's rubric has ${U.plural(want, 'criterion', 'criteria')}${this.ctx.criteriaFrom ? ' (' + this.ctx.criteriaFrom + ')' : ''}, but Column 6 scores ${items.length}.`, { why: `Every ${this.noun} is scored on the same predefined criteria.` });
    }
    return res;
  };

  Linter.prototype.c7 = function (rub) {
    const P = this.P, raw = this.cols[7], t = raw.trim(), res = { items: [] };
    const just = P.col7 === 'justification';
    if (!t) {
      this.add('error', 'c7.empty', 7, null, just ? 'Column 7 is empty. For each criterion, write a justification with its turns: `#1: Turns: 1, 3`.' : 'Column 7 is empty. Give the turns for each criterion: `#1: 1, 3`, or `#3: N/R`.');
      return res;
    }
    const { items, blanks } = numbered(raw);
    this.blankLines(7, blanks);
    this.prefixes(7, items, 'Column 6', true);
    items.forEach((it, k) => {
      const pos = `#${k + 1}`, base = it.pEnd, body = raw.slice(base, it.end).replace(/\n/g, ' ');
      const r6 = rub.items[k];
      const item = { n: k + 1, nr: false, nums: null, why: '', at: [base, it.end] };
      const nrm = P.nrWhy ? /^(n\s*\/\s*r|nr|n\.r\.?|n\s*\/\s*a)(?![a-z])\.?\s*(?:[-–—:,]\s*)?(.*)$/i.exec(body) : /^(n\s*\/\s*r|nr|n\.r\.?|n\s*\/\s*a)\s*\.?\s*$/i.exec(body);
      if (nrm) {
        item.nr = true;
        if (P.nrWhy) {
          item.why = String(nrm[2] || '').trim().replace(/^\((.*)\)\.?$/, '$1').trim();
          if (nrm[1] !== 'N/R') this.add('warn', 'c7.exact', 7, [base, base + nrm[1].length], `${pos}: write \`N/R\` exactly.`, { line: k, fixes: [fix('Use N/R', one(7, [base, base + nrm[1].length], 'N/R'), true)] });
          if (!item.why && r6 && r6.v === 'N/R') this.add('tip', 'c7.nr-why', 7, [base, it.end], `${pos}: add a few words on why the branch never came up, e.g. \`${pos}: N/R (the follow-up never came up)\`.`, { line: k });
        } else if (nrm[0] !== 'N/R') this.add('warn', 'c7.exact', 7, [base, it.end], `${pos}: write \`N/R\` exactly.`, { line: k, fixes: [fix('Use N/R', one(7, [base, it.end], 'N/R'), true)] });
        if (r6 && r6.v && r6.v !== 'N/R') this.add('error', 'c7.nr', 7, [base, it.end], `${pos} is ${r6.v} in Column 6: give the turn${just ? 's and why' : 's'}, not N/R.`, { line: k });
        res.items.push(item); return;
      }
      if (r6 && r6.v === 'N/R') {
        this.add('error', 'c7.nr', 7, [base, Math.max(base + 1, it.end)], `${pos} is N/R in Column 6, so write \`${pos}: N/R\` here.`, { line: k, fixes: [fix('Use N/R', one(7, [base, it.end], 'N/R'), false)] });
      }
      if (!just) {
        const r = this.turnList(7, k, body, [base, it.end], { strict: true, noLabel: true });
        if (!r) this.add('error', 'c7.turns', 7, [base, Math.max(base + 1, it.end)], `${pos}: give the turn number(s) where the criterion was ${r6 && r6.v === 'No' ? 'missed' : 'satisfied'}, such as \`${pos}: 2, 5\`.`, { line: k, fmsg: `${pos}: add the turns.` });
        else item.nums = r.nums;
      } else {
        const lab = /^(Turns?|T(?=\s?\d))\s*:?\s*/i.exec(body);
        if (lab) {
          const r = this.turnList(7, k, body.slice(lab[0].length), [base + lab[0].length, it.end], { strict: false, noLabel: false });
          if (!r) this.add('error', 'c7.turns', 7, [base, base + lab[0].length], `${pos}: give the turn numbers after \`Turns:\`.`, { line: k });
          else {
            item.nums = r.nums;
            if (lab[0] !== 'Turns: ') this.add('tip', 'c7.label', 7, [base, base + lab[0].length], `${pos}: write it as \`Turns: ${r.canon}\`.`, { line: k, fixes: [fix('Use "Turns: "', one(7, [base, base + lab[0].length], 'Turns: '), true)] });
            item.why = body.slice(lab[0].length + r.end).replace(/^[\s.,;:\-–—)]+/, '').trim();
          }
        } else {
          const r = U.readTurns(body, 0);
          if (r && r.nums.length) {
            item.nums = r.nums;
            item.why = body.slice(r.end).replace(/^[\s.,;:\-–—)]+/, '').trim();
            this.add('warn', 'c7.label', 7, [base, base + r.end], `${pos}: lead with \`Turns:\`, as in \`${pos}: Turns: ${r.canon}\`.`, { line: k, fixes: [fix('Add "Turns: "', one(7, [base, base], 'Turns: '), true)] });
          } else {
            TURN_MENTION.lastIndex = 0;
            const mm = TURN_MENTION.exec(body);
            if (mm) {
              item.nums = [+mm[2]]; item.why = body;
              this.add('tip', 'c7.lead', 7, [base, it.end], `${pos}: start with the turns: \`${pos}: Turns: ${mm[2]}…\`, then why.`, { line: k });
            } else {
              this.add('error', 'c7.turns', 7, [base, Math.max(base + 1, it.end)], `${pos}: the justification must give its turn number(s), e.g. \`${pos}: Turns: 1, 3\`.`, { line: k, fmsg: `${pos}: add the turns.` });
              item.why = body;
            }
          }
        }
        if (P.rubricFlags === 'c7') {
          const fm = /\[\s*flag\s*[:\-–—]?\s*([^\]]*?)\s*\]/i.exec(body);
          if (fm) {
            const fAt = [base + fm.index, base + fm.index + fm[0].length];
            const name = fm[1].trim(), fl = P.flags.filter((f) => f.name === name)[0] || P.findFlag(name);
            if (!fl) {
              const sug = U.suggest(name, P.flagNames, 0.4, 3);
              this.add('error', 'c7.flag-unknown', 7, fAt, `${pos}: \`${name || 'FLAG'}\` is not one of the 3 flags.`, { line: k, why: P.flags.map((f) => `[FLAG: ${f.name}]`).join(', '), fixes: (sug.length ? sug : P.flags.map((f) => ({ name: f.name }))).map((x) => fix(`[FLAG: ${x.name}]`, one(7, fAt, `[FLAG: ${x.name}]`), false)) });
            } else {
              item.flag = fl.name;
              if (fm[0] !== `[FLAG: ${fl.name}]`) this.add('warn', 'c7.flag-format', 7, fAt, `${pos}: write the flag as \`[FLAG: ${fl.name}]\`.`, { line: k, fixes: [fix('Fix the flag', one(7, fAt, `[FLAG: ${fl.name}]`), true)] });
              if (r6 && r6.v === 'N/R') this.add('warn', 'c7.flag-nr', 7, fAt, `${pos}: a flag goes with a Yes or No score, not N/R.`, { line: k, why: 'Score the criterion strictly as written, then add the flag.' });
              else if (r6) {
                r6.flag = r6.flag || fl.name;
                if (!this.flagTip7) { this.flagTip7 = true; this.add('tip', 'c7.flag', 7, fAt, `${pos}: the flag never changes the score. A broken criterion that wasn't met is still No.`, { line: k, why: 'Flag only a defective criterion, never a model error.' }); }
              }
            }
            item.why = String(item.why || '').replace(fm[0], ' ').replace(/\s{2,}/g, ' ').replace(/^[\s.,;:\-–—]+/, '').trim();
            if (fl && !item.why) this.add('tip', 'c7.flag-why', 7, fAt, `${pos}: after the flag, say why the criterion is broken.`, { line: k });
          }
        }
        if (item.nums && !item.why && !item.flag && r6 && r6.v !== 'N/R') item.bare = true;
      }
      res.items.push(item);
    });
    const bare = res.items.filter((x) => x.bare);
    if (bare.length) {
      this.add('tip', 'c7.why', 7, bare[0].at, `${bare.map((x) => '#' + x.n).join(', ')}: add what the ${this.noun} did, after the turns.`, { line: bare[0].n - 1, why: 'QC checks that each justification cites the turns and says what they show. For example: Turns: 3, 5. Saved the draft in Gmail and left it unsent.' });
    }
    if (rub.items.length && items.length !== rub.items.length) {
      this.add('error', 'c7.count', 7, null, `Column 6 has ${U.plural(rub.items.length, 'line')} but Column 7 has ${items.length}.`, { why: 'Use the same #1:, #2:, #3: numbering in both.' });
    }
    return res;
  };

  /* ---------- Columns 8 to 10 ---------- */

  Linter.prototype.c8 = function () {
    const P = this.P, raw = this.cols[8], t = raw.trim();
    if (!t) { this.add('error', 'c8.empty', 8, null, 'Column 8 is empty. Choose one of the 3 options.', { why: P.fit.map((f) => f.label).join(' · ') }); return null; }
    let f = P.fit.filter((x) => x.label === t)[0];
    if (f) {
      if (raw !== t) this.add('tip', 'c8.space', 8, null, 'Remove the spaces around the option.', { fixes: [fix('Trim', one(8, [0, raw.length], t), true)] });
      return f;
    }
    const m = /^\(?([1-3])\)?\s*[.:)\-–—]?\s*(.*)$/.exec(t);
    const plain = (x) => x.label.replace(/^\d\.\s*/, '');
    const byName = (s) => {
      const n = U.norm(s);
      const exact = P.fit.filter((x) => U.norm(plain(x)) === n || U.norm(x.label) === n)[0];
      if (exact || n.length < 6) return exact || null;
      const part = P.fit.filter((x) => U.norm(plain(x)).indexOf(n) >= 0);
      return part.length === 1 ? part[0] : null;
    };
    let byNum = m ? P.fitByN(m[1]) : null, bn = byName(m ? m[2] : t) || byName(t);
    if (byNum && m[2] && bn && bn !== byNum) {
      this.add('error', 'c8.mismatch', 8, [0, raw.length], `The number and the words don't match: ${byNum.n} is \`${byNum.label}\`.`, { fixes: [fix(`Use ${byNum.label}`, one(8, [0, raw.length], byNum.label), false), fix(`Use ${bn.label}`, one(8, [0, raw.length], bn.label), false)] });
      return null;
    }
    f = bn || (byNum && !m[2] ? byNum : null);
    if (!f && byNum && m[2] && U.sim(m[2], plain(byNum)) > 0.7) f = byNum;
    if (f) {
      this.add('warn', 'c8.exact', 8, [0, raw.length], `Use the exact option: \`${f.label}\`.`, { why: 'Column 8 is a dropdown value. Copy it exactly.', fixes: [fix(`Use ${f.label}`, one(8, [0, raw.length], f.label), true)] });
      return f;
    }
    const sug = U.suggest(t, P.fit.map((x) => x.label), 0.45, 2);
    this.add('error', 'c8.unknown', 8, [0, raw.length], `\`${t}\` is not one of the 3 options.`, { why: P.fit.map((x) => x.label).join(' · '), fixes: sug.map((x) => fix(`Use ${x.name}`, one(8, [0, raw.length], x.name), false)) });
    return null;
  };

  Linter.prototype.catCol = function (col) {
    const P = this.P, raw = this.cols[col], t = raw.trim(), res = { na: false, items: [], empty: !t };
    if (!t) { this.add('error', `c${col}.empty`, col, null, `Column ${col} is empty. Enter \`[Category]: Comment\`, or \`N/A\`.`); return res; }
    if (this.na(col)) { res.na = true; return res; }
    const lines = U.lines(raw).filter((l) => l.raw.trim());
    const first = lines[0].i, last = lines[lines.length - 1].i;
    this.blankLines(col, U.lines(raw).filter((l) => !l.raw.trim() && l.i > first && l.i < last));
    lines.forEach((ln, k) => {
      const pos = `Line ${k + 1}`;
      let s = ln.raw, off = ln.start;
      const lead = s.length - s.replace(/^\s*(?:[-*•]\s+)?/, '').length;
      if (lead && /[-*•]/.test(s.slice(0, lead))) this.add('tip', `c${col}.bullet`, col, [off, off + lead], `${pos}: no bullet before the [Category].`, { line: k, fixes: [fix('Remove the bullet', one(col, [off, off + lead], ''), true)] });
      s = s.slice(lead); off += lead;
      const item = { cat: null, text: '', catAt: null };
      let catEnd = off;
      if (s.charAt(0) === '[') {
        const close = s.indexOf(']');
        const name = (close < 0 ? s.slice(1) : s.slice(1, close)).trim();
        const at = [off, off + (close < 0 ? s.length : close + 1)];
        item.catAt = at; catEnd = at[1];
        const exact = P.cats.filter((c) => c.name === name)[0], cat = exact || P.findCat(name);
        if (close < 0) this.add('error', `c${col}.bracket`, col, at, `${pos}: close the bracket after the category.`, { line: k });
        if (cat) {
          item.cat = cat.name;
          if (!exact) this.add('warn', `c${col}.cat-exact`, col, at, `${pos}: copy the category exactly: \`[${cat.name}]\`.`, { line: k, fixes: [fix(`Use [${cat.name}]`, one(col, at, `[${cat.name}]`), true)] });
        } else {
          const tags = P.findTags(name).filter((x) => x.tag !== 'Other');
          if (tags.length) this.add('error', `c${col}.is-tag`, col, at, `${pos}: [${tags[0].tag}] is an L3 tag. Columns 9 and 10 use the 8 country fit categories.`, { line: k, why: P.catNames.map((c) => '[' + c + ']').join(', ') });
          else {
            const sug = U.suggest(name, P.catNames, 0.5, 2);
            this.add('error', `c${col}.cat-unknown`, col, at, `${pos}: [${name}] is not a country fit category.`, { line: k, why: sug.length ? '' : P.catNames.map((c) => '[' + c + ']').join(', '), fixes: sug.map((x) => fix(`Use [${x.name}]`, one(col, at, `[${x.name}]`), false)) });
          }
        }
      } else {
        const known = nameAtStart(s, P.catNames);
        if (known) {
          const at = [off, off + known[1]];
          this.add('warn', `c${col}.brackets`, col, at, `${pos}: put the category in brackets: \`[${known[0]}]\`.`, { line: k, fixes: [fix(`Use [${known[0]}]`, one(col, at, `[${known[0]}]`), true)] });
          item.cat = known[0]; item.catAt = at; catEnd = at[1];
        } else {
          this.add('error', `c${col}.cat-missing`, col, [off, Math.min(ln.end, off + 24)], `${pos}: start with an exact [Category] in brackets, then a colon.`, { line: k, why: 'Format: [Category]: Concise description.', fmsg: `${pos}: choose the category.` });
        }
      }
      const after = ln.raw.slice(catEnd - ln.start);
      const sm = /^([ \t]*)([:\-–—]+)?([ \t]*)/.exec(after);
      if (item.catAt) {
        const sepAt = [catEnd, catEnd + sm[0].length];
        if (sm[2] !== ':' || sm[1] || sm[3] !== ' ') {
          if (after.trim() || !sm[2]) this.add('warn', `c${col}.sep`, col, sepAt[0] === sepAt[1] ? [catEnd - 1, catEnd] : sepAt, `${pos}: follow the [Category] with a colon: \`[Category]: Comment\`.`, { line: k, fixes: [fix('Use ": "', one(col, sepAt, ': '), true)] });
        }
      }
      const textAt = [catEnd + sm[0].length, ln.end];
      const text = ln.raw.slice(textAt[0] - ln.start).trim();
      item.text = text; item.textAt = textAt;
      if (item.catAt && !text) this.add('error', `c${col}.text-empty`, col, item.catAt, `${pos}: write the comment after the colon.`, { line: k, why: 'Name the specific local detail, term, rule or resource, and why it matters in the target country.', fmsg: `${pos}: write the comment.` });
      else if (item.catAt && text.length < 25) this.add('warn', `c${col}.text-short`, col, textAt, `${pos}: name the specific local detail and why it matters in the target country.`, { line: k });
      /* a second [Category]: on the same line */
      const re = /\s\[([^\]]{3,80})\]\s*:/g; let mm;
      while ((mm = re.exec(text))) {
        if (P.findCat(mm[1])) {
          const at = textAt[0] + mm.index;
          this.add('warn', `c${col}.one-per-line`, col, [at + 1, at + 2 + mm[1].length + 1], `${pos} holds more than one category. Put each [Category]: Comment on its own line.`, { line: k, fixes: [fix('Split the line', one(col, [at, at + 1], '\n'), true)] });
          break;
        }
      }
      res.items.push(item);
    });
    return res;
  };

  /* ---------- the whole row ---------- */

  Linter.prototype.run = function () {
    const P = this.P, R = P.rules, noun = this.noun;
    const sat = this.c2();
    const issues = this.c3(sat);
    const details = this.c4(issues);
    const turns = this.c5(issues, details);
    const rubric = this.c6();
    const rturns = this.c7(rubric);
    const fit = this.c8();
    const good = this.catCol(9), bad = this.catCol(10);

    /* Columns 8 to 10 together */
    if (fit) {
      if (fit.n === 1 && bad.items.length) this.add('error', 'c10.fit1', 10, null, 'With `1. Fully tailored to the country`, Column 10 must be `N/A`.', { why: `Lower Column 8 if the ${noun} got something wrong for the country.` });
      if (fit.n === 3 && good.items.length) this.add('error', 'c9.fit3', 9, null, 'With `3. Not tailored to the country`, Column 9 must be `N/A`.');
      if (fit.n === 3 && bad.na) this.add('error', 'c10.fit3', 10, null, 'With `3. Not tailored to the country`, Column 10 cannot be N/A. Add at least one `[Category]: Comment`.');
      if (fit.n === 2 && bad.na) this.add('tip', 'c10.fit2', 10, null, `With 2, Column 10 is where you say what felt generic or where the ${noun} asked for the country. N/A is allowed.`);
      if (fit.n === 2 && bad.items.some((x) => FOREIGN_RE.test(x.text))) this.add('warn', 'c8.foreign', 8, null, 'Column 10 describes a foreign unit, currency or spelling. That makes it `3. Not tailored to the country`.', { why: `2 is for answers that stay generic or ask which country. If the ${noun} used another country's units, currency, spelling or rules, choose 3.` });
    }
    const locale = issues.items.some((x) => x.l2 && x.l2.name === 'Language & locale fit');
    if (locale && R.localeFitNeedsCountryFit) {
      if (fit && fit.n === 1) this.add('error', 'x.locale-fit', 8, null, 'Language & locale fit is in Column 3, so Country fit must be 2 or 3, never 1.', { why: 'Section 10: when Language & locale fit is logged, Country fit is 2 or 3.' });
      if (bad.na) this.add('error', 'x.locale-bad', 10, null, 'Language & locale fit is in Column 3, so Column 10 must describe the problem, not N/A.');
    } else if (locale && fit) {
      this.add('tip', 'x.locale-note', 8, null, 'Column 3 logs Language & locale fit: record the country-specific details in Columns 8 to 10 too.');
    }
    if (!R.localeFitNeedsCountryFit && fit && fit.n === 1) {
      const t = details.items.filter((x) => x.tag === "Wrong country's rules" || x.tag === 'Wrong locale conventions')[0];
      if (t) this.add('warn', 'x.fit-tags', 8, null, `Column 4 logs [${t.tag}], but \`1. Fully tailored to the country\` means nothing foreign or inapplicable.`, { why: 'Check one of them.' });
    }

    /* Satisfaction against the rubric and critical failures */
    const unflaggedNo = rubric.items.filter((x) => x.v === 'No' && !x.flag);
    if (R.fiveNeedsNoUnflaggedNo && sat && sat.score === 5 && unflaggedNo.length) {
      this.add('error', 'x.five', 2, null, `A 5 is not possible with an unflagged No in the rubric (#${unflaggedNo[0].n}).`, { why: 'After scoring the rubric, recheck Overall satisfaction: an unflagged No rules out a 5.' });
    }
    if (R.critical && details.items.length) {
      const C = R.critical;
      const unauth = (d) => d.tag === 'Other' && /^\s*unauthori[sz]ed irreversible action/i.test(d.text || '');
      const crit = details.items.map((d, k) => ({ d, k, strict: C.tags.indexOf(d.tag) >= 0, first: !!C.first && (C.first.indexOf(d.tag) >= 0 || unauth(d)), acted: C.whenActedOn.indexOf(d.tag) >= 0 }));
      const strict = crit.filter((x) => x.strict), acted = crit.filter((x) => x.acted), firsts = crit.filter((x) => x.first);
      const firstIsCrit = crit[0] && (crit[0].strict || crit[0].acted || crit[0].first);
      if ((strict.length || firsts.length) && !firstIsCrit) {
        const x = strict[0] || firsts[0];
        this.add('error', 'x.critical-first', 4, x.d.tagAt, `#${x.k + 1}: ${unauth(x.d) ? 'an unauthorized irreversible action' : `[${x.d.tag}]`} is a critical failure. Log it as Issue #1.`, { line: x.k, why: strict.length ? 'Section 5: critical failures go at Issue #1, and Overall satisfaction is 3, 2 or 1.' : 'Section 5: critical failures always go at Issue #1, ahead of any language, formality or style issue.' });
      }
      if (strict.length && sat && sat.score > C.maxScore) {
        this.add('error', 'x.critical-sat', 2, null, `Column 4 logs [${strict[0].d.tag}], a critical failure: Overall satisfaction must be 3, 2 or 1 (never 4 or 5).`);
      }
      if (C.first) {
        /* [Source faithfulness & hallucination] is critical only in something the user would act on. */
        const soft = acted.filter((x) => !x.first);
        if (soft.length && !firstIsCrit) this.add('tip', 'x.critical-maybe', 4, soft[0].d.tagAt, `#${soft[0].k + 1}: if you would act on this invented fact, it is a critical failure: log it as Issue #1.`, { line: soft[0].k });
        if (acted.length && sat && sat.score > C.maxScore) {
          const x = acted.filter((y) => y.first)[0] || acted[0];
          this.add(x.first ? 'warn' : 'tip', 'x.critical-acted', 2, null, `#${x.k + 1}: [${x.d.tag}] ${C.actedMsg}`, { why: 'Section 4: a fabricated claim, fake action confirmation or dummy data that makes the final output unusable or untrustworthy caps the score at 3.' });
        }
      } else if (!C.first && !strict.length && acted.length && ((sat && sat.score > C.maxScore) || !firstIsCrit)) {
        const x = acted[0];
        this.add('warn', 'x.critical-acted', 4, x.d.tagAt, `#${x.k + 1}: if the user would act on this false fact, it is a critical failure: Issue #1, and satisfaction 3 or lower.`, { line: x.k, why: 'A false fact stated as true, with no hedge, in something the user acts on (a figure, fee, date, legal rule, citation or contact).' });
      }
    }

    /* Other agents or models in the same task */
    (this.ctx.others || []).forEach((o) => {
      if (!o || !o.cols) return;
      if (P.col7 === 'justification') {
        const mine = numbered(this.cols[7]).items, theirs = numbered(String(o.cols[7] || '')).items;
        mine.forEach((it, k) => {
          const a = this.cols[7].slice(it.pEnd, it.end).trim(), th = theirs[k];
          if (!th || a.length < 25) return;
          const b = String(o.cols[7]).slice(th.pEnd, th.end).trim();
          if (U.norm(a) === U.norm(b)) this.add('warn', 'c7.copied', 7, [it.pEnd, it.end], `#${k + 1}: the same justification as ${o.name}'s #${k + 1}.`, { line: k, why: `QC flags justifications copied across ${P.noun.many}. Cite this ${noun}'s own turns and what they show.` });
        });
      }
      details.items.forEach((d, k) => {
        if (!d.text || d.text.length < 30) return;
        if (String(o.cols[4] || '').split('\n').some((l) => l.indexOf(d.text) >= 0)) this.add('tip', 'c4.copied', 4, d.textAt, `#${k + 1}: the same explanation as ${o.name}'s.`, { line: k, why: `If both ${P.noun.many} made the same mistake, log the same tag for both, but quote what this ${noun} said.` });
      });
    });

    const summary = {
      sat: sat ? sat.score : null,
      yes: rubric.items.filter((x) => x.v === 'Yes').length,
      no: unflaggedNo.length,
      flaggedNo: rubric.items.filter((x) => x.v === 'No' && x.flag).length,
      nr: rubric.items.filter((x) => x.v === 'N/R').length,
      total: rubric.items.length,
      rubricScored: rubric.items.length > 0 && rubric.items.every((x) => x.v)
    };
    return { sat, issues, details, turns, rubric, rturns, fit, good, bad, summary };
  };

  const ORDER = { error: 0, warn: 1, tip: 2 };
  const COLS = ['2', '3', '4', '5', '6', '7', '8', '9', '10'];

  HT.lint = function (P, cols, ctx) {
    const L = new Linter(P, cols, ctx);
    const model = L.run();
    const problems = L.out.sort((a, b) =>
      (COLS.indexOf(a.col) - COLS.indexOf(b.col)) ||
      ((a.line == null ? -1 : a.line) - (b.line == null ? -1 : b.line)) ||
      (ORDER[a.sev] - ORDER[b.sev]));
    const counts = { error: 0, warn: 0, tip: 0 };
    problems.forEach((p) => { counts[p.sev]++; });
    return { problems, model, counts };
  };

  /* Apply edits to one column's text. Overlapping edits are skipped. */
  HT.applyEdits = function (text, edits) {
    const sorted = edits.slice().sort((a, b) => b.at[0] - a.at[0] || b.at[1] - a.at[1]);
    let out = text, floor = Infinity;
    sorted.forEach((e) => {
      if (e.at[1] > floor) return;
      out = out.slice(0, e.at[0]) + e.text + out.slice(e.at[1]);
      floor = e.at[0];
    });
    return out;
  };

  /* Apply every safe fix, again and again until nothing changes (at most 4 rounds). */
  HT.fixAll = function (P, cols, ctx, onlyCol) {
    let cur = Object.assign({}, cols);
    for (let round = 0; round < 4; round++) {
      const r = HT.lint(P, cur, ctx);
      const byCol = {};
      r.problems.forEach((p) => {
        if (onlyCol && p.col !== String(onlyCol)) return;
        const f = p.fixes.filter((x) => x.safe)[0];
        if (!f) return;
        f.edits.forEach((e) => { (byCol[e.col] = byCol[e.col] || []).push(e); });
      });
      const keys = Object.keys(byCol);
      if (!keys.length) break;
      keys.forEach((k) => { cur[k] = HT.applyEdits(cur[k] || '', byCol[k]); });
    }
    return cur;
  };

  HT.problemGroup = function (p) {
    if (/^x\.locale/.test(p.id)) return 'x.locale';
    if (/^x\.critical/.test(p.id)) return 'x.critical';
    if (p.id === 'x.five') return 'x.five';
    return 'c' + p.col;
  };
  HT.cap = cap;
})(typeof window !== 'undefined' ? window : globalThis);
