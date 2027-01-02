// My Grill Friend: the front page, what staff see, and the managers' team screens. The rest of the managers' side is in manage/. What each person may see or change is decided by the server.
import { $, bigAmount, DMY, WD, WDM, action, addDays, area, ask, bg, clock, closeDialog, daysBetween, dot, empty, field, fmtDay, h, holdRow, hooks, icon, input, iso, list, ls, money2, nowMs, perth, pick, plural, relDay, row, sec, seg, server, sheet, sheets, sum, toast, today, two, wdIndex, weekOf, when } from './ui.js';
const MIN = 6e4, HOUR = 36e5, view = $('#view'), WDL = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
let S = null, step = '', code = '', needPin = null, held = false, hours = {}, draft = {}, busy = false, pressing = false, landing = false;
// The shop trades past midnight, so a work day runs until 4am.
const workday = () => perth(nowMs() - 4 * 36e5).slice(0, 10);
const at = { week: null, hweek: null, team: 'now', show: 'all', find: '' };

// ---------- Talking to the server ----------
async function call(name, body) {
  let r; try { r = await fetch('/api/' + name, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body || {}) }); } catch (e) { throw new Error('No connection. Check your internet and try again.'); }
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && name !== 'state') { S = { kind: 'none' }; Motion.keep(); render(true); }
  if (!r.ok) throw new Error(j.error || 'Something went wrong. Try again.'); return j;
}
async function refresh() {
  const j = await call('state'); Motion.keep(j.now - Date.now(), j); const was = S && S.kind, before = S && JSON.stringify({ ...S, now: 0 }); if (j.now) server.skew = j.now - Date.now(); S = j;
  if (was === 'waiting' && TABS[j.kind]) return welcome(); if (was && was !== j.kind) { step = ''; return render(true); } if (before !== JSON.stringify({ ...j, now: 0 })) render();
}
// For sheets: gives back nothing when it worked, or the words to show when it didn't.
const save = (name, body, done) => async () => { try { const b = typeof body === 'function' ? body() : body; if (typeof b === 'string') return b; const r = await call(name, b); hours = {}; await refresh().catch(() => {}); render(); if (done) typeof done === 'string' ? toast(done) : done(r); } catch (e) { return e.message; } };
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
const shiftEnd = (s) => Date.parse(s.date + 'T' + s.start + ':00Z') - 8 * HOUR + shiftMin(s) * MIN, shiftStart = (s) => Date.parse(s.date + 'T' + s.start + ':00Z') - 8 * HOUR;
const when12 = (ms) => at12(ms) + (dayAt(ms) === today() ? '' : ' ' + relDay(dayAt(ms)).toLowerCase());
async function doPunch(act, btn) {
  if (busy) return; const p = S.mine.find(live);
  if (act === 'out' && p) { const left = dueToday().filter((t) => !doneTick(t)).length, undone = S.lists.filter((l) => (lateOn() ? l.at === 'close' : l.at === 'open' || l.at === 'prep') && leftOn(l)); if (!await ask('Clock out now?', 'You’ve worked ' + dur(worked(p)) + ', finishing at ' + at12(nowMs()) + '.' + (left ? ' You still have ' + plural(left, 'task') + ' to tick off.' : '') + (undone.length ? ' Not finished: ' + undone.map((l) => l.name + ' (' + leftOn(l) + ' left)').join(', ') + '.' : ''), 'Clock out', 'Not yet', true)) return; }
  busy = true; const was = btn.textContent, big = act === 'in' || act === 'out'; btn.disabled = true; btn.textContent = big ? (S.shopSet ? 'Checking you’re at the shop…' : 'One moment…') : was;
  let r = null; try { r = await call('punch', { act, geo: big ? await position() : null }); await refresh().catch(() => {}); } catch (e) { toast(e.message); refresh().catch(() => {}); }
  busy = false; if (!r) { btn.disabled = false; btn.textContent = was; } render();
  if (r) toast({ in: 'You’re clocked in', out: 'You’re clocked out', break: 'Enjoy your break', back: 'Welcome back' }[act] + (r.where === 'away' ? '. It’s marked as away from the shop.' : r.where === 'off' && big ? '. Your location was off, so a manager may check.' : ''));
}
// Says one thing at a time: when you start, how long you've been on, or what you just worked.
function clockCard() {
  const p = S.mine.find(live), day = workday(), shifts = S.shifts.filter((s) => s.date === day && shiftEnd(s) > nowMs()), done = S.mine.filter((x) => x.out_at && !x.missing).sort((a, b) => a.out_at - b.out_at), last = done[done.length - 1], next = shifts.find((s) => !last || shiftStart(s) > last.out_at - 30 * MIN);
  const btn = (t, act, fill) => { const b = h('button.btn', { type: 'button', cls: fill ? 'fill' : '', onclick: () => doPunch(act, b) }, t); return b; }, card = (cls, st, big, cap, ...rest) => h('div.card.clock', { id: 'clock' }, h('div', h('div.st', { cls }, st), h('div.big', { cls: /–/.test(big) ? 'long' : '' }, big), cap ? h('div.cap', cap) : null), rest), brk = (x) => (x.brk_min ? ', less a ' + dur(x.brk_min) + ' break' : '');
  if (p) {
    const mineNow = shifts[0] || S.shifts.find((s) => s.date === day), over = nowMs() - p.in_at > 12 * HOUR || (mineNow && nowMs() - shiftEnd(mineNow) > 90 * MIN && p.in_at < shiftEnd(mineNow));
    return card(p.brk_at ? 'brk' : 'on', p.brk_at ? 'On your meal break' : 'Clocked in', p.brk_at ? dur(fl(nowMs()) - fl(p.brk_at)) : dur(worked(p)), p.brk_at ? 'Unpaid, since ' + when12(p.brk_at) : 'Since ' + when12(p.in_at) + brk(p) + (shifts[0] ? '. Shift ends at ' + clock(shifts[0].end) + '.' : ''),
      over ? h('p.warn', 'Forgot to clock out? Clock out now, then fix the time under Your hours.') : !p.brk_at && !p.brk_min && worked(p) >= 300 ? h('p.warn', '5 hours in. Time for your meal break.') : null, h('div.btns', btn(p.brk_at ? 'End meal break' : 'Meal break', p.brk_at ? 'back' : 'break', !!p.brk_at), btn('Clock out', 'out', !p.brk_at)));
  }
  if (next) { const m = Math.ceil((shiftStart(next) - nowMs()) / MIN); return card('', next.note ? 'Your shift today, ' + next.note : 'Your shift today', span(next), m > 0 ? 'Starts in ' + dur(m) : m > -5 ? 'Starting now' : 'Started at ' + clock(next.start), btn('Clock in', 'in', true)); }
  if (last) return card('on', 'Finished for today', dur(sum(done, worked)), done.length > 1 ? 'Across ' + done.length + ' clock-ins, last out at ' + at12(last.out_at) : at12(last.in_at) + ' to ' + at12(last.out_at) + brk(last), btn('Clock in again', 'in', false));
  return card('', 'Not clocked in', at12(nowMs()), S.shifts.length ? 'You don’t have a shift today.' : null, btn('Clock in', 'in', true));
}

