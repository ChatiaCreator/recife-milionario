"""Run from any directory: python studio/catalogo-v4/gerar.py. Requires Pillow."""
from pathlib import Path
from PIL import Image, ImageOps, ImageEnhance, ImageDraw
import hashlib, json, io
ROOT=Path(__file__).resolve().parents[2]
ORIG={"ibura":"90e69db9596698441994e177cddb738e8e5e3d77","jordao":"5d49d7fc1c8d74a0cf6b129cd5b18cd3b70f2243","afogados":"8185f83d2e9ed5aac40459211e42d6d72d217e2e","estancia":"18304ede8130f2aa391bb95ddae741d950ac5a27","imbiribeira":"92d6fc1872ff7cd90789d63364864763136d28c2","arruda":"1301fdc768f1493569f5d13481f62e79136d7a19"}
OUT=ROOT/'img'/'propriedades-v4'
def blob_sha(b):
    return hashlib.sha1(f'blob {len(b)}'.encode()+bytes([0])+b).hexdigest()
def main():
    entries=[]
    for name, expected in ORIG.items():
        data=(ROOT/'img'/f'{name}.webp').read_bytes()
        actual=blob_sha(data)
        if actual!=expected: raise SystemExit(f'ABORT: {name}: original differs ({actual})')
        im=Image.open(io.BytesIO(data)).convert('RGB')
        size=im.size
        im=ImageOps.fit(im,(512,512),Image.Resampling.LANCZOS)
        result=ImageEnhance.Brightness(ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(.82)).enhance(.96)).enhance(.98)
        entries.append((name,size,im,result))
    OUT.mkdir(parents=True,exist_ok=True)
    board=Image.new('RGB',(1200,720),'#0B1921')
    d=ImageDraw.Draw(board)
    for i,(name,size,im,result) in enumerate(entries):
        result.save(OUT/f'{name}.webp','WEBP',quality=91,method=6)
        x=(i%3)*400; y=(i//3)*360
        d.text((x+12,y+10),name.upper(),fill='#EEE6D6')
        for j,(label,art) in enumerate([('ORIGINAL',im),('V4',result)]):
            d.text((x+12+j*196,y+35),label,fill='#BFA064')
            board.paste(art.resize((188,188),Image.Resampling.LANCZOS),(x+12+j*196,y+58))
    board.save(OUT/'comparativo.jpg',quality=92)
    (OUT/'manifesto.json').write_text(json.dumps([dict(nome=n,original=list(s),saida=[512,512],sha=ORIG[n]) for n,s,_,_ in entries],indent=2),encoding='utf-8')
    print('6 originals verified; 6 candidate images generated, originals unchanged.')
if __name__=='__main__': main()
