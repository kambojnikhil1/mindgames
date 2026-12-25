# Sheep, fox, dog and pig from plain CC0 body shapes: fur or wool texture, painted coat, and leg/neck/tail bones
# that the game moves itself. Also gives the cow walking legs. Usage: critters.py sheep|fox|dog|pig|cow
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
from PIL import Image as PI
which=sys.argv[1]; sc=None; HORN=1.125
SRC=dict(sheep='goat_0.blend',fox='wolf/wolf.blend',dog='wolf/wolf.blend',pig='pig.blend')
HT=dict(sheep=1.0,fox=.72,dog=.86,pig=.86,cow=1.55)[which]
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def fur_tex(name,size=512,n=26000,ln=26,seed=3):
    """Streaks of hair running up the picture, tiling."""
    r=np.random.default_rng(seed); a=np.zeros((size,size),'f')
    x=r.uniform(0,size,n); y=r.uniform(0,size,n); k=r.uniform(-1,1,n); dx=r.normal(0,.12,n)
    for i in range(ln): np.add.at(a,((y+i).astype(int)%size,(x+dx*i).astype(int)%size),k*math.sin(math.pi*i/ln))
    a/=a.std(); b=np.clip(.74+a*.085,0,1); PI.fromarray((np.repeat(b[...,None],3,2)*255).astype('u1')).save(S+f'work/tx/{name}_d.png')
    gx=np.roll(a,-1,1)-np.roll(a,1,1); gy=np.roll(a,-1,0)-np.roll(a,1,0); n_=np.stack([-gx*.22,gy*.22,np.ones_like(a)],-1); n_/=np.linalg.norm(n_,axis=-1,keepdims=True)
    PI.fromarray(((n_*.5+.5)*255).astype('u1')).save(S+f'work/tx/{name}_n.png')
def wool_tex(size=512,n=900,seed=2):
    """Little curled locks of wool, tiling."""
    r=np.random.default_rng(seed); yy,xx=np.mgrid[0:size,0:size].astype('f'); h=np.zeros((size,size),'f')
    for _ in range(n):
        cx,cy=r.uniform(0,size,2); R=r.uniform(13,24); t0=r.uniform(0,6.28); w=int(R)+1
        ix=(np.arange(int(cx)-w,int(cx)+w+1))%size; iy=(np.arange(int(cy)-w,int(cy)+w+1))%size
        gx,gy=np.meshgrid(np.arange(int(cx)-w,int(cx)+w+1)-cx,np.arange(int(cy)-w,int(cy)+w+1)-cy); d=np.hypot(gx,gy)/R; a=np.arctan2(gy,gx)
        dome=np.sqrt(np.clip(1-d*d,0,1))*(.75+.25*np.sin(a*1+d*9+t0)); h[np.ix_(iy,ix)]=np.maximum(h[np.ix_(iy,ix)]*.985,dome*r.uniform(.7,1))
    h+=r.normal(0,.035,h.shape); g=np.clip(.52+.5*h,0,1); PI.fromarray((np.repeat(g[...,None],3,2)*255).astype('u1')).save(S+'work/tx/wool_d.png')
    k=5; gx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*k; q=np.stack([-gx,gy,np.ones_like(h)],-1); q/=np.linalg.norm(q,axis=-1,keepdims=True); PI.fromarray(((q*.5+.5)*255).astype('u1')).save(S+'work/tx/wool_n.png')
def mat(name,d,n,rough):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough
    t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(d); v=nt.nodes.new('ShaderNodeVertexColor'); v.layer_name='Col'
    x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; nt.links.new(t.outputs[0],x.inputs[6]); nt.links.new(v.outputs[0],x.inputs[7]); nt.links.new(x.outputs[2],b.inputs['Base Color'])
    if n: i=nt.nodes.new('ShaderNodeTexImage'); i.image=bpy.data.images.load(n); i.image.colorspace_settings.name='Non-Color'; k=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(i.outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal'])
    return m
def modapply(o,kind,**k):
    m=o.modifiers.new('m',kind)
    for a,b in k.items(): setattr(m,a,b)
    bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='m')