// ---------- What regular staff see ----------
function viewMine() {
  const next = S.shifts, old = S.mine.filter(broken), due = dueToday(), left = due.filter((t) => !doneTick(t)).length, duties = S.tasks.filter((t) => t.kind === 'duty'), lists = listSec(), on = S.mine.some(live);
  return [title('Hi ' + S.me.name, fmtDay(today(), { weekday: 'long', day: 'numeric', month: 'long' })), clockCard(),
    old.length ? h('div.banner', h('div', h('b', 'You didn’t clock out'), h('p', fmtDay(dayAt(old[0].in_at), WDM) + ', in at ' + at12(old[0].in_at) + '.')), S.asks.some((f) => f.punch_id === old[0].id) ? h('span.badge', 'Sent') : h('button.btn', { type: 'button', onclick: () => openFix(old[0]) }, 'Fix it')) : null, on ? lists : null,
    sec('Your shifts', next.length ? list(next.map((s) => row({ t: s.date === workday() ? 'Today' : relDay(s.date), s: s.note || null, v: span(s) }))) : list(h('div.empty', 'No shifts coming up.'))), on ? null : lists,
    list(row({ t: 'Your hours', s: S.asks.length ? plural(S.asks.length, 'fix', 'fixes') + ' waiting for a manager' : 'See your week or fix a time', go: openMine }), row({ t: 'Time off', s: awayLine(), go: openAway })), bell(),
    due.length ? sec('Your tasks', list(due.map(taskRow)), { foot: left ? plural(left, 'task') + ' left today.' : 'All done for today.' }) : null,
    duties.length ? sec('You look after', list(duties.map((t) => row({ t: t.title, s: t.notes || null })))) : null];
}

// ---------- Your own hours, fixing a time, and time off ----------
const daySpan = (a, z) => fmtDay(a, WDM).replace(',', '') + (z > a ? ' – ' + fmtDay(z, WDM).replace(',', '') : ''), AWAY = { asked: 'Waiting', ok: 'Approved', no: 'Not approved' };
const awayLine = () => { const n = S.away.filter((a) => a.state === 'asked').length, next = S.away.find((a) => a.state === 'ok'); return n ? plural(n, 'request') + ' waiting for a manager' : next ? 'You’re off ' + daySpan(next.start, next.end) : 'Tell us when you can’t work'; };
function openMine() {
  const mon = weekOf(today()); let w = mon; const box = h('div.sbox'), d = sheet({ title: 'Your hours', tall: true, body: box });
  const draw = async () => {
    const step = stepper(w, addDays(mon, -182), mon, (m) => { w = m; draw(); }), want = w; box.replaceChildren(step, empty('', 'Loading…')); let H; try { H = await call('myHours', { week: w }); } catch (e) { box.replaceChildren(step, empty('', e.message)); return; } if (want !== w || !d.open) return;
    const wait = S.asks.filter((f) => weekOf(f.date) === w), fix = (p) => { d.shut(); openFix(p); };
    box.replaceChildren(...[step, h('div.card', h('div.fig', h('div.lbl', 'Hours worked'), h('div.big', dur(sum(H.punches, worked))), h('div.cap', H.approved ? 'Approved by a manager.' : 'After meal breaks.'))),
      H.punches.length ? sec('', list(H.punches.map((p) => { const ask = wait.find((f) => f.punch_id === p.id); return row({ t: relDay(dayAt(p.in_at)), s: [at12(p.in_at) + ' – ' + (p.out_at ? at12(p.out_at) : live(p) ? 'now' : 'didn’t clock out'), p.brk_min ? dur(p.brk_min) + ' break' : '', ask ? 'Fix sent' : ''].filter(Boolean).join(', '), v: broken(p) ? 'Fix' : dur(worked(p)), go: live(p) ? null : () => fix(p) }); })), { foot: 'Something wrong? Tap the day.' }) : empty('', 'No hours this week.'),
      wait.length ? sec('Waiting for a manager', list(wait.map((f) => row({ t: fmtDay(f.date, WDM), s: t12(f.start) + ' – ' + t12(f.end) + (f.brk ? ', ' + dur(f.brk) + ' break' : ''), v: 'Take back', soft: true, plain: true, go: async () => { if (await quick('dropFix', { id: f.id }, 'Taken back')) draw(); } })))) : null, list(action('Add a shift I missed', () => fix({}), 'plus'))].filter(Boolean));
  }; draw();
}
function openFix(p) {
  const fresh = !p.id, on = fresh ? today() : dayAt(p.in_at), plan = fresh ? null : S.shifts.find((s) => s.date === on), date = when('Date', 'date', on), a = when('Start', 'time', fresh ? '16:00' : perth(p.in_at).slice(11, 16)), z = when('Finish', 'time', p.out_at ? perth(p.out_at).slice(11, 16) : plan ? plan.end : '22:00'), brk = input({ value: String(p.brk_min || 0), inputMode: 'numeric', maxLength: 3 }), note = input({ placeholder: 'What happened?', maxLength: 200 });
  sheet({ title: fresh ? 'Add a shift' : 'Fix a time', body: [h('p.note', fresh ? 'For when you worked but didn’t clock in.' : 'Put in the times you really worked.'), h('div.list', date.el, a.el, z.el, field('Break, min', brk), field('Note', note)), h('p.note', 'A manager checks it before it counts.')], save: { text: 'Send', go: save('askFix', () => (/^\d{1,3}$/.test(brk.value.trim() || '0') ? { id: p.id, date: date.value, start: a.value, end: z.value, brk: Number(brk.value.trim() || 0), note: note.value } : 'The break needs to be a number of minutes.'), 'Sent to a manager') } });
}
function openAway() {
  const a = when('First day', 'date', addDays(today(), 1)), z = when('Last day', 'date', addDays(today(), 1)), note = input({ placeholder: 'Optional', maxLength: 140 }); a.el.addEventListener('input', () => { if (z.value < a.value) z.set(a.value); });
  const d = sheet({ title: 'Time off', body: [h('div.list', a.el, z.el, field('Reason', note)), S.away.length ? sec('Your days', list(S.away.map((x) => row({ dot: { asked: '--tint', ok: '--up', no: '--down' }[x.state], t: daySpan(x.start, x.end), s: x.note || null, v: AWAY[x.state], soft: true, plain: true, go: async () => { if (await ask(x.state === 'no' ? 'Remove this from your list?' : 'Take this back?', '', x.state === 'no' ? 'Remove' : 'Take it back')) d.shut(quick('dropAway', { id: x.id }, 'Done')); } })))) : null], save: { text: 'Send', go: save('askAway', () => ({ start: a.value, end: z.value, note: note.value }), 'Sent to a manager') } });
}

// ---------- Reminders ----------
const canBell = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; let bellOn = false;
if (canBell()) navigator.serviceWorker.register('/sw.js').then((g) => g.pushManager.getSubscription()).then((x) => { bellOn = !!x && Notification.permission === 'granted'; }).catch(() => {});
async function turnOn() {
  try {
    if (await Notification.requestPermission() !== 'granted') { ls.set('mgf-bell', 'no'); render(); return toast('Reminders are blocked. You can allow them in your phone’s settings.'); }
    const { key } = await call('pushKey'); if (!key) throw new Error('Reminders aren’t set up yet.'); const g = await navigator.serviceWorker.ready, raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const x = await g.pushManager.getSubscription() || await g.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); await call('pushOn', { endpoint: x.endpoint }); bellOn = true; render(); toast('Reminders are on');
  } catch (e) { toast(/^[A-Z].*\.$/.test(e.message) ? e.message : 'Couldn’t turn reminders on. Try again.'); }
}
async function turnOff() { try { const g = await navigator.serviceWorker.ready, x = await g.pushManager.getSubscription(); if (x) await x.unsubscribe(); await call('pushOff'); bellOn = false; ls.set('mgf-bell', 'no'); render(); toast('Reminders are off'); } catch (e) { toast(e.message); } }
const bell = () => (!canBell() || bellOn || Notification.permission === 'denied' || ls.get('mgf-bell') ? null : h('div.banner', h('div', h('b', 'Get reminders?'), h('p', boss() ? 'When someone wants to join, needs a time fixed or asks for time off.' : 'Before a shift, and if you forget to clock out.'), h('button.link.quiet', { type: 'button', onclick: () => { ls.set('mgf-bell', 'no'); render(); } }, 'No thanks')), h('button.btn', { type: 'button', onclick: turnOn }, 'Turn on')));
const bellRow = () => (canBell() ? list(row({ t: 'Reminders', v: bellOn ? 'On' : 'Off', soft: true, go: () => { sheets.slice().forEach(closeDialog); bellOn ? turnOff() : turnOn(); } })) : null);

