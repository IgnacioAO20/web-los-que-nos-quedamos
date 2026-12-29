"""Arma papas/public/index.html desde el texto del libro. Uso: python3 papas/generar.py recetas4.md carpeta_fotos"""
import re,sys,os,unicodedata
from PIL import Image
AQUI=os.path.dirname(os.path.abspath(__file__))
t=open(sys.argv[1]).read(); fotos=sys.argv[2]
slug=lambda s: re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode()).strip('-')
caps=[]
for m in re.finditer(r'^(## Capítulo \d+: (.+)|### (\d+)\. (.+))$',t,re.M):
    if m[2]: caps.append((m[2],[]))
    else: caps[-1][1].append((int(m[3]),m[4]))
assert sum(len(c[1]) for c in caps)==100
juego=[('Papas fritas clásicas','Bélgica'),('Papas mayo','Chile'),('Milcaos','Chiloé'),('Papa espiral','Corea'),('Papas Hasselback','Suecia'),('Aligot','Francia'),('Kumpir','Turquía'),('Papas de Olot','Cataluña'),('Imo mochi','Japón'),('Causa limeña','Perú'),('Nidos de papa con huevo','Al horno'),('Torta de chocolate con papa','Irlanda')]
j=''
for n,o in juego:
    s=slug(n); im=Image.open(f'{fotos}/{s}.jpg').convert('RGB'); w,h=im.size
    a=min(h,w); im.crop(((w-a)//2,0,(w-a)//2+a,a)).resize((360,360),Image.LANCZOS).save(f'{AQUI}/public/img/{s}.jpg',quality=80,optimize=True,progressive=True)
    j+=f'<button type="button" aria-pressed="false"><img src="img/{s}.jpg" alt="" width="360" height="360" loading="lazy"><b>{n}</b><span>{o}</span></button>'
c=''.join(f'<details><summary><span>{n[0].upper()+n[1:]}</span><em>{len(r)}</em></summary><p>{" · ".join(x for _,x in r)}</p></details>' for n,r in caps)
h=open(f'{AQUI}/plantilla.html').read().replace('{{HM}}',str(Image.open(f'{AQUI}/public/img/pagina-milcaos.jpg').size[1])).replace('{{JUEGO}}',j).replace('{{CAPITULOS}}',c)
open(f'{AQUI}/public/index.html','w').write(h)
