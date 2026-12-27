// The opening: the logo is written in fire, beats once, then the same logo flies to its place on the page. Shared by the front page and the managers' side.
(() => {
  const HEART = [102,225,92,212,83,198,77,182,73,165,72,148,74,132,80,116,89,101,101,89,115,79,129,73,146,69,163,68,180,70,196,74,211,83,223,95,230,110,236,122,249,112,261,100,274,90,288,80,303,72,319,66,335,62,352,61,369,62,385,67,400,75,413,86,422,100,428,115,430,132,431,149,429,166,425,183,419,199,412,214,403,229,394,243,383,256,372,268,360,280,348,292,335,303,322,314,308,324,295,334,281,344,267,354,253,364,240,373,227,384,215,396,205,410,200,426,201,443,213,454,230,454,244,445,253,430,254,413];
  const GF = [[[202,200,217,187,213,165,191,158,168,168,149,184,135,203,126,227,123,250,130,274,149,289,172,287,191,272,202,251],0,0.42],[[209,238,207,250,206,264,203,278,201,292,197,305,192,319,186,331,177,342,164,348,151,347,141,339,139,326,146,317],0.38,0.62],[[233,180,233,172,240,166,251,162,261,162,272,161,283,161,293,161,304,162,315,162,325,161,336,159,345,152,351,145],0.52,0.72],[[271,172,269,180,266,189,263,199,260,210,258,220,256,229,254,240,252,250,249,260,247,271,246,281,244,291,243,300],0.7,0.86],[[164,242,170,233,180,230,192,229,204,229,217,229,229,229,242,229,254,229,266,230,278,230,290,229,301,225,311,218],0.8,1.0]];
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, N = 768;
  const mem = (k, v) => { try { if (v === undefined) { const x = sessionStorage.getItem(k); return x; } if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; };
  const clamp = (v) => Math.max(0, Math.min(1, v)), ease = (t) => (t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2), span = (t, a, b) => clamp((t - a) / (b - a));
  const along = (p, f) => { const n = p.length / 2 - 1, i = Math.min(n - 1, Math.floor(clamp(f) * n)), k = clamp(f) * n - i; return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k, p[i * 2 + 2] - p[i * 2], p[i * 2 + 3] - p[i * 2 + 1]]; };
  const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  // Every dot of the logo knows how far along the pen stroke it sits, so it can appear at exactly the right moment.
  let art; const getArt = () => art || (art = Promise.all([load('/icons/logo.webp'), load('/icons/path.png')]).then(([a, b]) => {
    const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(a, 0, 0, N, N); const logo = x.getImageData(0, 0, N, N).data; x.clearRect(0, 0, N, N); x.drawImage(b, 0, 0, N, N); const path = x.getImageData(0, 0, N, N).data;
    const parts = [0, 1].map((w) => { const size = new Uint32Array(257); let n = 0; for (let i = 0; i < logo.length; i += 4) if (logo[i + 3] && (path[i + 1] > 127 ? 1 : 0) === w) { size[path[i] + 1]++; n++; } for (let v = 1; v < 257; v++) size[v] += size[v - 1]; const from = size.slice(), px = new Uint32Array(n); for (let i = 0; i < logo.length; i += 4) if (logo[i + 3] && (path[i + 1] > 127 ? 1 : 0) === w) px[size[path[i]]++] = i; return { from, px, done: 0 }; });
    return { logo, parts, img: a };
  }).catch((e) => { art = null; throw e; }));

  // Paints one part up to `f`. The newest stretch is white hot and cools to the logo's own colours behind the pen.
  function paint(out, logo, part, f, heat) {
    let v = part.done; for (; v < 256; v++) {
      const age = (f - v / 255) / heat; if (age <= 0) break; const end = part.from[v + 1], cold = age >= 1;
      const k = cold ? 0 : (1 - age) ** 1.6, show = Math.min(1, age * 14), g = age < .3 ? 250 - age * 180 : 196 - (age - .3) * 150, b = age < .3 ? 225 - age * 600 : 45 * (1 - age);
      for (let j = part.from[v]; j < end; j++) { const i = part.px[j]; out[i] = logo[i] + (255 - logo[i]) * k; out[i + 1] = logo[i + 1] + (g - logo[i + 1]) * k; out[i + 2] = logo[i + 2] + (b - logo[i + 2]) * k; out[i + 3] = logo[i + 3] * show; }
      if (cold && v === part.done) part.done = v + 1;
    }
  }
  const sprite = (() => { let c; return () => { if (c) return c; c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,190,90,1)'); g.addColorStop(.18, 'rgba(255,120,30,.55)'); g.addColorStop(.5, 'rgba(222,42,20,.16)'); g.addColorStop(1, 'rgba(200,20,10,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); return c; }; })();

  let el = null, finish = null, over = Promise.resolve();
  function build(hello, still) {
    if (el) el.remove(); const make = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
    el = make('div'); el.id = 'splash'; el.setAttribute('aria-hidden', 'true'); const back = make('div', 'back'), fx = make('canvas', 'fx'), mid = make('div', 'mid'), mark = make('div', 'mark'), beat = make('div', 'beat'), name = make('p', 'name'), hi = make('p', 'hello');
    [...'My Grill Friend'].forEach((c, i) => { const s = make('span'); s.textContent = c === ' ' ? '\u00a0' : c; s.style.setProperty('--i', i); name.append(s); }); hi.textContent = hello || '';
    mark.append(beat); mid.append(mark, name, hi); el.append(back, fx, mid); if (still) { el.classList.add('still'); const i = make('img'); i.src = '/icons/logo.webp'; i.alt = ''; beat.append(i); }
    root.classList.add('opening'); (document.body || root).append(el); return { fx, beat, mark };
  }
  // Plays it from the start. `over` settles when it has finished, or as soon as someone taps.
  function play(hello) {
    const { fx, beat } = build(hello, calm); let ended = false, stop = () => {};
    over = new Promise((ok) => { finish = () => { if (ended) return; ended = true; clearTimeout(limit); stop(); ok(); }; }); const limit = setTimeout(() => finish(), 7000), mine = el; if (document.hidden) finish();
    mine.addEventListener('pointerdown', () => finish()); if (calm) { setTimeout(() => finish(), 700); return over; }
    const cv = document.createElement('canvas'); cv.width = cv.height = N; beat.append(cv); const x = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; fx.width = W * dpr; fx.height = H * dpr; const f = fx.getContext('2d'); f.scale(dpr, dpr);
    const box = beat.getBoundingClientRect(), at = (p) => [box.left + p[0] / 512 * box.width, box.top + p[1] / 512 * box.height], cx = box.left + box.width / 2, cy = box.top + box.height * .46;
    const bits = [], spark = (px, py, vx, vy, life, size, lift) => { if (bits.length < 170) bits.push({ x: px, y: py, vx, vy, life, age: 0, size, lift, w: Math.random() * 6 }); }, rnd = (a, b) => a + Math.random() * (b - a);
    let T = 0, last = 0, raf = 0, A = null, full = null, hit = false, fade = 0, ember = 0; const out = x.createImageData(N, N);
    getArt().then((a) => { A = a; a.parts.forEach((p) => { p.done = 0; }); }).catch(() => finish());
    const pen = (p, t0, dt) => { const [px, py, dx, dy] = p, [sx, sy] = at([px, py]), l = Math.hypot(dx, dy) || 1, r = rnd(.75, 1.15); f.globalAlpha = 1; f.drawImage(sprite(), sx - 46 * r, sy - 46 * r, 92 * r, 92 * r); f.fillStyle = '#FFF8E6'; f.beginPath(); f.arc(sx, sy, 2.6 * r, 0, 7); f.fill(); const n = dt * 95; for (let i = 0; i < n; i++) if (Math.random() < n - i) spark(sx, sy, -dx / l * rnd(10, 90) + rnd(-70, 70), -dy / l * rnd(10, 90) + rnd(-90, 30), rnd(.3, .85), rnd(.8, 1.9), 240); };
    const step = (now) => {
      raf = requestAnimationFrame(step); const dt = last ? Math.min(.034, (now - last) / 1000) : 0; last = now; if (A && !ended) T += dt; if (ended) fade += dt * 2.6; if (fade >= 1) return cancelAnimationFrame(raf);
      f.globalCompositeOperation = 'source-over'; f.clearRect(0, 0, W, H); f.globalCompositeOperation = 'lighter';
      const h = ease(span(T, .1, 1.12)), g = span(T, .98, 1.62), thump = T > 1.68 ? Math.exp(-(T - 1.68) * 3.4) : 0, warm = (.16 * h + .1 * g + .34 * thump) * (1 - fade), R = box.width * (1.15 + .25 * thump);
      f.globalAlpha = Math.min(1, warm * 1.5); f.drawImage(sprite(), cx - R, cy - R, R * 2, R * 2);
      if (A && !ended) {
        if (T < 2.02) { paint(out.data, A.logo, A.parts[0], h + span(T, 1.12, 1.5) * .34, .32); paint(out.data, A.logo, A.parts[1], ease(g) * .55 + g * .45 + span(T, 1.62, 1.95) * .42, .4); x.putImageData(out, 0, 0); } else {
          if (!full) { full = document.createElement('canvas'); full.width = full.height = N; full.getContext('2d').putImageData(out, 0, 0); } const s = span(T, 2.02, 2.5); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, N, N); x.drawImage(full, 0, 0);
          if (s < 1) { const c = -.35 + ease(s) * 1.7, l = x.createLinearGradient((c - .16) * N, (c - .16) * N * .35, (c + .16) * N, (c + .16) * N * .35); l.addColorStop(0, 'rgba(255,240,200,0)'); l.addColorStop(.5, 'rgba(255,246,222,.85)'); l.addColorStop(1, 'rgba(255,240,200,0)'); x.globalCompositeOperation = 'source-atop'; x.fillStyle = l; x.fillRect(0, 0, N, N); } }
        if (T > .02 && T < 1.12) pen(along(HEART, h), T, dt); if (g > 0 && g < 1) { const q = ease(g) * .55 + g * .45; GF.forEach(([p, a, b]) => { if (q >= a && q < b) pen(along(p, (q - a) / (b - a)), T, dt); }); }
        if (!hit && T >= 1.68) { hit = true; mine.classList.add('hit'); for (let i = 0; i < 64; i++) { const [px, py] = at(along(HEART, Math.random())), a = Math.atan2(py - cy, px - cx) + rnd(-.4, .4), v = rnd(60, 300); spark(px, py, Math.cos(a) * v, Math.sin(a) * v - 40, rnd(.45, 1.1), rnd(.9, 2.2), 190); } }
        if (T > 1.3) mine.classList.add('named'); if (T >= 2.55) finish();
      }
      if (T > 1.68 && T < 2.3) { const r = span(T, 1.68, 2.3), q = 1 - (1 - r) ** 3; f.globalAlpha = (1 - r) ** 2 * .34; f.strokeStyle = '#FFB13B'; f.lineWidth = 2.5 * (1 - r) + .4; f.beginPath(); f.arc(cx, cy, box.width * (.42 + .5 * q), 0, 7); f.stroke(); }
      ember += dt * 11; while (ember > 1) { ember--; if (!ended) spark(rnd(0, W), H + 6, rnd(-14, 14), rnd(-190, -80), rnd(1.6, 3), rnd(.8, 1.8), -12); }
      f.lineCap = 'round'; for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.age += dt; if (b.age >= b.life) { bits.splice(i, 1); continue; } b.vy += b.lift * dt; b.vx *= 1 - 1.4 * dt; b.x += (b.vx + Math.sin(b.w + b.age * 5) * 9) * dt; b.y += b.vy * dt; const k = b.age / b.life; f.globalAlpha = (1 - k) * (1 - fade); f.strokeStyle = k < .25 ? '#FFF0C4' : k < .6 ? '#FFB13B' : '#F2541B'; f.lineWidth = b.size; f.beginPath(); f.moveTo(b.x, b.y); f.lineTo(b.x - b.vx * .022, b.y - b.vy * .022 + .1); f.stroke(); }
      f.globalAlpha = 1;
    };
    raf = requestAnimationFrame(step); stop = () => { if (!A) return; if (T < 2.02) { [0, 1].forEach((k) => paint(out.data, A.logo, A.parts[k], 9, .3)); x.putImageData(out, 0, 0); } else if (full) { x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, N, N); x.drawImage(full, 0, 0); } mine.classList.add('named'); };
    return over;
  }
  // The same logo travels to wherever it belongs on the page, so it is never on screen twice.
  const fly = (e, from, to, ms) => e.animate([{ transform: 'none' }, { transform: 'translate(' + (to.left + to.width / 2 - from.left - from.width / 2) + 'px,' + (to.top + to.height / 2 - from.top - from.height / 2) + 'px) scale(' + to.width / from.width + ')' }], { duration: ms, easing: 'cubic-bezier(.62,.02,.16,1)', fill: 'forwards' }).finished.catch(() => {});
  async function land(target) {
    const e = el; if (!e) return; const t = typeof target === 'function' ? target() : target, to = t && t.offsetParent !== null ? t.getBoundingClientRect() : null, mark = e.querySelector('.mark'), from = mark.getBoundingClientRect(); el = null; finish = null;
    // On the front page the name goes with it, down to the heading.
    const name = e.querySelector('.name'), head = to && document.querySelector('.join > h1.brandname'), range = document.createRange(); let hbox = null; if (head && !calm) { range.selectNodeContents(head); hbox = range.getBoundingClientRect(); } const nbox = name.getBoundingClientRect(); if (hbox) e.classList.add('carry');
    e.classList.add('off'); root.classList.add('landing'); root.classList.remove('opening');
    if (to && to.width && !calm && mark.animate) { if (hbox) fly(name, nbox, hbox, 640); await Promise.race([fly(mark, from, to, 640), new Promise((ok) => setTimeout(ok, 1200))]); } else { e.classList.add('gone'); await new Promise((ok) => setTimeout(ok, calm ? 60 : 380)); }
    root.classList.remove('landing'); e.remove();
  }
  window.Opening = { play, land, mem, get on() { return !!el; }, get over() { return over; }, still(hello) { build(hello, true); }, drop() { if (el) el.remove(); el = null; root.classList.remove('opening', 'landing'); } };
  getArt().catch(() => {});
})();
