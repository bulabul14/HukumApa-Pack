# Fungsi lama di tampilan 0.5.0: berkas semua.hukumapa, nama, penanda MK, catatan dan sorotan, laporan, rincian, lampiran, PDF, ukuran huruf, hapus semua.
# Bagian: bash alat/uji/jalan.sh alat/uji/uji71.py. Butuh semua.hukumapa (lihat SEMUA di wd.py).
import wd,base64;from wd import *
from uji70 import f,siap,fk,klik
from urllib.parse import urlparse,parse_qs
LOG=lambda:[x for x in open('/tmp/uji-bin/log').read().split('\n') if x]
def buka(h,t=.9): js('KERANGKA.buka(arguments[0])',h);time.sleep(t)
def sampai(c,t=60):
    e=time.time()+t
    while time.time()<e:
        v=f('return '+c)
        if v: return v
        time.sleep(.2)
    raise SystemExit('waktu habis: '+c)
def blok(a,q): f("""const w=document.createTreeWalker(document.getElementById(arguments[0]),4);let n;while(n=w.nextNode()){const i=n.data.indexOf(arguments[1]);if(i>=0){const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+arguments[1].length);const s=window.getSelection();s.removeAllRanges();s.addRange(r);return true}}""",a,q);time.sleep(.5)
def bagian(): return f("return Object.fromEntries([...document.querySelectorAll('.rc-b')].map(b=>[b.querySelector('h3').textContent,b.querySelectorAll('li').length]))")
def nama(t):
    f("const f=document.querySelector('#awal [data-nama-form]');f.parentElement.querySelector('[data-nama-ubah]').click();f.querySelector('input').value=arguments[0];f.requestSubmit()",t);return f("return document.querySelector('#awal h1').textContent")
mulai();time.sleep(2);siap();w=js('return innerWidth')
# 1. Pasang dari berkas
d=base64.b64encode(open(SEMUA,'rb').read()).decode();buka('paket')
f("const b=Uint8Array.from(window.atob(arguments[0]),c=>c.charCodeAt(0)),t=new window.DataTransfer();t.items.add(new window.File([b],'semua.hukumapa'));const i=document.getElementById('pkBerkas');i.files=t.files;i.dispatchEvent(new window.Event('change',{bubbles:true}))",d);del d
print('pasang',sampai("/^(1\\.?\\d{3}) dari/.test(document.getElementById('pkRingkas').textContent)&&document.getElementById('pkRingkas').textContent",90),flush=True)
# 2. Nama dibaca sebagai teks, bukan HTML
js('KERANGKA.depan()');time.sleep(.5)
assert nama('<b>A</b>')=='Selamat datang, <b>A</b>, di HukumApa';assert nama('  Budi   Santoso ')=='Selamat datang, Budi Santoso, di HukumApa';assert nama('')=='Selamat datang di HukumApa'
for n,h in [('awRiset','#opini'),('awDiskusi','#forum'),('awPutusanMk','#putusan-mk'),('awPutusanPn','#putusan-pengadilan'),('awPeraturan','#peraturan')]:
    js('KERANGKA.depan()');time.sleep(.3);fk('#'+n);time.sleep(.4);assert f('return location.hash')==h,n
