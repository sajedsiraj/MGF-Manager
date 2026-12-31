// The opening: the logo is written in one go, beats once, then the same logo flies to its place on the page. Shared by the front page and the managers' side.
// The drawing is done by the phone's graphics chip, so it stays smooth on older phones too.
(() => {
  const HEART = [102,225,92,212,83,198,77,182,73,165,72,148,74,132,80,116,89,101,101,89,115,79,129,73,146,69,163,68,180,70,196,74,211,83,223,95,230,110,236,122,249,112,261,100,274,90,288,80,303,72,319,66,335,62,352,61,369,62,385,67,400,75,413,86,422,100,428,115,430,132,431,149,429,166,425,183,419,199,412,214,403,229,394,243,383,256,372,268,360,280,348,292,335,303,322,314,308,324,295,334,281,344,267,354,253,364,240,373,227,384,215,396,205,410,200,426,201,443,213,454,230,454,244,445,253,430,254,413];
  const GF = [[[202,200,217,187,213,165,191,158,168,168,149,184,135,203,126,227,123,250,130,274,149,289,172,287,191,272,202,251],0,0.42],[[209,238,207,250,206,264,203,278,201,292,197,305,192,319,186,331,177,342,164,348,151,347,141,339,139,326,146,317],0.38,0.62],[[233,180,233,172,240,166,251,162,261,162,272,161,283,161,293,161,304,162,315,162,325,161,336,159,345,152,351,145],0.52,0.72],[[271,172,269,180,266,189,263,199,260,210,258,220,256,229,254,240,252,250,249,260,247,271,246,281,244,291,243,300],0.7,0.86],[[164,242,170,233,180,230,192,229,204,229,217,229,229,229,242,229,254,229,266,230,278,230,290,229,301,225,311,218],0.8,1.0]];
  const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, WIDE = 1.5;
  const mem = (k, v) => { try { if (v === undefined) return sessionStorage.getItem(k); if (v === null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch (e) {} return null; };
  const clamp = (v) => Math.max(0, Math.min(1, v)), span = (t, a, b) => clamp((t - a) / (b - a)), ease = (t) => t * t * t * (t * (t * 6 - 15) + 10) * .6 + t * .4;
  const along = (p, f) => { const n = p.length / 2 - 1, i = Math.min(n - 1, Math.floor(clamp(f) * n)), k = clamp(f) * n - i; return [p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * k, p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * k]; };
  const load = async (src) => { const i = new Image(); i.src = src; if (i.decode) await i.decode(); else await new Promise((ok, no) => { i.onload = ok; i.onerror = no; }); return i; };
  let art; const getArt = () => art || (art = Promise.all([load('/icons/logo.webp'), load('/icons/stroke.png')]).catch((e) => { art = null; throw e; }));

  // stroke.png says how far along the pen stroke each dot of the logo sits: red (with blue for the fine steps) is how far, green is heart or letters.
  // A dot appears as the pen reaches it, glowing, then cools to its own colour.
  const VERT = 'attribute vec2 a; varying vec2 v; void main() { v = (vec2(a.x, -a.y) * ' + WIDE.toFixed(1) + ' + 1.) / 2.; gl_Position = vec4(a, 0., 1.); }';
  const FRAG = `precision highp float; varying vec2 v; uniform sampler2D logo, path; uniform vec2 far; uniform vec3 pen[3];
void main() {
  vec4 c = vec4(0.);
  if (v.x > 0. && v.x < 1. && v.y > 0. && v.y < 1.) {
    vec4 l = texture2D(logo, v); vec3 p = texture2D(path, v).rgb; float age = (mix(far.x, far.y, step(.5, p.g)) - p.r - p.b / 255.) / .3, hot = pow(1. - clamp(age, 0., 1.), 1.5);
    vec3 own = l.rgb / max(l.a, .004), glow = mix(mix(vec3(.93, .24, .08), vec3(1., .73, .26), smoothstep(.15, .6, hot)), vec3(1., .97, .88), smoothstep(.6, 1., hot));
    c = vec4(mix(own, glow, smoothstep(0., .55, hot)), 1.) * l.a * smoothstep(0., .09, age);
  }
  for (int i = 0; i < 3; i++) { vec2 d = v - pen[i].xy; float q = dot(d, d); c.rgb += pen[i].z * (vec3(1., .82, .5) * .62 * exp(-q * 1500.) + vec3(1., .42, .1) * .2 * exp(-q * 230.)); }
  gl_FragColor = c;
}`;
  function brush(cv, [logo, path]) {
    const gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }); if (!gl) return null;
    const pr = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s); }
    gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null; gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    [[logo, true, gl.LINEAR], [path, false, gl.NEAREST]].forEach(([img, pre, how], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, pre ? gl.BROWSER_DEFAULT_WEBGL : gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, how], [gl.TEXTURE_MAG_FILTER, how], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x); });
    const u = (n) => gl.getUniformLocation(pr, n), far = u('far'), pen = u('pen'); gl.uniform1i(u('logo'), 0); gl.uniform1i(u('path'), 1);
    return { draw(h, g, pens) { gl.uniform2f(far, h, g); gl.uniform3fv(pen, pens); gl.drawArrays(gl.TRIANGLES, 0, 3); }, free() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
  }

  let el = null, finish = null, over = Promise.resolve();
  function build(hello, still) {
    if (el) el.remove(); const make = (t, c) => { const e = document.createElement(t); if (c) e.className = c; return e; };
    el = make('div'); el.id = 'splash'; el.setAttribute('aria-hidden', 'true'); const mid = make('div', 'mid'), mark = make('div', 'mark'), beat = make('div', 'beat'), img = make('img'), name = make('p', 'name'), word = make('span');
    img.src = '/icons/logo.webp'; img.alt = ''; word.textContent = 'My Grill Friend'; name.append(word); beat.append(img); mark.append(beat); mid.append(mark, name, make('p', 'hello')); el.append(make('div', 'back'), mid); if (still) el.classList.add('still', 'drawn', 'named');
    greet(hello); root.classList.add('opening'); (document.body || root).append(el); return { beat };
  }
  // Someone's name can turn up part way through, once the server knows who it is.
  const greet = (text) => { const p = el && el.querySelector('.hello'); if (p && text) { p.textContent = text; p.classList.add('on'); } };
  // Still waiting on the server: the heart keeps beating, slowly.
  const wait = (mine, ms) => { if (!calm) setTimeout(() => { if (el === mine) mine.classList.add('wait'); }, ms); };
  // Reading the app's code would make the drawing stutter, so that's let through first. It never waits long.
  const ready = () => new Promise((ok) => { if (document.readyState !== 'loading') return ok(); setTimeout(ok, 450); document.addEventListener('DOMContentLoaded', () => requestAnimationFrame(ok), { once: true }); });
  const BEAT = .92, END = 1.42, FLY = 560;
  // Plays it from the start. `over` settles when it has finished, or as soon as someone taps.
  function play(hello) {
    const { beat } = build(hello, calm), mine = el; let ended = false, raf = 0, b = null, cv = null;
    over = new Promise((ok) => { finish = () => { if (ended) return; ended = true; clearTimeout(limit); cancelAnimationFrame(raf); mine.classList.add('drawn', 'named'); swap(); wait(mine, 900); ok(); }; });
    // The picture sits under the drawing for a moment before the drawing goes, so there's never a frame with neither.
    const swap = () => { if (!cv) return; const c = cv, x = b, img = beat.querySelector('img'), off = () => requestAnimationFrame(() => requestAnimationFrame(() => { c.remove(); x.free(); })); (img.decode ? img.decode() : Promise.resolve()).then(off, off); };
    const limit = setTimeout(() => finish(), 4500);
    if (document.hidden) { finish(); return over; } mine.addEventListener('pointerdown', () => finish()); if (calm) { setTimeout(() => finish(), 600); return over; }
    const plain = () => { if (!ended) { mine.classList.add('drawn', 'soft', 'named'); setTimeout(() => finish(), 800); } };      // no graphics chip to draw with: the logo fades in instead
    Promise.all([getArt(), ready()]).then(([a]) => {
      if (ended) return; const c = document.createElement('canvas'); c.width = c.height = Math.round(beat.offsetWidth * WIDE * Math.min(3, devicePixelRatio || 1)); b = brush(c, a); if (!b) return plain(); cv = c; b.draw(-1, -1, new Float32Array(9)); beat.append(cv);
      let T = 0, last = 0; const pens = new Float32Array(9);
      const step = (now) => {
        raf = requestAnimationFrame(step); if (last) T += Math.min(.05, (now - last) / 1000); last = now; const hs = span(T, 0, .78), h = ease(hs), gs = span(T, .36, .98), g = ease(gs); pens.fill(0);
        const at = (i, p, f, s) => { const [x, y] = along(p, f); pens[i * 3] = x / 512; pens[i * 3 + 1] = y / 512; pens[i * 3 + 2] = Math.min(1, s * 12, (1 - s) * 8); }; if (hs > 0 && hs < 1) at(0, HEART, h, hs); let k = 1; if (gs > 0 && gs < 1) GF.forEach(([p, a, z]) => { if (k < 3 && g >= a && g < z) at(k++, p, (g - a) / (z - a), gs); });
        b.draw(h + span(T, .78, 1.1) * .32, g + span(T, .98, 1.3) * .32, pens); if (T > .62) mine.classList.add('named'); if (T > BEAT) mine.classList.add('hit'); if (T >= END) finish();
      };
      raf = requestAnimationFrame(step);
    }).catch(plain); return over;
  }
  // The same logo travels to wherever it belongs on the page, so it is never on screen twice.
  const fly = (e, from, to, ms) => e.animate([{ transform: 'none' }, { transform: 'translate(' + (to.left + to.width / 2 - from.left - from.width / 2) + 'px,' + (to.top + to.height / 2 - from.top - from.height / 2) + 'px) scale(' + to.width / from.width + ')' }], { duration: ms, easing: 'cubic-bezier(.5,0,.1,1)', fill: 'forwards' }).finished.catch(() => {});
  async function land(target) {
    const e = el; if (!e) return; const t = typeof target === 'function' ? target() : target, to = t && t.offsetParent !== null ? t.getBoundingClientRect() : null, mark = e.querySelector('.mark'), from = mark.getBoundingClientRect(); el = null; finish = null; api.landing = true;
    // Caught mid-beat, it settles instead of jumping.
    const beat = e.querySelector('.beat'), was = getComputedStyle(beat).transform; if (!calm && was !== 'none' && beat.animate) beat.animate([{ transform: was }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    // On the front page the name goes with it, down to the heading.
    const name = e.querySelector('.name'), head = to && document.querySelector('.join > h1.brandname'), range = document.createRange(); let hbox = null; if (head && !calm) { range.selectNodeContents(head); hbox = range.getBoundingClientRect(); } const nbox = name.getBoundingClientRect(); if (hbox) e.classList.add('carry');
    e.classList.add('off'); root.classList.add('landing'); root.classList.remove('opening');
    if (to && to.width && !calm && mark.animate) { if (hbox) fly(name, nbox, hbox, FLY); await Promise.race([fly(mark, from, to, FLY), new Promise((ok) => setTimeout(ok, 1200))]); } else { e.classList.add('gone'); await new Promise((ok) => setTimeout(ok, calm ? 60 : 300)); }
    root.classList.remove('landing'); e.remove(); api.landing = false; if (api.after) api.after();
  }
  const api = window.Opening = { play, land, mem, greet, landing: false, after: null, get on() { return !!el; }, get over() { return over; }, drop() { if (el) el.remove(); el = null; root.classList.remove('opening', 'landing'); } };
  getArt().catch(() => {});
})();
