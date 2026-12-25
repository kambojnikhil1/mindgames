import json,os,sys,urllib.request,concurrent.futures as cf
S=os.path.join(os.environ['FARM_WORK'],'ph','')
UA={'User-Agent':'asset-fetch/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=50).read()
def save(u,p):
    if os.path.exists(p) and os.path.getsize(p): return
    os.makedirs(os.path.dirname(p),exist_ok=True); d=get(u); open(p,'wb').write(d)
def safe(rel):
    assert not rel.startswith('/') and '..' not in rel, rel; return rel
jobs=[]
def model(a,res='1k'):
    f=json.loads(get('https://api.polyhaven.com/files/'+a)); g=f['gltf'][res]['gltf']
    o=[(g['url'],S+'m/'+a+'/'+a+'.gltf')]
    return o+[(v['url'],S+'m/'+a+'/'+safe(r)) for r,v in g['include'].items()]
def tex(a,res='1k'):
    f=json.loads(get('https://api.polyhaven.com/files/'+a)); o=[]
    for m in ['Diffuse','nor_gl','Rough','AO','arm','Displacement']:
        if m in f and res in f[m] and 'jpg' in f[m][res]: o.append((f[m][res]['jpg']['url'],S+'t/'+a+'/'+m+'.jpg'))
    return o
ms=sys.argv[1].split(',') if sys.argv[1] else []; ts=sys.argv[2].split(',') if sys.argv[2] else []
with cf.ThreadPoolExecutor(12) as ex:
    r=[ex.submit(model,m) for m in ms]+[ex.submit(tex,t) for t in ts]
    al=[]
    for n,x in zip(ms+ts,r):
        try: al+=x.result()
        except Exception as e: print('ERR',n,repr(e)[:100])
    for x in [ex.submit(save,*j) for j in al]:
        try: x.result()
        except Exception as e: print('ERR',repr(e)[:100])
