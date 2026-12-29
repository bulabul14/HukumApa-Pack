# Batas jendela baru: paling banyak sepuluh, dan alamat yang terlalu panjang atau berisi karakter kontrol ditolak.
import wd;from wd import *
from uji70 import siap
def buka(a,n=1):
    js("window.__h=[];(async()=>{const x=await Promise.allSettled(Array.from({length:arguments[1]},()=>window.__TAURI__.core.invoke('jendela_baru',{alamat:arguments[0]})));window.__h=x.map(y=>y.status==='fulfilled'?'':String(y.reason))})()".replace('arguments[1]',str(n)).replace('arguments[0]',json.dumps(a)))
    return tunggu('window.__h.length&&window.__h',40)
mulai();time.sleep(2);siap()
assert buka('a'*1025)==['Alamat bacaan tidak dikenal.'];assert buka('awal\n')==['Alamat bacaan tidak dikenal.']
h=buka('awal',12);print(h);assert h.count('')==9 and sum('Paling banyak 10' in x for x in h)==3
print('LULUS');r('DELETE',f'/session/{wd.S}')
