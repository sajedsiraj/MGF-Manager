// The end-credits thank you: a film credits roll, a held "Thank you.", then a fireworks show. Uses the drawing tools in art.js.
const FPS = 60, V = 240, HOLD = 2.3, R1 = 1.2, R2 = 1.6, W = 1080, H = 1920;
const ROLL = []; let yy = 0;
const add = (s, size, o = {}) => { yy += o.gap ?? size*1.32; ROLL.push({ s, size, y: yy, col: o.col || CREAM, f: o.f || 'Fig', x: o.x ?? 540, al: o.al || 'center' }); };
const pair = (a, b) => { add(a, 42, { gap: 92, x: 516, al: 'right', col: GOLD }); add(b, 42, { gap: 0, x: 564, al: 'left' }); };
const verse = (gap, ...l) => l.forEach((s, i) => add(s, 64, { gap: i ? 88 : gap }));
add('My Grill Friend presents', 46, { gap: 740, col: GOLD }); add('2026', 300, { f: 'Shrik', gap: 270 }); add('starring', 46, { gap: 110, col: GOLD }); add('You', 190, { f: 'Shrik', gap: 180 });
add('The cast', 92, { f: 'Shrik', gap: 660 }); yy += 24;
pair('The regular', 'You'); pair('The first-timer', 'Also you, once'); pair('The late-night order', 'You again'); pair('The “trust me” friend', 'Still you'); pair('The one who shared', 'Yet to be found');
add('Supporting cast', 92, { f: 'Shrik', gap: 270 }); yy += 24;
['The Wings', 'The Americana Burger', 'The Big Smoke Philly', 'The Loaded Mac', 'The Spicy Tandoori Pizza', 'The Thickshakes', 'And far too many chips'].forEach((s) => add(s, 52, { gap: 84 }));
add('But really.', 120, { f: 'Shrik', gap: 420, col: GOLD });
verse(230, 'You could have eaten', 'anywhere this year.', 'You came to us.');
verse(210, 'You waited on the busy nights,', 'and you were kind about it.');
verse(210, 'You told your friends.', 'You brought your family.');
verse(210, 'You gave us a reason', 'to light the grill every night.');
verse(210, 'None of this happens', 'without you.');
verse(210, 'We don’t say it enough,', 'so from all of us');
add('Thank you.', 158, { f: 'Shrik', gap: 620 });
const DIST = yy - 1010, STOP = HOLD + DIST/V + (R1+R2)/2, SHOW = STOP + 2.3, CARD = SHOW + 5.6, END = CARD + 7.2;
const scroll = (t) => { t -= HOLD; const c = DIST/V - (R1+R2)/2; if (t <= 0) return 0; if (t < R1) return V*t*t/(2*R1); if (t < R1+c) return V*(t-R1/2); const u = Math.min(R2, t-R1-c); return V*(R1/2+c+u-u*u/(2*R2)); };
// The show: [time after SHOW, x, y, size, kind]
const SKY = [[.75,540,640,620,0],[1.5,240,480,430,1],[1.8,850,560,430,0],[2.4,560,980,520,2],[2.9,200,900,360,0],[3.15,880,980,380,1],[3.6,540,430,560,2],[4.1,260,620,420,0],[4.3,830,700,440,1],[4.6,180,1180,330,0],[4.75,900,1230,340,0],[5.0,540,760,700,0],[5.15,300,380,380,1],[5.3,800,360,380,2],
  [6.5,170,330,300,1],[7.0,920,300,310,0],[7.7,140,900,240,0],[8.2,950,880,240,1],[8.9,200,260,300,2],[9.5,890,270,320,1],[10.3,130,820,240,0],[10.9,930,860,250,2]];
