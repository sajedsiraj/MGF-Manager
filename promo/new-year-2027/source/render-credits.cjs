// node render-credits.cjs cues | sheet <dir> t1 t2 ... | video <out.mp4> <audio.wav>   (renders in 4 parts at once)
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), { spawn, execFileSync } = require('child_process');
const ROOT = path.resolve(__dirname, '../../..'), T = { '.html':'text/html', '.js':'text/javascript', '.webp':'image/webp', '.png':'image/png', '.woff2':'font/woff2' };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(ROOT, path.normalize(q.url)); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0, '127.0.0.1'); await new Promise((ok) => srv.once('listening', ok));
  const open = async () => { const b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => { console.error(e); process.exitCode = 1; }); await p.goto(`http://127.0.0.1:${srv.address().port}/promo/new-year-2027/source/${process.env.PAGE || 'credits'}.html`); await p.evaluate(() => ready); return [b, p]; };
  const grab = async (p, t) => Buffer.from((await p.evaluate((t) => { window[window.FILM || 'credits'](t); return document.getElementById('c').toDataURL('image/jpeg', .95); }, t)).split(',')[1], 'base64');
  const [mode, a, ...rest] = process.argv.slice(2), [b, p] = await open(), cues = await p.evaluate(() => CUES);
  if (mode === 'cues') console.log(JSON.stringify(cues));
  if (mode === 'sheet') for (const t of rest) fs.writeFileSync(`${a}/${(+t).toFixed(2).padStart(6, '0')}.jpg`, await grab(p, +t));
  if (mode === 'video') { const n = Math.round(cues.END * 60), K = 4, tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-'));
    await Promise.all([...Array(K).keys()].map(async (k) => { const [b2, q] = await open(); const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '60', '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', '18', '-preset', 'veryfast', '-threads', '1', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', `${tmp}/${k}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
      for (let i = Math.floor(n*k/K); i < Math.floor(n*(k+1)/K); i++) if (!ff.stdin.write(await grab(q, i/60))) await new Promise((ok) => ff.stdin.once('drain', ok)); ff.stdin.end(); await new Promise((ok) => ff.on('close', ok)); await b2.close(); }));
    fs.writeFileSync(tmp + '/l.txt', [...Array(K).keys()].map((k) => `file '${tmp}/${k}.mp4'`).join('\n'));
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', tmp + '/l.txt', '-i', rest[0], '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-af', 'volume=-0.7dB', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', a]); fs.rmSync(tmp, { recursive: true }); }
  await b.close(); srv.close();
})();
