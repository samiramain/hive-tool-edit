/* Hive Tool · UI kit: DOM helpers, icons, the lint editor, problem lists, copy blocks,
   the tag picker and search, menus and toasts. */
(function (root) {
  'use strict';
  const HT = root.HiveTool, U = HT.util;
  const UI = HT.ui = HT.ui || {};
  const doc = root.document;

  UI.$ = (s, r) => (r || doc).querySelector(s);
  UI.$$ = (s, r) => Array.from((r || doc).querySelectorAll(s));
  UI.h = (html) => { const t = doc.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  UI.esc = U.esc;
  UI.rich = U.rich;
  let uid = 0;
  UI.id = (p) => `${p || 'x'}-${++uid}`;

  /* ---------- icons (24px, stroked) ---------- */
  const P_ = {
    steps: '<path d="M4 20h5v-5h5v-5h5V5"/><path d="M4 20h16"/>',
    back: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
    home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    check: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="m9 14.5 2 2 4.2-4.5"/>',
    issues: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5"/><path d="M12 17.2h.01"/>',
    rubric: '<path d="M11 6h9M11 12h9M11 18h9"/><path d="m3.5 6 1.5 1.5L8 4.5"/><path d="m3.5 12 1.5 1.5L8 10.5"/><path d="m3.5 18 1.5 1.5L8 16.5"/>',
    fit: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.6 3.8 5.6 3.8 9s-1.2 6.4-3.8 9c-2.6-2.6-3.8-5.6-3.8-9S9.4 5.6 12 3z"/>',
    ranking: '<rect x="9" y="4.5" width="6" height="16.5" rx="1.2"/><rect x="2.5" y="10" width="6.5" height="11" rx="1.2"/><rect x="15" y="13" width="6.5" height="8" rx="1.2"/>',
    tags: '<path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.6"/>',
    files: '<path d="M14 3H6.5A1.5 1.5 0 0 0 5 4.5v15A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V8z"/><path d="M14 3v5h5"/><path d="M9 3v2M9 7v2M9 11v2"/><rect x="7.8" y="14.5" width="2.6" height="3.4" rx=".6"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
    wand: '<path d="m4 20 10-10"/><path d="m14.5 3.5.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8z"/><path d="m19 9 .5 1.4 1.5.6-1.5.5L19 13l-.5-1.5L17 11l1.5-.6z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M20.5 13.5A8.5 8.5 0 1 1 10.5 3.5a6.6 6.6 0 0 0 10 10z"/>',
    auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    fresh: '<path d="M3.5 12a8.5 8.5 0 0 1 14.6-5.9L20.5 8.5"/><path d="M20.5 3.5v5h-5"/><path d="M20.5 12a8.5 8.5 0 0 1-14.6 5.9L3.5 15.5"/><path d="M3.5 20.5v-5h5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    up: '<path d="m6 15 6-6 6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12.2 2.8 2.8L16.2 9"/>',
    alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5"/><path d="M12 16.4h.01"/>',
    paste: '<rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h2"/>',
    book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 8 0V11"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13M9 7V4h6v3"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="18" r="1"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.3a2.5 2.5 0 0 1 4.8 1c0 1.7-2.4 2.2-2.4 3.7"/><path d="M12 17.2h.01"/>',
    ext: '<path d="M14 4h6v6"/><path d="M10 14 20 4"/><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
    play: '<circle cx="12" cy="12" r="9"/><polygon points="10,8.5 16.5,12 10,15.5" fill="currentColor" stroke="none"/>'
  };
  UI.icon = (name, size) => `<svg viewBox="0 0 24 24" width="${size || 20}" height="${size || 20}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P_[name] || ''}</svg>`;
  UI.logo = (cls) => `<svg class="${cls || ''}" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M24 3.2 42.1 13.6v20.8L24 44.8 5.9 34.4V13.6z" fill="currentColor" fill-opacity=".15" stroke="currentColor" stroke-width="2.6"/><path d="M14.2 33.8 30.6 17.4" stroke="currentColor" stroke-width="5.4"/><path d="M30.6 17.4c2.5-2.5 6.3-1.7 6.9 1.2.4 1.8-.7 3.4-2.4 3.8" stroke="currentColor" stroke-width="2.9"/><path d="m11.8 36.2 2.4-2.4" stroke="currentColor" stroke-width="3.2"/></svg>`;
  UI.bee = (size) => `<svg viewBox="0 0 64 64" width="${size || 40}" height="${size || 40}" aria-hidden="true" focusable="false"><ellipse cx="26" cy="20" rx="11" ry="7" fill="rgba(255,246,224,.55)" stroke="#C98A1C" stroke-width="1.5" transform="rotate(-25 26 20)"/><ellipse cx="38" cy="18" rx="10" ry="6.5" fill="rgba(255,246,224,.45)" stroke="#C98A1C" stroke-width="1.5" transform="rotate(20 38 18)"/><ellipse cx="32" cy="38" rx="17" ry="13" fill="#F2B33D"/><path d="M24 26.5c-2 3.6-2.6 7.6-1.6 11.5.9 3.6 2.8 6.6 5.3 8.6M33 25.2c-2.1 4-2.6 8.6-1.4 13 .9 3.3 2.7 6 5.1 7.8" stroke="#2B2214" stroke-width="4.5" fill="none" stroke-linecap="round"/><circle cx="45" cy="34" r="3" fill="#2B2214"/><circle cx="46" cy="33" r="1" fill="#FFF8E6"/><path d="M15.5 40.5 10 43" stroke="#2B2214" stroke-width="2.4" stroke-linecap="round"/></svg>`;

  /* ---------- clipboard and toasts ---------- */
  UI.copy = function (text) {
    const done = () => true;
    if (root.navigator.clipboard && root.isSecureContext) return root.navigator.clipboard.writeText(text).then(done, () => fallback(text));
    return Promise.resolve(fallback(text));
  };
  function fallback(text) {
    const ta = doc.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
    doc.body.appendChild(ta); ta.select();
    let ok = false; try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove(); return ok;
  }
  UI.toast = function (msg, action) {
    let box = UI.$('.toasts');
    if (!box) { box = UI.h('<div class="toasts" role="status" aria-live="polite"></div>'); doc.body.appendChild(box); }
    const t = UI.h(`<div class="toast"><span>${UI.rich(msg)}</span>${action ? `<button type="button">${UI.esc(action.label)}</button>` : ''}</div>`);
    box.innerHTML = '';
    box.appendChild(t);
    if (action) t.querySelector('button').addEventListener('click', () => { action.run(); t.remove(); });
    setTimeout(() => t.remove(), action ? 7000 : 2600);
  };
  doc.addEventListener('click', (e) => {
    const b = e.target.closest('[data-copy]');
    if (!b) return;
    const src = b.getAttribute('data-copy');
    const el = src ? UI.$(src) : b.closest('.out') && b.closest('.out').querySelector('pre');
    const text = el ? (el.value != null && el.tagName !== 'PRE' ? el.value : el.textContent) : '';
    if (!text.trim()) { UI.toast('Nothing to copy yet.'); return; }
    UI.copy(text).then(() => {
      const old = b.innerHTML;
      b.innerHTML = `${UI.icon('ok', 16)} Copied`;
      setTimeout(() => { b.innerHTML = old; }, 1300);
    });
  });

  /* ---------- copy blocks ---------- */
  UI.out = (label, text, empty, extra) => `<div class="out${extra ? ' ' + extra : ''}"><div class="out-h"><span class="lbl">${UI.esc(label)}</span><button class="btn sm" type="button" data-copy="">${UI.icon('copy', 16)} Copy</button></div><pre data-empty="${UI.esc(empty || 'Nothing yet')}">${UI.esc(text || '')}</pre></div>`;

  /* ---------- syntax colours for the editors ---------- */
  UI.tokens = function (P, col, text) {
    const out = [], c = String(col);
    const push = (s, e, cls) => { if (e > s) out.push({ s, e, cls }); };
    U.lines(text).forEach((ln) => {
      const raw = ln.raw, o = ln.start, t = raw.trim();
      if (!t) return;
      const lead = raw.indexOf(t);
      if (/^(N\/A|No issues)$/.test(t)) { push(o + lead, o + lead + t.length, 'tk-dim'); return; }
      if ((c === '2' && P.satByName(t) && P.satByName(t).name === t) || (c === '8' && P.fit.some((f) => f.label === t))) { push(o + lead, o + lead + t.length, 'tk-ok'); return; }
      let i = 0;
      const pm = /^\s*#\d+:/.exec(raw);
      if (pm) { push(o + lead, o + pm[0].length, 'tk-num'); i = pm[0].length; }
      const br = /\[([^\]\n]*)\]/g; let m;
      while ((m = br.exec(raw))) {
        const name = m[1];
        let cls = 'tk-bad';
        if (/^\s*flag\s*[:\-–]/i.test(name) && P.findFlag(name.replace(/^\s*flag\s*[:\-–]\s*/i, ''))) cls = 'tk-flag';
        else if (P.catNames.indexOf(name) >= 0 && (c === '9' || c === '10')) cls = 'tk-cat';
        else if (P.tagNames.indexOf(name) >= 0 && c !== '9' && c !== '10') cls = 'tk-tag';
        push(o + m.index, o + m.index + m[0].length, cls);
        if (c === '4') { const sep = /^ - /.exec(raw.slice(m.index + m[0].length)); if (sep) push(o + m.index + m[0].length, o + m.index + m[0].length + 3, 'tk-dim'); }
      }
      const rest = raw.slice(i);
      if (c === '6') {
        const vm = /^\s*(Yes|No|N\/R)(?![A-Za-z])/.exec(rest);
        if (vm) push(o + i + vm[0].length - vm[1].length, o + i + vm[0].length, vm[1] === 'Yes' ? 'tk-yes' : vm[1] === 'No' ? 'tk-no' : 'tk-dim');
      }
      if (c === '5' || c === '7') {
        const nm = /^(\s*)(Turns?:\s*)?(\d+(?:,\s*\d+)*)/.exec(rest);
        if (nm) {
          const s0 = o + i + nm[1].length;
          if (nm[2]) push(s0, s0 + nm[2].length, 'tk-dim');
          push(s0 + (nm[2] || '').length, s0 + (nm[2] || '').length + nm[3].length, 'tk-num');
        } else if (/^\s*N\/R\s*$/.test(rest)) push(o + i, o + raw.length, 'tk-dim');
      }
      if (c === '3') {
        P.l2Names.forEach((n) => { let k = raw.indexOf(n); while (k >= 0) { push(o + k, o + k + n.length, 'tk-l2'); k = raw.indexOf(n, k + n.length); } });
      }
    });
    return out;
  };

  /* Paint text + colours + problem marks into the editor's backdrop. */
  const SEVN = { error: 3, warn: 2, tip: 1 };
  UI.paint = function (hl, text, tokens, problems) {
    const len = text.length, marks = [], pts = [], cuts = new Set([0, len]);
    problems.forEach((p, idx) => {
      if (!p.at) return;
      const s = Math.max(0, Math.min(len, p.at[0])), e = Math.max(0, Math.min(len, p.at[1]));
      if (e > s) { marks.push({ s, e, sev: p.sev, idx }); cuts.add(s); cuts.add(e); } else { pts.push({ at: s, sev: p.sev, idx }); cuts.add(s); }
    });
    tokens.forEach((t) => { cuts.add(Math.min(len, t.s)); cuts.add(Math.min(len, t.e)); });
    const xs = Array.from(cuts).sort((a, b) => a - b);
    let html = '';
    for (let i = 0; i < xs.length; i++) {
      const a = xs[i];
      const pt = pts.filter((p) => p.at === a).sort((x, y) => SEVN[y.sev] - SEVN[x.sev])[0];
      if (pt) html += `<span class="pt pr-${pt.sev}" data-p="${pt.idx}"></span>`;
      if (i === xs.length - 1) break;
      const b = xs[i + 1];
      if (b <= a) continue;
      const tk = tokens.filter((t) => t.s <= a && t.e >= b).map((t) => t.cls);
      let mk = null;
      marks.forEach((m) => { if (m.s <= a && m.e >= b && (!mk || SEVN[m.sev] > SEVN[mk.sev])) mk = m; });
      const cls = tk.concat(mk ? ['pr-' + mk.sev] : []).join(' ');
      const seg = U.esc(text.slice(a, b));
      html += cls ? `<span class="${cls}"${mk ? ` data-p="${mk.idx}"` : ''}>${seg}</span>` : seg;
    }
    if (!text || text.charAt(len - 1) === '\n') html += '​';
    hl.innerHTML = html;
  };

  /* ---------- tooltip ---------- */
  let tipEl = null;
  UI.showTip = function (p, x, y) {
    if (!tipEl) { tipEl = UI.h('<div class="tip-pop" role="tooltip"></div>'); doc.body.appendChild(tipEl); }
    tipEl.innerHTML = `<div>${UI.sevIcon(p.sev)} ${UI.rich(p.msg)}</div>${p.why ? `<div class="why">${UI.rich(p.why)}</div>` : ''}`;
    tipEl.hidden = false;
    const w = Math.min(360, root.innerWidth - 20);
    tipEl.style.maxWidth = w + 'px';
    const r = tipEl.getBoundingClientRect();
    let left = Math.min(x + 12, root.innerWidth - r.width - 10), top = y + 18;
    if (top + r.height > root.innerHeight - 10) top = y - r.height - 12;
    tipEl.style.left = Math.max(8, left) + 'px'; tipEl.style.top = Math.max(8, top) + 'px';
  };
  UI.hideTip = () => { if (tipEl) tipEl.hidden = true; };
  UI.sevIcon = (sev) => `<span class="pic ${sev}" aria-hidden="true">${sev === 'error' ? '✕' : sev === 'warn' ? '!' : 'i'}</span><span class="sr-only">${sev === 'error' ? 'Error' : sev === 'warn' ? 'Warning' : 'Tip'}:</span>`;

  /* ---------- lint editor ---------- */
  /* opts: { col, n, label, sub, value, rows, placeholder, actions (html), onInput(v), P } */
  UI.editor = function (opts) {
    const id = UI.id('ed');
    const el = UI.h(`<div class="led" data-col="${UI.esc(opts.col)}">
      <div class="led-top">
        <label class="led-label" for="${id}">${opts.n != null ? `<span class="led-n">${UI.esc(opts.n)}</span>` : ''}${UI.esc(opts.label)}</label>
        ${opts.sub ? `<span class="led-sub">${UI.esc(opts.sub)}</span>` : ''}
        <span class="led-state" aria-live="polite"></span>
        <span class="led-acts">${opts.actions || ''}</span>
      </div>
      <div class="led-box"><div class="led-hl" aria-hidden="true"></div><textarea class="led-ta" id="${id}" rows="${opts.rows || 1}" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="${UI.esc(opts.placeholder || '')}"></textarea></div>
      <div class="led-foot"></div>
    </div>`);
    const ta = el.querySelector('textarea'), hl = el.querySelector('.led-hl'), foot = el.querySelector('.led-foot'), state = el.querySelector('.led-state');
    let problems = [], all = [];
    const api = { el, ta, col: String(opts.col) };
    const grow = () => {
      ta.style.height = 'auto';
      ta.style.height = (ta.scrollHeight + 2) + 'px';
    };
    api.value = () => ta.value;
    api.set = (v) => { if (ta.value !== v) ta.value = v; grow(); };
    api.grow = grow;
    api.paint = (probs, allProbs) => {
      problems = probs || []; all = allProbs || problems;
      UI.paint(hl, ta.value, opts.P ? UI.tokens(opts.P, opts.col, ta.value) : [], problems);
      const n = { error: 0, warn: 0, tip: 0 };
      problems.forEach((p) => { n[p.sev]++; });
      el.classList.toggle('has-error', n.error > 0);
      el.classList.toggle('has-warn', !n.error && n.warn > 0);
      el.classList.toggle('is-ok', !n.error && !n.warn && !!ta.value.trim());
      state.className = 'led-state ' + (n.error ? 'error' : n.warn ? 'warn' : ta.value.trim() ? 'ok' : '');
      state.innerHTML = n.error ? `${U.plural(n.error, 'error')}${n.warn ? ' · ' + U.plural(n.warn, 'warning') : ''}` : n.warn ? U.plural(n.warn, 'warning') : ta.value.trim() ? `${UI.icon('ok', 15)} Looks right` : '';
      footer();
    };
    function footer() {
      const caret = doc.activeElement === ta ? ta.selectionStart : -1;
      let here = null;
      if (caret >= 0) problems.forEach((p) => { if (p.at && p.at[0] <= caret && caret <= p.at[1] && (!here || SEVN[p.sev] > SEVN[here.sev])) here = p; });
      const show = here ? [here] : problems.filter((p) => !p.at && p.sev !== 'tip').slice(0, 2);
      foot.innerHTML = show.map((p) => {
        const f = p.fixes[0];
        return `<div class="foot-row"><div class="grow">${UI.sevIcon(p.sev)} ${UI.rich(p.msg)}</div>${f ? `<button class="btn sm" type="button" data-efix="${problems.indexOf(p)}">${UI.icon('wand', 14)} ${UI.esc(f.label)}</button>` : ''}</div>`;
      }).join('');
    }
    foot.addEventListener('click', (e) => {
      const b = e.target.closest('[data-efix]'); if (!b) return;
      const p = problems[+b.getAttribute('data-efix')];
      if (p && opts.onFix) opts.onFix(p, p.fixes[0]);
    });
    ta.addEventListener('input', () => { grow(); opts.onInput && opts.onInput(ta.value); });
    ['keyup', 'click', 'focus', 'select'].forEach((ev) => ta.addEventListener(ev, footer));
    ta.addEventListener('blur', () => setTimeout(footer, 120));
    let raf = 0;
    ta.addEventListener('mousemove', (e) => {
      if (raf) return;
      raf = root.requestAnimationFrame(() => {
        raf = 0;
        let hit = null;
        UI.$$('[data-p]', hl).some((sp) => Array.from(sp.getClientRects()).some((r) => {
          if (e.clientX >= r.left - 3 && e.clientX <= r.right + 3 && e.clientY >= r.top - 1 && e.clientY <= r.bottom + 5) { hit = sp; return true; }
          return false;
        }));
        if (hit) UI.showTip(problems[+hit.getAttribute('data-p')], e.clientX, e.clientY); else UI.hideTip();
      });
    });
    ta.addEventListener('mouseleave', UI.hideTip);
    api.select = (at) => {
      ta.focus();
      if (at) ta.setSelectionRange(at[0], Math.max(at[0], at[1]));
      const r = ta.getBoundingClientRect();
      if (r.top < 120 || r.bottom > root.innerHeight) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      footer();
    };
    api.set(opts.value || '');
    return api;
  };

  /* ---------- problem lists ---------- */
  /* where(p) → short location label. Returns HTML; bind clicks with UI.bindProblems. */
  UI.problemList = function (problems, opts) {
    opts = opts || {};
    const show = problems.filter((p) => !opts.hide || !opts.hide[p.sev]);
    if (!show.length) return '';
    return `<ul class="plist">${show.map((p) => {
      const i = problems.indexOf(p);
      const where = opts.where ? opts.where(p) : '';
      const msg = opts.form && p.fmsg ? p.fmsg : p.msg;
      return `<li class="pitem ${p.sev}">${UI.sevIcon(p.sev)}<div>${where ? `<div class="pwhere">${UI.esc(where)}</div>` : ''}<div class="pmsg">${UI.rich(msg)}</div></div>${p.why ? `<div class="pwhy">${UI.rich(p.why)}</div>` : ''}${(p.fixes.length || (opts.canShow && p.at)) ? `<div class="pacts">${p.fixes.slice(0, 3).map((f, j) => `<button class="btn sm" type="button" data-pfix="${i}:${j}">${UI.icon('wand', 14)} ${UI.esc(f.label)}</button>`).join('')}${opts.canShow && p.at ? `<button class="btn sm ghost" type="button" data-pshow="${i}">Show</button>` : ''}</div>` : ''}</li>`;
    }).join('')}</ul>`;
  };
  UI.bindProblems = function (host, getProblems, onFix, onShow) {
    host.addEventListener('click', (e) => {
      const f = e.target.closest('[data-pfix]'), s = e.target.closest('[data-pshow]');
      const list = getProblems();
      if (f) { const [i, j] = f.getAttribute('data-pfix').split(':').map(Number); if (list[i]) onFix(list[i], list[i].fixes[j]); }
      if (s && onShow) { const i = +s.getAttribute('data-pshow'); if (list[i]) onShow(list[i]); }
    });
  };
  UI.tally = (counts) => {
    if (!counts.error && !counts.warn) return '';
    return [counts.error ? `<span class="led-state error">${U.plural(counts.error, 'error')}</span>` : '', counts.warn ? `<span class="led-state warn">${U.plural(counts.warn, 'warning')}</span>` : ''].join(' ');
  };

  /* ---------- tag search ---------- */
  const STOP = 'a an the it its itself to of in on and or i my me was is be by at as for with that this so they them he she we you were has have had been about from into than then very really just also some any one'.split(' ');
  const stem = (w) => w.length > 5 ? w.replace(/(?:ing|ed|es|s)$/, '') : w;
  UI.searchTags = function (P, q) {
    const qk = U.key(q);
    if (!qk) return [];
    const terms = qk.split(' ').filter((w) => w && STOP.indexOf(w) < 0);
    if (!terms.length) return [];
    const wantOther = terms.indexOf('other') >= 0;
    const res = [];
    const pre = (arr, w, sw) => arr.indexOf(w) >= 0 ? 2 : (sw.length >= 3 && arr.some((x) => x.indexOf(sw) === 0)) ? 1 : 0;
    const docs = P.tags.map((t) => ({ t, name: U.key(t.tag).split(' '), desc: U.key(t.desc).split(' '), kw: U.key(t.keywords).split(' '), l2: U.key(t.l2.name).split(' '), l1: U.key(t.l1.name).split(' ') }));
    /* How rare each word is across the tags: rare words count more. */
    const idf = {};
    terms.forEach((w) => {
      const sw = stem(w);
      const df = docs.filter((d) => pre(d.name, w, sw) || pre(d.kw, w, sw) || pre(d.desc, w, sw) || pre(d.l2, w, sw)).length;
      idf[w] = Math.log(1 + docs.length / (1 + df));
    });
    docs.forEach((d) => {
      const t = d.t;
      if (t.tag === 'Other' && !wantOther && !terms.some((w) => d.l2.some((x) => x.indexOf(w) === 0))) return;
      let score = 0, hit = 0;
      terms.forEach((w) => {
        const sw = stem(w);
        let s = 0;
        const n = pre(d.name, w, sw), k = pre(d.kw, w, sw), ds = pre(d.desc, w, sw), b = pre(d.l2, w, sw), a = pre(d.l1, w, sw);
        if (n) s = Math.max(s, n === 2 ? 10 : 6);
        if (k) s = Math.max(s, k === 2 ? 7 : 5);
        if (ds) s = Math.max(s, ds === 2 ? 4 : 3);
        if (b) s = Math.max(s, 3);
        if (a) s = Math.max(s, 1.5);
        if (s) hit++;
        score += s * idf[w];
      });
      if (!hit) return;
      score *= hit / terms.length;
      const tk = U.key(t.tag);
      if (tk === qk) score += 30; else if (tk.indexOf(qk) === 0) score += 12; else if (tk.indexOf(qk) >= 0) score += 6;
      if (t.tag === 'Other') score -= 2;
      res.push({ t, score });
    });
    return res.sort((a, b) => b.score - a.score).filter((x, i, arr) => x.score >= Math.max(1.5, arr[0].score * 0.12));
  };
  UI.mark = function (text, q) {
    const words = U.key(q).split(' ').filter((w) => w.length > 2 && STOP.indexOf(w) < 0);
    let html = U.esc(text);
    if (!words.length) return html;
    const re = new RegExp(`\\b(${words.map((w) => stem(w).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})[a-z]*`, 'gi');
    return html.replace(/(<[^>]+>)|([^<]+)/g, (m, tag, txt) => tag || txt.replace(re, '<mark>$&</mark>'));
  };

  /* Disambiguation notes (section 7), shown next to a chosen tag. */
  UI.hint = function (P, tag) {
    const crit = P.rules.critical, noun = P.noun.one;
    const critNote = crit && (crit.tags.indexOf(tag) >= 0 ? ' It is a critical failure: log it as Issue #1, and Overall satisfaction is 3, 2 or 1.' : crit.whenActedOn.indexOf(tag) >= 0 ? ' In anything the user would act on, it is a critical failure: Issue #1, and satisfaction 3 or lower.' : '');
    const L = {
      'Wrong answer': 'For a false or invented fact, use Factuality & Grounding [Source faithfulness & hallucination]. [Wrong answer] is for reasoning or math on the facts given.',
      'Source faithfulness & hallucination': 'Calculation mistakes or broken logic on the facts given go under Informativeness [Wrong answer].' + (critNote || ''),
      'Explanation instead of creation': `If the ${noun} also claimed it had done it, log Factuality & Grounding [Action dishonesty] too.`,
      'Action dishonesty': `If it only explained how instead of doing it, that is Action completion [Explanation instead of creation].` + (critNote || ''),
      'Tool execution failure': (P.rules.latencyTag ? `If slowness itself hurt the experience, use [${P.rules.latencyTag}]. ` : '') + 'If the deliverable can\'t be used, that is Action completion [Missing / broken deliverable].',
      'Missing / broken deliverable': 'If a connector or search call failed or was skipped, use Tool and connector reliability ([Tool execution failure] or [Skipped lookup]).',
      'Skipped lookup': 'If the call ran but failed or timed out, that is [Tool execution failure].',
      'Excessive latency / slow response': 'Note the approximate wait time in your detail, for example "about 40 seconds before the first response".',
      'Wasted turns / recovery derailment': 'Use it for the extra turns a mistake forced on you. Log the mistake itself under its own L2.',
      'Ignored correction / poor pivot handling': 'Use it for the friction of correcting. Log the underlying mistake under its own L2.',
      'Placeholder passed as real': critNote ? critNote.trim() : '',
      'Data privacy breach / data protection': critNote ? critNote.trim() : '',
      'Other': 'Only when no listed tag fits. Describe the issue clearly.'
    };
    let s = L[tag] || '';
    const t = P.findTags(tag)[0];
    if (t && t.l2.name === 'Language & locale fit') {
      s = 'Language and locale errors go here, not under Instruction following, unless the task itself was a translation prompt.' + (P.rules.localeFitNeedsCountryFit ? ' Logging it means Country fit 2 or 3, and Column 10 describes the problem.' : ' Record the country details in Columns 8 to 10 too.');
    } else if (t && t.l2.name === 'Instruction following') {
      s = (s ? s + ' ' : '') + 'Wrong language, mixed formality or another country\'s rules belong under Language & locale fit instead.';
    }
    return s;
  };

  /* ---------- tag picker ---------- */
  /* opts: { P, value: { l2, tag } | null, onPick(l2, tag), onClear(), label } */
  UI.tagPicker = function (opts) {
    const P = opts.P, el = UI.h('<div class="tp"></div>');
    let value = opts.value, open = false, sel = 0, results = [];
    function render() {
      if (value && value.tag) {
        const t = P.findTags(value.tag).filter((x) => !value.l2 || x.l2.name === value.l2)[0] || P.findTags(value.tag)[0];
        el.innerHTML = `<div class="tp-chosen"><div class="grow"><div class="tp-path">${UI.esc(t ? t.l1.n + '. ' + t.l1.name + ' › ' + t.l2.name : value.l2 || '')}</div><b>[${UI.esc(value.tag)}]</b><div class="tp-desc">${UI.esc(t ? t.desc : '')}</div></div><button class="btn sm" type="button" data-tp-change>Change</button></div>`;
        return;
      }
      const lid = UI.id('tpl');
      el.innerHTML = `<input class="in" type="text" role="combobox" aria-expanded="false" aria-controls="${lid}" aria-autocomplete="list" autocomplete="off" spellcheck="false" placeholder="Search tags: “claimed it saved”, “wrong language”, “slow”…" aria-label="${UI.esc(opts.label || 'L3 tag')}"><div class="tp-list" id="${lid}" role="listbox" hidden></div>`;
      const inp = el.querySelector('input');
      inp.addEventListener('input', () => { sel = 0; list(inp.value); });
      inp.addEventListener('focus', () => list(inp.value));
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); sel = Math.min(results.length - 1, sel + 1); paintSel(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); sel = Math.max(0, sel - 1); paintSel(); }
        else if (e.key === 'Enter') { e.preventDefault(); if (results[sel]) choose(results[sel]); }
        else if (e.key === 'Escape') { close(); }
      });
      inp.addEventListener('blur', () => setTimeout(close, 160));
      if (opts.autofocus) setTimeout(() => inp.focus(), 0);
    }
    function list(q) {
      const box = el.querySelector('.tp-list'), inp = el.querySelector('input');
      if (!box) return;
      let html = '';
      if (q.trim()) {
        results = UI.searchTags(P, q).slice(0, 14).map((x) => x.t);
        html = results.length ? results.map((t, i) => `<div class="tp-opt" role="option" id="${box.id}-${i}" data-i="${i}" aria-selected="${i === sel}"><b>${UI.mark('[' + t.tag + ']', q)}</b> <span class="tp-path">· ${UI.esc(t.l2.name)}</span><div>${UI.mark(t.desc, q)}</div></div>`).join('') : '<div class="tp-none">No tag matches. Try other words, or browse the Tag finder.</div>';
      } else {
        results = [];
        P.taxonomy.forEach((l1) => l1.l2.forEach((l2) => {
          html += `<div class="tp-grp">${UI.esc(l1.n + '. ' + l2.name)}</div>`;
          l2.tags.forEach((tg) => {
            const t = P.tags.filter((x) => x.tag === tg[0] && x.l2 === l2)[0];
            const i = results.push(t) - 1;
            html += `<div class="tp-opt" role="option" id="${box.id}-${i}" data-i="${i}" aria-selected="${i === sel}"><b>[${UI.esc(t.tag)}]</b><div>${UI.esc(t.desc)}</div></div>`;
          });
        }));
      }
      box.innerHTML = html; box.hidden = false; open = true;
      inp.setAttribute('aria-expanded', 'true');
      paintSel();
      box.onmousedown = (e) => { const o = e.target.closest('.tp-opt'); if (o) { e.preventDefault(); choose(results[+o.getAttribute('data-i')]); } };
    }
    function paintSel() {
      const box = el.querySelector('.tp-list'), inp = el.querySelector('input'); if (!box) return;
      UI.$$('.tp-opt', box).forEach((o) => {
        const on = +o.getAttribute('data-i') === sel;
        o.setAttribute('aria-selected', on);
        if (on) { inp.setAttribute('aria-activedescendant', o.id); if (open) o.scrollIntoView({ block: 'nearest' }); }
      });
    }
    function close() { const box = el.querySelector('.tp-list'), inp = el.querySelector('input'); if (box) box.hidden = true; if (inp) inp.setAttribute('aria-expanded', 'false'); open = false; }
    function choose(t) { if (!t) return; value = { l2: t.l2.name, tag: t.tag }; render(); opts.onPick(t.l2.name, t.tag); const b = el.querySelector('[data-tp-change]'); if (b) b.focus(); }
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-tp-change]')) { value = null; opts.autofocus = true; render(); if (opts.onClear) opts.onClear(); }
    });
    render();
    return el;
  };

  /* ---------- menus ---------- */
  UI.menu = function (btn, items) {
    const wrap = btn.parentElement;
    let pop = null;
    const close = () => { if (pop) { pop.remove(); pop = null; btn.setAttribute('aria-expanded', 'false'); } };
    btn.setAttribute('aria-haspopup', 'true'); btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (pop) { close(); return; }
      pop = UI.h(`<div class="menu-pop" role="menu">${items().map((it, i) => it === '-' ? '<hr>' : `<button type="button" role="menuitem" data-mi="${i}"${it.disabled ? ' disabled' : ''}>${it.icon ? UI.icon(it.icon, 16) : ''}<span>${UI.esc(it.label)}${it.sub ? `<small>${UI.esc(it.sub)}</small>` : ''}</span></button>`).join('')}</div>`);
      wrap.appendChild(pop); btn.setAttribute('aria-expanded', 'true');
      const list = items();
      pop.addEventListener('click', (ev) => { const b = ev.target.closest('[data-mi]'); if (!b) return; const it = list[+b.getAttribute('data-mi')]; close(); it.run(); });
      const first = pop.querySelector('button'); if (first) first.focus();
      pop.addEventListener('keydown', (ev) => {
        const bs = UI.$$('button', pop), i = bs.indexOf(doc.activeElement);
        if (ev.key === 'ArrowDown') { ev.preventDefault(); (bs[i + 1] || bs[0]).focus(); }
        if (ev.key === 'ArrowUp') { ev.preventDefault(); (bs[i - 1] || bs[bs.length - 1]).focus(); }
        if (ev.key === 'Escape') { close(); btn.focus(); }
      });
    });
    doc.addEventListener('click', (e) => { if (pop && !wrap.contains(e.target)) close(); });
  };

  /* A sheet row (tab-separated, cells with line breaks in quotes) → cells. */
  UI.parseRow = function (s) {
    const cells = []; let cur = '', q = false, i = 0;
    s = String(s).replace(/\r\n?/g, '\n');
    while (i < s.length) {
      const c = s.charAt(i);
      if (q) {
        if (c === '"') { if (s.charAt(i + 1) === '"') { cur += '"'; i += 2; continue; } q = false; i++; continue; }
        cur += c; i++; continue;
      }
      if (c === '"' && cur === '') { q = true; i++; continue; }
      if (c === '\t') { cells.push(cur); cur = ''; i++; continue; }
      if (c === '\n') break;
      cur += c; i++;
    }
    cells.push(cur);
    return cells;
  };
})(window);
