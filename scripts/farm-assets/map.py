# The picture map of the valley for the truck's trip, and the truck seen from 24 sides. Usage: map.py [preview]
# Writes work/map.png, work/truck_*.png and prints the road's points on the picture for src/games/farm/route.ts.
from common import *
import random,json
PRE='preview' in sys.argv; reset(); sc=bpy.context.scene; R=random.Random(4); T=S+'ph/t/'; PUB=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/farm/')
W,H=2400,480; SPAN=64.0; DIR=V((0,1,-.95)).normalized(); MID=V((31,0,0))
# ---------- the road ----------
K=np.array([(6.5,-2.2),(9.5,-3.6),(13.5,-2.6),(17,.6),(21,1.9),(25,.2),(28.4,-1.6),(32,-1.9),(35.5,-.2),(38.5,2.2),(42.5,2.3),(46,-.3),(49.5,-2.2),(53,-1.9),(55.2,-1.5)])
def spline(P,n=40):
    P=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(P)-2):
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*(2*P[i]+(P[i+1]-P[i-1])*t+(2*P[i-1]-5*P[i]+4*P[i+1]-P[i+2])*t*t+(3*P[i]-P[i-1]-3*P[i+1]+P[i+2])*t**3))
    return np.array(o+[P[-2]])
ROAD=spline(K); river=lambda y: 30.2+1.7*np.sin(y*.32+.4)+.5*np.sin(y*.8)
def dist(p,L): # distance of points p (n,2) to polyline L
    d=np.full(len(p),1e9)
    for a in L[::3]: d=np.minimum(d,np.hypot(p[:,0]-a[0],p[:,1]-a[1]))
    return d
def vn(x,y,s):
    r=np.random.default_rng(s).random((64,64)); xi=np.floor(x).astype(int); yi=np.floor(y).astype(int); fx=x-xi; fy=y-yi; fx=fx*fx*(3-2*fx); fy=fy*fy*(3-2*fy); g=lambda a,b:r[a%64,b%64]
    return (g(xi,yi)*(1-fx)+g(xi+1,yi)*fx)*(1-fy)+(g(xi,yi+1)*(1-fx)+g(xi+1,yi+1)*fx)*fy
FIELDS=[(14.5,-5.6,5.5,2.6,.15,(.62,.42,.1)),(20.5,-3.6,4.6,2.4,-.2,(.2,.3,.05)),(13,3.6,5.5,3,.1,(.5,.36,.09)),(41,-3.4,5,2.6,.2,(.6,.42,.11)),(47.5,4,5,2.6,-.1,(.24,.34,.06)),(23.5,5.6,4.5,2.4,.2,(.42,.2,.35))]
# ---------- ground ----------
nx,ny=(700,300) if not PRE else (350,150); gx,gy=np.meshgrid(np.linspace(-4,66,nx),np.linspace(-13,24,ny)); P=np.stack([gx.ravel(),gy.ravel()],1)
dr=dist(P,ROAD); dw=np.abs(P[:,0]-river(P[:,1])); hill=np.clip((P[:,1]-5)/9,0,1)**1.5*(1.2+3.6*vn(P[:,0]*.13,P[:,1]*.13,1))+.25*vn(P[:,0]*.4,P[:,1]*.4,2)*np.clip((dr-1)/2,0,1)
bed=np.clip(1-dw/1.9,0,1); bed=bed*bed*(3-2*bed); z=hill*(1-np.clip(1.8-dw/2,0,1))-1.0*bed
crop=np.zeros(len(P)); cc=np.zeros((len(P),3))
for x,y,w,d,a,c in FIELDS:
    u=(P[:,0]-x)*math.cos(a)+(P[:,1]-y)*math.sin(a); v=-(P[:,0]-x)*math.sin(a)+(P[:,1]-y)*math.cos(a); k=(np.abs(u)<w/2)&(np.abs(v)<d/2); crop[k]=1; row=.5+.5*np.sin(v*2*np.pi/.42); cc[k]=np.array(c)*(.55+.6*row[k,None]); z[k]=z[k]+.22*row[k]
