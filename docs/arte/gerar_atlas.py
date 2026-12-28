# Gera os atlas de sprites (fundo transparente) a partir de docs/arte/referencia-sprites-jogador-2.png
from PIL import Image
import numpy as np, json
from scipy import ndimage as ndi
im=Image.open('docs/arte/referencia-sprites-jogador-2.png').convert('RGB'); a=np.asarray(im).astype(int)
r,g,b=a[...,0],a[...,1],a[...,2]
seed=((r>150)&(g>130)&(b<100))|((r>165)&(g>165)&(b>165))|((b>100)&(b>r+40))|((r>140)&(g>90)&(b>50)&(r>b+40))
seed=ndi.binary_dilation(seed,iterations=2)
up=np.zeros((19,3),bool); up[:10,:]=True   # estende 9 px para cima (cabelo) e 1 px para os lados
hair=ndi.binary_dilation(seed,structure=up)
prot=ndi.binary_fill_holes(ndi.binary_closing(ndi.binary_dilation(hair,iterations=4),iterations=3))
full=Image.fromarray(np.dstack([a.astype(np.uint8),(prot*255).astype(np.uint8)]),'RGBA')
bands=[(0,145),(150,290),(285,402),(400,512),(512,632),(640,765),(780,940)]
names=['parado_frente','parado_costas','corrida_a','corrida_b','caminhada_a','lateral','costas_andando']
res={}
for team,(x0,x1) in {'amarelo':(0,775),'branco':(790,1536)}.items():
  frames=[]
  for bi,(y0,y1) in enumerate(bands):
    cols=seed[y0:y1,x0:x1].any(0)
    cols=ndi.binary_closing(cols,structure=np.ones(5))
    lab,n=ndi.label(cols)
    for sl in ndi.find_objects(lab):
      xs,xe=sl[0].start+x0,sl[0].stop+x0
      if xe-xs<18: continue
      sub=prot[y0:y1,xs-8:xe+8]; ys=np.where(sub.any(1))[0]
      frames.append((bi,xs-8,xe+8,y0+ys.min(),y0+ys.max()+1))
  if team=='amarelo': frames=[f for f in frames if not (f[0] in (0,1) and f[1]<300)]
  H=max(f[4]-f[3] for f in frames); W=max(f[2]-f[1] for f in frames)
  cols=12; rows=(len(frames)+cols-1)//cols
  atlas=Image.new('RGBA',(cols*W,rows*H),(0,0,0,0)); meta=[]
  for i,(bi,xs,xe,ya,yb) in enumerate(frames):
    c=full.crop((xs,ya,xe,yb)); atlas.paste(c,((i%cols)*W+(W-(xe-xs))//2,(i//cols)*H+(H-(yb-ya)))); meta.append({'banda':names[bi],'i':i})
  atlas.save(f'docs/arte/atlas-jogador-{team}.png')
  res[team]={'W':int(W),'H':int(H),'cols':cols,'frames':meta}
json.dump(res,open('docs/arte/atlas-jogador.json','w'),ensure_ascii=False)
full.crop((1440,918,1522,1000)).save('docs/arte/bola.png')