if which!='cow':
    bpy.ops.wm.open_mainfile(filepath=S+'oga/n/'+SRC[which],load_ui=False,use_scripts=False); sc=bpy.context.scene
    o=[q for q in sc.objects if q.type=='MESH' and q.name in('goat','Wolf','Cylinder.001')][0]
    if bpy.context.mode!='OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
    for m in list(o.modifiers):
        if m.type=='ARMATURE': o.modifiers.remove(m)
        else: bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier=m.name)
    o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=mathutils.Matrix()
    for q in list(sc.objects):
        if q is not o: bpy.data.objects.remove(q)
    if which=='sheep':   # drop the horns: separate pieces that stick out above the head
        import bmesh; b=bmesh.new(); b.from_mesh(o.data); seen=set(); isl=[]
        for v in b.verts:
            if v in seen: continue
            st=[v]; seen.add(v); g=[]
            while st:
                a=st.pop(); g.append(a)
                for e in a.link_edges:
                    c=e.other_vert(a)
                    if c not in seen: seen.add(c); st.append(c)
            isl.append(g)
        big=max(isl,key=len); ZT=HORN
        print('high', sorted([(round(v.co.y,2),round(abs(v.co.x),2),round(v.co.z,2)) for v in big if v.co.z>1.0 and v.co.y<-.55])[::3])
        bmesh.ops.delete(b,geom=[v for v in big if v.co.z>ZT and v.co.y<-.5],context='VERTS'); bmesh.ops.holes_fill(b,edges=[e for e in b.edges if e.is_boundary],sides=0); bmesh.ops.triangulate(b,faces=[q for q in b.faces if len(q.verts)>4])
        b.to_mesh(o.data); b.free()
    sub={'sheep':1,'fox':1,'dog':1,'pig':0}[which]
    if sub: modapply(o,'SUBSURF',levels=sub)
    me=o.data; co=np.array([v.co for v in me.vertices]); k=HT/np.ptp(co[:,2]); c=(co.min(0)+co.max(0))/2
    me.transform(mathutils.Matrix.Scale(k,4)@mathutils.Matrix.Translation((-c[0],-c[1],-co[:,2].min())))
else:
    reset(); sc=bpy.context.scene; obs=gltf(S+'out/cow.glb'); o=[q for q in obs if q.type=='MESH'][0]
    for m in list(o.modifiers): o.modifiers.remove(m)
    o.data.transform(o.matrix_world); o.parent=None; o.matrix_world=mathutils.Matrix(); o.vertex_groups.clear()
    for q in list(sc.objects):
        if q is not o: bpy.data.objects.remove(q)
me=o.data; o.name=which; co=np.array([v.co for v in me.vertices]); H=co[:,2].max(); y0,y1=co[:,1].min(),co[:,1].max(); L=y1-y0
nr=np.array([v.normal for v in me.vertices]); x,y,z=co.T; f=lambda t:y0+t*L; Y=(y-y0)/L; Z=z/H
if which=='pig':  # rounder, less toy-like: slimmer snout end, bigger belly
    pass
# feet
foot=co[z<.05*H]; my=(foot[:,1].min()+foot[:,1].max())/2; F={}
for n,sx,fr in(('fl',1,1),('fr',-1,1),('bl',1,0),('br',-1,0)):
    q=foot[(foot[:,0]*sx>0)&((foot[:,1]<my) if fr else (foot[:,1]>my))]; F[n]=q.mean(0)