// ---------- Today ----------
const shiftsOn = (d) => S.shifts.filter((s) => s.date === d);
const doneTick = (t) => S.ticks.find((x) => x.task_id === t.id && x.period === (t.kind === 'weekly' ? weekOf(workday()) : workday()));
const dueToday = () => S.tasks.filter((t) => (t.kind === 'daily' && !t.list_id) || (t.kind === 'weekly' && (t.weekday === wdIndex(workday()) || (t.weekday < wdIndex(workday()) && !doneTick(t)))));
const shiftRow = (s, go) => row({ t: nameOf(s.person_id), s: s.note || null, v: span(s), vs: dur(shiftMin(s)), cls: s.person_id === S.me.id ? 'mine' : '', go });
function teamNow() {
  const d = workday(), on = shiftsOn(d), due = dueToday(), left = due.filter((t) => !doneTick(t)).length, taskSec = !due.length ? listSec() : [listSec(), sec('Tasks today', list(due.map(taskRow)), { foot: left ? plural(left, 'task') + ' left.' : 'All done.' })];
  const low = S.stock.filter((x) => x.state === 'low' || x.state === 'out'), last = Math.max(0, ...S.stock.map((x) => x.at || 0)), late = on.filter((s) => { const m = (nowMs() - Date.parse(s.date + 'T' + s.start + ':00Z') + 8 * HOUR) / MIN; return m > 10 && m < shiftMin(s) && !S.came.includes(s.person_id); });
  const alone = S.team.length < 5 && !S.team.some((p) => p.role === 'staff');
  return [S.requests.length ? sec('Wants to join', list(S.requests.map((q) => row({ dot: '--tint', t: q.name, s: 'Number ' + q.num + (q.device ? ', on ' + (/^[AEIOaeio]|^iP/.test(q.device) ? 'an ' : 'a ') + q.device : ''), v: 'Check', go: () => openRequest(q) })))) : null,
    S.fixes.length ? sec('Times to check', list(S.fixes.map((f) => row({ dot: '--tint', t: nameOf(f.person_id), s: fmtDay(f.date, WDM) + ', ' + t12(f.start) + ' – ' + t12(f.end) + (f.brk ? ', ' + dur(f.brk) + ' break' : ''), v: 'Check', go: () => openAsk(f) })))) : null,
    S.away.some((a) => a.state === 'asked') ? sec('Time off to answer', list(S.away.filter((a) => a.state === 'asked').map((a) => row({ dot: '--tint', t: nameOf(a.person_id), s: daySpan(a.start, a.end), v: 'Answer', go: () => openOff(a) })))) : null,
    bell(), alone ? h('div.banner', h('div', h('b', 'Add your staff'), h('p', 'They sign up on their phone and you let them in here. Or add them yourself.')), h('button.btn', { type: 'button', onclick: () => { at.team = 'people'; render(true); } }, 'Start')) : null,
    S.fix.length ? sec('Needs fixing', list(S.fix.map((p) => row({ t: nameOf(p.person_id), s: 'Didn’t clock out. In at ' + at12(p.in_at) + ', ' + relDay(dayAt(p.in_at)).toLowerCase(), v: 'Fix', go: () => openPunch(p) })))) : null,
    sec('Working now', S.open.length ? list(S.open.map((o) => row({ dot: o.brk_at ? '--tint' : '--up', t: nameOf(o.person_id), s: o.brk_at ? 'On a break since ' + at12(o.brk_at) : null, v: dur(fl(nowMs()) - fl(o.in_at)), vs: 'since ' + at12(o.in_at) }))) : empty('', 'Nobody is clocked in.')),
    late.length ? sec('Not in yet', list(late.map((s) => row({ dot: '--down', t: nameOf(s.person_id), s: 'Shift started at ' + clock(s.start) })))) : null,
    sec('Shifts today', on.length ? list(on.map((s) => shiftRow(s, () => openShift(s)))) : list(h('div.empty', 'No shifts today.'))), taskSec,
    sec('Stock', list(row({ t: low.length ? plural(low.length, 'item') + ' low or out' : 'Nothing marked low', s: low.length ? low.slice(0, 6).map((x) => x.name).join(', ') + (low.length > 6 ? ' and more' : '') : null, vs: last ? 'Checked ' + relDay(dayAt(last)).toLowerCase() : 'Not checked yet', go: () => { at.show = low.length ? 'low' : 'all'; go('stock'); } })))];
}

function openAsk(f) {
  const was = f.in_at ? at12(f.in_at) + ' – ' + (f.out_at ? at12(f.out_at) : 'didn’t clock out') + (f.brk_min ? ', ' + dur(f.brk_min) + ' break' : '') : 'Nothing clocked', plan = S.shifts.find((s) => s.person_id === f.person_id && s.date === f.date);
  const d = sheet({ title: nameOf(f.person_id), body: [list(row({ t: 'Day', v: fmtDay(f.date, WDM) }), row({ t: 'Clocked', v: was }), row({ t: 'Asked for', v: clock(f.start) + ' – ' + clock(f.end) + (f.brk ? ', ' + dur(f.brk) + ' break' : ''), strong: true }), plan ? row({ t: 'Planned shift', v: span(plan) }) : null), f.note ? h('p.note', '“' + f.note + '”') : null, list(row({ t: 'Say no', cls: 'action del', plain: true, go: () => d.shut(quick('answerFix', { id: f.id, ok: false }, 'Left as it was')) }))], save: { text: 'Approve', go: save('answerFix', { id: f.id, ok: true }, 'Hours updated') } });
}
function openOff(a) {
  const on = S.shifts.filter((s) => s.person_id === a.person_id && s.date >= a.start && s.date <= a.end), d = sheet({ title: nameOf(a.person_id), body: [list(row({ t: 'Time off', v: daySpan(a.start, a.end), strong: true }), on.length ? row({ t: 'Shifts on those days', v: on.map((s) => fmtDay(s.date, WDM)).join(', ') }) : null), a.note ? h('p.note', '“' + a.note + '”') : null, on.length ? h('p.note', 'Their shifts stay until you change them.') : null, a.state === 'asked' ? list(row({ t: 'Say no', cls: 'action del', plain: true, go: () => d.shut(quick('answerAway', { id: a.id, ok: false }, 'Answered')) })) : list(holdRow('time off', () => d.shut(quick('dropAway', { id: a.id }, 'Removed'))))], save: a.state === 'asked' ? { text: 'Approve', go: save('answerAway', { id: a.id, ok: true }, 'Approved') } : null });
}
const offOn = (d) => S.away.filter((a) => a.start <= d && a.end >= d);

// ---------- Shifts ----------
function viewShifts() {
  const mon = weekOf(today()), w = at.week || mon, rows = S.shifts.filter((s) => s.date >= w && s.date <= addDays(w, 6)), mine = rows.filter((s) => s.person_id === S.me.id);
  const days = WD.map((_, i) => addDays(w, i)).map((d) => { const on = rows.filter((s) => s.date === d); if (!on.length && !boss()) return null;
    return sec(Math.abs(daysBetween(today(), d)) > 1 ? fmtDay(d, { weekday: 'long', day: 'numeric', month: 'short' }) : relDay(d) + ', ' + fmtDay(d, WDM), [on.length ? list(on.map((s) => shiftRow(s, boss() ? () => openShift(s) : null))) : h('p.foot', 'Nobody on.'), boss() && offOn(d).length ? list(offOn(d).map((a) => row({ dot: a.state === 'ok' ? '--grey' : '--tint', t: nameOf(a.person_id), v: a.state === 'ok' ? 'Time off' : 'Asked for time off', soft: true, go: () => openOff(a) }))) : null], boss() ? { right: add('Add', () => openShift({ date: d })) } : null); });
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
  const last = S.shifts.filter((x) => x.date <= s.date).pop(), date = when('Date', 'date', s.date), a = when('Start', 'time', s.start || (last && last.start) || '16:00'), z = when('Finish', 'time', s.end || (last && last.end) || '22:00'), who = manyPicker(s.id ? [s.person_id] : [], !!s.id), note = input({ value: s.note || '', placeholder: 'Optional, like Grill', maxLength: 80 }), clash = h('p.note.warned', { hidden: true });
  const look = () => { const l = offOn(date.value).filter((x) => who.value.includes(x.person_id)); clash.hidden = !l.length; clash.textContent = l.map((x) => nameOf(x.person_id) + (x.state === 'ok' ? ' has' : ' asked for') + ' time off that day.').join(' '); }; date.el.addEventListener('input', look);
  const d = sheet({ title: s.id ? 'Change shift' : 'New shift', body: [sec('Who', who.el, s.id ? null : { foot: 'Pick everyone working these times.' }), clash, h('div.list', date.el, a.el, z.el, field('Note', note)), s.id ? list(holdRow('shift', () => d.shut(quick('dropShift', { id: s.id }, 'Shift removed')))) : null],
    save: { go: save('saveShift', () => (who.value.length ? { id: s.id, people: who.value, date: date.value, start: a.value, end: z.value, note: note.value } : 'Pick who’s working.'), 'Shift saved') } }); who.onchange(() => { d.touch(); look(); }); look();
}

