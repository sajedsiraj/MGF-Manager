// Packs everything in public/ into src/pages.gen.js, so the app deploys as one piece. Wrangler runs this by itself.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'; import { createHash } from 'node:crypto';
const root = new URL('public/', import.meta.url), types = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/manifest+json', png: 'image/png' }, out = {};
for (const f of readdirSync(root, { recursive: true }).map(String).sort()) { const type = types[f.split('.').pop()]; if (!type || !f.includes('.')) continue; const b = readFileSync(new URL(f, root)); out['/' + f] = { type, tag: '"' + createHash('sha256').update(b).digest('hex').slice(0, 20) + '"', ...(type === 'image/png' ? { b64: b.toString('base64') } : { text: b.toString('utf8') }) }; }
writeFileSync(new URL('src/pages.gen.js', import.meta.url), '// Made by build.mjs. Don’t edit.\nexport default ' + JSON.stringify(out) + ';\n');
