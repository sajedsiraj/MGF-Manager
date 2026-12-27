// My Grill Friend: the front page, what staff see, and the managers' team screens. The rest of the managers' side is in manage/. What each person may see or change is decided by the server.
import { $, bigAmount, DMY, WD, WDM, action, addDays, area, ask, bg, clock, closeDialog, daysBetween, dot, empty, field, fmtDay, h, hooks, icon, input, iso, list, ls, money2, nowMs, perth, pick, plural, relDay, row, sec, seg, server, sheet, sheets, sum, toast, today, two, wdIndex, weekOf, when } from './ui.js';
const MIN = 6e4, HOUR = 36e5, view = $('#view'), WDL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
let S = null, step = '', code = '', needPin = null, held = false, hours = {}, draft = {}, busy = false;
const at = { week: null, hweek: null, team: 'now', low: false, find: '' };

// ---------- Talking to the server ----------
async function call(name, body) {
  let r; try { r = await fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); } catch (e) { throw new Error('No connection. Check your internet and try again.'); }
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && name !== 'state') { S = { kind: 'none' }; render(true); }
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j;
}
async function refresh() {
  const j = await call('state'), was = S && S.kind; if (j.now) server.skew = j.now - Date.now(); S = j;
  if (was === 'waiting' && TABS[j.kind]) return welcome(); render(true === (was !== j.kind && !!was));
}
// For sheets: gives back nothing when it worked, or the words to show when it didn't.
const save = (name, body, done) => async () => { try { const b = typeof body === 'function' ? body() : body; if (typeof b === 'string') return b; const r = await call(name, b); hours = {}; await refresh().catch(() => {}); if (done) typeof done === 'string' ? toast(done) : done(r); } catch (e) { return e.message; } };
const quick = async (name, body, done) => { const m = await save(name, body, done)(); if (m) toast(m); return !m; };

// ---------- Words and sums ----------
const boss = () => S.kind === 'manager', byId = (l, id) => l.find((x) => x.id === id);
const nameOf = (id) => (byId(S.people, id) || {}).name || (S.gone && S.gone[id]) || 'Someone who left';
const t12 = (t) => clock(t).replace(':00', '').replace(' ', ''), span = (s) => t12(s.start) + ' – ' + t12(s.end), at12 = (ms) => clock(perth(ms).slice(11, 16)), dayAt = (ms) => perth(ms).slice(0, 10);
const shiftMin = (s) => { const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)); return (m(s.end) - m(s.start) + 1440) % 1440; };
const dur = (m) => { m = Math.max(0, Math.round(m)); const a = Math.floor(m / 60), b = m % 60; return a ? a + 'h' + (b ? ' ' + b + 'm' : '') : b + 'm'; };
const fl = (ms) => Math.floor(ms / MIN), live = (p) => !p.out_at && !p.missing && nowMs() - p.in_at <= 16 * HOUR;
const broken = (p) => !!p.missing || (!p.out_at && !live(p));
const worked = (p) => (broken(p) ? 0 : Math.max(0, fl(p.out_at || nowMs()) - fl(p.in_at) - p.brk_min - (p.brk_at ? fl(nowMs()) - fl(p.brk_at) : 0)));
// Pay follows the day each hour falls on, so Saturday night after midnight is paid at the Sunday rate. A break is shared evenly across the shift.
function payFor(p, r) {
  if (r.rate == null || !worked(p)) return 0; const z = p.out_at || nowMs(), all = z - p.in_at; let a = p.in_at, pay = 0;
  while (a < z) { const d = dayAt(a), end = Math.min(z, Date.parse(addDays(d, 1) + 'T00:00:00Z') - 8 * HOUR), w = wdIndex(d), rt = w === 5 && r.rate_sat != null ? r.rate_sat : w === 6 && r.rate_sun != null ? r.rate_sun : r.rate; pay += rt * (worked(p) / 60) * ((end - a) / all); a = end; } return pay;
}
const wkSpan = (m) => fmtDay(m) + ' – ' + fmtDay(addDays(m, 6)), wkNick = (m) => { const n = daysBetween(weekOf(today()), m) / 7; return n === 0 ? 'This week' : n === -1 ? 'Last week' : n === 1 ? 'Next week' : n < 0 ? -n + ' weeks ago' : 'In ' + n + ' weeks'; };
function stepper(value, min, max, on) {
  const opts = []; for (let m = max; m >= min; m = addDays(m, -7)) opts.push([m, wkSpan(m) + ', ' + wkNick(m).toLowerCase()]);
  const b = (n, l, off) => h('button.round', { type: 'button', 'aria-label': l, disabled: off, onclick: () => on(addDays(value, n)) }, icon(n < 0 ? 'left' : 'right'));
  return h('div.stepper', b(-7, 'Previous week', value <= min), pick(opts, value, on, 'Week', h('span', h('b', wkSpan(value)), h('small', wkNick(value)))), b(7, 'Next week', value >= max));
}
const title = (t, over) => h('div.title', h('div', over ? h('div.over', over) : null, h('h1', t)), h('button.avatar', { type: 'button', 'aria-label': 'Your account', onclick: openMe }, h('img', { src: '/icons/icon-192.png', alt: '' })));
const add = (label, go) => h('button.link', { type: 'button', onclick: go }, label);

// ---------- Clocking in and out ----------
const position = () => new Promise((ok) => { if (!S.shopSet || !navigator.geolocation) return ok(null); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy }), () => ok(null), { enableHighAccuracy: true, timeout: 9000, maximumAge: 30000 }); });
async function doPunch(act, btn) {
  if (busy) return; if (act === 'out' && !await ask('Clock out now?', 'Your finish time will be ' + at12(nowMs()) + '.', 'Clock out', 'Not yet', true)) return;
  busy = true; const was = btn.textContent; btn.disabled = true; if (act === 'in' || act === 'out') btn.textContent = 'One moment…';
  const geo = act === 'in' || act === 'out' ? await position() : null; busy = false;
  if (!await quick('punch', { act, geo }, { in: 'You’re clocked in', out: 'You’re clocked out', break: 'Break started', back: 'Welcome back' }[act])) { btn.disabled = false; btn.textContent = was; }
}
function clockCard() {
  const p = S.mine.find(live), btn = (t, act, fill) => { const b = h('button.btn', { type: 'button', cls: fill ? 'fill' : '', onclick: () => doPunch(act, b) }, t); return b; };
  if (!p) return h('div.card.clock', h('div', h('div.st', 'Not clocked in'), h('div.big', at12(nowMs()))), btn('Clock in', 'in', true));
  return h('div.card.clock', h('div', h('div.st', { cls: p.brk_at ? 'brk' : 'on' }, p.brk_at ? 'On a break' : 'Clocked in'), h('div.big', p.brk_at ? dur(fl(nowMs()) - fl(p.brk_at)) : dur(worked(p))), h('div.cap', p.brk_at ? 'Break started at ' + at12(p.brk_at) : 'Since ' + at12(p.in_at) + (p.brk_min ? ', less ' + dur(p.brk_min) + ' break' : ''))), h('div.btns', btn(p.brk_at ? 'End break' : 'Start break', p.brk_at ? 'back' : 'break', !!p.brk_at), btn('Clock out', 'out', !p.brk_at)));
}