// ---------- Tasks ----------
// Shows the tick straight away and puts it back if the server says no, so a whole list can be ticked quickly.
async function setTick(t, on) {
  Motion.tick(t.id);
  const was = doneTick(t); if (!on && was && !boss() && !was.mine) return toast('Someone else ticked that one off.'); const now = on ? { task_id: t.id, period: t.kind === 'weekly' ? weekOf(workday()) : workday(), at: nowMs(), mine: 1, person_id: S.me.id } : null;
  S.ticks = S.ticks.filter((x) => x !== was).concat(now || []); if (redraw) redraw(); render(true); try { await call('tick', { id: t.id, on }); } catch (e) { toast(e.message); await refresh().catch(() => { S.ticks = S.ticks.filter((x) => x !== now).concat(was || []); }); render(); }
}
// Checklists. The ones for this part of the night come first.
const lateOn = () => { const h = Number(perth(nowMs()).slice(11, 13)); return h >= 20 || h < 4; }, jobsOn = (l) => S.tasks.filter((t) => t.list_id === l.id), leftOn = (l) => (l.at === 'need' ? 0 : jobsOn(l).filter((t) => !doneTick(t)).length);
const listRow = (l) => { const j = jobsOn(l), d = j.filter(doneTick).length, need = l.at === 'need'; return row({ t: l.name, s: need ? (d ? d + ' made today' : 'When something’s almost out') : null, bar: need || !j.length ? null : d / j.length, color: d === j.length ? '--up' : '--tint', v: need ? null : !j.length ? 'Empty' : d === j.length ? 'Done' : d + ' of ' + j.length, soft: true, go: () => openList(l.id) }); };
const listsNow = () => { const o = lateOn() ? ['close', 'need', 'prep', 'open'] : ['open', 'prep', 'need', 'close']; return S.lists.slice().sort((a, b) => o.indexOf(a.at) - o.indexOf(b.at)); };
const listSec = () => (S.lists.length ? sec('Checklists', list(listsNow().map(listRow)), boss() ? null : { foot: 'All done? Help each other out.' }) : null);
let redraw = null;
function openList(id) {
  const l0 = S.lists.find((x) => x.id === id), box = h('div.sbox'), d = sheet({ title: l0.name, tall: true, body: box, onclose: () => { redraw = null; } });
  redraw = () => {
    const l = S.lists.find((x) => x.id === id); if (!l) { redraw = null; d.shut(); return; } $('h2', d).textContent = l.name; const jobs = jobsOn(l), parts = [...new Set(jobs.map((t) => t.part))], left = leftOn(l), sb = $('.sbody', d), y = sb.scrollTop;
    const bar = h('b'), part = jobs.length ? 1 - left / jobs.length : 0; bar.style.width = part * 100 + '%'; bar.style.background = left ? 'var(--tint)' : 'var(--up)'; Motion.bar(l.id, bar, part);
    box.replaceChildren(...[jobs.length && l.at !== 'need' ? h('div.prog', h('span.track', bar), h('span', jobs.length - left + ' of ' + jobs.length)) : null, l.tip ? h('p.note.tipline', l.tip) : null, ...parts.map((p) => sec(p, list(jobs.filter((t) => t.part === p).map(taskRow)))), jobs.length ? null : empty('', 'No jobs on this one yet.'), jobs.length && l.at !== 'need' ? h('p.note', { style: 'text-align:center' }, left ? plural(left, 'job') + ' left.' : 'All done. Nice work.') : null,
      boss() ? list(action('Add a job', () => openTask({ kind: 'daily', list_id: l.id, part: parts[parts.length - 1] || '' }), 'plus'), row({ t: 'Change this checklist', cls: 'action', plain: true, go: () => editList(l) })) : null].filter(Boolean)); sb.scrollTop = y;
  }; redraw();
}
function editList(l) {
  const name = input({ value: l.name || '', placeholder: 'Like Kitchen closing', maxLength: 60 }), tip = area('Note at the top (optional)', l.tip); let at = l.at || 'open';
  const d = sheet({ title: l.id ? 'Change checklist' : 'New checklist', focus: l.id ? null : name, body: [h('div.list', field('Name', name)), sec('When', seg([['open', 'Opening'], ['prep', 'Prep'], ['need', 'If low'], ['close', 'Closing']], at, (v) => { at = v; d.touch(); }, 'When'), { foot: '“If low” is for things only made when they’re almost out. Those never count as left to do.' }), h('div.list', tip.el), l.id ? list(row({ t: 'Remove this checklist', cls: 'action del', plain: true, go: async () => { if (await ask('Remove “' + l.name + '”?', 'Its ' + plural(jobsOn(l).length, 'job') + ' will go too.', 'Remove')) d.shut(quick('dropList', { id: l.id }, 'Removed')); } })) : null],
    save: { go: save('saveList', () => ({ id: l.id, name: name.value, at, tip: tip.value }), l.id ? 'Saved' : 'Checklist added') } });
}
function taskRow(t) {
  const done = doneTick(t), others = boss() && t.person_id && t.person_id !== S.me.id ? nameOf(t.person_id) : '', late = t.kind === 'weekly' && !done && t.weekday < wdIndex(workday());
  const tick = h('button.tick', { type: 'button', role: 'checkbox', 'aria-checked': String(!!done), 'aria-label': t.title, onclick: () => setTick(t, !doneTick(t)) }, h('i', icon('check'))); Motion.pop(t.id, tick.firstChild);
  const info = [done ? (boss() ? 'Done by ' + (done.person_id === S.me.id ? 'you' : nameOf(done.person_id)) : done.mine ? 'Done by you' : 'Done') + (dayAt(done.at) === today() || dayAt(done.at) === workday() ? ' at ' + at12(done.at) : ' on ' + fmtDay(dayAt(done.at), { weekday: 'long' })) : late ? 'Was due ' + WDL[t.weekday] : '', others].filter(Boolean).join(', ');
  const e = h('div.row', tick, h(boss() || t.notes ? 'button.mid' : 'span.mid', { type: boss() || t.notes ? 'button' : null, onclick: boss() ? () => openTask(t) : t.notes ? () => sheet({ title: t.title, body: h('p.note.pre', t.notes) }) : null }, h('span.t', { cls: done ? 'donetext' : '' }, t.title), info ? h('span.s', info) : null, t.notes && !done ? h('span.s.clip', t.notes) : null)); e.style.setProperty('--ins', '52px'); return e;
}
function viewTasks() {
  const openEdit = () => editList({}), of = (k) => S.tasks.filter((t) => t.kind === k && !t.list_id), duties = of('duty'), wk = of('weekly').sort((a, b) => a.weekday - b.weekday), mk = (kind) => (boss() ? { right: add('Add', () => openTask({ kind })) } : {});
  const groups = [...new Set(duties.map((t) => t.person_id || ''))].sort((a, b) => (b === S.me.id) - (a === S.me.id) || (a === '') - (b === ''));
  return [title('Tasks'), sec('Checklists', S.lists.length ? list(listsNow().map(listRow)) : list(h('div.empty', 'Lists to tick off, like opening and closing.')), boss() ? { right: add('New', () => openEdit()) } : null),
    sec('Responsibilities', duties.length ? list(groups.flatMap((g) => duties.filter((t) => (t.person_id || '') === g).map((t) => row({ t: t.title, s: [g ? (g === S.me.id ? 'You' : nameOf(g)) : 'Everyone', t.notes].filter(Boolean).join('. '), go: boss() ? () => openTask(t) : null })))) : list(h('div.empty', boss() ? 'What each person looks after, like the fryers or the front counter.' : 'Nothing set for you yet.')), mk('duty')),
    sec('Every day', of('daily').length ? list(of('daily').map(taskRow)) : list(h('div.empty', 'Daily jobs that aren’t on a checklist.')), mk('daily')),
    sec('This week', wk.length ? h('div.cols', [...new Set(wk.map((t) => t.weekday))].map((n) => h('div.sec', h('p.foot', n === wdIndex(workday()) ? WDL[n] + ', today' : WDL[n]), list(wk.filter((t) => t.weekday === n).map(taskRow))))) : list(h('div.empty', 'No weekly tasks yet.')), Object.assign({ foot: wk.length ? 'Weekly tasks start fresh every Monday.' : null }, mk('weekly')))];
}
function openTask(t) {
  const name = input({ value: t.title || '', placeholder: t.kind === 'duty' ? 'Like Front counter' : 'Like Clean the fryers', maxLength: 120 }), notes = area('How to do it (optional)', t.notes); let kind = t.kind, wd = String(t.weekday == null ? wdIndex(workday()) : t.weekday), who = t.person_id || ''; const inList = !!t.list_id, part = input({ value: t.part || '', placeholder: 'Optional, like Before we open', maxLength: 40 });
  const drop = (label, opts, get, set) => { const txt = h('span'), s = h('select', { 'aria-label': label, onchange: () => { set(s.value); txt.textContent = s.selectedOptions[0].textContent; } }, opts.map(([v, n]) => h('option', { value: v }, n))); s.value = get(); txt.textContent = s.selectedOptions[0].textContent; return h('div.row.f.when', h('span', label), h('span.pillval', txt, s)); };
  const dayRow = drop('Day', WDL.map((n, i) => [String(i), n]), () => wd, (v) => { wd = v; }); dayRow.hidden = kind !== 'weekly';
  const d = sheet({ title: inList ? (t.id ? 'Change job' : 'New job') : t.id ? 'Change task' : 'New task', focus: t.id ? null : name, body: [inList ? null : seg([['daily', 'Daily'], ['weekly', 'Weekly'], ['duty', 'Responsibility']], kind, (v) => { kind = v; dayRow.hidden = v !== 'weekly'; d.touch(); }, 'Type'), h('div.list', field(inList ? 'Job' : 'Task', name), inList ? field('Heading', part) : drop('Who', [['', 'Everyone']].concat(S.people.map((p) => [p.id, p.name])), () => who, (v) => { who = v; }), dayRow, notes.el), t.id ? list(row({ t: 'Remove', cls: 'action del', plain: true, go: async () => { if (await ask('Remove “' + t.title + '”?', '', 'Remove')) d.shut(quick('dropTask', { id: t.id }, 'Removed')); } })) : null],
    save: { go: save('saveTask', () => ({ id: t.id, title: name.value, notes: notes.value, kind, weekday: Number(wd), person: who || null, list: t.list_id || null, part: part.value }), 'Saved') } });
}

