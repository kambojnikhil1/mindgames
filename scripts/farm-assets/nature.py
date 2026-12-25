import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
from PIL import Image as PI
part=sys.argv[1]; reset(); rng=np.random.default_rng(5); OUT=[]
def im(src,name,size,cs,fn=None):
    i=PI.open(src); i=i.convert('RGBA' if cs=='card' else 'RGB').resize(size if isinstance(size,tuple) else (size,size),PI.LANCZOS)
    if fn: i=fn(i)
    q=S+'work/tx/'+name+'.png'; i.save(q); b=bpy.data.images.load(q); b.colorspace_settings.name='Non-Color' if cs=='n' else 'sRGB'; b.name=name; return b
def mk(name,diff=None,nor=None,rough=.85,size=512,nsize=256,color=None,metal=0,card=False,fn=None,vc=False):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if color: b.inputs['Base Color'].default_value=(*color,1)
    if diff:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=im(diff,name+'_d',size,'card' if card else 's',fn); src=t.outputs[0]
        if vc:
            v=nt.nodes.new('ShaderNodeVertexColor'); v.layer_name='Col'; x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; nt.links.new(src,x.inputs[6]); nt.links.new(v.outputs[0],x.inputs[7]); src=x.outputs[2]
        nt.links.new(src,b.inputs['Base Color'])
        if card: nt.links.new(t.outputs[1],b.inputs['Alpha'])
    if nor:
        n=nt.nodes.new('ShaderNodeTexImage'); n.image=im(nor,name+'_n',nsize,'n'); k=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(n.outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal'])
    return m
def bleed(g=1.0,sat=1.0,green=(1,1,1)):
    """Spread leaf colour into the transparent area so edges have no dark halo; brighten."""
    def f(i):
        a=np.asarray(i).astype('f')/255; rgb,al=a[...,:3],a[...,3:]; c=rgb*al; w=al.copy()
        for r in(1,2,4,8,16,32):
            for ax in(0,1): c=c+np.roll(c,r,ax)*.5+np.roll(c,-r,ax)*.5; w=w+np.roll(w,r,ax)*.5+np.roll(w,-r,ax)*.5
        fill=c/np.maximum(w,1e-4); rgb=rgb*al+fill*(1-al); l=rgb@np.array([.3,.59,.11]); rgb=l[...,None]+(rgb-l[...,None])*sat; rgb=np.clip(rgb*np.array(green),0,1)**(1/g)
        return PI.fromarray((np.clip(np.concatenate([rgb,al],-1),0,1)*255).astype('u1'),'RGBA')
    return f
def export(out,**k):
    for o in bpy.context.scene.objects: o.select_set(o in OUT)
    for o in OUT: print('OBJ',o.name,sum(len(p.vertices)-2 for p in o.data.polygons),[round(x,2) for x in o.dimensions])
    bpy.ops.export_scene.gltf(filepath=S+'out/'+out,export_format='GLB',use_selection=True,export_animations=False,export_image_format='WEBP',export_image_quality=82,export_apply=True,**k)
if part=='trees':
    leaf=mk('leaf',S+'out/island_tree_02_card.png',None,.75,512,card=True,fn=bleed(1.45,1.1,(.95,1.06,.8)),vc=True)
    bark=mk('bark',S+'ph/t/bark_willow/Diffuse.jpg',S+'ph/t/bark_willow/nor_gl.jpg',.95,512,256,fn=lambda i:i.point(lambda v:min(255,int(v*1.5))))
    def crown(name,C,size,trunk=None,sq=1.0,ntr=2):
        C=np.array(C); mid=C.mean(0); mid[2]=C[:,2].min()+.35*(np.ptp(C[:,2])+.01); ext=np.linalg.norm(C-mid,axis=1).max()
        V_=[];F=[];U=[];N=[];K=[]
        for c in C:
            s=size*rng.uniform(.8,1.25); out=(c-mid)/(np.linalg.norm(c-mid)+1e-6); rel=np.linalg.norm(c-mid)/ext; shade=(.45+.55*min(1,rel*1.15))*rng.uniform(.85,1.08); hue=rng.uniform(-.06,.06)
            for q in range(ntr):
                n=out*.8+rng.normal(size=3)*.75; n/=np.linalg.norm(n); r=np.cross(n,rng.normal(size=3)); r/=np.linalg.norm(r); u=np.cross(r,n); b=len(V_)
                for j in range(3):
                    for i in range(3):
                        x,y=(i-1),(j-1); p=c+(r*x+u*y*sq)*s/2-n*(x*x+y*y)*s*.13; V_.append(p); nn=(p-mid)/(np.linalg.norm(p-mid)+1e-6)*.9+np.array([0,0,.35]); N.append(nn/np.linalg.norm(nn)); K.append((shade*(1+hue),shade,shade*(1-hue),1))
                fl=rng.integers(0,2)
                for j in range(2):
                    for i in range(2):
                        F.append((b+j*3+i,b+j*3+i+1,b+j*3+i+4,b+j*3+i+3)); U+=[((1-a/2) if fl else a/2,d/2) for a,d in((i,j),(i+1,j),(i+1,j+1),(i,j+1))]
        me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in V_],[],F); me.materials.append(leaf); l=me.uv_layers.new(name='UVMap')
        for i,u in enumerate(U): l.data[i].uv=u
        a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.array(K,'f').ravel())
        for p in me.polygons:p.use_smooth=True
        me.normals_split_custom_set_from_vertices([tuple(n) for n in N]); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o); OUT.append(o)
    for nm,src,size in(('oak','jacaranda_tree',1.75),('elm','island_tree_02',1.5)):
        with bpy.data.libraries.load(S+f'work/{src}_trunk.blend') as (a,b): b.objects=[x for x in a.objects if 'trunk' in x]
        t=b.objects[0]; bpy.context.scene.collection.objects.link(t); t.name=nm+'_trunk'; me=t.data; me.materials.clear(); me.materials.append(bark)
        # cylinder mapping for bark; fine at this size
        l=me.uv_layers.active or me.uv_layers.new(name='UVMap')
        for p in me.polygons:
            p.material_index=0; p.use_smooth=True
            for li in p.loop_indices: v=me.vertices[me.loops[li].vertex_index].co; l.data[li].uv=((v.x+v.y)*.7,v.z*.6)
        for a in list(me.color_attributes): me.color_attributes.remove(a)
        OUT.append(t); C=np.load(S+f'work/{src}_cl.npy'); C=C[C[:,2]>1.2]; crown(nm+'_leaves',C,size)
        far=C[rng.permutation(len(C))[:60]]; crown(nm+'_far',far,size*1.75,ntr=1)
    a=rng.uniform(0,6.28,26); r=np.sqrt(rng.uniform(0,1,26))*.55; crown('bush',np.c_[np.cos(a)*r,np.sin(a)*r,rng.uniform(.2,.75,26)*(1-r*.6)+.05],.85)
    export('trees.glb',export_vertex_color='MATERIAL')
