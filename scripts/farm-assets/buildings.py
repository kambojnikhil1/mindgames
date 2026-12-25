# Barn, houses, store, hen house, well, wind pump, fences and hay.
import sys; import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *
# ---------- barn: gambrel roof, red boards, white trim ----------
b=B('barn'); w,d,h=5.2,6.2,2.7; x=w/2; y=d/2
plinth(b,w,d,.3); b.box((0,0,h/2),(w,d,h),'red',faces='xXyY',grain='z')
prof=[(-x,h),(-x*.62,h+1.35),(0,h+2.05),(x*.62,h+1.35),(x,h)]
def zt(q):
    for (a,za),(c,zc) in zip(prof,prof[1:]):
        if a<=q<=c: return za+(zc-za)*(q-a)/(c-a)
for s in(-1,1):
    xs=sorted({*(p[0] for p in prof),*np.linspace(-x,x,9)})
    for a,c in zip(xs,xs[1:]):
        p=[(a,s*y,h),(c,s*y,h),(c,s*y,zt(c)),(a,s*y,zt(a))]; uv=[(q[0]/1.7,q[2]/1.7) for q in p]
        if s>0:p,uv=p[::-1],uv[::-1]
        b.quad(p,'red',uv=uv,cut=False)
ov=.4; rp=[(-x-.38,h-.34)]+prof[1:4]+[(x+.38,h-.34)]
for i in range(4):
    a,c=V((rp[i][0],0,rp[i][1])),V((rp[i+1][0],0,rp[i+1][1])); n=(c-a).cross(V((0,1,0))).normalized(); n=n if n.z>0 else -n; Y=V((0,y+ov,0)); up=n*.1
    b.quad([a-Y+up,c-Y+up,c+Y+up,a+Y+up],'iron',uv=[(0,0),(0,(c-a).length/1.6),(2*(y+ov)/1.6,(c-a).length/1.6),(2*(y+ov)/1.6,0)]); b.quad([a+Y,c+Y,c-Y,a-Y],'planks')
    for s in(-1,1): b.beam(a+Y*s+n*.03,c+Y*s+n*.03,.1,.24,'white')
b.cyl((0,-y-ov,h+2.13),(0,y+ov,h+2.13),.1,'steel',8)
for s in(-1,1):
    for q in(-1,1): b.box((q*x,s*y,h/2+.1),(.18,.18,h-.1),'white')
    b.box((0,s*(y+.03),h),(w+.1,.1,.16),'white')
    yf=-y-.06
# big doors, one open
for q in(-1,1):
    old=b.X; b.X=mathutils.Matrix.Translation((q*1.0,yf,0))@(mathutils.Matrix.Translation((q*.45,0,0))@mathutils.Matrix.Rotation(math.radians(0),4,'Z')@mathutils.Matrix.Translation((-q*.45,0,0)))
    b.box((0-(q*.5-q*.5),0,1.12),(.98,.08,2.1),'red',grain='z')
    for z in(.14,1.12,2.1): b.box((0,-.06,z),(.98,.05,.13),'white',cut=False)
    for sx in(-1,1): b.box((sx*.43,-.06,1.12),(.12,.05,2.1),'white',cut=False)
    for z0,z1 in((.2,1.06),(1.18,2.04)): b.beam((-.38,-.055,z0),(.38,-.055,z1),.04,.11,'white',cut=False); b.beam((-.38,-.05,z1),(.38,-.05,z0),.04,.11,'white',cut=False)
    b.X=old
b.box((0,yf-.03,2.32),(2.4,.12,.18),'white'); b.box((0,yf-.1,2.45),(3.4,.05,.07),'black')
b.box((0,yf+.01,h+.95),(.95,.06,.85),'dark',faces='y',cut=False); b.box((0,yf-.02,h+.7),(.85,.2,.32),'thatch')
for sx in(-1,1): b.box((sx*.53,yf,h+.95),(.12,.1,1.0),'white',cut=False)
for z in(.47,1.43): b.box((0,yf,h+z),(1.18,.1,.12),'white',cut=False)
b.beam((0,-y+.1,h+1.72),(0,-y-.95,h+1.72),.13,.16,'beam'); b.cyl((0,-y-.8,h+1.7),(0,-y-.8,h+1.35),.02,'black',6); b.box((0,-y-.8,h+1.3),(.1,.06,.16),'black',cut=False)
for q in(-1.95,1.95): window(b,q,-y,1.45,.55,.7)
for yy in(-1.9,0,1.9):
    for sx in(-1,1): window(b,sx*x,yy,1.5,.6,.7,side=sx)