def base(x,y): i=min(ny-1,max(0,round((y+13)/37*(ny-1)))); j=min(nx-1,max(0,round((x+4)/70*(nx-1)))); return float(z[i*nx+j])
me=bpy.data.meshes.new('land'); I=np.arange(nx*ny).reshape(ny,nx); F=np.stack([I[:-1,:-1],I[:-1,1:],I[1:,1:],I[1:,:-1]],-1).reshape(-1,4)
me.from_pydata(np.column_stack([P,z]).tolist(),[],F.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(F))
big=vn(P[:,0]*.35,P[:,1]*.35,5); fine=vn(P[:,0]*1.6,P[:,1]*1.6,6); g=np.array([.075,.13,.022])*(1-big[:,None])+np.array([.17,.2,.04])*big[:,None]; g*=(.75+.5*fine[:,None])
mix=lambda a,b,k:a*(1-k[:,None])+b*k[:,None]
rk=np.clip((.78+.18*fine-dr)/.22,0,1); col=mix(g,np.array([.42,.31,.19])*(.8+.35*fine[:,None]),rk); town=np.clip((3.6-np.hypot((P[:,0]-54.5)/1.5,P[:,1]+.8))/.8,0,1); yard=np.clip((2.6-np.hypot((P[:,0]-6)/1.5,P[:,1]+1.6))/.8,0,1); col=mix(col,np.array([.36,.3,.23])*(.8+.35*fine[:,None]),np.maximum(town,yard*.8))
col=np.where(crop[:,None]>0,cc*(.8+.4*fine[:,None]),col); col=mix(col,np.array([.3,.25,.16]),np.clip(bed*1.6-.25,0,1))
at=me.color_attributes.new('c','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.column_stack([col,np.ones(len(P))]).ravel())
land=bpy.data.objects.new('land',me); sc.collection.objects.link(land)
def nodes(n):
    m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree,m.node_tree.nodes['Principled BSDF']
m,nt,b=nodes('land'); vc=nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name='c'; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(PUB+'grass.webp'); tc=nt.nodes.new('ShaderNodeTexCoord'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.35,.35,1); nt.links.new(tc.outputs['Object'],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0])
bw=nt.nodes.new('ShaderNodeRGBToBW'); nt.links.new(t.outputs[0],bw.inputs[0]); ma=nt.nodes.new('ShaderNodeMapRange'); ma.inputs[2].default_value=.25; ma.inputs[3].default_value=.45; ma.inputs[4].default_value=1.7; ma.inputs[1].default_value=.0; nt.links.new(bw.outputs[0],ma.inputs[0])
mu=nt.nodes.new('ShaderNodeVectorMath'); mu.operation='MULTIPLY'; nt.links.new(vc.outputs[0],mu.inputs[0]); nt.links.new(ma.outputs[0],mu.inputs[1]); nt.links.new(mu.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.95; me.materials.append(m)
bpy.ops.mesh.primitive_plane_add(size=1,location=(30,4,-.42)); o=bpy.context.object; o.scale=(14,40,1); m,nt,b=nodes('water'); b.inputs['Base Color'].default_value=(.03,.13,.17,1); b.inputs['Roughness'].default_value=.08; n=nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=22; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; nt.links.new(n.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],b.inputs['Normal']); o.data.materials.append(m)
# ---------- buildings, trees, props ----------
def bring(f): return {o.name.split('.')[0]:o for o in gltf(S+'out/'+f+'.glb') if o.type=='MESH'}
BL=bring('buildings'); FA=bring('factories'); TR=bring('trees'); PR=bring('props'); TK=bring('truck'); TKL={k:o.matrix_world.translation.copy() for k,o in TK.items()}; ALL=[*BL.values(),*FA.values(),*TR.values(),*PR.values(),*TK.values()]
for o in ALL: o.parent=None; o.matrix_world=mathutils.Matrix(); o.hide_render=True
def put(src,x,y,ry=0,s=1.0,dz=0,m=None):
    o=bpy.data.objects.new('i',src.data); sc.collection.objects.link(o); o.location=(x,y,base(x,y)+dz); o.rotation_euler=(0,0,ry); o.scale=(s,s,s); return o