// ---------- Stock ----------
// Groups come from groups.js. Any other group a manager makes goes at the end.
const AREAS = window.AREAS;
const GROUPS = AREAS.flatMap((a) => a[2]), groupAt = (c) => { const i = GROUPS.indexOf(c); return i < 0 ? 99 : i; };
const LV = [['ok', 'Good'], ['low', 'Low'], ['out', 'Out']];
function viewStock() {
  const n = Object.keys(draft).length, bar = h('div.savebar', { hidden: !n }), show = () => { const k = Object.keys(draft).length; bar.hidden = !k; bar.replaceChildren(h('button.btn.fill', { type: 'button', onclick: async (ev) => { ev.target.disabled = true; const items = Object.entries(draft).map(([id, state]) => ({ id, state })); if (await quick('stockCheck', { items }, 'Stock check saved')) { draft = {}; render(true); } else ev.target.disabled = false; } }, 'Save ' + plural(k, 'item'))); }; show();
  const levels = (x) => { const box = h('div.levels', { role: 'group', 'aria-label': x.name }); LV.forEach(([v, t]) => box.append(h('button', { type: 'button', cls: v, 'aria-pressed': String((draft[x.id] || x.state) === v), onclick: () => { draft[x.id] = v; [...box.children].forEach((b, i) => b.setAttribute('aria-pressed', String(LV[i][0] === v))); show(); } }, t))); return box; };
  const lows = S.stock.filter((x) => x.state === 'low' || x.state === 'out').length, buy = h('div', { hidden: at.show !== 'low' }, boss() && lows ? list(row({ t: 'Put them on the shopping list', cls: 'action', plain: true, href: '/manage/#shopping' })) : null);
  const body = h('div.cols.sticky'), draw = () => { const q = at.find.toLowerCase(), area = AREAS.find((a) => a[0] === at.show), l = S.stock.filter((x) => (at.show !== 'low' || x.state === 'low' || x.state === 'out') && (!area || area[2].includes(x.category)) && x.name.toLowerCase().includes(q)); const byLevel = at.show === 'low', of = byLevel ? (x) => (x.state === 'out' ? 'Out' : 'Low') : (x) => x.category, heads = byLevel ? ['Out', 'Low'].filter((g) => l.some((x) => of(x) === g)) : [...new Set(l.map(of))].sort((a, b) => groupAt(a) - groupAt(b) || (a < b ? -1 : 1)); if (byLevel) l.sort((a, b) => groupAt(a.category) - groupAt(b.category) || a.name.localeCompare(b.name));
    body.replaceChildren(...(l.length ? heads.map((c) => sec(c || 'Other', list(l.filter((x) => of(x) === c).map((x) => { const mid = [h('span.t', x.name), boss() && x.at ? h('span.s', relDay(dayAt(x.at)) + ', ' + nameOf(x.person_id)) : null]; return h('div.row', boss() ? h('button.mid', { type: 'button', 'aria-label': 'Change ' + x.name, onclick: () => openStock(x) }, mid) : h('span.mid', mid), levels(x)); })))) : [empty('', at.show === 'low' ? 'Nothing is low or out.' : S.stock.length ? 'No items match.' : boss() ? 'Add the things you want checked.' : 'No items to check yet.')])); }; draw();
  return [title('Stock'), seg([['all', 'All'], ...AREAS.map((a) => [a[0], a[1]]), ['low', 'Low']], at.show, (v) => { at.show = v; draw(); buy.hidden = v !== 'low'; scrollTo(0, 0); }, 'Show'), h('label.search', icon('search'), h('input', { type: 'search', placeholder: 'Find an item', 'aria-label': 'Find an item', value: at.find, oninput: (ev) => { at.find = ev.target.value; draw(); } })), body, buy, boss() ? list(action('Add an item', () => openStock({}), 'plus'), S.stock.length ? action('Copy low and out for WhatsApp', () => sendLow(S.stock.map((x) => ({ ...x, state: draft[x.id] || x.state })), fmtDay(today(), WDM), { h, sheet, list, toast }), 'out') : null) : null, bar];
}
function openStock(x) {
  const name = input({ value: x.name || '', placeholder: 'Like Brioche buns', maxLength: 80 }), cat = input({ value: x.category || '', placeholder: 'Like Drinks', maxLength: 40 }), cats = [...new Set(GROUPS.concat(S.stock.map((s) => s.category).filter(Boolean)))];
  const d = sheet({ title: x.id ? 'Change item' : 'New item', focus: x.id ? null : name, body: [h('div.list', field('Item', name), field('Group', cat)), cats.length ? h('div.chips', cats.map((c) => h('button', { type: 'button', onclick: () => { cat.value = c; d.touch(); } }, c))) : null, x.id ? list(holdRow('item', () => d.shut(quick('dropStock', { id: x.id }, 'Removed')))) : null], save: { go: save('saveStock', () => ({ id: x.id, name: name.value, category: cat.value }), 'Saved') } });
}

