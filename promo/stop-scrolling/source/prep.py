# Evens out the photos so they feel like one flash-lit set, and makes the sheet of paper. usage: prep.py <uploads> <stills>
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, zoom
U,V=sys.argv[1:3]
def grade(im,ex=1,wb=0,con=.18,sat=1.06):
    a=np.asarray(im.convert('RGB')).astype(float)/255; m=a.reshape(-1,3).mean(0); a=a*(1+wb*(m.mean()/m-1))*ex
    a=np.where(a>.8,.8+.2*np.tanh((a-.8)/.2),a); s=a*a*(3-2*a); a=a*(1-con)+s*con; g=a@[.3,.59,.11]; a=g[...,None]+(a-g[...,None])*sat
    return Image.fromarray((a.clip(0,1)*255).astype('uint8'))
P={'tray':('fc6925a7',1.5,.45),'dessert':('9d303ce4',1.3,.4),'table':('ea05d6dd',1.45,.15),'spread':('b1890ccb',1.06,0),'waffle':('af0c493c',1.0,.12),'fries':('8bdb87da',1.06,.08),'dog':('7705ecd2',1.04,.1),'sign':('3539f222',1.15,0)}
for n,(f,e,w) in P.items(): grade(Image.open(f'{U}/{f}-image.jpg'),e,w).save(f'img/{n}.jpg',quality=90)
for i in range(1,8): grade(Image.open(f'{V}/v{i}.png').filter(ImageFilter.UnsharpMask(3,60,2)),1.1,.15,.2,1.0).save(f'img/v{i}.jpg',quality=90)
g=np.random.default_rng(4); W,H=680,780; y,x=np.mgrid[0:H,0:W]; a=np.ones((H,W))*.955
a+=gaussian_filter(g.normal(0,1,(H,W)),40)*.9; a+=gaussian_filter(g.normal(0,1,(H,W)),.7)*.012+gaussian_filter(g.normal(0,1,(H,W)),(.6,5))*.012
def fold(d,s): return s*(np.exp(-((d-1.6)/1.8)**2)*.05-np.exp(-((d+1.6)/2.2)**2)*.11)+np.where(d>0,1,-1)*np.exp(-abs(d)/70)*.018*s
a+=fold(x-W*.507-np.sin(y/90)*1.2,1)+fold(y-H*.49-np.sin(x/110)*1.5,-1)
for k in range(5): cx,cy,t=g.random()*W,g.random()*H,g.random()*3.14; d=(x-cx)*np.sin(t)+(y-cy)*np.cos(t); l=(x-cx)*np.cos(t)-(y-cy)*np.sin(t); a+=(np.exp(-((d-1)/1.3)**2)*.02-np.exp(-((d+1)/1.5)**2)*.035)*np.exp(-(l/70)**4)
e=lambda n,s:gaussian_filter(g.normal(0,1,n),s)*s**.5*1.6
al=np.minimum.reduce([x-6-e(H,9)[:,None],W-7-x-e(H,9)[:,None],y-6-e(W,9)[None],H-7-y-e(W,9)[None]]).clip(0,1)
rgb=np.stack([a*1.0,a*.985,a*.945,al],-1).clip(0,1); Image.fromarray((rgb*255).astype('uint8'),'RGBA').save('img/paper.png')
