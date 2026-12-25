# Toolkit for the buildings: photo materials, boxes, beams, roofs, windows, and the final shading and export.
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
import random
random.seed(7); reset(); sc=bpy.context.scene
T=S+'ph/t/'
# ---------- materials: photo textures (colour + normal) ----------
from PIL import Image as PI
def tex(p,size,cs,fn=None,name=''):
    im=PI.open(p).convert('RGB').resize((size,size),PI.LANCZOS)
    if fn: im=PI.fromarray((np.clip(fn((np.asarray(im)/255.).reshape(-1,3)),0,1)*255).astype('u1').reshape(size,size,3))
    q=S+'work/tx/'+name+'.png'; im.save(q); i=bpy.data.images.load(q); i.colorspace_settings.name=cs; i.name=name; return i
lum=lambda a:(a@np.array([.3,.59,.11]))[:,None]
def tint(c,k=1.0,mix=1.0): return lambda a: a*(1-mix)+mix*lum(a)*np.array(c)*k
def mat(name,src,rough=.85,size=768,nsize=512,fn=None,metal=0,nstr=1.0,color=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if color: b.inputs['Base Color'].default_value=(*color,1)
    if src:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=tex(T+src+'/Diffuse.jpg',size,'sRGB',fn,name+'_d'); nt.links.new(t.outputs[0],b.inputs['Base Color'])
        n=nt.nodes.new('ShaderNodeTexImage'); n.image=tex(T+src+'/nor_gl.jpg',nsize,'Non-Color',None,name+'_n'); k=nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value=nstr
        nt.links.new(n.outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],b.inputs['Normal'])
    return m
def redpaint(a):
    l=lum(a); worn=np.clip((a[:,:1]-a[:,2:3]-.12)*6,0,1)   # bare wood shows where the paint is gone
    return (1-worn)*l*np.array([1.05,.26,.19])+worn*a*np.array([.75,.75,.8])