// ---------- Hours ----------
const where = (p) => (p.in_where === 'away' || p.out_where === 'away' ? 'Away from the shop' : p.in_where === 'off' || p.out_where === 'off' ? 'No location' : '');
const punchRow = (p, go) => row({ t: relDay(dayAt(p.in_at)), s: [at12(p.in_at) + ' – ' + (p.out_at ? at12(p.out_at) : live(p) ? 'now' : 'didn’t clock out'), p.brk_min ? dur(p.brk_min) + ' break' : '', go && !p.brk_min && worked(p) >= 330 ? 'No break' : '', go && (p.in_via === 'phone' || p.out_via === 'phone') ? 'Phone' : '', go ? where(p) : '', p.edited_at ? 'Changed by a manager' : ''].filter(Boolean).join(', '), v: broken(p) ? (go ? 'Fix' : '?') : dur(worked(p)), go });
function teamHours() {
  const mon = weekOf(today()), w = at.hweek || mon, step = stepper(w, addDays(mon, -364), mon, (m) => { at.hweek = m; render(); }); const H = hours[w];
  if (!H) { call('hours', { week: w }).then((r) => { hours[w] = r; if (route() === 'team') render(); }).catch((e) => toast(e.message)); return [step, empty('', 'Loading…')]; }
  const ids = Object.keys(H.names).sort((a, b) => H.names[a].name.localeCompare(H.names[b].name)), of = (id) => H.punches.filter((p) => p.person_id === id), planned = (id) => sum(S.shifts.filter((s) => s.person_id === id && weekOf(s.date) === w), shiftMin), pay = sum(H.punches, (p) => payFor(p, H.names[p.person_id])), unset = ids.some((id) => H.names[id].rate == null), ready = ids.filter((id) => !H.approved[id] && of(id).every((p) => p.out_at && !p.missing));
  return [step, h('div.card', h('div.fig', h('div.lbl', 'Hours worked'), h('div.big', dur(sum(H.punches, worked))), h('div.cap', 'About ' + money2(pay) + ' in wages' + (unset ? ', not counting people with no pay rate' : '') + '. No super or public holidays.'))),
    ids.length ? sec('People', list(ids.map((id) => { const l = of(id), bad = l.filter(broken).length; return row({ dot: bad ? '--down' : l.some(live) ? '--up' : '--grey', t: H.names[id].name, s: [planned(id) ? 'Planned ' + dur(planned(id)) : '', bad ? plural(bad, 'entry', 'entries') + ' to fix' : '', H.approved[id] ? 'Approved' : ''].filter(Boolean).join(', ') || null, v: dur(sum(l, worked)), vs: H.names[id].rate != null ? money2(sum(l, (p) => payFor(p, H.names[id]))) : 'No pay rate', go: () => openHours(H, id) }); }))) : empty('', 'Nobody has clocked in this week.'),
    ready.length ? h('button.btn.fill.wide', { type: 'button', onclick: async () => { if (await ask('Approve these hours?', plural(ready.length, 'person', 'people') + ', ' + dur(sum(ready, (id) => sum(of(id), worked))) + ' in total. If the hours change later, you’ll need to approve them again.', 'Approve', 'Not yet', true)) quick('approve', { week: w, people: ready }, 'Hours approved'); } }, ready.length === ids.length ? 'Approve this week' : 'Approve ' + plural(ready.length, 'person', 'people')) : ids.length && ids.every((id) => H.approved[id]) ? h('p.note', { style: 'text-align:center' }, 'Everyone’s hours are approved.') : null,
    list(action('Add missed hours', () => openPunch({}), 'plus'), H.punches.length ? action('Send as a spreadsheet', () => share(H, w), 'out') : null)];
}
function openHours(H, id) { const l = H.punches.filter((p) => p.person_id === id); const d = sheet({ title: H.names[id].name, body: [list(l.map((p) => punchRow(p, () => { d.shut(); openPunch(p); }))), h('p.note', H.approved[id] ? 'Approved. Changing a day means approving again.' : 'Tap a day to change it.')] }); }
function openPunch(p) {
  const fresh = !p.id, date = when('Date', 'date', fresh ? today() : dayAt(p.in_at)), a = when('Start', 'time', fresh ? '16:00' : perth(p.in_at).slice(11, 16)), plan = fresh ? null : S.shifts.find((s) => s.person_id === p.person_id && s.date === dayAt(p.in_at)), z = when('Finish', 'time', p.out_at ? perth(p.out_at).slice(11, 16) : plan ? plan.end : '22:00'), brk = input({ value: String(p.brk_min || 0), inputMode: 'numeric', maxLength: 3 }), note = input({ value: p.note || '', placeholder: 'Why it changed', maxLength: 200 }), who = fresh ? manyPicker([], true) : null;
  const dist = (n) => (n == null ? '' : n >= 1000 ? (n / 1000).toFixed(1) + ' km away' : n + ' m away'), via = { phone: 'on their phone', shop: 'at the shop', manager: 'by a manager' };
  const info = fresh ? null : ['Clocked in ' + via[p.in_via] + (p.in_where === 'off' ? ', location off' : p.in_where === 'away' ? ', ' + dist(p.in_dist) : '') + '.', p.out_via && p.out_at ? 'Clocked out ' + via[p.out_via] + (p.out_where === 'off' ? ', location off' : p.out_where === 'away' ? ', ' + dist(p.out_dist) : '') + '.' : live(p) ? 'Still working. Saving sets the finish time.' : 'Didn’t clock out. Set when they finished.'].join(' ');
  const d = sheet({ title: fresh ? 'Add hours' : nameOf(p.person_id), body: [who ? sec('Who', who.el) : null, info ? h('p.note', info) : null, h('div.list', date.el, a.el, z.el, field('Break, min', brk), field('Note', note)), h('p.note', 'Breaks here are unpaid meal breaks. Leave out paid rest breaks.'), fresh ? null : list(row({ t: 'Remove these hours', cls: 'action del', plain: true, go: async () => { if (await ask('Remove these hours?', 'They won’t count towards pay.', 'Remove')) d.shut(quick('dropPunch', { id: p.id }, 'Removed')); } }))],
    save: { go: save('savePunch', () => { if (who && !who.value.length) return 'Pick who it’s for.'; if (!/^\d{1,3}$/.test(brk.value.trim() || '0')) return 'The break needs to be a number of minutes.'; return { id: p.id, person: who ? who.value[0] : undefined, date: date.value, start: a.value, end: z.value, brk: Number(brk.value.trim() || 0), note: note.value }; }, 'Hours saved') } }); if (who) who.onchange(d.touch);
}
async function share(H, w) {
  const q = (v) => { v = String(v == null ? '' : v); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; }, rows = [['Name', 'Date', 'Start', 'Finish', 'Break (min)', 'Hours', 'Est. pay', 'Clocked in', 'Clocked out', 'Note', 'Approved']].concat(H.punches.map((p) => { const r = H.names[p.person_id]; return [r.name, dayAt(p.in_at), perth(p.in_at).slice(11, 16), p.out_at ? perth(p.out_at).slice(11, 16) : '', p.brk_min, (worked(p) / 60).toFixed(2), r.rate == null ? '' : payFor(p, r).toFixed(2), p.in_via, p.out_via || '', p.note, H.approved[p.person_id] ? 'Yes' : 'No']; }));
  const f = new File(['\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n')], 'staff-hours-' + w + '.csv', { type: 'text/csv' });
  if (navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) {} return; } const u = URL.createObjectURL(f), l = h('a', { href: u, download: f.name }); document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
}