# cupola
b.box((0,.3,h+2.35),(.8,.8,.7),'white',faces='xXyY'); 
for a in range(4):
    r=mathutils.Matrix.Rotation(a*math.pi/2,4,'Z'); old=b.X; b.X=mathutils.Matrix.Translation((0,.3,h+2.4))@r; b.box((0,-.41,0),(.5,.02,.4),'dark',faces='y',cut=False)
    for i in range(5): b.box((0,-.42,-.17+i*.085),(.5,.05,.03),'white',cut=False)
    b.tri([(-.55,-.55,.3),(.55,-.55,.3),(0,0,.8)],'iron',[(0,0),(.7,0),(.35,.45)]); b.X=old
b.cyl((0,.3,h+3.1),(0,.3,h+3.7),.02,'black',6); b.beam((-.25,.3,h+3.5),(.25,.3,h+3.5),.02,.03,'black',cut=False)
done(b)
# ---------- farmhouse ----------
b=B('house'); plinth(b,4.6,3.6,.4); gable(b,4.6,3.6,2.5,1.75,'plaster','tiles')
for qx in(-2.3,-1.0,1.0,2.3):
    for s in(-1,1): b.box((qx,s*1.8,1.45),(.16,.08,2.1),'beam')
for s in(-1,1): b.box((0,s*1.8,2.45),(4.7,.1,.16),'beam'); b.beam((-2.2,s*1.81,.5),(-1.1,s*1.81,2.35),.07,.13); b.beam((2.2,s*1.81,.5),(1.1,s*1.81,2.35),.07,.13)
for s in(-1,1):
    b.box((s*2.3,0,2.45),(.1,3.6,.16),'beam'); b.box((s*2.3,0,3.2),(.1,.14,1.6),'beam'); window(b,s*2.3,0,1.45,.75,.85,side=s,shut='planks'); 
door(b,0,-1.8,.85,1.75,z=.2)
for q in(-1.62,1.62): window(b,q,-1.8,1.45,.62,.8,shut=None); b.box((q,-2.0,.92),(.9,.22,.2),'planks')
window(b,1.6,1.8,1.45,.62,.8,ny=1); window(b,-1.6,1.8,1.45,.62,.8,ny=1)
chimney(b,1.5,.55,2.4,4.7)
# porch
b.box((0,-2.45,.12),(2.2,1.3,.24),'stone'); b.box((0,-3.2,.06),(1.3,.35,.12),'stone')
for q in(-.95,.95): b.box((q,-2.95,1.2),(.13,.13,1.95),'beam'); b.beam((q,-2.95,1.75),(q*.6,-2.95,2.12),.07,.08)
b.box((0,-2.95,2.18),(2.2,.14,.14),'beam'); ov=[(-1.25,-3.25,2.2),(1.25,-3.25,2.2),(1.25,-1.7,2.75),(-1.25,-1.7,2.75)]; b.quad([V(p)+V((0,0,.1)) for p in ov],'tiles'); b.quad(ov[::-1],'planks'); b.quad([ov[0],ov[1],V(ov[1])+V((0,0,.1)),V(ov[0])+V((0,0,.1))],'beam')
done(b)
# ---------- village homes ----------
def home(name,w,d,h,rh,wall,roof,frame,base=True,ch=True,lean=False,ends=None,shut='planks'):
    b=B(name,.8); 
    if base: plinth(b,w,d,.3)
    gable(b,w,d,h,rh,wall,roof,over=.4 if roof!='thatch' else .5,th=.12 if roof!='thatch' else .3,ends=ends)
    door(b,-w*.12,-d/2,.8,1.65,z=.12); window(b,w*.27,-d/2,1.35,.65,.7,frame,shut); window(b,-w*.36,-d/2,1.35,.5,.7,frame)
    for s in(-1,1): window(b,s*w/2,0,1.35,.65,.7,frame,side=s); window(b,s*w/2,0,h+rh*.35,.45,.45,frame,side=s)
    window(b,0,d/2,1.35,.7,.7,frame,ny=1)
    if ch: chimney(b,-w*.3,d*.12,h,h+rh+.7,.5)
    if lean:
        for q in(-1,1): b.box((w/2+1.5,q*d*.35,.95),(.12,.12,1.9),'beam')
        p=[(w/2-.02,-d*.45,2.3),(w/2+1.8,-d*.45,1.85),(w/2+1.8,d*.45,1.85),(w/2-.02,d*.45,2.3)]; b.quad([V(q)+V((0,0,.08)) for q in p],'iron',grain='u'); b.quad(p[::-1],'planks'); b.box((w/2+.8,d*.2,.4),(1.0,.9,.8),'beam')
    done(b)