M=dict(
 red=mat('red','distressed_painted_planks',.75,fn=redpaint),
 white=mat('white','white_planks_clean',.7,512,512,fn=tint((1.12,1.1,1.05),1.1,.8)),
 grey=mat('grey','brown_planks_03',.9),
 planks=mat('planks','weathered_brown_planks',.88),
 beam=mat('beam','wood_planks',.8,512,512,fn=lambda a:a*.95),
 stone=mat('stone','rustic_stone_wall',.92),
 plaster=mat('plaster','white_plaster_02',.95,512,512,fn=tint((1.5,1.45,1.32),1.0,.9)),
 yellow=mat('yellow','yellow_plaster',.95,512,512),
 tiles=mat('tiles','clay_roof_tiles_02',.85,fn=lambda a:a*np.array([.92,.95,1.05])),
 mossy=mat('mossy','roof_07',.9),
 shingle=mat('shingle','roof_slates_02',.9),
 thatch=mat('thatch','thatch_roof_angled',1,fn=tint((1.75,1.38,.85),1.1,.85)),
 iron=mat('iron','corrugated_iron_02',.5,512,512,fn=lambda a:a*1.25,metal=.55),
 glass=mat('glass',None,.08,color=(.05,.08,.1)),
 dark=mat('dark',None,.95,color=(.012,.01,.008)),
 steel=mat('steel',None,.45,color=(.42,.44,.46),metal=.8),
 iron2=mat('black',None,.6,color=(.03,.03,.035),metal=.4),
)
TILE=dict(red=1.7,white=1.6,grey=1.5,planks=1.8,beam=1.6,stone=1.9,plaster=2.4,yellow=2.4,tiles=2.0,mossy=1.7,shingle=2.0,thatch=1.6,iron=1.6)
HGRAIN={'planks','beam'}; VGRAIN={'red','white','grey'}   # direction the boards run in the photo
MI=list(M); 
class B:
    def __init__(s,name,maxq=.55): s.n=name; s.v=[]; s.f=[]; s.m=[]; s.uv=[]; s.q=maxq; s.X=mathutils.Matrix()
    def quad(s,p,m,uv=None,grain=None,cut=True):
        """p: 4 corners, counter clockwise. grain: 'u' or 'v' = direction boards should run (p0->p1 is u)."""
        p=[s.X@V(x) for x in p]; du=(p[1]-p[0]).length; dv=(p[3]-p[0]).length
        nu=max(1,math.ceil(du/s.q)) if cut else 1; nv=max(1,math.ceil(dv/s.q)) if cut else 1; t=TILE.get(m,1)
        if uv is None:
            w,h=du/t,dv/t; ox,oy=(random.random(),random.random()) if m in HGRAIN|VGRAIN and min(du,dv)<.5 else (0,0)
            g=grain or ('v' if m in VGRAIN else 'u'); natural='v' if m in VGRAIN else 'u'
            uv=[(ox,oy),(ox+w,oy),(ox+w,oy+h),(ox,oy+h)] if (g==natural) else [(ox,oy),(ox,oy+w),(ox+h,oy+w),(ox+h,oy)]
        b=len(s.v); L=lambda q,a,c:(q[0]*(1-a)+q[1]*a)*(1-c)+(q[3]*(1-a)+q[2]*a)*c
        U=[V((*x,0)) for x in uv]
        for j in range(nv+1):
            for i in range(nu+1): s.v.append(L(p,i/nu,j/nv))
        for j in range(nv):
            for i in range(nu):
                a=b+j*(nu+1)+i; s.f.append((a,a+1,a+nu+2,a+nu+1)); s.m.append(MI.index(m))
                s.uv.append([L(U,x/nu,y/nv)[:2] for x,y in((i,j),(i+1,j),(i+1,j+1),(i,j+1))])
    def tri(s,p,m,uv):
        b=len(s.v); s.v+=[s.X@V(x) for x in p]; s.f.append((b,b+1,b+2)); s.m.append(MI.index(m)); s.uv.append(uv)
    def box(s,c,d,m,rot=None,faces='xXyYzZ',grain=None,cut=True):
        old=s.X; s.X=old@mathutils.Matrix.Translation(c)@(rot.to_4x4() if rot else mathutils.Matrix()); x,y,z=[k/2 for k in d]
        ax=max(range(3),key=lambda i:d[i]) if grain is None else 'xyz'.index(grain)
        g=lambda u,v:'u' if ax==u else 'v' if ax==v else None
        F={'y':([(-x,-y,-z),(x,-y,-z),(x,-y,z),(-x,-y,z)],g(0,2)),'Y':([(x,y,-z),(-x,y,-z),(-x,y,z),(x,y,z)],g(0,2)),
           'X':([(x,-y,-z),(x,y,-z),(x,y,z),(x,-y,z)],g(1,2)),'x':([(-x,y,-z),(-x,-y,-z),(-x,-y,z),(-x,y,z)],g(1,2)),
           'Z':([(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],g(0,1)),'z':([(-x,y,-z),(x,y,-z),(x,-y,-z),(-x,-y,-z)],g(0,1))}
        for k in faces: s.quad(F[k][0],m,grain=F[k][1],cut=cut)
        s.X=old
    def beam(s,a,b,w,h,m='beam',cut=True):
        a,b=V(a),V(b); d=b-a; r=d.to_track_quat('X','Z').to_matrix(); s.box((a+b)/2,(d.length,w,h),m,r,cut=cut)
    def cyl(s,a,b,r,m,n=12,r2=None,caps=True,cap=None,uvn=None):
        a,b=V(a),V(b); d=b-a; R=d.to_track_quat('Z','Y').to_matrix(); r2=r if r2 is None else r2; t=TILE.get(m,1); L=d.length; k=uvn or max(1,round(2*math.pi*r/t)) 
        P=[(a+R@V((math.cos(i/n*2*math.pi)*r,math.sin(i/n*2*math.pi)*r,0)),b+R@V((math.cos(i/n*2*math.pi)*r2,math.sin(i/n*2*math.pi)*r2,0))) for i in range(n+1)]
        for i in range(n): s.quad([P[i][0],P[i+1][0],P[i+1][1],P[i][1]],m,uv=[(i/n*k,0),((i+1)/n*k,0),((i+1)/n*k,L/t),(i/n*k,L/t)],cut=L>.6)
        if caps:
            for c,j in((a,0),(b,1)):
                for i in range(n):
                    q=[P[i][j],P[i+1][j],c]; 
                    if j==0:q=[q[1],q[0],q[2]]
                    ang=lambda p:((R.transposed()@(p-c)).x/t+.5,(R.transposed()@(p-c)).y/t+.5); s.tri(q,cap or m,[ang(p) for p in q])
    def build(s,smooth=False):
        me=bpy.data.meshes.new(s.n); me.from_pydata([tuple(v) for v in s.v],[],s.f); used=sorted(set(s.m)); 
        for i in used: me.materials.append(M[MI[i]])
        l=me.uv_layers.new(name='UVMap'); k=0
        for p,mi,u in zip(me.polygons,s.m,s.uv):
            p.material_index=used.index(mi); p.use_smooth=smooth
            for x in u: l.data[k].uv=x; k+=1
        me.validate(); o=bpy.data.objects.new(s.n,me); sc.collection.objects.link(o); return o
OUT=[]; AO=[]
def done(b,ao=True):
    o=b.build(); OUT.append(o); 
    if ao: AO.append(o)
    return o
def window(b,x,y,z,w,h,frame='white',shut=None,ny=-1,side=None):
    """Window on a wall. side None = front (-y) or back; 'x' = on a side wall."""
    old=b.X
    if side: b.X=b.X@mathutils.Matrix.Translation((x,y,z))@mathutils.Matrix.Rotation(math.radians(90 if side>0 else -90),4,'Z')
    else: b.X=b.X@mathutils.Matrix.Translation((x,y,z))@mathutils.Matrix.Rotation(0 if ny<0 else math.pi,4,'Z')
    b.box((0,-.005,0),(w,.03,h),'glass',faces='y',cut=False)
    for sx in(-1,1): b.box((sx*(w/2+.03),-.04,0),(.08,.1,h+.16),frame,cut=False)
    b.box((0,-.04,h/2+.04),(w+.2,.12,.09),frame,cut=False); b.box((0,-.07,-h/2-.04),(w+.26,.18,.07),frame,cut=False)
    b.box((0,-.025,0),(.035,.04,h),frame,cut=False); b.box((0,-.025,0),(w,.04,.035),frame,cut=False)
    if shut:
        for sx in(-1,1): b.box((sx*(w*.75+.1),-.03,0),(w/2,.05,h+.08),shut,cut=False)
    b.X=old
def door(b,x,y,w,h,m='planks',frame='beam',z=0):
    b.box((x,y-.01,z+h/2),(w,.06,h),m,faces='y',grain='z',cut=False)
    for sx in(-1,1): b.box((x+sx*(w/2+.05),y-.04,z+h/2),(.1,.12,h+.1),frame,cut=False)
    b.box((x,y-.04,z+h+.06),(w+.32,.14,.12),frame,cut=False); b.box((x+w*.36,y-.06,z+h*.48),(.05,.05,.1),'black',cut=False)
MI_fix=None
M['black']=M.pop('iron2'); MI[:]=list(M)
def gable(b,w,d,h,rh,wall,roof,over=.35,th=.12,trim='beam',ends=None):
    """walls w(x) by d(y), ridge along x; roof with overhang, thickness, verge boards and ridge cap."""
    x,y=w/2,d/2; e=ends or wall
    b.box((0,0,h/2),(w,d,h),wall,faces='xXyY',grain='z' if wall in VGRAIN else 'x')
    for s in(-1,1):
        t=TILE[e]; n=7
        for i in range(n):   # gable triangle in strips so its boards line up
            a,c=-y+d*i/n,-y+d*(i+1)/n; za,zc=[h+rh*(1-abs(q)/y) for q in(a,c)]
            p=[(s*x,a,h),(s*x,c,h),(s*x,c,zc),(s*x,a,za)]; uv=[(q[1]/t,q[2]/t) for q in p]
            if e in HGRAIN: pass
            if s<0:p,uv=p[::-1],uv[::-1]
            b.quad(p,e,uv=uv,cut=False)
    L=math.hypot(y,rh); ang=math.atan2(rh,y); ol=over/math.cos(ang)
    for s in(-1,1):
        n=V((0,s*math.sin(ang),math.cos(ang))); lo=V((0,s*(y+over),h-over*math.tan(ang))); hi=V((0,0,h+rh)); X=V((x+over,0,0)); up=n*th
        q=[lo-X,lo+X,hi+X,hi-X]; q=q if s<0 else [lo+X,lo-X,hi-X,hi+X]
        b.quad([p+up for p in q],roof); b.quad([p+n*.0 for p in (q[1],q[0],q[3],q[2])],'planks')
        b.quad([q[0],q[1],q[1]+up,q[0]+up],roof if roof=='thatch' else trim,cut=False)
        for sx in(-1,1):
            r=V((sx*(x+over),0,0)); b.beam(lo+r+n*.02,hi+r+n*.02,.07,.2,trim)
    b.cyl((-x-over,0,h+rh+th*.95),(x+over,0,h+rh+th*.95),.1 if roof!='thatch' else .16,roof if roof in('tiles','mossy','thatch') else 'steel' if roof=='iron' else trim,8)
    for s in(-1,1): # gutter-side rafter tails
        k=int((w+2*over)/.7)
        for i in range(k+1): 
            xx=-x-over+.12+i*(w+2*over-.24)/k; b.beam((xx,s*(y-.02),h-.06),(xx,s*(y+over-.03),h-.06-over*math.tan(ang)*.95),.07,.09,trim,cut=False)
def chimney(b,x,y,z0,z1,w=.55): b.box((x,y,(z0+z1)/2),(w,w,z1-z0),'stone'); b.box((x,y,z1+.05),(w+.14,w+.14,.12),'stone'); b.cyl((x,y,z1+.1),(x,y,z1+.4),.12,'tiles',10,r2=.1,cap='dark')
def plinth(b,w,d,h=.35): b.box((0,0,h/2),(w+.12,d+.12,h),'stone',faces='xXyYZ')
def finish(out,name):
    """Bakes soft contact shading into vertex colours, exports, and renders a contact sheet."""
    # ---------- bake soft contact shading into vertex colours ----------
    gnd=bpy.data.meshes.new('g'); gnd.from_pydata([(-500,-500,0),(500,-500,0),(500,500,0),(-500,500,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',gnd); sc.collection.objects.link(g); g.data.materials.append(M['plaster'])
    sc.render.engine='CYCLES'; sc.cycles.samples=24; white_world(1); sc.world.light_settings.distance=2.2; sc.render.bake.target='VERTEX_COLORS'
    for i,o in enumerate(AO): o.location=(i*16-70,0,0)
    bpy.context.view_layer.update()
    for o in AO:
        a=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); o.data.color_attributes.active_color=a; o.data.color_attributes.render_color_index=0
        for q in sc.objects: q.select_set(q is o)
        bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(type='AO')
        c=np.empty(len(a.data)*4,'f'); a.data.foreach_get('color',c); c=c.reshape(-1,4); c[:,:3]=np.clip(.22+.86*c[:,:3],0,1)**1.25; a.data.foreach_set('color',c.ravel())
    for o in AO: o.location=(0,0,0)
    bpy.data.objects.remove(g)
    for o in OUT:
        if o not in AO:
            a=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.ones(len(a.data)*4,'f')); o.data.color_attributes.active_color=a
    for m in M.values():  # the exporter only writes vertex colours that the material uses
        nt=m.node_tree; p=nt.nodes['Principled BSDF']; l=[k for k in nt.links if k.to_socket==p.inputs['Base Color']]; v=nt.nodes.new('ShaderNodeVertexColor'); v.layer_name='Col'; x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1
        if l: nt.links.new(l[0].from_socket,x.inputs[6])
        else: x.inputs[6].default_value=p.inputs['Base Color'].default_value
        nt.links.new(v.outputs[0],x.inputs[7]); nt.links.new(x.outputs[2],p.inputs['Base Color'])
    for o in OUT: print('OBJ',o.name,sum(len(p.vertices)-2 for p in o.data.polygons))
    for q in sc.objects: q.select_set(q in OUT)
    bpy.ops.export_scene.gltf(filepath=S+'out/'+out,export_format='GLB',use_selection=True,export_animations=False,export_image_format='WEBP',export_image_quality=80,export_vertex_color='MATERIAL')
    bpy.ops.wm.save_as_mainfile(filepath=S+'work/'+name+'.blend')
    # contact sheet
    for i,o in enumerate(OUT): o.location=((i%6)*7.5,(i//6)*9.5,0)
    gnd=bpy.data.meshes.new('g'); gnd.from_pydata([(-50,-50,0),(90,-50,0),(90,60,0),(-50,60,0)],[],[(0,1,2,3)]); g=bpy.data.objects.new('g',gnd); sc.collection.objects.link(g)
    sun=bpy.data.objects.new('s',bpy.data.lights.new('s','SUN')); sun.data.energy=4; sun.data.color=(1,.93,.8); sun.rotation_euler=(.75,.35,0); sc.collection.objects.link(sun)
    sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.55,.7,1,1); sc.world.node_tree.nodes['Background'].inputs[1].default_value=.8
    c=bpy.data.cameras.new('c'); c.lens=45; o=bpy.data.objects.new('c',c); sc.collection.objects.link(o); sc.camera=o; o.location=(17,-34,26); o.rotation_euler=(V((18.5,9,0))-o.location).to_track_quat('-Z','Y').to_euler()
    sc.cycles.samples=20; sc.cycles.use_denoising=True; sc.view_settings.view_transform='Standard'; sc.render.resolution_x=1600; sc.render.resolution_y=900; sc.render.filepath=S+'pv/'+name+'.png'; bpy.ops.render.render(write_still=True)
