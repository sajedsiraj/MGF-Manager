# Music, paper and fireworks for the year film. usage: sound-year.py cues.json out.wav
src=open(__file__.replace('sound-year','sound-credits')).read(); exec(src[:src.index("B=C['STOP']/8")])
D,A,Bm,Fm,G,DF,As,Em=(38,[62,66,69,74]),(37,[61,64,69,73]),(35,[59,62,66,71]),(30,[57,61,66,69]),(31,[59,62,67,71]),(42,[57,62,66,74]),(33,[61,64,69,73]),(40,[59,64,67,71])
def bar(t,d,c,v,str_=0,notes=6,mel=None,mv=.3):
    b,h=c; put(music,t,piano(b,d+1.5,v),.32); put(music,t,piano(b+12,d+1,v),.17)
    pat=(0,1,2,3,2,1,0,2)
    for k in range(notes): put(music,t+k*d/notes+g.uniform(0,.012),piano(h[pat[k%8]],2.8,v*(.72 if k else .9)),.19,-.3+.2*pat[k%8])
    if str_:
        for m in (b+12,h[0],h[2],h[3]): put(music,t-.3,strings(m,d+.9),str_,(m%5-2)*.2)
    if mel:
        for p,m in mel: put(music,t+p*d,piano(m,3.4,.95),mv,.12)
# calendar: a music-box pulse that follows the year, and the paper itself
S=C['start']
for i in range(0,len(S)):
    gap=(S[i+1] if i+1<len(S) else S[i]+1)-S[i]; v=min(1,max(.13,(gap/.25)**.5)); w=np.arange(int(R*(.05+.16*min(1,gap/.3))))/R; L_=len(w)/R
    put(fx,S[i],f(g.normal(0,1,len(w)),900,6500)*np.sin(np.pi*np.minimum(1,w/L_)**.45)**2,.075*v,g.uniform(-.3,.3))
    if gap>.05: put(fx,S[i]+L_*.8,f(g.normal(0,1,int(R*.03)),300,2600)*np.exp(-np.arange(int(R*.03))/R*160),.10*v)
for t,c,v in ((0,D,.5),(2.55,Bm,.55),(4.7,G,.6),(6.6,As,.66),(8.6,G,.6)): bar(t,2.1,c,v,.006,6 if t<3 else 8)
for k,m in enumerate((37,49,57,61,64,69)): put(music,10.6+k*.07,piano(m,3.6,.55),.22)
w=np.arange(int(R*.9))/R; put(fx,C['LIFT']+.05,f(g.normal(0,1,len(w)),700,5000)*np.sin(np.pi*w/.9)**2,.07)
for k,m in enumerate((38,50,57,62,66,69)): put(music,C['LIFT']+.95+k*.09,piano(m,4.6,.6),.24)
# the credits
P0=C['ROLL0']; prog=[D,A,Bm,Fm,G,DF,Em,As,Bm,G,DF,As]; B=(C['STOP']-P0)/len(prog)
mel=[None,[(.5,69),(.75,73)],[(0,74),(.5,73),(.75,71)],[(0,69),(.5,73)],[(0,71),(.33,74),(.66,78)],[(0,81),(.5,78),(.75,74)],[(0,79),(.5,78),(.75,76)],[(0,76),(.5,73)],[(0,78),(.66,76)],[(0,74),(.33,76),(.66,78)],[(0,81),(.5,83),(.75,81)],[(0,79),(.33,78),(.66,76)]]
lev=[.5,.55,.6,.64,.7,.76,.78,.7,.56,.68,.82,.9]; sv=[0,.006,.011,.015,.019,.023,.024,.018,.010,.018,.028,.034]
for i,c in enumerate(prog): bar(P0+i*B,B,c,lev[i],sv[i],6 if i<4 or i==8 else 8,mel[i],.27)
for k,m in enumerate((38,50,57,62,66,69,74)): put(music,C['STOP']+k*.05,piano(m,4,.85),.27)
F=C['SHOW']+C['SKY'][0][0]; K=C['CARD']
for m in (50,57,62,66): put(music,C['STOP'],strings(m,F-C['STOP']+.4),.026)
fin=[D,G,Bm,As,G,As]; q=(K-F)/6; fm=[[(0,81),(.5,78)],[(0,79),(.5,83)],[(0,81),(.5,78)],[(0,76),(.5,78)],[(0,79),(.5,81)],[(0,83),(.5,85)]]
for i,c in enumerate(fin):
    bar(F+i*q,q,c,.95,.036,8,fm[i],.36)
    for m in (c[1][0]+12,c[1][2]+12): put(music,F+i*q-.1,strings(m,q+.5,.25),.024,(-1)**m*.4)
for t,d,c,v,s_ in ((K,2.5,D,.95,.038),(K+2.5,2.0,G,.7,.024),(K+4.5,T-K-4.5,D,.6,.018)): bar(t,d,c,v,s_,8 if t==K else 4,[(0,86 if t==K else 83 if c is G else 78)],.34)
L=int(R*3); e=np.exp(-np.linspace(0,6.5,L)); ir=[f(g.normal(0,1,L)*e,250,4000) for _ in (0,1)]
music+=.38*np.stack([fftconvolve(music[:,j],ir[j])[:n]/np.sqrt((ir[j]**2).sum()) for j in (0,1)],1)
boom=np.zeros((n,2))
for at,X,Y,Rr,kind in C['SKY']:
    t=C['SHOW']+at; pan=(X-540)/800; v=(Rr/500)*(.4 if t>K+.5 else .75); d=np.arange(int(R*1.6))/R
    put(boom,t,f(g.normal(0,1,len(d)),40,360)*np.exp(-d*5),1.6*v,pan*.5); put(boom,t,np.sin(2*np.pi*(42*d+2.4*(1-np.exp(-d*26))))*np.exp(-d*7),.45*v,pan*.3); cr=np.zeros(int(R*1.8)); k=g.integers(0,len(cr),320); cr[k]=g.normal(0,1,320); put(boom,t+.3,f(cr,2300,9500)*np.exp(-np.linspace(0,3.5,len(cr))),.38*v,pan)
rm=lambda x:np.sqrt((x**2).mean()); i=int(F*R)
music*=.15/rm(music[i:]); boom*=.085/rm(boom[i:]); fx*=.035/rm(fx[:int(11*R)])
x=music+boom+fx; k=int(R*1.8); x[-k:]*=(np.linspace(1,0,k)**1.4)[:,None]; x[:480]*=np.linspace(0,1,480)[:,None]; x=np.tanh(x*1.15); x*=.86/np.abs(x).max()
for a,b in ((0,10),(18,30),(45,60),(67,80)): print(a,b,'%.1f dB'%(20*np.log10(rm(x[a*R:b*R]))))
w=wave.open(sys.argv[2],'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype('<i2').tobytes())
