import { goodEndpoint, publicKey, tell } from './push.js';
// My Grill Friend staff app: the server. Every request is checked here, never in the page.
// Three kinds of sign-in: a staff phone (bare minimum), a manager phone (everything), and the shop device (which can only clock people in and out with their PIN).
const MIN = 6e4, HOUR = 36e5, DAY = 864e5, COOKIE = '__Host-mgf';
const perth = (ms) => new Date(ms + 8 * HOUR).toISOString();                 // Perth never changes its clocks
const dateOf = (ms) => perth(ms).slice(0, 10), addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);
// The shop trades past midnight, so a work day runs until 4am. Tasks and tonight's shifts don't change over while people are still closing up.
const workDay = (ms) => dateOf(ms - 4 * HOUR);
const mondayOf = (d) => addDays(d, -((new Date(d + 'T00:00:00Z').getUTCDay() + 6) % 7)), startOf = (d) => Date.parse(d + 'T00:00:00Z') - 8 * HOUR;
class Bad extends Error { constructor(msg, status) { super(msg); this.status = status || 400; } }

const hex = (b) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''), enc = new TextEncoder();
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
const random = (n) => hex(crypto.getRandomValues(new Uint8Array(n))), newId = () => random(9);
// PINs are short, so they are keyed with a secret that is not in the database.
async function pinHash(env, salt, pin) {
  if (!env.PIN_KEY) throw new Error('PIN_KEY is not set');
  const k = await crypto.subtle.importKey('raw', enc.encode(env.PIN_KEY), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(salt + ':' + pin)));
}
const same = (a, b) => { if (!a || !b || a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';                            // no 0, 1, I, L or O to mix up
const newCode = () => { let s = ''; while (s.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(16))) if (b < 248 && s.length < 8) s += LETTERS[b % 31]; return s; };

// ---------- Checking what is sent ----------
const text = (v, max, what, need) => { if (v == null) v = ''; if (typeof v !== 'string') throw new Bad('Check the ' + what + '.'); v = v.trim(); if (need && !v) throw new Bad('Add the ' + what + '.'); if (v.length > max) throw new Bad('The ' + what + ' is too long.'); return v; };
const day = (v) => { if (typeof v !== 'string' || !/^20\d\d-\d\d-\d\d$/.test(v) || Number.isNaN(Date.parse(v + 'T00:00:00Z')) || addDays(v, 0) !== v) throw new Bad('Check the date.'); return v; };
const time = (v) => { if (typeof v !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)) throw new Bad('Check the times.'); return v; };
const pinOk = (v) => { if (typeof v !== 'string' || !/^\d{4}$/.test(v)) throw new Bad('A PIN is 4 numbers.'); return v; };
const oneOf = (v, l, what) => { if (!l.includes(v)) throw new Bad('Check the ' + what + '.'); return v; };
const rate = (v) => { if (v == null || v === '') return null; if (typeof v !== 'number' || !(v >= 0 && v <= 500)) throw new Bad('Check the pay rate.'); return Math.round(v * 100) / 100; };

// ---------- Actions ----------
const all = async (q) => (await q.all()).results;
const log = (c, what) => c.db.prepare('INSERT INTO log (at, person_id, what) VALUES (?, ?, ?)').bind(c.now, c.me ? c.me.id : null, what);
async function limit(c, key, max, within, msg) {
  const r = await c.db.prepare('SELECT COUNT(*) n FROM attempts WHERE k = ? AND at > ?').bind(key, c.now - within).first(); if (r.n >= max) throw new Bad(msg, 429);
}
const failed = (c, key) => c.db.batch([c.db.prepare('INSERT INTO attempts (k, at) VALUES (?, ?)').bind(key, c.now), c.db.prepare('DELETE FROM attempts WHERE at < ?').bind(c.now - DAY)]);
const person = async (c, id) => { const p = typeof id === 'string' && await c.db.prepare('SELECT * FROM people WHERE id = ? AND active = 1').bind(id).first(); if (!p) throw new Bad('That person isn’t on the team any more.', 404); return p; };

