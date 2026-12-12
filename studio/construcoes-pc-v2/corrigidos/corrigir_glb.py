"""Recife Milionário — normaliza exportações antigas com COLOR_0 sRGB.
Executar APENAS sobre os lotes legados identificados. Não converte novamente um GLB marcado.
Uso: python corrigir_glb.py entrada.glb saida.glb
"""
import json, struct, sys, hashlib
from pathlib import Path
import numpy as np

def read_glb(raw):
    magic,ver,total=struct.unpack_from('<4sII',raw)
    assert magic==b'glTF' and ver==2 and total==len(raw)
    n,typ=struct.unpack_from('<I4s',raw,12);assert typ==b'JSON'
    j=json.loads(raw[20:20+n]); m,typ=struct.unpack_from('<I4s',raw,20+n);assert typ==b'BIN\x00'
    data=raw[28+n:28+n+m];assert len(data)==m
    return j,data

def pack(j,data):
    js=json.dumps(j,separators=(',',':'),ensure_ascii=False).encode();js+=b' '*((-len(js))%4)
    data+=b'\0'*((-len(data))%4)
    return struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(data))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(data),b'BIN\x00')+data

def viewbytes(j,d,i):
    v=j['bufferViews'][i];o=v.get('byteOffset',0);return d[o:o+v['byteLength']]

def arr(j,d,i):
    a=j['accessors'][i];v=j['bufferViews'][a['bufferView']]; dt={5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[a['componentType']]; k={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']]; assert not v.get('byteStride') and not a.get('sparse');o=v.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(d,dtype=dt,count=a['count']*k,offset=o).reshape(-1,k)

def correct(raw):
    j,d=read_glb(raw);assert not j.get('extras',{}).get('recifeLinearColorV1'), 'Arquivo já corrigido; não converter novamente'
    assert len(j['buffers'])==1 and not j['buffers'][0].get('uri')
    primitives=[p for mesh in j['meshes'] for p in mesh['primitives']]; changes={}; checked=set(); tris=0; deg=0; reversed_faces=0; normal_errors=0; geom=[]
    for p in primitives:
        a=p['attributes'];i=a['COLOR_0']; acc=j['accessors'][i]
        if i not in checked:
            assert acc['componentType']==5121 and acc.get('normalized') and acc['type'] in ['VEC3','VEC4']
            assert acc.get('byteOffset',0)==0
            x=arr(j,d,i).astype(np.float64)/255.;rgb=x[:,:3];x[:,:3]=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
            x=x.astype('<f4');assert np.isfinite(x).all() and (x>=0).all() and (x<=1).all()
            changes[acc['bufferView']]=x.tobytes();acc['componentType']=5126;acc.pop('normalized',None);acc['min']=x.min(axis=0).tolist();acc['max']=x.max(axis=0).tolist();checked.add(i)
        # Positions, normals and indices remain unchanged.
        pos=arr(j,d,a['POSITION']);nor=arr(j,d,a['NORMAL']);idx=arr(j,d,p['indices']).reshape(-1,3);assert np.isfinite(pos).all() and np.isfinite(nor).all() and idx.max()<len(pos)
        assert len(pos)==len(nor)==acc['count'];tris+=len(idx)
        leng=np.linalg.norm(nor,axis=1);normal_errors+=int((np.abs(leng-1)>1e-3).sum())
        u=pos[idx[:,1]]-pos[idx[:,0]];v=pos[idx[:,2]]-pos[idx[:,0]];f=np.cross(u,v);norm=np.linalg.norm(f,axis=1);valid=norm>1e-12;deg+=int((~valid).sum());dot=np.einsum('ij,ij->i',f,nor[idx].mean(axis=1));reversed_faces+=int((valid&(dot< -1e-8)).sum())
        geom.append({key:hashlib.sha256(arr(j,d,ix).tobytes()).hexdigest() for key,ix in [('POSITION',a['POSITION']),('NORMAL',a['NORMAL']),('indices',p['indices'])]})
    if not j.get('materials'):
        j['materials']=[{'name':'Recife_Matte_Linear_v1','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.78},'doubleSided':False}]
    else:
        for m in j['materials']:
            m['name']='Recife_PBR_Linear_v1';pbr=m.setdefault('pbrMetallicRoughness',{});pbr['metallicFactor']=0;pbr.setdefault('baseColorFactor',[1,1,1,1]);pbr['roughnessFactor']=1 if 'metallicRoughnessTexture' in pbr else .78
    for p in primitives:p.setdefault('material',0)
    # Repack each existing bufferView with alignment, preserving all other view bytes.
    out=bytearray()
    for i,v in enumerate(j['bufferViews']):
        original=viewbytes(j,d,i);out.extend(b'\0'*((-len(out))%4));v['byteOffset']=len(out);val=changes.get(i,original);v['byteLength']=len(val);out.extend(val)
    j['buffers'][0]['byteLength']=len(out);j.setdefault('extras',{})['recifeLinearColorV1']=True
    result=pack(j,bytes(out));new,nd=read_glb(result)
    for p,old in zip([p for m in new['meshes'] for p in m['primitives']],geom):
        for key,ix in [('POSITION',p['attributes']['POSITION']),('NORMAL',p['attributes']['NORMAL']),('indices',p['indices'])]:assert hashlib.sha256(arr(new,nd,ix).tobytes()).hexdigest()==old[key]
        assert new['materials'][p['material']]['pbrMetallicRoughness']['metallicFactor']==0
        assert new['accessors'][p['attributes']['COLOR_0']]['componentType']==5126
    return result,dict(triangles=tris,degenerate_triangles=deg,reversed_normal_faces=reversed_faces,nonunit_normals=normal_errors,original_bytes=len(raw),corrected_bytes=len(result),geometry_unchanged=True,material_explicit=True,color_linear_float=True,embedded_images=len(new.get('images',[])))

if __name__=='__main__':
    raw=Path(sys.argv[1]).read_bytes();new,report=correct(raw);Path(sys.argv[2]).write_bytes(new);print(json.dumps(report,indent=2))
