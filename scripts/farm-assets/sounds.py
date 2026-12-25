# Makes public/farm/snd: trims and levels the CC0 recordings, and synthesises the hen and rooster calls. Needs ffmpeg.
import numpy as np,subprocess,os
S=os.path.join(os.environ['FARM_WORK'],'oga','snd',''); D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/farm/snd/'); os.makedirs(D,exist_ok=True); SR=32000
def load(f,start=0,dur=None):
    c=['ffmpeg','-v','error','-nostdin','-ss',str(start)]+(['-t',str(dur)] if dur else [])+['-i',S+f,'-ac','1','-ar',str(SR),'-f','f32le','-']; return np.frombuffer(subprocess.run(c,capture_output=True,check=True).stdout,'f4').copy()
def save(n,a,peak=.8,br='56k'):
    a=a/np.abs(a).max()*peak; subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ar',str(SR),'-ac','1','-i','-','-c:a','libmp3lame','-b:a',br,D+n+'.mp3'],input=a.astype('f4').tobytes(),check=True)
def trim(a,th=.02,tail=.05):
    k=np.nonzero(np.abs(a)>np.abs(a).max()*th)[0]; a=a[max(0,k[0]-200):k[-1]+int(tail*SR)]; n=min(len(a)//4,int(.03*SR)); a[-n:]*=np.linspace(1,0,n); return a
def low(a,fc):
    f=np.fft.rfft(a); q=np.fft.rfftfreq(len(a),1/SR); return np.fft.irfft(f/(1+(q/fc)**4),len(a))
def high(a,fc):
    f=np.fft.rfft(a); q=np.fft.rfftfreq(len(a),1/SR); return np.fft.irfft(f*(q/fc)**4/(1+(q/fc)**4),len(a))
def loop(a,x=.4):   # overlap the end with the start so it repeats without a click
    n=int(x*SR); w=np.linspace(0,1,n); b=a[:-n].copy(); b[:n]=a[:n]*np.sqrt(w)+a[-n:]*np.sqrt(1-w); return b
rng=np.random.default_rng(3)
def voice(f0,amp,formants,breath=.05,buzz=1.1):
    """Bird-like voice: a buzzy tone following f0 (Hz per sample), shaped by formants."""
    ph=np.cumsum(f0)/SR*2*np.pi; a=sum(np.sin(ph*k)/k**buzz*(f0*k<SR*.45) for k in range(1,22)); a=a+rng.normal(0,breath*4,len(a)); f=np.fft.rfft(a); q=np.fft.rfftfreq(len(a),1/SR)
    g=sum(k/(1+((q-c)/w)**2) for c,w,k in formants)+.04; return np.fft.irfft(f*g,len(a))*amp
def env(n,at,rl): t=np.arange(n)/SR; d=n/SR; return np.clip(t/at,0,1)*np.clip((d-t)/rl,0,1)**1.4
def syl(d,f,at=.008,rl=.05,fm=((950,220,1),(1900,350,.6),(3100,500,.3)),breath=.05):
    n=int(d*SR); x=np.linspace(0,1,n); f0=np.interp(x,np.linspace(0,1,len(f)),f)*(1+.012*np.sin(np.arange(n)/SR*2*np.pi*27)); return voice(f0,env(n,at,rl),fm,breath)
gap=lambda d:np.zeros(int(d*SR))
for i,(k,p) in enumerate(((3,1),(2,1.12),(4,.93))):
    s=[]
    for j in range(k): s+=[syl(.075,[330*p,430*p,300*p]),gap(.13+rng.uniform(0,.08))]
    s+=[syl(.26,[380*p,560*p,620*p,430*p],.02,.12)] if i==0 else [syl(.1,[360*p,450*p,310*p])]
    save(f'cluck{i+1}',np.concatenate(s),.6)
F=((1050,260,1),(2300,420,.75),(3400,600,.35))
save('crow',np.concatenate([syl(.16,[480,620,600],.02,.05,F),gap(.05),syl(.13,[640,760,740],.01,.04,F),gap(.03),syl(.34,[700,920,940,860],.02,.07,F),gap(.03),syl(.95,[760,900,880,800,640,430],.03,.35,F,.08)]),.7)
save('pop',np.concatenate([env(n:=int(.09*SR),.002,.08)*np.sin(np.cumsum(np.linspace(380,900,n))/SR*2*np.pi)]),.6)
n=int(.13*SR); save('yelp',np.concatenate([syl(.13,[900,1300,800],.005,.07,((1300,300,1),(2600,400,.6)),.1),gap(.05),syl(.1,[800,1150,700],.005,.06,((1300,300,1),(2600,400,.6)),.1)]),.6)
for n,f in dict(moo='baby-animals_0/Moo.ogg',baa='sheep_baa_0.ogg',pig='baby-animals_0/Squeal.ogg',whinny='baby-animals_0/Whinny.ogg',growl='dog_0/dog/dog-growl.flac',splash1='ezwa-water_splash/ezwa-water_splash/water_splash-01.flac',splash2='ezwa-water_splash/ezwa-water_splash/water_splash-04.flac',coin='coinsounds/CoinSounds/Coin1.mp3',start='car_sound_effects_pack/Car_Engine_Start_Up.ogg',drive='car_sound_effects_pack/Car_Acceleration_2.ogg',horn='car_sound_effects_pack/Car_Horn.ogg',door='car_sound_effects_pack/Car_Door_Close.ogg',raven='crow_caw.wav').items(): save(n,trim(load(f)),.75)
b=trim(load('baby-animals_0/Bark.ogg')); save('bark',np.concatenate([b,gap(.14),b*.9]),.75)
c=[trim(load(f'coinsounds/CoinSounds/Coin{i}.mp3')) for i in(1,3,5,7,2)]; L=int(1.6*SR); m=np.zeros(L)
for i in range(12): a=c[i%5]; o=int((i*.055+rng.uniform(0,.03))*SR); k=min(len(a),L-o); m[o:o+k]+=a[:k]/np.abs(a).max()*rng.uniform(.4,1)
save('coins',m,.75)
save('hammer',trim(load('workshop/workshop/workshop - wood hammering.wav',0,1.6)),.7)
save('mill',loop(low(load('sfx_loops/machine_08.ogg'),1400)),.6); save('dairy',loop(low(load('sfx_loops/pump_01.ogg'),1800),.2),.6); save('weaver',loop(low(load('sfx_loops/machine_06.ogg'),2200),.25),.6); save('tractor',loop(low(load('car_sound_effects_pack/Car_Engine_Loop.ogg'),900),.4),.6)
save('bell',trim(load('bell.mp3')),.6)
r=np.random.default_rng(5); N=6*SR; a=high(low(r.normal(0,1,N),5200),700)*.5 # rain: a soft hiss with single drops
for i in range(900): o=int(r.uniform(0,N-900)); k=r.integers(150,700); a[o:o+k]+=np.sin(np.arange(k)/SR*2*np.pi*r.uniform(1400,4200))*np.exp(-np.arange(k)/(k*.22))*r.uniform(.3,2.2)
save('rain',loop(a,1),.6)
w=load('birds-isaiah658_0.ogg'); m=load('amb_morning_0.ogg',5,len(w)/SR); m=np.resize(m,len(w)); save('ambience',loop(high(w,500)/np.abs(w).max()+high(m,150)/np.abs(m).max()*.5,2),.7,'64k')
save('music',load('gone_fishin_by_memoraphile_CC0_0.mp3'),.8,'64k')
for f in sorted(os.listdir(D)): print(f,os.path.getsize(D+f)//1024,'KB',end='; ')