lm,nt,b=nodes('leaf'); t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(PUB+'leaf.webp'); inf=nt.nodes.new('ShaderNodeObjectInfo'); ramp=nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.elements[0].color=(.8,1.1,.5,1); ramp.color_ramp.elements[1].color=(1.45,1.4,.62,1); nt.links.new(inf.outputs['Random'],ramp.inputs[0]); mu=nt.nodes.new('ShaderNodeVectorMath'); mu.operation='MULTIPLY'; nt.links.new(t.outputs[0],mu.inputs[0]); nt.links.new(ramp.outputs[0],mu.inputs[1]); nt.links.new(mu.outputs[0],b.inputs['Base Color']); nt.links.new(t.outputs[1],b.inputs['Alpha']); b.inputs['Roughness'].default_value=.9
nt.links.new(mu.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=.42; up=nt.nodes.new('ShaderNodeCombineXYZ'); up.inputs[0].default_value=-.35; up.inputs[1].default_value=-.25; up.inputs[2].default_value=.9; nt.links.new(up.outputs[0],b.inputs['Normal']) # thin leaves glow and are lit alike from both sides
for k in('oak_leaves','elm_leaves','oak_far','elm_far','bush'):
    TR[k].data.materials.clear(); TR[k].data.materials.append(lm)
used=[]
def tree(x,y,s,k=None):
    k=k or R.choice(['oak','elm']); a=R.uniform(0,6.28); put(TR[k+'_trunk'],x,y,a,s); put(TR[k+'_leaves'],x,y,a,s); used.append((x,y))
s=.62 # buildings are drawn smaller than the road, like on a map
def house(n,x,y,ry=0,k=s): put((BL.get(n) or FA[n]),x,y,ry,k); used.append((x,y))
house('barn',4.2,.6,.3,.72); house('house',8.6,.9,-.3,.66); house('store',9.4,-1.2,-.5,.6); house('coop',5.6,-1.5,.1,.8); house('silo',1.9,1.4,0,.66); house('bakery',1.5,-2.2,.5,.6); put(FA['bakery_sails'],1.5+.93*math.sin(.5)*.6*1.6,-2.2-.93*math.cos(.5)*.6*1.6,.5,.6,4.45*.6)
for n,x,y,r,k in [('home_a',50.4,1.6,.3,.7),('home_b',53.2,2.6,.05,.72),('home_c',57,2.6,-.2,.7),('home_d',59.4,1.6,-.4,.72),('home_b',60.8,-1.4,-1.1,.7),('home_a',49.6,4.6,.2,.68),('home_a',58.8,5.2,-.2,.7),('home_c',52.2,-5,2.9,.66),('home_a',57.4,-5.2,3.3,.66),('home_b',36.6,4.4,.3,.62),('home_d',18.2,5,-.2,.62),('home_c',24,-6.4,.3,.6),('weaver',44.6,5.6,.1,.6),('home_a',62.6,3.4,-.6,.7)]: house(n,x,y,r,k)
for x,y in [(12.2,-4.6),(15.6,-4),(41.5,-1.4),(12.4,2.2),(43.3,-2)]: put(BL['bale'],x,y,R.uniform(0,3),.62)
def solid(n,c,rough=.8):
    m,nt,b=nodes(n); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; return m
wood=solid('wood',(.2,.12,.06)); stone=BL['well'].data.materials[0]; redm=solid('cr',(.55,.05,.03)); whitem=solid('cw',(.8,.76,.66)); blue=solid('cb',(.06,.16,.4)); green=solid('cg',(.08,.28,.1)); slate=solid('slate',(.12,.14,.18),.6)
def box(x,y,z0,w,d,h,mat,ry=0,rx=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z0+h/2),rotation=(rx,0,ry)); o=bpy.context.object; o.scale=(w,d,h); o.data.materials.append(mat); return o
# market stalls with striped awnings round the square
for x,y,a,mc in [(51.6,-.1,.25,redm),(53.4,.4,.08,blue),(55.4,.4,-.05,green),(57.3,-.1,-.25,redm),(57.8,-2.6,-.5,blue)]:
    c,sn=math.cos(a),math.sin(a); L=lambda u,v:(x+c*u-sn*v,y+sn*u+c*v)
    box(*L(0,0),0,1.3,.55,.5,wood,a)
    for u in(-.7,.7):
        for v,h in((-.5,1.05),(.45,1.4)): box(*L(u,v),0,.07,.07,h,wood,a)
    for i in range(6): box(*L(-.75+.25*i+.125,-.05),1.24,.25,1.25,.05,mc if i%2 else whitem,a,.33)
    for i in range(5):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=.11,location=(*L(-.5+i*.25,-.05),.58)); bpy.context.object.data.materials.append([redm,solid('o',(.8,.35,.04)),green,solid('y',(.85,.6,.1)),redm][i])
