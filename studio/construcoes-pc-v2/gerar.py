from pathlib import Path
import trimesh as tr, numpy as np, json, math, struct, zipfile
from PIL import Image, ImageDraw, ImageFont
ROOT=Path(__file__).parent; OUT=ROOT/'models/buildings/premium'; OUT.mkdir(parents=True,exist_ok=True)
C={'cream':'#f7e3b8','stone':'#d0b18b','dark':'#203a4c','glass':'#368ba7','shine':'#a0d9e1','tile':'#b9542b','tile2':'#d6743b','gold':'#d6ac55','green':'#4f9470','white':'#fff2d3','navy':'#174b69','wood':'#8a5135','concrete':'#9eaeb0'}
def rgba(c):
 c=C.get(c,c).lstrip('#');return [int(c[i:i+2],16) for i in (0,2,4)]+[255]
class Model:
 def __init__(self):self.parts=[]
 def add(self,m,c):
  m.visual.vertex_colors=np.tile(rgba(c),(len(m.vertices),1));self.parts.append(m);return m
 def box(self,x,y,z,w,h,d,c):return self.add(tr.creation.box(extents=[w,h,d],transform=tr.transformations.translation_matrix([x,y,z])),c)
 def rod(self,a,b,r,c,n=8):
  a=np.array(a);b=np.array(b);v=b-a; m=tr.creation.cylinder(radius=r,height=np.linalg.norm(v),sections=n,transform=tr.geometry.align_vectors([0,0,1],v));m.apply_translation((a+b)/2);return self.add(m,c)
 def arch(self,x,y,z,r,h,c,th=.035):
  self.box(x-r,y+h/2,z,th,h,.04,c);self.box(x+r,y+h/2,z,th,h,.04,c)
  pts=[(x+r*math.cos(t),y+h+r*math.sin(t),z) for t in np.linspace(0,math.pi,11)]
  for a,b in zip(pts[:-1],pts[1:]):self.rod(a,b,th*.58,c,6)
 def window(self,x,y,z,w,h,arch=False,door=False):
  self.box(x,y,z,w+.045,h+.045,.04,'cream');self.box(x,y,z+.023,w,h,.027,'navy' if door else 'glass');self.box(x,y,z+.04,.018,h,.025,'cream');
  if not door:self.box(x,y+h*.08,z+.04,w,.018,.025,'cream');self.box(x-w*.22,y+h*.2,z+.043,w*.17,h*.29,.007,'shine')
  else:self.box(x+w*.28,y,z+.044,.025,.025,.025,'gold')
  self.box(x,y-h/2-.026,z+.019,w+.09,.035,.095,'stone')
  if arch:self.arch(x,y-h/2,z+.045,w/2+.015,h,'cream',.028)
 def roof(self,w,d,y,rise):
  w+=.12;d+=.12; z=d/2; x=w/2
  v=np.array([[-x,y,-z],[x,y,-z],[x,y,z],[-x,y,z],[-x,y+rise,0],[x,y+rise,0]])
  f=[[0,4,1],[1,4,5],[1,5,2],[2,5,4],[2,4,3],[3,4,0],[0,1,2],[0,2,3]]
  m=tr.Trimesh(v,f,process=True);m.fix_normals();self.add(m,'tile')
  self.box(0,y-.012,0,w+.035,.04,d+.035,'wood')
  for i,t in enumerate(np.linspace(-x+.025,x-.025,int(w/.072))):
   for sign in [-1,1]:self.rod([t,y+rise+.018,0],[t,y+.018,sign*z],.032,'tile2' if i%3 else 'tile',8)
  self.rod([-x-.02,y+rise+.04,0],[x+.02,y+rise+.04,0],.044,'tile2',10)
 def base(self,w,d):
  self.box(0,.03,0,w+.10,.06,d+.10,'stone');self.box(0,.071,0,w+.055,.025,d+.055,'cream')
 def stripe(self,w,d,y,c='cream',h=.04):self.box(0,y,0,w+.06,h,d+.06,c)
 def balcony(self,x,y,z,w):
  self.box(x,y,z+.115,w+.05,.05,.25,'stone');self.box(x,y+.23,z+.23,w+.05,.028,.033,'dark')
  for u in np.linspace(x-w/2,x+w/2,7):self.rod([u,y+.03,z+.23],[u,y+.23,z+.23],.011,'dark',6)
  for s in [-1,1]:self.box(x+s*w/2,y+.12,z+.13,.02,.17,.20,'dark')
 def columns(self,w,h,z):
  for x in [-w/2+.035,w/2-.035]:self.box(x,.08+h/2,z,.065,h,.065,'cream')
 def finish(self,name):
  m=tr.util.concatenate(self.parts);m.apply_translation([-(m.bounds[0,0]+m.bounds[1,0])/2,-m.bounds[0,1],-(m.bounds[0,2]+m.bounds[1,2])/2]);m.unmerge_vertices();m.visual.vertex_colors=np.asarray(m.visual.vertex_colors);p=OUT/(name+'.glb');p.write_bytes(tr.exchange.gltf.export_glb(tr.Scene(m),include_normals=True));return m,p

