// Reminders on people's phones. The push itself is empty: it only wakes the phone, which then asks this server what to show. So Apple and Google never see what it says.
const enc = new TextEncoder(), b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const HOSTS = /^(web\.push\.apple\.com|fcm\.googleapis\.com|android\.googleapis\.com|updates\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
export const goodEndpoint = (v) => { try { const u = new URL(v); return typeof v === 'string' && v.length < 1000 && u.protocol === 'https:' && !u.port && HOSTS.test(u.hostname); } catch (e) { return false; } };
export const publicKey = (env) => { if (!env.PUSH_KEY) return null; const k = JSON.parse(env.PUSH_KEY); return b64(Uint8Array.from([4, ...un64(k.x), ...un64(k.y)])); };
async function pass(env, endpoint, now) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.PUSH_KEY), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']), part = (o) => b64(enc.encode(JSON.stringify(o)));
  const text = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 6 * 3600, sub: env.APP_URL || 'https://localhost' });
  return 'vapid t=' + text + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(text))) + ', k=' + publicKey(env);
}
// Tells everyone in `ids` something, on each phone they turned reminders on for. `k` makes sure the same thing is only said once.
export async function tell(env, now, ids, note, k) {
  if (!env.PUSH_KEY || !ids.length) return 0; const db = env.DB;
  if (k && !(await db.prepare('INSERT OR IGNORE INTO sent (k, at) VALUES (?, ?)').bind(k, now).run()).meta.changes) return 0;
  const phones = (await db.prepare('SELECT p.hash, p.endpoint FROM push p JOIN sessions s ON s.hash = p.hash AND s.locked = 0 WHERE p.person_id IN (' + ids.map(() => '?').join() + ')').bind(...ids).all()).results; let n = 0;
  await Promise.all(phones.map(async (p) => {
    await db.prepare('INSERT INTO nudges (hash, title, body, url, at) VALUES (?, ?, ?, ?, ?)').bind(p.hash, note.title, note.body, note.url || '/', now).run();
    try { const r = await fetch(p.endpoint, { method: 'POST', headers: { TTL: '3600', Urgency: 'high', Authorization: await pass(env, p.endpoint, now) } }); if (r.status === 404 || r.status === 410) await db.batch([db.prepare('DELETE FROM push WHERE hash = ?').bind(p.hash), db.prepare('DELETE FROM nudges WHERE hash = ?').bind(p.hash)]); else if (r.ok) n++; else console.error('push refused', r.status, new URL(p.endpoint).hostname); } catch (e) { console.error('push failed', String(e)); }
  })); return n;
}