// ---------- Pay ----------
// Someone is paid up when they've been paid to the end of last week.
const lastSun = () => addDays(weekOf(today()), -1), paidUp = (id) => !!S.paid[id] && S.paid[id].upto >= lastSun(), until = (d) => 'Paid until ' + fmtDay(d, d.slice(0, 4) === today().slice(0, 4) ? WDM : Object.assign({}, WDM, { year: 'numeric' }));
function teamPay() {
  const line = (p, plain) => { const x = S.paid[p.id]; return row({ dot: plain ? null : paidUp(p.id) ? '--up' : '--down', t: p.name, s: x ? until(x.upto) : 'Nothing recorded yet', v: x ? money2(x.amount) : null, soft: true, go: () => openPay(p) }); };
  const staff = S.team.filter((p) => p.role === 'staff'), due = staff.filter((p) => !paidUp(p.id)), ok = staff.filter((p) => paidUp(p.id)), left = Object.keys(S.gone).filter((id) => S.paid[id] && nowMs() - S.paid[id].at < 60 * 864e5).map((id) => ({ id, name: S.gone[id] }));
  return [staff.length ? null : empty('No staff here yet', 'Add someone below, then tap their name to put in their pay.'),
    due.length ? sec('To pay', list(due.map((p) => line(p))), { foot: 'Not paid up to ' + fmtDay(lastSun(), WDM) + ' yet.' }) : null, ok.length ? sec('Paid', list(ok.map((p) => line(p)))) : null, list(action('Add someone', () => openPerson({ role: 'staff' }), 'plus')),
    sec('Managers', list(S.team.filter((p) => p.role === 'manager').map((p) => line(p, true)))), left.length ? sec('Left the team', list(left.map((p) => line(p, true)))) : null, h('p.note', 'Only managers can see this.')];
}
function openPay(p) {
  const amt = bigAmount(''), last = S.paid[p.id], date = when('Paid until', 'date', paidUp(p.id) ? today() : lastSun()), note = input({ placeholder: 'Optional', maxLength: 200 }), past = h('div'); let old = [];
  const d = sheet({ title: p.name, focus: amt.input, body: [amt.el, h('div.list', date.el, field('Note', note)), last ? null : h('p.note', 'Nothing recorded yet.'), past],
    save: { go: async () => {
      const amount = amt.value; if (!amount) return 'Put in how much they were paid.'; if (!date.value) return 'Pick the date they’re paid until.';
      if (old.some((x) => x.upto === date.value) && !await ask('Add another payment?', p.name + ' is already down as paid until ' + fmtDay(date.value, WDM) + '.', 'Add it', 'Go back', true)) return 'Not saved. Change the date if it’s for different days.';
      return save('savePay', { person: p.id, amount, upto: date.value, note: note.value }, 'Saved')();
    } } });
  call('pays', { person: p.id }).then((r) => { old = r.list; if (old.length) past.append(sec('Payments', list(old.map((x) => row({ t: until(x.upto), s: ['Added ' + relDay(dayAt(x.at)).toLowerCase() + ' by ' + nameOf(x.by_id), x.note].filter(Boolean).join(', '), v: money2(x.amount), go: () => { d.shut(); openPaid(p, x); } }))))); }).catch(() => {});
}
function openPaid(p, x) { const d = sheet({ title: p.name, body: [list(row({ t: 'Amount', v: money2(x.amount), strong: true }), row({ t: 'Paid until', v: fmtDay(x.upto, Object.assign({ weekday: 'short' }, DMY)) }), row({ t: 'Added', v: relDay(dayAt(x.at)) + ' by ' + nameOf(x.by_id) }), x.note ? row({ t: 'Note', s: x.note }) : null), h('p.note', 'If it’s wrong, remove it and add it again.'), list(holdRow('payment', () => d.shut(quick('dropPay', { id: x.id }, 'Removed'))))] }); }

