# 0.4.7: halaman rincian peraturan dan daftar aturan turunan.
import wd,base64;from wd import *
def buka(h,t=1): js("location.hash=arguments[0]",h);time.sleep(t)
isi="document.getElementById('rinciIsi')"
def bagian(): return js("return Object.fromEntries([...document.querySelectorAll('.rc-b')].map(b=>[b.querySelector('h3').textContent,b.querySelectorAll('li').length]))")
mulai();tunggu("document.querySelectorAll('.pk').length");time.sleep(1)
d=base64.b64encode(open(SEMUA,'rb').read()).decode()
js("const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0));const t=new DataTransfer();t.items.add(new File([b],'semua.hukumapa'));const i=document.getElementById('pkBerkas');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))",d)
tunggu("/dari 2\\d\\d/.test(document.getElementById('rbCount').textContent)",80)
# 1. Kartu di perpustakaan membuka rincian dulu, lalu tombolnya membuka teks
buka('beranda');js("const q=document.getElementById('rbQ');q.value='7 2021';q.dispatchEvent(new Event('input'))");time.sleep(.5)
js("document.querySelector('#regs a[href=\"#rincian/uu-7-2021\"]').click()");tunggu(isi+".querySelector('.rc-b')")
print(js("return location.hash"),bagian());shot('r1');js("scrollTo(0,650)");time.sleep(.3);shot('r2')
b=bagian();assert any(k.startswith('Aturan turunan') and v==5 for k,v in b.items());assert any(k.startswith('Dasar hukum') for k in b) and any(k.startswith('Mengubah') for k in b)
js(isi+".querySelector('.pk-atas a.ai-go').click()");tunggu("document.querySelectorAll('.pasal').length");print(js("return location.hash"),js("return document.getElementById('regRinci').href"));shot('r3')
assert js("return !document.querySelector('#content .rc-b')")
# 2. UU Cipta Kerja: turunan sendiri dan warisan dari UU 11/2020
buka('rincian/uu-6-2023');print(bagian());js("document.querySelectorAll('.rc-b')[1].scrollIntoView()");time.sleep(.3);shot('r4')
assert [v for k,v in bagian().items() if 'sebelumnya' in k][0]>=40
buka('rincian/pp-35-2021');print(bagian());shot('r5');assert any(k.startswith('Melaksanakan') for k in bagian())
buka('rincian/uud-1945');print(bagian());shot('r6');assert 'Darurat' not in js('return '+isi+'.innerText')
# UU Darurat tidak punya kode: tautannya harus tetap ke peraturan yang benar
d=json.load(open(AKAR/'ui/data/direktori.json'));by={r_[1]:r_ for r_ in d['rows']}
u=next(r_ for r_ in d['rows'] if d['jenis'][r_[0]]['singkat']=='UU Darurat' and any(x[1] in by and d['jenis'][by[x[1]][0]]['singkat']=='UU Darurat' for x in r_[6]))
buka('rincian/%d'%u[1]);ke=js("return [...document.querySelectorAll('.rc-b li a')].map(a=>+a.hash.split('/')[1])");print(u[1],ke);assert any(x[1] in ke for x in u[6])
# 3. Direktori: lencana jumlah, lalu rincian peraturan yang teksnya belum ada
buka('direktori',1.5);js("const q=document.getElementById('dq');q.value='uu 26 2007';q.dispatchEvent(new Event('input'))");time.sleep(.8);shot('r7')
print(js("return document.querySelector('#dItems').innerText.slice(0,500)"))
js("const q=document.getElementById('dq');q.value='17 2003 keuangan negara';q.dispatchEvent(new Event('input'))");time.sleep(.8)
js("document.querySelector('.d-links a').click()");time.sleep(1);print(js("return location.hash"),bagian());shot('r8')
js("document.querySelector('#rinciIsi [data-minta]').click()");time.sleep(.4);print(js("return location.hash+' '+document.getElementById('fMinta').nama.value"));assert js("return location.hash")=='#kontribusi'
# 4. Semua rincian bisa dibuka tanpa galat; tautan dalam mengarah ke halaman yang ada
buka('beranda');js("""window.G=null;window.onerror=(m)=>{G=m};window.addEventListener('unhandledrejection',e=>{G=String(e.reason)})""")
n=js("return (async()=>{const k=await window.__TAURI__.core.invoke('muat');const x=[];for(const r of k.katalog.peraturan){location.hash='rincian/'+r.slug;await new Promise(z=>setTimeout(z,25));const h=document.getElementById('rinciIsi');if(!h.querySelector('h2')||/undefined|NaN|null/.test(h.innerText))x.push(r.slug)}return [k.katalog.peraturan.length,x,G]})()")
print(n);assert not n[1] and not n[2]
# 5. Belum diunduh: tombol unduh di halaman rincian
js("window.__TAURI__.core.invoke('hapus',{slug:['uu-40-2007']})");time.sleep(.5);js("location.reload()");time.sleep(3);buka('rincian/uu-40-2007');print(js("return document.querySelector('#rinciIsi .pk-atas').innerText"));assert 'Unduh teksnya' in js("return document.querySelector('#rinciIsi .pk-atas').innerText")
r('POST',f'/session/{wd.S}/window/rect',{'width':740,'height':800});buka('rincian/uu-26-2007');shot('r9');js("scrollTo(0,700)");time.sleep(.3);shot('r10')
buka('awal');shot('r11');tutup();print('LULUS')