home('home_a',4.4,3.4,2.2,1.8,'stone','mossy','white'); home('home_b',4.0,3.3,2.2,2.0,'yellow','thatch','beam',ch=True)
home('home_c',5.0,3.4,2.3,1.6,'plaster','tiles','beam',lean=True,ends='planks'); home('home_d',3.6,3.0,2.1,1.5,'grey','shingle','white',lean=False)
# ---------- egg store: open-fronted timber shed ----------
b=B('store'); w,d=3.4,2.6; b.box((0,0,.1),(w+.2,d+.2,.2),'stone'); 
b.box((0,d/2,1.2),(w,.08,2.0),'grey',grain='z'); 
for s in(-1,1): b.box((s*w/2,.35,1.2),(.08,d-.7,2.0),'grey',grain='z')
for sx in(-1,1):
    for sy in(-1,1): b.box((sx*w/2,sy*d/2,1.25),(.16,.16,2.3),'beam')
b.box((0,-d/2,2.36),(w+.5,.16,.2),'beam'); b.box((0,d/2,2.1),(w+.5,.16,.2),'beam')
r=[(-w/2-.4,-d/2-.65,2.62),(w/2+.4,-d/2-.65,2.62),(w/2+.4,d/2+.35,2.14),(-w/2-.4,d/2+.35,2.14)]
b.quad([V(p)+V((0,0,.1)) for p in r],'iron',grain='v'); b.quad(r[::-1],'planks'); b.quad([r[0],r[1],V(r[1])+V((0,0,.1)),V(r[0])+V((0,0,.1))],'planks',cut=False)
for sx in(-1,1): q=V((sx*(w/2+.4),0,0)); b.beam(V((0,-d/2-.65,2.67))+q,V((0,d/2+.35,2.19))+q,.06,.16,'planks')
for z in(.75,1.35): b.box((-.0,d/2-.3,z),(w-.3,.5,.06),'planks')
b.box((-.55,-d/2+.15,.62),(1.7,.6,.08),'planks'); b.box((-.55,-d/2-.12,.4),(1.7,.05,.42),'planks')
for q in(-1.35,.25): b.box((q,-d/2+.15,.4),(.1,.5,.42),'beam')
b.box((0,-d/2-.12,2.06),(1.7,.07,.44),'beam'); 
done(b)
# ---------- hen house on legs with a ramp ----------
b=B('coop',.4); 
for sx in(-1,1):
    for sy in(-1,1): b.box((sx*.75,sy*.5,.3),(.1,.1,.6),'beam')
old=b.X; b.X=mathutils.Matrix.Translation((0,0,.5)); gable(b,1.7,1.2,.85,.55,'planks','shingle',over=.18,th=.06,trim='beam'); b.box((0,-.61,.36),(.4,.03,.5),'dark',faces='y',cut=False)
for sx in(-1,1): b.box((sx*.23,-.63,.36),(.06,.05,.56),'white',cut=False)
b.box((0,-.63,.65),(.52,.05,.06),'white',cut=False); window(b,.58,-.6,.45,.24,.24); window(b,-.58,-.6,.45,.24,.24); b.X=old
b.beam((0,-.62,.55),(0,-1.55,.02),.4,.04,'planks'); 
for i in range(6): t=i/6+.08; b.box((0,-.62-.93*t,.58-.53*t),(.38,.04,.03),'beam',cut=False)
done(b)
# ---------- well ----------
b=B('well',.4); N=20
for i in range(N):
    a0,a1=i/N*2*math.pi,(i+1)/N*2*math.pi; P=lambda r,z,a:(math.cos(a)*r,math.sin(a)*r,z); u0,u1=i/N*3,(i+1)/N*3
    b.quad([P(.85,0,a0),P(.85,0,a1),P(.8,.72,a1),P(.8,.72,a0)],'stone',uv=[(u0,0),(u1,0),(u1,.4),(u0,.4)]); b.quad([P(.84,.72,a0),P(.84,.72,a1),P(.84,.84,a1),P(.84,.84,a0)],'stone',uv=[(u0,.5),(u1,.5),(u1,.56),(u0,.56)])
    b.quad([P(.84,.84,a0),P(.84,.84,a1),P(.56,.84,a1),P(.56,.84,a0)],'stone',uv=[(u0,.5),(u1,.5),(u1,.65),(u0,.65)]); b.quad([P(.58,.84,a1),P(.58,.84,a0),P(.58,.1,a0),P(.58,.1,a1)],'stone',uv=[(u1,.4),(u0,.4),(u0,0),(u1,0)])
for s in(-1,1): b.box((s*.92,0,1.15),(.14,.14,2.3),'beam'); b.beam((s*.92,-.0,1.9),(s*.92,-.42,2.3),.08,.08); b.beam((s*.92,0,1.9),(s*.92,.42,2.3),.08,.08)
b.cyl((-1.05,0,1.75),(1.05,0,1.75),.07,'beam',10); b.cyl((-.3,0,1.75),(.3,0,1.75),.12,'thatch',12); b.beam((1.05,0,1.75),(1.05,0,1.45),.03,.03,'black',cut=False); b.cyl((1.05,0,1.45),(1.3,0,1.45),.025,'black',6)
for s in(-1,1):
    q=[(-1.3,s*.75,2.2),(1.3,s*.75,2.2),(1.3,0,2.8),(-1.3,0,2.8)]; q=q if s<0 else [q[1],q[0],q[3],q[2]]
    b.quad([V(p)+V((0,0,.07)) for p in q],'shingle'); b.quad(q[::-1],'planks')
    for sx in(-1.3,1.3): b.beam((sx,s*.75,2.22),(sx,0,2.82),.05,.12)