print(which,'size',np.ptp(co,0).round(2),'feet',{a:b.round(2).tolist() for a,b in F.items()},'polys',len(me.polygons))
CFG=dict( # neck pivot (y,z), head pivot, tail pivot as fractions; hip and knee heights; how far up the legs move
 sheep=dict(neck=(.27,.68),head=(.13,.80),tail=(.93,.72),hip=.46,knee=.22),
 fox=dict(neck=(.34,.68),head=(.20,.82),tail=(.80,.72),hip=.52,knee=.26),
 dog=dict(neck=(.34,.68),head=(.20,.82),tail=(.80,.72),hip=.52,knee=.26),
 pig=dict(neck=(.30,.55),head=(.2,.6),tail=(.95,.7),hip=.40,knee=.2),
 cow=dict(neck=(.30,.68),head=(.17,.72),tail=(.93,.83),hip=.50,knee=.27))[which]
TAIL=np.zeros(len(co))
if which in('fox','dog'):
    import heapq
    nb=[[] for _ in co]
    for e in me.edges: a,b=e.vertices; d=float(np.linalg.norm(co[a]-co[b])); nb[a].append((b,d)); nb[b].append((a,d))
    c_=np.nonzero((np.abs(x)<.004)&(Y>.8))[0]; tip=c_[np.argmin(np.where(True,z[c_],9))]; top=c_[np.argmax(y[c_])]; print('tail tip',co[tip].round(2),Y[tip].round(2),'rump',co[top].round(2))
    D=np.full(len(co),9.); D[tip]=0; hq=[(0.,int(tip))]
    while hq:
        d,i=heapq.heappop(hq)
        if d>D[i]: continue
        for j,e in nb[i]:
            if d+e<D[j]: D[j]=d+e; heapq.heappush(hq,(d+e,j))
    TL=.50*H; TAIL=ss(TL,TL-.10*H,D)
    m=TAIL>0; fat=(1.9 if which=='fox' else 1.45); mid=np.zeros_like(co); 
    for i in np.nonzero(m)[0]: w_=np.exp(-((z[m]-z[i])/(.05*H))**2); mid[i]=(co[m]*w_[:,None]).sum(0)/w_.sum()
    taper=1+(fat-1)*np.sin(np.clip(D/TL,0,1)*math.pi)**.6; co[m,0]=co[m,0]*taper[m]; co[m,1]=mid[m,1]+(co[m,1]-mid[m,1])*(1+(taper[m]-1)*.8)
    for v,c in zip(me.vertices,co): v.co=c
    me.update(); nr=np.array([v.normal for v in me.vertices]); x,y,z=co.T
if which=='sheep':  # wool: swell the body, leave face and legs bare
    leg=ss(.50,.40,Z); face=np.maximum(ss(.27,.21,Y)*ss(.60,.68,Z),ss(.14,.10,Y)); wool=(1-leg)*(1-face); 
    lump=np.sin(x*31+y*7)*np.sin(y*29+z*5)*np.sin(z*33+x*9); co=co+nr*((.075+.018*lump)*wool)[:,None]
    for v,c in zip(me.vertices,co): v.co=c
    me.update(); nr=np.array([v.normal for v in me.vertices]); x,y,z=co.T
