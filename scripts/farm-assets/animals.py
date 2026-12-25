import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
which=sys.argv[1]
def pbr(name,diff,nor=None,rough=.8,size=1024,nsize=512,alpha=False,recolor=None,nstr=1.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear()
    b=nt.nodes.new('ShaderNodeBsdfPrincipled'); o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0],o.inputs[0])
    b.inputs['Roughness'].default_value=rough
    def img(p,sz,cs):
        i=p if not isinstance(p,str) else bpy.data.images.load(p); 
        if recolor and cs=='sRGB':
            a=np.empty(i.size[0]*i.size[1]*4,'f'); i.pixels.foreach_get(a); a=recolor(a.reshape(-1,4)); i.pixels.foreach_set(a.ravel()); i.update()
        i.scale(sz,sz); i.colorspace_settings.name=cs; i.name=name+('_d' if cs=='sRGB' else '_n'); i.file_format='PNG'; i.pack()
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=i; return t
    t=img(diff,size,'sRGB'); nt.links.new(t.outputs[0],b.inputs['Base Color'])
    if alpha: nt.links.new(t.outputs[1],b.inputs['Alpha'])
    if nor:
        n=img(nor,nsize,'Non-Color'); k=nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value=nstr; nt.links.new(n.outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal'])
    return m
def plain(name,c,rough=.3):
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; return m
def export(out,anim):
    bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_yup=True,export_animations=anim,export_animation_mode='ACTIONS',export_image_format='WEBP',export_image_quality=82,export_force_sampling=True,export_optimize_animation_size=True,export_apply=not anim,export_cameras=False,export_lights=False)
if which in('hen','rooster'):
    f={'hen':'ch/x/chickenV2.blend','rooster':'rooster_x/rooster.blend'}[which]
    bpy.ops.wm.open_mainfile(filepath=S+'oga/'+f,load_ui=False,use_scripts=False)
    body=bpy.data.objects['Chicken' if which=='hen' else 'Rooster']; eyes=bpy.data.objects['Eyes']; arm=bpy.data.objects['Armature']
    keepA={'hen':['Idle1','Walk','Eating','Stand'],'rooster':['Idle1','Walking','Screaming','Pecking.001','Standing']}[which]
    for a in list(bpy.data.actions):
        if a.name not in keepA: bpy.data.actions.remove(a)
    for o in list(bpy.data.objects):
        if o not in(body,eyes,arm): bpy.data.objects.remove(o)
    print([u.name for u in body.data.uv_layers],[u.name for u in eyes.data.uv_layers],arm.scale,body.scale,[ (p.material_index) for p in body.data.polygons[:3]])
    if which=='hen': m=pbr('hen',S+'oga/ch/x/textures/UV-Texture.png',S+'oga/ch/x/textures/ChickenNorm.png',.75)
    else: m=pbr('rooster',S+'oga/rooster_x/textures/Rooster-UV.png',S+'oga/rooster_x/textures/Rooster-UV_norskin.png',.7)
    for o in(body,eyes):
        o.data.materials.clear(); o.data.materials.append(m if o is body else plain('eye',(.02,.012,.008),.15))
        for p in o.data.polygons: p.material_index=0; p.use_smooth=True
    # join eyes into one mesh to save draw calls is not needed: tiny
    for o in(body,eyes,arm): o.hide_viewport=False; o.hide_set(False)
    bpy.context.view_layer.objects.active=arm
    if arm.mode!='OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    for o in bpy.context.view_layer.objects: o.select_set(o in(body,eyes,arm))
    export(S+f'out/{which}.glb',True)
