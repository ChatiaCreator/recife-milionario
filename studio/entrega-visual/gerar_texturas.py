import numpy as np
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import json, hashlib
P=Path(__file__).resolve().parents[1]; D=P/'img/textures'; D.mkdir(parents=True,exist_ok=True); N=1024
rng=np.random.default_rng(43286)
y,x=np.mgrid[0:N,0:N].astype(np.float32)/N

def periodic_noise(scales):
    a=np.zeros((N,N),np.float32)
    for sig,amp in scales:
        b=gaussian_filter(rng.normal(size=a.shape).astype(np.float32),sig,mode='wrap'); a+=amp*b/(b.std()+1e-6)
    return a
noise=periodic_noise([(2,.36),(12,.45),(45,.19)])
fine=periodic_noise([(.6,.6),(3,.4)])
def rgb(c):return np.array(c,dtype=np.float32)
def blend(a,b,t):return rgb(a)+(rgb(b)-rgb(a))*np.clip(t,0,1)[...,None]
def norm(a): return np.clip(a,0,1)
def grid(nx,ny,shift=True):
    row=np.floor(y*ny).astype(int); u=x*nx+(row%2)*.5 if shift else x*nx; col=np.floor(u).astype(int)%nx
    fx=u%1;fy=(y*ny)%1; edge=np.minimum(np.minimum(fx,1-fx),np.minimum(fy,1-fy)); v=rng.uniform(-1,1,(ny,nx))[row,col];return edge,v,fx,fy
records=[]; previews=[]
def save(name,label,color,h,r,repeat,metal=0,amp=2):
    # Smooth only the wrap transition of the irregular stones, preserving the interior.
    if name=='calcada-portuguesa':
        for a in (color,h):
            for axis in (0,1):
                b=np.swapaxes(a,0,axis); mid=(b[0]+b[-1])/2
                for j in range(5):
                    w=(1-j/5)**2; b[j]=b[j]*(1-w)+mid*w; b[-1-j]=b[-1-j]*(1-w)+mid*w
    color=np.clip(color,0,255).astype('uint8'); h=norm(h).astype('float32'); r=norm(r+0*h)
    dx=(np.roll(h,-1,axis=1)-np.roll(h,1,axis=1))*amp;dy=(np.roll(h,-1,axis=0)-np.roll(h,1,axis=0))*amp
    normal=np.stack([-dx,dy,np.ones_like(h)],axis=-1);normal/=np.linalg.norm(normal,axis=-1,keepdims=True);normal=np.uint8(np.clip((normal*.5+.5)*255,0,255))
    paths={}
    for kind,arr in [('basecolor',color),('normal',normal),('roughness',np.uint8(r*255))]:
        f=D/f'{name}-{kind}.webp'; Image.fromarray(arr).save(f, 'WEBP',lossless=kind!='basecolor',quality=87,method=4); paths[kind]=str(f.relative_to(P)); assert Image.open(f).size==(N,N)
    # Compare edge transition against adjacent pixels, not equality (periodic sampled tile).
    a=color.astype(float); seam=np.mean([np.abs(a[:,0]-a[:,-1]).mean(),np.abs(a[0]-a[-1]).mean()]); local=np.mean([np.abs(np.diff(a,axis=0)).mean(),np.abs(np.diff(a,axis=1)).mean()]);
    records.append(dict(id=name,label=label,dimensions=[N,N],files=paths,repeat=repeat,metalness=metal,source='Original procedural texture; generated with NumPy/Pillow, seed 43286',seam_mean_rgb=round(float(seam),2),local_mean_rgb=round(float(local),2),in_game_verified=False))
    previews.append((label,Image.fromarray(color)))
