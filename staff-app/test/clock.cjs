// Checks what the clock says in every situation, with made-up times: node test/clock.cjs [url] [screenshot folder]
const { chromium, devices } = require('playwright'); const U = process.argv[2] || 'http://localhost:8799', OUT = process.argv[3];
const P = (s) => Date.parse(s + ':00+08:00'), FRI = '2027-01-08', SAT = '2027-01-09', shift = (date, start, end, note) => ({ id: date + start, date, start, end, note: note || '' }), punch = (a, b, o) => ({ id: 'p1', in_at: P(a), out_at: b ? P(b) : null, brk_at: null, brk_min: 0, missing: 0, ...o }), night = shift(FRI, '17:00', '01:00', 'Grill');
const mop = { id: 'm', title: 'Mop the floor', notes: '', kind: 'daily', weekday: null };
const CASES = [
  ['before', FRI + 'T16:15', [night], [], ['Your shift today, Grill', '5pm – 1am', 'Starts in 45m', 'Clock in']],
  ['late', FRI + 'T17:20', [night], [], ['Started at 5:00 pm', 'Clock in']],
  ['on', FRI + 'T19:30', [night], [punch(FRI + 'T16:58')], ['Clocked in', '2h 32m', 'Since 4:58 pm. Shift ends at 1:00 am.', 'Meal break', 'Clock out']],
  ['break', FRI + 'T20:10', [night], [punch(FRI + 'T16:58', null, { brk_at: P(FRI + 'T20:00') })], ['On your meal break', '10m', 'Unpaid, since 8:00 pm', 'End meal break']],
  ['after midnight', SAT + 'T00:30', [night], [punch(FRI + 'T16:58', null, { brk_min: 30 })], ['Clocked in', '7h 2m', 'Since 4:58 pm yesterday, less a 30m break. Shift ends at 1:00 am.', 'Today', 'Mop the floor'], ['Forgot']],
  ['forgot', SAT + 'T03:00', [night], [punch(FRI + 'T16:58')], ['Forgot to clock out?', 'Clock out']],
  ['finished', SAT + 'T01:10', [night], [punch(FRI + 'T16:58', SAT + 'T01:05', { brk_min: 30 })], ['Finished for today', '7h 37m', '4:58 pm to 1:05 am, less a 30m break', 'Clock in again']],
  ['long', FRI + 'T22:30', [night], [punch(FRI + 'T16:58')], ['Clocked in', 'Time for your meal break.']],
  ['split shift', FRI + 'T15:00', [shift(FRI, '10:00', '14:00'), night], [punch(FRI + 'T10:00', FRI + 'T14:00')], ['5pm – 1am', 'Starts in 2h', 'Clock in'], ['Clock in again']],
  ['no shift', FRI + 'T12:00', [shift(SAT, '17:00', '22:00')], [], ['Not clocked in', '12:00 pm', 'You don’t have a shift today.', 'Tomorrow']],
  ['missed clock-out', SAT + 'T16:00', [], [punch(FRI + 'T17:00', null, { missing: 1 })], ['Not clocked in', 'You didn’t clock out', '8 Jan, in at 5:00 pm', 'Fix it']],
  ['fix sent', SAT + 'T16:00', [], [punch(FRI + 'T17:00', null, { missing: 1 })], ['You didn’t clock out', 'Sent', '1 fix waiting for a manager'], ['Fix it'], [{ id: 'f', punch_id: 'p1', date: FRI, start: '17:00', end: '22:00', brk: 0 }]]
];
(async () => {
  const b = await chromium.launch(); let bad = 0;
  await Promise.all(CASES.map(async ([name, at, shifts, mine, want, not, asks]) => {
    const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, timezoneId: 'Europe/London', reducedMotion: 'reduce' }), p = await c.newPage(), errs = []; p.on('pageerror', (e) => errs.push(e.message)); await p.clock.setFixedTime(P(at));
    await p.route('**/api/state', (r) => r.fulfill({ json: { kind: 'staff', now: P(at), me: { name: 'Ana' }, shifts, lists: [], tasks: [mop], ticks: [], stock: [], mine, asks: asks || [], away: [], shopSet: false, low: [] } })); await p.goto(U); await p.getByText('Hi Ana').last().waitFor(); await p.waitForFunction(() => !document.querySelector('#splash, .landing')); const t = await p.locator('#view').innerText();
    const miss = want.filter((x) => !t.includes(x)).concat((not || []).filter((x) => t.includes(x)).map((x) => 'not ' + x), errs); if (miss.length) bad++; console.log((miss.length ? 'FAIL ' : 'ok   ') + name + (miss.length ? ': ' + miss.join(' | ') + '\n' + t : '')); if (OUT) await p.screenshot({ path: OUT + '/k-' + name.replace(/ /g, '-') + '.png' }); await c.close();
  }));
  console.log(bad ? bad + ' FAILED' : 'ALL PASSED ' + CASES.length); await b.close(); process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('STOPPED', e.message.slice(0, 600)); process.exit(1); });