if part=='props':
    SPEC=dict(wooden_bucket_01=(.34,900,384),wooden_crate_01=(.46,700,384),wine_barrel_01=(.85,1100,384),wicker_basket_01=(.32,1800,384),rock_07=(.8,500,384),rock_09=(.55,400,384),tree_stump_01=(.6,900,384),wooden_ladder=(2.3,700,256),old_tyre=(.62,600,256),watering_can_metal_01=(.42,1400,256),wooden_lantern_01=(.4,1200,256),fern_02=(.55,900,384),hand_truck=(1.1,1500,256))
    import glob
    for n,(size,tri,px) in SPEC.items():
        obs=[o for o in gltf(S+f'ph/m/{n}/{n}.gltf') if o.type=='MESH'][:1 if n in('fern_02',) else 99]
        for o in bpy.context.scene.objects: o.select_set(o in obs)
        bpy.context.view_layer.objects.active=obs[0]
        if len(obs)>1: bpy.ops.object.join()
        o=bpy.context.object; bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM'); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
        co=np.array([v.co for v in o.data.vertices]); lo,hi=co.min(0),co.max(0); k=size/(hi-lo).max() ; o.data.transform(mathutils.Matrix.Scale(k,4)@mathutils.Matrix.Translation((-(lo[0]+hi[0])/2,-(lo[1]+hi[1])/2,-lo[2])))
        nt=sum(len(p.vertices)-2 for p in o.data.polygons)
        if nt>tri: m=o.modifiers.new('d','DECIMATE'); m.ratio=tri/nt; bpy.ops.object.modifier_apply(modifier='d')
        td=S+f'ph/m/{n}/textures/'; d=sorted(glob.glob(td+'*diff*')); nr=sorted(glob.glob(td+'*nor*')); mm=[]
        for mt in o.data.materials:
            key=[x for x in d if os.path.basename(x).split('_diff')[0]==mt.name] or d; kn=[x for x in nr if os.path.basename(x).split('_nor')[0]==mt.name] or nr
            mm.append(mk(mt.name+'_g',key[0],kn[0] if kn else None,.8,px,256))
        for i,x in enumerate(mm): o.data.materials[i]=x
        for a in list(o.data.color_attributes): o.data.color_attributes.remove(a)
        o.name=n; OUT.append(o)
    export('props.glb')
