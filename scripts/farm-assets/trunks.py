import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh
name,scale,vox,card,ntri=sys.argv[1],*map(float,sys.argv[2:6]); reset()
o=gltf(S+f'ph/m/{name}/{name}.gltf')[0]; me=o.data
bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
b=bmesh.new(); b.from_mesh(me)
leaf=[i for i,m in enumerate(me.materials) if 'leaves' in m.name][0]
bmesh.ops.delete(b,geom=[f for f in b.faces if f.material_index==leaf or (name=='jacaranda_tree' and 'trunk' not in me.materials[f.material_index].name)],context='FACES')
bmesh.ops.remove_doubles(b,verts=b.verts,dist=0.0005*(20 if scale<1 else 4))
# drop thin loose twigs: keep only connected parts with real size
seen=set(); kill=[]
for v0 in b.verts:
    if v0 in seen: continue
    st=[v0]; seen.add(v0); comp=[]
    while st:
        v=st.pop(); comp.append(v)
        for e in v.link_edges:
            w=e.other_vert(v)
            if w not in seen: seen.add(w); st.append(w)
    xs=np.array([v.co for v in comp]); d=np.linalg.norm(xs.max(0)-xs.min(0))*scale
    if d<1.0: kill+=comp
bmesh.ops.delete(b,geom=kill,context='VERTS'); b.to_mesh(me); b.free()
n=len(me.polygons); print('kept faces',n)
m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,ntri/2/n*(1.0)); bpy.ops.object.modifier_apply(modifier='d')
me.transform(mathutils.Matrix.Scale(scale,4)); print('tris',sum(len(p.vertices)-2 for p in me.polygons),[m.name for m in me.materials])
o.name=name+'_trunk'
bpy.data.libraries.write(S+f'work/{name}_trunk.blend',{o})
L=np.load(S+f'work/{name}.npz')['leaf']*scale
k=np.floor(L/vox).astype(int); u,inv,c=np.unique(k,axis=0,return_inverse=True,return_counts=True); inv=inv.ravel()
cen=np.stack([np.bincount(inv,L[:,i])/c for i in range(3)],1); ok=c>np.percentile(c,25); print('clusters',ok.sum(),len(c),'height',L[:,2].max())
np.save(S+f'work/{name}_cl.npy',cen[ok])