// ---------- Team ----------
function viewTeam() {
  return [title('Team'), seg([['now', 'Now'], ['hours', 'Hours'], ['pay', 'Pay'], ['people', 'People']], at.team, (v) => { at.team = v; render(); }, 'Show')].concat(at.team === 'now' ? teamNow() : at.team === 'hours' ? teamHours() : at.team === 'pay' ? teamPay() : [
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
  const d = sheet({ title: S.me.name, body: [boss() ? list(row({ t: 'Sales, till and costs', href: '/manage/' })) : h('p.note', 'On the shop’s tablet, tap your name and enter your PIN to clock in or out. If you forget your PIN, a manager can reset it.'), h('p.note', 'Meal breaks are unpaid. Don’t tap Meal break for a paid 10 minute rest.'), bellRow(), S.shopSet ? h('p.note', 'Your location is only checked when you clock in or out, to see how far you are from the shop. The app keeps the distance, not where you are.') : null, list(row({ t: 'Sign out', cls: 'action del', plain: true, go: async () => { if (await ask('Sign out?', 'You don’t need to between shifts, this phone stays signed in. If you do, your PIN gets you back in.', 'Sign out')) { d.shut(); if (bellOn) { try { const x = await (await navigator.serviceWorker.ready).pushManager.getSubscription(); if (x) await x.unsubscribe(); } catch (e) {} bellOn = false; } try { await call('leave'); await refresh(); code = ''; needPin = null; draft = {}; hours = {}; } catch (e) { toast(e.message); } } } }))] });
}

// ---------- Signing up and signing in ----------
const logo = () => h('img.logo', { src: '/icons/logo.webp', alt: '' }), again = () => { step = ''; code = ''; needPin = null; render(true); };
const iphone = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone && !matchMedia('(display-mode: standalone)').matches;
// One small form at a time. `go` returns nothing when it worked, or throws the words to show.
function joinForm(o) {
  const err = h('p.err', { role: 'alert', hidden: true }), b = h('button.btn.fill.wide', { type: 'submit' }, o.button);
  return [h('form.join.form', { noValidate: true, autocomplete: 'off', oninput: () => { err.hidden = true; }, onsubmit: async (ev) => { ev.preventDefault(); if (b.disabled) return; err.hidden = true; b.disabled = true; try { await o.go(); } catch (e) { err.textContent = e.message; err.hidden = false; } b.disabled = false; } }, logo(), h('h1', o.title), h('p', o.text), o.fields, err, b, o.back ? h('button.link', { type: 'button', onclick: o.leave || again }, o.back === true ? 'Back' : o.back) : null)];
}
const codeInput = (o) => { const i = input(o); i.setAttribute('aria-label', o.placeholder); i.className = 'code' + (o.maxLength === 4 ? ' short' : o.maxLength === 40 ? ' name' : ''); return i; };
// Plain text on purpose: a password box makes phones offer to invent and save a password. It shows while you pick it, and is hidden when you sign in.
const pinInput = (label, hide) => { const i = codeInput({ inputMode: 'numeric', pattern: '[0-9]*', maxLength: 4, placeholder: label }); if (hide) i.classList.add('hid'); i.addEventListener('input', () => { i.value = i.value.replace(/\D/g, ''); }); return i; };
async function joinWith(body) { const r = await call('join', body); if (r.need) { needPin = r.name; step = 'pin'; return render(true); } code = ''; needPin = null; step = ''; history.replaceState(null, '', location.pathname); await enter(); }
function viewLocked() {
  const p = pinInput('Your PIN', true); p.addEventListener('input', () => { if (p.value.length === 4) p.form.requestSubmit(); });
  return joinForm({ title: 'Hi ' + S.name, text: 'Enter your PIN to sign in.', fields: p, button: 'Sign in', back: 'Not ' + S.name + '?', leave: async () => { if (await ask('Use this phone for someone else?', 'To get back in as ' + S.name + ' you’d sign up again and a manager lets you in.', 'Yes, forget ' + S.name)) { try { await call('forget'); await refresh(); } catch (e) { toast(e.message); } } }, go: async () => { try { await call('unlock', { pin: p.value }); } catch (e) { p.value = ''; if (!/PIN/.test(e.message)) refresh().catch(() => {}); throw e; } await enter(); } });
}
function viewJoin() {
  if (step === 'pin') { const p = pinInput('Pick a 4 number PIN'); return joinForm({ title: 'Hi ' + needPin, text: 'Pick a PIN. You’ll use it to clock in at the shop.', fields: p, button: 'Continue', back: true, go: () => joinWith({ code, pin: p.value }) }); }
  if (step === 'code') { const c = codeInput({ value: code, placeholder: 'Your code', maxLength: 12, autocapitalize: 'characters', spellcheck: false }); return joinForm({ title: 'Enter your code', text: 'A manager can give you one.', fields: c, button: 'Continue', back: true, go: async () => { code = c.value.trim(); if (!code) throw new Error('Enter your code.'); await joinWith({ code }); } }); }
  if (step === 'up') { const n = codeInput({ placeholder: 'Your first name', maxLength: 40, autocapitalize: 'words', spellcheck: false }), p = pinInput('Pick a 4 number PIN'); return joinForm({ title: 'Sign up', text: 'You’ll use the PIN to clock in at the shop, so pick one you’ll remember.', fields: [n, p], button: 'Sign up', back: true, go: async () => { await call('askJoin', { name: n.value, pin: p.value }); step = ''; await refresh(); } }); }
  return [h('div.join', logo(), h('h1.brandname', 'My Grill Friend'), h('p', 'New here, or on a new phone? Sign up and a manager will let you in.'), h('div.btns', h('button.btn.fill', { type: 'button', onclick: () => { step = 'up'; render(true); } }, 'Sign up'), h('button.btn', { type: 'button', onclick: () => { step = 'code'; render(true); } }, 'I have a code')), iphone ? h('p.tip', h('b', 'Put it on your Home Screen first. '), 'Tap Share, then Add to Home Screen, and sign up from there.') : null)];
}
const viewWaiting = () => [h('div.join', logo(), h('h1', 'Almost there, ' + S.name), h('p', 'Show a manager this number and they’ll let you in.'), h('div.num', S.num), h('p', 'Leave this open. It lets you in by itself.'), h('button.link', { type: 'button', onclick: async () => { if (await ask('Cancel this sign up?', '', 'Cancel it', 'Keep waiting')) { try { await call('unask'); await refresh(); } catch (e) { toast(e.message); } } } }, 'Start again'))];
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
  const buttons = (p.on ? [[p.on === 'in' ? 'Meal break' : 'End meal break', p.on === 'in' ? 'break' : 'back'], ['Clock out', 'out']] : [['Clock in', 'in']]).map(([t, act]) => h('button.btn', { type: 'button', cls: (act === 'in' || act === 'out' ? 'fill ' : '') + (act === 'in' ? 'wide' : ''), onclick: async () => {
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
let shown = '', seen = '';
function render(force) {
  if (!S) return; if (redraw && !pressing && !busy) redraw(); if (landing || busy || (!force && (pressing || sheets.length || typing()))) { held = true; return; } held = false;
  const t = TABS[S.kind], r = t ? route() : S.kind; document.body.classList.toggle('solo', !t); document.body.classList.toggle('few3', !!t && t.length < 4);
  if (t) Motion.tabs($('#tabs'), S.kind, () => [h('div.brand', h('img', { src: '/icons/icon-192.png', alt: '' }), h('span', 'My Grill Friend', h('small', 'Staff'))), h('ul', t.map(([id, n, ic]) => h('li', h('a.tab', { href: id === 'home' ? '/manage/' : '#' + id }, icon(ic), n))))], t.findIndex((x) => x[0] === r));
  const y = shown === r ? scrollY : 0; view.replaceChildren(...(t ? t.find((x) => x[0] === r)[3]() : S.kind === 'shop' ? viewShop() : S.kind === 'waiting' ? viewWaiting() : S.kind === 'locked' ? viewLocked() : viewJoin()).flat(2).filter(Boolean)); if (!t && S.kind !== 'shop' && !window.Opening.on) view.firstChild.classList.add('moved'); if (t && seen && seen !== r && !window.Opening.on) Motion.enter(view); shown = seen = r; scrollTo(0, y);
}
hooks.closed = () => { if (held && !typing()) render(); };
// Never redraw between a finger going down and its tap landing, or the tap would be lost.
let lifted; addEventListener('pointerdown', () => { clearTimeout(lifted); pressing = true; }, true); ['pointerup', 'pointercancel'].forEach((e) => addEventListener(e, () => { clearTimeout(lifted); lifted = setTimeout(() => { pressing = false; if (held) render(); }, 80); }, true));
view.addEventListener('focusout', () => setTimeout(() => { if (held) render(); }, 60));
// A link straight to Pay, from the managers' first page.
const readPay = () => { if (location.hash === '#pay') { at.team = 'pay'; history.replaceState(null, '', '#team'); } };
const readJoin = () => { const m = /^#join=([A-Za-z0-9]{8})$/.exec(location.hash); if (m) { code = m[1].toUpperCase(); step = 'code'; } return !!m; };

// ---------- The opening ----------
// Staff stay here. Managers go through to their side, where the logo plays.
const goesOnHash = () => !/^#(shifts|tasks|stock|team)$/.test(location.hash), goesOn = () => S.kind === 'manager' && goesOnHash(), take = (j) => { if (j.now) server.skew = j.now - Date.now(); S = j; Motion.keep(server.skew, j); };
const home = () => $('.join > .logo') || (innerWidth < 900 ? $('.title .avatar img') : $('#tabs .brand img'));
const cross = (hello) => { Opening.mem('hello', hello); location.replace('/manage/'); };
async function arrive() { landing = false; render(true); landing = true; await Motion.frames(5); await Opening.land(home); landing = false; if (held) render(); }
async function welcome() { sheets.slice().forEach(closeDialog); if (document.activeElement) document.activeElement.blur(); step = ''; scrollTo(0, 0); if (goesOn()) return cross('Welcome, ' + S.me.name); landing = true; await Opening.play(S.me ? 'Welcome, ' + S.me.name : ''); await arrive(); }
async function enter() { take(await call('state')); await welcome(); }
addEventListener('hashchange', () => { readPay(); if (readJoin()) { if (S && S.kind === 'none') render(true); return; } shown = ''; render(true); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && !landing) refresh().catch(() => {}); });
setInterval(() => { if (!document.hidden && !landing && !busy && S && (TABS[S.kind] || S.kind === 'shop')) refresh().catch(() => {}); }, 60000);
setInterval(() => { if (!document.hidden && !landing && S && S.kind === 'waiting') refresh().catch(() => {}); }, 4000);
// Keeps the times moving. Staff only need their clock redrawn.
setInterval(() => { if (!S || document.hidden) return; if (S.kind === 'staff') { const c = $('#clock'); if (c && !busy && !pressing && !landing && !sheets.length) c.replaceWith(clockCard()); } else if (S.kind === 'shop' || (S.kind === 'manager' && route() === 'team')) render(); }, 15000);
addEventListener('pageshow', (ev) => { if (ev.persisted) location.reload(); });
readJoin(); readPay();
async function start() {
  // Coming across from the managers' side: show what's already here, then check it.
  const k = Opening.on ? null : Motion.kept(); if (k && !goesOnHash()) { [server.skew, S] = k; landing = false; render(true); return refresh().catch(() => {}); }
  landing = Opening.on; try { take(await call('state')); if (goesOn()) return cross('Hi ' + S.me.name); Opening.greet(S.me ? 'Hi ' + S.me.name : S.kind === 'locked' ? 'Hi ' + S.name : ''); await Opening.over; await arrive(); }
  catch (e) { await Opening.over; landing = false; view.replaceChildren(h('div.join', logo(), h('h1', 'No connection'), h('p', e.message), h('button.btn.fill', { type: 'button', onclick: () => { view.replaceChildren(); start(); } }, 'Try again'))); await Opening.land(home); }
}
start();