// ---------- What regular staff see ----------
function viewMine() {
  const next = S.shifts, old = S.mine.filter(broken), due = dueToday(), left = due.filter((t) => !doneTick(t)).length, duties = S.tasks.filter((t) => t.kind === 'duty');
  return [title('Hi ' + S.me.name, fmtDay(today(), { weekday: 'long', day: 'numeric', month: 'long' })), clockCard(),
    old.length ? h('div.banner', h('div', h('b', 'You didn’t clock out'), h('p', fmtDay(dayAt(old[0].in_at), WDM) + ', in at ' + at12(old[0].in_at) + '. Tell a manager when you finished so they can fix it.'))) : null,
    sec('Your shifts', next.length ? list(next.map((s) => row({ t: relDay(s.date), s: s.note || null, v: span(s) }))) : list(h('div.empty', 'No shifts coming up.'))),
    due.length ? sec('Your tasks', list(due.map(taskRow)), { foot: left ? plural(left, 'task') + ' left today.' : 'All done for today.' }) : null,
    duties.length ? sec('You look after', list(duties.map((t) => row({ t: t.title, s: t.notes || null })))) : null];
}

// ---------- Today ----------
const shiftsOn = (d) => S.shifts.filter((s) => s.date === d);
const doneTick = (t) => S.ticks.find((x) => x.task_id === t.id && x.period === (t.kind === 'weekly' ? weekOf(today()) : today()));
const dueToday = () => S.tasks.filter((t) => t.kind === 'daily' || (t.kind === 'weekly' && (t.weekday === wdIndex(today()) || (t.weekday < wdIndex(today()) && !doneTick(t)))));
const shiftRow = (s, go) => row({ t: nameOf(s.person_id), s: s.note || null, v: span(s), vs: dur(shiftMin(s)), cls: s.person_id === S.me.id ? 'mine' : '', go });
function teamNow() {
  const d = today(), on = shiftsOn(d), due = dueToday(), left = due.filter((t) => !doneTick(t)).length, taskSec = due.length ? sec('Tasks today', list(due.map(taskRow)), { foot: left ? plural(left, 'task') + ' left.' : 'All done.' }) : null;
  const low = S.stock.filter((x) => x.state === 'low' || x.state === 'out'), last = Math.max(0, ...S.stock.map((x) => x.at || 0)), late = on.filter((s) => { const m = (nowMs() - Date.parse(s.date + 'T' + s.start + ':00Z') + 8 * HOUR) / MIN; return m > 10 && m < shiftMin(s) && !S.came.includes(s.person_id); });
  const alone = S.team.length < 5 && !S.team.some((p) => p.role === 'staff');
  return [S.requests.length ? sec('Wants to join', list(S.requests.map((q) => row({ dot: '--tint', t: q.name, s: 'Number ' + q.num + (q.device ? ', on ' + (/^[AEIOaeio]|^iP/.test(q.device) ? 'an ' : 'a ') + q.device : ''), v: 'Check', go: () => openRequest(q) })))) : null,
    alone ? h('div.banner', h('div', h('b', 'Add your staff'), h('p', 'They sign up on their phone and you let them in here. Or add them yourself.')), h('button.btn', { type: 'button', onclick: () => { at.team = 'people'; render(true); } }, 'Start')) : null,
    S.fix.length ? sec('Needs fixing', list(S.fix.map((p) => row({ t: nameOf(p.person_id), s: 'Didn’t clock out. In at ' + at12(p.in_at) + ', ' + relDay(dayAt(p.in_at)).toLowerCase(), v: 'Fix', go: () => openPunch(p) })))) : null,
    sec('Working now', S.open.length ? list(S.open.map((o) => row({ dot: o.brk_at ? '--tint' : '--up', t: nameOf(o.person_id), s: o.brk_at ? 'On a break since ' + at12(o.brk_at) : null, v: dur(fl(nowMs()) - fl(o.in_at)), vs: 'since ' + at12(o.in_at) }))) : empty('', 'Nobody is clocked in.')),
    late.length ? sec('Not in yet', list(late.map((s) => row({ dot: '--down', t: nameOf(s.person_id), s: 'Shift started at ' + clock(s.start) })))) : null,
    sec('Shifts today', on.length ? list(on.map((s) => shiftRow(s, () => openShift(s)))) : list(h('div.empty', 'No shifts today.'))), taskSec,
    sec('Stock', list(row({ t: low.length ? plural(low.length, 'item') + ' low or out' : 'Nothing marked low', s: low.length ? low.slice(0, 6).map((x) => x.name).join(', ') + (low.length > 6 ? ' and more' : '') : null, vs: last ? 'Checked ' + relDay(dayAt(last)).toLowerCase() : 'Not checked yet', go: () => { at.low = !!low.length; go('stock'); } })))];
}