if which!='cow':
    rgb=np.zeros((len(co),3)); mix=lambda a,b,t:a*(1-t[:,None])+np.array(b)*t[:,None]; rn=np.random.default_rng(4).normal(0,1,len(co)); noise=np.sin(x*23+y*11)*np.sin(y*17-z*13)
    if which=='sheep':
        rgb[:]=(1.05,.99,.88); rgb=mix(rgb,(.8,.7,.55),ss(.55,.42,Z)*.6); bare=1-wool; rgb=mix(rgb,(.045,.038,.034),ss(.35,.75,bare))
    if which=='fox':
        rgb[:]=(.80,.30,.075); rgb=mix(rgb,(.5,.17,.05),ss(.5,.95,nr[:,2])*.55); rgb=mix(rgb,(.95,.86,.74),ss(-.25,-.7,nr[:,2])*(Z>.3)); rgb=mix(rgb,(.95,.88,.78),ss(.42,.30,Y)*ss(.66,.5,Z)*(Z>.35)); rgb=mix(rgb,(.035,.025,.02),ss(.36,.24,Z)*(TAIL<.1)); rgb=mix(rgb,(.03,.025,.025),ss(.035,.01,Y))
        rgb=mix(rgb,(.96,.92,.85),(TAIL>0)*ss(.17,.12,D)); rgb=mix(rgb,(.95,.88,.78),ss(.13,.05,Y)*ss(.72,.62,Z))
    if which=='dog':
        rgb[:]=(.06,.05,.047); w=np.maximum.reduce([ss(.30,.18,Z)*(TAIL<.1),ss(.40,.32,Y)*ss(.74,.58,Z),(TAIL>0)*ss(.15,.1,D),(np.abs(x)<.03)*ss(.24,.16,Y)*1.,ss(.36,.33,Y)*ss(.25,.28,Y)*.95]); rgb=mix(rgb,(.93,.9,.84),np.clip(w,0,1))
    if which=='pig':
        rgb[:]=(1.12,.66,.55); rgb=mix(rgb,(.95,.48,.4),np.clip(noise*.5,0,1)*.5); rgb=mix(rgb,(1.2,.55,.48),ss(.09,.03,Y)); rgb=mix(rgb,(.42,.3,.2),ss(.22,.02,Z)*.85); rgb=mix(rgb,(.5,.36,.26),ss(.0,-.8,nr[:,2])*.45); rgb=mix(rgb,(1.25,.6,.5),(Z>.8)*(Y<.3)*.3)
    rgb*=(1+rn*.035)[:,None]; rgb*=(.72+.28*ss(-.9,.3,nr[:,2]))[:,None]
    a=me.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.c_[np.clip(rgb,0,1.3),np.ones(len(rgb))].astype('f').ravel()); me.color_attributes.active_color=a
    if which=='sheep': wool_tex(); M=[mat('sheep',S+'work/tx/wool_d.png',S+'work/tx/wool_n.png',.95)]; T=.8
    else: fur_tex(which,n=26000 if which!='pig' else 5000,ln=26 if which!='pig' else 12); M=[mat(which,S+f'work/tx/{which}_d.png',S+f'work/tx/{which}_n.png',.8 if which!='pig' else .6)]; T=.42 if which!='pig' else .5
    me.materials.clear(); me.materials.append(M[0])
    for l in list(me.uv_layers): me.uv_layers.remove(l)
    uv=me.uv_layers.new(name='UVMap')
    for p in me.polygons:     # hair runs along the body and down the legs
        p.use_smooth=True; p.material_index=0; n=p.normal; cz=p.center.z/H; leg=cz<CFG['hip']*.9
        for li in p.loop_indices:
            q=co[me.loops[li].vertex_index]; u=q[1] if leg and abs(n.x)>abs(n.y) else q[0] if abs(n.z)>abs(n.x) or leg else q[2]; uv.data[li].uv=(u/T,(q[2] if leg else q[1])/T)
    me.update()
    eye={'fox':(.036,.135,.845,.016),'dog':(.044,.135,.845,.018),'pig':(.105,.17,.70,.014),'sheep':(.075,.10,.83,.017)}[which]
    em=bpy.data.materials.new(which+'_eye'); em.use_nodes=True; b=em.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.02,.012,.008,1); b.inputs['Roughness'].default_value=.08; me.materials.append(em)
    from mathutils.bvhtree import BVHTree; tree=BVHTree.FromPolygons([tuple(c) for c in co],[tuple(p.vertices) for p in me.polygons])
    for sx in(-1,1):      # put each eye exactly on the skin
        h=tree.ray_cast(V((sx*1,f(eye[1]),eye[2]*H)),V((-sx,0,0)))[0]
        if h is None: print('no eye'); continue
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=7,radius=eye[3],location=h-V((sx*eye[3]*.45,0,0))); e=bpy.context.object; e.data.materials.append(em); ea=e.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); ea.data.foreach_set('color',np.ones(len(ea.data)*4,'f'))
        for p in e.data.polygons:p.use_smooth=True
        for q in sc.objects:q.select_set(q in(e,o))
        bpy.context.view_layer.objects.active=o; bpy.ops.object.join()
