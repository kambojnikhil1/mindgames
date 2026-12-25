# Windmill bakery, dairy, weaving mill, tractor, silo and the goods they make.
# Moving parts are separate objects: the game turns them while a factory is working.
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
import kit
def add(name,*a,tile=1.6,**k): M[name]=mat(name,*a,**k); MI.append(name); TILE[name]=tile
add('brick','red_brick_03',.9,tile=1.7,fn=lambda a:np.clip(a*np.array([1.55,1.4,1.3]),0,1)); add('wbrick','whitewashed_brick',.85,512,512,tile=1.9); add('gmetal','green_metal_rust',.55,512,512,tile=1.5,metal=.3); add('rust','rusty_metal_02',.75,512,512,tile=1.4,metal=.4)
add('chrome',None,.2,color=(.72,.73,.75),metal=1); add('copper',None,.3,color=(.72,.33,.17),metal=1); add('enamel',None,.35,color=(.05,.16,.2),metal=.2); add('tractor',None,.33,color=(.36,.035,.02),metal=.15); add('cream',None,.4,color=(.8,.72,.52)); add('rubber',None,.92,color=(.02,.02,.021))
add('wool',None,1,color=(.83,.78,.68)); add('cloth',None,.95,color=(.09,.18,.36)); add('cloth2',None,.95,color=(.55,.1,.09)); add('cheese',None,.5,color=(.86,.55,.13)); add('cut',None,.6,color=(.93,.76,.36)); add('crust',None,.7,color=(.44,.2,.06)); add('icing',None,.45,color=(.93,.87,.78)); add('berry',None,.25,color=(.5,.02,.03)); add('canvas',None,.95,color=(.78,.72,.58))
TAU=2*math.pi
def ring(b,r0,z0,r1,z1,m,n=8,rot=0,t=None):
    t=t or TILE.get(m,1)
    for i in range(n):
        a,c=rot+i/n*TAU,rot+(i+1)/n*TAU; p=[(math.cos(q)*r,math.sin(q)*r,z) for q,r,z in((a,r0,z0),(c,r0,z0),(c,r1,z1),(a,r1,z1))]; w0=r0*2*math.sin(math.pi/n); w1=r1*2*math.sin(math.pi/n); h=math.hypot(z1-z0,r1-r0); u=i*.37
        b.quad(p,m,uv=[(u-w0/2/t,z0/t),(u+w0/2/t,z0/t),(u+w1/2/t,(z0+h)/t),(u-w1/2/t,(z0+h)/t)])
def wheel(b,c,r,w,m,spokes=6,rim=.07,ms=None,ax='x',n=24):
    """Spoked iron wheel around the x axis."""
    c=V(c)
    for i in range(n):
        a,d=i/n*TAU,(i+1)/n*TAU; P=lambda q,rr,x:c+V((x,math.cos(q)*rr,math.sin(q)*rr))
        b.quad([P(a,r,-w/2),P(d,r,-w/2),P(d,r,w/2),P(a,r,w/2)],m,cut=False); b.quad([P(d,r-rim,-w/2),P(a,r-rim,-w/2),P(a,r-rim,w/2),P(d,r-rim,w/2)],m,cut=False)
        for s in(-1,1): q=[P(a,r-rim,s*w/2),P(d,r-rim,s*w/2),P(d,r,s*w/2),P(a,r,s*w/2)]; b.quad(q if s>0 else q[::-1],m,cut=False)
    for i in range(spokes): a=i/spokes*TAU; b.beam(c,c+V((0,math.cos(a)*(r-rim/2),math.sin(a)*(r-rim/2))),w*.45,rim*.8,ms or m,cut=False)
    b.cyl(c-V((w*.7,0,0)),c+V((w*.7,0,0)),rim*1.3,ms or m,12)
# ---------- windmill bakery ----------
b=B('bakery',.6); ring(b,1.75,0,1.68,.9,'stone',8,math.pi/8); ring(b,1.62,.9,1.12,4.1,'plaster',8,math.pi/8)
ring(b,1.78,.86,1.62,.95,'stone',8,math.pi/8)
for i in range(8):
    a=math.pi/8+i/8*TAU; p=lambda r,z:V((math.cos(a)*r,math.sin(a)*r,z)); b.beam(p(1.64,.9),p(1.13,4.1),.12,.12,'beam')
