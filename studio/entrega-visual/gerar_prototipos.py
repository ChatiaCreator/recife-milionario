from pathlib import Path
import math,json
import numpy as np
import trimesh as t
from PIL import Image, ImageDraw, ImageFont
from collections import defaultdict
P=Path(__file__).resolve().parents[1]; D=P/'prototipos-glb'; D.mkdir(exist_ok=True)
GOLD='#e1ad43'; NAVY='#173d59'; CREAM='#f5dfb8'; STONE='#bfa27d'; WOOD='#b46b36'; RED='#d95641'; TEAL='#2694aa'; GREEN='#57933e'; DARK='#25452c'; BLUE='#2378be'; YELLOW='#edbb36'
from PIL.ImageColor import getrgb
class Model:
 def __init__(self): self.parts=defaultdict(list)
 def add(self,m,c,xyz=(0,0,0),rot=None):
  if rot is not None:m.apply_transform(rot)
  m.apply_translation(xyz);self.parts[c].append(m);return m
 def box(self,xyz,s,c):return self.add(t.creation.box(extents=s),c,xyz)
 def cyl(self,xyz,r,h,c,n=10):return self.add(t.creation.cylinder(radius=r,height=h,sections=n),c,xyz)
 def ell(self,xyz,s,c,sub=1):
  m=t.creation.icosphere(subdivisions=sub,radius=1);m.apply_scale(s);return self.add(m,c,xyz)
 def rod(self,a,b,r,c,n=8):
  a,b=np.array(a),np.array(b);d=b-a;m=t.creation.cylinder(radius=r,height=np.linalg.norm(d),sections=n);return self.add(m,c,(a+b)/2,t.geometry.align_vectors([0,0,1],d))
 def roof(self,xyz,w,d,h,c):
  x,y,z=xyz; v=np.array([[-w/2,-d/2,0],[w/2,-d/2,0],[w/2,d/2,0],[-w/2,d/2,0],[0,-d/2,h],[0,d/2,h]]);f=[[0,4,1],[3,2,5],[0,3,5],[0,5,4],[1,4,5],[1,5,2],[0,1,2],[0,2,3]];return self.add(t.Trimesh(v,f,process=True),c,(x,y,z))
 def export(self,name):
  meshes=[]; scene=t.Scene(); allmesh=t.util.concatenate([m for l in self.parts.values() for m in l]); center=allmesh.bounds.mean(axis=0); offset=[-center[0],-center[1],-allmesh.bounds[0,2]]; rot=t.transformations.rotation_matrix(-math.pi/2,[1,0,0]);
  for c,parts in self.parts.items():
   mesh=t.util.concatenate(parts); mesh.apply_translation(offset); m=mesh.copy(); meshes.append((c,m));mesh.apply_transform(rot);rgba=list(getrgb(c))+[255];mesh.visual=t.visual.TextureVisuals(material=t.visual.material.PBRMaterial(baseColorFactor=rgba,metallicFactor=.55 if c==GOLD else 0,roughnessFactor=.44 if c in (GOLD,NAVY) else .74));scene.add_geometry(mesh,node_name='mat_'+c[1:],geom_name='mat_'+c[1:])
  f=D/(name+'.glb');f.write_bytes(scene.export(file_type='glb'));read=t.load(f,force='scene');tris=sum(len(m.faces) for m in read.geometry.values());b=read.bounds;assert abs(b[0,1])<1e-5 and np.isfinite(b).all() and tris>0
  return dict(id=name,triangles=tris,bytes=f.stat().st_size,bounds_y_up=np.round(b,4).tolist(),source='Geometria procedural original, materiais PBR sem texturas externas',status='prototipo_validado_por_reimportacao',in_game_verified=False),meshes

def window(m,x,y,z,w=.18,h=.28):
 m.box((x,y,z),(w+.04,.035,h+.04),CREAM);m.box((x,y-.022,z),(w,.035,h),NAVY);m.box((x,y-.044,z),(.018,.015,h),CREAM)
def house(m,x,y,w=.65,d=.7,h=.9,c=TEAL):
 m.box((x,y,h/2),(w,d,h),c);m.box((x,y,.075),(w+.035,d+.035,.15),STONE);m.box((x,y,h-.04),(w+.055,d+.055,.08),CREAM);m.roof((x,y,h),w+.10,d+.10,.25,RED)
 for xx in [x-w*.25,x+w*.25]:window(m,xx,y-d/2-.01,h*.68,w*.23,h*.23)
 m.box((x,y-d/2-.023,.25),(w*.28,.05,.46),NAVY)

