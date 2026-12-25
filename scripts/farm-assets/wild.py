# Deer, rabbit, raven and butterfly: keep their own skins and animations, make them lighter. Usage: wild.py doe|stag|rabbit|raven|butterfly
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
which=sys.argv[1]
F,H,KEEP,TRI=dict(doe=('doe.blend',1.45,['Eat.001','LookAround.000','Idle.000','Walk'],1),stag=('deer1.blend',1.95,['Eat.001','LookAround.000','Idle.000','Walk'],1),rabbit=('rabbit.blend',.42,['Sitting.000','Sitting.001','Jump','Running'],1),raven=('raven_0.blend',.4,['fly'],1),butterfly=('Butterfly/butterfly.blend',.1,['Flying'],1))[which]
bpy.ops.wm.open_mainfile(filepath=S+'oga/n/'+F,load_ui=False,use_scripts=False); sc=bpy.context.scene
print('ACT',[(a.name,round(a.frame_range[1])) for a in bpy.data.actions])
if bpy.context.mode!='OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
arm=[o for o in sc.objects if o.type=='ARMATURE'][0]; ms=[o for o in sc.objects if o.type=='MESH' and not o.name.startswith('Plane')]
if which=='rabbit': ms=[o for o in ms if o.name=='Rabbit']+[o for o in ms if o.name=='Fur']
for o in list(sc.objects):
    if o not in ms and o is not arm: bpy.data.objects.remove(o)
for a in list(bpy.data.actions):
    if a.name not in KEEP: bpy.data.actions.remove(a)
    elif a.frame_range[1]>170: # long idles: keep the first few seconds
        for l in a.layers:
            for st in l.strips:
                for cb in st.channelbags:
                    for fc in cb.fcurves:
                        for k in reversed(range(len(fc.keyframe_points))):
                            if fc.keyframe_points[k].co.x>170: fc.keyframe_points.remove(fc.keyframe_points[k],fast=True)
IM={i.name:i for i in bpy.data.images}; print('IM',[(n,tuple(i.size)) for n,i in IM.items()])
def find(*k):
    for n,i in IM.items():
        if i.size[0] and all(q in n.lower() for q in k): return i
def mat(n,d,nrm=None,rough=.85,alpha=False,color=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); b=nt.nodes.new('ShaderNodeBsdfPrincipled'); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0],o.inputs[0]); b.inputs['Roughness'].default_value=rough
    if color: b.inputs['Base Color'].default_value=(*color,1)
    for i,cs in((d,'sRGB'),(nrm,'Non-Color')):
        if not i: continue
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=i; 
        if cs=='sRGB':
            nt.links.new(t.outputs[0],b.inputs['Base Color'])
            if alpha: nt.links.new(t.outputs[1],b.inputs['Alpha'])
        else: i.colorspace_settings.name=cs; k=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(t.outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal'])
    return m
eye=mat('eye',None,None,.08,color=(.015,.01,.008))
if which=='doe': MM={'body':mat('doe_body',IM['doe-body']),'head':mat('doe_head',IM['doe-head']),'Eye':eye}
elif which=='stag': MM={'Body':mat('stag_body',IM['body'],IM.get('deer-body-normal.png')),'Head':mat('stag_head',IM['head'],IM.get('deer-head-normal.png')),'Antlers':mat('antlers',IM['deer-antlers.png'],IM.get('deer-antlers-normal.png')),'Eye':eye}
elif which=='rabbit': MM={'Fur.001':mat('rabbit',IM['rabbot-skinn'],IM['rabbit-NORM']),'Fur':mat('rabbit_fur',IM['Fur-skin'],None,.95,True)}
elif which=='raven': MM={'raven_mat':mat('raven',IM['raven'],None,.5,True)}
else: MM={'Butterfly':mat('butterfly',IM['butterfly-skin'],None,.7,True)}
for o in ms:
    for sl in o.material_slots: sl.material=MM[sl.material.name]
    for p in o.data.polygons: p.use_smooth=True
    for m in list(o.modifiers):
        if m.type!='ARMATURE': bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier=m.name)
    print('MESH',o.name,len(o.data.polygons),[u.name for u in o.data.uv_layers],o.parent and o.parent.name)
P=np.array([o.matrix_world@v.co for o in ms for v in o.data.vertices]); k=H/np.ptp(P[:,2]); r=bpy.data.objects.new(which,None); sc.collection.objects.link(r)
print('SIZE',np.ptp(P,0).round(2),'k',k,'min',P.min(0).round(2),P.max(0).round(2))
for o in [arm]+ms:
    if o.parent is None: o.parent=r
r.scale=(k,k,k); r.location=(-k*(P[:,0].min()+P[:,0].max())/2,-k*(P[:,1].min()+P[:,1].max())/2,-k*P[:,2].min())
for o in sc.objects: o.hide_viewport=False; o.hide_set(False); o.select_set(True)
for i in IM.values():
    if i.size[0]>512: i.scale(512,512)
bpy.ops.export_scene.gltf(filepath=S+f'out/{which}.glb',export_format='GLB',use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_optimize_animation_size=True,export_image_format='WEBP',export_image_quality=80)
white_world(.9); s=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); s.data.energy=3; s.rotation_euler=(.6,.5,0); sc.collection.objects.link(s); bpy.context.view_layer.update()
ortho((0,0,H*.45),(-1,1,-.45),'Y',max(np.ptp(P,0))*k*1.1,440,440,S+f'pv/k_{which}.png',10)
