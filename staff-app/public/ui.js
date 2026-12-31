// Shared look and building blocks, the same ones the managers' app uses.
const hooks = { closed() {} };
const $ = (s, r) => (r || document).querySelector(s);
const money = (v) => (v < 0 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-AU');
const money2 = (v) => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const count = (v) => Math.round(v).toLocaleString('en-AU');
const plural = (n, one, many) => count(n) + ' ' + (n === 1 ? one : many || one + 's');
const pct = (v) => (v > 0 && v < .005 ? 'under 1%' : (v * 100).toFixed(0) + '%');
const toDate = (s) => new Date(s + 'T00:00:00Z');
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (s, n) => iso(new Date(toDate(s).getTime() + n * 864e5));
const daysBetween = (a, b) => Math.round((toDate(b) - toDate(a)) / 864e5);
const fmtDay = (s, o) => Motion.date(toDate(s), Object.assign({ timeZone: 'UTC' }, o || { day: 'numeric', month: 'short' })).replace(',', '');
const DMY = { day: 'numeric', month: 'short', year: 'numeric' }, WDM = { weekday: 'short', day: 'numeric', month: 'short' };
const two = (n) => String(n).padStart(2, '0');
// Shop time (Perth, UTC+8 all year), corrected to the server's clock, whatever this phone is set to.
const server = { skew: 0 }, nowMs = () => Date.now() + server.skew, perth = (ms) => new Date(ms + 288e5).toISOString();
const today = () => perth(nowMs()).slice(0, 10);
const clock = (t) => { const m = /^(\d+):(\d+)/.exec(t || ''); if (!m) return t || ''; const h = Number(m[1]); return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' am' : ' pm'); };
const relDay = (s) => { const n = daysBetween(today(), s); return n === 0 ? 'Today' : n === -1 ? 'Yesterday' : n === 1 ? 'Tomorrow' : fmtDay(s, s.slice(0, 4) === today().slice(0, 4) ? WDM : Object.assign({}, WDM, { year: 'numeric' })); };
const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const wdIndex = (s) => (toDate(s).getUTCDay() + 6) % 7;
const weekOf = (d) => addDays(d, -wdIndex(d));
const sum = (list, f) => list.reduce((t, x) => t + (f(x) || 0), 0);
const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const bg = (c) => 'background:' + (c && c[0] === '-' ? 'var(' + c + ')' : c);
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} }, del: (k) => { try { localStorage.removeItem(k); } catch (e) {} } };

