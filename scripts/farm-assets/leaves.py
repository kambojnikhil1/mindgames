import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
name,leafkey=sys.argv[1:3]; R=float(sys.argv[3]); reset()
o=gltf(S+f'ph/m/{name}/{name}.gltf')[0]; me=o.data
nv=len(me.vertices); co=np.empty(nv*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
co=co@np.array(o.matrix_world.to_3x3()).T
mi=np.empty(len(me.polygons),'i'); me.polygons.foreach_get('material_index',mi)
ls=np.empty(len(me.polygons),'i'); me.polygons.foreach_get('loop_start',ls)
lv=np.empty(len(me.loops),'i'); me.loops.foreach_get('vertex_index',lv)
leaf=[i for i,m in enumerate(me.materials) if leafkey in m.name][0]
fv=lv[ls]; pc=co[fv]
np.savez(S+f'work/{name}.npz',leaf=pc[mi==leaf][::7],bb=np.array([co.min(0),co.max(0)]))
print('BB',co.min(0),co.max(0),'leaffaces',(mi==leaf).sum(),'wood',(mi!=leaf).sum())
# densest leafy clump near the outside of the crown
L=pc[mi==leaf][::20]; c=L.mean(0); best=None
rng=np.random.default_rng(3)
for p in L[rng.integers(0,len(L),60)]:
    n=(np.linalg.norm(L-p,axis=1)<R*.6).sum(); 
    if best is None or n>best[0]: best=(n,p)
p=best[1]; print('clump',p,best[0])
import bmesh
def keep(mask,nm):
    m=me.copy(); ob=bpy.data.objects.new(nm,m); ob.matrix_world=o.matrix_world; bpy.context.scene.collection.objects.link(ob)
    m.polygons.foreach_set('select',mask); m.vertices.foreach_set('select',np.zeros(nv,bool))
    b=bmesh.new(); b.from_mesh(m); bmesh.ops.delete(b,geom=[f for f,k in zip(b.faces,mask) if not k],context='FACES'); b.to_mesh(m); b.free(); return ob
near=np.linalg.norm(pc-p,axis=1)<R
cl=keep(near,'clump')
o.hide_render=True; white_world(1.6)
ortho(p,(0.3,1,-0.15),'Y',R*2.05,512,512,S+f'out/{name}_card.png')
cl.hide_render=True
