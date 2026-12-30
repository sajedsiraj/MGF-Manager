// Draws the New Year thank-you: video frames (frame(t)) and the still images (still(w,h)). Every frame depends only on t.
const CUE = { lines: [-0.25, 0.75, 1.5, 1.72], made: 3.0, roll: 4.55, bursts: [4.85, 5.2, 5.6, 5.95], write: 6.75, wrote: 8.35, beat: 8.4, thanks: 8.75, sub: 9.35, open: 9.8, end: 13.5 };
const c = document.getElementById('c'), x = c.getContext('2d');
const CREAM = [255,250,242], GOLD = [245,176,46], RED = [222,42,30], BG = '#0B0807';
const cl = (v) => Math.max(0, Math.min(1, v)), out = (v) => 1 - (1 - cl(v)) ** 4, inn = (v) => cl(v) ** 3, io = (v) => { v = cl(v); return v < .5 ? 4*v*v*v : 1 - (2-2*v)**3/2; };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rgb = (a, o = 1) => `rgba(${a.map(Math.round)},${o})`;
const rnd = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const HEART = [102,225,92,212,83,198,77,182,73,165,72,148,74,132,80,116,89,101,101,89,115,79,129,73,146,69,163,68,180,70,196,74,211,83,223,95,230,110,236,122,249,112,261,100,274,90,288,80,303,72,319,66,335,62,352,61,369,62,385,67,400,75,413,86,422,100,428,115,430,132,431,149,429,166,425,183,419,199,412,214,403,229,394,243,383,256,372,268,360,280,348,292,335,303,322,314,308,324,295,334,281,344,267,354,253,364,240,373,227,384,215,396,205,410,200,426,201,443,213,454,230,454,244,445,253,430,254,413];
const along = (p, f) => { const n = p.length/2-1, i = Math.min(n-1, Math.floor(cl(f)*n)), k = cl(f)*n-i; return [p[i*2]+(p[i*2+2]-p[i*2])*k, p[i*2+1]+(p[i*2+3]-p[i*2+1])*k]; };
const N = 768, off = document.createElement('canvas'); off.width = off.height = N; const ox = off.getContext('2d', { willReadFrequently: true }); let logo, path, img;
const load = (s) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = s; });
window.ready = (async () => {
  const [a, b] = await Promise.all([load('/staff-app/public/icons/logo.webp'), load('/staff-app/public/icons/path.png')]); img = a;
  const px = (i) => { ox.clearRect(0,0,N,N); ox.drawImage(i,0,0,N,N); return ox.getImageData(0,0,N,N).data; }; logo = px(a); path = px(b);
  await Promise.all([document.fonts.load('100px Shrik'), document.fonts.load('600 40px Fig')]); return [a.width, a.height];
})();

function size(w, h) { if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } x.setTransform(1,0,0,1,0,0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.fillStyle = BG; x.fillRect(0,0,w,h); }
// Glow of coals from below, stronger when `k` is up.
function coals(w, h, k) { const g = x.createRadialGradient(w/2, h*1.12, 0, w/2, h*1.12, h*.62); g.addColorStop(0, `rgba(222,60,20,${.62*k})`); g.addColorStop(.45, `rgba(170,28,12,${.26*k})`); g.addColorStop(1, 'rgba(120,10,5,0)'); x.fillStyle = g; x.fillRect(0,0,w,h); }
function embers(w, h, t, n = 80) { const r = rnd(11); x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
  for (let i = 0; i < n; i++) { const life = 3.5+r()*4, ph = r(), x0 = r()*w, sway = 20+r()*60, s = 1.5+r()*3.2, w1 = r()*6, top = .45+r()*.6, p = (t/life+ph) % 1;
    const X = x0+Math.sin(p*5+w1)*sway, Y = h*1.02-p*h*top, a = Math.min(1,p*8)*(1-p)**1.3*(.65+.35*Math.sin(t*9+w1*7)); x.strokeStyle = rgb(mix(GOLD,RED,p),a); x.lineWidth = s; x.beginPath(); x.moveTo(X,Y); x.lineTo(X-Math.cos(p*5+w1)*3,Y+s*3.2); x.stroke(); } x.restore(); }