def house(colonial=False):
 m=Model();w=1.18;d=.84;h=.72 if not colonial else .90;z=d/2;m.base(w,d);m.box(0,.08+h/2,0,w,h,d,'#eebf70' if not colonial else '#3c9aa5');m.stripe(w,d,.13,'stone',.09);m.columns(w,h,z+.015)
 m.window(-.31,.34,z+.023,.29,.43,colonial,True);m.window(.28,.43,z+.023,.33,.29,colonial);m.stripe(w,d,.08+h,'cream',.055);m.roof(w,d,.08+h+.035,.24 if not colonial else .20)
 if colonial:
  m.box(0,1.0,z+.035,w*.74,.15,.08,'cream');m.box(0,1.0,z+.08,w*.63,.08,.035,'#3c9aa5');m.arch(0,.96,z+.10,.23,.07,'cream',.036)
 else:
  m.box(-.31,.64,z+.12,.46,.045,.27,'tile');m.rod([-.5,.1,z+.22],[-.5,.62,z+.22],.022,'wood');m.rod([-.1,.1,z+.22],[-.1,.62,z+.22],.022,'wood')
 return m

def sobrado():
 m=Model();w=1.05;d=.75;h=1.32;z=d/2;m.base(w,d);m.box(0,.08+h/2,0,w,h,d,'#da8054');m.columns(w,h,z+.015);m.stripe(w,d,.15,'stone',.12);m.stripe(w,d,.73);m.stripe(w,d,1.37,'cream',.065)
 for x in [-.25,.25]:m.window(x,.39,z+.025,.28,.51,True,True);m.window(x,1.02,z+.025,.27,.38,True)
 m.balcony(0,.78,z,.86);m.roof(w,d,1.43,.23);m.box(0,1.5,z+.075,.65,.15,.10,'cream');m.arch(0,1.46,z+.13,.24,.07,'gold',.034)
 return m

def commercial():
 m=Model();w=1.42;d=.83;z=d/2;m.base(w,d);m.box(0,.47,0,w,.78,d,'#e7d3aa');m.stripe(w,d,.12,'stone',.08);m.stripe(w,d,.87,'navy',.10);m.box(0,.94,0,w-.08,.08,d-.08,'cream')
 for x in [-.43,0,.43]:m.window(x,.38,z+.02,.37,.49,False,x==0)
 m.box(0,.68,z+.12,w+.02,.065,.28,'navy');
 for i,x in enumerate(np.linspace(-.61,.61,9)):m.box(x,.704,z+.12,.13,.018,.28,'gold' if i%2==0 else 'cream')
 m.box(0,.80,z+.05,.82,.09,.04,'navy');m.box(0,.80,z+.078,.70,.035,.014,'gold');return m

def tower(hotel=False,complexo=False):
 m=Model();w=1.04 if not hotel else 1.25;d=.77;z=d/2;n=4 if not hotel else 5;floor=.29;m.base(w,d);m.box(0,.23,0,w,.30,d,'stone');m.window(0,.21,z+.024,.48,.24,False,True);m.stripe(w,d,.39,'cream',.05)
 for k in range(n):
  y=.4+floor*(k+.5);m.box(0,y,0,w-.025,floor,d-.025,'#e9e2c8' if hotel else '#b7d1cf');m.stripe(w,d,y-floor/2+.02,'cream',.035)
  for x in [-.31,0,.31]:m.window(x,y,z+.015,.22,.19)
  if k%2==0 or hotel:m.balcony(0,y-.11,z,.87)
  for sign in [-1,1]:
   for zz in [-.19,.16]:m.box(sign*(w/2+.008),y,zz,.035,.18,.23,'glass');m.box(sign*(w/2+.03),y+.095,zz,.055,.025,.27,'cream')
 top=.4+n*floor;m.stripe(w,d,top,'navy',.07);m.box(0,top+.065,0,w*.83,.11,d*.77,'cream');m.box(-.15,top+.14,0,.34,.12,.29,'navy');m.box(.20,top+.12,0,.20,.08,.27,'gold')
 if hotel:m.box(0,.38,z+.15,.88,.09,.36,'navy');m.box(0,.43,z+.15,.88,.024,.36,'gold')
 return m

def complex_model():
 m=Model();w=1.5;d=.93;m.base(w,d);m.box(0,.23,0,w,.30,d,'stone');m.stripe(w,d,.38,'navy',.07)
 for x in [-.47,0,.47]:m.window(x,.22,d/2+.02,.30,.24,False,True)
 for side,n in [(-1,6),(1,5)]:
  x=side*.36;tw=.59;td=.66
  for k in range(n):
   y=.41+(k+.5)*.26;m.box(x,y,-.055,tw,.26,td,'navy');m.box(x,y,-.055+td/2+.012,tw-.07,.20,.025,'glass');m.box(x,y,-.055+td/2+.031,.018,.20,.025,'cream');m.box(x,y+.105,-.055,tw+.035,.04,td+.035,'cream')
   for sx in [-1,1]:m.box(x+sx*(tw/2+.009),y,-.055,.025,.20,td*.76,'glass')
  top=.41+n*.26;m.box(x,top+.04,-.055,tw+.04,.08,td+.04,'gold');m.box(x,top+.125,-.055,tw*.65,.10,td*.63,'navy')
 m.box(0,.60,-.055,.24,.15,.56,'glass');m.box(0,.69,-.055,.25,.035,.57,'cream');return m