for zz in(2.4,4.05):
    r=1.62-.5*(zz-.9)/3.2+.03
    for i in range(8): a,c=[math.pi/8+(i+k)/8*TAU for k in(0,1)]; b.beam((math.cos(a)*r,math.sin(a)*r,zz),(math.cos(c)*r,math.sin(c)*r,zz),.09,.14,'beam')
ring(b,1.32,4.05,1.05,4.75,'thatch',8,math.pi/8); ring(b,1.05,4.75,.06,5.6,'thatch',8,math.pi/8); ring(b,1.13,4.1,1.32,4.05,'planks',8,math.pi/8)
b.cyl((0,-.6,4.45),(0,-1.5,4.45),.11,'beam',10); b.box((0,-1.05,4.42),(.42,.5,.42),'planks')
door(b,-.0,-1.62,.85,1.75,z=0); window(b,0,-1.33,3.05,.42,.5,'white'); window(b,1.38,0,2.0,.4,.5,'white',side=1); window(b,-1.38,0,2.0,.4,.5,'white',side=-1)
# bakehouse with brick oven beside the mill
old=b.X; b.X=mathutils.Matrix.Translation((2.35,.25,0)); plinth(b,2.3,2.3,.25); gable(b,2.3,2.3,1.75,1.05,'plaster','tiles',over=.28)
for q in(-1.15,1.15): b.box((q,-1.15,.95),(.13,.1,1.7),'beam')
b.box((0,-1.16,1.72),(2.4,.1,.14),'beam')
b.box((0,-1.42,.42),(1.5,.6,.84),'brick'); 
for i in range(9):      # arch of the oven mouth
    a0,a1=[math.pi*k/9 for k in(i,i+1)]; P=lambda a,r,y:(math.cos(a)*r,y,.84+math.sin(a)*r*.95)
    b.quad([P(a0,.36,-1.74),P(a0,.74,-1.74),P(a1,.74,-1.74),P(a1,.36,-1.74)],'brick',cut=False); b.quad([P(a0,.74,-1.74),P(a0,.74,-1.15),P(a1,.74,-1.15),P(a1,.74,-1.74)],'brick',cut=False); b.quad([P(a0,.36,-1.16),P(a0,.36,-1.74),P(a1,.36,-1.74),P(a1,.36,-1.16)],'brick',cut=False)
b.box((0,-1.2,1.0),(.8,.04,.5),'dark',faces='y',cut=False); b.box((.35,.4,2.5),(.55,.55,2.4),'brick'); b.box((.35,.4,3.72),(.7,.7,.14),'brick'); b.cyl((.35,.4,3.78),(.35,.4,4.05),.14,'tiles',10,cap='dark')
b.X=old; done(b)
b=B('bakery_sails',2)
for k in range(4):
    b.X=mathutils.Matrix.Rotation(k*math.pi/2,4,'Y'); b.beam((0,0,-.1),(0,0,2.9),.09,.11,'beam',cut=False)
    for i in range(9): z=.75+i*.26; b.beam((-.06,-.02+i*.004,z),(.62,.05,z),.025,.035,'planks',cut=False)
    for xx in(.3,.6): b.beam((xx,.02,.72),(xx,.03,2.86),.025,.035,'planks',cut=False)
    q=[(.04,.055,.78),(.6,.09,.78),(.6,.08,2.55),(.04,.05,2.55)]; b.quad(q,'canvas',cut=False); b.quad(q[::-1],'canvas',cut=False)