def palm():
 m=Model(); last=(0,0,.06)
 for i in range(6):
  a=(.025*i,0,.08+i*.17);b=(.025*(i+1),0,.08+(i+1)*.17);m.rod(a,b,.075-.004*i,WOOD,8)
 for k in range(7):
  a=2*math.pi*k/7; base=np.array([.15,0,1.12]);v=np.array([math.cos(a),math.sin(a),0]);side=np.array([-math.sin(a),math.cos(a),0]);pts=[]
  for j in range(6):
   q=j/5;mid=base+v*.58*q+np.array([0,0,.26*math.sin(math.pi*q)-.18*q]); width=.115*math.sin(math.pi*q)+.015;pts.extend([mid-side*width,mid+np.array([0,0,.025]),mid+side*width])
  faces=[]
  for j in range(5):
   for i in range(2):p=j*3+i;faces.extend([[p,p+3,p+1],[p+1,p+3,p+4]])
  mesh=t.Trimesh(pts,faces,process=False); mesh=t.util.concatenate([mesh, t.Trimesh(np.array(pts)-[0,0,.003],np.array(faces)[:,::-1],process=False)]);m.add(mesh,GREEN if k%2 else '#83ad45')
 for k in range(3):a=2*math.pi*k/3;m.ell((.15+.08*math.cos(a),.08*math.sin(a),1.04),(.075,.075,.085), '#a9ab39')
 return m

def tree():
 m=Model();m.cyl((0,0,.31),.1,.62,WOOD);m.ell((0,0,.7),(.16,.16,.26),WOOD)
 for k in range(5):
  a=k*2*math.pi/5;xx=.31*math.cos(a);yy=.31*math.sin(a);m.rod((0,0,.45),(xx,yy,.78),.052,WOOD);m.ell((xx,yy,.87),(.29,.28,.27),[GREEN,'#77a94b','#438d45'][k%3],1)
 m.ell((0,0,1.03),(.32,.32,.27),'#80b04b');return m

def bench():
 m=Model()
 for xx in [-.39,.39]:
  for yy in [-.18,.18]:m.box((xx,yy,.15),(.08,.08,.3),NAVY)
  m.box((xx,.12,.34),(.075,.39,.075),NAVY);m.rod((xx,.17,.2),(xx,.21,.65),.028,NAVY);m.rod((xx,-.15,.43),(xx,.19,.43),.03,NAVY)
 for i in range(4):m.box((0,-.16+i*.105,.30),(.95,.092,.055),WOOD)
 for i,c in enumerate([RED,BLUE,YELLOW]):m.box((0,.205,.43+i*.085),(.95,.045,.074),c)
 return m

def lamp():
 m=Model();m.cyl((0,0,.035),.135,.07,NAVY,12);m.cyl((0,0,.12),.075,.10,NAVY);m.cyl((0,0,.20),.055,.055,GOLD);m.cyl((0,0,.57),.035,.72,NAVY);m.cyl((0,0,.90),.06,.05,GOLD)
 for x,z in [(0,1.13),(-.23,.98),(.23,.98)]:
  if x:m.rod((0,0,.83),(x,0,.89),.024,NAVY)
  m.cyl((x,0,z-.1),.065,.035,NAVY,6);m.cyl((x,0,z),.073,.17,'#ffe29a',6);m.cyl((x,0,z+.095),.087,.04,NAVY,6);m.ell((x,0,z+.13),(.075,.075,.06),NAVY);m.ell((x,0,z+.18),(.025,.025,.025),GOLD)
 return m

def vase():
 m=Model();m.cyl((0,0,.055),.18,.11,NAVY,16);m.ell((0,0,.23),(.24,.24,.23),CREAM,1);m.cyl((0,0,.38),.235,.055,BLUE,16);m.cyl((0,0,.418),.25,.055,GOLD,16)
 for k in range(6):
  a=k*math.pi/3;m.rod((0,0,.41),(.17*math.cos(a),.17*math.sin(a),.64),.017,GREEN);m.ell((.16*math.cos(a),.16*math.sin(a),.50),(.12,.075,.08),GREEN);xx=.17*math.cos(a);yy=.17*math.sin(a);zz=.66+.045*(k%2);m.ell((xx,yy,zz),(.09,.09,.045),RED if k%2 else YELLOW);m.ell((xx,yy,zz+.028),(.025,.025,.025),GOLD)
 return m