models={'casa':house(),'casa-colonial':house(True),'sobrado':sobrado(),'centro-comercial':commercial(),'edificio':tower(),'hotel':tower(True),'complexo':complex_model()}
# Orthographic software preview; triangle order approximated, no real-time renderer.
def preview(m,size=(480,400)):
 eye=np.array([2.5,1.9,4.]);eye/=np.linalg.norm(eye);right=np.cross([0,1,0],eye);right/=np.linalg.norm(right);up=np.cross(eye,right);v=m.vertices;xy=np.column_stack((v@right,v@up));depth=v@eye;lo=xy.min(0);hi=xy.max(0);s=min((size[0]-64)/(hi[0]-lo[0]),(size[1]-68)/(hi[1]-lo[1]));p=(xy-(lo+hi)/2)*s;p[:,0]+=size[0]/2;p[:,1]=size[1]/2-p[:,1];img=Image.new('RGB',size,'#f6eedb');d=ImageDraw.Draw(img);d.ellipse((size[0]*.22,size[1]*.81,size[0]*.78,size[1]*.92),fill='#d9cbb0');colors=m.visual.vertex_colors;light=np.array([-.4,.85,.55]);light/=np.linalg.norm(light);norm=m.face_normals;faces=m.faces;order=np.argsort(depth[faces].mean(1));
 canvas=np.array(img);zbuf=np.full((size[1],size[0]),-np.inf)
 for k in order:
  if norm[k]@eye<-.001:continue
  f=faces[k]; shade=.58+.42*max(0,norm[k]@light);rgb=np.clip(colors[f[0],:3]*shade,0,255).astype(np.uint8);q=p[f];x0=max(0,int(np.floor(q[:,0].min())));x1=min(size[0]-1,int(np.ceil(q[:,0].max())));y0=max(0,int(np.floor(q[:,1].min())));y1=min(size[1]-1,int(np.ceil(q[:,1].max())))
  if x1<x0 or y1<y0:continue
  X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); a,b,c=q; den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
  if abs(den)<1e-10:continue
  u=((b[1]-c[1])*(X-c[0])+(c[0]-b[0])*(Y-c[1]))/den;v=((c[1]-a[1])*(X-c[0])+(a[0]-c[0])*(Y-c[1]))/den;w=1-u-v;zz=u*depth[f[0]]+v*depth[f[1]]+w*depth[f[2]];sub=zbuf[y0:y1+1,x0:x1+1];mask=(u>=-1e-5)&(v>=-1e-5)&(w>=-1e-5)&(zz>sub);sub[mask]=zz[mask];canvas[y0:y1+1,x0:x1+1][mask]=rgb
 img=Image.fromarray(canvas)
 return img
rows=[];sheet=Image.new('RGB',(1440,3*458),'#08243d');draw=ImageDraw.Draw(sheet);font=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',24);small=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',17)
for i,(name,model) in enumerate(models.items()):
 m,p=model.finish(name);r=tr.load(p,force='scene');geo=list(r.geometry.values());tris=sum(len(g.faces) for g in geo);assert tris==len(m.faces) and np.isfinite(r.bounds).all() and abs(r.bounds[0,1])<1e-5 and tris<8000;data=p.read_bytes();magic,ver,length=struct.unpack('<4sII',data[:12]);assert magic==b'glTF' and ver==2 and length==len(data);jl,typ=struct.unpack('<I4s',data[12:20]);gltf=json.loads(data[20:20+jl]);assert not any('uri' in buf for buf in gltf['buffers']);assert not gltf.get('extensionsRequired');rows.append(dict(arquivo=str(p.relative_to(ROOT)),triangulos=tris,bytes=p.stat().st_size,bounds=r.bounds.tolist(),materiais='cores de vértice / PBR padrão, sem mapas de textura',primitivas=sum(len(x['primitives']) for x in gltf['meshes']),status='candidato_v2_validacao_runtime_pendente'))
 x=(i%3)*480;y=(i//3)*458;sheet.paste(preview(m),(x,y));draw.text((x+18,y+407),name.replace('-',' ').upper(),font=font,fill='#ffe18a');draw.text((x+18,y+436),f'{tris:,} triângulos | GLB real',font=small,fill='white')
sheet.save('/mnt/data/Recife_Construcoes_PC_Previa.jpg',quality=93)
(ROOT/'manifesto.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False));print(json.dumps(rows,indent=2));
