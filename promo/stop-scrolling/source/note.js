// "Stop scrolling" reel: pictures cut on the beat behind one sheet of paper that gets written on. Every frame depends only on t.
(() => { const W = 1080, H = 1920, c = document.getElementById('c'), x = c.getContext('2d'), TAU = Math.PI*2;
  const cl = (v) => Math.max(0,Math.min(1,v)), out = (v) => 1-(1-cl(v))**4, lerp = (a,b,k) => a+(b-a)*k;
  const rnd = (s) => { let a = (s*2654435761)>>>0; return () => { a = (a+0x6D2B79F5)|0; let t = Math.imul(a^(a>>>15),1|a); t = (t+Math.imul(t^(t>>>7),61|t))^t; return ((t^(t>>>14))>>>0)/4294967296; }; };
  const B = 60/126, END = 20*B;
  // [beat, picture, zoom, focus x, focus y, where the focus lands on screen x, y]
  const CUT = [[0,'v3',1.08,.55,.6,.5,.62],[1,'spread',1.0,.45,.9,.5,.85],[2,'fries',1.12,.68,.55,.56,.79],[3,'v5',1.08,.55,.5,.5,.5],[4,'dog',1.18,.66,.72,.5,.8],[5,'tray',1.2,.5,.62,.5,.76],[6,'v1',1.08,.55,.465,.5,.465],[7,'waffle',1.0,.6,.55,.5,.8],
    [8,'v4',1.08,.55,.465,.5,.465],[9,'table',1.35,.5,0,.5,0],[10,'v7',1.08,.55,.465,.5,.465],[11,'dog',1.45,.2,.37,.42,.8],[12,'v6',1.08,.55,.465,.5,.465],[13,'dessert',1.45,.56,.55,.5,.8],[14,'waffle',1.35,.57,.86,.5,.84],[15,'v2',1.08,.55,.465,.5,.465],[15.5,'spread',1.5,.2,.68,.45,.82],[16,'sign',1.5,.22,.415,.34,.155]];
  // Handwritten capitals: each letter is a few pen strokes. 'c' strokes are curved, 'l' are straight.
  const G = { S:[.6,['c',.85,.14,.5,0,.15,.16,.22,.4,.62,.54,.86,.76,.6,.98,.08,.9]], T:[.66,['l',0,.05,1,0],['l',.5,.03,.45,1]], O:[.66,['c',.55,0,.15,.18,.02,.55,.25,.95,.65,.97,.97,.6,.85,.15,.46,.02]], P:[.56,['l',.12,.03,.1,1],['c',.04,.07,.55,0,.92,.22,.62,.5,.12,.56]],
    C:[.62,['c',.92,.16,.6,0,.2,.18,.04,.55,.25,.92,.6,1,.95,.84]], R:[.6,['l',.12,.03,.1,1],['c',.04,.07,.55,0,.9,.22,.6,.48,.14,.54],['l',.38,.52,.96,1]], L:[.52,['l',.1,0,.07,.97,.9,.94]], I:[.16,['l',.55,0,.45,1]], N:[.64,['l',.06,1,.1,.02,.84,.98,.92,0]],
    G:[.68,['c',.9,.14,.55,0,.16,.2,.04,.58,.28,.95,.66,.97,.9,.74,.92,.6],['l',.52,.6,1,.57]], Y:[.6,['l',.02,0,.48,.48],['l',.98,0,.32,1.03]], U:[.62,['c',.06,0,.05,.55,.24,.94,.66,.95,.9,.6,.93,0]], B:[.58,['l',.12,.02,.1,1],['c',.05,.04,.6,0,.8,.22,.5,.44,.14,.48],['c',.14,.48,.72,.52,.95,.76,.6,.98,.05,.99]],
    E:[.54,['l',.9,.02,.12,.04,.1,.97,.94,.94],['l',.12,.5,.74,.46]], D:[.64,['l',.14,.02,.12,.98],['c',.03,.03,.6,.06,.97,.45,.65,.9,.04,.99]], '.':[.12,['l',.4,.95,.6,.98]], '!':[.2,['l',.62,-.06,.45,.7],['l',.38,.95,.44,.98]] };
  // [words, x, baseline top, cap height, starts on beat, lasts beats]
  const LINES = [['STOP',0,0,90,.1,1.35],['SCROLLING.',0,0,82,1.8,2.6],['YOUR',0,0,82,4.9,1.5],['BURGER IS',0,0,82,6.7,2.9],['GETTING',0,0,82,10.0,2.5],['COLD!!!',0,0,92,12.9,2.1]];
  const PW = 680, PH = 780, PX = (W-PW)/2, PY = 470, MX = 52, INK = [], MARK = [], WID = [];
  { const r = rnd(9); let Y = 50; LINES.forEach(([s,,,z,b0,d],li) => { let X = MX+(r()-.5)*10, P = []; const tilt = (r()-.5)*.018-.008;
      for (const ch of s) { if (ch === ' ') { X += z*.36; continue; } const [w,...st] = G[ch], an = (r()-.5)*.07, sy = 1+(r()-.5)*.07, dy = (r()-.5)*7, gw = z*w*(1+(r()-.5)*.1);
        for (const [k,...p] of st) { let q = []; for (let i = 0; i < p.length; i += 2) q.push([(p[i]+(r()-.5)*.045)*gw,(p[i+1]+(r()-.5)*.035)*z*sy]);
          const f = []; if (k === 'c') { for (let i = 0; i < q.length-1; i++) { const a = q[i-1] || q[i], b = q[i], e = q[i+1], g = q[i+2] || e; for (let j = 0; j < 9; j++) { const u = j/9; f.push([0,1].map((m) => .5*(2*b[m]+(e[m]-a[m])*u+(2*a[m]-5*b[m]+4*e[m]-g[m])*u*u+(3*b[m]-a[m]-3*e[m]+g[m])*u*u*u))); } } f.push(q[q.length-1]); }
          else for (let i = 0; i < q.length-1; i++) { const bow = (r()-.5)*.05*z; for (let j = 0; j < 9; j++) { const u = j/9, n = Math.sin(u*Math.PI)*bow; f.push([lerp(q[i][0],q[i+1][0],u)+n*(Math.abs(q[i+1][1]-q[i][1]) > z*.4 ? 1 : 0),lerp(q[i][1],q[i+1][1],u)+n*(Math.abs(q[i+1][1]-q[i][1]) > z*.4 ? 0 : 1)]); } if (i === q.length-2) f.push(q[i+1]); }
          P.push(f.map(([a,b]) => { const ca = Math.cos(an), sa = Math.sin(an), A = a*ca-b*sa, Bb = a*sa+b*ca; return [X+A,Y+dy+Bb+(X-MX)*tilt]; })); }
        X += gw+z*(ch === '!' ? .13 : ch === 'I' ? .2 : .155); }
      const len = (p) => p.reduce((n,a,i) => i ? n+Math.hypot(a[0]-p[i-1][0],a[1]-p[i-1][1]) : 0,0), LL = P.map(len), tot = LL.reduce((a,b) => a+b+34,0); let at = b0*B; P.forEach((p,i) => { const du = (LL[i]+8)/tot*d*B; INK.push({ p, L:LL[i], t0:at, t1:at+du, w:12.5+r()*1.6 }); MARK.push([at,du]); at += (LL[i]+34)/tot*d*B; }); WID.push(Math.round(X-MX)); Y += z+33; }); }
  const ink = (t) => { x.lineCap = x.lineJoin = 'round'; x.globalCompositeOperation = 'multiply'; for (const s of INK) { const k = cl((t-s.t0)/(s.t1-s.t0)); if (t < s.t0) continue; let L = Math.max(.5,s.L*k); x.strokeStyle = 'rgba(150,12,20,.93)'; x.lineWidth = s.w; x.beginPath(); x.moveTo(...s.p[0]); for (let i = 1; i < s.p.length; i++) { const [a,b] = s.p[i-1], [u,v] = s.p[i], d = Math.hypot(u-a,v-b); if (d >= L) { x.lineTo(a+(u-a)*L/d,b+(v-b)*L/d); break; } x.lineTo(u,v); L -= d; } x.stroke(); } x.globalCompositeOperation = 'source-over'; };
  const IM = {}; const load = (n,s) => new Promise((ok,no) => { const i = new Image(); i.onload = () => { IM[n] = i; ok(); }; i.onerror = () => no(new Error(s)); i.src = s; });
  window.ready = Promise.all([...new Set(CUT.map((q) => q[1]))].map((n) => load(n,`img/${n}.jpg`)).concat([load('paper','img/paper.png'),load('logo','/staff-app/public/icons/logo.webp')]));
  window.FILM = 'film'; window.CUES = { END, B, cuts:CUT.map((q) => q[0]*B), marks:MARK, stamp:16*B, wid:WID };
  window.film = (t) => { let n = 0; while (n < CUT.length-1 && t >= CUT[n+1][0]*B-1e-6) n++; const [b,name,z,fx,fy,tx,ty] = CUT[n], u = t-b*B, im = IM[name], cov = Math.max(W/im.width,H/im.height), pop = 1+.05*Math.exp(-u*13)+u*.012, s = cov*z, iw = im.width*s, ih = im.height*s;
    const X = Math.min(0,Math.max(W-iw,tx*W-fx*iw)), Y = Math.min(0,Math.max(H-ih,ty*H-fy*ih)); x.setTransform(1,0,0,1,0,0); x.fillStyle = '#000'; x.fillRect(0,0,W,H); x.imageSmoothingQuality = 'high'; x.save(); x.translate(W/2,H/2); x.scale(pop,pop); x.translate(-W/2,-H/2); x.drawImage(im,X,Y,iw,ih); x.restore();
    const g = x.createRadialGradient(W/2,H*.5,H*.3,W/2,H*.5,H*.72); g.addColorStop(0,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.42)'); x.fillStyle = g; x.fillRect(0,0,W,H);
    const fl = Math.exp(-u*26)*(n ? .5 : 0); if (fl > .01) { x.fillStyle = `rgba(255,250,240,${fl})`; x.fillRect(0,0,W,H); }
    const r = rnd(n+40), st = t-16*B, k = 1+.012*Math.exp(-u*12); x.save(); x.translate(W/2,PY+PH/2); x.rotate(-.014+(r()-.5)*.016); x.scale(k,k); x.translate(-PW/2,-PH/2);
    x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 46; x.shadowOffsetX = 10; x.shadowOffsetY = 22; x.drawImage(IM.paper,0,0); x.restore(); ink(t);
    if (st > 0) { const q = out(st/.16), z2 = 190*lerp(1.7,1,q); x.globalAlpha = cl(st/.06); x.translate(PW-122,PH-116); x.rotate(.1); x.drawImage(IM.logo,-z2/2,-z2/2,z2,z2); x.globalAlpha = 1; } x.restore(); };
})();