// A firework made of sparks. `age` in seconds.
function burst(cx, cy, R, age, seed, cols, n = 120, trail = .2) { if (age < 0 || age > 2.4) return; const r = rnd(seed), k = 2.6; x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
  if (age < .35) { const g = x.createRadialGradient(cx,cy,0,cx,cy,R*.9), a = (1-age/.35)**2; g.addColorStop(0,`rgba(255,200,110,${.6*a})`); g.addColorStop(1,'rgba(222,42,20,0)'); x.fillStyle = g; x.fillRect(cx-R,cy-R,2*R,2*R); }
  for (let i = 0; i < n; i++) { const a = r()*6.2832, v = (i%3 ? .78+r()*.24 : .25+r()*.45), life = 1.3+r()*1, w = 2+r()*3, tw = r()*9, col = cols[i%cols.length], q = age/life; if (q >= 1) continue;
    const at = (s) => { s = Math.max(0,s); const d = R*v*(1-Math.exp(-k*s)); return [cx+Math.cos(a)*d, cy+Math.sin(a)*d+R*.16*s*s]; }, A = at(age), B = at(age-trail), al = (1-q)**1.2*(q > .5 ? .55+.45*Math.sin(age*38+tw) : 1);
    x.strokeStyle = rgb(mix([255,240,205],col,cl(q*3.2)),al); x.lineWidth = w; x.beginPath(); x.moveTo(...B); x.lineTo(...A); x.stroke(); } x.restore(); }
const font = (s, f = 'Shrik') => (f === 'Shrik' ? '' : '600 ')+s+'px '+f;
// Text lands white hot, then cools to its own colour.
function hot(str, X, Y, s, age, o = {}) { if (age <= 0) return; const e = out(age/.55), cool = cl(age/.9), col = mix(mix([255,226,150],[255,120,30],cl(cool*1.8)), o.col || CREAM, cool ** 1.4); x.save(); x.font = font(s, o.f); x.textAlign = o.al || 'center'; x.globalAlpha = cl(age/.12)*(o.a ?? 1);
  x.translate(X, Y+(1-e)*(o.rise ?? s*.5)); const k = 1+(1-e)*.07; x.scale(k,k); if (cool < 1) { x.shadowColor = `rgba(255,110,20,${.95*(1-cool)})`; x.shadowBlur = 50; } x.fillStyle = rgb(col); x.fillText(str,0,0); x.restore(); }
// The logo written in fire. f from 0 to 1; box is centred on the heart itself.
function mark(cx, cy, S, f, k = 1) { const u = S/N, X = -384*u, Y = -383*u; let src = img; const fh = cl(f/.72), fg = cl((f-.38)/.5);
  if (f < 1) { const im = ox.createImageData(N,N), d = im.data; for (let i = 0; i < d.length; i += 4) { if (!logo[i+3]) continue; const g = path[i+1] > 127, age = ((g ? fg : fh)*1.0-path[i]/255)/(g ? .3 : .22); const F = g ? fg : fh; const ag = F >= 1 ? age+cl((f-(g ? .88 : .72))/.12) : age; if (ag <= 0) continue; const q = ag >= 1 ? 0 : (1-ag)**1.6; d[i] = logo[i]+(255-logo[i])*q; d[i+1] = logo[i+1]+(215-logo[i+1])*q; d[i+2] = logo[i+2]+(120-logo[i+2])*q; d[i+3] = logo[i+3]*Math.min(1,ag*14); } ox.putImageData(im,0,0); src = off; }
  x.save(); x.translate(cx,cy); x.scale(k,k); x.imageSmoothingQuality = 'high'; x.shadowColor = 'rgba(255,70,10,.45)'; x.shadowBlur = 60; x.drawImage(src,X,Y,S,S); x.shadowBlur = 0;
  if (f > 0 && fh < 1) { const p = along(HEART,fh), px = X+p[0]*1.5*u, py = Y+p[1]*1.5*u; sparkler(px,py,S*.3,f); } x.restore(); }
function sparkler(px, py, R, f) { const r = rnd(Math.floor(f*70)+500); x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round'; const g = x.createRadialGradient(px,py,0,px,py,R*.7); g.addColorStop(0,'rgba(255,225,160,1)'); g.addColorStop(.15,'rgba(255,140,40,.6)'); g.addColorStop(1,'rgba(222,42,20,0)'); x.fillStyle = g; x.fillRect(px-R,py-R,2*R,2*R);
  for (let i = 0; i < 34; i++) { const a = r()*6.283, d = R*(.2+r()*.8), l = R*(.06+r()*.2); x.strokeStyle = rgb(mix([255,240,200],GOLD,r()),.4+r()*.6); x.lineWidth = 1.5+r()*2.5; x.beginPath(); x.moveTo(px+Math.cos(a)*d,py+Math.sin(a)*d); x.lineTo(px+Math.cos(a)*(d+l),py+Math.sin(a)*(d+l)); x.stroke(); } x.restore(); }