// h('div.card', { onclick }, child, 'text', [more]) builds an element. Text is always set as text, never as HTML.
function h(tag, props, ...kids) {
  if (props != null && (typeof props !== 'object' || props.nodeType || Array.isArray(props))) { kids.unshift(props); props = null; }
  const [t, ...cls] = tag.split('.'); const e = document.createElement(t || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const k in props || {}) {
    const v = props[k]; if (v == null) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k === 'cls') { if (v) e.className = (e.className + ' ' + v).trim(); }
    else if (k in e && !/^(list|form|width|height)$/.test(k)) e[k] = v; else e.setAttribute(k, v);
  }
  kids.flat(9).forEach((c) => { if (c != null && c !== false && c !== '') e.append(c); });
  return e;
}
const ICONS = {
  home: '<path d="M4 11.2 12 4l8 7.2V19a1.6 1.6 0 0 1-1.6 1.6H5.6A1.6 1.6 0 0 1 4 19z"/><path d="M9.6 20.4v-5.6h4.8v5.6"/>',
  sales: '<rect x="3.6" y="12.4" width="4" height="8" rx="1.2"/><rect x="10" y="7.8" width="4" height="12.6" rx="1.2"/><rect x="16.4" y="3.6" width="4" height="16.8" rx="1.2"/>',
  costs: '<path d="M5.4 3.6h13.2v16.8l-2.2-1.5-2.2 1.5-2.2-1.5-2.2 1.5-2.2-1.5-2.2 1.5z"/><path d="M9 8.4h6M9 12.4h6"/>',
  till: '<rect x="2.8" y="6" width="18.4" height="12" rx="2.4"/><circle cx="12" cy="12" r="2.7"/><path d="M6.2 9.4v.01M17.8 14.6v.01"/>',
  cal: '<rect x="3.6" y="5" width="16.8" height="15.4" rx="3"/><path d="M3.6 10h16.8M8 3.2v3.4M16 3.2v3.4"/>',
  people: '<circle cx="9" cy="8.4" r="3.4"/><path d="M2.8 19.4c.5-3.4 2.9-5.4 6.2-5.4s5.7 2 6.2 5.4M15.4 5.3a3.3 3.3 0 0 1 0 6.2M17.6 14.4c2 .7 3.2 2.4 3.6 5"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3.4v2.4M12 18.2v2.4M3.4 12h2.4M18.2 12h2.4M5.9 5.9l1.7 1.7M16.4 16.4l1.7 1.7M5.9 18.1l1.7-1.7M16.4 7.6l1.7-1.7"/>',
  right: '<path d="m9 5 7 7-7 7"/>', left: '<path d="m15 5-7 7 7 7"/>', updown: '<path d="m7.5 9.5 4.5-4.5 4.5 4.5M7.5 14.5 12 19l4.5-4.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', check: '<path d="m5 12.6 4.6 4.6L19 7.4"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  search: '<circle cx="10.6" cy="10.6" r="6.2"/><path d="m15.2 15.2 4.8 4.8"/>', out: '<path d="M12 15V4M7.6 8.2 12 3.8l4.4 4.4M5 14.6V18a2.4 2.4 0 0 0 2.4 2.4h9.2A2.4 2.4 0 0 0 19 18v-3.4"/>', put: '<path d="M12 3.8V15M7.6 10.6 12 15l4.4-4.4M5 14.6V18a2.4 2.4 0 0 0 2.4 2.4h9.2A2.4 2.4 0 0 0 19 18v-3.4"/>',
  camera: '<path d="M4.4 7.4h3l1.5-2.2h6.2l1.5 2.2h3a1.6 1.6 0 0 1 1.6 1.6v8.8a1.6 1.6 0 0 1-1.6 1.6H4.4a1.6 1.6 0 0 1-1.6-1.6V9a1.6 1.6 0 0 1 1.6-1.6z"/><circle cx="12" cy="13" r="3.4"/>'
};
const icon = (n, cls) => { const t = document.createElement('template'); t.innerHTML = '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" aria-hidden="true">' + ICONS[n] + '</svg>'; return t.content.firstChild; };
const dot = (c) => h('span.dot', { style: bg(c) });

let toastTimer;
function toast(text) { const t = $('#toast'); t.textContent = text; t.classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 3200); }

