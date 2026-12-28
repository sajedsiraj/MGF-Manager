import worker from './worker.js'; import pages, { version } from './pages.gen.js';
// Hands out the app's own pages and pictures.
const ASSETS = { async fetch(req) {
  const path = new URL(req.url).pathname, p = Object.hasOwn(pages, path) ? pages[path] : path === '/' ? pages['/index.html'] : path === '/manage/' ? pages['/manage/index.html'] : null;
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response('Not allowed', { status: 405 }); if (!p) return new Response('Not found', { status: 404 });
  const h = { 'Content-Type': p.type, ETag: p.tag, 'Cache-Control': new URL(req.url).searchParams.get('v') === version ? 'public, max-age=31536000, immutable' : 'public, max-age=86400' }; if ((req.headers.get('If-None-Match') || '').includes(p.tag)) return new Response(null, { status: 304, headers: h });
  return new Response(req.method === 'HEAD' ? null : p.text != null ? p.text : Uint8Array.from(atob(p.b64), (c) => c.charCodeAt(0)), { headers: h });
} };
const setup = (env) => ({ DB: env.DB, PIN_KEY: env.PIN_KEY, PUSH_KEY: env.PUSH_KEY, APP_URL: env.APP_URL, ASSETS });
export default { fetch: (req, env, ctx) => worker.fetch(req, setup(env), ctx), scheduled: (ev, env, ctx) => worker.scheduled(ev, setup(env), ctx) };