def boat():
 m=Model();# rounded hull with pointed bow (front -Y)
 ring=np.array([[0,-.78],[-.27,-.47],[-.34,.38],[-.22,.64],[.22,.64],[.34,.38],[.27,-.47]]);v=np.vstack([np.c_[ring*.78,np.zeros(7)],np.c_[ring,np.full(7,.24)],[0,0,0],[0,0,.24]]);faces=[]
 for i in range(7):j=(i+1)%7;faces.extend([[i,j,j+7],[i,j+7,i+7],[14,j,i],[15,i+7,j+7]])
 m.add(t.Trimesh(v,faces,process=True),BLUE);m.box((0,0,.25),(.59,1.13,.04),RED);m.box((0,.05,.28),(.49,.98,.05),WOOD)
 for xx in [-.26,.26]:
  for yy in [-.38,.38]:m.box((xx,yy,.47),(.045,.045,.42),CREAM)
  m.box((xx,.02,.40),(.045,.91,.045),GOLD)
 for yy in [-.26,0,.26]:m.box((0,yy,.34),(.41,.10,.08),WOOD)
 m.box((0,0,.7),(.64,1.02,.065),BLUE);m.box((0,-.5,.70),(.64,.05,.075),GOLD);return m

def bridge():
 m=Model(); # modular arch bridge runs along x, forward side faces -Y
 for xx in [-1.35,-.45,.45,1.35]:m.box((xx,0,.18),(.18,.65,.36),STONE)
 for xx in [-.9,0,.9]:
  for k in range(12):
   a=math.pi*k/12;b=math.pi*(k+1)/12; r1=.35;r2=.47;z=.18
   vv=[]
   for yy in [-.31,.31]:vv += [[xx+r*math.cos(q),yy,z+r*math.sin(q)] for r,q in [(r1,a),(r2,a),(r2,b),(r1,b)]]
   ff=[[0,1,2],[0,2,3],[4,6,5],[4,7,6],[0,4,5],[0,5,1],[1,5,6],[1,6,2],[2,6,7],[2,7,3],[3,7,4],[3,4,0]];m.add(t.Trimesh(vv,ff,process=True),RED)
 m.box((0,0,.67),(2.9,.64,.12),STONE);m.box((0,0,.743),(2.9,.44,.026),'#596c77')
 for yy in [-.30,.30]:
  for xx in np.linspace(-1.4,1.4,15):m.box((xx,yy,.82),(.042,.043,.16),CREAM)
  m.box((0,yy,.91),(2.9,.06,.055),RED)
 return m

def casario():
 m=Model()
 for i,c in enumerate([BLUE,YELLOW,RED,'#72a95e']):house(m,(i-1.5)*.69,0,.67,.72,.84+.10*(i%2),c)
 return m

def church():
 m=Model();m.box((0,0,.46),(.92,1.08,.92),CREAM);m.roof((0,0,.92),1.02,1.18,.3,RED);m.box((0,-.56,.49),(.91,.10,.98),CREAM);m.box((0,-.625,.28),(.27,.06,.48),NAVY);window(m,0,-.63,.68,.21,.21)
 for xx in [-.55,.55]:
  m.box((xx,-.43,.65),(.30,.36,1.3),CREAM);m.box((xx,-.43,1.03),(.34,.40,.08),GOLD);m.ell((xx,-.43,1.33),(.19,.21,.19),GOLD,1);m.rod((xx,-.43,1.47),(xx,-.43,1.62),.02,NAVY);m.rod((xx-.06,-.43,1.56),(xx+.06,-.43,1.56),.016,NAVY);window(m,xx,-.62,.89,.13,.23)
 m.rod((0,-.55,1.16),(0,-.55,1.39),.025,GOLD);m.rod((-.09,-.55,1.30),(.09,-.55,1.30),.02,GOLD)
 return m

