/* Hive Tool · the Overview's illustrations.
   hero(): one step of a task being checked: a format slip is found, the Tag finder and the
   one-click fix appear, the row turns green, and every column passes. play() runs it one beat at a
   time, holds the end, then starts again. mini(kind): the small pictures in "How it works". */
(function (root) {
  'use strict';
  const HT = root.HiveTool, UI = HT.ui;
  const A = HT.art = {};
  const hex = (cx, cy, r) => {
    const p = [];
    for (let k = 0; k < 6; k++) { const a = Math.PI / 180 * (60 * k - 90); p.push((cx + r * Math.cos(a)).toFixed(1) + ',' + (cy + r * Math.sin(a)).toFixed(1)); }
    return `<polygon points="${p.join(' ')}"/>`;
  };
  const F = 'font-family="system-ui,-apple-system,Segoe UI,Roboto,sans-serif"';
  const T = (x, y, s, w, c, t, extra) => `<text x="${x}" y="${y}" font-size="${s}" font-weight="${w}" fill="${c}" ${F}${extra || ''}>${UI.esc(t)}</text>`;
  const ok = (x, y) => `<g class="ta-ok"><circle cx="${x}" cy="${y}" r="9" fill="#16A34A"/><path d="m${x - 4} ${y} 2.8 2.8 5-5.4" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const field = (y) => `<rect x="174" y="${y}" width="252" height="24" rx="7" fill="#fff" stroke="#E2D3AE"/>`;
  const row = (k, y, label, value) => `<g class="ta-step ta-r${k}">${T(176, y + 11, 9.5, 800, '#7C6B47', label)}${field(y + 17)}${value}${ok(410, y + 29)}</g>`;

  A.hero = () => {
    const comb = [[62, 60, 28], [110, 88, 28], [62, 116, 28], [540, 330, 28], [492, 358, 28], [540, 386, 28], [560, 56, 20], [36, 400, 20]].map((h) => hex(...h)).join('');
    const wave = Array.from({ length: 22 }, () => 'q1.5 2.6 3 0t3 0').join('');
    return `<svg class="ht-art" viewBox="0 0 600 440" role="img" aria-label="Hive Tool checking a row: a format slip is found, fixed in one click, and every column passes">
      <defs>
        <linearGradient id="ta-honey" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FCD34D"/><stop offset="1" stop-color="#F59E0B"/></linearGradient>
        <radialGradient id="ta-glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#F59E0B" stop-opacity=".32"/><stop offset="1" stop-color="#F59E0B" stop-opacity="0"/></radialGradient>
        <filter id="ta-shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="14" stdDeviation="14" flood-color="#000" flood-opacity=".3"/></filter>
        <filter id="ta-soft" x="-25%" y="-40%" width="150%" height="190%"><feDropShadow dx="0" dy="8" stdDeviation="9" flood-color="#000" flood-opacity=".22"/></filter>
      </defs>
      <ellipse class="ta-glow" cx="300" cy="220" rx="280" ry="215" fill="url(#ta-glow)"/>
      <g class="ta-comb" fill="none" stroke="#F59E0B" stroke-opacity=".3" stroke-width="2">${comb}</g>
      <g fill="url(#ta-honey)" opacity=".55">${hex(110, 88, 24)}${hex(540, 330, 24)}</g>

      <g filter="url(#ta-shadow)"><rect x="152" y="34" width="296" height="372" rx="22" fill="#FFFBF2"/></g>
      <circle cx="184" cy="60" r="11" fill="#DBEAFE"/>${T(184, 64, 10, 800, '#1D5FB8', 'A', ' text-anchor="middle"')}
      ${T(202, 58, 12.5, 800, '#22180A', 'Agent Gemini · your row')}${T(202, 73, 9, 600, '#7C6B47', 'Columns 2 to 10, checked as you go')}
      <rect x="176" y="88" width="248" height="6" rx="3" fill="#EFE6D2"/><rect class="ta-prog" x="176" y="88" width="248" height="6" rx="3" fill="url(#ta-honey)"/>

      ${row(1, 104, 'Overall Satisfaction', T(184, 137, 10, 700, '#22180A', '4 · Somewhat satisfied'))}
      <g class="ta-step ta-r2">${T(176, 161, 9.5, 800, '#7C6B47', 'Detail of Issues')}${field(167)}
        <g class="ta-bad"><text x="184" y="183" font-size="9.5" ${F}><tspan font-weight="700" fill="#B91C1C">#1 : [action dishonesty] -</tspan><tspan font-weight="500" fill="#4A3D24"> Said it saved…</tspan></text><path d="M184 187${wave}" fill="none" stroke="#DC2626" stroke-width="1.3"/></g>
        <g class="ta-good"><text x="184" y="183" font-size="9.5" ${F}><tspan font-weight="700" fill="#1D5FB8">#1: [Action dishonesty] -</tspan><tspan font-weight="500" fill="#4A3D24"> Said it saved…</tspan></text></g>
        <g class="ta-ok2">${ok(410, 179)}</g></g>
      ${row(3, 196, 'Turns Where Issues Occurred', T(184, 229, 10, 700, '#22180A', '#1: 3, 5'))}
      ${row(4, 242, 'Country Fit', T(184, 275, 10, 700, '#22180A', '1. Fully tailored to the country'))}
      ${row(5, 288, 'Rubric', ['Yes', 'Yes', 'No'].map((v, i) => `<rect x="${184 + i * 46}" y="311" width="40" height="16" rx="8" fill="${v === 'No' ? '#FEE2E2' : '#DCFCE7'}"/>${T(204 + i * 46, 322.5, 8.5, 800, v === 'No' ? '#B91C1C' : '#15803D', v, ' text-anchor="middle"')}`).join(''))}

      <g class="ta-foot-err"><rect x="176" y="352" width="248" height="36" rx="10" fill="#FEE2E2"/><circle cx="196" cy="370" r="8" fill="none" stroke="#DC2626" stroke-width="2"/><path d="M196 366v5M196 374.5h.01" stroke="#DC2626" stroke-width="2" stroke-linecap="round"/>${T(212, 368, 10.5, 800, '#B91C1C', '1 format slip')}${T(212, 380, 8.5, 600, '#9F4141', 'No space before the colon. Capital A.')}</g>
      <g class="ta-foot-ok"><rect x="176" y="352" width="248" height="36" rx="10" fill="#DCFCE7"/>${ok(196, 370)}${T(212, 368, 10.5, 800, '#15803D', 'Every column passes')}${T(212, 380, 8.5, 600, '#3D7A52', 'Copy each field into the task.')}</g>

      <g transform="translate(10 150)"><g class="ta-float"><g class="ta-step ta-tag" filter="url(#ta-soft)">
        <rect width="154" height="80" rx="14" fill="#fff"/>
        <path d="m19 19 4 4" stroke="#7C6B47" stroke-width="1.8" stroke-linecap="round"/><circle cx="15.5" cy="15.5" r="5" fill="none" stroke="#7C6B47" stroke-width="1.8"/>
        ${T(27, 19.5, 9.5, 800, '#4A3D24', 'Tag finder')}
        <rect x="12" y="30" width="130" height="18" rx="9" fill="#F3EAD7"/>${T(20, 42.5, 7.8, 600, '#7C6B47', '“said it saved, but it didn’t”')}
        <rect x="12" y="54" width="112" height="17" rx="8.5" fill="#DBEAFE"/>${T(20, 65.5, 8.2, 800, '#1D5FB8', '[Action dishonesty]')}
      </g></g></g>

      <g transform="translate(428 152)"><g class="ta-step ta-fix" filter="url(#ta-soft)">
        <rect width="162" height="34" rx="17" fill="url(#ta-honey)"/>
        <path d="m15 25 10-10" stroke="#1A1205" stroke-width="2.4" stroke-linecap="round"/><path d="M27 8.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z" fill="#1A1205"/>
        ${T(36, 21.5, 9.5, 800, '#1A1205', 'Fix all format slips')}
      </g></g>

      <g transform="translate(468 292)"><g class="ta-step ta-badge" filter="url(#ta-soft)">
        <circle cx="52" cy="50" r="44" fill="#16A34A"/><circle cx="52" cy="50" r="44" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3"/><path d="m34 51 12 12 24-26" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
        ${T(52, 112, 13, 800, '#16A34A', 'Passes', ' text-anchor="middle"')}
      </g></g>

      <g class="ta-bee" aria-hidden="true"><g transform="translate(-14 -12)">
        <ellipse cx="10" cy="7" rx="6" ry="4" fill="#fff" fill-opacity=".75" transform="rotate(-25 10 7)"/><ellipse cx="17" cy="6" rx="5.5" ry="3.6" fill="#fff" fill-opacity=".6" transform="rotate(20 17 6)"/>
        <ellipse cx="14" cy="15" rx="9" ry="6.5" fill="#F2B33D"/><path d="M10 9.5c-1 2-1.3 4.2-.8 6.4M15 9c-1 2.2-1.3 4.7-.7 7" stroke="#2B2214" stroke-width="2.4" fill="none" stroke-linecap="round"/><circle cx="21" cy="13.5" r="1.6" fill="#2B2214"/>
      </g><animateMotion dur="16s" repeatCount="indefinite" rotate="0" path="M520 70c-40-30-120-40-160-10s-20 80 40 70 110-60 70-90-140 10-170 40-40 90 10 100"/></g>
    </svg>`;
  };

  /* The hero plays in beats: s1 the satisfaction row, s2 the issues row with a slip, s3 the Tag
     finder, s4 the fix button, s5 fixed, s6 to s8 the other rows, s9 "Passes". */
  A.play = (svg) => {
    if (!svg) return;
    const beats = 9, at = [0, 650, 1300, 2300, 3200, 4300, 5100, 5800, 6500, 7300];
    if (root.matchMedia('(prefers-reduced-motion: reduce)').matches) { for (let k = 1; k <= beats; k++) svg.classList.add('s' + k); return; }
    const run = () => {
      if (!svg.isConnected) return;
      for (let k = 1; k <= beats; k++) svg.classList.remove('s' + k);
      for (let k = 1; k <= beats; k++) setTimeout(() => { if (svg.isConnected) svg.classList.add('s' + k); }, 350 + at[k]);
      setTimeout(run, 350 + at[beats] + 4800);
    };
    run();
  };

  /* Small pictures for "How it works": choose, do it, pass or fail, fix. */
  A.mini = (kind) => {
    const box = (inner) => `<svg class="ov-mini m-${kind}" viewBox="0 0 120 76" aria-hidden="true" focusable="false">${inner}</svg>`;
    if (kind === 'choose') return box(`
      <rect x="8" y="18" width="32" height="40" rx="9" class="m-tile"/><rect x="44" y="18" width="32" height="40" rx="9" class="m-pick"/><rect x="80" y="18" width="32" height="40" rx="9" class="m-tile"/>
      <rect x="15" y="30" width="18" height="4" rx="2" class="m-line"/><rect x="15" y="39" width="12" height="4" rx="2" class="m-line"/>
      <rect x="87" y="30" width="18" height="4" rx="2" class="m-line"/><rect x="87" y="39" width="12" height="4" rx="2" class="m-line"/>
      <path d="m52 38 5 5 10-11" fill="none" stroke="#1A1205" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="m-cursor" d="M68 48v17l4.5-4.5 3.5 7.5 3-1.4-3.4-7.4H82z" fill="#fff" stroke="#1A1205" stroke-width="1.6" stroke-linejoin="round"/>`);
    if (kind === 'do') return box(`
      <rect x="10" y="12" width="100" height="52" rx="10" class="m-tile"/>
      <rect x="20" y="22" width="44" height="9" rx="4.5" fill="#F59E0B"/>
      <rect class="m-type m-line" x="20" y="38" width="78" height="5" rx="2.5"/>
      <rect class="m-type m-type2 m-line" x="20" y="48" width="56" height="5" rx="2.5"/>`);
    if (kind === 'pass') return box(`
      <g class="m-p1"><circle cx="40" cy="38" r="19" fill="#16A34A"/><path d="m31 38.5 6.5 6.5 12-13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g class="m-p2"><circle cx="82" cy="38" r="19" fill="#DC2626"/><path d="m75 31 14 14m0-14L75 45" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>`);
    return box(`
      <rect x="12" y="34" width="48" height="7" rx="3.5" class="m-line"/>
      <path class="m-wave" d="M12 50q3 -5 6 0t6 0 6 0 6 0 6 0 6 0 6 0 6 0" fill="none" stroke="#DC2626" stroke-width="2.4" stroke-linecap="round"/>
      <path class="m-straight" d="M12 50h48" stroke="#16A34A" stroke-width="2.6" stroke-linecap="round"/>
      <g class="m-wand"><path d="m72 60 26-26" stroke="#F59E0B" stroke-width="6" stroke-linecap="round"/><path d="m93 39 5-5" stroke="#FFF3D1" stroke-width="6" stroke-linecap="round"/></g>
      <path class="m-spark" d="M104 16l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6zM86 12l1 2.4 2.4 1-2.4 1-1 2.4-1-2.4-2.4-1 2.4-1z" fill="#FBBF24"/>`);
  };
})(window);
