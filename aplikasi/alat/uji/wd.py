# Pembantu uji tampilan lewat tauri-driver. Jalankan lewat jalan.sh.
import json,urllib.request,urllib.error,base64,time,sys,os
from pathlib import Path
AKAR=Path(__file__).resolve().parents[2]
SEMUA=os.environ.get('HUKUMAPA_SEMUA',AKAR.parent/'semua.hukumapa')
SHOT=Path('/tmp/shot');SHOT.mkdir(exist_ok=True)
B='http://127.0.0.1:4444'
def r(m,p,d=None):
    q=urllib.request.Request(B+p,method=m,data=None if d is None else json.dumps(d).encode(),headers={'content-type':'application/json'})
    try: return json.load(urllib.request.urlopen(q,timeout=60))['value']
    except urllib.error.HTTPError as e: raise SystemExit(e.read().decode()[:800])
def mulai():
    global S
    S=r('POST','/session',{'capabilities':{'alwaysMatch':{'tauri:options':{'application':str(Path(os.environ.get('CARGO_TARGET_DIR',AKAR/'src-tauri/target'))/'debug/hukumapa')}}}})['sessionId']
def js(c,*a): return r('POST',f'/session/{S}/execute/sync',{'script':c,'args':list(a)})
def shot(n): open(SHOT/f'{n}.png','wb').write(base64.b64decode(r('GET',f'/session/{S}/screenshot')))
def tutup(): r('DELETE',f'/session/{S}')
def tunggu(c,t=30):
    e=time.time()+t
    while time.time()<e:
        v=js('return '+c)
        if v: return v
        time.sleep(.15)
    raise SystemExit('waktu habis: '+c)