// ---------- Shifts ----------
function viewShifts() {
  const mon = weekOf(today()), w = at.week || mon, rows = S.shifts.filter((s) => s.date >= w && s.date <= addDays(w, 6)), mine = rows.filter((s) => s.person_id === S.me.id);
  const days = WD.map((_, i) => addDays(w, i)).map((d) => { const on = rows.filter((s) => s.date === d); if (!on.length && !boss()) return null;
    return sec(relDay(d) === fmtDay(d, WDM) ? fmtDay(d, { weekday: 'long', day: 'numeric', month: 'short' }) : relDay(d) + ', ' + fmtDay(d, WDM), on.length ? list(on.map((s) => shiftRow(s, boss() ? () => openShift(s) : null))) : h('p.foot', 'Nobody on.'), boss() ? { right: add('Add', () => openShift({ date: d })) } : null); });
  return [title('Shifts'), stepper(w, addDays(mon, -28), addDays(mon, 56), (m) => { at.week = m; render(); }),
    boss() ? (rows.length ? list(row({ t: plural(rows.length, 'shift'), s: 'Planned hours, before breaks', v: dur(sum(rows, shiftMin)) })) : h('div.banner', h('div', h('b', 'No shifts yet'), h('p', 'Start from the week before, then change what’s different.')), h('button.btn', { type: 'button', onclick: () => quick('copyWeek', { to: w }, (r) => toast('Copied ' + plural(r.n, 'shift'))) }, 'Copy week')))
      : list(row({ t: mine.length ? 'You have ' + plural(mine.length, 'shift') : 'You have no shifts this week', v: mine.length ? dur(sum(mine, shiftMin)) : null })),
    rows.length || boss() ? h('div.cols', days) : empty('', 'The shifts for this week aren’t up yet.')];
}
function manyPicker(chosen, one) {
  const on = new Set(chosen), box = h('div.names.many', { role: 'group', 'aria-label': 'Who' }); let d;
  S.people.forEach((p) => { const b = h('button', { type: 'button', 'aria-pressed': String(on.has(p.id)), onclick: () => { if (one) { on.clear(); on.add(p.id); [...box.children].forEach((x) => x.setAttribute('aria-pressed', String(x === b))); } else { on.has(p.id) ? on.delete(p.id) : on.add(p.id); b.setAttribute('aria-pressed', String(on.has(p.id))); } if (d) d(); } }, p.name); box.append(b); });
  return { el: box, get value() { return [...on]; }, onchange(f) { d = f; } };
}
function openShift(s) {
  const last = S.shifts.filter((x) => x.date <= s.date).pop(), date = when('Date', 'date', s.date), a = when('Start', 'time', s.start || (last && last.start) || '16:00'), z = when('Finish', 'time', s.end || (last && last.end) || '22:00'), who = manyPicker(s.id ? [s.person_id] : [], !!s.id), note = input({ value: s.note || '', placeholder: 'Optional, like Grill', maxLength: 80 });
  const d = sheet({ title: s.id ? 'Change shift' : 'New shift', body: [sec('Who', who.el, s.id ? null : { foot: 'Pick everyone working these times.' }), h('div.list', date.el, a.el, z.el, field('Note', note)), s.id ? list(row({ t: 'Remove shift', cls: 'action del', plain: true, go: () => d.shut(quick('dropShift', { id: s.id }, 'Shift removed')) })) : null],
    save: { go: save('saveShift', () => (who.value.length ? { id: s.id, people: who.value, date: date.value, start: a.value, end: z.value, note: note.value } : 'Pick who’s working.'), 'Shift saved') } }); who.onchange(d.touch);
}

// ---------- Tasks ----------
function taskRow(t) {
  const done = doneTick(t), others = boss() && t.person_id && t.person_id !== S.me.id ? nameOf(t.person_id) : '', late = t.kind === 'weekly' && !done && t.weekday < wdIndex(today());
  const tick = h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(!!done), 'aria-label': t.title, onclick: async () => { const on = !done; tick.setAttribute('aria-checked', String(on)); if (!await quick('tick', { id: t.id, on })) tick.setAttribute('aria-checked', String(!!done)); } }, h('i', icon('check')));
  const info = [done ? (boss() ? 'Done by ' + (done.person_id === S.me.id ? 'you' : nameOf(done.person_id)) : done.mine ? 'Done by you' : 'Done') + (dayAt(done.at) === today() ? ' at ' + at12(done.at) : ' on ' + fmtDay(dayAt(done.at), { weekday: 'long' })) : late ? 'Was due ' + WDL[t.weekday] : '', others].filter(Boolean).join(', ');
  const e = h('div.row', tick, h(boss() || t.notes ? 'button.mid' : 'span.mid', { type: boss() || t.notes ? 'button' : null, onclick: boss() ? () => openTask(t) : t.notes ? () => sheet({ title: t.title, body: h('p.note.pre', t.notes) }) : null }, h('span.t', { cls: done ? 'donetext' : '' }, t.title), info ? h('span.s', info) : null, t.notes && !done ? h('span.s.clip', t.notes) : null)); e.style.setProperty('--ins', '52px'); return e;
}
function viewTasks() {
  const of = (k) => S.tasks.filter((t) => t.kind === k), duties = of('duty'), wk = of('weekly').sort((a, b) => a.weekday - b.weekday), mk = (kind) => (boss() ? { right: add('Add', () => openTask({ kind })) } : {});
  const groups = [...new Set(duties.map((t) => t.person_id || ''))].sort((a, b) => (b === S.me.id) - (a === S.me.id) || (a === '') - (b === ''));
  return [title('Tasks'), 
    sec('Responsibilities', duties.length ? list(groups.flatMap((g) => duties.filter((t) => (t.person_id || '') === g).map((t) => row({ t: t.title, s: [g ? (g === S.me.id ? 'You' : nameOf(g)) : 'Everyone', t.notes].filter(Boolean).join('. '), go: boss() ? () => openTask(t) : null })))) : list(h('div.empty', boss() ? 'What each person looks after, like the fryers or the front counter.' : 'Nothing set for you yet.')), mk('duty')),
    sec('Every day', of('daily').length ? list(of('daily').map(taskRow)) : list(h('div.empty', 'No daily tasks yet.')), mk('daily')),
    sec('This week', wk.length ? h('div.cols', [...new Set(wk.map((t) => t.weekday))].map((n) => h('div.sec', h('p.foot', n === wdIndex(today()) ? WDL[n] + ', today' : WDL[n]), list(wk.filter((t) => t.weekday === n).map(taskRow))))) : list(h('div.empty', 'No weekly tasks yet.')), Object.assign({ foot: wk.length ? 'Weekly tasks start fresh every Monday.' : null }, mk('weekly')))];
}
function openTask(t) {
  const name = input({ value: t.title || '', placeholder: t.kind === 'duty' ? 'Like Front counter' : 'Like Clean the fryers', maxLength: 120 }), notes = area('How to do it (optional)', t.notes); let kind = t.kind, wd = String(t.weekday == null ? wdIndex(today()) : t.weekday), who = t.person_id || '';
  const drop = (label, opts, get, set) => { const txt = h('span'), s = h('select', { 'aria-label': label, onchange: () => { set(s.value); txt.textContent = s.selectedOptions[0].textContent; } }, opts.map(([v, n]) => h('option', { value: v }, n))); s.value = get(); txt.textContent = s.selectedOptions[0].textContent; return h('div.row.f.when', h('span', label), h('span.pillval', txt, s)); };
  const dayRow = drop('Day', WDL.map((n, i) => [String(i), n]), () => wd, (v) => { wd = v; }); dayRow.hidden = kind !== 'weekly';
  const d = sheet({ title: t.id ? 'Change task' : 'New task', focus: t.id ? null : name, body: [seg([['daily', 'Daily'], ['weekly', 'Weekly'], ['duty', 'Responsibility']], kind, (v) => { kind = v; dayRow.hidden = v !== 'weekly'; d.touch(); }, 'Type'), h('div.list', field('Task', name), drop('Who', [['', 'Everyone']].concat(S.people.map((p) => [p.id, p.name])), () => who, (v) => { who = v; }), dayRow, notes.el), t.id ? list(row({ t: 'Remove', cls: 'action del', plain: true, go: async () => { if (await ask('Remove “' + t.title + '”?', '', 'Remove')) d.shut(quick('dropTask', { id: t.id }, 'Removed')); } })) : null],
    save: { go: save('saveTask', () => ({ id: t.id, title: name.value, notes: notes.value, kind, weekday: Number(wd), person: who || null }), 'Saved') } });
}