const sec = (title, body, o) => h('section.sec', title || (o && o.right) ? h('header', title ? h('h2', title) : h('span'), o && o.right) : null, body, o && o.foot ? h('p.foot', o.foot) : null);
const list = (...rows) => h('div.list', rows);
// One line of a grouped list: { dot, lead, t, s, v, vs, bar, go, strong }
function row(o) {
  const e = h(o.href ? 'a.row' : o.go ? 'button.row' : 'div.row', { cls: o.cls, onclick: o.go, href: o.href, type: o.go && !o.href ? 'button' : null },
    o.lead || (o.dot ? dot(o.dot) : null),
    h('span.mid', h('span.t', { cls: o.tcls }, o.t), o.s ? h('span.s', { cls: o.clip ? 'clip' : '' }, o.s) : null, o.bar != null ? h('span.track', h('b', { style: 'width:' + Math.max(0, Math.min(100, o.bar * 100)) + '%;' + bg(o.color || '--tint') })) : null),
    o.v != null || o.vs ? h('span.end', o.v != null ? h('span.v', { cls: (o.soft ? 'soft ' : '') + (o.strong ? 'strong' : '') }, o.v) : null, o.vs ? h('span.s', o.vs) : null) : null,
    o.end, (o.go || o.href) && !o.plain ? icon('right', 'chev') : null);
  if (o.lead || o.dot) e.style.setProperty('--ins', o.ins || (o.dot ? '38px' : '74px'));
  return e;
}
const holdRow = (what, go) => Motion.hold(row({ t: 'Hold to remove ' + what, plain: true, cls: 'action del', go: () => {} }), go, () => ask('Remove this ' + what + '?', '', 'Remove'));
const action = (text, go, ic, wide) => row({ t: text, go, plain: true, cls: 'action', lead: ic ? (wide ? h('span.cal.clearbg', icon(ic)) : icon(ic)) : null, ins: wide ? '74px' : '52px' });
const empty = (title, text) => h('div.list', h('div.empty', title ? h('b', title) : null, text));
const stat = (label, val, sub, c) => h('div', h('div.lbl', c ? dot(c) : null, label), h('div.val', val), sub ? h('div.sub', sub) : null);
const stats = (...s) => { const k = s.filter(Boolean); return h('div.stats', { cls: k.length > 2 && k.some((x) => $('.val', x).textContent.length > 8) ? 'tight' : '', style: '--n:' + k.length }, k); };
const fig = (label, big, cap) => h('div.fig', h('div.lbl', label), h('div.big', big), cap ? h('div.cap', cap) : null);
function seg(opts, value, on, label) {
  const at = opts.findIndex((o) => o[0] === value);
  const e = h('div.seg', { role: 'group', 'aria-label': label, style: '--n:' + opts.length + ';--at:' + at }, at < 0 ? null : h('i'));
  opts.forEach(([v, t], i) => e.append(h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: () => {
    e.style.setProperty('--at', i); [...e.querySelectorAll('button')].forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); if (v !== value) { value = v; on(v); }
  } }, t)));
  return e;
}
const slide = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200;
// A native picker hiding behind nicer text, so the phone's own wheel or menu opens.
function pick(opts, value, on, label, face, cls) {
  const s = h('select', { 'aria-label': label, onchange: () => on(s.value) }, opts.map(([v, t]) => h('option', { value: v }, t))); s.value = value;
  return h('span.pick', { cls }, face || h('span', (opts.find((o) => o[0] === value) || ['', ''])[1]), icon('updown'), s);
}
const sheets = [];
function closeDialog(d) {
  if (!d.open || d.classList.contains('closing')) return;
  d.classList.add('closing'); const i = sheets.indexOf(d); if (i >= 0) sheets.splice(i, 1);
  setTimeout(() => { d.close(); d.remove(); if (d.after) d.after(); if (!sheets.length) hooks.closed(); }, slide ? Motion.slide : 0);
}
// { title, body, save: { text, go }, cancel, tall, onclose }. `go` returns nothing when it worked, or the words to show when it didn't.
function sheet(o) {
  let dirty = false; const err = h('p.err', { role: 'alert', hidden: true });
  const d = h('dialog.sheet', { cls: o.tall ? 'tall' : '', 'aria-label': o.title });
  const go = o.save ? h('button.go', { type: 'submit' }, o.save.text || 'Save') : null;
  const cancel = h('button', { type: 'button', onclick: () => closeDialog(d) }, o.cancel || (o.save ? 'Cancel' : 'Close'));
  const head = h('div.shead', h('span.grab'), cancel, h('h2', o.title), go), body = h('div.sbody', o.body, err);
  const form = h('form', { noValidate: true, style: 'display:contents', autocomplete: 'off' }, head, body); d.append(form);
  d.error = (t) => { err.textContent = t || ''; err.hidden = !t; if (t) err.scrollIntoView({ block: 'nearest' }); };
  form.addEventListener('submit', async (ev) => {
    ev.preventDefault(); if (!o.save || go.disabled) return; d.error(''); go.disabled = true;
    let msg; try { msg = await o.save.go(); } catch (e) { msg = 'Something went wrong. Try again.'; }
    go.disabled = false; if (msg) d.error(msg); else closeDialog(d);
  });
  d.touch = () => { dirty = true; }; d.addEventListener('input', d.touch);
  d.addEventListener('cancel', (ev) => { ev.preventDefault(); closeDialog(d); });
  d.addEventListener('click', (ev) => { if (ev.target === d && !dirty) closeDialog(d); });
  // Pull the top of the sheet down to close it, unless something has been typed.
  let y0 = null, dy = 0; const fl = Motion.flick();
  head.addEventListener('pointerdown', (ev) => { if (ev.target.closest('button') || innerWidth >= 900) return; y0 = ev.clientY; dy = 0; fl.start(y0); head.setPointerCapture(ev.pointerId); d.style.transition = 'none'; });
  head.addEventListener('pointermove', (ev) => { if (y0 == null) return; dy = Math.max(0, ev.clientY - y0); fl.move(ev.clientY); d.style.transform = 'translateY(' + (dirty ? dy / 6 : dy) + 'px)'; });
  const drop = () => { if (y0 == null) return; y0 = null; d.style.transition = ''; if ((dy > 110 || (dy > 16 && fl.fast)) && !dirty) closeDialog(d); else { d.style.transition = 'transform .3s cubic-bezier(.2,.9,.3,1)'; d.style.transform = ''; } };
  head.addEventListener('pointerup', drop); head.addEventListener('pointercancel', drop);
  d.after = o.onclose; document.body.append(d); d.showModal(); sheets.push(d);
  if (!o.focus) { d.tabIndex = -1; d.focus(); } else if (o.focus.focus) o.focus.focus();
  d.shut = () => closeDialog(d); return d;
}
function ask(title, text, yes, no, safe) {
  return new Promise((done) => {
    let ans = false; const d = h('dialog.ask', { 'aria-label': title });
    d.append(h('h2', title), text ? h('p', text) : '', h('button.btn', { cls: safe ? 'fill' : 'no', type: 'button', onclick: () => { ans = true; closeDialog(d); } }, yes), h('button.btn', { type: 'button', onclick: () => closeDialog(d) }, no || 'Cancel'));
    d.addEventListener('cancel', (ev) => { ev.preventDefault(); closeDialog(d); }); d.addEventListener('click', (ev) => { if (ev.target === d) closeDialog(d); });
    d.after = () => done(ans); document.body.append(d); d.showModal(); sheets.push(d); d.tabIndex = -1; d.focus();
  });
}
if (window.visualViewport) { const kb = () => document.documentElement.style.setProperty('--kb', Math.max(0, innerHeight - visualViewport.height) + 'px'); visualViewport.addEventListener('resize', kb); }

