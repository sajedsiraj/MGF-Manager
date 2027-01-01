# The beat for the reel, made from scratch: 126 bpm, loops cleanly. usage: beat.py cues.json out.wav
import sys,json,wave,numpy as np
from scipy.signal import butter,sosfilt
C=json.load(open(sys.argv[1])); R=48000; T=C['END']; B=C['B']; n=int(R*T); g=np.random.default_rng(7)
bus={k:np.zeros((n,2)) for k in ('drum','bass','mus','fx')}; hz=lambda m:440*2**((m-69)/12); ts=lambda d:np.arange(int(R*d))/R
def f(x,lo,hi): return sosfilt(butter(2,[lo,hi] if lo and hi else (lo or hi),'band' if lo and hi else 'high' if lo else 'low',fs=R,output='sos'),x)
def put(b,t,x,v=1,pan=0):  # tails wrap round, so the reel loops without a gap
    i=(int(t*R)+np.arange(len(x)))%n; np.add.at(bus[b],(i,0),x*v*min(1,1-pan)); np.add.at(bus[b],(i,1),x*v*min(1,1+pan))
def kick(): t=ts(.34); return np.tanh(2.2*np.sin(2*np.pi*(48*t+5.2*(1-np.exp(-t*34))))*np.exp(-t*9))+f(g.normal(0,1,len(t)),2000,9000)*np.exp(-t*260)*.3
def clap(): t=ts(.26); e=sum(np.exp(-np.maximum(0,t-d)*(150 if d<.02 else 20))*(t>=d) for d in (0,.010,.021)); return f(g.normal(0,1,len(t)),900,6500)*e*.7
def hat(d): t=ts(d*3); return f(g.normal(0,1,len(t)),7500,None)*np.exp(-t/d*1.6)
def saw(h,t): return sum(np.sin(2*np.pi*h*k*t)/k for k in range(1,14) if h*k<15000)
def bass(m,d): t=ts(d); h=hz(m); return np.tanh(1.6*(np.sin(2*np.pi*h*t)+.35*f(saw(h,t),None,700)))*np.minimum(1,t*300)*np.minimum(1,(d-t)*60)
def stab(ms,d=.30): t=ts(d); s=sum(saw(hz(m)*(1+e),t) for m in ms for e in (-.004,.004)); return f(s,180,3200)*np.exp(-t*9)*np.minimum(1,t*500)/len(ms)
def chop(m,d,v):  # a voice-like 'ah' or 'eh'
    t=ts(d); h=hz(m); ph=2*np.pi*np.cumsum(h*(1-.05*np.exp(-t*40))*(1+.006*np.sin(2*np.pi*6*t)))/R; s=sum(np.sin(k*ph)/k**.8 for k in range(1,22)); F={'a':((760,90),(1250,120),(2600,200)),'e':((500,80),(1850,140),(2550,200)),'o':((470,80),(880,100),(2500,200))}[v]
    return sum(f(s,c-w,c+w)*a for (c,w),a in zip(F,(1,.8,.4)))*np.minimum(1,t*120)*np.minimum(1,(d-t)*35)
ch=[(41,[60,63,68]),(41,[60,63,68]),(37,[60,65,68]),(39,[58,63,67])]; sw=.03*B
for b in range(20):
    last=b>=16; r,c=ch[(b//4)%4] if not last else (41,[60,63,68]); put('drum',b*B,kick(),.95)
    if b%4==2 or b%4==0 and b>0: pass
    if b%2==1: put('drum',b*B,clap(),.62)
    if b%4==3: put('drum',(b+.75)*B,kick(),.5)
    put('drum',(b+.5)*B,hat(.07),.26,.15)
    for q in (.25,.75): put('drum',(b+q)*B+sw,hat(.022),.14,-.25)
    for q,d in ((.5,.36),(.75,.2)) if b%2==0 else ((0,.3),(.5,.4)): put('bass',(b+q)*B,bass(r if q!=.75 else r+12,d*B),.5)
    if b%4 in (0,3): put('mus',(b+(.0 if b%4==0 else .5))*B,stab(c),.5,.1)
    if b%4==1: put('mus',(b+.75)*B,stab(c),.38,-.2)
riff=[(0,72,.3,'a'),(.75,72,.18,'e'),(1.5,75,.3,'a'),(2.5,68,.2,'o'),(3,70,.25,'e'),(3.5,72,.35,'a')]
for bar in range(5):
    for p,m,d,v in riff if bar%2==0 else [(0,72,.3,'a'),(.75,75,.18,'e'),(1.5,77,.3,'a'),(2.25,75,.2,'e'),(3,72,.5,'o')]: put('mus',(bar*4+p)*B+(sw if p%1==.75 else 0),chop(m,d,v),.085,.12*(-1)**bar)
sc=np.ones(n); t=np.arange(n)/R; sc=1-.6*np.exp(-(t%B)*11); bus['mus']*=sc[:,None]; bus['bass']*=(1-.5*np.exp(-(t%B)*16))[:,None]
for c in C['cuts'][1:]:  # camera shutter on every picture
    for d,v in ((0,1),(.055,.6)): k=ts(.03); put('fx',c+d,f(g.normal(0,1,len(k)),1800,8000)*np.exp(-k*190),.20*v)
for a,d in C['marks']:  # the marker on paper
    k=ts(max(.03,d)); u=k/k[-1]; put('fx',a,f(g.normal(0,1,len(k)),1300,5200)*np.sin(np.pi*np.minimum(1,u*1.05))**.5*(.7+.3*np.sin(2*np.pi*31*k)),.085,-.05)
k=ts(.25); put('fx',C['stamp'],np.sin(2*np.pi*(90*k+2*(1-np.exp(-k*50))))*np.exp(-k*18)+f(g.normal(0,1,len(k)),300,2500)*np.exp(-k*60)*.5,.45)
x=bus['drum']*.42+bus['bass']*.40+bus['mus']*1.35+bus['fx']*1.2; 
for k,v in bus.items(): print(k,'%.1f dB'%(20*np.log10(np.sqrt((v**2).mean()))))
x=np.tanh(x*1.15); x*=.85/abs(x).max(); w=wave.open(sys.argv[2],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes())