window.CUES = { HOLD, STOP, SHOW, CARD, END, SKY }; CUE.end = END;
function shell(b, i, t) { const [at, X, Y, R, kind] = b, age = t-SHOW-at; const r = rnd(900+i), cols = [COLS, GG, [RED, [255,90,60], GOLD]][(i*2+kind)%3];
  if (age < 0 && age > -.75) { const p = 1+age/.75, e = 1-(1-p)**2, sx = X+(r()-.5)*180, at2 = (q) => [sx+(X-sx)*q, H+40+(Y-H-40)*q], A = at2(e), B = at2(Math.max(0,e-.07)); x.save(); x.globalCompositeOperation = 'lighter'; const g = x.createLinearGradient(...B,...A); g.addColorStop(0,'rgba(222,60,20,0)'); g.addColorStop(1,'rgba(255,225,160,.9)'); x.strokeStyle = g; x.lineWidth = 6; x.lineCap = 'round'; x.beginPath(); x.moveTo(...B); x.lineTo(...A); x.stroke(); x.restore(); return; }
  const L = kind === 1 ? 3 : 2.3; if (age < 0 || age > L) return; x.save(); x.globalCompositeOperation = 'lighter'; x.lineCap = 'round';
  if (age < .5) { const a = (1-age/.5)**2, g = x.createRadialGradient(X,Y,0,X,Y,R*1.7); g.addColorStop(0,`rgba(255,205,120,${.55*a})`); g.addColorStop(.4,`rgba(222,70,20,${.2*a})`); g.addColorStop(1,'rgba(222,42,20,0)'); x.fillStyle = g; x.fillRect(0,0,W,H); }
  const n = kind === 2 ? 130 : 170, k = kind === 1 ? 1.9 : 2.8, tr = kind === 1 ? .42 : .2;
  for (let j = 0; j < n; j++) { const a = r()*6.2832, inner = kind === 2 && j%3 === 0, v = kind === 2 ? (inner ? .42+r()*.05 : .94+r()*.06) : .2+.8*Math.sqrt(r()), life = L*(.6+r()*.4), w = 2+r()*3.4, tw = r()*9, col = kind === 1 ? GG[j%2] : cols[inner ? 0 : j%cols.length], q = age/life; if (q >= 1) continue;
    const at2 = (s) => { s = Math.max(0,s); const d = R*v*(1-Math.exp(-k*s)); return [X+Math.cos(a)*d, Y+Math.sin(a)*d+R*(kind === 1 ? .15 : .1)*s*s]; };
    const al = (1-q)**1.1*(q > .5 ? .55+.45*Math.sin(age*40+tw) : 1); x.strokeStyle = rgb(mix([255,242,212],col,cl(q*3.4)),al); x.lineWidth = w; x.beginPath(); const P = [0,.5,1].map((m) => at2(age-tr*(1-m))); x.moveTo(...P[0]); x.quadraticCurveTo(P[1][0]*2-(P[0][0]+P[2][0])/2,P[1][1]*2-(P[0][1]+P[2][1])/2,...P[2]); x.stroke(); } x.restore(); }
window.credits = (t) => { size(W,H); coals(W,H,.75+.15*Math.sin(t*1.6)); embers(W,H,t+20,60);
  const s = Math.round(scroll(t)*2)/2;
  if (t < SHOW+1.2) for (const l of ROLL) { const Y = l.y-s; if (Y < -40 || Y > H+260) continue; const last = l.s === 'Thank you.'; const edge = Math.min(cl((Y-150)/170),cl((H-120-Y)/200)); const intro = l.y < 1500 ? out((t+.85-(ROLL.indexOf(l))*.32)/.6) : 1; const a = edge*intro*(1-cl((t-SHOW-(last ? .5 : 0))/.5)); if (a <= 0) continue;
    x.save(); x.globalAlpha = a; x.font = font(l.size,l.f); x.textAlign = l.al; let col = l.col; if (last) { const g = cl((t-STOP+.6)/.9); x.shadowColor = `rgba(255,110,20,${.75*g})`; x.shadowBlur = 70; } x.fillStyle = rgb(col); x.fillText(l.s,l.x,Y); x.restore(); }
  SKY.forEach((b,i) => shell(b,i,t));
  if (t > CARD) { const a = t-CARD, b = a-.25, k = b > 0 && b < 1 ? 1+.09*Math.exp(-b*7)*Math.sin(b*16)+.05*Math.exp(-((b-.42)**2)/.005) : 1; x.save(); x.globalAlpha = cl(a/.3); mark(540,640,840,1,k*(1+.12*(1-out(a/.6)))); x.restore();
    hot('Happy New Year,',540,1150,106,a-.55); hot('grill friends.',540,1282,130,a-.75); hot('With love from all of us at My Grill Friend',540,1396,44,a-1.4,{ f:'Fig', rise:24 }); hot('Open New Year’s Day, usual hours',540,1476,40,a-1.8,{ f:'Fig', rise:24, col:GOLD }); }
};
