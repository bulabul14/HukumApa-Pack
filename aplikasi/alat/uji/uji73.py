# PDF milik pengguna di Perpustakaanku: tambah (dua berkas bergiliran), tolak yang bukan PDF dan yang sudah ada, cari, baca di tab, ubah, hapus.
import wd,glob,base64;from wd import *
from uji70 import f,siap,fk
D=os.environ['XDG_DATA_HOME']+'/id.hukumapa.perpustakaan/pdf/'
ada=lambda:sorted(os.path.basename(x) for x in glob.glob(D+'*'))
def pilih(*b): f("const t=new window.DataTransfer();for(const [n,i] of arguments[0])t.items.add(new window.File([i],n,{type:'application/pdf'}));const i=document.querySelector('[data-pdf]');i.files=t.files;i.dispatchEvent(new window.Event('change',{bubbles:true}))",b);time.sleep(.4)
def simpan(**v): f("const d=document.querySelector('.dk');for(const [k,x] of Object.entries(arguments[0]))d.elements[k].value=x;d.requestSubmit()",v);time.sleep(.8)
isi=lambda:f("return document.querySelector('[data-isi]').innerText")
nilai=lambda:f("const d=document.querySelector('.dk');return d&&[...d.elements].filter(x=>x.name).map(x=>x.value)")
kosong=['']*8
b64=lambda p:base64.b64encode(p).decode()
def berkas(n,p): f("const t=new window.DataTransfer();t.items.add(new window.File([Uint8Array.from(atob(arguments[1]),c=>c.charCodeAt(0))],arguments[0]));const i=document.querySelector('[data-pdf]');i.files=t.files;i.dispatchEvent(new window.Event('change',{bubbles:true}))",n,b64(p));time.sleep(.4)
# PDF tiga halaman dengan huruf bawaan, tanpa pustaka tambahan.
def buat(hal):
    o=[b'<</Type/Catalog/Pages 2 0 R>>',b'<</Type/Pages/Kids[%s]/Count %d>>'%(b' '.join(b'%d 0 R'%(4+2*i) for i in range(len(hal))),len(hal)),b'<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>']
    for i,t in enumerate(hal):
        c=b'BT /F 18 Tf 72 760 Td (%s) Tj ET'%t.encode();o+=[b'<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F 3 0 R>>>>/Contents %d 0 R>>'%(5+2*i),b'<</Length %d>>stream\n'%len(c)+c+b'\nendstream']
    d=b'%PDF-1.4\n';at=[]
    for i,x in enumerate(o,1): at.append(len(d));d+=b'%d 0 obj\n'%i+x+b'\nendobj\n'
    return d+b'xref\n0 %d\n0000000000 65535 f \n'%(len(o)+1)+b''.join(b'%010d 00000 n \n'%x for x in at)+b'trailer<</Size %d/Root 1 0 R>>\nstartxref\n%d\n%%%%EOF'%(len(o)+1,len(d))
