import bpy,numpy as np
from PIL import Image as I
import os; S=os.path.join(os.environ['FARM_WORK'],''); D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/farm/')
def ld(p,s): return np.asarray(I.open(p).convert('RGB').resize((s,s),I.LANCZOS)).astype('f')/255
def sv(a,n,q=80): I.fromarray((np.clip(a,0,1)*255).astype('u1')).save(D+n,quality=q,method=6)
lum=lambda a:(a@np.array([.3,.59,.11]))[...,None]
g=ld(S+'ph/t/sparse_grass/Diffuse.jpg',1024); l=lum(g); warm=np.clip((g[...,:1]-g[...,1:2])*5,0,1)
g=(l/l.mean())**1.05*np.array([.235,.325,.105])*(1-.45*warm)+.45*warm*(l/l.mean())*np.array([.36,.33,.17]); sv(g,'grass.webp')
s=ld(S+'ph/t/farm_soil/Diffuse.jpg',768); sv(s*1.05,'soil.webp')
p=ld(S+'ph/t/dirt_floor/Diffuse.jpg',768); q=ld(S+'ph/t/grass_path_2/Diffuse.jpg',768); sv((p*.72*np.array([.95,.95,1])+q*.28),'path.webp')
for a,b in(('sparse_grass','grass_n'),('farm_soil','soil_n')): sv(ld(S+f'ph/t/{a}/nor_gl.jpg',512),b+'.webp',78)
# cards
def bleed(f,out,gam,sat,tint,size):
    a=np.asarray(I.open(S+'out/'+f).convert('RGBA').resize(size,I.LANCZOS)).astype('f')/255; rgb,al=a[...,:3],a[...,3:]; c=rgb*al; w=al.copy()
    for r in(1,2,4,8,16,32):
        for ax in(0,1): c=c+np.roll(c,r,ax)*.5+np.roll(c,-r,ax)*.5; w=w+np.roll(w,r,ax)*.5+np.roll(w,-r,ax)*.5
    rgb=rgb*al+(c/np.maximum(w,1e-4))*(1-al); l=lum(rgb); rgb=np.clip((l+(rgb-l)*sat)*np.array(tint),0,1)**(1/gam); al=np.clip(al*1.25,0,1)
    I.fromarray((np.concatenate([np.clip(rgb,0,1),al],-1)*255).astype('u1'),'RGBA').save(D+out,quality=80,method=6,exact=True)
bleed('grass_card.png','tuft.webp',1.5,1.15,(.98,1.08,.75),(512,256)); bleed('dandelion_card.png','dandelion.webp',1.3,1.1,(1,1,1),(512,256)); bleed('peri_card.png','flower.webp',1.2,1.2,(1,1,1),(512,256))
# sky: a visible picture (upper half) and a small HDR for light and reflections
im=bpy.data.images.load(S+'ph/sky2.hdr'); w,h=im.size; a=np.empty(w*h*4,'f'); im.pixels.foreach_get(a); a=a.reshape(h,w,4)[...,:3]; print(w,h,a.max(),a[h//2:].mean((0,1)),a[h//2+4].mean(0)); y,x=np.unravel_index(a.sum(-1).argmax(),(h,w)); print('sun u',x/w,'v',y/h)
up=a[h//2:][::-1]; e=up*.62; t=(e*(2.51*e+.03))/(e*(2.43*e+.59)+.14); sv(np.clip(t,0,1)**(1/2.2),'sky.webp',82)
im.scale(256,128); im.file_format='HDR'; im.filepath_raw=D+'sky.hdr'; im.save()
bleed('island_tree_02_card.png','leaf.webp',1.35,1.15,(.95,1.06,.8),(768,768))
