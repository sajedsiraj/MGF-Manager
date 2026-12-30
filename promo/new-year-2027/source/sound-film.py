# Soundtrack for the short film, made from scratch. usage: sound-film.py cues.json out.wav
src=open(__file__.replace('sound-film','sound-credits')).read(); exec(src[:src.index("B=C['STOP']/8")])
def ts(d): return np.arange(int(R*d))/R
def mallet(m,v=1): t=ts(.5); h=hz(m); return (np.sin(2*np.pi*h*t)*np.exp(-t*11)+.35*np.sin(2*np.pi*h*3.93*t)*np.exp(-t*34))*np.minimum(1,t*900)*v
def horn(m,d,att=.12,br=1500):
    t=ts(d); h=hz(m); s=0
    for det in (-.0022,.0004,.0026): ph=2*np.pi*h*(1+det)*t+.05*np.sin(2*np.pi*4.8*t+det*700)*np.minimum(1,t); s=s+sum(np.sin(k*ph)/k for k in range(1,9))
    return f(s,None,br)*np.minimum(1,t/att)*np.minimum(1,(d-t)/.35)
def timp(m,v=1): t=ts(1.6); h=hz(m); return (np.sin(2*np.pi*(h*t+.5*(1-np.exp(-t*30))))*np.exp(-t*3.2)+.5*np.sin(2*np.pi*h*1.5*t)*np.exp(-t*5)+f(g.normal(0,1,len(t)),60,700)*np.exp(-t*28)*.9)*v
def whoosh(d,lo,hi,peak=.6): t=ts(d); u=t/d; return f(g.normal(0,1,len(t)),lo,hi)*np.where(u<peak,(u/peak)**2,((1-u)/(1-peak))**1.5)
# calendar: every tick is a day, climbing a scale as the year goes by
sc=[62,64,66,69,71,74,76,78,81,83,86,88,90]; last=-1
for i,t in enumerate(C['hit']):
    if t-last<.042: continue
    gap=t-last; last=t; p=i/364*(len(sc)-1); put(fx,t,mallet(sc[int(round(p))],1),.16*min(1,.5+gap*3),np.sin(i*.9)*.4)
for k,m in enumerate((50,57,62,66)): put(music,.0+k*.05,piano(m,3,.6),.2)
for m,v in ((50,.010),(57,.012),(62,.012),(69,.010)): put(music,1.2,strings(m,4.0,2.6),v)
put(fx,C['T1'],mallet(86,1),.3); put(fx,C['T1'],mallet(74,1),.25); put(fx,C['T1']-.75,whoosh(.8,500,5000,.92),.05)
for k,m in enumerate((38,50,57,62,66)): put(music,C['T1'],piano(m,3.4,.8),.2)
for k,m in enumerate((81,86)): put(fx,C['NOTE']+.12+k*.11,mallet(m,1),.34,.1)
put(fx,C['DARK']-.1,whoosh(1.7,120,3000,.75),.11); t=ts(2.4); put(fx,C['DARK']+.1,np.sin(2*np.pi*(70*t-10*t*t/2))*np.exp(-t*1.4)*np.minimum(1,t*4),.22)
put(fx,C['DARK']+1.25,mallet(62,1),.16); put(fx,C['DARK']+1.25,mallet(74,1),.10)
# credits: a proper cinema cue
D,A,Bm,G,Em,As,DF,F_=(38,[62,66,69,74]),(37,[61,64,69,73]),(35,[59,62,66,71]),(31,[59,62,67,71]),(40,[59,64,67,71]),(33,[61,64,69,73]),(42,[57,62,66,74]),(29,[60,65,69,72])
K0=C['CARD1']; NB=2*round((C['STOP']-K0)/5.2); B=(C['STOP']-K0)/NB; loop=[D,G,Bm,A,G,DF,Em,As,G,As]
lead=[[(0,69,1)],[(0,71,.5),(.5,74,.5)],[(0,78,.66),(.66,76,.34)],[(0,73,.5),(.5,69,.5)],[(0,71,.33),(.33,74,.33),(.66,79,.34)],[(0,78,.66),(.66,74,.34)],[(0,76,.5),(.5,79,.5)],[(0,81,.66),(.66,76,.34)],[(0,83,.5),(.5,81,.25),(.75,79,.25)],[(0,76,.5),(.5,81,.5)]]
def orch(t,d,c,v,mel,tt=True,runs=8):
    b,h=c; 
    for m in (b,b+12): put(music,t-.04,strings(m,d+.5,.15),.040*v)
    for m in (h[0],h[1],h[2],h[3],h[1]+12): put(music,t-.08,strings(m,d+.6,.3),.024*v,(m%5-2)*.22)
    for m in (h[0],h[2],b+24): put(music,t,horn(m-12 if m>64 else m,d*.95),.016*v,-.2)
    put(music,t,piano(b,d+1,1),.24*v)
    for k in range(runs): put(music,t+k*d/runs,piano(h[(0,1,2,3,2,3,1,2)[k%8]]+12,1.8,.8),.085*v,(-1)**k*.35)
    for p,m,q in mel: put(music,t+p*d,horn(m-12,q*d+.12,.07,2300),.040*v,.12); put(music,t+p*d,strings(m,q*d+.25,.1),.026*v,.2)
    if tt: put(music,t,timp(b if b>34 else b+12,1),.30*v)
