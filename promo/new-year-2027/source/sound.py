# Makes the soundtrack from scratch: grill sizzle, fireworks, sparkler, heartbeat, soft closing chord. Times match CUE in art.js.
import numpy as np, sys, wave
from scipy.signal import butter, sosfilt
R=48000; T=13.5; n=int(R*T); g=np.random.default_rng(7); L=np.zeros(n); Q=np.zeros(n)
def f(x,lo=None,hi=None):
    if lo: x=sosfilt(butter(2,lo,'high',fs=R,output='sos'),x)
    if hi: x=sosfilt(butter(2,hi,'low',fs=R,output='sos'),x)
    return x
def put(t,s,v=1,pan=0):
    i=int(max(0,t)*R); s=s[:n-i]; L[i:i+len(s)]+=s*v*np.sqrt((1-pan)/2)*1.41; Q[i:i+len(s)]+=s*v*np.sqrt((1+pan)/2)*1.41
def ts(d): return np.arange(int(R*d))/R
def crackle(d,rate,lo=1800):
    x=np.zeros(int(R*d)); k=g.integers(0,len(x),int(rate*d)); x[k]=g.normal(0,1,len(k)); return f(x,lo,9000)
def thump(d=.5,a=150,b=48):
    t=ts(d); return np.sin(2*np.pi*(b*t+(a-b)*(1-np.exp(-t*28))/28))*np.exp(-t*9)
def hiss(d,k): t=ts(d); return f(g.normal(0,1,len(t)),1500,7500)*np.exp(-t*k)*np.minimum(1,t*200)
# grill bed
for p in (-.6,.6): put(0,f(g.normal(0,1,n),2500,8000),.012,p); put(0,crackle(T,26),.16,p)
# text landing on the grill
for t,v in ((0,.8),(.75,.8),(1.5,.8),(1.72,.6),(3.05,1.1),(8.75,.9),(8.91,.7)): put(t,thump(),.42*v); put(t,hiss(.7,6),.075*v)
# year rolling over
t=ts(.5); put(4.5,f(g.normal(0,1,len(t)),500,4000)*np.sin(np.pi*t/.5)**2,.10)
# fireworks
def boom(t,v,pan):
    d=ts(1.4); put(t,f(g.normal(0,1,len(d)),45,420)*np.exp(-d*5.5),1.5*v,pan*.5); put(t,thump(.7,110,38),.5*v,pan*.3); c=crackle(1.5,170,2500); c*=np.exp(-np.linspace(0,4,len(c))); put(t+.25,c,.4*v,pan)
for a in ((4.85,.9,-.5),(5.2,.9,.5),(5.6,1,0),(5.95,.8,-.5),(8.4,.6,-.6),(8.65,.6,.6),(10.3,.28,.5),(11.2,.28,-.6),(12.1,.25,.6)): boom(*a)
# sparkler writing the logo
c=crackle(1.7,700,3000)+f(g.normal(0,1,int(R*1.7)),3500,9500)*.10; e=np.minimum(1,ts(1.7)*8)*np.minimum(1,(1.7-ts(1.7))*8); put(6.75,c*e,.30)
# heartbeat
put(8.4,thump(.4,90,50),.75); put(8.72,thump(.4,80,46),.5)
# warm closing chord
d=ts(T-8.4); env=np.minimum(1,d*1.6)*np.minimum(1,(d[-1]-d)/1.8)
for i,h in enumerate((146.83,220,293.66,369.99,440)):
    s=sum(np.sin(2*np.pi*h*k*dt*d)*a for k,a in ((1,1),(2,.28),(3,.09)) for dt in (.9985,1.0015)); put(8.4+i*.07,s[:len(d)]*env,.022,(i-2)*.25)
x=np.stack([L,Q],1); x[-int(R*.35):]*=np.linspace(1,0,int(R*.35))[:,None]; x=np.tanh(x*1.25); x*=.84/np.abs(x).max()
w=wave.open(sys.argv[1],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes())