def marco():
 m=Model();m.cyl((0,0,.045),.95,.09,STONE,32);m.cyl((0,0,.095),.90,.02,CREAM,32)
 for k in range(16):
  a=k*math.pi/8;b=a+math.pi/16;v=[[0,0,.108],[.86*math.cos(a),.86*math.sin(a),.108],[.24*math.cos(b),.24*math.sin(b),.108]];m.add(t.Trimesh(v,[[0,1,2]],process=False),GOLD if k%2 else NAVY)
 m.box((0,.57,.31),(.17,.17,.43),CREAM);m.box((0,.57,.55),(.23,.23,.075),GOLD);return m

def rooster():
 m=Model();m.cyl((0,0,.09),.37,.18,NAVY,12);m.cyl((0,0,.19),.34,.045,GOLD,12)
 for xx in [-.09,.09]:m.rod((xx,0,.21),(xx,0,.45),.037,GOLD);m.box((xx,-.05,.23),(.09,.14,.04),GOLD)
 m.ell((0,0,.61),(.23,.32,.27),BLUE,2);m.ell((0,-.20,.86),(.15,.16,.23),YELLOW,1);m.ell((0,-.25,1.02),(.16,.17,.16),RED,1)
 for j in range(3):m.ell((0,-.31+j*.11,1.15),(.055,.075,.10+.02*j),RED)
 m.ell((0,-.43,.99),(.09,.13,.055),GOLD)
 for xx in [-.14,.14]:m.ell((xx,-.29,1.06),(.027,.037,.04),CREAM);m.ell((xx*1.08,-.30,1.06),(.016,.023,.025),NAVY)
 for i,c in enumerate([RED,GOLD,TEAL,GREEN,BLUE]):
  a=(i-2)*.25;m.ell((a*.36,.28,.84+.08*math.cos(a)),(.07,.15,.31),c,1)
 for xx in [-.18,.18]:m.ell((xx,.03,.65),(.075,.22,.15),RED)
 return m
models={'coqueiro':palm,'arvore-tropical':tree,'banco':bench,'poste':lamp,'vaso':vase,'barco':boat,'ponte-mauricio':bridge,'casario':casario,'igreja':church,'marco-zero':marco,'galo':rooster}
records=[];renders=[]
for name,fn in models.items():
 r,meshes=fn().export(name);records.append(r);renders.append((name,meshes));print(name,r['triangles'],r['bytes'])
# Orthographic preview, painter's algorithm (not Three.js)
W=300; sheet=Image.new('RGB',(1200,1000),'#08243d');draw=ImageDraw.Draw(sheet);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',16);title=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',23);draw.text((20,10),'M5 | MAQUETES GLB PROVISÓRIAS · PRÉVIA ORTOGRÁFICA',fill='#ffe18a',font=title)
view=np.array([3,-5,3.4]);view=view/np.linalg.norm(view);right=np.cross([0,0,1],view);right/=np.linalg.norm(right);up=np.cross(view,right);light=np.array([-3,-4,6]);light=light/np.linalg.norm(light)
for i,(name,meshes) in enumerate(renders):
 im=Image.new('RGB',(284,280),'#e9e7dc');d=ImageDraw.Draw(im);ps=[];allp=[]
 for c,m in meshes:
  verts=m.vertices; proj=np.c_[verts@right,-verts@up];allp.append(proj);dep=verts@view;norm=m.face_normals
  for j,f in enumerate(m.faces):
   if norm[j]@view<0:continue
   sh=.66+.34*max(0,float(norm[j]@light));col=tuple(int(v*sh) for v in getrgb(c));ps.append((float(dep[f].mean()),proj[f],col))
 arr=np.concatenate(allp);lo=arr.min(0);hi=arr.max(0);s=min(254/max(hi[0]-lo[0],.01),246/max(hi[1]-lo[1],.01));mid=(hi+lo)/2
 for _,p,c in sorted(ps,key=lambda q:q[0]):d.polygon([tuple((z-mid)*s+[142,132]) for z in p],fill=c)
 x=8+(i%4)*300;y=50+(i//4)*310;sheet.paste(im,(x,y));draw.text((x,y+282),name,fill='white',font=font)
sheet.save(P/'studio/previa-prototipos.jpg',quality=90)
(P/'studio/manifesto-prototipos.json').write_text(json.dumps(records,indent=2,ensure_ascii=False))
