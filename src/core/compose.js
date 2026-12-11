/* Hive Tool · compose and read.
 *
 * The builders edit structured fields; compose.* turns them into the exact text of each
 * column, and compose.read() turns column text back into fields. The column text stays the
 * single source of truth, shared with the Row checker.
 */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util;
  const C = HT.compose = {};
  const oneLine = (s) => String(s || '').replace(/\s*\n+\s*/g, ' ').trim();

  /* "T3, 5-7" → "3, 5, 6, 7". Unreadable input is kept as typed, so the linter can point at it. */
  C.turns = function (raw) {
    const s = String(raw || '').trim();
    if (!s) return '';
    const r = U.readTurns(s.replace(/^turns?\s*:?\s*/i, ''), 0);
    if (r && !s.replace(/^turns?\s*:?\s*/i, '').slice(r.end).replace(/[\s.,;]/g, '')) return r.canon;
    return s;
  };

  /* Columns 2 to 5. slots: [{ l2, tag, text, turns }] in impact order; only slots with a tag count. */
  C.issues = function (P, score, slots) {
    const s = P.satByScore(score);
    const out = { 2: s ? s.name : '' };
    if (s && s.score === 5) { out[3] = 'No issues'; out[4] = 'N/A'; out[5] = 'N/A'; return out; }
    /* Unfinished slots are kept (an issue with text but no tag yet) so nothing typed is lost;
       the linter then says what is missing. */
    const used = (slots || []).filter((x) => x && (x.tag || oneLine(x.text) || String(x.turns || '').trim()));
    out[3] = used.filter((x) => x.l2).map((x) => x.l2).join(', ');
    out[4] = used.map((x, i) => `#${i + 1}: ` + (x.tag ? `[${x.tag}] - ` : '') + oneLine(x.text)).join('\n');
    out[5] = used.map((x, i) => `#${i + 1}: ${C.turns(x.turns)}`).join('\n');
    return out;
  };

  /* Columns 6 and 7. rows: [{ v: 'Yes'|'No'|'N/R', flag, turns, why }]. */
  C.rubric = function (P, rows) {
    const c6 = [], c7 = [], inC7 = P.rubricFlags === 'c7';
    (rows || []).forEach((r, i) => {
      const n = `#${i + 1}: `;
      c6.push(n + (r.v || '') + (!inC7 && r.flag && r.v !== 'N/R' ? ` [FLAG: ${r.flag}]` : ''));
      const why = oneLine(r.why).replace(/^[.\s]+/, '');
      if (r.v === 'N/R') { c7.push(n + 'N/R' + (P.nrWhy && why ? ` (${why.replace(/^\(|\)$/g, '')})` : '')); return; }
      const t = C.turns(r.turns);
      if (P.col7 === 'justification') {
        const flag = inC7 && r.flag ? ` [FLAG: ${r.flag}]` : '';
        const w = why ? why.charAt(0).toUpperCase() + why.slice(1) : '';
        c7.push(n + (t ? `Turns: ${t}` : '') + flag + (w ? (flag ? ' ' : t ? '. ' : '') + w : ''));
      } else c7.push(n + t);
    });
    return { 6: c6.join('\n'), 7: c7.join('\n') };
  };

  /* Columns 8 to 10. good/bad: { na, items: [{ cat, text }] }; only items with a category count. */
  C.fit = function (P, n, good, bad) {
    const f = P.fitByN(n), out = { 8: f ? f.label : '' };
    const col = (x, forceNA) => {
      if (forceNA || !x || x.na) return 'N/A';
      const items = (x.items || []).filter((it) => it.cat);
      return items.length ? items.map((it) => `[${it.cat}]: ${oneLine(it.text)}`).join('\n') : '';
    };
    out[9] = f && f.n === 3 ? 'N/A' : col(good);
    out[10] = f && f.n === 1 ? 'N/A' : col(bad);
    return out;
  };

  /* Column text → builder fields. */
  C.read = function (P, cols) {
    const r = HT.lint(P, cols, {}), m = r.model;
    const slots = [];
    const n = Math.max(m.issues.none ? 0 : m.issues.items.length, m.details.na ? 0 : m.details.items.length);
    for (let i = 0; i < n; i++) {
      const is = m.issues.items[i], d = m.details.items[i], t = m.turns.items[i];
      let tag = d && d.tag ? d.tag : null, l2 = is && is.l2 ? is.l2.name : null;
      if (tag && tag !== 'Other' && d.tags && d.tags[0] && (!l2 || !d.tags.some((x) => x.l2.name === l2))) l2 = d.tags[0].l2.name;
      slots.push({ l2, tag, rawTag: d && !d.tag ? (d.rawTag || '') : '', text: d ? d.text : '', turns: t && t.nums ? t.nums.join(', ') : (t ? String(cols[5] || '').slice(t.at[0], t.at[1]).trim() : '') });
    }
    const rubric = m.rubric.items.map((x, i) => {
      const j = m.rturns.items[i] || {};
      return { v: x.v || '', flag: x.flag || j.flag || '', turns: j.nums ? j.nums.join(', ') : '', why: j.why || '' };
    });
    const side = (x) => ({ na: !!x.na, items: (x.items || []).map((it) => ({ cat: it.cat || '', text: it.text || '' })) });
    return { sat: m.sat ? m.sat.score : null, slots, rubric, fit: m.fit ? m.fit.n : null, good: side(m.good), bad: side(m.bad), summary: m.summary };
  };
})(typeof window !== 'undefined' ? window : globalThis);
