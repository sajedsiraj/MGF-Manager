# The reel: 14 pictures, 3 frames each on a loop, behind one still sheet of paper; the note gains one whole word per beat. usage: reel.py sheet out.jpg | video out.mp4
import sys,subprocess,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as G
W,H,N,FPS=1080,1920,271,30; PX,PY,PW,PH=234,568,634,743
POP=[18,34,51,66,82,99,117,135,152,169]  # frame each word lands on
LINES=[(['STOP'],44,48,84,262),(['SCROLLING'],56,164,74,500),(['AND','COME','GET'],28,282,72,576),(['YOUR','BURGER'],42,398,74,556),(['BEFORE',"IT'S"],30,512,72,560),(['COLD!!!'],84,624,80,400)]  # words, left, top, height, width
g=np.random.default_rng(12)
def paper():
    y,x=np.mgrid[0:PH,0:PW].astype(float); h=G(g.normal(0,1,(PH,PW)),(.8,2.2))*1.2+G(g.normal(0,1,(PH,PW)),(1.6,4))*2.2+G(g.normal(0,1,(PH,PW)),9)*5; e=(np.roll(h,1,0)-h)+(np.roll(h,1,1)-h)*.6; a=.885+e*.030
    cx=PW*.502+G(g.normal(0,1,PH),5)*3.5+G(g.normal(0,1,PH),1.2)*.7; cy=PH*.503+G(g.normal(0,1,PW),7)*3+G(g.normal(0,1,PW),1.2)*.5; dx=x-cx[:,None]; dy=y-cy[None]; L=dx<0; T=dy<0
    a+=np.where(L&~T,.045,np.where(~L&~T,-.022,np.where(L&T,-.012,.0)))+G(g.normal(0,1,(PH,PW)),60)*1.2
    r=G(g.normal(0,1,PH),6)*3+1; r2=G(g.normal(0,1,PW),8)*3+.8; a+=-.20*np.exp(-((dx+1)/1.3)**2)*r.clip(.25,1.6)[:,None]+.07*np.exp(-((dx-2)/1.6)**2)-.035*np.exp(-abs(dx)/16)*~L-.11*np.exp(-((dy+.5)/1.1)**2)*r2.clip(.2,1.5)[None]+.06*np.exp(-((dy-1.8)/1.3)**2)
    d=np.minimum.reduce([x,y,PW-1-x,PH-1-y]); a-=.10*np.exp(-d/1.2); return (np.stack([a*.995,a*.998,a*.938],-1).clip(0,1)*255).astype('uint8')
# a quick hand: (width, strokes). C = curve through points, L = straight pulls
K={'S':(.56,['C',.92,.1,.5,.0,.14,.2,.36,.44,.76,.62,.66,.92,.0,1.02]),'T':(.66,['L',-.06,.14,1.04,-.04],['L',.52,.04,.44,1.02]),'O':(.64,['C',.62,.04,.2,.12,.0,.58,.26,.98,.72,.9,.98,.42,.74,.04,.44,.08]),'P':(.56,['L',.2,.04,.24,1.04],['C',-.06,.2,.34,-.05,.94,.12,.82,.46,.2,.62]),
 'C':(.58,['C',.94,.1,.56,.0,.12,.36,.02,.78,.36,1.0,.98,.8]),'R':(.60,['L',.16,.04,.2,1.03],['C',-.08,.16,.4,-.06,.9,.14,.7,.42,.16,.58],['L',.34,.52,1.04,1.02]),'L':(.52,['L',.16,-.03,.08,.96,1.0,.88]),'I':(.20,['L',.58,.0,.42,1.0]),'N':(.66,['L',.1,1.03,.14,.0,.84,1.0,.98,-.08]),
 'G':(.66,['C',.9,.1,.48,.0,.08,.4,.08,.82,.5,1.0,.88,.8,.9,.54],['L',.46,.6,1.1,.52]),'A':(.66,['L',.0,1.03,.46,-.03,.94,1.0],['L',-.02,.68,1.02,.56]),'D':(.66,['L',.14,.0,.2,1.02],['C',-.08,.06,.56,.0,1.0,.36,.74,.84,.08,1.05]),'M':(.80,['L',.04,1.03,.16,.0,.5,.66,.86,-.06,.98,1.0]),
 'E':(.52,['L',.16,.02,.14,.96,.98,.90],['L',.02,.08,.98,.0],['L',.12,.5,.82,.42]),'Y':(.62,['L',.02,.0,.46,.5],['L',1.0,-.08,.24,1.06]),'U':(.60,['C',.06,.0,.04,.6,.3,.98,.72,.84,.94,.0],['L',.95,-.02,.96,1.0]),'B':(.56,['L',.16,.02,.18,1.0],['C',-.06,.08,.5,-.02,.82,.2,.56,.42,.18,.5],['C',.18,.48,.8,.5,.96,.78,.6,1.0,.04,1.02]),
 'F':(.52,['L',.18,.0,.12,1.04],['L',-.02,.08,1.04,-.02],['L',.14,.5,.84,.42]),"'":(.14,['L',.6,-.06,.4,.2]),'!':(.24,['L',.62,-.14,.44,.72],['L',.34,.97,.42,.99])}
