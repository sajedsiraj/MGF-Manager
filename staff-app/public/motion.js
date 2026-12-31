// How things move, shared by the front page and the managers' side.
window.Motion = (() => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, out = 'cubic-bezier(.22,.8,.24,1)';
  addEventListener('touchstart', () => {}, { passive: true });      // lets buttons react to a finger on iPhones
  const play = (el, frames, ms, more) => { if (!calm && el && el.animate) el.animate(frames, Object.assign({ duration: ms, easing: out, fill: 'backwards' }, more)); };
  // A new screen: what's on it settles into place, top first.
  const enter = (view) => { if (!calm) [...view.children].filter((e) => !e.classList.contains('savebar')).slice(0, 9).forEach((e, i) => play(e, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 340, { delay: Math.min(i, 5) * 22 })); };
  // Ticks are redrawn when tapped, so the new one is told to bounce.
  let ticked = '', at = 0; const tick = (id) => { ticked = id; at = performance.now(); };
  const pop = (id, el) => { if (id === ticked && performance.now() - at < 700) play(el, [{ transform: 'scale(.7)' }, { transform: 'scale(1.18)', offset: .45 }, { transform: 'none' }], 360, { easing: 'ease-out' }); };
  // Bars move on from where they were.
  const bars = new Map(), bar = (id, el, to) => { const from = bars.get(id); bars.set(id, to); if (from != null && from !== to) play(el, [{ width: from * 100 + '%' }, { width: to * 100 + '%' }], 520); };
  // The tab bar stays put while its highlight slides across.
  function tabs(nav, key, make, now) {
    if (nav.dataset.key !== key) { nav.dataset.key = key; nav.replaceChildren(...make()); }
    const l = [...nav.querySelectorAll('a.tab')], ul = nav.querySelector('ul'); ul.style.setProperty('--n', l.length); ul.style.setProperty('--at', Math.max(0, now)); l.forEach((a, i) => (i === now ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'))); ul.classList.toggle('none', now < 0);
  }
  // What a manager last saw, kept only while the app is open, so crossing between the two sides is instant. Fresh numbers follow straight after.
  const K = 'mgf-state', keep = (skew, s) => { try { if (s && s.kind === 'manager') sessionStorage.setItem(K, JSON.stringify([skew, s])); else sessionStorage.removeItem(K); } catch (e) {} }, kept = () => { try { return JSON.parse(sessionStorage.getItem(K)); } catch (e) { return null; } };
  // Making a date formatter is slow, so each kind is made once.
  const fmts = new Map(), date = (d, o) => { const k = JSON.stringify(o); let f = fmts.get(k); if (!f) fmts.set(k, f = new Intl.DateTimeFormat('en-AU', o)); return f.format(d); };
  const frames = (n) => new Promise((ok) => { let done = false; const end = () => { if (!done) { done = true; ok(); } }; setTimeout(end, 200); const f = () => (n-- > 0 ? requestAnimationFrame(f) : end()); f(); });
  // Pulling a sheet down: a quick flick closes it too.
  const flick = () => { let y = 0, t = 0, v = 0; return { move: (ny) => { const n = performance.now(); if (n > t) v = v * .4 + (ny - y) / (n - t) * .6; y = ny; t = n; }, start: (ny) => { y = ny; t = performance.now(); v = 0; }, get fast() { return v > .55 && performance.now() - t < 80; } }; };
  // Removing something: hold the row until it fills. A quick tap asks first, so nothing goes by accident.
  const HOLD = 750, hold = (el, go, ask) => {
    const fill = document.createElement('i'); fill.className = 'fill'; el.prepend(fill); el.classList.add('hold'); let timer = 0, x = 0, y = 0, gone = false;
    const stop = () => { clearTimeout(timer); timer = 0; el.classList.remove('holding'); };
    el.addEventListener('pointerdown', (ev) => { if (gone || ev.button) return; x = ev.clientX; y = ev.clientY; el.classList.add('holding'); clearTimeout(timer); timer = setTimeout(() => { timer = 0; gone = true; el.classList.add('held'); if (navigator.vibrate) navigator.vibrate(12); go(); }, HOLD); });
    el.addEventListener('pointermove', (ev) => { if (timer && Math.hypot(ev.clientX - x, ev.clientY - y) > 14) stop(); });
    for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => { if (timer) stop(); });
    el.addEventListener('contextmenu', (ev) => ev.preventDefault());
    el.addEventListener('click', async () => { if (gone) return; if (await ask()) { gone = true; go(); } });
    return el;
  };
  return { enter, hold, tick, pop, bar, tabs, keep, kept, date, frames, flick, slide: calm ? 0 : 280 };
})();