b.X=mathutils.Matrix(); b.cyl((0,-.14,0),(0,.1,0),.17,'black',12); done(b,False)
# ---------- dairy ----------
b=B('dairy',.6); w,d,h=3.6,2.8,2.15; plinth(b,w,d,.3); gable(b,w,d,h,1.15,'wbrick','iron',over=.3)
door(b,-.75,-d/2,1.0,1.8,'white','white',z=.05); window(b,.75,-d/2,1.35,1.0,.75,'white')
for s in(-1,1): window(b,s*w/2,-.3,1.35,.65,.7,'white',side=s)
b.box((0,0,h+1.38),(.6,.6,.5),'white'); ring(b,.5,h+1.62,.02,h+1.95,'iron',4,math.pi/4)
b.box((.2,-1.95,.08),(3.6,1.1,.16),'stone')
b.cyl((2.65,.35,.55),(2.65,.35,2.35),.62,'chrome',20,uvn=1); ring_=[(.62,2.35,.45,2.6),(.45,2.6,.12,2.72)]
old=b.X; b.X=mathutils.Matrix.Translation((2.65,.35,0))
for r in ring_: ring(b,*r,'chrome',20)
ring(b,.12,2.72,.12,2.85,'chrome',12); ring(b,.12,2.85,.01,2.86,'chrome',12); ring(b,.2,.32,.62,.55,'chrome',20)
for zz in(.75,1.45,2.15): ring(b,.635,zz,.635,zz+.05,'black',20)
for i in range(4): a=math.pi/4+i*math.pi/2; b.beam((math.cos(a)*.5,math.sin(a)*.5,0),(math.cos(a)*.5,math.sin(a)*.5,.7),.08,.08,'steel')
b.X=old; b.cyl((2.65,-.1,.42),(2.65,-1.6,.42),.05,'chrome',8); b.cyl((2.65,-1.6,.42),(1.55,-1.9,.42),.05,'chrome',8); b.cyl((2.05,.35,2.0),(1.75,.35,2.0),.05,'chrome',8)
# copper vat in front
old=b.X; b.X=mathutils.Matrix.Translation((1.35,-1.95,.16)); ring(b,.3,.12,.46,.35,'copper',18); ring(b,.46,.35,.5,.82,'copper',18); ring(b,.53,.8,.53,.86,'copper',18); ring(b,.5,.86,.2,1.05,'copper',18); ring(b,.2,1.05,.1,1.4,'copper',14)
for i in range(3): a=i/3*TAU; b.beam((math.cos(a)*.3,math.sin(a)*.3,0),(math.cos(a)*.36,math.sin(a)*.36,.25),.05,.05,'black')
b.X=old
for sx in(-1,1): b.beam((-.1+sx*.52-.0,-2.15,.16),(-.1+sx*.52,-1.95,.78),.07,.07,'beam'); b.beam((-.1+sx*.52,-1.75,.16),(-.1+sx*.52,-1.95,.78),.07,.07,'beam')
done(b)
b=B('dairy_churn',2) # barrel churn, turns end over end around x
N=16
for (r0,z0,r1,z1) in((.24,-.36,.29,-.12),(.29,-.12,.29,.12),(.29,.12,.24,.36)): ring(b,r0,z0,r1,z1,'planks',N,0,1.2)
for zz,r in((-.3,.262),(-.1,.298),(.1,.298),(.3,.262)): ring(b,r,zz-.02,r,zz+.02,'black',N)
for s in(-1,1):
    for i in range(N): a,c=i/N*TAU,(i+1)/N*TAU; q=[(math.cos(a)*.24,math.sin(a)*.24,s*.355),(math.cos(c)*.24,math.sin(c)*.24,s*.355),(0,0,s*.355)]; b.tri(q if s>0 else q[::-1],'planks',[(p[0],p[1]) for p in q])
b.cyl((-.62,0,0),(.62,0,0),.035,'black',8); b.beam((.62,0,0),(.62,0,.24),.03,.03,'black',cut=False); b.cyl((.62,0,.24),(.8,0,.24),.025,'beam',8); done(b,False)
# ---------- weaving mill: brick, saw-tooth roof with north lights ----------
b=B('weaver',.6); w,d,h=4.2,3.0,2.2; plinth(b,w,d,.3); b.box((0,0,h/2),(w,d,h),'brick',faces='xXyY'); T3=w/3
for k in range(3):
    x0=-w/2+k*T3; x1=x0+T3; top=h+1.0
    for s in(-1,1): q=[(x0,s*d/2,h),(x1,s*d/2,h),(x0+.12,s*d/2,top)]; q=q if s<0 else [q[1],q[0],q[2]]; b.tri(q,'brick',[(p[0]/1.7,p[2]/1.7) for p in q])
    sl=[(x0+.1,-d/2-.12,top+.05),(x1+.06,-d/2-.12,h+.02),(x1+.06,d/2+.12,h+.02),(x0+.1,d/2+.12,top+.05)]; b.quad(sl,'iron',grain='u'); b.quad([V(p)-V((0,0,.07)) for p in sl[::-1]],'planks')
    b.box((x0+.1,0,h+.5),(.05,d,1.0),'glass',faces='x',cut=False)
    for i in range(8): b.box((x0+.07,-d/2+d*i/7,h+.5),(.06,.05,1.0),'white',cut=False)
    for zz in(h+.02,h+.5,top): b.box((x0+.07,0,zz),(.08,d+.1,.07),'white',cut=False)