# church with a slate spire
cx,cy=55.6,5; h0=base(cx,cy); box(cx,cy,h0,3.4,1.9,1.5,whitem); 
for sd in(-1,1): box(cx,cy+sd*.62,h0+1.45,3.6,1.65,.1,slate,0,-sd*.72)
box(cx-2.1,cy,h0,1.2,1.2,2.7,whitem); bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=1.0,depth=1.7,location=(cx-2.1,cy,h0+3.5),rotation=(0,0,math.pi/4)); bpy.context.object.data.materials.append(slate); used.append((cx,cy)); used.append((cx-2,cy))
# stone bridge
rx0=float(river(-1.75)); 
for x in np.linspace(rx0-2.5,rx0+2.5,11):
    u=(x-rx0)/2.5; zz=.34*(1-u*u); i=np.argmin(np.abs(ROAD[:,0]-x)); y=ROAD[i,1]; box(x,y,zz-.28,.54,1.5,.3,wood)
    for sd in(-.75,.75): box(x,y+sd,zz-.9,.54,.16,1.25,stone)
for u in(-1.1,1.1): box(rx0+u,-1.75,-1.2,.45,1.6,1.3,stone)
# woods: thick at the back and in the middle, open along the road
n=0
for _ in range(9000):
    x,y=R.uniform(-3,65),R.uniform(-11,19); p=np.array([[x,y]]); d=dist(p,ROAD)[0]
    front=y<0; need=1.5+(1.5 if front else 0)
    if d<need or abs(x-river(y))<2.3 or any(abs(x-f[0])<f[2]/2+.8 and abs(y-f[1])<f[3]/2+.9 for f in FIELDS) or any(math.hypot(x-a,y-c)<(1.25 if i>40 else 2.3) for i,(a,c) in enumerate(used)): continue
    # trees in front must not hide the road or the houses
    if any(abs(x-q[0])<1.7 and 0<q[1]-y<2.6 for q in ROAD[::6]): continue
    if 47<x<63 and -7<y<7.5: continue
    dens=.1+.75*np.clip((y-5)/5,0,1)+.6*np.exp(-((x-37)/3.6)**2)+(.45 if y<-6 else 0)
    if R.random()>dens: continue
    tree(x,y,R.uniform(.3,.46)); n+=1
    if n>(430 if not PRE else 200): break
for _ in range(70):
    x,y=R.uniform(-2,64),R.uniform(-8,9); 
    if dist(np.array([[x,y]]),ROAD)[0]>1.2 and abs(x-river(y))>1.9 and not(47<x<63): put(TR['bush'],x,y,R.uniform(0,6),R.uniform(.35,.7))