co=np.array([v.co for v in me.vertices]); x,y,z=co.T; Y=(y-y0)/L; Z=z/H
# bones
ad=bpy.data.armatures.new('rig'); ar=bpy.data.objects.new(which+'_rig',ad); sc.collection.objects.link(ar); bpy.context.view_layer.objects.active=ar; bpy.ops.object.mode_set(mode='EDIT')
def bone(n,p,par=None):
    e=ad.edit_bones.new(n); e.head=p; e.tail=V(p)+V((0,0,.15)); e.parent=ad.edit_bones[par] if par else None; e.roll=0
bone('body',(0,f(.6),.6*H)); yz=lambda k:(0,f(CFG[k][0]),CFG[k][1]*H)
bone('neck',yz('neck'),'body'); bone('head',yz('head'),'neck'); bone('tail',yz('tail'),'body')
for n,c in F.items(): bone('leg_'+n,(c[0],c[1],CFG['hip']*H),'body'); bone('shin_'+n,(c[0],c[1],CFG['knee']*H),'leg_'+n)
bpy.ops.object.mode_set(mode='OBJECT')
n0,h0,t0=CFG['neck'],CFG['head'],CFG['tail']; W={}
W['neck']=ss(n0[0]+.10,n0[0]-.07,Y)*ss(CFG['hip']+.02,CFG['hip']+.2,Z); W['head']=ss(h0[0]+.05,h0[0]-.04,Y)*W['neck']
if which=='cow': W['tail']=ss(t0[0]-.002,t0[0]+.02,Y)*ss(t0[1]+.03,t0[1]-.08,Z)*(np.abs(x)<.13)*(z>.35)
elif which in('fox','dog'): W['tail']=np.r_[TAIL,np.zeros(len(co)-len(TAIL))]
else: W['tail']=ss(t0[0]-.01,t0[0]+.03,Y)*(np.abs(x)<.06)*(Z>.6)
hip,kn=CFG['hip'],CFG['knee']; low=ss(hip+.08,hip-.08,Z)*(1-W['tail'])*(1-W['neck']); shin=ss(kn+.035,kn-.035,Z)
near=(y<my).astype(float); near=ss(my+.02*L,my-.02*L,y)
for n in F:
    g=low*(ss(-.012,.012,x*(1 if n[1]=='l' else -1)))*(near if n[0]=='f' else 1-near); W['leg_'+n]=g*(1-shin); W['shin_'+n]=g*shin
W['neck']=W['neck']-W['head']; tot=sum(W.values()); W['body']=np.clip(1-tot,0,1); 
for n,w in W.items():
    g=o.vertex_groups.new(name=n)
    for i in np.nonzero(w>.002)[0]: g.add([int(i)],float(w[i]),'REPLACE')
md=o.modifiers.new('a','ARMATURE'); md.object=ar; o.parent=ar
for q in sc.objects: q.select_set(q in(o,ar))
bpy.context.view_layer.objects.active=ar
bpy.ops.export_scene.gltf(filepath=S+f'out/{which if which!="cow" else "cow2"}.glb',export_format='GLB',use_selection=True,export_animations=False,export_image_format='WEBP',export_image_quality=80,export_apply=False,**({} if which=='cow' else dict(export_vertex_color='MATERIAL')))
# preview, mid-stride
pb=ar.pose.bones
for n,a in(('leg_fl',.45),('leg_br',.45),('leg_fr',-.4),('leg_bl',-.4),('neck',.35),('tail',1.1 if which in('fox','dog') else -.2)): pb[n].rotation_mode='XYZ'; pb[n].rotation_euler=(a,0,0)
white_world(.8); s=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); s.data.energy=3; s.rotation_euler=(.6,.5,0); sc.collection.objects.link(s)
R=max(L,H)*1.25; ortho((0,f(.5),H*.5),(-1,1,-.45),'Y',R,560,560,S+f'pv/k_{which}.png',12)