def curve(q):
    o=[]
    for i in range(len(q)-1):
        a,b,c,d=q[max(0,i-1)],q[i],q[i+1],q[min(len(q)-1,i+2)]
        for u in np.linspace(0,1,14,endpoint=False): o.append(.5*(2*b+(c-a)*u+(2*a-5*b+4*c-d)*u*u+(3*b-a-3*c+d)*u**3))
    return o+[q[-1]]
def words():
    R=np.random.default_rng(5); out=[]; wid=[]
    for ws,x0,y0,z,full in LINES:
        L=[c for w in ws for c in w]; gaps=sum(z*(.15 if c!='!' else .07) for c in L)+z*.36*(len(ws)-1); fit=(full-gaps)/sum(K[c][0]*z for c in L)
        x=x0; climb=R.uniform(-.035,-.005)
        for w in ws:
            S=[]
            for ch in w:
                wd,*st=K[ch]; h=z*R.uniform(.92,1.10); gw=wd*z*R.uniform(.9,1.1)*(fit if ch not in "!'I" else min(fit,1)); lift=R.uniform(-5,5); sl=R.uniform(-.02,.11); t=R.uniform(-.05,.05)
                for k,*p in st:
                    q=[np.array([(p[i]+R.normal(0,.022))*gw,(p[i+1]+R.normal(0,.018))*h]) for i in range(0,len(p),2)]
                    if k=='C': q=curve(q)
                    else: q=sum([[a+(b-a)*u+np.array([-(b-a)[1],(b-a)[0]])*np.sin(np.pi*u)*v for u in np.linspace(0,1,12)] for a,b,v in zip(q,q[1:],R.normal(0,.022,len(q)))],[])
                    wp=R.uniform(10.6,12.2); S.append([(x+a[0]*np.cos(t)-a[1]*np.sin(t)+(h-a[1])*sl*.6,y0+lift+a[1]+a[0]*np.sin(t)+(x+a[0]-x0)*climb,wp*(1+.10*np.sin(4*j/len(q)+wd*9))) for j,a in enumerate(q)])
                x+=gw+z*(.15 if ch!='!' else .07)*R.uniform(.7,1.3)
            out.append(S); wid.append(round(max(a[0] for s in S for a in s)+7)); x+=z*.36
    return out,wid
def papers():
    base=paper(); W_,wid=words(); print('right edge of each word (must stay under %d):'%(PW-14),wid); Q=3; m=Image.new('L',(PW*Q,PH*Q)); d=ImageDraw.Draw(m); o=[base]; shade=base.mean(-1,keepdims=True)/226
    for S in W_:
        for s in S:
            for (a,b,r),(c,e,r2) in zip(s,s[1:]):
                for u in np.linspace(0,1,max(2,int(np.hypot(c-a,e-b)/1.2))): X,Y,r_=(a+(c-a)*u)*Q,(b+(e-b)*u)*Q,(r+(r2-r)*u)*Q/2; d.ellipse((X-r_,Y-r_,X+r_,Y+r_),fill=255)
        k=np.asarray(m.resize((PW,PH),Image.LANCZOS)).astype(float)[...,None]/255; ink=np.array([103,4,12])*(.75+.25*shade); o.append((base*(1-k*.985)+ink*k*.985).clip(0,255).astype('uint8'))
    return o
BG=[np.asarray(Image.open(f'img/{i:02d}.jpg')) for i in range(1,15)]; NOTE=papers()
def frame(i):
    n=0 if i<2 else (i-2)//3+1; a=BG[n%14].copy()
    if i>=PAPER: a[PY-2:PY+PH+5,PX-2:PX+PW+4]=(a[PY-2:PY+PH+5,PX-2:PX+PW+4]*.62).astype('uint8'); a[PY:PY+PH,PX:PX+PW]=NOTE[sum(i>=f for f in POP)]
    return a
PAPER=3
if sys.argv[1]=='sheet':
    T=[frame(i) for i in list(range(0,42,3))+[60,90,125,145,270]]; im=Image.new('RGB',(10*256,2*456),'gray')
    for j,a in enumerate(T[:20]): im.paste(Image.fromarray(a).resize((252,448),Image.LANCZOS),(j%10*256,j//10*456))
    im.save(sys.argv[2],quality=90); Image.fromarray(frame(270)).save(sys.argv[2].replace('.jpg','_end.jpg'),quality=92)
else:
    p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-','-c:v','libx264','-preset','medium','-crf','16','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709','-movflags','+faststart',sys.argv[2]],stdin=subprocess.PIPE)
    for i in range(N): p.stdin.write(frame(i).tobytes())
    p.stdin.close(); sys.exit(p.wait())