for o in [o for o in sc.objects if abs(o.location.x-41.3)<2.2 and abs(o.location.y+1.5)<1.6]: # a tree here hid the road
  print('NEAR',o.name,o.data.name if o.data else '',[round(v,2) for v in o.location])
  if o.data and any(k in o.data.name.lower() for k in ('oak','elm','tree','trunk','leaf','leaves','bark','branch')): bpy.data.objects.remove(o)
print('TREES',n)
# ---------- light, camera ----------
white_world(1); bg=sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value=(.62,.78,1,1); bg.inputs[1].default_value=.75
sl=bpy.data.objects.new('sun',bpy.data.lights.new('sun','SUN')); sl.data.energy=5.2; sl.data.color=(1,.86,.66); sl.data.angle=.03; sl.rotation_euler=(.75,-.62,0); sc.collection.objects.link(sl)
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=SPAN; cd.clip_end=400; cam=bpy.data.objects.new('c',cd); sc.collection.objects.link(cam); sc.camera=cam; cam.location=MID-DIR*90; cam.rotation_euler=DIR.to_track_quat('-Z','Y').to_euler()
sc.render.engine='CYCLES'; sc.cycles.samples=16 if PRE else 72; sc.cycles.use_denoising=True; sc.cycles.max_bounces=4; sc.cycles.transparent_max_bounces=12; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'; sc.render.resolution_x=W//(2 if PRE else 1); sc.render.resolution_y=H//(2 if PRE else 1); sc.render.filepath=S+'work/map.png'
bpy.context.view_layer.update(); from bpy_extras.object_utils import world_to_camera_view as w2c
step=np.concatenate([[0],np.cumsum(np.hypot(*np.diff(ROAD,axis=0).T))]); out=[]
for d in np.linspace(0,step[-1],61):
    x=np.interp(d,step,ROAD[:,0]); y=np.interp(d,step,ROAD[:,1]); u=(x-rx0)/2.5; zz=.36*(1-u*u) if abs(u)<1 else 0; q=w2c(sc,cam,V((x,y,zz))); e=min(step[-1],d+.4); b0=max(0,d-.4); dx=np.interp(e,step,ROAD[:,0])-np.interp(b0,step,ROAD[:,0]); dy=np.interp(e,step,ROAD[:,1])-np.interp(b0,step,ROAD[:,1]); out.append((round(q.x*100,2),round((1-q.y)*100,2),round(math.degrees(math.atan2(dy,dx)))))
json.dump(out,open(S+'work/route.json','w')); print('ROUTE',out[:3],out[-2:])
if 'patch' in sys.argv: sc.render.use_border=True; sc.render.border_min_x,sc.render.border_max_x,sc.render.border_min_y,sc.render.border_max_y=1470/W,1790/W,1-340/H,1-110/H; sc.render.filepath=S+'work/patch.png' # only one corner again
if 'truck' not in sys.argv: bpy.ops.render.render(write_still=True); sys.exit()
# The truck alone, from 24 headings, in the same light.
for o in sc.objects: o.hide_render=o.type=='MESH'
r=bpy.data.objects.new('r',None); sc.collection.objects.link(r)
for k,src in TK.items():
    o=src.copy(); sc.collection.objects.link(o); o.hide_render=False; o.parent=r; o.location=TKL[k]; o.rotation_euler=(0,0,0)
for x,z,q in((-.45,-.7,1.35),(.4,-.85,1.35),(-.35,-1.45,1.35),(.45,-1.6,1.35)):
    o=bpy.data.objects.new('i',PR['wooden_crate_01'].data); sc.collection.objects.link(o); o.parent=r; o.location=(x,-z,.78); o.scale=(q,q,q)
sc.render.film_transparent=True; sc.render.image_settings.color_mode='RGBA'; sc.render.resolution_x=sc.render.resolution_y=160; cd.ortho_scale=5.4; cam.location=V((0,0,.8))-DIR*90; sc.cycles.samples=32
for i in range(24):
    r.rotation_euler=(0,0,math.radians(i*15+90)); sc.render.filepath=S+f'work/truck_{i:02d}.png'; bpy.ops.render.render(write_still=True)