// ---------- Stock ----------
const LV = [['ok', 'Good'], ['low', 'Low'], ['out', 'Out']];
function viewStock() {
  const n = Object.keys(draft).length, bar = h('div.savebar', { hidden: !n }), show = () => { const k = Object.keys(draft).length; bar.hidden = !k; bar.replaceChildren(h('button.btn.fill', { type: 'button', onclick: async (ev) => { ev.target.disabled = true; const items = Object.entries(draft).map(([id, state]) => ({ id, state })); if (await quick('stockCheck', { items }, 'Stock check saved')) { draft = {}; render(true); } else ev.target.disabled = false; } }, 'Save ' + plural(k, 'item'))); }; show();
  const levels = (x) => { const box = h('div.levels', { role: 'group', 'aria-label': x.name }); LV.forEach(([v, t]) => box.append(h('button', { type: 'button', cls: v, 'aria-pressed': String((draft[x.id] || x.state) === v), onclick: () => { draft[x.id] = v; [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(LV[i][0] === v))); show(); } }, t))); return box; };
  const body = h('div.cols'), draw = () => { const q = at.find.toLowerCase(), l = S.stock.filter((x) => (!at.low || x.state === 'low' || x.state === 'out') && x.name.toLowerCase().includes(q)); body.replaceChildren(...(l.length ? [...new Set(l.map((x) => x.category))].map((c) => sec(c || 'Other', list(l.filter((x) => x.category === c).map((x) => { const mid = [h('span.t', x.name), !boss() ? null : h('span.s', x.at ? relDay(dayAt(x.at)) + ', ' + nameOf(x.person_id) : 'Not checked yet')]; return h('div.row', boss() ? h('button.mid', { type: 'button', 'aria-label': 'Change ' + x.name, onclick: () => openStock(x) }, mid) : h('span.mid', mid), levels(x)); })))) : [empty('', at.low ? 'Nothing is low or out.' : S.stock.length ? 'No items match.' : boss() ? 'Add the things you want checked.' : 'No items to check yet.')])); }; draw();
  return [title('Stock'), seg([['all', 'Everything'], ['low', 'Low or out']], at.low ? 'low' : 'all', (v) => { at.low = v === 'low'; draw(); }, 'Show'), h('label.search', icon('search'), h('input', { type: 'search', placeholder: 'Find an item', 'aria-label': 'Find an item', value: at.find, oninput: (ev) => { at.find = ev.target.value; draw(); } })), body, boss() ? list(action('Add an item', () => openStock({}), 'plus')) : null, bar];
}
function openStock(x) {
  const name = input({ value: x.name || '', placeholder: 'Like Brioche buns', maxLength: 80 }), cat = input({ value: x.category || '', placeholder: 'Like Drinks', maxLength: 40 }), cats = [...new Set(S.stock.map((s) => s.category).filter(Boolean))];
  const d = sheet({ title: x.id ? 'Change item' : 'New item', focus: x.id ? null : name, body: [h('div.list', field('Item', name), field('Group', cat)), cats.length ? h('div.chips', cats.map((c) => h('button', { type: 'button', onclick: () => { cat.value = c; d.touch(); } }, c))) : null, x.id ? list(row({ t: 'Remove item', cls: 'action del', plain: true, go: () => d.shut(quick('dropStock', { id: x.id }, 'Removed')) })) : null], save: { go: save('saveStock', () => ({ id: x.id, name: name.value, category: cat.value }), 'Saved') } });
}