else:
    reset(); d=S+('oga/cow_x/cow/' if which=='cow' else 'oga/horse_x/horse/')
    bpy.ops.wm.obj_import(filepath=d+('cowTM08New00RTime02.obj' if which=='cow' else 'LD_HorseRtime02.obj'))
    if which=='cow': M=[pbr('cow',d+'colorOpacityCow.png',d+'colorOpacityCowNorm.png',.8),plain('cow_eye',(.02,.01,.006),.1)]
    else: M=[pbr('horse',d+'HorseMain2k00.png',d+'HorseMain2k00Norm00.png',.7),plain('horse_eye',(.02,.01,.006),.1),pbr('horse_hair',d+'Hair12Main2k.png',None,.85,512,256,True)]
    obs=[o for o in bpy.data.objects if o.type=='MESH']
    for o in obs:
        k=0 if o.name in('Cube','Plane') else 1 if('Sphere' in o.name or o.name=='Cube.001') else 2
        o.data.materials.clear(); o.data.materials.append(M[k])
        for p in o.data.polygons: p.material_index=0; p.use_smooth=True
        if 'Sphere' in o.name:
            bpy.context.view_layer.objects.active=o; q=o.modifiers.new('d','DECIMATE'); q.ratio=.15; bpy.ops.object.modifier_apply(modifier='d')
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active=obs[0]; bpy.ops.object.transform_apply(location=True,rotation=True,scale=True); bpy.ops.object.join(); o=bpy.context.object
    co=np.array([v.co for v in o.data.vertices]); s=1 if which=='cow' else -1   # head toward +y (cow) or -y (horse)
    H=1.55 if which=='cow' else 1.75; k=H/(co[:,2].max()-co[:,2].min()); R=mathutils.Matrix.Rotation(0 if s<0 else math.pi,4,'Z')
    o.data.transform(R@mathutils.Matrix.Scale(k,4)@mathutils.Matrix.Translation((0,0,-co[:,2].min()))); o.name=which
    co=np.array([v.co for v in o.data.vertices]); L0,L1=co[:,1].min(),co[:,1].max(); print(which,co.min(0),co.max(0))
    # Faces -y now (that is +z in the game). Bones: body, neck (pivot at the withers), head, tail.
    ln=L1-L0; f=lambda t:L0+t*ln
    P={'cow':dict(neck=(f(.30),1.05),head=(f(.17),1.12),tail=(f(.93),1.28)),'horse':dict(neck=(f(.30),1.12),head=(f(.13),1.42),tail=(f(.86),1.22))}[which]
    ad=bpy.data.armatures.new('rig'); ar=bpy.data.objects.new(which+'_rig',ad); bpy.context.scene.collection.objects.link(ar); bpy.context.view_layer.objects.active=ar; bpy.ops.object.mode_set(mode='EDIT')
    def bone(n,a,b,par=None):
        e=ad.edit_bones.new(n); e.head=a; e.tail=b; e.parent=ad.edit_bones[par] if par else None; e.roll=0
    bone('body',(0,f(.6),1),(0,f(.6),1.3)); bone('neck',(0,*P['neck']),(0,P['neck'][0],P['neck'][1]+.2),'body'); bone('head',(0,*P['head']),(0,P['head'][0],P['head'][1]+.2),'neck'); bone('tail',(0,*P['tail']),(0,P['tail'][0],P['tail'][1]+.2),'body')
    bpy.ops.object.mode_set(mode='OBJECT')
    g={n:o.vertex_groups.new(name=n) for n in('body','neck','head','tail')}
    ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(min(1,max(0,(x-a)/(b-a))))
    for i,(x,y,z) in enumerate(co):
        # neck weight rises from the shoulders forward and up; legs stay put
        ny=ss(P['neck'][0]+.12*ln,P['neck'][0]-.08*ln,y)*ss(.62,.92,z); hd=ss(P['head'][0]+.05*ln,P['head'][0]-.05*ln,y)*ny
        tl=ss(P['tail'][0]-.005,P['tail'][0]+.05,y)*ss(P['tail'][1]+.05,P['tail'][1]-.12,z)*(1 if abs(x)<.13 and (z>.35) else 0) if which=='cow' else ss(P['tail'][0]+.02,P['tail'][0]+.12,y)*(1 if abs(x)<.2 else 0)
        if tl>0: ny=hd=0
        w=dict(body=1-ny-tl,neck=ny-hd,head=hd,tail=tl)
        for n,v in w.items():
            if v>.001: g[n].add([i],v,'REPLACE')
    md=o.modifiers.new('a','ARMATURE'); md.object=ar; o.parent=ar
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); ar.select_set(True); bpy.context.view_layer.objects.active=ar
    bpy.ops.export_scene.gltf(filepath=S+f'out/{which}.glb',export_format='GLB',use_selection=True,export_animations=False,export_image_format='WEBP',export_image_quality=82,export_apply=False)
