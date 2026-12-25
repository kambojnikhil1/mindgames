import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
reset(); objs=[]
for n in ['grass_medium_01','grass_medium_02','dandelion_01','periwinkle_plant']: objs+=gltf(S+f'ph/m/{n}/{n}.gltf')
for o in objs: o.hide_render=True
by={o.name:o for o in objs}; print(list(by)[:80])
white_world(1.5)
def row(names,w,h,out,rx,ry,tall):
    vis=[]; n=len(names)
    for i,k in enumerate(names):
        o=by[k]; c=o.copy(); bpy.context.scene.collection.objects.link(c); c.hide_render=False; c.parent=None
        bb=[c.matrix_world.to_3x3()@V(x) for x in o.bound_box]; z=max(b.z for b in bb); s=tall*h*(0.8+0.2*((i*7)%3)/2)/z
        c.matrix_world=mathutils.Matrix.Translation(((i+.5)/n*w*.86+w*.07,(i%2)*.1,0))@mathutils.Matrix.Scale(s,4)@o.matrix_world.to_3x3().to_4x4(); vis.append(c)
    ortho((w/2,0,h/2),(0,1,0),'Y',max(w,h),rx,ry,out,64)
    for c in vis: c.hide_render=True
g=[k for k in by if k.startswith('grass_medium_01') and 'mid' in k]+[k for k in by if k.startswith('grass_medium_02')]
row((g*2)[:9],1,.5,S+'out/grass_card.png',512,256,.92)
f=[k for k in by if k.startswith('dandelion')][:4]; row(f,1,.5,S+'out/dandelion_card.png',512,256,.85)
f=[k for k in by if k.startswith('peri')][:4]; row(f,1,.5,S+'out/peri_card.png',512,256,.9)