def soft(t,d,c,v,mel):  # under the letter: piano, a quiet bed of strings, one tune
    b,h=c; put(music,t,piano(b,d+1.5,v),.26); put(music,t,piano(b+12,d+1,v),.15)
    for k,p in enumerate((0,1,2,3,2,1)): put(music,t+k*d/6,piano(h[p],2.8,.75*v),.17,-.3+.2*p)
    for m in (b+12,h[0],h[2],h[3]): put(music,t-.3,strings(m,d+.9),.020*v,(m%5-2)*.2)
    for p,m,q_ in mel: put(music,t+p*d,piano(m,3.4,.95),.27*v,.12); put(music,t+p*d-.05,strings(m,q_*d+.5,.3),.014*v,.2)
order=[(i%8) if i<NB-2 else 8+i-(NB-2) for i in range(NB)]
for i,k in enumerate(order):
    t=K0+i*B; u=(t-K0)/(C['CRED']-K0)
    if t+B*.4<C['CRED']: soft(t,B,loop[k],.55+.5*u,lead[k] if i else [])
    else: orch(t,B,loop[k],.85+.4*(i-NB+4)/4,lead[k])
for k in range(8): put(music,C['STOP']-.8+k*.1,timp(45,.25+.09*k),.22)
S0=C['STOP']; F1=C['GO']+C['SKY'][0][0]
for m in (38,50,57,62,66,69,74,78): put(music,S0-.03,strings(m,F1-S0+.25,.05),.030); put(music,S0,horn(m if m<67 else m-12,F1-S0+.1,.04),.016)
put(music,S0,timp(38,1),.5); put(fx,F1-.62,whoosh(.62,900,6000,.9),.05)
# the last seconds of the year: a clock, then a bell as 31 turns to 1
def bell(m,v=1): t=ts(4); h=hz(m); return sum(a*np.sin(2*np.pi*h*p*t)*np.exp(-t*k) for p,a,k in ((.5,.5,.9),(1,1,1.1),(1.19,.5,1.6),(1.5,.35,2.0),(2,.6,2.2),(2.74,.3,3.4),(3.76,.18,5)))*np.minimum(1,t*600)*v
a_=.16; k1=1/((1-a_)**3+.5*a_*3*(1-a_)**2); k0=3*(1-a_)**2*k1; pt=-1; ph=0  # the clock racing, then three clear ticks
for u in np.linspace(0,1,900):
    m=(.5*u*u/a_*k0 if u<a_ else 1-(1-u)**3*k1)*660; at=C['RUN0']+u*(C['RUN1']-C['RUN0'])
    if int(m/8)!=ph and at-pt>.05: ph=int(m/8); pt=at; put(fx,at,mallet(88+int(ph%2)*3,1),.05+.06*u,.25*(-1)**ph)