door(b,-1.15,-d/2,1.1,1.85,'gmetal','beam',z=.05)
for q in(.35,1.45): window(b,q,-d/2,1.35,.7,.85,'white')
b.box((0,-d/2-.02,h-.04),(w+.1,.08,.14),'stone'); window(b,w/2,-.7,1.35,.6,.85,'white',side=1)
b.box((1.55,1.0,2.6),(.6,.6,3.6),'brick'); b.box((1.55,1.0,4.42),(.76,.76,.16),'stone'); b.cyl((1.55,1.0,4.5),(1.55,1.0,4.75),.17,'rust',10,cap='dark')
b.box((2.65,.55,.3),(.9,1.5,.6),'stone'); b.box((2.5,.95,.82),(.5,.55,.5),'enamel'); b.cyl((2.5,.2,.8),(2.5,.7,.8),.2,'enamel',14); b.cyl((2.5,.95,1.05),(2.5,.95,1.5),.06,'copper',10); b.box((2.62,-.02,.8),(.3,.12,.42),'black')
b.cyl((2.1,.0,.95),(3.0,.0,.95),.045,'chrome',10); done(b)
b=B('weaver_wheel',2); wheel(b,(0,0,0),.72,.16,'gmetal',6,.09,'black'); done(b,False)
b=B('spool',2)  # big bobbin of yarn that turns by the door
b.cyl((0,0,-.36),(0,0,-.32),.27,'planks',16); b.cyl((0,0,.32),(0,0,.36),.27,'planks',16); ring(b,.17,-.32,.23,-.1,'cloth',16); ring(b,.23,-.1,.23,.1,'cloth',16); ring(b,.23,.1,.17,.32,'cloth',16); b.cyl((0,0,-.45),(0,0,.45),.04,'steel',8); done(b,False)
b=B('spool_stand',2); b.box((0,0,.05),(1.5,.5,.1),'planks')
for q in(-.72,0,.72): b.box((q,0,.55),(.07,.08,1.0),'beam')
b.box((0,0,1.06),(1.55,.1,.07),'beam'); done(b)
# ---------- tractor (our own design of a 1950s type), front to -y ----------
b=B('tractor_body',.5)
sec=[(-1.72,.27,.72,1.20),(-1.60,.32,.68,1.27),(-.9,.34,.66,1.32),(-.12,.36,.66,1.36)]
def prof_(s): y,hw,z0,z1=s; r=.13; return [V((x,y,z)) for x,z in((-hw,z0),(-hw,z1-r),(-hw+r*.35,z1-r*.3),(-hw+r,z1),(hw-r,z1),(hw-r*.35,z1-r*.3),(hw,z1-r),(hw,z0))]
R=[prof_(s) for s in sec]
for a,c in zip(R,R[1:]):
    for i in range(7): b.quad([a[i],a[i+1],c[i+1],c[i]],'tractor',cut=False)
f_=R[0]; cc=sum(f_,V())/8
for i in range(8): b.tri([f_[i],f_[(i+1)%8],cc],'tractor',[(0,0)]*3)
f_=R[-1]; cc=sum(f_,V())/8
for i in range(8): b.tri([f_[(i+1)%8],f_[i],cc],'tractor',[(0,0)]*3)
b.box((0,-1.735,.97),(.4,.03,.42),'black',cut=False)
for i in range(7): b.box((-.17+i*.057,-1.755,.97),(.018,.03,.4),'chrome',cut=False)
for sx in(-1,1): b.cyl((sx*.4,-1.45,1.02),(sx*.4,-1.62,1.02),.1,'chrome',14,cap='cream'); b.box((sx*.34,-1.5,1.0),(.12,.04,.04),'black',cut=False)
for sx in(-1,1):
    for i in range(5): b.box((sx*.345,-1.35+i*.14,.98),(.02,.09,.18),'black',cut=False)
