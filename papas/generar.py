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
juego=[('Papas fritas clásicas','Bélgica'),('Papas mayo','Chile'),('Milcaos','Chiloé'),('Papa espiral','Corea'),('Papas de Olot','Cataluña'),('Aligot','Francia'),('Causa limeña','Perú'),('Torta de chocolate con papa','Irlanda')]
j=''
for n,o in juego:
    s=slug(n); im=Image.open(f'{fotos}/{s}.jpg').convert('RGB'); w,h=im.size
    a=min(h,w); im.crop(((w-a)//2,0,(w-a)//2+a,a)).resize((360,360),Image.LANCZOS).save(f'{AQUI}/public/img/{s}.jpg',quality=80,optimize=True,progressive=True)
    j+=f'<button type="button" aria-pressed="false"><img src="img/{s}.jpg" alt="" width="360" height="360" loading="lazy"><b>{n}</b><span>{o}</span></button>'
h=open(f'{AQUI}/plantilla.html').read().replace('{{HM}}',str(Image.open(f'{AQUI}/public/img/pagina-milcaos.jpg').size[1])).replace('{{JUEGO}}',j)
open(f'{AQUI}/public/index.html','w').write(h)
