// Packs everything in public/ into src/pages.gen.js, so the app deploys as one piece. Wrangler runs this by itself.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const root = new URL('public/', import.meta.url), types = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/manifest+json', png: 'image/png', webp: 'image/webp' }, out = {};
const files = readdirSync(root, { recursive: true }).map(String).filter((f) => types[f.split('.').pop()]).sort(), hash = (b) => createHash('sha256').update(b).digest('hex').slice(0, 20);
// Scripts and styles are asked for by version, so a phone keeps them until a new version goes out.
const ver = hash(files.filter((f) => /\.(js|css)$/.test(f)).map((f) => readFileSync(new URL(f, root), 'utf8')).join('\n')).slice(0, 10), stamp = (t) => t.replace(/(["'])((?:\.|\/manage)?\/[a-z]+\.(?:js|css))\1/g, (m, q, u) => (u === '/sw.js' ? m : q + u + '?v=' + ver + q));
for (const f of files) { const type = types[f.split('.').pop()], img = type.startsWith('image/'), b = readFileSync(new URL(f, root)), text = img ? null : /\.(js|html)$/.test(f) ? stamp(b.toString('utf8')) : b.toString('utf8'); out['/' + f] = { type, tag: '"' + hash(img ? b : text) + '"', ...(img ? { b64: b.toString('base64') } : { text }) }; }
writeFileSync(new URL('src/pages.gen.js', import.meta.url), '// Made by build.mjs. Don’t edit.\nexport const version = ' + JSON.stringify(ver) + ';\nexport default ' + JSON.stringify(out) + ';\n');
