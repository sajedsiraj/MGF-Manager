# Music and fireworks for the credits, made from scratch. usage: sound-credits.py cues.json out.wav
import numpy as np, sys, json, wave
from scipy.signal import butter, sosfilt, fftconvolve
C=json.load(open(sys.argv[1])); R=48000; T=C['END']; n=int(R*T); g=np.random.default_rng(5)
music=np.zeros((n,2)); fx=np.zeros((n,2))
def f(x,lo=None,hi=None):
    if lo: x=sosfilt(butter(2,lo,'high',fs=R,output='sos'),x)
    if hi: x=sosfilt(butter(2,hi,'low',fs=R,output='sos'),x)
    return x
def put(b,t,s,v=1,pan=0):
    i=int(max(0,t)*R); s=s[:max(0,n-i)]; b[i:i+len(s),0]+=s*v*np.sqrt((1-pan)/2)*1.41; b[i:i+len(s),1]+=s*v*np.sqrt((1+pan)/2)*1.41
hz=lambda m:440*2**((m-69)/12)
def piano(m,d=3.5,v=1):
    t=np.arange(int(R*d))/R; h=hz(m); s=sum(np.sin(2*np.pi*h*k*np.sqrt(1+.0004*k*k)*t)*a*np.exp(-t*(.9+.55*k)*(h/300)**.35) for k,a in ((1,1),(2,.5*v),(3,.28*v),(4,.14*v),(5,.07*v)))
    return s*np.minimum(1,t*350)*np.minimum(1,(d-t)*12)*v
def strings(m,d,att=.9):
    t=np.arange(int(R*d))/R; h=hz(m); s=0
    for det in (-.0035,-.001,.0015,.004):
        ph=2*np.pi*h*(1+det)*t+.15*np.sin(2*np.pi*5.1*t+det*900); s=s+sum(np.sin(k*ph)/k**1.5 for k in range(1,7))
    return f(s,None,2600)*np.minimum(1,t/att)*np.minimum(1,(d-t)/.7)
B=C['STOP']/8; F=C['SHOW']+C['SKY'][0][0]; K=C['CARD']; q=(K-F)/2
D,A,Bm,G=(38,[62,66,69,74]),(37,[61,64,69,73]),(35,[59,62,66,71]),(31,[59,62,67,71]); As=(33,[61,64,69,73])
bars=[(i*B,B,c) for i,c in enumerate((D,A,Bm,G,D,A,G,As))]
tune=[None,None,(78,76,74),(74,76,78),(81,78,76),(76,78,73),(74,76,79),(78,76,73)]
for i,(t,d,(b,c)) in enumerate(bars):
    v=.55+.05*i; put(music,t,piano(b,d+1.5,v),.34); put(music,t,piano(b+12,d+1,v),.2)
    for k,j in enumerate((0,1,2,3,2,1)): put(music,t+k*d/6,piano(c[j],2.6,v*(.75 if k else .95)),.2,-.3+.2*j)
    if tune[i]:
        for k,m in enumerate(tune[i]): put(music,t+(0,.5,.8333)[k]*d,piano(m,3,.95),.3,.15)
    if i>=2:
        for m in (b+12,c[0],c[2],c[3]): put(music,t-.25,strings(m,d+.7),.010+.0042*(i-2),(m%5-2)*.2)
# the held thank you
t=C['STOP']
for k,m in enumerate((38,50,57,62,66,69,74)): put(music,t+k*.045,piano(m,4,.85),.26,-.3+.1*k)
for m in (50,62,69): put(music,t,strings(m,F-t+.3),.02)
# the show
for t,d,(b,c),v in ((F,q,D,1),(F+q,q,G,1),(K,1.62,D,1),(K+1.62,1.62,G,.9),(K+3.24,T-K-3.24,D,.8)):
    for m in (b,b+12): put(music,t,piano(m,d+1.5,1),.4*v)
    for m in (b+12,c[0],c[1],c[2],c[3],c[0]+12): put(music,t-.08,strings(m,d+.5,.18),.036*v,(m%5-2)*.22)
    for k in range(8 if t<K+3 else 1):
        if k*d/8<d: put(music,t+k*d/8,piano(c[k%4]+12,2.4,.9),.17*v,(-1)**k*.35)
for t,m in ((F,81),(F+q*.5,78),(F+q,79),(F+q*1.5,76),(K,78),(K+.81,81),(K+1.62,83),(K+2.43,81),(K+3.24,86)): put(music,t,piano(m,4,1),.4,.1)
# hall
L=int(R*2.6); e=np.exp(-np.linspace(0,6.5,L)); ir=[f(g.normal(0,1,L)*e,250,4200) for _ in (0,1)]
wet=np.stack([fftconvolve(music[:,j],ir[j])[:n]/np.sqrt((ir[j]**2).sum()) for j in (0,1)],1); music=music+wet*.32
# fireworks
def crackle(d,rate):
    x=np.zeros(int(R*d)); k=g.integers(0,len(x),int(rate*d)); x[k]=g.normal(0,1,len(k)); return f(x,2300,9500)*np.exp(-np.linspace(0,3.5,len(x)))
for i,(at,X,Y,Rr,kind) in enumerate(C['SKY']):
    t=C['SHOW']+at; pan=(X-540)/800; v=(Rr/500)*(.45 if t>K else .8); d=np.arange(int(R*1.6))/R
    put(fx,t,f(g.normal(0,1,len(d)),40,380)*np.exp(-d*5),1.7*v,pan*.5); put(fx,t,np.sin(2*np.pi*(42*d+2.4*(1-np.exp(-d*26))))*np.exp(-d*7),.5*v,pan*.3); put(fx,t+.3,crackle(2 if kind==1 else 1.3,260 if kind==1 else 130),.42*v,pan)
    w=np.arange(int(R*.75))/R; put(fx,t-.75,f(g.normal(0,1,len(w)),900,5000)*(w/.75)**2*np.minimum(1,(.75-w)*25),.035*v,pan)
print('music rms',np.sqrt((music**2).mean()),'fx rms',np.sqrt((fx[int(F*R):]**2).mean()),'music in show',np.sqrt((music[int(F*R):]**2).mean()))
music*=.16/np.sqrt((music[int(F*R):]**2).mean()); fx*=.12/np.sqrt((fx[int(F*R):]**2).mean())
x=music+fx; k=int(R*1.3); x[-k:]*=(np.linspace(1,0,k)**1.5)[:,None]; x[:240]*=np.linspace(0,1,240)[:,None]; x=np.tanh(x*1.1); x*=.86/np.abs(x).max()
w=wave.open(sys.argv[2],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes())