// ---------- Hours ----------
const where = (p) => (p.in_where === 'away' || p.out_where === 'away' ? 'Away from the shop' : p.in_where === 'off' || p.out_where === 'off' ? 'No location' : '');
const punchRow = (p, go) => row({ t: relDay(dayAt(p.in_at)), s: [at12(p.in_at) + ' – ' + (p.out_at ? at12(p.out_at) : live(p) ? 'now' : 'didn’t clock out'), p.brk_min ? dur(p.brk_min) + ' break' : '', go && (p.in_via === 'phone' || p.out_via === 'phone') ? 'Phone' : '', go ? where(p) : '', p.edited_at ? 'Changed by a manager' : ''].filter(Boolean).join(', '), v: broken(p) ? (go ? 'Fix' : '?') : dur(worked(p)), go });
function teamHours() {
  const mon = weekOf(today()), w = at.hweek || mon, step = stepper(w, addDays(mon, -364), mon, (m) => { at.hweek = m; render(); }); const H = hours[w];
  if (!H) { call('hours', { week: w }).then((r) => { hours[w] = r; if (route() === 'team') render(); }).catch((e) => toast(e.message)); return [step, empty('', 'Loading…')]; }
  const ids = Object.keys(H.names).sort((a, b) => H.names[a].name.localeCompare(H.names[b].name)), of = (id) => H.punches.filter((p) => p.person_id === id), planned = (id) => sum(S.shifts.filter((s) => s.person_id === id && weekOf(s.date) === w), shiftMin), pay = sum(H.punches, (p) => payFor(p, H.names[p.person_id])), unset = ids.some((id) => H.names[id].rate == null);
  return [step, h('div.card', h('div.fig', h('div.lbl', 'Hours worked'), h('div.big', dur(sum(H.punches, worked))), h('div.cap', 'About ' + money2(pay) + ' in wages' + (unset ? ', not counting people with no pay rate' : '') + '. No super or public holidays.'))),
    ids.length ? sec('People', list(ids.map((id) => { const l = of(id), bad = l.filter(broken).length; return row({ dot: bad ? '--down' : l.some(live) ? '--up' : '--grey', t: H.names[id].name, s: [planned(id) ? 'Planned ' + dur(planned(id)) : '', bad ? plural(bad, 'entry', 'entries') + ' to fix' : ''].filter(Boolean).join(', ') || null, v: dur(sum(l, worked)), vs: H.names[id].rate != null ? money2(sum(l, (p) => payFor(p, H.names[id]))) : 'No pay rate', go: () => openHours(H, id) }); }))) : empty('', 'Nobody has clocked in this week.'),
    list(action('Add missed hours', () => openPunch({}), 'plus'), H.punches.length ? action('Send as a spreadsheet', () => share(H, w), 'out') : null)];
}
function openHours(H, id) { const l = H.punches.filter((p) => p.person_id === id); const d = sheet({ title: H.names[id].name, body: [list(l.map((p) => punchRow(p, () => { d.shut(); openPunch(p); }))), h('p.note', 'Tap a day to change it.')] }); }
function openPunch(p) {
  const fresh = !p.id, date = when('Date', 'date', fresh ? today() : dayAt(p.in_at)), a = when('Start', 'time', fresh ? '16:00' : perth(p.in_at).slice(11, 16)), plan = fresh ? null : S.shifts.find((s) => s.person_id === p.person_id && s.date === dayAt(p.in_at)), z = when('Finish', 'time', p.out_at ? perth(p.out_at).slice(11, 16) : plan ? plan.end : '22:00'), brk = input({ value: String(p.brk_min || 0), inputMode: 'numeric', maxLength: 3 }), note = input({ value: p.note || '', placeholder: 'Why it changed', maxLength: 200 }), who = fresh ? manyPicker([], true) : null;
  const dist = (n) => (n == null ? '' : n >= 1000 ? (n / 1000).toFixed(1) + ' km away' : n + ' m away'), via = { phone: 'on their phone', shop: 'at the shop', manager: 'by a manager' };
  const info = fresh ? null : ['Clocked in ' + via[p.in_via] + (p.in_where === 'off' ? ', location off' : p.in_where === 'away' ? ', ' + dist(p.in_dist) : '') + '.', p.out_via && p.out_at ? 'Clocked out ' + via[p.out_via] + (p.out_where === 'off' ? ', location off' : p.out_where === 'away' ? ', ' + dist(p.out_dist) : '') + '.' : live(p) ? 'Still working. Saving sets the finish time.' : 'Didn’t clock out. Set when they finished.'].join(' ');
  const d = sheet({ title: fresh ? 'Add hours' : nameOf(p.person_id), body: [who ? sec('Who', who.el) : null, info ? h('p.note', info) : null, h('div.list', date.el, a.el, z.el, field('Break, min', brk), field('Note', note)), fresh ? null : list(row({ t: 'Remove these hours', cls: 'action del', plain: true, go: async () => { if (await ask('Remove these hours?', 'They won’t count towards pay.', 'Remove')) d.shut(quick('dropPunch', { id: p.id }, 'Removed')); } }))],
    save: { go: save('savePunch', () => { if (who && !who.value.length) return 'Pick who it’s for.'; if (!/^\d{1,3}$/.test(brk.value.trim() || '0')) return 'The break needs to be a number of minutes.'; return { id: p.id, person: who ? who.value[0] : undefined, date: date.value, start: a.value, end: z.value, brk: Number(brk.value.trim() || 0), note: note.value }; }, 'Hours saved') } }); if (who) who.onchange(d.touch);
}
async function share(H, w) {
  const q = (v) => { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, rows = [['Name', 'Date', 'Start', 'Finish', 'Break (min)', 'Hours', 'Est. pay', 'Clocked in', 'Clocked out', 'Note']].concat(H.punches.map((p) => { const r = H.names[p.person_id]; return [r.name, dayAt(p.in_at), perth(p.in_at).slice(11, 16), p.out_at ? perth(p.out_at).slice(11, 16) : '', p.brk_min, (worked(p) / 60).toFixed(2), r.rate == null ? '' : payFor(p, r).toFixed(2), p.in_via, p.out_via || '', p.note]; }));
  const f = new File(['\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n')], 'staff-hours-' + w + '.csv', { type: 'text/csv' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) {} return; } const u = URL.createObjectURL(f), l = h('a', { href: u, download: f.name }); document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}