print('nama dan ikon',flush=True)
# 3. Penanda MK dan pencarian
buka('uu-7-2017/pasal-222',2.5);assert f("return [...document.querySelectorAll('#pasal-222 .no .tag')].map(x=>x.textContent)")==['Dibatalkan MK']
js('KERANGKA.depan()');time.sleep(.3);f("document.getElementById('hq').value='pesangon';document.getElementById('hForm').requestSubmit()");time.sleep(1.5);shot('u1')
assert f("return document.querySelectorAll('.hit').length")>3
# 4. Catatan, sorotan, laporan
buka('uu-27-2022/pasal-4',2);blok('pasal-4','Data Pribadi');assert not f("return document.getElementById('sorotBar').hidden");shot('u2');fk('#sorotBtn');time.sleep(.5);assert f("return document.querySelectorAll('#pasal-4 mark.sorot').length")==1
fk('#pasal-4 [data-catat]');time.sleep(.2);f("const f=document.querySelector('#pasal-4 .isian');f.t.value='<b>penting</b>\\nbaca lagi';f.requestSubmit()");time.sleep(.6)
assert f("return document.querySelector('#pasal-4 .cttn p').textContent")=='<b>penting</b>\nbaca lagi';shot('u3')
blok('pasal-4','spesifik');fk('#pasal-4 [data-lapor]');time.sleep(.3);assert f("return document.querySelector('#pasal-4 .isian').tertulis.value")=='spesifik'
f("const x=document.querySelector('#pasal-4 .isian');x.harus.value='khusus';x.requestSubmit()");time.sleep(.6)
L=[x for x in LOG() if 'issues/new' in x];assert len(L)==1;b=parse_qs(urlparse(L[0]).query);assert 'khusus' in b['body'][0] and 'penting' not in str(b)
buka('catatan');assert 'penting' in f("return document.getElementById('ctIsi').innerText");shot('u4')
fk('#ctHapus');time.sleep(.2);fk('#ctHapus');time.sleep(.5);assert f("return document.querySelectorAll('.ct').length")==0
print('catatan',flush=True)
# 5. Rincian: aturan turunan, dan semua rincian terbuka tanpa galat
buka('rincian/uu-7-2021');b=bagian();print(b);assert any(k.startswith('Aturan turunan') and v>=5 for k,v in b.items())
f("""window.H=null;(async()=>{const k=await window.parent.__TAURI__.core.invoke('muat'),x=[];for(const r of k.katalog.peraturan){location.hash='rincian/'+r.slug;await new Promise(z=>setTimeout(z,12));const h=document.getElementById('rinciIsi');if(!h.querySelector('h2')||/undefined|NaN|null/.test(h.innerText))x.push(r.slug)}window.H=[k.katalog.peraturan.length,x]})()""")
n=sampai('window.H',90);print('rincian',n,flush=True);assert not n[1]
# 6. Lampiran dan PDF
buka('perpres-116-2026/lampiran',3);n=f("return [document.querySelectorAll('[id^=lampiran-]').length,document.querySelectorAll('#content tr').length,document.querySelectorAll('.gbr a').length]");print('lampiran',n);assert n[0]>100 and n[1]>1000 and n[2]==17;shot('u5')
f("window.H=null;window.parent.__TAURI__.core.invoke('buat_pdf',{slug:'uu-27-2022',pasal:'pasal-4',penjelasan:true,tanggal:'29 Desember 2026',cetak:false}).then(x=>window.H=JSON.stringify(x)||'ok',e=>window.H='GALAT '+e)");n=sampai('window.H');print('pdf',n);assert 'GALAT' not in n
# 7. Ukuran huruf dan kontras berlaku untuk seluruh jendela
buka('setelan/tampilan')
f("const s=document.getElementById('stUkuran');s.value='150';s.dispatchEvent(new window.Event('change',{bubbles:true}))");time.sleep(.8);x=js('return innerWidth');assert abs(w/x-1.5)<.03,(w,x)
f("const s=document.getElementById('stKontras');s.value='tinggi';s.dispatchEvent(new window.Event('change',{bubbles:true}))");time.sleep(.4);assert js("return document.documentElement.dataset.kontras")=='tinggi';shot('u6')
f("const s=document.getElementById('stUkuran');s.value='100';s.dispatchEvent(new window.Event('change',{bubbles:true}))");time.sleep(.6);assert js('return innerWidth')==w
# 8. Hapus semua butuh dua klik
buka('paket');fk('[data-hapus-semua]');time.sleep(.3);assert not f("return document.getElementById('pkRingkas').textContent").startswith('0 ');fk('[data-hapus-semua]')
sampai("document.getElementById('pkRingkas').textContent.startsWith('0 ')");shot('u7')
g=js('return window.__g');assert not g,g
tutup();print('LULUS')