b.box((0,-.95,.62),(.42,1.5,.3),'black'); b.box((0,.35,.68),(.46,1.05,.5),'black'); b.cyl((-.62,.62,.78),(.62,.62,.78),.12,'black',10); b.box((0,-1.35,.42),(.95,.12,.12),'black')
b.cyl((.2,-.75,1.3),(.2,-.75,2.0),.045,'rust',10,cap='dark'); b.cyl((.2,-.75,1.45),(.2,-.75,1.75),.075,'black',12); b.cyl((-.15,-1.05,1.3),(-.15,-1.05,1.52),.05,'black',10)
b.beam((0,-.15,1.2),(0,.12,1.5),.04,.04,'black'); 
for i in range(14): a,c=i/14*TAU,(i+1)/14*TAU; P=lambda q:V((math.cos(q)*.2,.12+math.sin(q)*.2*.62,1.5+math.sin(q)*.2*.75)); b.beam(P(a),P(c),.03,.03,'black',cut=False)
b.box((0,.62,1.08),(.44,.4,.07),'tractor'); b.box((0,.84,1.26),(.42,.06,.32),'tractor'); b.cyl((0,.62,.9),(0,.62,1.06),.05,'steel',8)
for sx in(-1,1):   # curved mudguards
    for i in range(8):
        a,c=[math.radians(20+i*18+k*18) for k in(0,1)]; P=lambda q,x:V((x,.62-math.cos(q)*.76,.78+math.sin(q)*.76)); x0,x1=sorted((sx*.42,sx*.78)); q=[P(a,x0),P(a,x1),P(c,x1),P(c,x0)]; b.quad(q,'tractor',cut=False); b.quad([p-V((0,0,.012)) for p in q[::-1]],'tractor',cut=False)
done(b)
def tyre(name,r,w,lug):
    b=B(name,2); n=28; pr=[(-w/2*.8,.6*r),(-w/2,.78*r),(-w/2*.92,.95*r),(-w/2*.6,r),(w/2*.6,r),(w/2*.92,.95*r),(w/2,.78*r),(w/2*.8,.6*r)]
    for i in range(n):
        a,c=i/n*TAU,(i+1)/n*TAU; P=lambda q,p:V((p[0],math.cos(q)*p[1],math.sin(q)*p[1]))
        for p,q in zip(pr,pr[1:]): b.quad([P(a,q),P(a,p),P(c,p),P(c,q)][::-1],'rubber',cut=False)
        for s in(-1,1): x=s*w/2*.55; q=[P(a,(x,.62*r)),P(c,(x,.62*r)),P(c,(x*.6,.0)),P(a,(x*.6,0))]; b.quad(q[::-1] if s>0 else q,'cream',cut=False)
    if lug:
        for i in range(18):
            for s in(-1,1): a=(i+(.5 if s>0 else 0))/18*TAU; c=a+.2; b.beam((s*.02,math.cos(a)*r,math.sin(a)*r),(s*w*.46,math.cos(c)*r*.97,math.sin(c)*r*.97),.05,.05,'rubber',cut=False)
    b.cyl((-w*.36,0,0),(w*.36,0,0),r*.16,'tractor',10); done(b,False)