b.box((0,0,2.86),(2.7,.16,.06),'beam')
done(b)
# ---------- wind pump: lattice tower and wheel ----------
b=B('pump',2); H=6.4
leg=lambda sx,sy,z:V((sx*(.95-.75*z/H),sy*(.95-.75*z/H),z))
for sx in(-1,1):
    for sy in(-1,1): b.beam(leg(sx,sy,0),leg(sx,sy,H),.08,.08,'steel')
Z=[0,1.3,2.6,3.8,4.9,5.8]
for i,(z0,z1) in enumerate(zip(Z,Z[1:])):
    for (p,q) in(((-1,-1),(1,-1)),((1,-1),(1,1)),((1,1),(-1,1)),((-1,1),(-1,-1))):
        b.beam(leg(*p,z1),leg(*q,z1),.05,.05,'steel'); b.beam(leg(*p,z0),leg(*q,z1),.025,.025,'steel'); b.beam(leg(*q,z0),leg(*p,z1),.025,.025,'steel')
b.box((0,0,H-.55),(.9,.9,.06),'planks'); b.cyl((0,0,0),(0,0,H),.03,'steel',6); b.box((0,-.02,H+.12),(.24,.5,.26),'black'); b.beam((0,.2,H+.12),(0,1.5,H+.12),.05,.05,'steel')
b.quad([(0,1.2,H-.2),(0,2.1,H-.35),(0,2.1,H+.6),(0,1.2,H+.4)],'red'); b.quad([(0.01,1.2,H+.4),(0.01,2.1,H+.6),(0.01,2.1,H-.35),(0.01,1.2,H-.2)],'red')
done(b)
b=B('pump_wheel',2)
for i in range(18):
    a=i/18*2*math.pi; R=mathutils.Matrix.Rotation(a,4,'Y'); b.X=R
    for s in(0,1):
        q=[(-.07,-.05,.42),(.07,.05,.42),(.19,.07,1.25),(-.19,-.09,1.25)]; b.quad(q if s==0 else q[::-1],'iron',cut=False)
    b.beam((0,0,0),(0,0,1.1),.02,.02,'steel',cut=False); n=V((math.sin(2*math.pi/18)*.8,0,math.cos(2*math.pi/18)*.8)); b.beam((0,.02,.8),(n.x,.02,n.z),.03,.03,'steel',cut=False)
b.X=mathutils.Matrix(); b.cyl((0,-.12,0),(0,.1,0),.1,'black',10); o=done(b,False)
# ---------- fences, gate, hay, trough, cart shed bits ----------
b=B('fence',3)
for px in(-1,): b.cyl((px,0,-.1),(px,0,1.02),.075,'grey',8,r2=.065,uvn=1)
for z,dz in((.34,.03),(.62,-.02),(.9,.015)): b.beam((-1.05,-.07,z),(1.05,-.07,z+dz),.045,.13,'grey',cut=False)
done(b,False)
b=B('gate',3)
for z in(.25,.5,.75,1.0): b.beam((-.95,0,z),(.95,0,z),.04,.1,'planks',cut=False)
for q in(-.92,0,.92): b.box((q,-.03,.62),(.1,.04,.9),'planks',cut=False)
b.beam((-.9,-.04,.22),(.9,-.04,1.0),.03,.09,'planks',cut=False); done(b,False)
b=B('bale',.4); b.cyl((-.42,0,.5),(.42,0,.5),.5,'thatch',22,uvn=2)
for q in(-.2,.2): b.cyl((q-.012,0,.5),(q+.012,0,.5),.507,'beam',22,caps=False)
o=done(b,False)
b=B('sqbale'); b.box((0,0,.2),(.85,.45,.4),'thatch'); done(b,False)
b=B('trough'); b.box((0,-.28,.3),(1.8,.06,.36),'planks'); b.box((0,.28,.3),(1.8,.06,.36),'planks'); b.box((0,0,.16),(1.8,.5,.06),'planks')
for q in(-.88,.88): b.box((q,0,.28),(.06,.62,.42),'planks'); b.box((q*.8,0,.06),(.1,.75,.12),'beam')
done(b,False)
b=B('sign',2); b.box((0,0,.6),(.1,.1,1.5),'beam'); b.box((0,-.07,1.15),(1.0,.05,.45),'planks'); done(b,False)
finish('buildings.glb','farm')
