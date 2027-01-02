(async function () {
  'use strict';
  // ---------- Small helpers ----------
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
  const fmtDay = (s, o) => Motion.date(toDate(s), Object.assign({ timeZone: 'UTC' }, o || { day: 'numeric', month: 'short' }));
  const DMY = { day: 'numeric', month: 'short', year: 'numeric' }, WDM = { weekday: 'short', day: 'numeric', month: 'short' };
  const two = (n) => String(n).padStart(2, '0');
  // The date and time on this phone, not UTC: before 8am in Perth those are different days.
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
  const nowHHMM = () => { const d = new Date(); return two(d.getHours()) + ':' + two(d.getMinutes()); };
  const clock = (t) => { const m = /^(\d+):(\d+)/.exec(t || ''); if (!m) return t || ''; const h = Number(m[1]); return (h % 12 || 12) + ':' + m[2] + (h < 12 ? ' am' : ' pm'); };
  const relDay = (s) => { const n = daysBetween(today(), s); return n === 0 ? 'Today' : n === -1 ? 'Yesterday' : n === 1 ? 'Tomorrow' : fmtDay(s, s.slice(0, 4) === today().slice(0, 4) ? WDM : Object.assign({}, WDM, { year: 'numeric' })); };
  const WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const wdIndex = (s) => (toDate(s).getUTCDay() + 6) % 7;
  const weekOf = (d) => addDays(d, -wdIndex(d));
  const sum = (list, f) => list.reduce((t, x) => t + (f(x) || 0), 0);
  const newId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const col = (c) => (c && c[0] === '-' ? css(c) : c);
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

  // ---------- Data built into the page ----------
  const view = $('#view');
  // Everything here comes from the server, which only answers managers. Anyone else is sent back to the front page.
  const out = () => { if (!stores.some((x) => x.q.length)) wipe(); location.replace('/'); return new Promise(() => {}); };
  const wipe = () => { try { Object.keys(localStorage).filter((k) => k.startsWith('mgf-') && k !== 'mgf-theme').forEach((k) => localStorage.removeItem(k)); } catch (e) {} try { caches.delete('mgf'); } catch (e) {} Motion.keep(); };
  async function call(name, body) {
    const res = await fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}), cache: 'no-store' });
    if (res.status === 401 || res.status === 403) return out(); const j = await res.json().catch(() => ({})); if (!res.ok) { const e = new Error(j.error || 'Something went wrong. Try again.'); e.status = res.status; throw e; } return j;
  }
  let D, salesVer = 0, TEAM = null; const stores = [];
  // The last sales numbers are kept on this phone, so opening is quick and only a new version is downloaded. Signing out removes them.
  const kept = { get: async () => { try { const r = await (await caches.open('mgf')).match('/kept-sales'); return r ? await r.json() : null; } catch (e) { return null; } }, set: async (v) => { try { await (await caches.open('mgf')).put('/kept-sales', new Response(JSON.stringify(v))); } catch (e) {} } };
  // Coming across from the front page, what's already on the phone is shown at once and checked just after.
  let quick = false; const seen = Motion.kept();
  try { const k = await kept.get(); if (k && seen) { D = k.data; salesVer = k.ver; TEAM = seen[1]; quick = true; } else { const [f, t] = await Promise.all([call('fileGet', { path: 'sales', have: k ? k.ver : undefined }), call('state').catch(() => null)]); if (f.same && k) D = k.data; else { D = f.data; kept.set({ ver: f.ver, data: f.data }); } salesVer = f.ver; TEAM = t; if (t) Motion.keep(t.now - Date.now(), t); } } catch (e) {}
  if (!D || !D.abacus) { view.replaceChildren(h('div.empty', h('b', 'Couldn’t load the numbers'), 'Check your connection and try again.'), h('button.btn', { type: 'button', onclick: () => location.reload() }, 'Try again')); return; }
  try { if (TEAM && TEAM.me) localStorage.setItem('mgf-side', TEAM.me.name); } catch (e) {}
  // Dishes renamed on the till on 29 Dec 2026: older weeks count under the new name.
  const RENAMED = { 'Tropicano Philly': 'Tropicana Philly', 'Tropicano Burger': 'Tropicana Burger', 'Tropicano Dog': 'Tropicana Dog', 'Honey Bee Fries': 'Honey Bae Fries', 'Hot Stuff Fries': 'Hot Shot Fries', 'Honey Bae Philly': 'Honey Garlic Philly', 'Hotshot Fries': 'Hot Shot Fries', 'Hotshot Philly': 'Hot Shot Philly', 'Hotshot Burger': 'Hot Shot Burger', 'Hotshot Dog': 'Hot Shot Dog', 'Bigsmoke Philly': 'Big Smoke Philly', 'Bigsmoke Burger': 'Big Smoke Burger', 'Bigsmoke Dog': 'Big Smoke Dog', 'Bigsmoke Burrito': 'Big Smoke Burrito' };
  const AB = D.abacus.days, NO = D.nextorder.days, ABW = Object.fromEntries(Object.entries(D.abacus.weeks).map(([w, rows]) => [w, rows.map(([n, ...x]) => [RENAMED[n] || n, ...x])])), through = D.through, firstDay = D.firstMonday;
  const loadedDay = today(), thisMonday = weekOf(loadedDay);
  // Weeks run Monday to Sunday. A week counts as complete once its Sunday is in the data.
  const weeks = []; for (let m = firstDay; m <= through || m <= thisMonday; m = addDays(m, 7)) weeks.push(m);
  // Each source arrives on its own day (Uber Eats only once a week), so D.missing lists what hasn't come in yet for a date.
  // A lone DoorDash day that was skipped doesn't hold up its week: DoorDash sometimes never sends a day's email.
  const MISS = D.missing || {}, SRC = ['Dine in', 'Uber Eats', 'DoorDash', 'Website orders'];
  const lacks = (d) => (d > through ? [] : MISS[d] || []);
  let ddTo = through; while (ddTo > firstDay && lacks(ddTo).includes('DoorDash')) ddTo = addDays(ddTo, -1);
  const waits = (d) => lacks(d).filter((x) => x !== 'DoorDash' || d > ddTo);
  const allIn = (d) => d <= through && !waits(d).length;
  const complete = (m) => { for (let i = 0; i < 7; i++) if (!allIn(addDays(m, i))) return false; return true; };
  let fullTo = through; while (fullTo > firstDay && !allIn(fullTo)) fullTo = addDays(fullTo, -1);
  const catTo = Object.keys(D.nextorder.days).filter((d) => (D.nextorder.days[d].cat || []).length).sort().pop() || '';
  const latestComplete = weeks.filter(complete).pop() || weeks[weeks.length - 1];
  const weekSpan = (m, year) => { const e = addDays(m, 6), same = m.slice(0, 7) === e.slice(0, 7); return fmtDay(m, same ? { day: 'numeric' } : undefined) + ' – ' + fmtDay(e, year ? DMY : undefined); };
  const weekNick = (m) => (m === thisMonday ? 'This week' : m === addDays(thisMonday, -7) ? 'Last week' : m === latestComplete ? 'Latest full week' : m > through ? 'No sales yet' : daysBetween(m, thisMonday) / 7 + ' weeks ago');

  const state = { week: latestComplete, coWeek: latestComplete, roWeek: thisMonday, roDay: loadedDay, period: '4', cmp: '', range: '56', style: 'bars', from: '', to: '', itemsBy: 'group', q: '', breakdown: 'cat', open: {} };
  try { const s = JSON.parse(ls.get('mgf-sales') || '{}'); ['period', 'range', 'style', 'itemsBy'].forEach((k) => { if (s[k]) state[k] = s[k]; }); } catch (e) {}
  if (!['1', '4', '13', 'all'].includes(state.period)) state.period = '4';
  if (!['7', '28', '56', '91', '182', 'all'].includes(state.range)) state.range = '56';
  const save = () => ls.set('mgf-sales', JSON.stringify({ period: state.period, range: state.range, style: state.style, itemsBy: state.itemsBy }));

  const daysOf = (mon, n) => Array.from({ length: n }, (_, i) => addDays(mon, i));
  const ab = (d) => AB[d] || { s: 0, t: 0, d: 0, h: [], pay: {} };
  const no = (d) => NO[d] || { s: 0, o: 0, d: 0, ch: {}, pay: {}, cat: [] };
  // Dine in vs deliveries by order type, whichever system took the order:
  // DoorDash and Uber Eats paid on Abacus are deliveries; walk-in, pickup and dine-in taken on Next Order are dine in.
  const SHOP = ['Walk-in', 'Pickup', 'Dine-in'];
  const spCache = {};
  const sp = (d) => {
    if (spCache[d]) return spCache[d];
    const a = ab(d), n = no(d), pay = a.pay || {};
    const abDel = Math.min(a.s, (pay.DoorDash || 0) + (pay['Uber Eats'] || 0));
    const abDelO = a.s > 0 ? Math.round(a.t * abDel / a.s) : 0;
    let shopV = 0, shopN = 0, chV = 0;
    for (const [k, [v, c]] of Object.entries(n.ch || {})) { chV += v; if (SHOP.includes(k)) { shopV += v; shopN += c; } }
    // Next Order's order-type totals are before some adjustments, so split its sales in the same proportions.
    const nShop = chV > 0 ? n.s * shopV / chV : 0;
    return (spCache[d] = { dine: a.s - abDel + nShop, del: abDel + (n.s - nShop), dineO: a.t - abDelO + shopN, delO: abDelO + (n.o - shopN) });
  };
  const salesOf = (days) => sum(days, (d) => sp(d).dine + sp(d).del);
  const change = (a, b) => (b ? a / b - 1 : null);
  const hourName = (x) => { x = x % 24; return (x % 12 || 12) + (x < 12 ? ' am' : ' pm'); };
  // Day trade runs from 5am until 4pm; everything else, including after midnight, is evening.
  const DAY_START = 5, DAY_END = 16;
  const hourTotals = (days) => { const t = Array(24).fill(0); days.forEach((d) => (ab(d).h || []).forEach((v, i) => { t[i] += v; })); return t; };
  const dayEvening = (days) => { let d = 0, e = 0; hourTotals(days).forEach((v, i) => { if (i >= DAY_START && i < DAY_END) d += v; else e += v; }); return { d, e }; };
  const catTotals = (days) => {
    const m = new Map(); days.forEach((d) => (no(d).cat || []).forEach(([n, q, v]) => { const c = m.get(n) || { name: n, q: 0, v: 0 }; c.q += q; c.v += v; m.set(n, c); }));
    return [...m.values()].filter((c) => c.v > 0).sort((a, b) => b.v - a.v);
  };

  // ---------- Shared lists ----------
  // Every change is kept on this phone first, then sent; if there's no signal it waits in a queue and goes up later.
  const readList = async (path) => { const f = await call('fileGet', { path }); return { data: f.data || {}, ver: f.ver }; };
  const writeList = (path, data, ver) => call('filePut', { path, data, ver });

  function makeStore(path, key, lists) {
    const S = { path, base: {}, q: [], busy: false, failed: false, at: 0 };
    const fix = (d) => { const o = Object.assign({}, d); lists.forEach((l) => { o[l] = (Array.isArray(o[l]) ? o[l] : []).filter(Boolean); }); return o; };
    const applyOps = (d, ops) => {
      const o = fix(d);
      ops.forEach((p) => {
        if (p.t === 'add') { if (!o[p.l].some((x) => x.id === p.v.id)) o[p.l] = o[p.l].concat([p.v]); }
        else if (p.t === 'set') o[p.l] = o[p.l].map((x) => (x.id === p.id ? Object.assign({}, x, p.v) : x));
        else if (p.t === 'del') o[p.l] = o[p.l].filter((x) => x.id !== p.id);
      });
      return o;
    };
    let raw = {}; try { raw = JSON.parse(ls.get(key) || '{}') || {}; } catch (e) {}
    S.base = fix(raw); delete S.base.q; if (Array.isArray(raw.q)) S.q = raw.q;
    let seen = null;
    const recompute = () => { seen = applyOps(S.base, S.q); ls.set(key, JSON.stringify(Object.assign({}, S.base, { q: S.q }))); };
    recompute();
    S.get = (l) => seen[l];
    S.waiting = (id) => S.q.some((p) => (p.v && p.v.id === id) || p.id === id);
    const took = (data) => { S.base = fix(data); S.at = Date.now(); };
    let chain = Promise.resolve();
    const run = (fn) => { const p = chain.then(fn, fn); chain = p.catch(() => {}); return p; };
    async function send() {
      while (S.q.length) {
        const ops = S.q.slice();
        for (let tries = 0; ; tries++) {
          try {
            const { data, ver } = await readList(path), next = applyOps(data, ops);
            await writeList(path, next, ver);
            S.q = S.q.slice(ops.length); took(next); break;
          } catch (e) { if (e.status === 409 && tries < 5) { await new Promise((r) => setTimeout(r, 250 * (tries + 1))); continue; } throw e; }
        }
        recompute();
      }
    }
    S.sync = (force) => run(async () => {
      if (!S.q.length && !force && Date.now() - S.at < 20e3) return true;
      S.busy = true; const look = () => JSON.stringify([seen, S.q.length]), before = look();
      try {
        if (S.q.length) await send(); else { took((await readList(path)).data); recompute(); }
        S.failed = false;
      } catch (e) { S.failed = true; }
      S.busy = false; if (look() !== before) changed(); statusChanged();
      return !S.failed;
    });
    S.do = (op) => { S.q.push(op); recompute(); changed(); return S.sync(); };
    S.add = (l, v, m) => S.do({ t: 'add', l, v, m }); S.set = (l, id, v, m) => S.do({ t: 'set', l, id, v, m }); S.del = (l, id, m) => S.do({ t: 'del', l, id, m });
    stores.push(S); return S;
  }
  const TILL = makeStore('till-data.json', 'mgf-till', ['counts', 'outs', 'low', 'ins']);
  const EXPS = makeStore('expenses-live.json', 'mgf-exp-live', ['entries']);
  const EVTS = makeStore('events-live.json', 'mgf-events-live', ['entries', 'settings']);
  const MENU = makeStore('menu-todo.json', 'mgf-menu-todo', ['entries']);
  const BUYS = makeStore('shopping-list.json', 'mgf-shopping', ['entries']);
  const IDEAS = makeStore('video-ideas.json', 'mgf-video-ideas', ['entries']);
  const waitingCount = () => sum(stores, (s) => s.q.length);
  const syncAll = (force) => Promise.all(stores.map((s) => s.sync(force))).then((r) => r.every(Boolean));
  // What to tell someone right after they save something.
  const saved = (p, text) => { toast(text); p.then((ok) => { if (!ok) toast('No connection. It’ll send by itself later.'); }); };

  const PEOPLE = ['Sajed', 'Safia', 'Shifa', 'Sumaiya'];

  // ---------- Costs and roster ----------
  // Off until real hours go in: the planned roster isn't close to who actually works, so it and its wages stay hidden.
  const ROSTER_ON = false, LEFT = ROSTER_ON ? 'Left over' : 'Left before wages';
  const RD = D.roster || {}, ROLES = RD.roles || {}, RO = (ROSTER_ON ? RD.rosters || [] : []).slice().sort((a, b) => (a.from < b.from ? -1 : 1));
  // A roster applies from its Monday until a newer one starts.
  // Morning shifts are on the roster but the shop only opens at night for now. They count from the day mornings open.
  const morningsFrom = () => (EVTS.get('settings').find((x) => x.id === 'mornings') || {}).date || '';
  function rosterAt(w) {
    const r = RO.filter((x) => x.from <= w).pop(); if (!r) return null;
    const from = morningsFrom(), shut = from ? daysBetween(w, from) : 7; if (shut <= 0) return r;
    const am = r.shifts.filter((s) => s.name === 'Morning'), rest = r.shifts.filter((s) => s.name !== 'Morning');
    if (shut >= 7) return Object.assign({}, r, { shifts: rest, closed: am });
    // Opening partway through the week: only count the days from then on.
    const keep = (list, blank) => list.map((v, k) => (k < shut ? blank : v));
    const part = am.map((s) => {
      const hrs = (row, all) => sum(row.map((c, k) => (c && (all || k >= shut) ? hoursOf(s.times[k]) : 0)), (v) => v), staff = {}, personCost = {};
      Object.entries(s.staff).forEach(([n, row]) => { staff[n] = keep(row, ''); personCost[n] = hrs(row, true) ? ((s.personCost || {})[n] || 0) * hrs(row) / hrs(row, true) : 0; });
      return Object.assign({}, s, { times: keep(s.times, ''), cost: keep(s.cost, 0), staff, personCost });
    });
    return Object.assign({}, r, { shifts: part.concat(rest) });
  }
  // Wages only count as a cost once that week's sales are in, so costs and sales always cover the same days.
  const rosterFor = (w) => (complete(w) ? rosterAt(w) : null);
  const wagesOf = (r) => (r ? sum(r.shifts, (s) => sum(s.cost, (v) => v)) : 0);
  const hoursOf = (t) => {
    const m = String(t).replace(/\s/g, '').match(/^(\d+)(am|pm)?-(\d+)(am|pm)$/i); if (!m) return 0;
    const ap2 = m[4].toLowerCase(), ap1 = (m[2] || ap2).toLowerCase(), f = (n, ap) => (Number(n) % 12) + (ap === 'pm' ? 12 : 0);
    let d = f(m[3], ap2) - f(m[1], ap1); if (d <= 0) d += 24; return d;
  };
  const shiftTime = (t) => String(t).replace('-', ' – ').replace(/(\d)(am|pm)/g, '$1 $2');
  const roleName = (code) => (ROLES[code] ? ROLES[code][0] : code), ROLE_COL = { g: '#F07818', m: '#F07818', f: '#F2C230', d: '#F6E3C0', c: '#D41A10', k: '#7E4526' }, roleCol = (code) => ROLE_COL[code] || '#9C8D7E';
  const roleChip = (code) => h('span.role', { title: roleName(code), style: bg(roleCol(code)) + ';color:' + ('ck'.includes(code) ? '#fff' : '#1a0e0c') }, code === 'u' ? 'On' : roleName(code).split(/[ /]/)[0]);

  const EX = D.expenses || {}, EXC = EX.categories || {}, ITEM = {};
  Object.entries(EXC).forEach(([cat, c]) => Object.keys(c.items || {}).forEach((it) => { ITEM[it] = cat; }));
  // Three groups, the same everywhere: wages red, stock gold, bills cream.
  const catColor = (c) => (c === 'Wages' ? '--dine' : STOCK.includes(c) ? '--deliv' : '--sand');
  const catLabel = (c) => (c === 'Uncategorized' ? 'Other' : c);
  const STOCK = ['Meat & Poultry', 'Dairy', 'Produce', 'Pantry & Dry Goods', 'Drinks', 'Snacks & Confectionery', 'Frozen & Bakery', 'Packaging'];
  let SCANNED = [];
  const allEx = () => (EX.entries || []).concat(SCANNED, EXPS.get('entries')).filter((e) => e && e.date);
  const catOf = (e) => ITEM[e.item] || e.category || 'Other';
  const expWeek = (w) => allEx().filter((e) => weekOf(e.date) === w).map((e) => Object.assign({}, e, { cat: catOf(e), amount: Number(e.amount) || 0 }));
  const costsOf = (w) => { const r = rosterFor(w), wages = wagesOf(r), ex = expWeek(w), other = sum(ex, (e) => e.amount); return { r, wages, ex, other, total: wages + other }; };
  const firstCostWeek = () => [RO.length ? RO[0].from : null].concat(allEx().map((e) => weekOf(e.date))).filter(Boolean).sort()[0];

  // ---------- Payouts: what delivery customers paid vs what the apps paid out ----------
  const PW = (D.payouts && D.payouts.weeks) || {};
  function pocketWeek(w) {
    const days = daysOf(w, 7), p = PW[w] || {}, ddGap = !!p.DoorDash && days.some((d) => lacks(d).includes('DoorDash')), dd = ddGap ? null : p.DoorDash, ue = p['Uber Eats'], di = p['Uber Eats (Dessert Island)'];
    const u = (k) => (ue ? ue[k] : 0) + (di ? di[k] : 0);
    // DoorDash's emails give only the payout, so its sales come from our own records for the same days.
    const ddSales = dd ? sum(days, (d) => ((no(d).ch || {}).DoorDash || [0])[0] + ((ab(d).pay || {}).DoorDash || 0)) : 0;
    const r = { w, ddGap, has: !!(dd || ue || di), ddSales, ddPay: dd ? dd.payout : 0, ueSales: u('gross'), uePay: u('payout'), ueMk: -u('marketing'), ueFee: -u('fees'), ueAm: -u('amend') };
    r.spent = r.ddSales + r.ueSales; r.pocket = r.ddPay + r.uePay; r.taken = Math.max(0, r.spent - r.pocket);
    return r;
  }
  // Delivery sales by app across both systems.
  function appTotals(days) {
    const m = {}, add = (k, v, n) => { m[k] = m[k] || { name: k, v: 0, n: 0 }; m[k].v += v; m[k].n += n; };
    days.forEach((d) => {
      Object.entries(no(d).ch || {}).forEach(([k, [v, n]]) => { if (!SHOP.includes(k)) add(k === 'Delivery' ? 'Next Order delivery' : k, v, n); });
      const pay = ab(d).pay || {}; if (pay.DoorDash) add('DoorDash (paid on Abacus)', pay.DoorDash, 0); if (pay['Uber Eats']) add('Uber Eats (paid on Abacus)', pay['Uber Eats'], 0);
    });
    return Object.values(m).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  }
  function chTotals(days) {
    const m = {}; days.forEach((d) => Object.entries(no(d).ch || {}).forEach(([k, [v, n]]) => { m[k] = m[k] || { name: k, v: 0, n: 0 }; m[k].v += v; m[k].n += n; }));
    return Object.values(m).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
  }
  const payTotals = (days, src) => { const m = {}; days.forEach((d) => Object.entries(src(d).pay || {}).forEach(([k, v]) => { m[k] = (m[k] || 0) + v; })); return Object.entries(m).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]).map(([name, v]) => ({ name, v })); };

  // ---------- Building blocks ----------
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
  const holdRow = (what, go) => Motion.hold(row({ t: 'Hold to remove ' + what, plain: true, cls: 'action center del', go: () => {} }), go, () => ask('Remove this ' + what + '?', '', 'Remove'));
  const action = (text, go, ic, wide) => row({ t: text, go, plain: true, cls: 'action', lead: ic ? (wide ? h('span.cal.clearbg', icon(ic)) : icon(ic)) : null, ins: wide ? '74px' : '52px' });
  // A list that starts short and grows when asked.
  function longList(key, rows, n) {
    if (rows.length <= n + 1 || state.open[key]) return list(rows);
    const box = list(rows.slice(0, n)); box.append(action('Show all ' + count(rows.length), () => { state.open[key] = true; box.replaceChildren(...rows); }));
    return box;
  }
  const ranked = (key, rows, color, sub, n) => { const max = Math.max(...rows.map((r) => r.v), 1); return rows.length ? longList(key, rows.map((r) => row({ t: r.name, s: sub ? sub(r) : null, v: money(r.v), cls: 'barrow', bar: r.v / max, color: r.color || color })), n || 6) : list(h('div.empty', 'Nothing recorded in this period.')); };
  const empty = (title, text) => h('div.list', h('div.empty', title ? h('b', title) : null, text));
  const stat = (label, val, sub, c) => h('div', h('div.lbl', c ? dot(c) : null, label), h('div.val', val), sub ? h('div.sub', sub) : null);
  const stats = (...s) => { const k = s.filter(Boolean); return h('div.stats', { cls: k.length > 2 && k.some((x) => $('.val', x).textContent.length > 8) ? 'tight' : '', style: '--n:' + k.length }, k); };
  const fig = (label, big, cap) => h('div.fig', h('div.lbl', label), h('div.big', big), cap ? h('div.cap', cap) : null);
  const legend = (...i) => h('ul.legend', i.map(([c, t]) => h('li', dot(c), t)));
  // "▲ 12%" in green or red. For costs a rise is the bad direction.
  const delta = (a, b, flip) => { const c = change(a, b); if (c == null) return null; if (Math.abs(c) < .005) return h('span', 'Same'); const up = c >= 0; return h('span', { cls: (up !== !!flip ? 'up' : 'down') }, (up ? '▲ ' : '▼ ') + Math.abs(c * 100).toFixed(0) + '%'); };
  const versus = (a, b, label) => (b ? h('span', delta(a, b), Math.abs(change(a, b)) < .005 ? ' as ' + label : ' vs ' + label + ', ' + money(b)) : 'Nothing to compare for ' + label);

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
  const weekOpts = () => weeks.slice().reverse().map((m) => [m, weekSpan(m, true) + (complete(m) ? '' : m > through ? ' (no sales yet)' : ' (so far)')]);
  function stepper(value, on) {
    const i = weeks.indexOf(value);
    return h('div.stepper',
      h('button.round', { type: 'button', 'aria-label': 'Previous week', disabled: i <= 0, onclick: () => on(weeks[i - 1]) }, icon('left')),
      pick(weekOpts(), value, on, 'Week', h('span', h('b', weekSpan(value, value.slice(0, 4) !== thisMonday.slice(0, 4))), h('small', weekNick(value)))),
      h('button.round', { type: 'button', 'aria-label': 'Next week', disabled: i >= weeks.length - 1, onclick: () => on(weeks[i + 1]) }, icon('right')));
  }

  // ---------- Charts: bars (stacked, with an optional grey comparison) or lines ----------
  let drawLater = [];
  const chart = (rows, o) => { const box = h('div.chart', { style: 'min-height:' + (o.h || 210) + 'px' }); drawLater.push(() => drawChart(box, rows, o)); return box; };
  function drawChart(box, rows, o) {
    box.replaceChildren();
    if (!rows.length) { box.append(h('div.empty', 'No sales in this period.')); return; }
    const NS = 'http://www.w3.org/2000/svg', line = o.type === 'line', W = Math.max(260, box.clientWidth), H = o.h || 210, mt = o.peak ? 22 : 8, mb = 22;
    const stack = (r) => sum(o.series, (s) => r[s.key]);
    let max = Math.max(1, ...(line ? rows.flatMap((r) => o.series.map((s) => r[s.key] || 0)) : rows.map((r) => Math.max(stack(r), o.ghost ? r[o.ghost] || 0 : 0))));
    const step = Math.pow(10, Math.floor(Math.log10(max / 3))), nice = [1, 2, 2.5, 5, 10].map((m) => m * step).find((s) => max / s <= 3.4) || step * 10;
    max = Math.ceil(max / nice - 1e-9) * nice;
    const tf = (v) => (v >= 1000 ? '$' + (v / 1000).toLocaleString('en-AU', { maximumFractionDigits: 1 }) + 'k' : '$' + v);
    const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('role', 'img'); svg.setAttribute('tabindex', '0');
    svg.setAttribute('aria-label', (o.title || 'Chart') + '. ' + rows.length + ' values. Use the left and right arrow keys to read them.'); box.append(svg);
    const mk = (n, a, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); (p || svg).append(e); return e; };
    const ticks = []; for (let v = 0; v <= max + 1e-9; v += nice) ticks.push(v);
    const probe = mk('text', {}); let mr = 0; ticks.forEach((t) => { probe.textContent = tf(t); mr = Math.max(mr, probe.getComputedTextLength()); }); mr += 8;
    probe.textContent = rows.map(o.label).reduce((a, b) => (b.length > a.length ? b : a), ''); const lw = probe.getComputedTextLength() + 12; probe.remove();
    const PW2 = W - mr, y = (v) => H - mb - (v / max) * (H - mb - mt);
    ticks.forEach((t) => { mk('line', { x1: 0, x2: PW2, y1: y(t), y2: y(t), stroke: css('--sep'), 'stroke-width': 1 }); if (t || line) mk('text', { x: W, y: y(t), 'text-anchor': 'end', dy: '.32em' }).textContent = tf(t); });
    const sx = PW2 / rows.length, cx = (i) => (i + .5) * sx, every = Math.max(1, Math.ceil(lw / sx));
    rows.forEach((r, i) => { if ((rows.length - 1 - i) % every === 0) mk('text', { x: Math.min(PW2 - lw / 2 + 8, Math.max(lw / 2 - 6, cx(i))), y: H - 4, 'text-anchor': 'middle' }).textContent = o.label(r); });
    const groups = [];
    if (line) {
      o.series.forEach((s) => {
        mk('path', { d: rows.map((r, i) => (i ? 'L' : 'M') + cx(i).toFixed(1) + ' ' + y(r[s.key] || 0).toFixed(1)).join(' '), fill: 'none', stroke: col(s.color), 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
        mk('circle', { cx: cx(rows.length - 1), cy: y(rows[rows.length - 1][s.key] || 0), r: 4, fill: col(s.color) });
      });
    } else {
      const gh = !!o.ghost, bw = Math.min(sx * (gh ? .78 : .68), gh ? 40 : 26);
      // Rounded top, square foot.
      const bar = (x, w, v0, v1, c, top, g) => { const a = y(v1), b = Math.max(y(v0), a + 1), r = top ? Math.min(5, w / 2, b - a) : 0; mk('path', { d: `M${x} ${b}V${a + r}Q${x} ${a} ${x + r} ${a}H${x + w - r}Q${x + w} ${a} ${x + w} ${a + r}V${b}Z`, fill: col(c) }, g); };
      rows.forEach((r, i) => {
        const g = mk('g', { class: 'grow', style: 'animation-delay:' + Math.min(i * 14, 250) + 'ms' }); groups.push(g);
        let x = cx(i) - bw / 2, w = bw;
        if (gh) { const gw = (bw - 2) * .42; if (r[o.ghost] > 0) bar(x, gw, 0, r[o.ghost], '--ghost', true, g); x += gw + 2; w = bw - gw - 2; }
        const live = o.series.filter((s) => (r[s.key] || 0) > 0); let base = 0;
        live.forEach((s, j) => { const v = r[s.key], gap = j ? 2 / (H - mb - mt) * max : 0; bar(x, w, Math.min(base + gap, base + v), base + v, s.color, j === live.length - 1, g); base += v; });
      });
      if (o.peak) { const i = rows.reduce((b, r, j) => (stack(r) > stack(rows[b]) ? j : b), 0), v = stack(rows[i]); if (v > 0) { const t = mk('text', { class: 'peak', x: cx(i), y: y(Math.max(v, o.ghost ? rows[i][o.ghost] || 0 : 0)) - 7, 'text-anchor': 'middle' }); t.textContent = money(v); const half = t.getComputedTextLength() / 2; t.setAttribute('x', Math.min(PW2 - half, Math.max(half, cx(i)))); } }
    }
    // Touch and drag, hover, or arrow keys to read a value.
    const rule = mk('line', { y1: mt - 4, y2: H - mb, stroke: css('--ink3'), 'stroke-width': 1, opacity: 0 });
    const dots = line ? o.series.map((s) => mk('circle', { r: 5, fill: col(s.color), stroke: css('--card'), 'stroke-width': 2, opacity: 0 })) : [];
    const tip = h('div.tip', { hidden: true }); box.append(tip); let at = -1;
    const hide = () => { if (at < 0) return; at = -1; tip.hidden = true; rule.setAttribute('opacity', 0); dots.forEach((d) => d.setAttribute('opacity', 0)); groups.forEach((g) => g.removeAttribute('opacity')); };
    const show = (i) => {
      if (i === at) return; at = i; const r = rows[i], f = o.fmt || money2, ln = (c, a, b) => h('div', c ? dot(c) : null, h('span', a), h('span', b));
      tip.replaceChildren(h('b', o.head(r)), ...o.series.filter((s) => o.series.length < 4 || r[s.key]).map((s) => ln(o.series.length > 1 ? s.color : null, s.name, f(r[s.key] || 0))), ...(o.extra ? o.extra(r) : []).map(([a, b, c]) => ln(c, a, b)));
      tip.hidden = false; const x = cx(i) * box.clientWidth / W, tw = tip.offsetWidth, room = box.clientWidth;
      tip.style.left = (x + 14 + tw <= room ? x + 14 : x - 14 - tw >= 0 ? x - 14 - tw : Math.max(0, Math.min(room - tw, x - tw / 2))) + 'px';
      if (line) { rule.setAttribute('x1', cx(i)); rule.setAttribute('x2', cx(i)); rule.setAttribute('opacity', 1); dots.forEach((d, j) => { d.setAttribute('cx', cx(i)); d.setAttribute('cy', y(r[o.series[j].key] || 0)); d.setAttribute('opacity', 1); }); }
      groups.forEach((g, j) => g.setAttribute('opacity', j === i ? 1 : .35));
    };
    const idx = (ev) => { const b = svg.getBoundingClientRect(); return Math.max(0, Math.min(rows.length - 1, Math.floor((ev.clientX - b.left) * W / b.width / sx))); };
    let again = false, mouse = false;
    svg.addEventListener('pointerdown', (ev) => { mouse = ev.pointerType === 'mouse'; again = idx(ev) === at; show(idx(ev)); });
    svg.addEventListener('pointermove', (ev) => show(idx(ev)));
    svg.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') hide(); });
    if (o.onpick) svg.addEventListener('click', () => { if ((mouse || again) && at >= 0) o.onpick(rows[at]); });
    svg.addEventListener('keydown', (ev) => { if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); show(Math.max(0, Math.min(rows.length - 1, (at < 0 ? (ev.key === 'ArrowRight' ? -1 : rows.length) : at) + (ev.key === 'ArrowRight' ? 1 : -1)))); } else if (ev.key === 'Enter' && o.onpick && at >= 0) o.onpick(rows[at]); });
    svg.addEventListener('blur', hide); box.hideTip = hide;
  }
  document.addEventListener('pointerdown', (ev) => document.querySelectorAll('.chart').forEach((c) => { if (c.hideTip && !c.contains(ev.target)) c.hideTip(); }));

  // ---------- Sheets ----------
  const sheets = [];
  function closeDialog(d) {
    if (!d.open || d.classList.contains('closing')) return;
    d.classList.add('closing'); const i = sheets.indexOf(d); if (i >= 0) sheets.splice(i, 1);
    setTimeout(() => { d.close(); d.remove(); if (d.after) d.after(); if (!sheets.length) flushRender(); }, slide ? Motion.slide : 0);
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
    return { el: h('div.row.f.when', h('span', label), pill, clear), get value() { return inp.value; } };
  }
  const parseMoney = (s) => { const t = String(s).replace(/[$,\s]/g, ''); return /^\d*\.?\d*$/.test(t) && /\d/.test(t) ? Math.round(Number(t) * 100) / 100 : null; };
  function bigAmount(value) {
    const inp = input({ inputMode: 'decimal', placeholder: '0.00', 'aria-label': 'Amount in dollars', value: value || '' });
    const ghost = h('b', { 'aria-hidden': 'true' }), fit = () => { ghost.textContent = inp.value || '0.00'; }; inp.maxLength = 10; inp.addEventListener('input', fit); fit();
    return { el: h('label.amt', h('span', '$'), h('div', ghost, inp)), input: inp, get value() { return parseMoney(inp.value); }, set(v) { inp.value = v ? v.toFixed(2) : ''; fit(); } };
  }
  function whoPicker(names, touch) {
    let who = ''; const btns = names.map((n) => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => { who = n; btns.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === n))); if (touch) touch(); } }, n));
    return { el: h('div.names', { role: 'group', 'aria-label': 'Name' }, btns), get value() { return who; } };
  }

  // ---------- Where things are ----------
  const TABS = [['today', 'Today', 'home', ['today']], ['sales', 'Sales', 'sales', ['week', 'abacus', 'nextorder']], ['costs', 'Costs', 'costs', ROSTER_ON ? ['roster', 'shifts', 'items', 'shopping'] : ['roster', 'items', 'shopping']], ['till', 'Till', 'till', ['till']], ['planning', 'Planning', 'cal', ['planning']]];
  const SUBS = { week: 'Total', abacus: 'Dine in', nextorder: 'Deliveries', roster: 'Costs', shifts: 'Roster', items: 'Items', shopping: 'Shopping' };
  const tabOf = (r) => TABS.find((t) => t[3].includes(r));
  const lastSub = { sales: 'week', costs: 'roster' }, scrolls = {};
  let route = '';
  const goTo = (r) => { if (location.hash === '#' + r) render(); else location.hash = r; };
  const head = (title, over) => h('div.title', h('div', over ? h('div.over', over) : null, h('h1', title)), h('button.avatar', { type: 'button', 'aria-label': 'Settings', onclick: openSettings }, h('img', { src: '/icons/icon-192.png', alt: '' })));
  const subSeg = (tab, label) => seg(tabOf(tab)[3].map((r) => [r, SUBS[r]]), tab, (r) => setTimeout(() => goTo(r), slide), label);
  const srcTo = (k) => { let d = through; while (d > firstDay && lacks(d).includes(k)) d = addDays(d, -1); return d; };
  // "16 – 20 Dec" style runs of dates.
  const runs = (dd) => { const out = []; dd.forEach((d) => { const r = out[out.length - 1]; if (r && addDays(r[1], 1) === d) r[1] = d; else out.push([d, d]); }); return out.map(([a, b]) => (a === b ? fmtDay(a) : (a.slice(0, 7) === b.slice(0, 7) ? fmtDay(a, { day: 'numeric' }) : fmtDay(a)) + ' – ' + fmtDay(b))).join(', '); };
  const notIn = (days, only) => { const p = SRC.filter((k) => !only || only.includes(k)).map((k) => [k, days.filter((d) => lacks(d).includes(k))]).filter(([, x]) => x.length); return p.length ? 'Not in yet: ' + p.map(([k, x]) => k + ' (' + runs(x) + ')').join(', ') + '.' : ''; };
  const numbersTo = () => {
    const e = ['Dine in', 'Uber Eats', 'DoorDash'].map((k) => [k, srcTo(k)]);
    const base = e.every(([, d]) => d === e[0][1]) ? 'Sales numbers go up to ' + fmtDay(e[0][1], { weekday: 'long', day: 'numeric', month: 'long' }) + '.' : e.map(([k, d]) => k + ' to ' + fmtDay(d, WDM)).join(', ') + '.';
    const holes = SRC.map((k) => { const to = srcTo(k), x = Object.keys(MISS).filter((d) => d < to && lacks(d).includes(k)).sort(); return x.length ? k + ' (' + runs(x) + ')' : ''; }).filter(Boolean);
    return base + (holes.length ? ' Missing: ' + holes.join(', ') + '.' : '');
  };

  // ---------- Today ----------
  const lastCount = () => TILL.get('counts').slice().sort((a, b) => ((a.date + a.time) < (b.date + b.time) ? 1 : -1))[0];
  const tillButtons = () => h('div.btns', h('button.btn.fill.wide', { type: 'button', onclick: () => openCash('count') }, 'Count the till'), h('button.btn', { type: 'button', onclick: () => openCash('in') }, 'Put cash in'), h('button.btn', { type: 'button', onclick: () => openCash('out') }, 'Take cash out'));
  const countedBy = (c) => (c ? 'Counted by ' + c.person + ', ' + relDay(c.date).replace(/^(To|Yes)/, (x) => x.toLowerCase()) + ' at ' + clock(c.time) : 'Nothing counted yet');
  // Checks a count against the one before it: that count, plus cash sales, plus cash put in, less cash taken out.
  // Abacus only gives cash for a whole day, so a count made mid-shift gets a range, worked out from that day's hourly sales.
  // Cash put in could not be recorded before this date, so earlier counts can't be checked fairly.
  const CHECK_FROM = '2026-12-27';
  function cashIn(d, from, to) {
    const a = ab(d), K = (a.pay || {}).Cash || 0, H = a.h || []; if (!K) return [0, 0]; if (from <= 0 && to >= 24) return [K, K];
    if (!H.some((v) => v > 0)) return [0, K];
    let inside = 0, outside = 0; H.forEach((v, i) => { if (!(v > 0)) return; if (i + 1 > from && i < to) inside += v + .5; if (i < from || i + 1 > to) outside += v + .5; });
    return [Math.max(0, K - outside), Math.min(K, inside)];
  }
  function checkCount(c) {
    if (!c || c.date < CHECK_FROM) return null; const at = (e) => e.date + e.time, hr = (t) => { const [x, y] = t.split(':').map(Number); return x + y / 60; };
    const was = TILL.get('counts').filter((x) => at(x) < at(c)).sort((a, b) => (at(a) < at(b) ? 1 : -1))[0]; if (!was) return null;
    const got = (l) => sum(TILL.get(l).filter((o) => at(o) > at(was) && at(o) <= at(c)), (o) => o.amount), put = got('ins'), out = got('outs'); let lo = 0, hi = 0;
    for (let d = was.date; d <= c.date; d = addDays(d, 1)) {
      if (d > through || lacks(d).includes('Dine in')) return { was, put, out, wait: d };
      if (ab(d).s > 0 && !Object.keys(ab(d).pay || {}).length) return { was, put, out, blank: d };
      const [a, b] = cashIn(d, d === was.date ? hr(was.time) : 0, d === c.date ? hr(c.time) : 24); lo += a; hi += b;
    }
    const base = was.amount + put - out, r = { was, put, out, lo, hi, from: base + lo, to: base + hi }, over = c.amount - r.to, short = r.from - c.amount, exact = hi - lo < 1;
    r.say = short >= 1 ? (exact ? '' : 'At least ') + money2(short) + ' short' : over >= 1 ? (exact ? '' : 'At least ') + money2(over) + ' over' : exact ? 'Matches sales' : 'Counted mid-shift'; r.off = short >= 1 ? 'short' : over >= 1 ? 'over' : ''; r.exact = exact;
    return r;
  }
  const checkText = (c, r) => !r ? '' : r.wait ? 'Gets checked once dine in sales for ' + fmtDay(r.wait) + ' are in' : r.blank ? 'Can’t be checked. Cash sales for ' + fmtDay(r.blank) + ' aren’t in Abacus’s report' : r.say === 'Counted mid-shift' ? 'Counted mid-shift, so it can’t be checked exactly' : r.say;
  const checkCap = (c, onlyOff) => { const r = checkCount(c); return !r || (onlyOff && !r.off) ? null : h('div.cap.s', { style: 'font-size:15px;margin-top:-8px;' + (r.off ? 'font-weight:600' : 'color:var(--ink2)'), cls: r.off === 'short' ? 'down' : '' }, checkText(c, r)); };
  function tillSince(c, l) { return c ? TILL.get(l || 'outs').filter((o) => o.date + o.time > c.date + c.time) : []; }
  const eventWhen = (e) => { const n = daysBetween(today(), e.date); return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 0 ? plural(-n, 'day') + ' ago' : n < 14 ? 'In ' + n + ' days' : n < 60 ? 'In ' + Math.round(n / 7) + ' weeks' : 'In ' + Math.round(n / 30.4) + ' months'; };
  const upcoming = () => EVTS.get('entries').filter((e) => e.date && e.date >= today()).sort((a, b) => (a.date < b.date ? -1 : 1));
  const calTile = (date) => (date ? h('span.cal', h('small', fmtDay(date, { month: 'short' })), h('b', fmtDay(date, { day: 'numeric' }))) : h('span.cal', icon('cal')));

  function shiftBlock(s, i) {
    const on = Object.entries(s.staff).filter(([, r]) => r[i]);
    return h('div.shift', h('header', h('b', s.name), h('span', shiftTime(s.times[i] || ''))), on.length ? h('div.people', on.map(([n, r]) => h('span.person', { title: roleName(r[i]) }, dot(roleCol(r[i])), n))) : h('span.s', s.times[i] ? 'Nobody rostered' : 'Not open yet'));
  }
  // ---------- The team, in short. The full screens are on the front page's side ----------
  const teamName = (id) => (TEAM.people.find((p) => p.id === id) || {}).name || 'Someone';
  function joinBanner() {
    if (!TEAM) return null; const q = TEAM.requests, f = TEAM.fixes.length, a = TEAM.away.filter((x) => x.state === 'asked').length, n = q.length + f + a; if (!n) return null;
    const what = [f ? plural(f, 'time') + ' to check' : '', a ? plural(a, 'time off request') : ''].filter(Boolean).join(' and ');
    return h('div.banner', h('div', h('b', q.length === 1 ? q[0].name + ' wants to join' : q.length ? q.length + ' people want to join' : what[0].toUpperCase() + what.slice(1)), h('p', q.length ? (what ? 'Also ' + what + '.' : 'Check it’s really them, then let them in.') : 'Your staff are waiting for an answer.')), h('a.btn.fill', { href: '/#team' }, 'Check'));
  }
  const workday = () => new Date(Date.now() + 4 * 36e5).toISOString().slice(0, 10);      // Perth time, and the work day runs until 4am
  function teamSec() {
    if (!TEAM) return null; const on = TEAM.open, shifts = TEAM.shifts.filter((s) => s.date === workday()), low = TEAM.stock.filter((x) => x.state === 'low' || x.state === 'out'), t = (id) => h('span.cal', { style: 'height:46px' }, icon(id)), due = TEAM.team.filter((p) => p.role === 'staff' && !((TEAM.paid || {})[p.id] && TEAM.paid[p.id].upto >= addDays(weekOf(today()), -1)));
    return sec('Team', list(
      row({ lead: t('people'), t: on.length ? plural(on.length, 'person', 'people') + ' working now' : 'Nobody is clocked in', s: on.length ? on.map((o) => teamName(o.person_id) + (o.brk_at ? ' (on a break)' : '')).join(', ') : null, v: TEAM.fix.length ? count(TEAM.fix.length) + ' to fix' : null, soft: true, href: '/#team' }),
      row({ lead: t('cal'), t: 'Shifts', s: shifts.length ? 'Today: ' + [...new Set(shifts.map((s) => teamName(s.person_id)))].join(', ') : 'None today', clip: true, href: '/#shifts' }),
      row({ lead: t('check'), t: 'Tasks', href: '/#tasks' }),
      row({ lead: t('till'), t: 'Pay', v: due.length ? count(due.length) + ' to pay' : null, soft: true, href: '/#pay' }),
      row({ lead: t('costs'), t: 'Stock', s: low.length ? low.map((x) => x.name).join(', ') : null, clip: true, v: low.length ? count(low.length) + ' low' : null, soft: true, href: '/#stock' })));
  }
  const loadTeam = () => call('state').then((j) => { const was = JSON.stringify([TEAM && TEAM.fixes, TEAM && TEAM.away, TEAM && TEAM.requests, TEAM && TEAM.open, TEAM && TEAM.stock, TEAM && TEAM.shifts, TEAM && TEAM.fix, TEAM && TEAM.paid, TEAM && TEAM.team]); TEAM = j; Motion.keep(j.now - Date.now(), j); if ((route === 'today' || route === 'items') && was !== JSON.stringify([j.fixes, j.away, j.requests, j.open, j.stock, j.shifts, j.fix, j.paid, j.team])) changed(); }).catch(() => {});

  function viewToday() {
    const t = today(), c = lastCount(), since = tillSince(c), put = tillSince(c, 'ins'), R = rosterAt(weekOf(t)), i = wdIndex(t);
    const days = daysOf(latestComplete, 7), prev = daysOf(addDays(latestComplete, -7), 7), S = salesOf(days), P = salesOf(prev);
    const ev = upcoming(), undated = EVTS.get('entries').filter((e) => !e.date), todo = MENU.get('entries').filter((m) => !m.done), buy = BUYS.get('entries').filter((x) => !x.done);
    const evRows = ev.slice(0, 3).map((e) => row({ lead: calTile(e.date), t: e.title, s: e.notes || null, clip: true, v: eventWhen(e), soft: true, go: () => openEvent(e) }));
    if (undated.length) evRows.push(row({ lead: calTile(''), t: plural(undated.length, 'event') + ' without a date', s: undated.map((e) => e.title).join(', '), clip: true, href: '#planning' }));
    evRows.push(row({ lead: h('span.cal', icon('check')), t: 'Menu updates', v: todo.length ? count(todo.length) + ' to do' : 'All done', soft: true, href: '#planning' }));
    if (buy.length) evRows.push(row({ lead: h('span.cal', icon('costs')), t: 'Shopping list', s: buy.map((x) => x.text).join(', '), clip: true, v: count(buy.length) + ' to buy', soft: true, href: '#shopping' }));
    return [
      head('Today', fmtDay(t, { weekday: 'long', day: 'numeric', month: 'long' })), joinBanner(),
      h('div.cols',
        h('section.sec', h('div.card', fig('In the till', c ? money2(c.amount) : '—', countedBy(c)), checkCap(c, true), since.length || put.length ? h('div.cap.s', { style: 'color:var(--ink2);font-size:15px;margin-top:-8px' }, [since.length ? money2(sum(since, (o) => o.amount)) + ' taken out' : '', put.length ? money2(sum(put, (o) => o.amount)) + ' put in' : ''].filter(Boolean).join(', ') + ' since then') : null, lowNow().length ? h('a.link', { href: '#till', style: 'align-self:start' }, 'Running low: ' + lowNow().map(coin).join(', ')) : null, tillButtons())),
        R ? sec('Working today', h('div.card', R.shifts.map((s) => shiftBlock(s, i))), { right: h('a.link', { href: '#shifts' }, 'Roster') }) : null,
        teamSec(),
        sec('Coming up', list(evRows), { right: h('a.link', { href: '#planning' }, 'Planning') }),
        sec('Sales', h('div.card', fig(weekSpan(latestComplete), money(S), versus(S, P, 'the week before')),
          chart(days.map((d, k) => ({ d, wd: WD[k], a: sp(d).dine, n: sp(d).del })), Object.assign({ title: 'Sales by day', h: 170, peak: true, series: SALES2, label: (r) => r.wd, head: (r) => fmtDay(r.d, { weekday: 'long', day: 'numeric', month: 'short' }), extra: (r) => [['Total', money2(r.a + r.n)]] })),
          legend(['--dine', 'Dine in'], ['--deliv', 'Deliveries'])), { right: h('a.link', { href: '#week' }, 'Details'), foot: numbersTo() }))
    ];
  }

  // ---------- Sales: dine in and deliveries together ----------
  const SALES2 = [{ key: 'a', name: 'Dine in', color: '--dine' }, { key: 'n', name: 'Deliveries', color: '--deliv' }];
  function viewWeek() {
    const m = state.week, days = daysOf(m, 7), own = state.cmp && state.cmp !== m, cm = own ? state.cmp : addDays(m, -7), prev = daysOf(cm, 7);
    const cl = own ? weekSpan(cm) : 'the week before', f = (dd, k) => sum(dd, (d) => sp(d)[k]);
    const A = f(days, 'dine'), N = f(days, 'del'), pA = f(prev, 'dine'), pN = f(prev, 'del'), oA = f(days, 'dineO'), oN = f(days, 'delO'), poA = f(prev, 'dineO'), poN = f(prev, 'delO');
    const part = !complete(m), odd = part || !complete(cm), late = notIn(days), chg = (a, b) => (odd ? null : delta(a, b)), T = A + N, P = pA + pN, CW = costsOf(m), CP = costsOf(cm);
    const cmpPick = pick([['', 'The week before']].concat(weekOpts()), state.cmp, (v) => { state.cmp = v; render(); }, 'Compare with', h('span', own ? weekSpan(cm) : 'Week before'), 'tinted');
    const top = [head('Sales'), subSeg('week', 'Sales'), stepper(m, (v) => { state.week = v; render(); })];
    if (T <= 0) return top.concat(empty('No sales for this week yet', numbersTo()), trendSection());
    const rows = days.map((d, i) => ({ d, wd: WD[i], a: sp(d).dine, n: sp(d).del, ta: sp(d).dineO, tn: sp(d).delO, c: ab(prev[i]).s + no(prev[i]).s, cd: prev[i] }));

    const hero = h('div.card', fig('Total sales', money(T), part ? 'So far. Not every sale is in yet.' : odd ? 'Not every sale is in for ' + cl : versus(T, P, cl)),
      chart(rows, { title: 'Sales by day', h: 220, peak: true, ghost: 'c', series: SALES2, label: (r) => r.wd, head: (r) => fmtDay(r.d, { weekday: 'long', day: 'numeric', month: 'short' }), extra: (r) => [['Total', money2(r.a + r.n)], [fmtDay(r.cd, WDM), money2(r.c), '--ghost'], ['Orders', count(r.ta + r.tn)]] }),
      legend(['--dine', 'Dine in'], ['--deliv', 'Deliveries'], ['--ghost', own ? weekSpan(cm) : 'Week before']),
      stats(stat('Dine in', money(A), chg(A, pA), '--dine'), stat('Deliveries', money(N), chg(N, pN), '--deliv'), stat('Orders', count(oA + oN), chg(oA + oN, poA + poN))), late ? h('div.cap.s', { style: 'color:var(--ink2);font-size:13px;line-height:18px' }, late) : null);

    const hl = [], item = (t, v, vs) => hl.push(row({ t, v, vs, cls: 'wrapv' }));
    const best = rows.slice().sort((a, b) => b.a + b.n - a.a - a.n)[0];
    if (!part) item('Best day', fmtDay(best.d, { weekday: 'long' }), money(best.a + best.n));
    const quiet = rows.filter((r) => r.d <= through && r.a + r.n > 0).sort((a, b) => a.a + a.n - b.a - b.n)[0];
    if (!part && quiet && quiet !== best) item('Quietest day', fmtDay(quiet.d, { weekday: 'long' }), money(quiet.a + quiet.n));
    const it = (ABW[m] || []).slice().sort((a, b) => b[3] - a[3])[0]; if (it) item('Top item in store', it[0], count(it[2]) + ' sold, ' + money(it[3]));
    const cat = days.every((d) => no(d).s <= 0 || (no(d).cat || []).length) && catTotals(days)[0]; if (cat) item('Top online category', cat.name, count(cat.q) + ' sold, ' + money(cat.v));
    const hoursIn = !part && days.every((d) => ab(d).s <= 0 || (ab(d).h || []).some(Boolean)), hrs = hourTotals(days), bh = hrs.indexOf(Math.max(...hrs)); if (hoursIn && hrs[bh] > 0) item('Busiest hour in store', hourName(bh) + ' – ' + hourName(bh + 1), money(hrs[bh]) + ' over the week');
    const de = dayEvening(days), dep = dayEvening(prev);
    if (hoursIn && de.d > 0) item('Day and evening', money(de.d) + ' day', money(T - de.d) + ' evening');
    item('Orders', count(oA) + ' dine in', count(oN) + ' deliveries');
    if (!part) item('Deliveries share', pct(N / T) + ' of sales', P && !odd ? pct(pN / P) + (own ? ' in ' + weekSpan(cm) : ' the week before') : null);
    const pw = pocketWeek(m); if (pw.has && pw.spent > 0) item('Kept from delivery apps', pct(pw.pocket / pw.spent), money(pw.pocket) + ' of ' + money(pw.spent));

    const topItem = (w) => { const x = (ABW[w] || []).slice().sort((a, b) => b[3] - a[3])[0]; return x ? x[0] : '—'; };
    const bestDay = (dd) => { const b = dd.map((d) => [d, sp(d).dine + sp(d).del]).sort((x, y) => y[1] - x[1])[0]; return b[1] > 0 ? fmtDay(b[0], { weekday: 'short' }) + ' ' + money(b[1]) : '—'; };
    const dash = (v) => (v ? money(v) : '—'), W = CW.total, pW = CP.total;
    const cr = [['Total sales', T, P, money], ['Dine in', A, pA, money], ['Deliveries', N, pN, money], ['Orders', oA + oN, poA + poN, count], ['Per order', oA + oN ? T / (oA + oN) : 0, poA + poN ? P / (poA + poN) : 0, money2],
      ...(hoursIn && (de.d > 0 || dep.d > 0) ? [['Daytime', de.d, dep.d, money], ['Evening', T - de.d, P - dep.d, money]] : []), ['Best day', part ? '—' : bestDay(days), complete(cm) ? bestDay(prev) : '—']]; if (topItem(m) !== '—' || topItem(cm) !== '—') cr.push(['Top item in store', topItem(m), topItem(cm)]);
    if (W || pW) cr.splice(5, 0, ...(ROSTER_ON ? [['Wages', CW.wages, CP.wages, dash, 1], ['Other costs', CW.other, CP.other, dash, 1]] : []), ['Total costs', W, pW, dash, 1], [ROSTER_ON ? LEFT : 'Before wages', W && !part ? T - W : 0, pW && complete(cm) ? P - pW : 0, dash]);
    const cmpT = h('table.cmp', h('thead', h('tr', h('th', h('span.vh', 'Measure')), h('th', weekSpan(m)), h('th', weekSpan(cm)), h('th', 'Change'))),
      h('tbody', cr.map(([n, a, b, g, inv]) => { const neg = g && a && b && (a < 0 || b < 0), c = odd || !g || !a || !b ? null : neg ? a - b : change(a, b), same = c != null && (neg ? Math.abs(c) < 1 : Math.abs(c) < .005), nw = g || n === 'Best day' ? 'nw' : ''; return h('tr', h('td', n), h('td', { cls: nw }, g ? g(a) : a), h('td', { cls: nw }, g ? g(b) : b), h('td.nw', c == null ? '' : same ? 'Same' : h('span', { cls: (c >= 0) !== !!inv ? 'up' : 'down' }, (c >= 0 ? '+' : '−') + (neg ? money(Math.abs(c)) : Math.abs(c * 100).toFixed(0) + '%')))); })));

    const dayNote = (r) => {
      const no = lacks(r.d).map((k) => (k === 'Dine in' || k === 'Website orders' ? k.toLowerCase() : k)), got = [r.ta || (r.tn && !no.includes('dine in')) ? count(r.ta) + ' dine in' : '', r.tn || (r.ta && !no.length) ? plural(r.tn, 'delivery', 'deliveries') : ''].filter(Boolean).join(', ');
      return no.length ? (got ? got + '. Waiting for ' : 'Waiting for ') + (no.length > 1 ? no.slice(0, -1).join(', ') + ' and ' : '') + no[no.length - 1] : got || 'No orders';
    };
    const each = rows.map((r) => (r.d > through ? row({ t: fmtDay(r.d, WDM), v: '—', soft: true }) : row({ t: fmtDay(r.d, WDM), s: dayNote(r), v: lacks(r.d).length && r.a + r.n <= 0 ? '—' : money2(r.a + r.n), vs: lacks(r.d).length && r.a + r.n <= 0 ? null : money2(r.a) + ' + ' + money2(r.n), soft: lacks(r.d).length > 0 })));
    each.push(row({ t: part ? 'So far' : 'Whole week', tcls: 'strong', s: plural(oA + oN, 'order'), v: money2(T), strong: true, vs: money2(A) + ' + ' + money2(N) }));
    return top.concat(
      hero,
      W && !part ? list(row({ t: ROSTER_ON ? 'Sales after costs' : 'Left before wages', s: money(W) + ' in costs, ' + pct(W / T) + ' of sales', v: money(T - W), strong: true, go: () => { state.coWeek = m; goTo('roster'); } })) : null,
      h('div.cols', sec('Highlights', list(hl)), sec('Compared', h('div.list.scroll', cmpT), { right: cmpPick, foot: odd ? 'Changes show once all the sales are in for both weeks.' : null })),
      trendSection(),
      sec('Each day', list(each), { foot: 'The second line is dine in plus deliveries. Sales include GST and are after discounts.' }));
  }

  // ---------- Sales over time ----------
  function rangeDays() {
    if (state.range === 'custom') {
      let a = state.from || addDays(through, -27), b = state.to || through; if (a > b) [a, b] = [b, a]; if (a < firstDay) a = firstDay; if (b > through) b = through; if (a > b) a = b;
      return daysOf(a, daysBetween(a, b) + 1);
    }
    const n = state.range === 'all' ? daysBetween(firstDay, fullTo) + 1 : Number(state.range);
    return daysOf(addDays(fullTo, -(n - 1)), n).filter((d) => d >= firstDay);
  }
  function trendSection() {
    const box = h('div.card'), wrap = sec('Over time', box, { right: pick([['7', 'Past week'], ['28', 'Past 4 weeks'], ['56', 'Past 2 months'], ['91', 'Past 3 months'], ['182', 'Past 6 months'], ['all', 'Everything'], ['custom', 'Choose dates…']], state.range, (v) => { state.range = v; if (v === 'custom') openRange(); else save(); render(); }, 'Date range', null, 'tinted') });
    const days = rangeDays(), n = days.length, prev = daysOf(addDays(days[0], -n), n), T = (dd) => sum(dd, (d) => ab(d).s + no(d).s), now = T(days), before = T(prev);
    // Up to 5 weeks shows days; longer ranges show Monday to Sunday weeks.
    const byDay = n <= 35; let rows;
    if (byDay) rows = days.map((d) => ({ k: d, a: sp(d).dine, n: sp(d).del, o: ab(d).t + no(d).o }));
    else { const m = new Map(); days.forEach((d) => { const wk = weekOf(d), r = m.get(wk) || { k: wk, a: 0, n: 0, o: 0, days: 0 }; r.a += sp(d).dine; r.n += sp(d).del; r.o += ab(d).t + no(d).o; r.days++; m.set(wk, r); }); rows = [...m.values()]; }
    rows.forEach((r) => { r.t = r.a + r.n; });
    const o = { title: 'Sales over time', h: 230, type: state.style === 'line' ? 'line' : 'bars', series: state.style === 'line' ? SALES2.concat([{ key: 't', name: 'Total', color: '--ink' }]) : SALES2,
      label: (r) => (n > 400 ? fmtDay(r.k, { month: 'short', year: '2-digit' }) : fmtDay(r.k)), head: (r) => (byDay ? fmtDay(r.k, Object.assign({ weekday: 'short' }, DMY)) : 'Week of ' + fmtDay(r.k, DMY) + (r.days < 7 ? ' (' + r.days + ' days)' : '')),
      extra: (r) => (state.style === 'line' ? [] : [['Total', money2(r.t)]]).concat([['Orders', count(r.o)]]), onpick: byDay ? null : (r) => { if (weeks.includes(r.k)) { state.week = r.k; scrollTo(0, 0); render(); } } };
    box.append(...[fig(fmtDay(days[0], DMY) + ' – ' + fmtDay(days[n - 1], DMY), money(now), notIn(days) || days.concat(prev).some((d) => waits(d).length) ? 'Not every sale is in' : prev[0] >= firstDay && before ? versus(now, before, 'the ' + n + ' days before') : plural(n, 'day')),
      state.range === 'custom' ? h('div', h('button.link', { type: 'button', onclick: openRange }, 'Change dates')) : null,
      seg([['bars', 'Bars'], ['line', 'Line']], o.type, (v) => { state.style = v; save(); setTimeout(render, slide); }, 'Chart style'), chart(rows, o),
      legend(...(state.style === 'line' ? [['--dine', 'Dine in'], ['--deliv', 'Deliveries'], ['--ink', 'Total']] : [['--dine', 'Dine in'], ['--deliv', 'Deliveries']]))].filter(Boolean));
    wrap.append(h('p.foot', byDay ? 'One bar or point for each day.' : 'One bar or point for each week. Tap a week to read it, then tap it again to open it.', notIn(days) ? ' ' + notIn(days) : null));
    return wrap;
  }
  function openRange() {
    const d = rangeDays(), a = when('From', 'date', state.from || d[0]), b = when('To', 'date', state.to || d[d.length - 1]);
    sheet({ title: 'Choose dates', body: [list(a.el, b.el), h('p.foot', { style: 'font-size:13px;color:var(--ink2);padding:0 12px' }, 'Sales go from ' + fmtDay(firstDay, DMY) + ' to ' + fmtDay(through, DMY) + '.')], save: { text: 'Show', go: () => { if (!a.value || !b.value) return 'Pick both dates.'; state.range = 'custom'; state.from = a.value; state.to = b.value; render(); } } });
  }

  // ---------- Dine in and Deliveries ----------
  const SYS = {
    abacus: { title: 'Dine in', color: '--dine', note: 'Customers in the shop: walk-in, dine-in, takeaway and pickup, whether rung up on Abacus or Next Order. DoorDash and Uber Eats orders paid on Abacus count as deliveries. Records start in April 2023.' },
    nextorder: { title: 'Deliveries', color: '--deliv', note: 'DoorDash, Uber Eats and online delivery orders, whether they came through Next Order or were paid on Abacus. Menu categories, order types and payments come from Next Order only.' }
  };
  function periodDays() {
    const i = weeks.indexOf(state.week), n = state.period === 'all' ? i + 1 : Math.min(Number(state.period), i + 1), start = addDays(state.week, -(n - 1) * 7);
    return { start, end: addDays(state.week, 6), n, days: daysOf(start, n * 7), weeksIn: weeks.slice(i - n + 1, i + 1) };
  }
  function viewSys(sys) {
    const S = SYS[sys], P = periodDays(), dine = sys === 'abacus', start = D.abacus.start, k = dine ? ['dine', 'dineO'] : ['del', 'delO'];
    const get = (d) => ({ s: sp(d)[k[0]], o: sp(d)[k[1]] }), mine = dine ? ['Dine in'] : SRC.slice(1), short = P.days.some((d) => d > through || waits(d).some((x) => mine.includes(x))), live = P.days.filter((d) => d <= through && d >= start && !lacks(d).some((x) => mine.includes(x)));
    const s = sum(P.days, (d) => get(d).s), o = sum(P.days, (d) => get(d).o), ps = sum(daysOf(addDays(P.start, -P.n * 7), P.n * 7), (d) => get(d).s), open = live.filter((d) => get(d).s > 0).length;
    const out = [head('Sales'), subSeg(sys, 'Sales'), stepper(state.week, (v) => { state.week = v; render(); }),
      seg([['1', 'Week'], ['4', '4 weeks'], ['13', '13 weeks'], ['all', 'All']], state.period, (v) => { state.period = v; save(); setTimeout(render, slide); }, 'How far back')];
    if (s <= 0) return out.concat(empty('No sales here yet', numbersTo()));
    const main = P.n === 1
      ? chart(P.days.map((d, i) => ({ d, wd: WD[i], v: get(d).s, o: get(d).o })), { title: S.title + ' by day', peak: true, series: [{ key: 'v', name: 'Sales', color: S.color }], label: (r) => r.wd, head: (r) => fmtDay(r.d, { weekday: 'long', day: 'numeric', month: 'short' }), extra: (r) => [['Orders', count(r.o)]] })
      : chart(P.weeksIn.map((m) => { const dd = daysOf(m, 7); return { m, v: sum(dd, (d) => get(d).s), o: sum(dd, (d) => get(d).o) }; }), { title: S.title + ' by week', peak: P.n < 30, series: [{ key: 'v', name: 'Sales', color: S.color }], label: (r) => (P.n > 60 ? fmtDay(r.m, { month: 'short', year: '2-digit' }) : fmtDay(r.m)), head: (r) => 'Week of ' + fmtDay(r.m, DMY), extra: (r) => [['Orders', count(r.o)], ['Average order', r.o ? money2(r.v / r.o) : '—']] });
    out.push(h('div.card', fig(fmtDay(P.start, P.start.slice(0, 4) === P.end.slice(0, 4) ? undefined : DMY) + ' – ' + fmtDay(P.end, DMY), money(s), short ? 'So far. Not every sale is in yet.' : versus(s, ps, P.n === 1 ? 'the week before' : 'the ' + P.n + ' weeks before')), main,
      stats(stat('Orders', count(o)), stat('Per order', o ? money2(s / o) : '—'), stat('Per day', open ? money(sum(live, (d) => get(d).s) / open) : '—', plural(open, 'day') + ' open')), notIn(P.days, mine) ? h('div.cap.s', { style: 'color:var(--ink2);font-size:13px;line-height:18px' }, notIn(P.days, mine)) : null));

    const wd = WD.map((w) => ({ w, t: 0, n: 0 })); live.forEach((d) => { const v = get(d).s; if (v > 0) { const i = wdIndex(d); wd[i].t += v; wd[i].n++; } });
    const weekday = sec('Average day', h('div.card', chart(wd.map((x) => ({ w: x.w, v: x.n ? x.t / x.n : 0, n: x.n })), { title: 'Average sales by weekday', peak: true, series: [{ key: 'v', name: 'Average', color: S.color }], label: (r) => r.w, head: (r) => r.w, extra: (r) => [['Days counted', count(r.n)]] })), { foot: 'Only counts days with sales.' });

    if (dine) {
      const m = new Map(), cats = new Map();
      P.weeksIn.forEach((w) => (ABW[w] || []).forEach(([n, cat, q, v]) => { const it = m.get(n) || { name: n, q: 0, v: 0, cat }; it.q += q; it.v += v; m.set(n, it); const c = cats.get(cat || 'Other') || { name: cat || 'Other', q: 0, v: 0 }; c.q += q; c.v += v; cats.set(c.name, c); }));
      const items = [...m.values()].filter((x) => x.v > 0).sort((a, b) => b.v - a.v), byQ = items.slice().sort((a, b) => b.q - a.q).slice(0, 20), sold = (r) => count(r.q) + ' sold', topBox = h('div'), lastItems = Object.keys(ABW).filter((w) => ABW[w].length).sort().pop();
      const drawTop = () => topBox.replaceChildren(state.topBy === 'q' ? (() => { const mx = byQ.length ? byQ[0].q : 1; return longList('topq', byQ.map((r) => row({ t: r.name, s: (r.cat ? r.cat + ', ' : '') + money2(r.v), v: sold(r), bar: r.q / mx, color: S.color })), 8); })() : ranked('topv', items.slice(0, 15), S.color, sold, 8)); drawTop();
      const hrs = hourTotals(live), od = live.filter((d) => (ab(d).h || []).some(Boolean)).length || 1, clockwise = hrs.map((_, i) => ({ hr: (i + DAY_START) % 24, v: hrs[(i + DAY_START) % 24] / od })), first = clockwise.findIndex((x) => x.v > 0), last = 23 - clockwise.slice().reverse().findIndex((x) => x.v > 0), de = dayEvening(live), dt = de.d + de.e || 1, pays = payTotals(P.days, ab), pt = sum(pays, (x) => x.v) || 1;
      out.push(h('div.cols',
        !items.length ? sec('Top items', list(h('div.empty', 'Abacus item lists haven’t been added for these weeks.'), lastItems ? action('Show the week of ' + fmtDay(lastItems, DMY), () => { state.week = lastItems; render(); }) : null)) : null,
        !items.length ? null : sec('Top items', topBox, { right: pick([['v', 'By sales'], ['q', 'By number sold']], state.topBy || 'v', (v) => { state.topBy = v; render(); }, 'Sort top items', null, 'tinted') }),
        !items.length ? null : sec('Categories', ranked('cats', [...cats.values()].filter((x) => x.v > 0).sort((a, b) => b.v - a.v), '--deliv', sold, 8)),
        first < 0 ? null : sec('Busiest hours', h('div.card', chart(clockwise.slice(first, last + 1), { title: 'Average sales by hour', peak: true, series: [{ key: 'v', name: 'Average', color: S.color }], label: (r) => hourName(r.hr), head: (r) => hourName(r.hr) + ' – ' + hourName(r.hr + 1) }),
          h('div', h('div.split', { role: 'img', 'aria-label': 'Day ' + pct(de.d / dt) + ', evening ' + pct(de.e / dt) }, de.d > 0 ? h('b', { style: 'flex:' + de.d / dt + ';' + bg('--deliv') }) : null, h('b', { style: 'flex:' + de.e / dt + ';' + bg('--dine') }))),
          stats(stat('Day', money(de.d), pct(de.d / dt), '--deliv'), stat('Evening', money(de.e), pct(de.e / dt), '--dine'))), { foot: 'Bars are the average for each day open. Day is ' + hourName(DAY_START) + ' to ' + hourName(DAY_END) + '; evening is the rest, including after midnight. In-store Abacus sales only.' }),
        weekday,
        sec('How customers paid', ranked('pay', pays, S.color, (r) => pct(r.v / pt)), { foot: 'Abacus payment types. Uber Eats here means orders rung up on the Abacus till.' })));
    } else {
      const pays = payTotals(P.days, no), pt = sum(pays, (x) => x.v) || 1;
      out.push(...pocketSections(P));
      out.push(h('div.cols',
        sec('Sales by app', ranked('apps', appTotals(P.days), S.color, (r) => (r.n ? plural(r.n, 'order') : null))),
        sec('Menu categories', ranked('ncat', catTotals(P.days), S.color, (r) => count(r.q) + ' sold', 8), { foot: P.end > catTo ? 'Categories go up to ' + fmtDay(catTo, DMY) + '. The daily emails only give totals.' : 'Next Order reports sales by category, not by single item.' }),
        weekday,
        sec('Order type', ranked('chan', chTotals(P.days), S.color, (r) => plural(r.n, 'order')), { foot: 'Walk-in, pickup and dine-in are orders taken in the shop through Next Order.' }),
        sec('How customers paid', ranked('npay', pays, '--deliv', (r) => pct(r.v / pt)), { foot: 'Delivery app orders are paid through the app. Next Order has no hourly history, so busiest hours aren’t shown here.' })));
    }
    out.push(h('p.foot', { style: 'font-size:13px;line-height:18px;color:var(--ink2);padding:0 16px' }, S.note));
    return out;
  }
  function pocketSections(P) {
    const rows = P.weeksIn.map(pocketWeek).filter((r) => r.has), kept = (a, b) => (b ? pct(a / b) : '—');
    if (!rows.length) return [sec('In your pocket', empty('No payouts for these weeks', 'Payouts start in May 2026.'))];
    const T = (k) => sum(rows, (r) => r[k]), spent = T('spent'), pocket = T('pocket'), us = T('ueSales') || 1;
    const detail = (r) => sheet({ title: 'Week of ' + fmtDay(r.w), body: [
      h('div.card', fig('You kept', kept(r.pocket, r.spent), money(r.pocket) + ' of ' + money(r.spent) + ' reached your bank')),
      r.ddGap ? sec('DoorDash', list(row({ t: 'Left out', s: 'A day of DoorDash sales is missing this week' }))) : sec('DoorDash', list(row({ t: 'Sales', v: money2(r.ddSales) }), row({ t: 'Paid to you', v: money2(r.ddPay) }), row({ t: 'Kept', v: kept(r.ddPay, r.ddSales), strong: true }))),
      sec('Uber Eats', list(row({ t: 'Sales', v: money2(r.ueSales) }), row({ t: 'Offers and ads', v: money2(-r.ueMk) }), row({ t: 'Uber fees', v: money2(-r.ueFee) }), row({ t: 'Refunds and adjustments', v: money2(-r.ueAm) }), row({ t: 'Paid to you', v: money2(r.uePay) }), row({ t: 'Kept', v: kept(r.uePay, r.ueSales), strong: true })))] });
    const out = [sec('In your pocket', h('div.card', fig('You kept', kept(pocket, spent), money(pocket) + ' of the ' + money(spent) + ' customers paid'),
      h('div.split', { role: 'img', 'aria-label': 'Kept ' + kept(pocket, spent) }, h('b', { style: 'flex:' + pocket + ';' + bg('--deliv') }), h('b', { style: 'flex:' + Math.max(0, spent - pocket) + ';' + bg('--ghost') })),
      stats(stat('To the apps', money(spent - pocket)), stat('DoorDash', kept(T('ddPay'), T('ddSales')), 'kept'), stat('Uber Eats', kept(T('uePay'), T('ueSales')), 'kept')),
      rows.length > 1 ? chart(rows, { title: 'Kept and taken each week', series: [{ key: 'pocket', name: 'In your pocket', color: '--deliv' }, { key: 'taken', name: 'Taken by the apps', color: '--ghost' }], label: (r) => fmtDay(r.w), head: (r) => 'Week of ' + fmtDay(r.w, DMY), extra: (r) => [['Customers paid', money2(r.spent)], ['Kept', kept(r.pocket, r.spent)]] }) : null,
      legend(['--deliv', 'In your pocket'], ['--ghost', 'Taken by the apps'])), { foot: 'Counts weeks with payouts loaded. DoorDash figures come from its weekly payout emails and can include adjustments from earlier weeks. Uber Eats figures come from Uber Eats Manager. Payouts are matched to the nearest Monday to Sunday week.' })];
    const uber = ranked('uber', [{ name: 'In your pocket', v: T('uePay'), color: '--deliv' }, { name: 'Uber fees (30%)', v: T('ueFee'), color: '--dine' }, { name: 'Offers and ads', v: T('ueMk'), color: '--sand' }, { name: 'Refunds and adjustments', v: T('ueAm'), color: '--grey' }].filter((x) => x.v > 0), '--deliv', (r) => pct(r.v / us));
    out.push(h('div.cols', sec('Where Uber Eats money went', uber, { foot: 'DoorDash only emails a total, so it can’t be split like this.' }),
      sec('Payouts by week', longList('payw', rows.slice().reverse().map((r) => row({ t: 'Week of ' + fmtDay(r.w), s: money(r.spent) + ' paid by customers', v: money(r.pocket), vs: 'Kept ' + kept(r.pocket, r.spent), go: () => detail(r) })), 5))));
    const y = D.payouts && D.payouts.uber12;
    if (y) out.push(sec('Uber Eats, last 12 months', list(Object.entries(y.stores).filter(([, s]) => s.last_12_months).map(([name, s]) => {
      const m = s.last_12_months;
      return row({ t: name, s: money(m.sales_inc_gst) + ' paid by customers', v: money(m.net_sales), vs: 'Kept ' + pct(m.net_sales / m.sales_inc_gst), go: () => sheet({ title: 'Last 12 months', body: [h('div.card', fig(name, pct(m.net_sales / m.sales_inc_gst), 'kept from what customers paid')), list(
        row({ t: 'Customers paid', v: money(m.sales_inc_gst) }), row({ t: 'Offers', v: money(m.offers_on_items + (m.offer_redemption_fee || 0)) }), row({ t: 'Ads', v: money((m.ad_spend || 0) + (m.ad_credits || 0)) }), row({ t: 'Uber fees', v: money(m.uber_fees) }), row({ t: 'Refunds', v: money(m.chargebacks) }), row({ t: 'In your pocket', v: money(m.net_sales), strong: true }))] }) });
    })), { foot: 'From Uber Eats Manager, read 6 Nov 2026. Offers on items cost more than Uber’s own fees.' }));
    return out;
  }

  // ---------- Costs ----------
  const GROUPS = [{ key: 'w', name: 'Wages', color: '--dine' }, { key: 's', name: 'Stock', color: '--deliv' }, { key: 'o', name: 'Bills and other', color: '--sand' }];
  const entryRow = (e, go) => row({ dot: catColor(catOf(e)), t: e.item || catLabel(catOf(e)), s: [fmtDay(e.date, WDM), e.qty, e.supplier].filter(Boolean).join(' · '), v: money2(Number(e.amount) || 0), go });
  function viewCosts() {
    const m = state.coWeek, days = daysOf(m, 7), S = salesOf(days), C = costsOf(m), plan = rosterAt(m), done = complete(m);
    const out = [head('Costs'), subSeg('roster', 'Costs'), stepper(m, (v) => { state.coWeek = v; render(); }), scanBox()];
    const pend = !ROSTER_ON ? h('p.foot', { style: 'font-size:13px;line-height:18px;color:var(--ink2);padding:0 16px;margin-top:-16px' }, 'Wages aren’t counted yet. They’ll go in once the Time Squared hours are added.') : !C.r && plan ? h('p.foot', { style: 'font-size:13px;line-height:18px;color:var(--ink2);padding:0 16px;margin-top:-16px' }, 'Rostered wages of ' + money(wagesOf(plan)) + ' get added once this week’s sales are in.') : C.r && C.r.closed ? h('p.foot', { style: 'font-size:13px;line-height:18px;color:var(--ink2);padding:0 16px;margin-top:-16px' }, 'Wages are nights only, because mornings aren’t open yet.') : null;
    if (!C.total) { const fw = firstCostWeek(); out.push(empty('No costs for this week', fw && fw > m ? 'Costs start from the week of ' + fmtDay(fw, DMY) + '.' : 'Add one below, or on Items.'), pend, list(action('Add a cost', () => openItem(), 'plus'))); return out; }

    const cats = new Map(), items = new Map(), put = (mp, k, cat, v) => { const x = mp.get(k) || { name: k, v: 0, color: catColor(cat) }; x.v += v; mp.set(k, x); };
    if (C.wages) { put(cats, 'Wages', 'Wages', C.wages); put(items, 'Wages', 'Wages', C.wages); }
    C.ex.forEach((e) => { put(cats, catLabel(e.cat), e.cat, e.amount); put(items, e.item || catLabel(e.cat), e.cat, e.amount); });
    const byV = (mp) => [...mp.values()].sort((a, b) => b.v - a.v), cl = byV(cats);
    const wk = weeks.slice(Math.max(0, weeks.indexOf(m) - 7), weeks.indexOf(m) + 1), rows = wk.map((w) => {
      const c = costsOf(w), by = {}; c.ex.forEach((e) => { by[e.cat] = (by[e.cat] || 0) + e.amount; });
      return { w, by, w$: c.wages, total: c.total, sales: salesOf(daysOf(w, 7)), s: sum(c.ex.filter((e) => STOCK.includes(e.cat)), (e) => e.amount), o: sum(c.ex.filter((e) => !STOCK.includes(e.cat)), (e) => e.amount) };
    });
    const now = rows[rows.length - 1], parts = [[GROUPS[0], now.w$], [GROUPS[1], now.s], [GROUPS[2], now.o]].filter(([, v]) => v > 0);
    out.push(h('div.card', fig('Total costs', money(C.total), S && !done ? money(S) + ' in sales so far' : S ? pct(C.total / S) + ' of ' + money(S) + ' in sales' : done ? 'No sales this week' : 'No sales in yet for this week'),
      h('div.split', { role: 'img', 'aria-label': parts.map(([g, v]) => g.name + ' ' + pct(v / C.total)).join(', ') }, parts.map(([g, v]) => h('b', { style: 'flex:' + v / C.total + ';' + bg(g.color) }))), legend(...parts.map(([g]) => [g.color, g.name])),
      stats(...(ROSTER_ON ? [stat('Wages', !C.r && plan ? '—' : money(C.wages)), stat('Other costs', money(C.other))] : [stat(done ? 'Sales' : 'Sales so far', S ? money(S) : '—')]), stat(LEFT, S && done ? money(S - C.total) : '—'))), pend);
    const box = h('div'), draw = () => box.replaceChildren(ranked('brk' + state.breakdown, state.breakdown === 'cat' ? cl : byV(items), '--deliv', (r) => pct(r.v / C.total) + ' of costs', state.breakdown === 'cat' ? 12 : 8)); draw();
    out.push(h('div.cols',
      sec('Breakdown', box, { right: pick([['cat', 'By category'], ['item', 'By item']], state.breakdown, (v) => { state.breakdown = v; render(); }, 'Break down', null, 'tinted') }),
      sec('Week by week', h('div.card', chart(rows.map((r) => ({ week: r.w, by: r.by, w: r.w$, s: r.s, o: r.o, total: r.total, sales: r.sales })), { title: 'Costs by week', peak: true, series: GROUPS.filter((g) => ROSTER_ON || g.key !== 'w'), label: (r) => fmtDay(r.week), head: (r) => 'Week of ' + fmtDay(r.week, DMY),
        extra: (r) => Object.entries(r.by).sort((a, b) => b[1] - a[1]).map(([k, v]) => [catLabel(k), money2(v), catColor(k)]).concat([['Total costs', money2(r.total)], ['Sales', money2(r.sales)], ['Costs vs sales', r.sales ? pct(r.total / r.sales) : '—']]) }), legend(...GROUPS.filter((g) => ROSTER_ON || g.key !== 'w').map((g) => [g.color, g.name]))))));
    const ents = C.ex.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount));
    const add = action('Add a cost', () => openItem(), 'plus'), el = longList('ents', ents.map((e) => entryRow(e, () => openItemDetail(e.item))), 8); el.append(add);
    out.push(sec('Entries', el, { foot: ents.length ? (ROSTER_ON ? 'Comes to ' + money2(C.other) + ' without wages.' : 'Comes to ' + money2(C.other) + '.') : null }));
    return out;
  }

  // ---------- Roster ----------
  function openMornings() {
    const old = morningsFrom(), day = when('Opening day', 'date', old, true);
    sheet({ title: 'Mornings', body: [list(day.el), h('p.foot', { style: 'font-size:13px;line-height:18px;color:var(--ink2);padding:0 16px' }, 'Morning shifts count in wages from this day. Leave it empty while you’re only open at night.')], save: { text: 'Save', go: () => {
      const v = { date: day.value || '' }; if (v.date === old) return;
      const has = EVTS.get('settings').some((x) => x.id === 'mornings');
      saved(has ? EVTS.set('settings', 'mornings', v, 'Set morning opening day') : EVTS.add('settings', Object.assign({ id: 'mornings' }, v), 'Set morning opening day'), 'Saved');
    } } });
  }
  function viewRoster() {
    const m = state.roWeek, days = daysOf(m, 7), R = rosterAt(m), t = today(), out = [head('Costs'), subSeg('shifts', 'Costs'), stepper(m, (v) => { state.roWeek = v; state.roDay = addDays(v, wdIndex(state.roDay)); render(); })];
    if (!R) return out.concat(empty('No roster for this week', RO.length ? 'The roster starts from the week of ' + fmtDay(RO[0].from, DMY) + '.' : 'No roster has been added yet.'));
    if (weekOf(state.roDay) !== m) state.roDay = addDays(m, wdIndex(state.roDay));
    const i = wdIndex(state.roDay); let nS = 0, nH = 0; const wages = wagesOf(R);
    R.shifts.forEach((s) => Object.values(s.staff).forEach((r) => r.forEach((c, k) => { if (c) { nS++; nH += hoursOf(s.times[k]); } })));
    out.push(h('div.card', h('div.days', { role: 'group', 'aria-label': 'Day' }, days.map((d, k) => h('button', { type: 'button', cls: d === t ? 'now' : '', 'aria-pressed': String(d === state.roDay), 'aria-label': fmtDay(d, { weekday: 'long', day: 'numeric', month: 'long' }), onclick: () => { state.roDay = d; render(); } }, WD[k], h('b', fmtDay(d, { day: 'numeric' }))))),
      R.shifts.map((s) => shiftBlock(s, i)), stats(stat('Wages this day', money(sum(R.shifts, (s) => s.cost[i]))), ...(R.shifts.length > 1 ? R.shifts.map((s) => stat(s.name, money(s.cost[i] || 0))) : [stat('Working', plural(sum(R.shifts, (s) => Object.values(s.staff).filter((r) => r[i]).length), 'person', 'people'))]))));
    const mf = morningsFrom(); if (R.closed || mf) out.push(list(row({ t: 'Mornings', s: !mf ? 'Not open yet, so not in wages' : mf > t ? 'In wages from opening day' : 'Open and in wages', v: mf ? fmtDay(mf, DMY) : 'Set date', soft: true, go: openMornings })));
    out.push(h('ul.legend', { style: 'padding:0 16px;margin-top:-12px' }, Object.entries(ROLES).filter(([k]) => k !== 'm').map(([k, [n]]) => h('li', dot(roleCol(k)), k === 'g' && ROLES.m ? 'Main cook' : n))));
    const grid = (s, title, foot) => sec(title, h('div.list.scroll', { tabIndex: 0, role: 'region', 'aria-label': s.name + ' roster' }, h('table.ro', h('thead', h('tr', h('th', 'Name'), days.map((d, k) => h('th', { cls: d === t ? 'now' : '' }, WD[k] + ' ' + fmtDay(d, { day: 'numeric' }))), h('th', 'Cost'))),
      h('tbody', Object.entries(s.staff).map(([n, r]) => { const pc = (s.personCost || {})[n]; return h('tr', { cls: r.some(Boolean) ? '' : 'off' }, h('td', n), r.map((c) => h('td', c ? roleChip(c) : '')), h('td', pc ? money(pc) : '—')); })),
      h('tfoot', h('tr', h('td', 'Times'), s.times.map((x) => h('td', x)), h('td')), h('tr', h('td', 'Cost'), s.cost.map((x) => h('td', money(x))), h('td', money(sum(s.cost, (v) => v))))))), { foot });
    out.push(...R.shifts.map((s) => grid(s, s.name)), ...(R.closed || []).map((s) => grid(s, 'Morning, not open yet', 'Would add ' + money(sum(s.cost, (v) => v)) + ' a week once you open. Not counted now.')));
    const people = new Map(); R.shifts.forEach((s, j) => Object.entries(s.staff).forEach(([n, r]) => { const p = people.get(n) || { n, k: R.shifts.map(() => 0), h: 0, c: 0 }; r.forEach((c, x) => { if (c) { p.k[j]++; p.h += hoursOf(s.times[x]); } }); p.c += (s.personCost || {})[n] || 0; people.set(n, p); }));
    const rows = days.map((d, k) => { const r = { d, wd: WD[k], sales: sp(d).dine + sp(d).del, w: sum(R.shifts, (s) => s.cost[k] || 0) }; R.shifts.forEach((s, j) => { r['s' + j] = s.cost[k] || 0; }); return r; });
    const SC = R.shifts.map((s) => (s.name === 'Morning' ? '--deliv' : '--dine'));
    out.push(h('div.cols',
      sec('Wages', h('div.card', fig('Whole week', money(wages), plural(nS, 'shift') + ', ' + count(nH) + ' hours'), chart(rows, { title: 'Wages by day', peak: true, series: R.shifts.map((s, j) => ({ key: 's' + j, name: s.name, color: SC[j] })), label: (r) => r.wd, head: (r) => fmtDay(r.d, { weekday: 'long', day: 'numeric', month: 'short' }), extra: (r) => [['Wages', money2(r.w)], ['Sales', r.d > through ? '—' : money2(r.sales)], ['Wages vs sales', r.d > through || !r.sales ? '—' : pct(r.w / r.sales)]] }), legend(...R.shifts.map((s, j) => [SC[j], s.name])))),
      sec('Each person', list([...people.values()].filter((p) => p.h > 0).sort((a, b) => b.h - a.h).map((p) => row({ t: p.n, s: p.k.map((x, j) => (x ? x + ' ' + R.shifts[j].name.toLowerCase() : '')).filter(Boolean).join(', '), v: plural(p.h, 'hour'), vs: p.c ? money(p.c) : null }))))));
    out.push(h('p.foot', { style: 'font-size:13px;line-height:18px;color:var(--ink2);padding:0 16px' }, 'In use from the week of ' + fmtDay(R.from, DMY) + (R.source ? '. ' + R.source : '') + '. ' + (R.note || '').replace(/: morning [^.]*a week\./, '.').replace(/ Daily costs are.*$/, '')));
    return out;
  }

  // ---------- Shopping list ----------
  const buyId = (name) => 'buy-' + name.trim().toLowerCase();
  const toBuy = (v) => { BUYS.del('entries', v.id, 'To buy: ' + v.text); return BUYS.add('entries', Object.assign({ qty: '', done: false }, v), 'To buy: ' + v.text); };   // removing first lets something bought before go back on
  const offline = (ok) => { if (!ok) toast('No connection. It’ll send by itself later.'); };
  function openBuy(x) {
    const name = input({ placeholder: 'Garlic bread', value: x ? x.text : '', maxLength: 80, autocapitalize: 'words' }), qty = input({ placeholder: 'Optional', value: x ? x.qty || '' : '', maxLength: 60 }); let d;
    d = sheet({ title: x ? 'To buy' : 'Add to the list', focus: x ? null : name, body: [list(field('Item', name), field('How much', qty)), x ? list(holdRow('item', () => { d.shut(); saved(BUYS.del('entries', x.id, 'Off the list: ' + x.text), 'Removed'); })) : null], save: { text: x ? 'Save' : 'Add', go: () => {
      const text = name.value.trim(); if (!text) return 'Write what to buy.'; const v = { text, qty: qty.value.trim() };
      if (x) saved(BUYS.set('entries', x.id, v, 'To buy: ' + text), 'Saved'); else saved(toBuy(Object.assign({ id: buyId(text) }, v)), 'Added');
    } } });
  }
  let buyQ = '';
  function viewShopping() {
    const es = BUYS.get('entries'), todo = es.filter((x) => !x.done), got = es.filter((x) => x.done), known = itemGroups().filter((i) => STOCK.includes(i.cat)).sort((a, b) => b.n - a.n || (a.last < b.last ? 1 : -1)), byId = new Map(known.map((i) => [buyId(i.name), i]));
    const sub = (x) => { const i = byId.get(x.id); return [x.qty, i ? 'Last time: ' + [i.lastQty, money2(i.entries[i.n - 1].amount)].filter(Boolean).join(', ') : ''].filter(Boolean).join(' · '); };
    const box = h('div.chips'), q = h('input', { type: 'search', placeholder: 'Search what you buy', value: buyQ, 'aria-label': 'Search what you buy', enterKeyHint: 'search', autocomplete: 'off' }), on = new Set(todo.map((x) => x.id));
    const draw = () => {
      const s = buyQ.trim().toLowerCase(), l = known.filter((i) => !s || i.name.toLowerCase().includes(s)), few = s || state.open.buy ? l : l.slice(0, 20);
      box.replaceChildren(...few.map((i) => { const id = buyId(i.name), is = on.has(id); return h('button', { type: 'button', 'aria-pressed': String(is), onclick: () => (is ? BUYS.del('entries', id, 'Off the list: ' + i.name) : toBuy({ id, text: i.name })).then(offline) }, i.name); }), few.length < l.length ? h('button.link', { type: 'button', style: 'background:none', onclick: () => { state.open.buy = true; draw(); } }, 'Show all ' + l.length) : '', l.length ? '' : h('span', { style: 'color:var(--ink2)' }, 'Nothing called “' + buyQ.trim() + '”.'));
    };
    q.addEventListener('input', () => { buyQ = q.value; draw(); }); draw();
    const low = TEAM ? TEAM.stock.filter((x) => x.state === 'low' || x.state === 'out').sort((a, b) => (a.state < b.state ? 1 : a.state > b.state ? -1 : a.name.localeCompare(b.name))) : [], off = low.filter((x) => !on.has(buyId(x.name)));
    return [head('Costs'), subSeg('shopping', 'Costs'),
      low.length ? sec('Low in the stock check', h('div.chips', low.map((x) => { const id = buyId(x.name), is = on.has(id); return h('button', { type: 'button', 'aria-pressed': String(is), onclick: () => (is ? BUYS.del('entries', id, 'Off the list: ' + x.name) : toBuy({ id, text: x.name })).then(offline) }, x.name + (x.state === 'out' ? ', out' : '')); })), { right: off.length > 1 ? h('button.link', { type: 'button', onclick: () => { let p; off.forEach((x) => { p = toBuy({ id: buyId(x.name), text: x.name }); }); saved(p, plural(off.length, 'item') + ' added'); } }, 'Add all ' + off.length) : null }) : null,
      sec('To buy', list(todo.map((x) => tickRow(BUYS, x, sub(x), openBuy)), action('Add something else', () => openBuy(), 'plus')), { foot: todo.length ? 'Tick things off as you get them.' : 'Nothing on the list. Tap what’s running low below.' }),
      sec('Running low?', h('div', { style: 'display:grid;grid-template-columns:minmax(0,1fr);gap:14px' }, h('label.search', icon('search'), q), box)),
      got.length ? sec('Got it', longList('got', got.map((x) => tickRow(BUYS, x, null, openBuy)), 5), { right: h('button.link', { type: 'button', onclick: async () => { if (await ask('Clear what you’ve got?', plural(got.length, 'item') + ' will be removed for everyone.', 'Clear')) { let p; got.forEach((x) => { p = BUYS.del('entries', x.id, 'Clear bought items'); }); saved(p, 'Cleared'); } } }, 'Clear') }) : null];
  }

  // ---------- Items ----------
  function parseQty(q) { const m = String(q || '').trim().match(/^(\d+(?:\.\d+)?)\s*(.*)$/); if (!m || !Number(m[1])) return null; return { n: Number(m[1]), unit: m[2].trim().replace(/^x\s*/i, '') || 'each' }; }
  const SORTS = { total: ['Most spent', (a, b) => b.total - a.total], recent: ['Recently bought', (a, b) => (a.last < b.last ? 1 : a.last > b.last ? -1 : 0)], oldest: ['Longest ago', (a, b) => (a.last < b.last ? -1 : a.last > b.last ? 1 : 0)], group: ['Group', (a, b) => a.name.localeCompare(b.name)], cost: ['Cost each time', (a, b) => b.avg - a.avg], az: ['Name', (a, b) => a.name.localeCompare(b.name)] };
  function itemGroups() {
    const g = new Map(); allEx().forEach((e) => { if (!e.item) return; const x = g.get(e.item) || { name: e.item, cat: catOf(e), entries: [] }; x.entries.push(e); g.set(e.item, x); });
    return [...g.values()].map((x) => {
      const es = x.entries.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)), n = es.length, total = sum(es, (e) => Number(e.amount)), last = es[n - 1].date, avg = total / n;
      const every = n > 1 ? Math.max(1, daysBetween(es[0].date, last)) / (n - 1) : null, u = es.map((e) => { const p = parseQty(e.qty); return p ? { v: Number(e.amount) / p.n, unit: p.unit } : null; }).filter(Boolean);
      return { name: x.name, cat: x.cat, entries: es, n, total, avg, every, perWeek: every ? avg / (every / 7) : null, unit: u.length ? sum(u, (k) => k.v) / u.length : null, unitName: u.length ? u[u.length - 1].unit : null, last, lastQty: es[n - 1].qty || '' };
    });
  }
  // An item sits in the same group as on the Stock tab. Bought things that aren't stock go by what kind of cost they are.
  const SHELVES = AREAS.flatMap((a) => a[2]), KINDS = { 'Meat & Poultry': 'Meat & chicken', Dairy: 'Cheese & dairy', Produce: 'Vegetables & toppings', 'Pantry & Dry Goods': 'Dry goods', 'Frozen & Bakery': 'Bread & pizza bases', Packaging: 'Takeaway boxes & bags', 'Snacks & Confectionery': 'Desserts', Utilities: 'Bills' };
  const groupOf = (i) => { const x = TEAM && TEAM.stock.find((x) => x.name.toLowerCase() === i.name.toLowerCase()); return (x && x.category) || KINDS[i.cat] || catLabel(i.cat); }, groupAt = (g) => { const n = SHELVES.indexOf(g); return n < 0 ? 99 : n; };
  const often = (i) => (i.every ? 'about every ' + (Math.round(i.every) <= 1 ? 'day' : Math.round(i.every) + ' days') : 'bought once');
  function viewItems() {
    const all = itemGroups(), out = [head('Costs'), subSeg('items', 'Costs')];
    if (!all.length) return out.concat(list(h('div.empty', h('b', 'No items yet'), 'Add what you buy to see how often and how much.'), action('Add an item', () => openItem(), 'plus')));
    const box = h('div'), q = h('input', { type: 'search', placeholder: 'Search items', value: state.q, 'aria-label': 'Search items', enterKeyHint: 'search', autocomplete: 'off' });
    const draw = () => {
      const s = state.q.trim().toLowerCase(), l = all.filter((i) => !s || (i.name + ' ' + catLabel(i.cat) + ' ' + i.entries.map((e) => e.supplier || '').join(' ')).toLowerCase().includes(s)).sort(SORTS[state.itemsBy][1]);
      const one = (i) => row({ dot: catColor(i.cat), t: i.name, s: (state.itemsBy === 'group' ? '' : catLabel(i.cat) + ' · ') + (i.every ? 'every ' + (Math.round(i.every) <= 1 ? 'day' : Math.round(i.every) + ' days') : 'once').replace(/^[eo]/, (x) => (state.itemsBy === 'group' ? x.toUpperCase() : x)), v: money2(['total', 'group'].includes(state.itemsBy) ? i.total : i.avg), vs: ['total', 'group'].includes(state.itemsBy) ? i.n + (i.n === 1 ? ' time' : ' times') : fmtDay(i.last), go: () => openItemDetail(i.name) });
      const gs = new Map(); if (state.itemsBy === 'group') l.forEach((i) => { const g = groupOf(i); gs.set(g, (gs.get(g) || []).concat(i)); });
      box.replaceChildren(l.length && gs.size ? h('div.cols.sticky', [...gs].sort(([a], [b]) => groupAt(a) - groupAt(b) || a.localeCompare(b)).map(([g, x]) => sec(g, list(x.map(one)), { right: h('span.s', money(sum(x, (i) => i.total))) }))) : l.length ? longList('items' + s, l.map(one), 25) : empty('No matches', 'Nothing called “' + state.q.trim() + '”.'));
    };
    q.addEventListener('input', () => { state.q = q.value; draw(); }); draw();
    if (!SORTS[state.itemsBy]) state.itemsBy = 'group';
    out.push(h('div.card', stats(stat('Items', count(all.length)), stat('Spent so far', money(sum(all, (i) => i.total))), stat('Per week', money(sum(all.filter((i) => i.perWeek && i.n > 2), (i) => i.perWeek)), 'regular buys'))),
      list(action('Add an item', () => openItem(), 'plus')), h('label.search', icon('search'), q),
      sec('Everything you buy', box, { right: pick(Object.entries(SORTS).map(([k, v]) => [k, v[0]]), state.itemsBy, (v) => { state.itemsBy = v; save(); render(); }, 'Sort by', null, 'tinted'), foot: 'How often and how much are averages. They get closer to the truth the more you add.' }));
    out[2].firstChild.style.cssText += ';border-top:0;padding-top:0';
    if (TEAM && TEAM.stock.length) { const k = (s) => TEAM.stock.filter((x) => x.state === s).length, o = k('out'), l = k('low'); out.push(sec('Low and out of stock', list(row({ t: 'Out', v: count(o) }), row({ t: 'Low', v: count(l) }), action('Copy low and out for WhatsApp', () => sendLow(TEAM.stock, fmtDay(today(), WDM), { h, sheet, list, toast }), 'out')), { foot: 'From what’s marked on the Stock tab.' })); }
    return out;
  }
  function openItemDetail(name) {
    const i = itemGroups().find((x) => x.name === name); if (!i) return; let d;
    const mine = (e) => e.id && EXPS.get('entries').some((x) => x.id === e.id);
    d = sheet({ title: i.name, body: [h('div.card', fig('Usually', money2(i.avg), catLabel(i.cat) + ', ' + often(i))),
      list(row({ t: 'Times bought', v: count(i.n) }), row({ t: 'Spent in total', v: money2(i.total) }), i.unit ? row({ t: 'Cost per unit', v: money2(i.unit), vs: i.unitName, cls: 'wrapv' }) : null, i.perWeek ? row({ t: 'Roughly each week', v: money(i.perWeek) }) : null, row({ t: 'Last bought', v: fmtDay(i.last, DMY), vs: i.lastQty || null, cls: 'wrapv' })),
      sec('Every time', longList('hist' + name, i.entries.slice().reverse().map((e) => row({ t: fmtDay(e.date, Object.assign({ weekday: 'short' }, DMY)), s: [e.qty, e.supplier].filter(Boolean).join(' · ') || null, v: money2(Number(e.amount) || 0), vs: EXPS.waiting(e.id) ? 'Not sent yet' : null,
        end: mine(e) ? h('button.clear', { type: 'button', 'aria-label': 'Delete this entry', style: 'margin-right:-14px', onclick: async () => { if (await ask('Delete this entry?', i.name + ', ' + money2(Number(e.amount)) + ' on ' + fmtDay(e.date) + '.', 'Delete')) { d.shut(); saved(EXPS.del('entries', e.id, 'Remove item: ' + i.name), 'Deleted'); } } }, icon('x')) : null })), 10)),
      list(action('Add another', () => { d.shut(); setTimeout(() => openItem(i), slide + 60); }, 'plus'))] });
  }
  function openItem(like) {
    const amt = bigAmount(''), name = input({ placeholder: 'Chicken thighs', maxLength: 80, value: like ? like.name : '', autocapitalize: 'words' }), qty = input({ placeholder: '2 x 5kg', maxLength: 60, value: like ? like.lastQty : '' }), sup = input({ placeholder: 'Optional', maxLength: 60, value: like ? like.entries[like.n - 1].supplier || '' : '' });
    const day = when('Date', 'date', today()), cats = Object.keys(EXC).concat([...new Set(EXPS.get('entries').map((e) => e.category))].filter((c) => c && !EXC[c])), fresh = input({ placeholder: 'Category name', maxLength: 40 }), freshRow = field('New name', fresh); freshRow.hidden = true;
    const s = h('select', { 'aria-label': 'Category' }, cats.map((c) => h('option', { value: c }, catLabel(c))), h('option', { value: '+' }, 'New category…')), face = h('span'), dr = () => { face.textContent = s.selectedOptions[0].textContent; freshRow.hidden = s.value !== '+'; };
    let chosen = false; const setCat = (c) => { if (cats.includes(c)) { s.value = c; dr(); } }; s.addEventListener('change', () => { chosen = true; dr(); if (s.value === '+') fresh.focus(); }); dr(); if (like) setCat(like.cat);
    const known = itemGroups(); name.addEventListener('change', () => { const k = known.find((x) => x.name.toLowerCase() === name.value.trim().toLowerCase()); if (k && !chosen) setCat(k.cat); });
    sheet({ title: 'Add an item', tall: true, focus: amt.input, body: [amt.el, list(field('Item', name), field('Quantity', qty), field('Supplier', sup)), list(h('div.row.f.when', h('span', 'Category'), h('span.pillval', face, s)), freshRow, day.el)], save: { text: 'Add', go: () => {
      const item = name.value.trim(), cat = s.value === '+' ? fresh.value.trim() : s.value;
      if (!amt.value) return 'Enter how much it cost.'; if (!item) return 'Enter what it was.'; if (!cat) return 'Name the new category.';
      saved(EXPS.add('entries', { id: newId(), date: day.value || today(), item, qty: qty.value.trim(), category: cat, amount: amt.value, supplier: sup.value.trim() }, 'Add item: ' + item + ' (' + money2(amt.value) + ')'), item + ' added');
    } } });
  }

  // ---------- Scanning a receipt (needs Claude, so it only shows where Claude can read the photo) ----------
  let dbCap = null, assetsCap = null, sampleCap = null, pending = [], scanMsg = '';
  (async () => {
    if (!window.claude || !window.claude.use) return;
    try { dbCap = await window.claude.use('db'); } catch (e) {} try { assetsCap = await window.claude.use('assets'); } catch (e) {} try { sampleCap = await window.claude.use('sample'); } catch (e) {}
    if (dbCap) dbCap.collection('receipts').onSnapshot((snap) => { SCANNED = snap.docs.map((d) => d.data()); changed(); }, () => {});
    changed();
  })();
  const receipt = (it) => ({ date: /^\d{4}-\d{2}-\d{2}$/.test(it.date || '') ? it.date : today(), item: String(it.name || 'Scanned cost').slice(0, 60), qty: String(it.qty || '').slice(0, 40), category: String(it.category || 'Other').slice(0, 40), amount: Number(it.amount), assetId: it.assetId || null, addedAt: new Date().toISOString() });
  function scanBox() {
    if (!sampleCap) return null;
    const file = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: () => { scan(file.files[0]); file.value = ''; } }); file.setAttribute('capture', 'environment');
    return h('div.sec', h('button.btn.wide', { type: 'button', onclick: () => file.click() }, icon('camera'), 'Scan a receipt'), file, scanMsg ? h('p.foot', scanMsg) : null,
      pending.length ? list(pending.map((it) => { const n = input({ value: it.name || '' }); n.classList.add('inline'); n.setAttribute('aria-label', 'Item name'); return h('div.row', h('span.mid', n, h('span.s', 'Check the name. ' + money2(Number(it.amount)) + (it.qty ? ', ' + it.qty : ''))),
        h('button.link', { type: 'button', onclick: async () => { if (dbCap) await dbCap.collection('receipts').add(receipt(Object.assign({}, it, { name: n.value.trim() || it.name }))); pending = pending.filter((p) => p !== it); render(); } }, 'Save'), h('button.clear', { type: 'button', 'aria-label': 'Discard', onclick: () => { pending = pending.filter((p) => p !== it); render(); } }, icon('x'))); })) : null);
  }
  async function scan(file) {
    if (!file) return; scanMsg = 'Reading the photo…'; render();
    try {
      const prompt = 'This photo is a receipt, supplier invoice, or a screenshot of a shop card-payment/EFTPOS terminal summary, for a small takeaway food business. '
        + 'List EVERY distinct product or line item it shows being bought or paid for, one entry per distinct product row. Never combine two different products into one entry, and never summarize a group of products under a category or department name. For each item give: '
        + 'name (a SHORT, simple product name of 1-3 words, e.g. "Chicken Nuggets", "Tortillas", "Canola Oil", never the shop, business or supplier name; for a bill or service with no product lines, its own short name, e.g. "Electricity bill"), '
        + 'qty (ALL the detail that does not fit in name: quantity, pack size, and brand, e.g. "2 x 1kg (Ingham)", "4 packets (Mission)", "1 x 20L"; use "" if nothing is itemized), '
        + 'amount (that line\'s own net dollar cost in AUD, after subtracting any discount printed directly under it), '
        + 'category (the single best-fitting category from this list, or invent a short new one only if truly none fit: ' + (Object.keys(EXC).join(', ') || 'Food & stock, Utilities') + '), '
        + 'date (YYYY-MM-DD, only if one is clearly printed on the document, else "' + today() + '"), '
        + 'unclear (true if you are not genuinely confident you have correctly read or identified this product, because of illegible text, a cryptic code, heavy abbreviation, or guessing what it is; otherwise false; when true, still put your best-guess reading in name). '
        + 'If the document only shows one total with no itemized breakdown (e.g. a utility bill, a terminal summary), return a single item for that whole amount. '
        + 'Reply with ONLY a compact JSON array, no other text: [{"name":"string","qty":"string","amount":number,"category":"string","date":"YYYY-MM-DD","unclear":boolean}, ...]. If you cannot find any clear amount, reply [].';
      const got = await sampleCap.json(prompt, { images: [file] }), ok = (Array.isArray(got) ? got : []).filter((it) => it && typeof it.amount === 'number' && it.amount > 0);
      if (!ok.length) { scanMsg = 'Couldn’t read an amount. Try a clearer photo.'; render(); return; }
      let assetId = null; if (assetsCap) { try { assetId = (await assetsCap.upload(file)).id; } catch (e) {} }
      const clear = ok.filter((it) => !it.unclear); if (dbCap) for (const it of clear) await dbCap.collection('receipts').add(receipt(Object.assign({}, it, { assetId })));
      ok.filter((it) => it.unclear).forEach((it) => pending.push(Object.assign({}, it, { assetId })));
      scanMsg = [clear.length ? (dbCap ? 'Added ' : 'Read ') + plural(clear.length, 'item') + ', ' + money2(sum(clear, (it) => it.amount)) + (dbCap ? '.' : ', but it can’t be saved here.') : '', ok.length - clear.length ? plural(ok.length - clear.length, 'item') + ' to check below.' : ''].filter(Boolean).join(' ');
    } catch (e) { scanMsg = e && e.code === 'not_granted' ? 'Allow Claude to read the photo, then try again.' : 'Couldn’t read that photo. Try again.'; }
    render();
  }

  // ---------- Till ----------
  const NOTES = [100, 50, 20, 10, 5, 2, 1, .5, .2, .1, .05], coin = (v) => (v >= 1 ? '$' + v : Math.round(v * 100) + 'c');
  // Notes and coins that need topping up. One entry each, so two phones tapping the same one can't double it.
  const CHANGE = [.05, .1, .2, .5, 1, 2, 5, 10, 20, 50], lowNow = () => CHANGE.filter((v) => TILL.get('low').some((x) => x.id === 'low-' + coin(v)));
  function lowChange() {
    const low = lowNow();
    return sec('Running low', h('div.card', h('div.lows', { role: 'group', 'aria-label': 'Running low' }, CHANGE.map((v) => {
      const on = low.includes(v), id = 'low-' + coin(v);
      return h('button', { type: 'button', 'aria-pressed': String(on), onclick: () => (on ? TILL.del('low', id, 'Topped up: ' + coin(v)) : TILL.add('low', { id, date: today() }, 'Running low: ' + coin(v))).then((ok) => { if (!ok) toast('No connection. It’ll send by itself later.'); }) }, coin(v));
    }))), { foot: low.length ? 'Tap it again once it’s topped up.' : 'Tap any that are running low, so everyone can see.' });
  }

  function openCash(kind) {
    const isCount = kind === 'count', isIn = kind === 'in', amt = bigAmount(''), day = when('Date', 'date', today()), time = when('Time', 'time', nowHHMM()), note = input({ placeholder: isCount ? 'Optional' : isIn ? 'Change from the bank…' : 'Bank drop, change…', maxLength: 140 }); let d, mode = isIn ? 'count' : 'type'; const who = whoPicker(PEOPLE, () => d.touch());
    const n = {}, tot = () => Math.round(sum(NOTES, (v) => v * 100 * (n[v] || 0))) / 100, by = h('div.list', (isIn ? NOTES.slice().reverse() : NOTES).map((v) => {
      const i = input({ inputMode: 'numeric', placeholder: '0', maxLength: 4, 'aria-label': 'Number of ' + coin(v) }), s = h('span', ''), up = (x) => { n[v] = Math.max(0, Math.min(9999, x)); s.textContent = n[v] ? money2(n[v] * v) : ''; amt.set(tot()); };
      i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); up(Number(i.value) || 0); });
      const st = (k) => () => { up((n[v] || 0) + k); i.value = n[v] || ''; d.touch(); };
      return h('div.row.denom', h('b', coin(v)), h('button.step', { type: 'button', 'aria-label': 'One less ' + coin(v), onclick: st(-1) }, icon('minus')), i, h('button.step', { type: 'button', 'aria-label': 'One more ' + coin(v), onclick: st(1) }, icon('plus')), s);
    })); by.hidden = !isIn; amt.input.readOnly = isIn;
    const how = isCount || isIn ? seg(isIn ? [['count', 'Notes and coins'], ['type', 'Just the total']] : [['type', 'Type the total'], ['count', 'Count notes and coins']], mode, (v) => { mode = v; by.hidden = v !== 'count'; amt.input.readOnly = v === 'count'; if (v === 'count') { amt.input.blur(); amt.set(tot()); } else amt.input.focus(); }, isIn ? 'How to enter it' : 'How to count') : null;
    d = sheet({ title: isCount ? 'Count the till' : isIn ? 'Put cash in' : 'Take cash out', tall: true, focus: isIn ? null : amt.input, body: [amt.el, how, by, sec('Signed by', who.el), list(day.el, time.el, field('Note', note))], save: { text: 'Save', go: () => {
      const a = amt.value; if (a == null || (!a && !isCount) || (mode === 'count' && !a)) return isIn && mode === 'count' ? 'Add the notes and coins you’re putting in.' : 'Enter an amount.'; if (!who.value) return 'Tap who’s signing.';
      const e = { id: newId(), date: day.value || today(), time: time.value || nowHHMM(), person: who.value, amount: a, note: note.value.trim() };
      if (isIn && mode === 'count') {
        e.coins = {}; NOTES.slice().reverse().forEach((v) => { if (n[v]) e.coins[coin(v)] = n[v]; });
        lowNow().map(coin).filter((k) => e.coins[k]).forEach((k) => TILL.del('low', 'low-' + k, 'Topped up: ' + k));   // putting some in tops it up
      }
      saved(TILL.add(LISTS[kind], e, (isCount ? 'Till count' : isIn ? 'Till cash in' : 'Till cash out') + ': ' + money2(a) + ' by ' + e.person), money2(a) + ' signed by ' + e.person);
    } } });
  }
  const LISTS = { count: 'counts', out: 'outs', in: 'ins' }, coinText = (e) => Object.entries(e.coins || {}).map(([k, q]) => q + ' x ' + k).join(', ');
  function openCashEntry(kind, e) {
    let d; const w = TILL.waiting(e.id), r = kind === 'count' ? checkCount(e) : null, span = r && !r.wait && !r.blank, rng = (a, b) => (b - a < 1 ? money2(b) : money2(a) + ' to ' + money2(b));
    const check = r ? sec('Check', list(row({ t: 'Last count', s: relDay(r.was.date) + ' at ' + clock(r.was.time), v: money2(r.was.amount) }), row({ t: 'Cash sales', v: span ? '+' + rng(r.lo, r.hi) : 'Not in yet', cls: 'wrapv' }), r.put ? row({ t: 'Put in', v: '+' + money2(r.put) }) : null, r.out ? row({ t: 'Taken out', v: '−' + money2(r.out) }) : null, span ? row({ t: 'Should be', v: rng(r.from, r.to), strong: true, cls: 'wrapv' }) : null, row({ t: 'Counted', v: money2(e.amount), strong: true })),
      { foot: checkText(e, r) + '.' + (span && !r.exact ? ' Abacus only gives cash sales for the whole day. Count before opening or after closing to get an exact answer.' : '') }) : null;
    d = sheet({ title: { count: 'Till count', out: 'Cash out', in: 'Cash in' }[kind], body: [h('div.card', fig({ count: 'Counted', out: 'Taken out', in: 'Put in' }[kind], money2(e.amount), 'Signed by ' + e.person)), list(row({ t: 'Date', v: fmtDay(e.date, Object.assign({ weekday: 'short' }, DMY)) }), row({ t: 'Time', v: clock(e.time) }), e.coins ? row({ t: 'Notes and coins', v: coinText(e), cls: 'wrapv' }) : null, e.note ? row({ t: 'Note', v: e.note, cls: 'wrapv' }) : null, w ? row({ t: 'Status', v: 'Waiting to send' }) : null), check,
      list(row({ t: 'Delete', plain: true, cls: 'action center del', go: async () => { if (await ask('Delete this entry?', money2(e.amount) + ', signed by ' + e.person + '. This removes it for everyone.', 'Delete')) { d.shut(); saved(TILL.del(LISTS[kind], e.id, 'Remove till entry'), 'Deleted'); } } }))] });
  }
  function viewTill() {
    const c = lastCount(), t = today(), wk = weekOf(t), outs = TILL.get('outs'), put = tillSince(c, 'ins'), since = tillSince(c), day = outs.filter((o) => o.date === t), week = outs.filter((o) => o.date >= wk);
    const all = TILL.get('counts').map((e) => ['count', e]).concat(outs.map((e) => ['out', e]), TILL.get('ins').map((e) => ['in', e])).sort((a, b) => ((a[1].date + a[1].time) < (b[1].date + b[1].time) ? 1 : -1));
    const lim = state.open.till ? all.length : 30, groups = new Map(); all.slice(0, lim).forEach((x) => { const g = groups.get(x[1].date) || []; g.push(x); groups.set(x[1].date, g); });
    return [head('Till'),
      h('div.card', fig('In the till', c ? money2(c.amount) : '—', countedBy(c)), checkCap(c), put.length ? h('div.cap.s', { style: 'color:var(--ink2);font-size:15px;margin-top:-8px' }, money2(sum(put, (o) => o.amount)) + ' put in since then') : null, tillButtons(), stats(stat('Since count', money2(sum(since, (o) => o.amount)), 'taken out'), stat('Today', money2(sum(day, (o) => o.amount)), 'taken out'), stat('This week', money2(sum(week, (o) => o.amount)), 'taken out'))), lowChange(),
      all.length ? null : empty('Nothing here yet', 'Counts and cash put in or taken out show up here.'),
      ...[...groups].map(([d, l]) => sec(relDay(d), list(l.map(([k, e]) => row({ lead: h('span.cal', { style: 'height:46px' }, icon({ count: 'till', out: 'out', in: 'put' }[k])), t: { count: 'Till counted', out: 'Cash taken out', in: 'Cash put in' }[k], s: [e.person, clock(e.time), coinText(e), e.note].filter(Boolean).join(' · '), v: ({ out: '−', in: '+' }[k] || '') + money2(e.amount), strong: true, vs: TILL.waiting(e.id) ? ('Not sent yet') : k === 'count' ? (checkCount(e) || {}).say || null : null, go: () => openCashEntry(k, e) }))))),
      all.length > lim ? list(action('Show all ' + count(all.length), () => { state.open.till = true; render(); })) : null];
  }

  // ---------- Planning: events on top, then menu updates and video ideas ----------
  const eventOf = (i) => EVTS.get('entries').find((e) => e.id === i.event), ideasFor = (e) => IDEAS.get('entries').filter((i) => i.event === e.id);
  const tickRow = (S, m, sub, open) => h('div.row', { style: '--ins:52px' }, h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(!!m.done), 'aria-label': m.text, onclick: (ev) => { const v = !m.done; ev.currentTarget.setAttribute('aria-checked', String(v)); Motion.tick(m.id); Motion.pop(m.id, ev.currentTarget.firstChild); setTimeout(() => S.set('entries', m.id, { done: v }, (v ? 'Done: ' : 'Reopen: ') + m.text).then((ok) => { if (!ok) toast('No connection. It’ll send by itself later.'); }), slide); } }, h('i', icon('check'))),
    h('button.mid', { type: 'button', style: 'min-height:32px;justify-content:center', onclick: () => open(m) }, h('span.t', { cls: m.done ? 'donetext' : '' }, m.text), sub ? h('span.s.clip', sub) : null, null));
  function openIdea(i, forEvent, onclose) {
    const text = area('What’s the video?', i ? i.text : ''), notes = area('Notes: shots, words, music, links', i ? i.notes : ''), now = i ? (eventOf(i) || {}).id : forEvent; let d;
    const evs = upcoming().concat(EVTS.get('entries').filter((e) => !e.date || (e.id === now && e.date < today())));
    const s = h('select', { 'aria-label': 'Event' }, h('option', { value: '' }, 'None'), evs.map((e) => h('option', { value: e.id }, e.title))), face = h('span'), dr = () => { face.textContent = s.selectedOptions[0].textContent; }; s.value = now || ''; s.addEventListener('change', dr); dr();
    d = sheet({ title: i ? 'Video idea' : 'New video idea', tall: true, focus: i ? null : text.el.firstChild, onclose, body: [list(text.el), list(h('div.row.f.when', h('span', 'For event'), h('span.pillval', face, s))), list(notes.el),
      i ? list(row({ t: 'Remove', plain: true, cls: 'action center del', go: async () => { if (await ask('Remove this idea?', i.text, 'Remove')) { saved(IDEAS.del('entries', i.id, 'Remove video idea: ' + i.text), 'Removed'); d.shut(); } } })) : null], save: { text: i ? 'Save' : 'Add', go: () => {
      if (!text.value) return 'Write the idea first.'; const v = { text: text.value, notes: notes.value, event: s.value };
      if (i) saved(IDEAS.set('entries', i.id, v, 'Edit video idea: ' + v.text), 'Saved'); else saved(IDEAS.add('entries', Object.assign({ id: newId(), done: false }, v), 'Video idea: ' + v.text), 'Added');
    } } });
  }
  function openEvent(e) {
    const name = input({ placeholder: 'Valentine’s Day', value: e ? e.title : '', maxLength: 80, autocapitalize: 'words' }), day = when('Date', 'date', e ? e.date : '', true), notes = area('Notes: promos, menu, staff, anything to sort out', e ? e.notes : ''), vids = h('div.list'); let d;
    const draw = () => vids.replaceChildren(...ideasFor(e).map((i) => row({ t: i.text, s: i.done ? 'Posted' : i.notes || null, clip: true, go: () => openIdea(i, null, draw) })), action('Add a video idea', () => openIdea(null, e.id, draw), 'plus')); if (e) draw();
    d = sheet({ title: e ? 'Edit event' : 'New event', tall: true, focus: e ? null : name, body: [list(field('Event', name), day.el), list(notes.el), e ? sec('Video ideas', vids) : null,
      e ? list(row({ t: 'Remove event', plain: true, cls: 'action center del', go: async () => { if (await ask('Remove ' + e.title + '?', 'Its date and notes go too.' + (ideasFor(e).length ? ' Its video ideas stay in your list.' : ''), 'Remove')) { d.shut(); saved(EVTS.del('entries', e.id, 'Remove event: ' + e.title), 'Removed'); } } })) : null], save: { text: e ? 'Save' : 'Add', go: () => {
      const title = name.value.trim(); if (!title) return 'Give the event a name.'; const v = { title, date: day.value || '', notes: notes.value };
      if (e) saved(EVTS.set('entries', e.id, v, 'Update event: ' + title), 'Saved'); else saved(EVTS.add('entries', Object.assign({ id: newId() }, v), 'Add event: ' + title), title + ' added');
    } } });
  }
  function openMenuItem(m) {
    const text = area('What to change', m.text); let d;
    d = sheet({ title: 'Menu update', body: [list(text.el), list(holdRow('update', () => { d.shut(); saved(MENU.del('entries', m.id, 'Remove menu to-do: ' + m.text), 'Removed'); }))], save: { go: () => { if (!text.value) return 'Write what to change.'; saved(MENU.set('entries', m.id, { text: text.value }, 'Edit menu to-do: ' + text.value), 'Saved'); } } });
  }
  const ideaSub = (i) => { const e = eventOf(i); return [e ? 'For ' + e.title : '', i.notes].filter(Boolean).join(' · '); };
  let menuDraft = '';
  function viewPlanning() {
    const t = today(), es = EVTS.get('entries'), up = upcoming(), none = es.filter((e) => !e.date), past = es.filter((e) => e.date && e.date < t).sort((a, b) => (a.date < b.date ? 1 : -1));
    const er = (e) => row({ lead: calTile(e.date), t: e.title, s: [ideasFor(e).length ? plural(ideasFor(e).length, 'video idea') : '', e.notes].filter(Boolean).join(' · ') || null, clip: true, v: e.date ? eventWhen(e) : 'No date', soft: true, vs: EVTS.waiting(e.id) ? ('Not sent yet') : null, go: () => openEvent(e) });
    const ms = MENU.get('entries'), todo = ms.filter((m) => !m.done), done = ms.filter((m) => m.done);
    const mr = (m) => tickRow(MENU, m, null, openMenuItem), vs = IDEAS.get('entries'), ideas = vs.filter((i) => !i.done), posted = vs.filter((i) => i.done);
    const add = h('input.inline', { type: 'text', placeholder: 'Add a change', value: menuDraft, 'aria-label': 'Add a menu change', maxLength: 200, enterKeyHint: 'done', autocomplete: 'off', oninput: () => { menuDraft = add.value; addBtn.hidden = !menuDraft.trim(); } });
    const put = () => { const text = menuDraft.trim(); if (!text) return; menuDraft = ''; add.value = ''; add.blur(); saved(MENU.add('entries', { id: newId(), text, done: false }, 'Menu to-do: ' + text), 'Added'); };
    const addBtn = h('button.link', { type: 'button', hidden: !menuDraft.trim(), onclick: put, onpointerdown: (ev) => ev.preventDefault() }, 'Add'); add.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); put(); } });
    const addRow = h('div.row', { style: '--ins:52px' }, h('span', { style: 'color:var(--tint)' }, icon('plus')), add, addBtn);
    return [head('Planning'), null,
      sec('Events', list(up.map(er), none.map(er), es.length ? null : h('div.empty', 'Holidays, promos, openings. Anything to plan for.'), action('Add an event', () => openEvent(), 'plus', true))),
      past.length ? sec('Past', longList('past', past.map(er), 3)) : null,
      sec('Menu updates', list(todo.map(mr), addRow), { foot: todo.length || done.length ? null : 'Things to add, take off or reprice.' }),
      done.length ? sec('Done', longList('done', done.map(mr), 5), { right: h('button.link', { type: 'button', onclick: async () => { if (await ask('Clear finished updates?', plural(done.length, 'finished item') + ' will be removed for everyone.', 'Clear')) { let p; done.forEach((m) => { p = MENU.del('entries', m.id, 'Clear finished menu updates'); }); saved(p, 'Cleared'); } } }, 'Clear') }) : null,
      sec('Video ideas', list(ideas.map((i) => tickRow(IDEAS, i, ideaSub(i), openIdea)), action('Add a video idea', () => openIdea(), 'plus')), { foot: vs.length ? 'Tick one once it’s posted.' : 'Videos and posts you want to make. You can link one to an event.' }),
      posted.length ? sec('Posted', longList('posted', posted.map((i) => tickRow(IDEAS, i, ideaSub(i), openIdea)), 5)) : null];
  }

  // ---------- Settings ----------
  let drawSettings = null;
  function openSettings() {
    const box = h('div', { style: 'display:contents' }); let d;
    drawSettings = () => {
      const w = waitingCount(), busy = stores.some((s) => s.busy), fail = stores.some((s) => s.failed);
      const st = busy ? 'Updating…' : w ? plural(w, 'change') + ' waiting' : fail ? 'No connection' : 'Up to date';
      box.replaceChildren(
        sec('Signed in', list(row({ t: TEAM ? TEAM.me.name : 'Manager', v: st, soft: true }), action('Check for updates', async () => { const ok = await syncAll(true); await loadTeam(); toast(ok ? 'Up to date' : 'No connection. Try again soon.'); }), row({ t: 'People and sign-ins', href: '/#team' }),
          row({ t: 'Sign out', plain: true, cls: 'action del', go: async () => { if (waitingCount()) return toast('Some changes haven’t been sent yet. Try again when you have signal.'); if (await ask('Sign out?', 'Your PIN gets you back in on this phone.', 'Sign out')) { try { await call('leave'); wipe(); Opening.mem('quiet', '1'); location.replace('/'); } catch (e) { toast('No connection. Try again soon.'); } } } }))),
        sec('Appearance', seg([['dark', 'Black'], ['light', 'Light'], ['auto', 'Match phone']], ls.get('mgf-theme') || 'dark', (v) => { ls.set('mgf-theme', v); applyTheme(); render(); }, 'Appearance')),
        sec('Numbers', list(['Dine in', 'Uber Eats', 'DoorDash'].map((k) => row({ t: k + ' up to', v: fmtDay(srcTo(k), Object.assign({ weekday: 'short' }, DMY)), soft: true })), ROSTER_ON && row({ t: 'Roster from', v: RO.length ? fmtDay(RO[RO.length - 1].from, DMY) : '—', soft: true })), { foot: 'My Grill Friend, Morley. Updates once a day from Abacus, Uber Eats, DoorDash and website order emails. Uber Eats only sends its numbers once a week, on Monday.' }));
    };
    drawSettings(); d = sheet({ title: 'Settings', body: box, cancel: 'Done', onclose: () => { drawSettings = null; } });
  }

  // ---------- Drawing ----------
  const VIEWS = { today: viewToday, week: viewWeek, abacus: () => viewSys('abacus'), nextorder: () => viewSys('nextorder'), roster: viewCosts, ...(ROSTER_ON ? { shifts: viewRoster } : {}), items: viewItems, shopping: viewShopping, till: viewTill, planning: viewPlanning };
  const nav = $('#tabs');
  function drawTabs() {
    const now = tabOf(route)[0];
    Motion.tabs(nav, 'manage', () => [h('div.brand', h('img', { src: '/icons/icon-192.png', alt: '' }), h('span', 'My Grill Friend', h('small', 'Morley'))),
      h('ul', TABS.map(([id, name, ic, subs]) => h('li', h('a.tab', { href: '#' + (lastSub[id] || subs[0]), onclick: (ev) => { if (id === tabOf(route)[0]) { ev.preventDefault(); scrollTo({ top: 0, behavior: slide ? 'smooth' : 'auto' }); } } }, icon(ic), name)))),
      h('div.foot', h('button', { type: 'button', onclick: openSettings }, icon('gear'), 'Settings'))], TABS.findIndex((t) => t[0] === now));
    TABS.forEach(([id, , , subs], i) => { nav.querySelectorAll('a.tab')[i].href = '#' + (lastSub[id] || subs[0]); });
  }
  let held = false, lastW = innerWidth;
  function render() {
    const want = location.hash.slice(1), next = VIEWS[want] ? want : 'today', moved = next !== route;
    if (moved) { if (route) scrolls[route] = scrollY; route = next; const t = tabOf(route); if (lastSub[t[0]]) lastSub[t[0]] = route; drawTabs(); document.title = (SUBS[route] && route !== 'week' && route !== 'roster' ? SUBS[route] : t[1]) + ' · My Grill Friend'; $('#bar span').textContent = SUBS[route] && !['week', 'roster'].includes(route) ? SUBS[route] : t[1]; }
    const y = scrollY; held = false; drawLater = []; view.replaceChildren(...VIEWS[route]().filter(Boolean)); const run = drawLater; drawLater = []; run.forEach((f) => f());
    view.classList.toggle('still', !moved); if (moved && !Opening.on && !document.body.classList.contains('waiting')) Motion.enter(view);
    if (moved) scrollTo(0, 0); else if (scrollY !== y) scrollTo(0, y);
    onScroll(); if (moved) refresh();
  }
  // Redraw when shared data changes, but never while someone is typing or has a sheet open.
  const typing = () => { const a = document.activeElement; return a && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
  function changed() { if (!route) return; if (sheets.length || typing() || Opening.on || Opening.landing) held = true; else render(); }
  function flushRender() { if (held && !sheets.length && !typing()) render(); }
  Opening.after = () => { if (held) setTimeout(flushRender, 60); };
  function statusChanged() { if (drawSettings) drawSettings(); }
  view.addEventListener('focusout', () => setTimeout(flushRender, 50));
  const onScroll = () => $('#bar').classList.toggle('on', scrollY > 46);
  addEventListener('scroll', onScroll, { passive: true });
  function refresh() { ({ today: [TILL, EVTS, MENU, BUYS], shopping: [BUYS, EXPS], till: [TILL], planning: [EVTS, MENU, IDEAS], items: [EXPS], roster: [EXPS, EVTS], shifts: [EVTS], week: [EXPS, EVTS] }[route] || []).forEach((s) => s.sync()); }

  addEventListener('hashchange', render);
  let rz; addEventListener('resize', () => { if (innerWidth === lastW) return; clearTimeout(rz); rz = setTimeout(() => { lastW = innerWidth; changed(); }, 150); });
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', changed);
  addEventListener('online', () => syncAll());
  setInterval(() => { if (waitingCount() && document.visibilityState === 'visible') syncAll(); }, 30e3);

  // Coming back to the app: pick up changes, start fresh on a new day, and offer a newer version if there is one.
  let checked = Date.now(), offered = false;
  async function newer() {
    if (offered || Date.now() - checked < 600e3) return; checked = Date.now();
    try { const f = await call('fileGet', { path: 'sales', have: salesVer }); if (!f.same) { offered = true; if (await ask('New numbers are in', 'Reload to see them.', 'Reload', 'Later', true)) location.reload(); } } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState !== 'visible') return; if (today() !== loadedDay && !sheets.length) { location.reload(); return; } refresh(); loadTeam(); if (waitingCount()) syncAll(); if (!sheets.length) newer(); });
  setInterval(() => { if (document.visibilityState === 'visible') loadTeam(); }, 60e3);
  addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });
  // While the logo plays, fetch the till, events and lists, so nothing changes on the page just after it appears. Drawing the page is heavy work, so that waits until the logo is done.
  if (Opening.on) { const all = Promise.all([TILL, EVTS, MENU, BUYS].map((s) => Promise.resolve(s.sync()).catch(() => {}))); await Opening.over; await Promise.race([all, new Promise((ok) => setTimeout(ok, 700))]); }
  render();
  if (quick) { loadTeam(); call('fileGet', { path: 'sales', have: salesVer }).then(async (f) => { if (!f.same) { await kept.set({ ver: f.ver, data: f.data }); if (!sheets.length && !typing()) location.reload(); } }).catch(() => {}); }
})().finally(async () => { const q = (x) => document.querySelector(x); await Opening.over; document.body.classList.remove('waiting'); await Motion.frames(5); return Opening.land(() => (innerWidth < 900 ? q('.title .avatar img') : q('#tabs .brand img'))); });