for i in range(3): put(fx,C['RUN1']+i*.6,mallet((86,86,86)[i],1),.34); put(fx,C['RUN1']+i*.6,mallet(98,1),.16); put(fx,C['RUN1']+i*.6,timp(38,.8),.16+.05*i)
put(fx,C['MID']+.05,bell(74),.30); put(fx,C['MID']+.05,bell(62),.20)
for b_ in (0,1.7,3.4):  # the logo's heartbeat
    for d_,v_ in ((0,1),(.40,.6)): put(fx,C['WROTE']+b_+d_,timp(33,v_),.42 if b_==0 else .16)
wd=C['WROTE']-C['CARD']; put(fx,C['CARD'],f(g.normal(0,1,int(R*wd))*(g.random(int(R*wd))>.985)*4,2500,9500)*np.hanning(int(R*wd))**.4,.10); put(fx,C['CARD'],whoosh(wd,1500,7000,.92),.035)
K=C['WROTE']; q=(K-F1)/2
orch(F1,q,D,1.35,[(0,81,.5),(.5,78,.5)]); orch(F1+q,q,G,1.35,[(0,79,.5),(.5,83,.5)]); orch(K,1.5,D,1.45,[(0,86,1)]); orch(K+1.5,1.1,G,1.05,[(0,83,.6),(.6,81,.4)],False); orch(K+2.6,T-K-2.6,D,.9,[(0,78,1)],True,4)
L=int(R*2.8); e=np.exp(-np.linspace(0,6.5,L)); ir=[f(g.normal(0,1,L)*e,220,4500) for _ in (0,1)]
music+=.40*np.stack([fftconvolve(music[:,j],ir[j])[:n]/np.sqrt((ir[j]**2).sum()) for j in (0,1)],1); fx+=.22*np.stack([fftconvolve(fx[:,j],ir[j])[:n]/np.sqrt((ir[j]**2).sum()) for j in (0,1)],1)
boom=np.zeros((n,2))
for at,X,Y,Rr,k_ in C['SKY']:
    t=C['GO']+at; pan=(X-540)/800; v=(Rr/520)*(.45 if t>K+.4 else .8); d=ts(1.6); put(boom,t,f(g.normal(0,1,len(d)),40,360)*np.exp(-d*5),1.6*v,pan*.5); put(boom,t,np.sin(2*np.pi*(42*d+2.4*(1-np.exp(-d*26))))*np.exp(-d*7),.45*v,pan*.3); cr=np.zeros(int(R*1.8)); k=g.integers(0,len(cr),340); cr[k]=g.normal(0,1,340); put(boom,t+.3,f(cr,2300,9500)*np.exp(-np.linspace(0,3.5,len(cr))),.38*v,pan)
rm=lambda x:np.sqrt((x**2).mean()); i=int(F1*R)
music*=.15/rm(music[i:]); boom*=.075/rm(boom[i:]); fx*=.05/rm(fx[:int(5*R)])
x=music+boom+fx; k=int(R*1.3); x[-k:]*=(np.linspace(1,0,k)**1.3)[:,None]; x[:240]*=np.linspace(0,1,240)[:,None]; x=np.tanh(x*1.2); x*=.87/np.abs(x).max()
for a,b in ((0,5),(5,8),(8,int(C["CRED"])),(int(C['CRED'])+1,int(C['STOP'])),(int(C['BACK']),int(C['MID'])+1),(int(C['GO'])+1,int(T)-1)): print(a,b,'%.1f dB'%(20*np.log10(rm(x[a*R:b*R]))))
w=wave.open(sys.argv[2],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes())