// ---------- Form pieces ----------
const input = (o) => h('input', Object.assign({ type: 'text', autocomplete: 'off' }, o));
const field = (label, inp) => { inp.setAttribute('aria-label', label); return h('label.row.f', h('span', label), inp); };
const area = (label, value) => { const t = h('textarea', { placeholder: label, value: value || '', rows: 4, 'aria-label': label }); return { el: h('div.row.f', t), get value() { return t.value.trim(); } }; };
function when(label, type, value, optional) {
  const inp = h('input', { type, value: value || '', 'aria-label': label }), txt = h('span'), pill = h('span.pillval', txt, inp);
  const clear = optional ? h('button.clear', { type: 'button', 'aria-label': 'Clear date', onclick: () => { inp.value = ''; draw(); inp.dispatchEvent(new Event('input', { bubbles: true })); } }, icon('x')) : null;
  const draw = () => { const v = inp.value; txt.textContent = v ? (type === 'date' ? fmtDay(v, Object.assign({ weekday: 'short' }, DMY)) : clock(v)) : 'Add date'; pill.classList.toggle('none', !v); if (clear) clear.hidden = !v; };
  inp.addEventListener('input', draw); inp.addEventListener('change', draw);
  inp.addEventListener('click', () => { try { if (matchMedia('(pointer: fine)').matches) inp.showPicker(); } catch (e) {} }); draw();
  return { el: h('div.row.f.when', h('span', label), pill, clear), get value() { return inp.value; }, set(v) { inp.value = v; draw(); } };
}

const parseMoney = (s) => { const t = String(s).replace(/[$,\s]/g, ''); return /^\d*\.?\d*$/.test(t) && /\d/.test(t) ? Math.round(Number(t) * 100) / 100 : null; };
function bigAmount(value) {
  const inp = input({ inputMode: 'decimal', placeholder: '0.00', 'aria-label': 'Amount in dollars', value: value || '' });
  const ghost = h('b', { 'aria-hidden': 'true' }), fit = () => { ghost.textContent = inp.value || '0.00'; }; inp.maxLength = 10; inp.addEventListener('input', fit); fit();
  return { el: h('label.amt', h('span', '$'), h('div', ghost, inp)), input: inp, get value() { return parseMoney(inp.value); }, set(v) { inp.value = v ? v.toFixed(2) : ''; fit(); } };
}

export { $, bigAmount, parseMoney, DMY, ICONS, WD, WDM, action, addDays, area, ask, bg, clock, closeDialog, count, daysBetween, dot, empty, field, fig, fmtDay, h, holdRow, hooks, icon, input, iso, list, ls, money, money2, newId, nowMs, pct, perth, pick, plural, relDay, row, sec, seg, server, sheet, sheets, stat, stats, sum, toDate, toast, today, two, wdIndex, weekOf, when };