if part=='truck':
    bpy.ops.wm.open_mainfile(filepath=S+'oga/Mac.blend',load_ui=False,use_scripts=False)
    o=bpy.data.objects['Cube']; 
    for q in list(bpy.data.objects):
        if q is not o: bpy.data.objects.remove(q)
    bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.modifier_apply(modifier=o.modifiers[0].name)
    me=o.data; names=[m.name if m else '' for m in me.materials]; C=np.array([p.center for p in me.polygons]); MIx=np.array([p.material_index for p in me.polygons]); wheel=np.isin(MIx,[8,9])
    paint=mk('paint',color=(.05,.17,.2),rough=.32,metal=.25); cream=mk('cream',color=(.75,.68,.5),rough=.4); chrome=mk('chrome',color=(.62,.63,.64),rough=.28,metal=.95); chas=mk('chassis',color=(.035,.035,.04),rough=.6,metal=.4); tyre=mk('tyre',color=(.018,.018,.02),rough=.9); rim=mk('rim',color=(.6,.58,.52),rough=.4,metal=.6); lamp=mk('lamp',color=(1,.93,.75),rough=.15); inside=mk('cab',color=(.09,.06,.04),rough=.9)
    pl=mk('t_planks',S+'ph/t/weathered_brown_planks/Diffuse.jpg',S+'ph/t/weathered_brown_planks/nor_gl.jpg',.85,512,256)
    import bmesh
    print('front', [ (round(C[:,i].min(),2),round(C[:,i].max(),2)) for i in range(3)])
    glass=mk('truck_glass',color=(.03,.05,.06),rough=.06); base=[paint,chrome,chrome,glass,inside,lamp,lamp,lamp,tyre,rim]
    me.materials.clear()
    for m in base+[chas,cream]: me.materials.append(m)
    for i,p in enumerate(me.polygons):
        x,y,z=C[i]; k=MIx[i]
        if k==0:
            if (y>2.95 and z<-.55) or z<-.98: k=10                     # frame, tanks and underside
            elif y<-.62 and abs(x)<.62 and -.75<z<-.05: k=1   # grille
            elif z<-.78 and y<-.45: k=1                       # bumper
        p.material_index=min(k,11); p.use_smooth=True
    def part_(mask,nm,ratio):
        q=o.copy(); q.data=me.copy(); bpy.context.scene.collection.objects.link(q); q.name=nm; b=bmesh.new(); b.from_mesh(q.data); bmesh.ops.delete(b,geom=[f for f,k in zip(list(b.faces),mask) if not k],context='FACES'); b.to_mesh(q.data); b.free()
        bpy.context.view_layer.objects.active=q; m=q.modifiers.new('d','DECIMATE'); m.ratio=ratio; bpy.ops.object.modifier_apply(modifier='d'); return q
    zt=C[:,2]<9; body=part_(~wheel&((C[:,1]<3.45)|(C[:,2]<-.55)),'truck_body',.42); s=.52
    ys=C[wheel][:,1]; print('wheel y',np.histogram(ys,12)); groups=[(-9,1.8),(1.8,4.61),(4.61,9)]; W=[]
    for i,(a,b_) in enumerate(groups):
        q=part_(wheel&(C[:,1]>a)&(C[:,1]<=b_),f'truck_wheel{i}',.16); co=np.array([v.co for v in q.data.vertices]); c=(co.min(0)+co.max(0))/2; c[0]=0; print('axle',c,co.min(0),co.max(0)); W.append((q,c))
    zmin=min((np.array([v.co for v in q.data.vertices])[:,2].min()) for q,_ in W); T0=mathutils.Matrix.Scale(s,4)@mathutils.Matrix.Translation((0,-2.9,-zmin))
    body.data.transform(T0)
    for q,c in W: q.data.transform(mathutils.Matrix.Scale(s,4)@mathutils.Matrix.Translation(-V(c))); q.location=T0@V(c)
    # wooden stake bed behind the cab
    vs=[];fs=[];uv=[]
    def bx(c,d):
        r=np.random.default_rng(len(vs)); b=len(vs); x,y,z=[k/2 for k in d]; P=[V((c[0]+i*x,c[1]+j*y,c[2]+k*z)) for i in(-1,1) for j in(-1,1) for k in(-1,1)]; ax=int(np.argmax(d)); u0,v0=r.random(2)
        for f in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)):
            fs.append(tuple(b+i for i in f)); e=[P[i] for i in f]; n=(e[1]-e[0]).cross(e[2]-e[0]); no=max(range(3),key=lambda i:abs(n[i])); others=[i for i in range(3) if i!=no]; ua=ax if ax!=no else others[0]; va=[i for i in others if i!=ua][0]
            uv.extend([(p[ua]/1.6+u0,p[va]/1.6+v0) for p in e])
        vs.extend(P)
    fz=(T0@V((0,4,-.55))).z+.08; y0=(T0@V((0,3.42,0))).y; y1=(T0@V((0,7.25,0))).y; L=y1-y0; cy=(y0+y1)/2; w=1.86; print('bed',y0,y1,fz)
    for i in range(9): bx((-w/2+w*(i+.5)/9,cy,fz),(w/9-.012,L,.06))
    for i in range(4): bx((0,y0+L*(i+.5)/4,fz-.08),(w,.09,.1))
    for z in(.18,.38,.58):
        for sx in(-1,1): bx((sx*(w/2),cy,fz+z),(.035,L+.04,.13))
        for y in(y0,y1): bx((0,y,fz+z),(w,.035,.13))
    for sx in(-1,1):
        for i in range(5): bx((sx*(w/2-.035),y0+.05+(L-.1)*i/4,fz+.34),(.05,.07,.7))
    m2=bpy.data.meshes.new('truck_bed'); m2.from_pydata(vs,[],fs); l=m2.uv_layers.new(name='UVMap')
    for i,u in enumerate(uv): l.data[i].uv=u
    m2.materials.append(pl); bed=bpy.data.objects.new('truck_bed',m2); bpy.context.scene.collection.objects.link(bed); bpy.data.objects.remove(o)
    OUT+= [body,bed]+[q for q,_ in W]; export('truck.glb')
