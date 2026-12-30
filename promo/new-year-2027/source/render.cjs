// node render.cjs stills | node render.cjs sheet <dir> t1 t2 ... | node render.cjs video out.mp4 [audio.wav]
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..'), OUT = path.resolve(__dirname, '..'), T = { '.html':'text/html', '.js':'text/javascript', '.webp':'image/webp', '.png':'image/png', '.woff2':'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, path.normalize(q.url)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1');
  await new Promise((ok) => srv.once('listening', ok));
  const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.error(e)); await p.goto(`http://127.0.0.1:${srv.address().port}/promo/new-year-2027/source/page.html`); console.log('logo', await p.evaluate(() => ready));
  const grab = async (fn, arg, type, q) => Buffer.from((await p.evaluate(([f, a, t, q]) => { window[f](...a); return document.getElementById('c').toDataURL(t, q); }, [fn, arg, type, q])).split(',')[1], 'base64');
  const [mode, a, ...rest] = process.argv.slice(2);
  if (mode === 'stills') { fs.writeFileSync(OUT + '/post-1080x1350.png', await grab('still', [1080, 1350], 'image/png')); fs.writeFileSync(OUT + '/story-1080x1920.png', await grab('still', [1080, 1920], 'image/png')); }
  if (mode === 'sheet') for (const t of rest) fs.writeFileSync(`${a}/${(+t).toFixed(2).padStart(5, '0')}.jpg`, await grab('frame', [+t], 'image/jpeg', .85));
  if (mode === 'video') { const end = await p.evaluate(() => CUE.end), n = Math.round(end * 30); const au = rest[0] ? ['-i', rest[0], '-c:a', 'aac', '-b:a', '192k'] : [];
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', ...au, '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', '-t', String(end), a], { stdio: ['pipe', 'inherit', 'inherit'] });
    for (let i = 0; i < n; i++) if (!ff.stdin.write(await grab('frame', [i / 30], 'image/jpeg', .96))) await new Promise((ok) => ff.stdin.once('drain', ok)); ff.stdin.end(); await new Promise((ok) => ff.on('close', ok)); }
  await b.close(); srv.close();
})();