// ---------- Team ----------
function viewTeam() {
  return [title('Team'), seg([['now', 'Now'], ['hours', 'Hours'], ['people', 'People']], at.team, (v) => { at.team = v; render(); }, 'Show')].concat(at.team === 'now' ? teamNow() : at.team === 'hours' ? teamHours() : [
    ...[['Staff', 'staff'], ['Managers', 'manager']].map(([n, r]) => { const l = S.team.filter((p) => p.role === r); return sec(n, list(l.length ? l.map((p) => row({ t: p.name, s: p.phones ? 'Signed in on ' + plural(p.phones, 'phone') : p.ready ? 'Signed out' : 'Hasn’t signed in yet', v: r === 'staff' ? (p.rate == null ? 'No pay rate' : money2(p.rate) + '/h') : null, soft: true, go: () => openPerson(p) })) : h('div.empty', 'Nobody here yet.'), action(r === 'staff' ? 'Add someone' : 'Add a manager', () => openPerson({ role: r }), 'plus'))); }),
    sec('Shop phone or tablet', list(S.devices.map((x) => row({ t: x.label || 'Device', s: 'Last used ' + relDay(dayAt(x.seen)).toLowerCase(), v: 'Remove', soft: true, go: async () => { if (await ask('Remove this device?', 'Nobody will be able to clock in on it.', 'Remove')) quick('signOut', { session: x.id }, 'Removed'); } })), action('Set up a device', async () => { quick('invite', { shop: true }, (r) => showCode(r.code, null)); }, 'plus')), { foot: 'It stays at the shop. People tap their name and enter their PIN to clock in.' }),
    sec('Clocking in on phones', list(row({ t: 'Shop location', s: S.shopSet ? 'Set. Clock-ins more than 150 m away are marked.' : 'Not set, so phones aren’t checked yet.', v: S.shopSet ? 'Change' : 'Set', soft: true, go: setShop })), { foot: 'Do this while you’re standing in the shop. Only the distance is kept, never where someone was.' })]);
}
async function setShop() {
  if (!await ask('Are you at the shop now?', 'This saves where this phone is as the shop’s location.', 'Yes, I’m at the shop', 'Not now', true)) return; if (!navigator.geolocation) return toast('This phone can’t share its location.');
  toast('Finding you…'); navigator.geolocation.getCurrentPosition((p) => { if (p.coords.accuracy > 100) return toast('The location isn’t clear enough. Try near a window.'); quick('setShop', { lat: p.coords.latitude, lng: p.coords.longitude }, 'Shop location saved'); }, () => toast('Location is turned off for this app.'), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}
function openPerson(p) {
  const money = (v, ph) => input({ value: v == null ? '' : String(v), inputMode: 'decimal', placeholder: ph, maxLength: 6 }), name = input({ value: p.name || '', placeholder: 'First name', maxLength: 40 }), r = [money(p.rate, 'Per hour'), money(p.rate_sat, 'Same as weekdays'), money(p.rate_sun, 'Same as weekdays')]; let role = p.role;
  const num = (i) => { const v = i.value.replace(/[$\s]/g, ''); return v === '' ? null : /^\d*\.?\d*$/.test(v) && /\d/.test(v) ? Number(v) : NaN; };
  const code = (newPin) => async () => { d.shut(); quick('invite', { id: p.id, newPin }, (x) => showCode(x.code, p)); };
  const d = sheet({ title: p.id ? p.name : role === 'staff' ? 'New staff member' : 'New manager', focus: p.id ? null : name, body: [h('div.list', field('Name', name)), seg([['staff', 'Staff'], ['manager', 'Manager']], role, (v) => { role = v; d.touch(); }, 'Role'), sec('Pay per hour', h('div.list', field('Weekdays', r[0]), field('Saturday', r[1]), field('Sunday', r[2])), { foot: 'Only managers can see this.' }),
    p.id ? list(action('Get a sign-in code', code(false), 'out'), action('Forgot their PIN', async () => { if (await ask('Reset ' + p.name + '’s PIN?', 'The old PIN stops working. They pick a new one with a new code.', 'Reset PIN')) code(true)(); }, 'gear')) : null,
    p.id && p.id !== S.me.id ? list(p.phones ? row({ t: 'Sign out of their phones', cls: 'action', plain: true, go: () => d.shut(quick('signOut', { id: p.id }, 'Signed out')) }) : null, row({ t: 'Remove from the team', cls: 'action del', plain: true, go: async () => { if (await ask('Remove ' + p.name + '?', 'They’re signed out straight away and their coming shifts are removed. Their hours are kept.', 'Remove')) d.shut(quick('removePerson', { id: p.id }, 'Removed')); } })) : null],
    save: { go: save('savePerson', () => { const v = r.map(num); if (v.some(Number.isNaN)) return 'Check the pay rates.'; return { id: p.id, name: name.value, role, rate: v[0], rate_sat: v[1], rate_sun: v[2] }; }, (x) => { if (p.id) toast('Saved'); else setTimeout(() => quick('invite', { id: x.id }, (c) => showCode(c.code, byId(S.team, x.id))), 300); }) } });
}
function showCode(c, p) {
  const url = location.origin + '/#join=' + c, nice = c.slice(0, 4) + ' ' + c.slice(4), text = 'My Grill Friend staff app: ' + url + '\nYour code is ' + nice;
  sheet({ title: p ? 'Code for ' + p.name : 'Shop device code', body: [h('div', h('div.bigcode', nice), h('p.note', { style: 'text-align:center' }, p ? 'Works for 2 days. Send it only to ' + p.name + '.' : 'Works once, for 1 hour. On the shop device, open ' + location.host + ' and enter it.')), p ? h('button.btn.fill.wide', { type: 'button', onclick: async () => { if (navigator.share) { try { await navigator.share({ text }); } catch (e) {} } else { try { await navigator.clipboard.writeText(text); toast('Copied'); } catch (e) { toast('Couldn’t copy it. Read the code out instead.'); } } } }, navigator.share ? 'Send code' : 'Copy message') : null, p ? h('p.note', 'On iPhone, they open the link in Safari, tap Share, then Add to Home Screen. The first time they open the new icon it asks for this code again.') : null] });
}
function openMe() {
  const d = sheet({ title: S.me.name, body: [boss() ? list(row({ t: 'Sales, till and costs', href: '/manage/' })) : null, S.shopSet ? h('p.note', 'Your location is only checked when you clock in or out, to see how far you are from the shop. The app keeps the distance, not where you are.') : null, list(row({ t: 'Sign out', cls: 'action del', plain: true, go: async () => { if (await ask('Sign out?', 'You’ll need a new code from a manager to get back in.', 'Sign out')) { d.shut(); try { await call('leave'); S = { kind: 'none' }; code = ''; needPin = null; draft = {}; hours = {}; render(true); } catch (e) { toast(e.message); } } } }))] });
}

// ---------- Signing up and signing in ----------
const logo = () => h('img', { src: '/icons/icon-512.png', alt: '' });
// One small form at a time. `go` returns nothing when it worked, or throws the words to show.
function joinForm(o) {
  const err = h('p.err', { role: 'alert', hidden: true }), b = h('button.btn.fill.wide', { type: 'submit' }, o.button);
  return [h('form.join', { noValidate: true, autocomplete: 'off', oninput: () => { err.hidden = true; }, onsubmit: async (ev) => { ev.preventDefault(); if (b.disabled) return; err.hidden = true; b.disabled = true; try { await o.go(); } catch (e) { err.textContent = e.message; err.hidden = false; } b.disabled = false; } }, logo(), h('h1', o.title), h('p', o.text), o.fields, err, b, o.back ? h('button.link', { type: 'button', onclick: () => { step = ''; code = ''; needPin = null; render(true); } }, 'Back') : null)];
}
const codeInput = (o) => { const i = input(o); i.setAttribute('aria-label', o.placeholder); i.className = 'code' + (o.type === 'password' ? ' short' : o.maxLength === 40 ? ' name' : ''); return i; }, pinInput = () => codeInput({ type: 'password', inputMode: 'numeric', maxLength: 4, placeholder: 'Pick a 4 number PIN', autocomplete: 'new-password' });
async function joinWith(body) { const r = await call('join', body); if (r.need) { needPin = r.name; step = 'pin'; return render(true); } code = ''; needPin = null; step = ''; history.replaceState(null, '', location.pathname); await enter(); }
function viewJoin() {
  if (step === 'pin') { const p = pinInput(); return joinForm({ title: 'Hi ' + needPin, text: 'Pick a PIN. You’ll use it to clock in at the shop.', fields: p, button: 'Continue', back: true, go: () => joinWith({ code, pin: p.value }) }); }
  if (step === 'code') { const c = codeInput({ value: code, placeholder: 'Your code', maxLength: 12, autocapitalize: 'characters', spellcheck: false }); return joinForm({ title: 'Enter your code', text: 'A manager can give you one.', fields: c, button: 'Continue', back: true, go: async () => { code = c.value.trim(); if (!code) throw new Error('Enter your code.'); await joinWith({ code }); } }); }
  if (step === 'up') { const n = codeInput({ placeholder: 'Your first name', maxLength: 40, autocapitalize: 'words', spellcheck: false }), p = pinInput(); return joinForm({ title: 'Sign up', text: 'Your name and a PIN for clocking in.', fields: [n, p], button: 'Sign up', back: true, go: async () => { await call('askJoin', { name: n.value, pin: p.value }); step = ''; await refresh(); } }); }
  return [h('div.join', logo(), h('h1', 'My Grill Friend'), h('p', 'Sign up to get started.'), h('div.btns', h('button.btn.fill', { type: 'button', onclick: () => { step = 'up'; render(true); } }, 'Sign up'), h('button.btn', { type: 'button', onclick: () => { step = 'code'; render(true); } }, 'I have a code')))];
}
const viewWaiting = () => [h('div.join', logo(), h('h1', 'Almost there, ' + S.name), h('p', 'Show a manager this number and they’ll let you in.'), h('div.num', S.num), h('p', 'This page opens by itself once they do.'), h('button.link', { type: 'button', onclick: async () => { if (await ask('Cancel this sign up?', '', 'Cancel it', 'Keep waiting')) { try { await call('unask'); await refresh(); } catch (e) { toast(e.message); } } } }, 'Start again'))];
function openRequest(q) {
  let who = (S.team.find((p) => p.name.toLowerCase() === q.name.toLowerCase()) || {}).id || '', role = 'staff'; const pickRow = h('select', { 'aria-label': 'Who is it?', onchange: () => { who = pickRow.value; show(); } }, h('option', { value: '' }, 'Someone new'), S.team.map((p) => h('option', { value: p.id }, p.name))), face = h('span'), roles = h('div.sec', seg([['staff', 'Staff'], ['manager', 'Manager']], role, (v) => { role = v; show(); }, 'Role')), foot = h('p.note'); pickRow.value = who;
  const show = () => { face.textContent = pickRow.selectedOptions[0].textContent; roles.hidden = !!who; const m = who ? byId(S.team, who).role === 'manager' : role === 'manager'; foot.textContent = m ? 'Managers see everything: sales, costs, the till and everyone’s pay.' : 'Staff only see their own shifts and tasks, the stock list, and a till count.'; }; show();
  const d = sheet({ title: q.name, body: [h('div', h('div.bigcode', q.num), h('p.note', { style: 'text-align:center' }, 'Only let them in if their phone shows this number.')), h('div.list', h('div.row.f.when', h('span', 'Who is it?'), h('span.pillval', face, pickRow))), roles, foot, list(row({ t: 'Turn away', cls: 'action del', plain: true, go: () => d.shut(quick('turnAway', { id: q.id }, 'Turned away')) }))],
    save: { text: 'Let in', go: save('letIn', () => ({ id: q.id, role, person: who || undefined }), (r) => { const p = byId(S.team, r.id); toast(q.name + ' is in'); if (p && p.role === 'staff' && p.rate == null) setTimeout(() => { if (!sheets.length) openPerson(p); }, 420); }) } });
}

// ---------- Till, for staff ----------
// They can count it and say what's low. Nothing about what was there before, what was taken out, or whether it adds up.
const NOTES = [100, 50, 20, 10, 5, 2, 1, .5, .2, .1, .05], coin = (v) => (v >= 1 ? '$' + v : Math.round(v * 100) + 'c');
function viewTill() {
  return [title('Till'), h('button.btn.fill.wide', { type: 'button', onclick: openCount }, 'Count the till'), sec('Running low', h('div.card', h('div.lows', { role: 'group', 'aria-label': 'Running low' }, NOTES.slice(1).reverse().map((v) => { const k = coin(v), on = S.low.includes(k), b = h('button', { type: 'button', 'aria-pressed': String(on), onclick: async () => { b.setAttribute('aria-pressed', String(!on)); if (!await quick('tillLow', { coin: k, on: !on })) b.setAttribute('aria-pressed', String(on)); } }, k); return b; }))), { foot: S.low.length ? 'Tap it again once it’s topped up.' : 'Tap any coins or notes that are running low.' })];
}
function openCount() {
  const n = {}, amt = bigAmount(''), note = input({ placeholder: 'Anything missing or odd', maxLength: 140 }); let mode = 'coins', d; amt.input.readOnly = true;
  const by = h('div.list', NOTES.map((v) => { const i = input({ inputMode: 'numeric', placeholder: '0', maxLength: 4, 'aria-label': 'Number of ' + coin(v) }), t = h('span'), up = (x) => { n[v] = Math.max(0, Math.min(9999, x)); t.textContent = n[v] ? money2(n[v] * v) : ''; amt.set(Math.round(sum(NOTES, (k) => k * 100 * (n[k] || 0))) / 100); }, st = (k) => () => { up((n[v] || 0) + k); i.value = n[v] || ''; d.touch(); }; i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); up(Number(i.value) || 0); });
    return h('div.row.denom', h('b', coin(v)), h('button.step', { type: 'button', 'aria-label': 'One less ' + coin(v), onclick: st(-1) }, icon('minus')), i, h('button.step', { type: 'button', 'aria-label': 'One more ' + coin(v), onclick: st(1) }, icon('plus')), t); }));
  d = sheet({ title: 'Count the till', tall: true, body: [amt.el, seg([['coins', 'Notes and coins'], ['total', 'Just the total']], mode, (v) => { mode = v; by.hidden = v !== 'coins'; amt.input.readOnly = v === 'coins'; if (v === 'total') amt.input.focus(); d.touch(); }, 'How to count'), by, h('div.list', field('Note', note))], save: { go: save('tillCount', () => { if (mode === 'total') return amt.value == null ? 'Enter the total.' : { amount: amt.value, note: note.value }; const c = {}; NOTES.forEach((v) => { if (n[v]) c[coin(v)] = n[v]; }); return Object.keys(c).length ? { coins: c, note: note.value } : 'Add the notes and coins you counted.'; }, 'Count saved. Thanks!') } });
}

