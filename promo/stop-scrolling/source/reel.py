# The reel: 14 pictures, 3 frames each on a loop, behind one still sheet of paper; the note gains one whole word per beat. usage: reel.py sheet out.jpg | video out.mp4
import sys,subprocess,numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as G
from hand import write
W,H,N,FPS=1080,1920,271,30; PX,PY,PW,PH=234,568,634,743
POP=[21,34,60,87,107,127,147,179]  # frame each word lands on: the 8 big hits in the sound, the last one on the drop
g=np.random.default_rng(12)
def paper():
    y,x=np.mgrid[0:PH,0:PW].astype(float); h=G(g.normal(0,1,(PH,PW)),(1.3,2.2))*3.2+G(g.normal(0,1,(PH,PW)),(2.4,4))*6+G(g.normal(0,1,(PH,PW)),10)*9; e=(np.roll(h,1,0)-h)+(np.roll(h,1,1)-h)*.6; a=.892+e*.034
    cx=PW*.502+G(g.normal(0,1,PH),5)*3.5+G(g.normal(0,1,PH),1.2)*.7; cy=PH*.503+G(g.normal(0,1,PW),7)*3+G(g.normal(0,1,PW),1.2)*.5; dx=x-cx[:,None]; dy=y-cy[None]; L=dx<0; T=dy<0
    a+=np.where(L&~T,.045,np.where(~L&~T,-.022,np.where(L&T,-.012,.0)))+G(g.normal(0,1,(PH,PW)),60)*1.2
    r=G(g.normal(0,1,PH),6)*3+1; r2=G(g.normal(0,1,PW),8)*3+.8; a+=-.20*np.exp(-((dx+1)/1.3)**2)*r.clip(.25,1.6)[:,None]+.07*np.exp(-((dx-2)/1.6)**2)-.035*np.exp(-abs(dx)/16)*~L-.11*np.exp(-((dy+.5)/1.1)**2)*r2.clip(.2,1.5)[None]+.06*np.exp(-((dy-1.8)/1.3)**2)
    d=np.minimum.reduce([x,y,PW-1-x,PH-1-y]); a-=.10*np.exp(-d/1.2); return (np.stack([a*1.02,a*1.003,a*.955],-1).clip(0,1)*255).astype('uint8')
def papers():
    base=paper(); W_=write(); print('each word, left/right/top/bottom (paper is %dx%d):'%(PW,PH),[[round(float(v)) for v in (min(q[:,0].min() for q in S),max(q[:,0].max() for q in S),min(q[:,1].min() for q in S),max(q[:,1].max() for q in S))] for S in W_]); Q=4; m=Image.new('L',(PW*Q,PH*Q)); d=ImageDraw.Draw(m); o=[base]; shade=base.mean(-1,keepdims=True)/226
    for S in W_:
        for s in S:
            for (a,b,r),(c,e,r2) in zip(s,s[1:]):
                for u in np.linspace(0,1,max(2,int(np.hypot(c-a,e-b)*1.5)),endpoint=False): X,Y,r_=(a+(c-a)*u)*Q,(b+(e-b)*u)*Q,(r+(r2-r)*u)*Q; d.ellipse((X-r_,Y-r_,X+r_,Y+r_),fill=255)
        k=np.asarray(m.resize((PW,PH),Image.LANCZOS)).astype(float)[...,None]/255; ink=np.array([104,2,10])*(.75+.25*shade); o.append((base*(1-k*.985)+ink*k*.985).clip(0,255).astype('uint8'))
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