async function join(c, b) {
  const key = 'join:' + c.ip; await limit(c, key, 10, 15 * MIN, 'Too many tries. Wait 15 minutes and try again.');
  const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), hash = await sha('invite:' + code);
  const inv = code.length === 8 && await c.db.prepare('SELECT * FROM invites WHERE hash = ? AND expires > ? AND uses > 0').bind(hash, c.now).first();
  if (!inv) { await failed(c, key); throw new Bad('That code didn’t work. Ask a manager for a new one.', 403); }
  const p = inv.person_id ? await person(c, inv.person_id) : null;
  if (p && !p.pin && b.pin == null) return { need: 'pin', name: p.name };
  const pin = p && !p.pin ? pinOk(b.pin) : null, token = random(32);
  // Taking a use and checking there was one left happen together, so a code can't be used more times than allowed.
  const took = await c.db.prepare('UPDATE invites SET uses = uses - 1 WHERE hash = ? AND uses > 0').bind(hash).run(); if (!took.meta.changes) throw new Bad('That code has been used up. Ask a manager for a new one.', 403);
  const q = [c.db.prepare('INSERT INTO sessions (hash, id, person_id, kind, label, created, seen) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(await sha('session:' + token), newId(), inv.person_id, inv.kind, c.device, c.now, c.now)];
  if (pin) { const salt = random(12); q.push(c.db.prepare('UPDATE people SET pin = ?, salt = ? WHERE id = ?').bind(await pinHash(c.env, salt, pin), salt, p.id)); }
  if (c.locked) q.push(c.db.prepare('DELETE FROM sessions WHERE hash = ?').bind(c.hash));
  q.push(c.db.prepare('INSERT INTO log (at, person_id, what) VALUES (?, ?, ?)').bind(c.now, inv.person_id, inv.kind === 'shop' ? 'Shop device set up' : 'Signed in on a phone')); await c.db.batch(q);
  c.cookie = COOKIE + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + 400 * 86400; return { ok: true };
}
// Signing up only asks. Nobody gets in until a manager says yes, and the number shown on both phones proves whose request it is.
const PHONE = (token) => COOKIE + '=' + token + '; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=' + 400 * 86400;
const managers = async (c) => (await all(c.db.prepare("SELECT id FROM people WHERE active = 1 AND role = 'manager'"))).map((p) => p.id).filter((id) => !c.me || id !== c.me.id);
// Sent after the answer goes back, so nobody waits for it.
const nudge = (c, ids, title, body, url) => { const job = (async () => tell(c.env, c.now, await ids, { title, body, url }))().catch((e) => console.error(String(e))); c.later(job); };
async function askJoin(c, b) {
  if (c.session) throw new Bad('You’re already signed in.', 409); const name = text(b.name, 40, 'name', true), pin = pinOk(b.pin), key = 'ask:' + c.ip;
  await limit(c, key, 12, HOUR, 'Too many tries. Wait an hour, or ask a manager for a code.'); await failed(c, key); await c.db.prepare('DELETE FROM requests WHERE at < ? OR hash = ?').bind(c.now - 3 * DAY, c.hash || '').run();
  if ((await c.db.prepare('SELECT COUNT(*) n FROM requests').first()).n >= 40) throw new Bad('Too many people are waiting. Ask a manager for a code.', 429);
  const token = random(32), salt = random(12), num = String(100 + crypto.getRandomValues(new Uint16Array(1))[0] % 900);
  if (c.locked) await c.db.prepare('DELETE FROM sessions WHERE hash = ?').bind(c.hash).run();
  await c.db.prepare('INSERT INTO requests (hash, id, name, pin, salt, num, device, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(await sha('session:' + token), newId(), name, await pinHash(c.env, salt, pin), salt, num, c.device, c.now).run(); c.cookie = PHONE(token); nudge(c, managers(c), name + ' wants to join', 'Check the number on their phone, then let them in.', '/#team'); return { ok: true };
}
async function unask(c) { if (c.hash) await c.db.prepare('DELETE FROM requests WHERE hash = ?').bind(c.hash).run(); return { ok: true }; }
// Signing out locks the phone but it stays known, so the person's PIN is enough to get back in on it. The PIN alone is no use on any other phone.
const NOCOOKIE = COOKIE + '=; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=0';
async function leave(c) { if (c.me && c.me.pin) { await c.db.prepare('UPDATE sessions SET locked = 1 WHERE hash = ?').bind(c.session.hash).run(); await pushOff(c); return { ok: true }; } await pushOff(c); await c.db.prepare('DELETE FROM sessions WHERE hash = ?').bind(c.session.hash).run(); c.cookie = NOCOOKIE; return { ok: true }; }
async function forget(c) { if (c.locked) { await c.db.prepare('DELETE FROM sessions WHERE hash = ?').bind(c.hash).run(); c.cookie = NOCOOKIE; } return { ok: true }; }
async function unlock(c, b) {
  const p = c.locked; if (!p) throw new Bad('This phone isn’t signed in any more. Sign up again.', 409); if (!p.pin) throw new Bad('Your PIN was reset. Ask a manager for a code.', 403); const key = 'pin:' + p.id, day = 'day:' + c.hash; await limit(c, key, 5, 10 * MIN, 'Too many wrong PINs. Wait 10 minutes and try again.');
  if (!same(await pinHash(c.env, p.salt, String(b.pin || '')), p.pin)) {
    await failed(c, key); await failed(c, day); if ((await c.db.prepare('SELECT COUNT(*) n FROM attempts WHERE k = ?').bind(day).first()).n >= 15) { await forget(c); throw new Bad('Too many wrong PINs. Sign up again and a manager can let you in.', 403); } throw new Bad('Wrong PIN. Try again.', 403); }
  await c.db.batch([c.db.prepare('DELETE FROM attempts WHERE k IN (?, ?)').bind(key, day), c.db.prepare('UPDATE sessions SET locked = 0, seen = ? WHERE hash = ?').bind(c.now, c.hash)]); return { ok: true };
}

const OPEN = 'out_at IS NULL AND missing = 0 AND removed = 0';
const unapprove = (c, who, ...ms) => c.db.prepare('DELETE FROM approvals WHERE person_id = ? AND week IN (' + ms.map(() => '?').join() + ')').bind(who, ...ms.map((t) => mondayOf(dateOf(t)))).run();
async function clockFor(c, who, act, via, where, dist) {
  oneOf(act, ['in', 'out', 'break', 'back'], 'button'); const db = c.db; let open = await db.prepare('SELECT * FROM punches WHERE person_id = ? AND ' + OPEN).bind(who).first();
  // Left open far longer than a shift: someone forgot to clock out. Keep it for a manager to fix.
  if (open && c.now - open.in_at > 16 * HOUR) { await db.prepare('UPDATE punches SET missing = 1 WHERE id = ?').bind(open.id).run(); open = null; if (act !== 'in') throw new Bad('Your last clock-in was too long ago. A manager needs to fix it.', 409); }
  if (act === 'in') {
    if (open) throw new Bad('You’re already clocked in.', 409);
    const r = await db.prepare('INSERT OR IGNORE INTO punches (id, person_id, in_at, in_via, in_where, in_dist) VALUES (?, ?, ?, ?, ?, ?)').bind(newId(), who, c.now, via, where, dist).run(); if (!r.meta.changes) throw new Bad('You’re already clocked in.', 409);
  } else {
    if (!open) throw new Bad('You’re not clocked in.', 409); const brk = open.brk_at ? Math.max(0, Math.floor(c.now / MIN) - Math.floor(open.brk_at / MIN)) : 0;
    if (act === 'break' && open.brk_at) throw new Bad('You’re already on a break.', 409); if (act === 'back' && !open.brk_at) throw new Bad('You’re not on a break.', 409);
    if (act === 'break') await db.prepare('UPDATE punches SET brk_at = ? WHERE id = ? AND brk_at IS NULL AND ' + OPEN).bind(c.now, open.id).run();
    if (act === 'back') await db.prepare('UPDATE punches SET brk_at = NULL, brk_min = brk_min + ? WHERE id = ? AND brk_at = ?').bind(brk, open.id, open.brk_at).run();
    if (act === 'out') await db.prepare('UPDATE punches SET out_at = ?, out_via = ?, out_where = ?, out_dist = ?, brk_at = NULL, brk_min = brk_min + ? WHERE id = ? AND ' + OPEN).bind(c.now, via, where, dist, brk, open.id).run();
  }
  await unapprove(c, who, open && act !== 'in' ? open.in_at : c.now); return { ok: true, at: c.now, where: where || undefined };
}
async function punch(c, b) {
  // The phone's position is only used to work out how far it is from the shop. The position itself is never saved.
  const shop = await c.db.prepare("SELECT v FROM settings WHERE k = 'shop'").first(); let where = null, dist = null;
  if (shop) {
    const g = b.geo, ok = (v, m) => typeof v === 'number' && Math.abs(v) <= m;
    if (g && ok(g.lat, 90) && ok(g.lng, 180)) { const s = JSON.parse(shop.v), r = Math.PI / 180, a = Math.sin((g.lat - s.lat) * r / 2) ** 2 + Math.cos(s.lat * r) * Math.cos(g.lat * r) * Math.sin((g.lng - s.lng) * r / 2) ** 2; dist = Math.round(2 * 6371e3 * Math.asin(Math.min(1, Math.sqrt(a))) / 10) * 10; where = dist - Math.min(200, Math.max(0, Number(g.acc) || 0)) > 150 ? 'away' : 'near'; } else where = 'off';
  }
  return clockFor(c, c.me.id, b.act, 'phone', where, dist);
}
async function shopPunch(c, b) {
  const p = await person(c, b.person), key = 'pin:' + p.id; await limit(c, key, 5, 10 * MIN, 'Too many wrong PINs. Wait 10 minutes or ask a manager.');
  if (!p.pin) throw new Bad('You haven’t picked a PIN yet. Ask a manager for a code.', 403);
  if (!same(await pinHash(c.env, p.salt, String(b.pin || '')), p.pin)) { await failed(c, key); throw new Bad('Wrong PIN. Try again.', 403); }
  await c.db.prepare('DELETE FROM attempts WHERE k = ?').bind(key).run(); return clockFor(c, p.id, b.act, 'shop', null, null);
}

const periodOf = (t, now) => (t.kind === 'weekly' ? mondayOf(workDay(now)) : workDay(now));
async function tick(c, b) {
  const t = await c.db.prepare('SELECT * FROM tasks WHERE id = ? AND active = 1').bind(String(b.id)).first(), boss = c.me.role === 'manager';
  if (!t || t.kind === 'duty' || (t.person_id && t.person_id !== c.me.id && !boss)) throw new Bad('That task isn’t on your list any more.', 404); const period = periodOf(t, c.now);
  if (b.on) await c.db.prepare('INSERT OR IGNORE INTO ticks (task_id, period, person_id, at) VALUES (?, ?, ?, ?)').bind(t.id, period, c.me.id, c.now).run();
  else { const r = await c.db.prepare('DELETE FROM ticks WHERE task_id = ? AND period = ?' + (boss ? '' : ' AND person_id = ?')).bind(...[t.id, period].concat(boss ? [] : [c.me.id])).run(); if (!r.meta.changes && !boss) throw new Bad('Someone else ticked that one off.', 409); }
  return { ok: true };
}
async function stockCheck(c, b) {
  if (!Array.isArray(b.items) || !b.items.length || b.items.length > 300) throw new Bad('Mark at least one item.');
  const known = new Set((await all(c.db.prepare('SELECT id FROM stock WHERE active = 1'))).map((x) => x.id)), rows = b.items.filter((i) => i && known.has(i.id)); rows.forEach((i) => oneOf(i.state, ['ok', 'low', 'out'], 'stock level'));
  if (rows.length) await c.db.batch(rows.flatMap((i) => [c.db.prepare('UPDATE stock SET state = ?, at = ?, person_id = ? WHERE id = ?').bind(i.state, c.now, c.me.id, i.id), c.db.prepare('INSERT INTO stock_log (stock_id, state, person_id, at) VALUES (?, ?, ?, ?)').bind(i.id, i.state, c.me.id, c.now)]));
  return { ok: true, saved: rows.length };
}

// Staff can count the till and say which coins and notes are low. They are never sent any amounts back.
const COINS = ['5c', '10c', '20c', '50c', '$1', '$2', '$5', '$10', '$20', '$50'], WORTH = { '5c': 5, '10c': 10, '20c': 20, '50c': 50, $1: 100, $2: 200, $5: 500, $10: 1000, $20: 2000, $50: 5000, $100: 10000 };
async function changeTill(c, change) {
  for (let i = 0; i < 6; i++) {
    const f = await c.db.prepare("SELECT data, ver FROM files WHERE path = 'till-data.json'").first(), d = f ? JSON.parse(f.data) : {}; for (const l of ['counts', 'outs', 'low', 'ins']) if (!Array.isArray(d[l])) d[l] = []; change(d); if (await putFile(c, 'till-data.json', JSON.stringify(d), f ? f.ver : 0)) return;
  } throw new Bad('Someone else is saving. Try again.', 409);
}
async function tillCount(c, b) {
  let a = b.amount, coins = null; if (b.coins != null) { if (typeof b.coins !== 'object' || Array.isArray(b.coins)) throw new Bad('Check the coins.'); coins = {}; let t = 0; for (const [k, n] of Object.entries(b.coins)) { if (!Object.hasOwn(WORTH, k) || !Number.isInteger(n) || n < 0 || n > 9999) throw new Bad('Check the coins.'); if (n) { coins[k] = n; t += n * WORTH[k]; } } a = t / 100; }
  if (typeof a !== 'number' || !(a >= 0 && a <= 100000)) throw new Bad('Check the amount.'); const note = text(b.note, 140, 'note'), at = perth(c.now), e = { id: 't' + newId(), date: at.slice(0, 10), time: at.slice(11, 16), person: c.me.name, amount: Math.round(a * 100) / 100, note }; if (coins) e.coins = coins;
  await changeTill(c, (d) => { d.counts.push(e); }); return { ok: true };
}
async function tillLow(c, b) { const k = oneOf(b.coin, COINS, 'coin'), id = 'low-' + k; await changeTill(c, (d) => { d.low = d.low.filter((x) => x.id !== id); if (b.on) d.low.push({ id, date: dateOf(c.now), person: c.me.name }); }); return { ok: true }; }

// ---------- Managers only ----------
const LISTS = ['till-data.json', 'expenses-live.json', 'events-live.json', 'menu-todo.json', 'shopping-list.json', 'video-ideas.json'];
// Saves only if nobody else has saved since, so two phones can't wipe each other's changes. The copy it replaces is kept.
async function putFile(c, path, data, ver) {
  if (!ver) return (await c.db.prepare('INSERT OR IGNORE INTO files (path, data, ver, at) VALUES (?, ?, 1, ?)').bind(path, data, c.now).run()).meta.changes > 0;
  const r = await c.db.batch([c.db.prepare('INSERT INTO files_old (path, data, ver, at, person_id) SELECT path, data, ver, ?, ? FROM files WHERE path = ? AND ver = ?').bind(c.now, c.me.id, path, ver), c.db.prepare('UPDATE files SET data = ?, ver = ver + 1, at = ? WHERE path = ? AND ver = ?').bind(data, c.now, path, ver), c.db.prepare('DELETE FROM files_old WHERE path = ? AND ver < ?').bind(path, ver - 200)]); return r[1].meta.changes > 0;
}
async function fileGet(c, b) {
  const path = oneOf(b.path, LISTS.concat('sales'), 'list'), v = await c.db.prepare('SELECT ver FROM files WHERE path = ?').bind(path).first(); if (!v) return { ver: 0, data: {} }; if (b.have === v.ver) return { ver: v.ver, same: true };
  const f = await c.db.prepare('SELECT data, ver FROM files WHERE path = ?').bind(path).first(); return { raw: '{"ver":' + f.ver + ',"data":' + f.data + '}' };
}
async function filePut(c, b) { const path = oneOf(b.path, LISTS, 'list'); if (!b.data || typeof b.data !== 'object' || Array.isArray(b.data)) throw new Bad('Something was missing.'); if (!await putFile(c, path, JSON.stringify(b.data), Number(b.ver) || 0)) throw new Bad('Someone else saved first.', 409); return { ok: true }; }
async function letIn(c, b) {
  const q = await c.db.prepare('SELECT * FROM requests WHERE id = ? AND at > ?').bind(String(b.id), c.now - 3 * DAY).first(); if (!q) throw new Bad('That request is gone.', 404); const role = b.person ? null : oneOf(b.role, ['staff', 'manager'], 'role'); let who;
  if (b.person) who = await person(c, b.person); else { if ((await all(c.db.prepare('SELECT name FROM people WHERE active = 1'))).some((p) => p.name.toLowerCase() === q.name.toLowerCase())) throw new Bad(q.name + ' is already on the team. Choose them under “Who is it?”.', 409); who = { id: newId(), name: q.name }; }
  const took = await c.db.prepare('DELETE FROM requests WHERE id = ?').bind(q.id).run(); if (!took.meta.changes) throw new Bad('That request is gone.', 404);
  await c.db.batch([b.person ? c.db.prepare('UPDATE people SET pin = ?, salt = ? WHERE id = ?').bind(q.pin, q.salt, who.id) : c.db.prepare('INSERT INTO people (id, name, role, pin, salt, created) VALUES (?, ?, ?, ?, ?, ?)').bind(who.id, q.name, role, q.pin, q.salt, c.now), c.db.prepare("INSERT INTO sessions (hash, id, person_id, kind, label, created, seen) VALUES (?, ?, ?, 'phone', ?, ?, ?)").bind(q.hash, newId(), who.id, q.device, c.now, c.now), log(c, 'Let ' + who.name + ' in' + (role ? ' as ' + role : ' on another phone'))]); return { ok: true, id: who.id };
}
async function turnAway(c, b) { await c.db.batch([c.db.prepare('DELETE FROM requests WHERE id = ?').bind(String(b.id)), log(c, 'Turned a sign-up away')]); return { ok: true }; }
async function savePerson(c, b) {
  const name = text(b.name, 40, 'name', true), role = oneOf(b.role, ['staff', 'manager'], 'role'), r = [rate(b.rate), rate(b.rate_sat), rate(b.rate_sun)];
  if ((await all(c.db.prepare('SELECT id, name FROM people WHERE active = 1'))).some((p) => p.id !== b.id && p.name.toLowerCase() === name.toLowerCase())) throw new Bad('Someone called ' + name + ' is already on the team. Add an initial.');
  if (!b.id) { const id = newId(); await c.db.batch([c.db.prepare('INSERT INTO people (id, name, role, rate, rate_sat, rate_sun, created) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, name, role, ...r, c.now), log(c, 'Added ' + name)]); return { ok: true, id }; }
  const p = await person(c, b.id); if (p.id === c.me.id && role !== 'manager') throw new Bad('You can’t take yourself off managers. Ask another manager.');
  await c.db.batch([c.db.prepare('UPDATE people SET name = ?, role = ?, rate = ?, rate_sat = ?, rate_sun = ? WHERE id = ?').bind(name, role, ...r, p.id), log(c, 'Changed ' + p.name + (p.role !== role ? ' to ' + role : '') + (p.rate !== r[0] || p.rate_sat !== r[1] || p.rate_sun !== r[2] ? ', pay ' + [p.rate, p.rate_sat, p.rate_sun].join('/') + ' to ' + r.join('/') : ''))]); return { ok: true, id: p.id };
}
async function removePerson(c, b) {
  const p = await person(c, b.id); if (p.id === c.me.id) throw new Bad('You can’t remove yourself. Ask another manager.');
  // Their hours are kept: time records have to be held on to after someone leaves.
  await c.db.batch([c.db.prepare('UPDATE people SET active = 0, pin = NULL, salt = NULL WHERE id = ?').bind(p.id), c.db.prepare('DELETE FROM sessions WHERE person_id = ?').bind(p.id), c.db.prepare('DELETE FROM invites WHERE person_id = ?').bind(p.id), c.db.prepare('DELETE FROM shifts WHERE person_id = ? AND date > ?').bind(p.id, workDay(c.now)), c.db.prepare('UPDATE punches SET missing = 1 WHERE person_id = ? AND ' + OPEN).bind(p.id), c.db.prepare('UPDATE tasks SET active = 0 WHERE person_id = ?').bind(p.id), ...['fixes', 'away', 'push'].map((t) => c.db.prepare('DELETE FROM ' + t + ' WHERE person_id = ?').bind(p.id)), log(c, 'Removed ' + p.name)]); return { ok: true };
}
async function invite(c, b) {
  const shop = b.shop === true, p = shop ? null : await person(c, b.id), code = newCode(), q = [c.db.prepare('DELETE FROM invites WHERE expires < ? OR ' + (shop ? "kind = 'shop'" : 'person_id = ?')).bind(...(shop ? [c.now] : [c.now, p.id]))];
  if (p && b.newPin) q.push(c.db.prepare('UPDATE people SET pin = NULL, salt = NULL WHERE id = ?').bind(p.id), c.db.prepare('DELETE FROM attempts WHERE k = ?').bind('pin:' + p.id));
  // Three uses, because an iPhone's home screen app signs in separately from Safari.
  q.push(c.db.prepare('INSERT INTO invites (hash, person_id, kind, expires, uses) VALUES (?, ?, ?, ?, ?)').bind(await sha('invite:' + code), p ? p.id : null, shop ? 'shop' : 'phone', c.now + (shop ? HOUR : 2 * DAY), shop ? 1 : 3), log(c, shop ? 'Made a shop device code' : 'Made a sign-in code for ' + p.name + (b.newPin ? ', new PIN' : ''))); await c.db.batch(q); return { ok: true, code };
}
async function signOut(c, b) {
  if (b.session) await c.db.prepare("DELETE FROM sessions WHERE id = ? AND kind = 'shop'").bind(String(b.session)).run(); else { const p = await person(c, b.id); await c.db.batch([c.db.prepare('DELETE FROM sessions WHERE person_id = ? AND hash <> ?').bind(p.id, c.session.hash), c.db.prepare('DELETE FROM invites WHERE person_id = ?').bind(p.id), log(c, 'Signed ' + p.name + ' out')]); } return { ok: true };
}
async function saveShift(c, b) {
  const date = day(b.date), start = time(b.start), end = time(b.end), note = text(b.note, 80, 'note'); if (start === end) throw new Bad('The start and finish are the same.');
  const who = [...new Set(Array.isArray(b.people) ? b.people : [])]; if (!who.length || who.length > 40) throw new Bad('Pick who’s working.'); const ps = []; for (const id of who) ps.push(await person(c, id));
  const q = []; if (b.id) q.push(c.db.prepare('DELETE FROM shifts WHERE id = ?').bind(String(b.id))); ps.forEach((p) => q.push(c.db.prepare('INSERT INTO shifts (id, person_id, date, start, end, note) VALUES (?, ?, ?, ?, ?, ?)').bind(newId(), p.id, date, start, end, note))); await c.db.batch(q); return { ok: true };
}
async function dropShift(c, b) { await c.db.prepare('DELETE FROM shifts WHERE id = ?').bind(String(b.id)).run(); return { ok: true }; }
async function copyWeek(c, b) {
  const to = mondayOf(day(b.to)), from = addDays(to, -7); if ((await c.db.prepare('SELECT COUNT(*) n FROM shifts WHERE date BETWEEN ? AND ?').bind(to, addDays(to, 6)).first()).n) throw new Bad('That week already has shifts.', 409);
  const rows = await all(c.db.prepare('SELECT s.* FROM shifts s JOIN people p ON p.id = s.person_id AND p.active = 1 WHERE s.date BETWEEN ? AND ?').bind(from, addDays(from, 6))); if (!rows.length) throw new Bad('The week before has no shifts to copy.');
  await c.db.batch(rows.map((s) => c.db.prepare('INSERT INTO shifts (id, person_id, date, start, end, note) VALUES (?, ?, ?, ?, ?, ?)').bind(newId(), s.person_id, addDays(s.date, 7), s.start, s.end, s.note))); return { ok: true, n: rows.length };
}
async function saveTask(c, b) {
  const l = b.list ? await listOf(c, b.list) : null, part = l ? text(b.part, 40, 'heading') : '', title = text(b.title, 120, 'task', true), notes = text(b.notes, 1000, 'notes'), kind = l ? 'daily' : oneOf(b.kind, ['duty', 'daily', 'weekly'], 'type'), wd = kind === 'weekly' ? oneOf(b.weekday, [0, 1, 2, 3, 4, 5, 6], 'day') : null, who = b.person && !l ? (await person(c, b.person)).id : null;
  if (b.id) await c.db.prepare('UPDATE tasks SET title = ?, notes = ?, kind = ?, weekday = ?, person_id = ?, list_id = ?, part = ? WHERE id = ?').bind(title, notes, kind, wd, who, l ? l.id : null, part, String(b.id)).run(); else await c.db.prepare('INSERT INTO tasks (id, title, notes, kind, weekday, person_id, created, list_id, part) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(newId(), title, notes, kind, wd, who, c.now, l ? l.id : null, part).run(); return { ok: true };
}
async function listOf(c, id) { const l = await c.db.prepare('SELECT * FROM lists WHERE id = ? AND active = 1').bind(String(id)).first(); if (!l) throw new Bad('That checklist is gone.', 404); return l; }
async function saveList(c, b) {
  const name = text(b.name, 60, 'name', true), at = oneOf(b.at, ['open', 'prep', 'need', 'close'], 'time'), tip = text(b.tip, 300, 'note');
  if (b.id) { const l = await listOf(c, b.id); await c.db.prepare('UPDATE lists SET name = ?, at = ?, tip = ? WHERE id = ?').bind(name, at, tip, l.id).run(); return { ok: true, id: l.id }; }
  const id = newId(); await c.db.prepare('INSERT INTO lists (id, name, at, tip, created) VALUES (?, ?, ?, ?, ?)').bind(id, name, at, tip, c.now).run(); return { ok: true, id };
}
async function dropList(c, b) { const l = await listOf(c, b.id); await c.db.batch([c.db.prepare('UPDATE lists SET active = 0 WHERE id = ?').bind(l.id), c.db.prepare('UPDATE tasks SET active = 0 WHERE list_id = ?').bind(l.id), log(c, 'Removed the checklist ' + l.name)]); return { ok: true }; }
async function dropTask(c, b) { await c.db.prepare('UPDATE tasks SET active = 0 WHERE id = ?').bind(String(b.id)).run(); return { ok: true }; }
async function saveStock(c, b) {
  const name = text(b.name, 80, 'item', true), cat = text(b.category, 40, 'category'); if ((await all(c.db.prepare('SELECT id, name FROM stock WHERE active = 1'))).some((x) => x.id !== b.id && x.name.toLowerCase() === name.toLowerCase())) throw new Bad(name + ' is already on the list.');
  if (b.id) await c.db.prepare('UPDATE stock SET name = ?, category = ? WHERE id = ?').bind(name, cat, String(b.id)).run(); else await c.db.prepare('INSERT INTO stock (id, name, category) VALUES (?, ?, ?)').bind(newId(), name, cat).run(); return { ok: true };
}
async function dropStock(c, b) { await c.db.prepare('UPDATE stock SET active = 0 WHERE id = ?').bind(String(b.id)).run(); return { ok: true }; }
// Who's been paid, how much and up to which day. People who have left can still get their last pay.
async function savePay(c, b) {
  const p = typeof b.person === 'string' && await c.db.prepare('SELECT id, name FROM people WHERE id = ?').bind(b.person).first(); if (!p) throw new Bad('That person isn’t on the team any more.', 404);
  const n = b.amount, upto = day(b.upto), now = workDay(c.now); if (typeof n !== 'number' || !(n > 0 && n <= 50000)) throw new Bad('Check the amount.'); if (upto > addDays(now, 31) || upto < addDays(now, -731)) throw new Bad('Check the date.');
  const amount = Math.round(n * 100) / 100, id = newId(); await c.db.batch([c.db.prepare('INSERT INTO pays (id, person_id, amount, upto, note, at, by_id) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(id, p.id, amount, upto, text(b.note, 200, 'note'), c.now, c.me.id), log(c, 'Paid ' + p.name + ' ' + amount.toFixed(2) + ' until ' + upto)]); return { ok: true, id };
}
async function dropPay(c, b) { const id = String(b.id).slice(0, 40); await c.db.batch([c.db.prepare('UPDATE pays SET removed = 1 WHERE id = ?').bind(id), log(c, 'Removed payment ' + id)]); return { ok: true }; }
const pays = async (c, b) => ({ list: await all(c.db.prepare('SELECT id, amount, upto, note, at, by_id FROM pays WHERE person_id = ? AND removed = 0 ORDER BY upto DESC, at DESC LIMIT 60').bind(String(b.person))) });
// The last day each person is paid up to. Two payments for the same day are added together, such as part cash and part bank.
const PAID = 'SELECT p.person_id, p.upto, ROUND(SUM(p.amount), 2) amount, MAX(p.at) at FROM pays p JOIN (SELECT person_id, MAX(upto) u FROM pays WHERE removed = 0 GROUP BY person_id) m ON m.person_id = p.person_id AND m.u = p.upto WHERE p.removed = 0 GROUP BY p.person_id, p.upto';
const FIELDS = 'id, person_id, in_at, out_at, brk_at, brk_min, in_via, out_via, in_where, out_where, in_dist, out_dist, note, missing, edited_at';
async function hours(c, b) {
  const m = mondayOf(day(b.week)), a = startOf(m), z = startOf(addDays(m, 7));
  return { week: m, approved: Object.fromEntries((await all(c.db.prepare('SELECT person_id, by_id FROM approvals WHERE week = ?').bind(m))).map((x) => [x.person_id, x.by_id])), punches: await all(c.db.prepare('SELECT ' + FIELDS + ' FROM punches WHERE removed = 0 AND in_at >= ? AND in_at < ? ORDER BY in_at').bind(a, z)), names: Object.fromEntries((await all(c.db.prepare('SELECT DISTINCT p.id, p.name, p.rate, p.rate_sat, p.rate_sun FROM people p JOIN punches x ON x.person_id = p.id WHERE x.removed = 0 AND x.in_at >= ? AND x.in_at < ?').bind(a, z))).map((p) => [p.id, p])) };
}
function timesOf(c, b) {
  const date = day(b.date), a = startOf(date) + (Number(time(b.start).slice(0, 2)) * 60 + Number(b.start.slice(3))) * MIN; let z = startOf(date) + (Number(time(b.end).slice(0, 2)) * 60 + Number(b.end.slice(3))) * MIN; if (z === a) throw new Bad('The start and finish are the same.'); if (z < a) z += DAY;
  const brk = b.brk; if (!Number.isInteger(brk) || brk < 0 || brk * MIN >= z - a) throw new Bad('The break is longer than the shift.'); if (z > c.now + MIN) throw new Bad('That hasn’t happened yet. Check the date and times.'); if (z - a > 16 * HOUR) throw new Bad('That’s more than 16 hours. Check the times.'); return { date, a, z, brk };
}
async function savePunch(c, b) {
  const { a, z, brk } = timesOf(c, b);
  const note = text(b.note, 200, 'note'), old = b.id ? await c.db.prepare('SELECT * FROM punches WHERE id = ? AND removed = 0').bind(String(b.id)).first() : null; if (b.id && !old) throw new Bad('That entry is gone.', 404);
  const who = old ? old.person_id : (await person(c, b.person)).id; if (await c.db.prepare('SELECT 1 x FROM punches WHERE person_id = ? AND id <> ? AND removed = 0 AND missing = 0 AND in_at < ? AND COALESCE(out_at, ?) > ?').bind(who, old ? old.id : '', z, c.now, a).first()) throw new Bad('That overlaps other hours for the same person.', 409);
  if (old) await c.db.batch([c.db.prepare('UPDATE punches SET in_at = ?, out_at = ?, brk_at = NULL, brk_min = ?, note = ?, missing = 0, out_via = COALESCE(out_via, ?), edited_by = ?, edited_at = ? WHERE id = ?').bind(a, z, brk, note, 'manager', c.me.id, c.now, old.id), log(c, 'Changed hours ' + old.id + ' from ' + perth(old.in_at).slice(0, 16) + ' to ' + (old.out_at ? perth(old.out_at).slice(0, 16) : 'open') + ', break ' + old.brk_min + ' into ' + perth(a).slice(0, 16) + ' to ' + perth(z).slice(0, 16) + ', break ' + brk)]);
  else await c.db.batch([c.db.prepare("INSERT INTO punches (id, person_id, in_at, out_at, brk_min, in_via, out_via, note, edited_by, edited_at) VALUES (?, ?, ?, ?, ?, 'manager', 'manager', ?, ?, ?)").bind(newId(), who, a, z, brk, note, c.me.id, c.now), log(c, 'Added hours for ' + who + ', ' + perth(a).slice(0, 16) + ' to ' + perth(z).slice(0, 16))]); await unapprove(c, who, a, old ? old.in_at : a); if (old) await c.db.prepare('DELETE FROM fixes WHERE punch_id = ?').bind(old.id).run(); return { ok: true };
}
async function dropPunch(c, b) { const old = await c.db.prepare('SELECT person_id, in_at FROM punches WHERE id = ?').bind(String(b.id)).first(); if (old) await unapprove(c, old.person_id, old.in_at); await c.db.batch([c.db.prepare('DELETE FROM fixes WHERE punch_id = ?').bind(String(b.id)), c.db.prepare('UPDATE punches SET removed = 1, edited_by = ?, edited_at = ? WHERE id = ?').bind(c.me.id, c.now, String(b.id)), log(c, 'Removed hours ' + String(b.id).slice(0, 40))]); return { ok: true }; }
async function setShop(c, b) { if (typeof b.lat !== 'number' || typeof b.lng !== 'number' || Math.abs(b.lat) > 90 || Math.abs(b.lng) > 180) throw new Bad('Couldn’t read this phone’s location.'); await c.db.batch([c.db.prepare("INSERT INTO settings (k, v) VALUES ('shop', ?) ON CONFLICT (k) DO UPDATE SET v = excluded.v").bind(JSON.stringify({ lat: b.lat, lng: b.lng })), log(c, 'Set the shop’s location')]); return { ok: true }; }

// ---------- Asking a manager: fixing a time, and time off ----------
async function myHours(c, b) {
  const m = mondayOf(day(b.week)), rows = await all(c.db.prepare('SELECT id, in_at, out_at, brk_at, brk_min, missing, edited_at FROM punches WHERE person_id = ? AND removed = 0 AND in_at >= ? AND in_at < ? ORDER BY in_at').bind(c.me.id, startOf(m), startOf(addDays(m, 7))));
  return { week: m, punches: rows, approved: !!await c.db.prepare('SELECT 1 x FROM approvals WHERE person_id = ? AND week = ?').bind(c.me.id, m).first() };
}
async function askFix(c, b) {
  const { date } = timesOf(c, b), note = text(b.note, 200, 'note'), old = b.id ? await c.db.prepare('SELECT id FROM punches WHERE id = ? AND person_id = ? AND removed = 0').bind(String(b.id), c.me.id).first() : null; if (b.id && !old) throw new Bad('That entry is gone.', 404); if (date < addDays(dateOf(c.now), -60)) throw new Bad('That’s too long ago. Talk to a manager.');
  if (old) await c.db.prepare('DELETE FROM fixes WHERE punch_id = ?').bind(old.id).run(); if ((await c.db.prepare('SELECT COUNT(*) n FROM fixes WHERE person_id = ?').bind(c.me.id).first()).n >= 10) throw new Bad('You already have 10 waiting. Talk to a manager.', 429);
  await c.db.prepare('INSERT INTO fixes (id, person_id, punch_id, date, start, end, brk, note, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(newId(), c.me.id, old ? old.id : null, date, b.start, b.end, b.brk, note, c.now).run(); nudge(c, managers(c), c.me.name + (old ? ' asked to fix a time' : ' missed clocking in'), 'Check it and say yes or no.', '/#team'); return { ok: true };
}
async function dropFix(c, b) { await c.db.prepare('DELETE FROM fixes WHERE id = ? AND person_id = ?').bind(String(b.id), c.me.id).run(); return { ok: true }; }
const DAYNAME = (d) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-AU', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '');
async function answerFix(c, b) {
  const f = await c.db.prepare('SELECT * FROM fixes WHERE id = ?').bind(String(b.id)).first(); if (!f) throw new Bad('Someone already answered that one.', 404);
  if (b.ok) await savePunch(c, { id: f.punch_id || undefined, person: f.person_id, date: f.date, start: f.start, end: f.end, brk: f.brk, note: f.note }); await c.db.batch([c.db.prepare('DELETE FROM fixes WHERE id = ?').bind(f.id), log(c, (b.ok ? 'Said yes to a time fix for ' : 'Said no to a time fix for ') + f.person_id + ' on ' + f.date)]);
  nudge(c, [f.person_id], b.ok ? 'Your time was fixed' : 'Your time wasn’t changed', DAYNAME(f.date) + (b.ok ? ' is updated.' : '. Talk to a manager if that’s wrong.'), '/'); return { ok: true };
}
async function askAway(c, b) {
  const start = day(b.start), end = day(b.end), note = text(b.note, 140, 'note'); if (end < start) throw new Bad('The last day is before the first.'); if (start < dateOf(c.now)) throw new Bad('Pick a day from today on.'); if (Date.parse(end) - Date.parse(start) > 60 * DAY || start > addDays(dateOf(c.now), 365)) throw new Bad('That’s too long. Talk to a manager.');
  if (await c.db.prepare("SELECT 1 x FROM away WHERE person_id = ? AND state <> 'no' AND start <= ? AND end >= ?").bind(c.me.id, end, start).first()) throw new Bad('You’ve already asked for some of those days.', 409); if ((await c.db.prepare("SELECT COUNT(*) n FROM away WHERE person_id = ? AND state = 'asked'").bind(c.me.id).first()).n >= 12) throw new Bad('You already have 12 waiting. Talk to a manager.', 429);
  await c.db.prepare('INSERT INTO away (id, person_id, start, end, note, at) VALUES (?, ?, ?, ?, ?, ?)').bind(newId(), c.me.id, start, end, note, c.now).run(); nudge(c, managers(c), c.me.name + ' asked for time off', DAYNAME(start) + (end > start ? ' to ' + DAYNAME(end) : ''), '/#team'); return { ok: true };
}
async function dropAway(c, b) { await c.db.prepare('DELETE FROM away WHERE id = ?' + (c.me.role === 'manager' ? '' : ' AND person_id = ?')).bind(...[String(b.id)].concat(c.me.role === 'manager' ? [] : [c.me.id])).run(); return { ok: true }; }
async function answerAway(c, b) {
  const a = await c.db.prepare('SELECT * FROM away WHERE id = ?').bind(String(b.id)).first(); if (!a) throw new Bad('They took that one back.', 404); await c.db.batch([c.db.prepare('UPDATE away SET state = ?, answered_by = ? WHERE id = ?').bind(b.ok ? 'ok' : 'no', c.me.id, a.id), log(c, (b.ok ? 'Said yes' : 'Said no') + ' to time off for ' + a.person_id + ', ' + a.start + ' to ' + a.end)]);
  nudge(c, [a.person_id], b.ok ? 'Your time off is approved' : 'Your time off wasn’t approved', DAYNAME(a.start) + (a.end > a.start ? ' to ' + DAYNAME(a.end) : ''), '/'); return { ok: true };
}
async function approve(c, b) {
  const m = mondayOf(day(b.week)), who = [...new Set(Array.isArray(b.people) ? b.people.map(String) : [])].slice(0, 60); if (!who.length) throw new Bad('Nobody to approve.'); const a = startOf(m), z = startOf(addDays(m, 7));
  if (!b.undo) for (const id of who) if (await c.db.prepare('SELECT 1 x FROM punches WHERE person_id = ? AND removed = 0 AND in_at >= ? AND in_at < ? AND (missing = 1 OR out_at IS NULL)').bind(id, a, z).first()) throw new Bad('Someone still has a time to fix or is still clocked in.', 409);
  await c.db.batch(who.map((id) => (b.undo ? c.db.prepare('DELETE FROM approvals WHERE person_id = ? AND week = ?').bind(id, m) : c.db.prepare('INSERT OR REPLACE INTO approvals (person_id, week, by_id, at) VALUES (?, ?, ?, ?)').bind(id, m, c.me.id, c.now))).concat(log(c, (b.undo ? 'Took back approval of ' : 'Approved ') + who.length + ' people’s hours for ' + m))); return { ok: true };
}

// ---------- Reminders ----------
async function pushOn(c, b) { if (!goodEndpoint(b.endpoint)) throw new Bad('This phone can’t get reminders.'); await c.db.batch([c.db.prepare('DELETE FROM push WHERE endpoint = ?').bind(b.endpoint), c.db.prepare('INSERT OR REPLACE INTO push (hash, person_id, endpoint, at) VALUES (?, ?, ?, ?)').bind(c.hash, c.me.id, b.endpoint, c.now)]); return { ok: true }; }
async function pushOff(c) { await c.db.batch([c.db.prepare('DELETE FROM push WHERE hash = ?').bind(c.hash), c.db.prepare('DELETE FROM nudges WHERE hash = ?').bind(c.hash)]); return { ok: true }; }
async function pushKey(c) { return { key: publicKey(c.env), on: !!await c.db.prepare('SELECT 1 x FROM push WHERE hash = ?').bind(c.hash).first() }; }
// What a woken phone should show.
async function nudges(c) { const l = await all(c.db.prepare('SELECT rowid AS r, title, body, url FROM nudges WHERE hash = ? AND at > ? ORDER BY at').bind(c.hash, c.now - 6 * HOUR)); await c.db.prepare('DELETE FROM nudges WHERE hash = ?').bind(c.hash).run(); return { notes: l.map(({ title, body, url }) => ({ title, body, url })) }; }
const t12 = (ms) => { const t = perth(ms), h = Number(t.slice(11, 13)); return (h % 12 || 12) + ':' + t.slice(14, 16) + (h < 12 ? ' am' : ' pm'); };
// Runs every 10 minutes: an hour before a shift, and when someone is still clocked in after theirs ended.
export async function remind(env, now) {
  const db = env.DB, d = dateOf(now), shifts = (await all(db.prepare('SELECT s.* FROM shifts s JOIN people p ON p.id = s.person_id AND p.active = 1 WHERE s.date BETWEEN ? AND ?').bind(addDays(d, -1), addDays(d, 1)))).map((s) => { const m = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), a = startOf(s.date) + m(s.start) * MIN; return { ...s, a, z: a + ((m(s.end) - m(s.start) + 1440) % 1440) * MIN }; });
  const open = await all(db.prepare('SELECT person_id, in_at FROM punches WHERE in_at > ? AND ' + OPEN).bind(now - 16 * HOUR)); await db.batch([db.prepare('DELETE FROM sent WHERE at < ?').bind(now - 4 * DAY), db.prepare('DELETE FROM nudges WHERE at < ?').bind(now - DAY)]);
  for (const s of shifts) if (s.a > now && s.a - now <= HOUR && !open.some((o) => o.person_id === s.person_id)) await tell(env, now, [s.person_id], { title: 'Your shift starts at ' + t12(s.a), body: s.note || 'See you soon.', url: '/' }, 'start:' + s.person_id + ':' + s.a);
  for (const o of open) { const mine = shifts.filter((s) => s.person_id === o.person_id && s.z > o.in_at && s.a < now).sort((x, y) => y.z - x.z)[0]; if (mine ? now - mine.z >= 20 * MIN : now - o.in_at >= 10 * HOUR) await tell(env, now, [o.person_id], { title: 'Still working?', body: 'You’ve been clocked in since ' + t12(o.in_at) + '. If you’ve finished, clock out.', url: '/' }, 'still:' + o.person_id + ':' + o.in_at); }
}

// ---------- What each kind of sign-in gets to see ----------
// Regular staff get the bare minimum: their own clock, coming shifts and tasks, and the stock list. Nothing about anyone else, no pay, and no hours except the shift they've just done.
const CHECKLISTS = 'SELECT id, name, at, tip FROM lists WHERE active = 1 ORDER BY created';
async function staffState(c, date, mon) {
  const db = c.db, id = c.me.id, [shifts, tasks, ticks, stock, mine, shop, till, asks, away, lists] = await Promise.all([
    all(db.prepare('SELECT id, date, start, end, note FROM shifts WHERE person_id = ? AND date BETWEEN ? AND ? ORDER BY date, start').bind(id, date, addDays(date, 27))),
    all(db.prepare('SELECT id, title, notes, kind, weekday, list_id, part FROM tasks WHERE active = 1 AND (person_id IS NULL OR person_id = ?) ORDER BY created').bind(id)),
    all(db.prepare("SELECT x.task_id, x.period, x.at, x.person_id = ? AS mine FROM ticks x JOIN tasks t ON t.id = x.task_id AND t.active = 1 AND (t.person_id IS NULL OR t.person_id = ?) WHERE x.period = CASE t.kind WHEN 'weekly' THEN ? ELSE ? END").bind(id, id, mon, date)),
    all(db.prepare('SELECT id, name, category, state FROM stock WHERE active = 1 ORDER BY category, name COLLATE NOCASE')),
    all(db.prepare('SELECT id, in_at, out_at, brk_at, brk_min, missing FROM punches WHERE person_id = ? AND removed = 0 AND in_at > ? AND (missing = 1 OR out_at IS NULL OR in_at > ?) ORDER BY in_at').bind(id, c.now - 28 * DAY, startOf(workDay(c.now)) + 4 * HOUR)), db.prepare("SELECT 1 x FROM settings WHERE k = 'shop'").first(), db.prepare("SELECT data FROM files WHERE path = 'till-data.json'").first(),
    all(db.prepare('SELECT id, punch_id, date, start, end, brk FROM fixes WHERE person_id = ? ORDER BY date').bind(id)), all(db.prepare('SELECT id, start, end, note, state FROM away WHERE person_id = ? AND end >= ? ORDER BY start').bind(id, date)), all(db.prepare(CHECKLISTS))]);
  return { lists, asks, away, kind: 'staff', low: ((till && JSON.parse(till.data).low) || []).map((x) => String(x.id).slice(4)).filter((x) => COINS.includes(x)), now: c.now, me: { name: c.me.name }, shifts, tasks, ticks, stock, mine, shopSet: !!shop };
}
async function state(c) {
  if (!c.session) { const q = c.hash && await c.db.prepare('SELECT name, num FROM requests WHERE hash = ? AND at > ?').bind(c.hash, c.now - 3 * DAY).first(); return q ? { kind: 'waiting', name: q.name, num: q.num } : c.locked ? { kind: 'locked', name: c.locked.name } : { kind: 'none' }; } const db = c.db, date = workDay(c.now), mon = mondayOf(date);
  const [people, open] = await Promise.all([all(db.prepare('SELECT id, name, role, pin IS NOT NULL AS ready FROM people WHERE active = 1 ORDER BY name COLLATE NOCASE')), all(db.prepare('SELECT person_id, in_at, brk_at FROM punches WHERE in_at > ? AND ' + OPEN).bind(c.now - 16 * HOUR))]);
  if (c.session.kind === 'shop') return { kind: 'shop', now: c.now, people: people.map((p) => { const o = open.find((x) => x.person_id === p.id); return { id: p.id, name: p.name, ready: !!p.ready, on: o ? (o.brk_at ? 'break' : 'in') : '' }; }) };
  if (c.me.role !== 'manager') return staffState(c, date, mon);
  const [shifts, tasks, ticks, stock, mine, shop, lists] = await Promise.all([
    all(db.prepare('SELECT id, person_id, date, start, end, note FROM shifts WHERE date BETWEEN ? AND ? ORDER BY date, start').bind(addDays(mon, -28), addDays(mon, 62))),
    all(db.prepare('SELECT id, title, notes, kind, weekday, person_id, list_id, part FROM tasks WHERE active = 1 ORDER BY created')),
    all(db.prepare('SELECT x.task_id, x.period, x.person_id, x.at FROM ticks x JOIN tasks t ON t.id = x.task_id WHERE x.period = CASE t.kind WHEN \'weekly\' THEN ? ELSE ? END').bind(mon, date)),
    all(db.prepare('SELECT id, name, category, state, at, person_id FROM stock WHERE active = 1 ORDER BY category, name COLLATE NOCASE')),
    all(db.prepare('SELECT ' + FIELDS + ' FROM punches WHERE person_id = ? AND removed = 0 AND in_at >= ? ORDER BY in_at').bind(c.me.id, startOf(addDays(mon, -28)))), db.prepare("SELECT 1 x FROM settings WHERE k = 'shop'").first(), all(db.prepare(CHECKLISTS))]);
  const seen = new Set(tasks.map((t) => t.id)), out = { kind: c.me.role, now: c.now, me: { id: c.me.id, name: c.me.name }, people: people.map((p) => ({ id: p.id, name: p.name })), shifts, lists, tasks, ticks: ticks.filter((t) => seen.has(t.task_id)), stock, mine, shopSet: !!shop };
  const [team, phones, devices, fix, came, requests, fixes, away, paid] = await Promise.all([all(db.prepare('SELECT id, name, role, rate, rate_sat, rate_sun, pin IS NOT NULL AS ready FROM people WHERE active = 1 ORDER BY name COLLATE NOCASE')), all(db.prepare('SELECT person_id, COUNT(*) n FROM sessions WHERE person_id IS NOT NULL GROUP BY person_id')), all(db.prepare("SELECT id, label, seen FROM sessions WHERE kind = 'shop' ORDER BY created")), all(db.prepare('SELECT ' + FIELDS + ' FROM punches WHERE removed = 0 AND (missing = 1 OR (out_at IS NULL AND in_at <= ?)) ORDER BY in_at').bind(c.now - 16 * HOUR)), all(db.prepare('SELECT DISTINCT person_id FROM punches WHERE removed = 0 AND in_at > ?').bind(c.now - 12 * HOUR)), all(db.prepare('SELECT id, name, num, device, at FROM requests WHERE at > ? ORDER BY at').bind(c.now - 3 * DAY)),
    all(db.prepare('SELECT f.*, x.in_at, x.out_at, x.brk_min FROM fixes f JOIN people p ON p.id = f.person_id AND p.active = 1 LEFT JOIN punches x ON x.id = f.punch_id ORDER BY f.at')), all(db.prepare("SELECT a.id, a.person_id, a.start, a.end, a.note, a.state FROM away a JOIN people p ON p.id = a.person_id AND p.active = 1 WHERE a.state <> 'no' AND a.end >= ? ORDER BY a.start").bind(addDays(mon, -28))), all(db.prepare(PAID))]);
  return Object.assign(out, { requests, fixes, away, paid: Object.fromEntries(paid.map((x) => [x.person_id, { upto: x.upto, amount: x.amount, at: x.at }])), came: came.map((x) => x.person_id), team: team.map((p) => Object.assign(p, { ready: !!p.ready, phones: (phones.find((x) => x.person_id === p.id) || {}).n || 0 })), open, devices, fix, gone: Object.fromEntries((await all(db.prepare('SELECT id, name FROM people WHERE active = 0'))).map((p) => [p.id, p.name])) });
}

const ACTIONS = {
  state: ['anyone', state], join: ['anyone', join], askJoin: ['anyone', askJoin], unask: ['anyone', unask], unlock: ['anyone', unlock], forget: ['anyone', forget], tillCount: ['person', tillCount], tillLow: ['person', tillLow],
  myHours: ['person', myHours], askFix: ['person', askFix], dropFix: ['person', dropFix], askAway: ['person', askAway], dropAway: ['person', dropAway], pushOn: ['person', pushOn], pushOff: ['person', pushOff], pushKey: ['person', pushKey], nudges: ['person', nudges],
  answerFix: ['manager', answerFix], answerAway: ['manager', answerAway], approve: ['manager', approve], fileGet: ['manager', fileGet], filePut: ['manager', filePut], letIn: ['manager', letIn], turnAway: ['manager', turnAway], leave: ['signedin', leave], shopPunch: ['shop', shopPunch], punch: ['person', punch], tick: ['person', tick], stockCheck: ['person', stockCheck],
  savePerson: ['manager', savePerson], removePerson: ['manager', removePerson], invite: ['manager', invite], signOut: ['manager', signOut], saveShift: ['manager', saveShift], dropShift: ['manager', dropShift], copyWeek: ['manager', copyWeek], saveTask: ['manager', saveTask], dropTask: ['manager', dropTask], saveList: ['manager', saveList], dropList: ['manager', dropList],
  saveStock: ['manager', saveStock], dropStock: ['manager', dropStock], hours: ['manager', hours], savePunch: ['manager', savePunch], dropPunch: ['manager', dropPunch], savePay: ['manager', savePay], dropPay: ['manager', dropPay], pays: ['manager', pays], setShop: ['manager', setShop]
};
const allowed = { anyone: () => true, signedin: (c) => !!c.session, shop: (c) => !!c.session && c.session.kind === 'shop', person: (c) => !!c.me, manager: (c) => !!c.me && c.me.role === 'manager' };

const HEADERS = { 'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; style-src-attr 'unsafe-inline'", 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Permissions-Policy': 'geolocation=(self), camera=(), microphone=()', 'Strict-Transport-Security': 'max-age=31536000', 'X-Robots-Tag': 'noindex, nofollow' };
const reply = (body, status, cookie) => { const h = new Headers(HEADERS); h.set('Content-Type', 'application/json'); h.set('Cache-Control', 'no-store'); if (cookie) h.append('Set-Cookie', cookie); return new Response(body.raw || JSON.stringify(body), { status: status || 200, headers: h }); };

async function whoIs(c, req) {
  const m = new RegExp('(?:^|; )' + COOKIE + '=([0-9a-f]{64})').exec(req.headers.get('Cookie') || ''); if (!m) return;
  c.hash = await sha('session:' + m[1]); c.session = await c.db.prepare('SELECT * FROM sessions WHERE hash = ? AND seen > ?').bind(c.hash, c.now - 400 * DAY).first();
  if (c.session && c.session.person_id) { c.me = await c.db.prepare('SELECT * FROM people WHERE id = ? AND active = 1').bind(c.session.person_id).first(); if (!c.me) c.session = null; }
  if (c.session && c.session.locked) { c.locked = c.me; c.me = null; c.session = null; }
  if (c.session && c.now - c.session.seen > DAY) { await c.db.prepare('UPDATE sessions SET seen = ? WHERE hash = ?').bind(c.now, c.hash).run(); c.cookie = PHONE(m[1]); }
}
async function api(req, env, url, ctx) {
  const a = Object.hasOwn(ACTIONS, url.pathname.slice(5)) ? ACTIONS[url.pathname.slice(5)] : null; if (!a) return reply({ error: 'Not found.' }, 404); if (req.method !== 'POST') return reply({ error: 'Not allowed.' }, 405);
  // Only this app's own page may call the server.
  if (req.headers.get('Origin') !== url.origin || !(req.headers.get('Content-Type') || '').startsWith('application/json')) return reply({ error: 'Not allowed.' }, 403);
  const raw = await req.text(); if (raw.length > (url.pathname === '/api/filePut' ? 1500000 : 50000)) return reply({ error: 'That’s too much at once.' }, 413); let b; try { b = JSON.parse(raw || '{}'); } catch (e) { b = null; } if (!b || typeof b !== 'object' || Array.isArray(b)) return reply({ error: 'Something was missing.' }, 400);
  const ua = req.headers.get('User-Agent') || '', c = { env, db: env.DB, now: Date.now(), later: (p) => (ctx && ctx.waitUntil ? ctx.waitUntil(p) : p), ip: req.headers.get('CF-Connecting-IP') || 'local', device: /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac or iPad' : /Windows/.test(ua) ? 'Windows' : 'Browser', session: null, me: null, locked: null, cookie: null, hash: null };
  await whoIs(c, req);
  if (!allowed[a[0]](c)) return reply({ error: c.session ? 'Only a manager can do that.' : 'Sign in first.' }, c.session ? 403 : 401);
  return reply(await a[1](c, b), 200, c.cookie);
}
const decodeURIComponentSafe = (p) => { try { return decodeURIComponent(p); } catch (e) { return p; } };
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/api/')) { try { return await api(req, env, url, ctx); } catch (e) { if (e instanceof Bad) return reply({ error: e.message }, e.status); console.error(e.stack || e); return reply({ error: 'Something went wrong. Try again.' }, 500); } }
    // The managers' side is only handed to managers. Everyone else lands on the front page.
    if (/^\/manage(\/|$)/i.test(decodeURIComponentSafe(url.pathname))) { const c = { db: env.DB, now: Date.now(), session: null, me: null }; await whoIs(c, req); if (!c.me || c.me.role !== 'manager') return new Response(null, { status: 302, headers: { ...HEADERS, Location: '/', 'Cache-Control': 'no-store' } }); if (url.pathname === '/manage') return new Response(null, { status: 302, headers: { ...HEADERS, Location: '/manage/', 'Cache-Control': 'no-store' } }); }
    const r = await env.ASSETS.fetch(req), h = new Headers(r.headers); for (const k in HEADERS) h.set(k, HEADERS[k]); const priv = /^\/manage/.test(url.pathname), stays = /immutable/.test(h.get('Cache-Control') || ''); if (!/^\/icons\//.test(url.pathname)) h.set('Cache-Control', stays ? (priv ? 'private' : 'public') + ', max-age=31536000, immutable' : priv ? 'private, no-cache' : 'no-cache'); return new Response(r.body, { status: r.status, headers: h });
  },
  scheduled: (ev, env, ctx) => ctx.waitUntil(remind(env, Date.now()))
};