// ---------- The shop phone or tablet ----------
function viewShop() {
  const on = S.people.filter((p) => p.on).length;
  return [h('div', h('div.shoptime', at12(nowMs())), h('p.note', { style: 'padding:0' }, fmtDay(today(), { weekday: 'long', day: 'numeric', month: 'long' }) + '. ' + (on ? on + ' clocked in.' : 'Nobody clocked in.'))), S.people.length ? h('div.shopgrid', S.people.map((p) => h('button', { type: 'button', onclick: () => openPad(p) }, p.name, h('small', dot(p.on === 'in' ? '--up' : p.on ? '--tint' : '--ghost'), p.on === 'in' ? 'Clocked in' : p.on ? 'On a break' : 'Not in')))) : empty('', 'Nobody is on the team yet.')];
}
function openPad(p) {
  if (!p.ready) return toast(p.name + ' needs to sign in on their phone and pick a PIN first.');
  let pin = '', wait = false, timer; const dots = h('div.pins', { role: 'status' }), msg = h('p.err', { role: 'alert' }), acts = h('div.btns');
  const buttons = (p.on ? [[p.on === 'in' ? 'Start break' : 'End break', p.on === 'in' ? 'break' : 'back'], ['Clock out', 'out']] : [['Clock in', 'in']]).map(([t, act]) => h('button.btn', { type: 'button', cls: (act === 'in' || act === 'out' ? 'fill ' : '') + (act === 'in' ? 'wide' : ''), onclick: async () => {
    if (wait) return; wait = true; draw(); try { await call('shopPunch', { person: p.id, pin, act }); d.shut(); toast(p.name + { in: ' is clocked in', out: ' is clocked out', break: ' is on a break', back: ' is back' }[act] + ', ' + at12(nowMs())); refresh().catch(() => {}); } catch (e) { pin = ''; msg.textContent = e.message; wait = false; draw(); } } }, t)); acts.append(...buttons);
  const draw = () => { dots.setAttribute('aria-label', pin.length + ' of 4 numbers entered'); dots.replaceChildren(...[0, 1, 2, 3].map((i) => h('i', { cls: i < pin.length ? 'on' : '' }))); buttons.forEach((b) => { b.disabled = wait || pin.length < 4; }); };
  const key = (k) => { clearTimeout(timer); timer = setTimeout(() => d.open && d.shut(), 30000); if (wait) return; msg.textContent = ''; pin = k === 'x' ? pin.slice(0, -1) : (pin + k).slice(0, 4); draw(); };
  const d = sheet({ title: p.name, cancel: 'Cancel', onclose: () => clearTimeout(timer), body: [dots, msg, h('div.pad', ['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((k) => h('button', { type: 'button', onclick: () => key(k) }, k)), h('span'), h('button', { type: 'button', onclick: () => key('0') }, '0'), h('button', { type: 'button', 'aria-label': 'Delete', onclick: () => key('x') }, icon('left'))), acts] });
  d.addEventListener('keydown', (ev) => { if (/^\d$/.test(ev.key)) key(ev.key); else if (ev.key === 'Backspace') key('x'); }); draw(); timer = setTimeout(() => d.open && d.shut(), 30000);
}

// ---------- Moving around ----------
const TABS = { staff: [['today', 'Today', 'home', viewMine], ['stock', 'Stock', 'costs', viewStock], ['till', 'Till', 'till', viewTill]], manager: [['home', 'Home', 'home', null], ['shifts', 'Shifts', 'cal', viewShifts], ['tasks', 'Tasks', 'check', viewTasks], ['stock', 'Stock', 'costs', viewStock], ['team', 'Team', 'people', viewTeam]] };
const route = () => { const r = location.hash.slice(1), t = TABS[S && S.kind]; return t && t.some((x) => x[0] === r && x[3]) ? r : S && S.kind === 'manager' ? 'team' : 'today'; }, go = (r) => { if (route() === r) render(true); else location.hash = r; };
const typing = () => { const a = document.activeElement; return a && view.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName); };
let shown = '';
function render(force) {
  if (!S) return; if (!force && (sheets.length || typing())) { held = true; return; } held = false;
  const t = TABS[S.kind], r = t ? route() : S.kind; document.body.classList.toggle('solo', !t); document.body.classList.toggle('few3', !!t && t.length < 4);
  if (t) $('#tabs').replaceChildren(h('div.brand', h('img', { src: '/icons/icon-192.png', alt: '' }), h('span', 'My Grill Friend', h('small', 'Staff'))), h('ul', { style: '--n:' + t.length }, t.map(([id, n, ic]) => h('li', h('a.tab', { href: id === 'home' ? '/manage/' : '#' + id, 'aria-current': id === r ? 'page' : null }, icon(ic), n)))));
  const y = shown === r ? scrollY : 0; view.replaceChildren(...(t ? t.find((x) => x[0] === r)[3]() : S.kind === 'shop' ? viewShop() : S.kind === 'waiting' ? viewWaiting() : viewJoin()).filter(Boolean)); shown = r; scrollTo(0, y);
}
hooks.closed = () => { if (held && !typing()) render(); };
view.addEventListener('focusout', () => setTimeout(() => { if (held) render(); }, 60));
const readJoin = () => { const m = /^#join=([A-Za-z0-9]{8})$/.exec(location.hash); if (m) { code = m[1].toUpperCase(); step = 'code'; } return !!m; };

// ---------- The opening ----------
const splashMade = $('#splash').cloneNode(true), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let splash = $('#splash'), splashFrom = performance.now(), skip = null;
splash.addEventListener('pointerdown', () => skip && skip());
function replay(hello) { if (splash) splash.remove(); splash = splashMade.cloneNode(true); splash.querySelector('.hello').textContent = hello || ''; splash.addEventListener('pointerdown', () => skip && skip()); document.body.append(splash); splashFrom = performance.now(); }
// Waits for the animation to finish (or a tap), then fades it away.
const played = () => new Promise((ok) => { const t = setTimeout(ok, Math.max(0, (calm ? 600 : 2350) - (performance.now() - splashFrom))); skip = () => { clearTimeout(t); ok(); }; });
function lift() { const e = splash; splash = null; if (e) { e.classList.add('off'); setTimeout(() => e.remove(), 420); } }
// Staff stay here. Managers go through to their side, with the logo still up until it loads.
const goesOn = () => S.kind === 'manager' && !/^#(shifts|tasks|stock|team)$/.test(location.hash);
async function welcome() { sheets.slice().forEach(closeDialog); replay(S.me ? 'Welcome, ' + S.me.name : ''); if (!goesOn()) render(true); await played(); if (goesOn()) return location.replace('/manage/'); lift(); }
async function enter() { const j = await call('state'); if (j.now) server.skew = j.now - Date.now(); S = j; await welcome(); }
addEventListener('hashchange', () => { if (readJoin()) { if (S && S.kind === 'none') render(true); return; } shown = ''; render(true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh().catch(() => {}); });
setInterval(() => { if (!document.hidden && S && TABS[S.kind] || S && S.kind === 'shop') refresh().catch(() => {}); }, 60000);
setInterval(() => { if (!document.hidden && S && S.kind === 'waiting') refresh().catch(() => {}); }, 4000);
setInterval(() => { if (S && (S.kind === 'shop' || (TABS[S.kind] && ['today', 'team'].includes(route())))) render(); }, 15000);
addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });
readJoin();
async function start() {
  try { const j = await call('state'); if (j.now) server.skew = j.now - Date.now(); S = j; if (S.me) splash && (splash.querySelector('.hello').textContent = 'Hi ' + S.me.name); if (!goesOn()) render(true); await played(); if (goesOn()) return location.replace('/manage/'); }
  catch (e) { await played(); view.replaceChildren(h('div.empty', h('b', 'Couldn’t load'), e.message), h('button.btn', { type: 'button', onclick: () => { view.replaceChildren(); start(); } }, 'Try again')); }
  lift();
}
// Moving between the team screens and the managers' side isn't opening the app, so no animation then.
let opened = ''; try { opened = sessionStorage.getItem('opened'); sessionStorage.setItem('opened', '1'); } catch (e) {}
if (opened && /^#(shifts|tasks|stock|team|till)$/.test(location.hash)) { splashFrom = -1e4; splash.remove(); splash = null; }
start();