tyre('tractor_wheel_b',.78,.34,True); tyre('tractor_wheel_f',.42,.2,False)
b=B('plough',2); b.beam((0,0,.5),(0,1.5,.55),.09,.09,'tractor')
for i in range(3): x=-.4+i*.4; y=.6+i*.4; b.beam((x-.0,y,.55),(x,y+.05,.1),.06,.06,'steel'); q=[(x-.16,y-.1,.02),(x+.06,y+.25,.02),(x+.16,y+.3,.36),(x-.06,y-.0,.36)]; b.quad(q,'chrome',cut=False); b.quad(q[::-1],'chrome',cut=False)
b.beam((-.45,.6,.55),(.5,1.45,.55),.08,.08,'tractor'); done(b,False)
# ---------- grain silo ----------
b=B('silo',.7); ring(b,1.25,0,1.25,.3,'stone',16); ring(b,1.18,.3,1.18,4.6,'iron',20); ring(b,1.24,4.55,.18,5.35,'iron',20); ring(b,.18,5.35,.18,5.5,'steel',12); ring(b,.24,5.5,.01,5.62,'steel',12)
for zz in(1.3,2.4,3.5): ring(b,1.2,zz,1.2,zz+.06,'steel',20)
for sx in(-.2,.2): b.beam((sx,-1.25,.1),(sx,-1.25,4.7),.035,.035,'steel')
for i in range(15): b.beam((-.2,-1.25,.4+i*.3),(.2,-1.25,.4+i*.3),.025,.025,'steel',cut=False)
b.cyl((1.1,-.3,.4),(1.1,-.3,.4001),.1,'steel',6); b.beam((1.1,0,4.4),(1.75,0,.9),.16,.16,'steel'); done(b)
# ---------- goods ----------
def good(name): return B(name,.5)
b=good('milk'); ring(b,.13,0,.14,.3,'chrome',16); ring(b,.14,.3,.085,.39,'chrome',16); ring(b,.085,.39,.085,.44,'chrome',16); ring(b,.1,.44,.1,.48,'chrome',16); ring(b,.1,.48,.0,.5,'chrome',16)
for s in(-1,1): b.beam((s*.14,0,.28),(s*.19,0,.36),.02,.02,'chrome',cut=False); b.beam((s*.19,0,.36),(s*.095,0,.42),.02,.02,'chrome',cut=False)
done(b,False)
b=good('cheese')
for i in range(20):   # a wheel with a slice cut out
    a,c=[(k/24)*TAU for k in(i,i+1)]; P=lambda q,r,z:(math.cos(q)*r,math.sin(q)*r,z)
    b.quad([P(a,.24,.02),P(c,.24,.02),P(c,.24,.15),P(a,.24,.15)],'cheese',cut=False); b.quad([P(a,.24,.15),P(c,.24,.15),P(c,.22,.17),P(a,.22,.17)],'cheese',cut=False); b.tri([P(a,.22,.17),P(c,.22,.17),(0,0,.17)],'cheese',[(0,0)]*3)
for a,s in((0,-1),(20/24*TAU,1)): q=[(0,0,.0),(math.cos(a)*.24,math.sin(a)*.24,.0),(math.cos(a)*.23,math.sin(a)*.23,.165),(0,0,.17)]; b.quad(q if s<0 else q[::-1],'cut',cut=False)
done(b,False)
b=good('cake'); ring(b,.21,.02,.22,.17,'crust',22); ring(b,.215,.17,.215,.2,'icing',22); ring(b,.215,.2,.19,.225,'icing',22); ring(b,.19,.225,.0,.23,'icing',22); ring(b,.27,.0,.27,.02,'chrome',22); ring(b,.27,.02,.0,.021,'chrome',22)
for i in range(8): a=i/8*TAU; b.cyl((math.cos(a)*.15,math.sin(a)*.15,.22),(math.cos(a)*.15,math.sin(a)*.15,.265),.032,'berry',8,r2=.012)
done(b,False)
b=good('cloth')
for i,(m,zz) in enumerate((('cloth',.09),('cloth2',.09),('cream',.245))): x=(-.1,.1,0)[i]; b.cyl((x,-.28,zz),(x,.28,zz),.09,m,14,cap='icing')
done(b,False)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=.2); o=bpy.context.object; o.name=o.data.name='wool'; r=np.random.default_rng(1); C=r.normal(size=(40,3)); C/=np.linalg.norm(C,axis=1)[:,None]
for v in o.data.vertices: n=np.array(v.co)/.2; v.co=V(n*(.15+.055*max(0,1-np.min(np.linalg.norm(C-n,axis=1))*2.1)**.5))*1.05; v.co.z=v.co.z*.82+.15
o.data.materials.append(M['wool'])
for p in o.data.polygons:p.use_smooth=True
OUT.append(o)
finish('factories.glb','factories')