asli=buat(['Pasal satu','Pasal dua cendrawasih','Pasal tiga'])
teks=lambda:f("return document.getElementById('pdf').innerText")
mulai();time.sleep(2);siap();js("KERANGKA.buka('beranda')");time.sleep(.8)
berkas('Permenaker asli.pdf',asli);assert nilai()==kosong,nilai();shot('v1')
simpan(jenis='Peraturan Menteri',nomor='5',tahun='2021',tentang='Tata Cara <b>JKK</b>: "JKM"/JHT',singkatan='Permenaker JKK',lembaran='BN 2021 No. 293',tautan='jdih.kemnaker.go.id/katalog?a=1&b=2');assert nilai() is None
pilih(['SOP kantor.pdf','%PDF-1.4 dua'],['lain.pdf','%PDF-1.4 tiga']);simpan();assert nilai()==kosong;simpan(jenis='Qanun',nomor='12-A/II',tahun='1439 H',nama='Bebas')
print(ada());assert ada()==['Peraturan Menteri 5 Tahun 2021 - Tata Cara -b-JKK--b-- -JKM--JHT.pdf','Qanun 12-A-II Tahun 1439 H - Bebas.pdf','SOP kantor.pdf']
assert open(D+ada()[0],'rb').read()==asli and '<b>JKK</b>' in isi() and 'SOP kantor' in isi() and 'Qanun 12-A/II/1439 H' in isi();shot('v2')
pilih(['salinan.pdf','%PDF-1.4 dua']);simpan(jenis='Perda');assert nilai() and len(ada())==3;fk('[data-batal]')
pilih(['bukan.pdf','halo']);simpan(jenis='Perda');assert nilai() and len(ada())==3;fk('[data-batal]');assert nilai() is None
cari=lambda t:(f("const q=document.querySelector('[data-cari]');q.value=arguments[0];q.dispatchEvent(new window.Event('input',{bubbles:true}))",t),time.sleep(.5))
cari('permen 5/2021');assert 'JKK' in isi() and 'SOP' not in isi()
# Baca di tab sendiri: gambar halaman, cari, ukuran, keterangan, tautan asal, aplikasi PDF.
fk('[data-dok]');time.sleep(3);assert '/ 3' in teks(),teks();assert js("return document.querySelector('.tab.on').innerText").strip().startswith('Peraturan Menteri 5/2021')
assert f("const c=document.querySelector('.pf-g canvas'),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;for(let i=0;i<d.length;i+=4)if(d[i+3]>0&&d[i]<90)return true;return false");shot('v4')
fk('#pdf [data-a=cari]');f("const q=document.querySelector('#pdf [data-q]');q.value='cendrawasih';q.dispatchEvent(new window.Event('input',{bubbles:true}))");time.sleep(1.5);assert '1 dari 1' in teks() and f("return document.querySelector('[data-hal]').value")=='2',teks();shot('v5');fk('#pdf [data-a=tutup]')
z=f("return document.querySelector('#pdf [data-z]').innerText");fk('#pdf [data-a=besar]');time.sleep(.4);assert f("return document.querySelector('#pdf [data-z]').innerText")!=z
fk('#pdf [data-a=ket]');assert 'BN 2021 No. 293' in teks() and '<b>JKK</b>' in teks();fk('#pdf [data-a=asal]');time.sleep(.5);assert 'https://jdih.kemnaker.go.id/katalog?a=1&b=2' in open('/tmp/uji-bin/log').read()
fk('#pdf [data-a=luar]');time.sleep(.5);l=open('/tmp/uji-bin/log').read();assert D+ada()[0] in l,l
js('location.reload()');time.sleep(3);siap();js("KERANGKA.buka('pdf/1')");time.sleep(2.5);assert '/ 3' in teks() and f("return document.querySelector('[data-hal]').value")=='2',teks()
js("KERANGKA.buka('beranda')");time.sleep(.8);cari('jkk');fk('[data-ubah-dok]');time.sleep(.3);simpan(tentang='Judul baru',tahun='2022');cari('');assert 'Judul baru' in isi() and 'Menteri 5/2022' in isi();shot('v3')
assert '5/2022' in js("return document.getElementById('tabs').innerText")
js('KERANGKA.depan()');time.sleep(.3);f("document.getElementById('hq').value='judul baru';document.getElementById('hForm').requestSubmit()");time.sleep(1);assert 'PDF milikmu' in f("return document.getElementById('hResults').innerText")
js("KERANGKA.buka('beranda')");time.sleep(.6)
for _ in range(3): fk('[data-ubah-dok]');time.sleep(.3);n=len(ada());fk('[data-hapus-dok]');assert len(ada())==n;fk('[data-hapus-dok]');time.sleep(.7);assert len(ada())==n-1
js("KERANGKA.buka('pdf/1')");time.sleep(1);assert 'sudah tidak ada' in teks(),teks()
g=js('return window.__g');assert not g,g
tutup();print('LULUS')