# water periodic wave fields, shallow tropical blue; no baked highlights stronger than runtime.
w=np.sin(2*np.pi*(3*x+5*y)+.4*np.sin(2*np.pi*2*y))+.45*np.sin(2*np.pi*(8*x-4*y))+.3*np.sin(2*np.pi*(13*x+7*y)); h=norm(.5+.17*w+.025*noise); c=blend((15,91,132),(52,161,174),h);save('agua-capibaribe','Água do Capibaribe',c,h,.24+.06*h,[3,3],amp=5)
# cobbles using periodic nearest seeds, natural irregular rows.
pts=np.array([( (i+.5+rng.uniform(-.22,.22))/14%1,(j+.5+rng.uniform(-.23,.23))/14%1) for j in range(14) for i in range(14)])
d,idx=cKDTree(pts,boxsize=1).query(np.stack([x,y],-1),k=2); gap=(d[:,:,1]-d[:,:,0])*14; h=norm((gap-.035)/.14); colors=rng.uniform(-1,1,len(pts))[idx[:,:,0]]; c=blend((78,82,79),(210,201,178),h);c+=((colors*16+noise*5+fine*2)*h)[...,None];save('calcada-portuguesa','Calçada portuguesa',c,h,.88-.1*h,[4,4],amp=2.2)
# street paving
for name,label,nx,ny,base,mortar,rep in [('rua','Pavimento de rua',8,12,(117,129,137),(61,73,80),[4,4]),('tijolo-colonial','Tijolo colonial',6,12,(184,88,54),(131,111,89),[3,3]),('pedra-ponte','Pedra das pontes',5,7,(188,155,109),(100,90,76),[3,3])]:
    edge,v,fx,fy=grid(nx,ny); h=norm((edge-.021)/.065); h=norm(h*(.96+.025*noise));c=blend(mortar,base,h);c+=((v*13+noise*6+fine*2)*h)[...,None];save(name,label,c,h,.89-.12*h,rep,amp=2)
# grass stylized fine blade field, all frequencies integer
blades=np.sin(2*np.pi*(67*x+21*y)+.8*np.sin(2*np.pi*8*y))*np.sin(2*np.pi*(29*x-83*y)); h=norm(.5+.15*noise+.13*blades+.06*fine);c=blend((40,99,39),(127,177,58),h);save('grama-tropical','Grama tropical',c,h,.92,[5,5],amp=1.7)
# blue and gold ceramic regional geometry repeated 4x4, symmetric petal star
edge,v,fx,fy=grid(4,4,False);u=fx-.5; vv=fy-.5; rad=np.hypot(u,vv); ang=np.arctan2(vv,u); petal=(rad<(.18+.12*np.cos(4*ang))) | ((rad>.36)&(rad<.40)); border=(np.abs(u)>.435)|(np.abs(vv)>.435); gold=(rad<.064)|((rad>.27)&(rad<.295)&(np.cos(4*ang)>.1));c=np.broadcast_to(rgb((245,231,197)),(N,N,3)).copy();c[petal|border]=rgb((25,88,145));c[gold]=rgb((208,151,39));h=norm((edge-.015)/.04);c=blend((151,139,116),c,h)+noise[...,None]*1.4;save('azulejo-regional','Azulejo regional',c,h,.36+.08*(1-h),[2,2],amp=1.1)
# wood boards: long vertical grain with gentle periodic distortion
edge,v,fx,fy=grid(6,2,True); grain=np.sin(2*np.pi*(42*x)+1.5*np.sin(2*np.pi*(2*y+3*x))+.3*np.sin(2*np.pi*7*y))+.33*np.sin(2*np.pi*(99*x+2*y));h=norm((edge-.012)/.045)*(.95+.025*grain);c=blend((80,45,24),(171,107,50),h);c+=((grain*9+v*15+noise*2)*h)[...,None];save('madeira','Madeira',c,h,.68+.12*(1-h),[2,2],amp=1.7)
# 2x2 repeats per sample to inspect seamless appearance
sheet=Image.new('RGB',(1200,760),'#08243d'); draw=ImageDraw.Draw(sheet); font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17); title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',26);draw.text((20,15),'RECIFE MILIONÁRIO  |  TEXTURAS M5 · TESTE 2×2',font=title,fill='#ffe18a')
for i,(label,im) in enumerate(previews):
    a=im.resize((135,135)); xx=15+(i%4)*298; yy=60+(i//4)*345
    for k in range(4):sheet.paste(a,(xx+(k%2)*135,yy+(k//2)*135))
    draw.text((xx,yy+280),label,font=font,fill='white')
sheet.save(P/'studio/previa-texturas.jpg',quality=90)
(P/'studio/manifesto-texturas.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
print('maps',len(list(D.glob('*.webp'))),'bytes',sum(f.stat().st_size for f in D.glob('*')));print([(r['id'],r['seam_mean_rgb'],r['local_mean_rgb']) for r in records])
