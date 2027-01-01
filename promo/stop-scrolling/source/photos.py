# Crops and grades the 14 pictures into one hard-flash look. usage: photos.py <uploads> <video stills>
import sys,numpy as np
from PIL import Image,ImageFilter
from concurrent.futures import ThreadPoolExecutor
U,V=sys.argv[1:3]; W,H=1080,1920
# name, file, focus x,y in the picture, width of the picture shown (0-1), where the focus lands on screen, tilt, neutral balance
P=[('01','b1890ccb',.47,.885,.56,.5,.76,-5,.25),('03','v5',.545,.47,.92,.51,.47,0,.2),('02','7705ecd2',.70,.72,.60,.5,.80,7,.25),('04','8bdb87da',.67,.55,.46,.5,.78,-4,.25),('05','v3',.545,.47,.92,.51,.47,0,.35),
 ('06','af0c493c',.60,.80,.56,.5,.80,5,.25),('07','v1',.545,.47,.92,.51,.47,0,.35),('08','fc6925a7',.45,.60,.74,.5,.74,-6,.6),('09','ea05d6dd',.377,.675,.48,.5,.82,4,.15),('10','v7',.545,.47,.92,.51,.47,0,.3),
 ('11','7705ecd2',.2,.37,.44,.45,.17,-4,.25),('12','9d303ce4',.55,.60,.70,.5,.80,6,.5),('13','v6',.545,.47,.92,.51,.47,0,.45),('14','3539f222',.25,.42,.72,.42,.17,0,.1)]
def one(p):
    n,f,fx,fy,w,tx,ty,rot,wb=p; im=Image.open(f'{V}/{f}.png' if f[0]=='v' and len(f)==2 else f'{U}/{f}-image.jpg').convert('RGB'); s=W/(im.width*w); k=1/s
    t=np.deg2rad(rot); c,d=np.cos(t)*k,np.sin(t)*k; X,Y=tx*W,ty*H; cx,cy=fx*im.width,fy*im.height
    q=lambda x,y:(c*(x-X)+d*(y-Y)+cx,-d*(x-X)+c*(y-Y)+cy); pts=[q(x,y) for x in (0,W) for y in (0,H)]  # slide the crop back inside the picture
    lo=[min(a[i] for a in pts) for i in (0,1)]; hi=[max(a[i] for a in pts) for i in (0,1)]; sh=[]
    for i,L in enumerate(im.size): sh.append(-lo[i] if lo[i]<0 else L-hi[i] if hi[i]>L else 0); 
    ok=all(hi[i]-lo[i]<=L+1 for i,L in enumerate(im.size)); cx+=sh[0]; cy+=sh[1]
    if s<1: im=im.filter(ImageFilter.GaussianBlur(.35/s))
    im=im.transform((W,H),Image.AFFINE,(c,d,cx-c*X-d*Y,-d,c,cy+d*X-c*Y),Image.BICUBIC); im=im.filter(ImageFilter.UnsharpMask(2.2,70 if f[0]=='v' else 45,2))
    a=np.asarray(im).astype(float)/255; m=a.reshape(-1,3).mean(0); a*=1+wb*(m.mean()/m-1); g=a@[.3,.59,.11]; b0,b1=np.percentile(g,[3,98]); a=((a-b0*.9)/(b1-b0*.9)*.96).clip(0,1.15)
    a=np.where(a>.85,.85+.15*np.tanh((a-.85)/.15),a)**1.06; a=a*.42+a*a*(3-2*a)*.58; g=(a@[.3,.59,.11])[...,None]; a=g+(a-g)*{'14':.5,'03':.62}.get(n,.82 if f[0]=='v' else .9)
    if f[0]=='v' and len(f)==2:  # the old caption's last few dots stick out past the paper: cover them with the picture just below
        y,x=np.mgrid[890:960,850:900]; k=(np.minimum.reduce([(y-890)/12,(959-y)/12,(899-x)/12])).clip(0,1)[...,None]; a[890:960,850:900]=a[890:960,850:900]*(1-k)+a[965:1035,850:900]*k
    Image.fromarray((a.clip(0,1)*255).astype('uint8')).save(f'img/{n}.jpg',quality=91); return n,ok,[round(float(x)) for x in sh]
with ThreadPoolExecutor(4) as e: print(*e.map(one,P))