const COLS = [GOLD, [255,120,40], RED], GG = [GOLD, [255,214,130]];
window.frame = (t) => { const w = 1080, h = 1920, C = CUE; size(w,h); coals(w,h,.8+.2*Math.sin(t*2.1)); embers(w,h,t+20);
  // 1. What they did
  if (t < C.made+.1) { const go = inn((t-C.made+.3)/.35); x.save(); x.globalAlpha = 1; x.translate(0,-go*900); ['You ordered.','You dined in.','You brought','friends.'].forEach((s,i) => { const later = cl((t-(i === 2 ? 99 : C.lines[i+1] ?? 99))/.3); hot(s,90,[720,875,1030,1185][i],134,t-C.lines[i],{ al:'left', a:(1-later*.4)*(1-go) }); }); x.restore(); }
  // 2. The year turns over
  if (t >= C.made && t < C.write) { const go = inn((t-C.write+.4)/.4), r = io((t-C.roll)/.45), a = t-C.made-.05; 
    const P = [[270,560],[830,470],[540,1330],[250,1240]]; C.bursts.forEach((b,i) => burst(P[i][0],P[i][1],[400,440,430,360][i],t-b,31+i,i%2 ? GG : COLS));
    x.save(); x.globalAlpha = 1-go; const al = 1-go;
    hot('You made our',540,770,104,a,{ a:al*(1-cl((t-C.roll)/.25)) }); hot("Here’s to",540,770,104,t-C.roll-.2,{ a:al });
    const s = 338; x.font = font(s); const W = x.measureText('2026').width, w3 = x.measureText('202').width, L = 540-W/2, Y = 1090; const pop = 1+.05*Math.exp(-Math.max(0,t-C.roll-.4)*6)*(t > C.roll+.4 ? 1 : 0);
    x.save(); x.translate(540,Y-140); x.scale(pop,pop); x.translate(-540,-(Y-140)); hot('202',L,Y,s,a-.12,{ al:'left', col:GOLD, a:al, rise:120 });
    x.beginPath(); x.rect(L+w3-40,Y-s*.8,s*1.3,s*.87); if (r > 0) x.clip(); if (r < 1) hot('6',L+w3,Y-r*s*.95,s,a-.12,{ al:'left', col:GOLD, a:al, rise:120 }); if (r > 0) hot('7',L+w3,Y+(1-r)*s*.95,s,t-C.roll,{ al:'left', col:GOLD, a:al, rise:0 }); x.restore(); x.restore(); }
  // 3. The thank you
  if (t >= C.write-.05) { const b = t-C.beat, k = b > 0 && b < .8 ? 1+.09*Math.exp(-b*7)*Math.sin(b*16) + .05*Math.exp(-((b-.42)**2)/.005) : 1; const p = cl((t-C.write)/(C.wrote-C.write));
    burst(200,420,330,t-C.beat,71,GG); burst(900,360,360,t-C.beat-.25,72,COLS); burst(860,900,260,t-C.beat-1.9,73,GG,80); burst(190,820,280,t-C.beat-2.8,74,COLS,80); burst(880,400,320,t-C.beat-3.7,75,GG,80);
    mark(540,640,840,p,k); words(1150,t); } };
function words(y, t, k = 1) { const C = CUE; hot('Thank you,',540,y,138*k,t-C.thanks); hot('grill friends.',540,y+138*k,138*k,t-C.thanks-.16); 
  hot('You made our 2026. Happy New Year',540,y+252*k,44*k,t-C.sub,{ f:'Fig', rise:24 }); hot('from all of us at My Grill Friend.',540,y+310*k,44*k,t-C.sub-.08,{ f:'Fig', rise:24 }); hot('Open New Year’s Day, usual hours',540,y+392*k,40*k,t-C.open,{ f:'Fig', rise:24, col:GOLD }); }
window.still = (w, h) => { size(w,h); const tall = h > 1500, yy = tall ? 0 : -1; coals(w,h,1); embers(w,h,23.4,60);
  const B = tall ? [[165,330,300,.5,71,GG],[925,250,300,.42,72,COLS],[955,850,190,.42,73,GG],[110,850,190,.5,74,COLS]] : [[130,210,250,.5,71,GG],[960,170,240,.42,72,COLS],[965,610,175,.42,73,GG],[115,600,170,.5,74,COLS]];
  B.forEach((b) => burst(...b,110,.42)); if (tall) { mark(540,640,840,1); words(1150,99); } else { mark(540,405,740,1); words(872,99); } };
