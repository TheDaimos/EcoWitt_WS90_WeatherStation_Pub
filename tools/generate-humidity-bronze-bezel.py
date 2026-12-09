# V3.6.17 DEV (Claude): procedural old-bronze nine-slice bezel for the humidity spectrum (embedded as WebP data URI in frontend/glass-window.js).
# Output: 384x240 RGBA at 4x, slice 72 px (18 px display), repeating middle tiles are seamless (torus noise).
import numpy as np
from PIL import Image
S=4;c=18*S;T=12*S;R0=16*S;P=60*S;Q=24*S;W=2*c+P;H=2*c+Q
rng=np.random.default_rng(7)
ys,xs=np.mgrid[0:H,0:W].astype(float)+.5
def sdf(x,y,hw,hh,r):
    qx=np.abs(x-W/2)-(hw-r);qy=np.abs(y-H/2)-(hh-r)
    return np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0)-r
dout=sdf(xs,ys,W/2-1,H/2-1,R0)
din=sdf(xs,ys,W/2-1-T,H/2-1-T,R0-T*.55)
ring=(dout<0)&(din>0)
t=np.clip((-dout)/np.maximum(1e-6,(-dout)+np.maximum(din,0)),0,1)
# torus noise on P x Q, sampled periodically
def tnoise(scale,seed):
    r=np.random.default_rng(seed).standard_normal((Q,P));F=np.fft.fft2(r);fy=np.fft.fftfreq(Q)[:,None];fx=np.fft.fftfreq(P)[None,:]
    g=np.exp(-(fx**2+fy**2)*(scale**2)*2*np.pi**2);n=np.real(np.fft.ifft2(F*g));n=(n-n.mean())/n.std();return n
def samp(n):return n[(ys.astype(int)-c)%Q,(xs.astype(int)-c)%P]
n1=samp(tnoise(10,1))*.6+samp(tnoise(3,2))*.3+samp(tnoise(1.2,3))*.15
n2=samp(tnoise(14,4));n3=samp(tnoise(6,5))
# scratches mostly along the edge direction (periodic tile)
sc=np.zeros((Q,P))
for k in range(70):
    y0=rng.uniform(0,Q);x0=rng.uniform(0,P);L=rng.uniform(8,60);a=rng.normal(0,.25);d=rng.uniform(.15,.5)
    for s in np.linspace(0,L,int(L*2)):
        xx=int(x0+s*np.cos(a))%P;yy=int(y0+s*np.sin(a))%Q;sc[yy,xx]=max(sc[yy,xx],d)
scr=samp(sc)
# profile across the ring: rounded outer lip, two grooves (Riefen), raised bead, steep inner bevel
h=np.sin(np.pi*np.clip(t,0,1))**.55
h-=.16*np.exp(-((t-.30)/.035)**2)+.16*np.exp(-((t-.62)/.03)**2)
h+=.10*np.exp(-((t-.46)/.07)**2)
h+=.012*np.sin(2*np.pi*t*22)
h+=.025*n1-.03*scr
# notches (Einkerbungen) on the outer half, one per repeating tile
inx=(xs>=c)&(xs<W-c);iny=(ys>=c)&(ys<H-c)
sx=(xs-c)%P;sy=(ys-c)%Q
notch=np.where(inx&~iny,np.exp(-((sx-P/2)/(1.6*S))**2),0)+np.where(iny&~inx,np.exp(-((sy-Q/2)/(1.6*S))**2),0)
h-=.38*notch*(t<.5)*np.clip(1-np.abs(t-.22)/.3,0,1)
h=np.where(ring,h,0)*T*.55
gy,gx=np.gradient(h)
n=np.dstack([-gx,-gy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2,keepdims=True)
Lt=np.array([-.45,-.75,.55]);Lt/=np.linalg.norm(Lt);Hv=Lt+np.array([0,0,1]);Hv/=np.linalg.norm(Hv)
Lr=np.array([.5,.7,.5]);Lr/=np.linalg.norm(Lr)
diff=np.clip(n@Lt,0,1);rim=np.clip(n@Lr,0,1);spec=np.clip(n@Hv,0,1)
base=np.array([.60,.40,.20]);dark=np.array([.27,.17,.08]);pat=np.array([.24,.30,.22])
crev=np.clip(.5-h/(T*.55),0,1)
wear=np.clip(.5+.5*n2,0,1)
alb=base*(1-.45*wear)[...,None]+dark*(.45*wear)[...,None]
alb=alb*(1-.35*(crev*np.clip(n3*.5+.6,0,1))[...,None])+pat*(.35*crev*np.clip(n3*.5+.6,0,1))[...,None]
ao=np.clip(1-.55*np.exp(-np.minimum(-dout,np.maximum(din,0))/ (2.5*S)),0,1)
gloss=np.clip(.55+.45*n2,0,1)  # greasy, uneven sheen
vert=(1.15-.35*(ys/H))[...,None]
col=alb*(.14+1.0*diff[...,None]**1.3+.10*rim[...,None])*ao[...,None]*vert+(spec**40*1.9*gloss)[...,None]*np.array([1,.88,.66])+(spec**10*.22)[...,None]*np.array([1,.8,.55])
# recess (hole) with cast shadow from the frame
dsh=sdf(xs-1.5*S,ys-3*S,W/2-1-T,H/2-1-T,R0-T*.55)
hole=din<=0
rec=np.dstack([np.full_like(h,.025),np.full_like(h,.035),np.full_like(h,.06)])*(1+.25*(ys/H))[...,None]
shadow=np.clip(1-np.exp(dsh/(3*S))*1.0,0,1)  # dsh<0 inside: near edge -> darker
rec=rec*(.25+.75*np.clip(-dsh/(5*S),0,1))[...,None]
glint=np.exp(-((din+1.2*S)/(.8*S))**2)*np.clip(-(ys-H/2)/(H/2),0,1)*.25  # faint light on the lower inner lip
rec+= glint[...,None]*np.array([.9,.7,.45])*0
col=np.where(hole[...,None],rec,col)
alpha=np.clip(.5-dout,0,1)
img=np.dstack([np.clip(col,0,1)**(1/1.08),alpha])
Image.fromarray((img*255).astype(np.uint8),'RGBA').save('/tmp/v369/bronze.png')
Image.fromarray((img*255).astype(np.uint8),'RGBA').save('/tmp/v369/bronze.webp',quality=92,method=6)
print(W,H,c)
