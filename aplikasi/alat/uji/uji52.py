# 0.4.8: teks lampiran, tautan berkas lampiran, ukuran huruf, dan kontras.
import wd,base64;from wd import *
def buka(h,t=1): js("location.hash=arguments[0]",h);time.sleep(t)
mulai();tunggu("document.querySelectorAll('.pk').length");time.sleep(1)
js("window.G=null;window.onerror=m=>{G=m};window.addEventListener('unhandledrejection',e=>{G=String(e.reason)})")
d=base64.b64encode(open(SEMUA,'rb').read()).decode()
js("const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0));const t=new DataTransfer();t.items.add(new File([b],'semua.hukumapa'));const i=document.getElementById('pkBerkas');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))",d)
tunggu("/dari 2[4-9]\\d/.test(document.getElementById('rbCount').textContent)",80)
# 1. Perpres 116/2026: lampiran di daftar isi, isi, dan jumlah pasal tidak ikut bertambah
buka('perpres-116-2026',2);tunggu("document.querySelectorAll('.pasal').length>100")
n=js("return {pasal:document.querySelector('.cover .status').innerText,bagian:document.querySelectorAll('[id^=lampiran-]').length,nav:document.querySelectorAll('#nav a[data-p^=lampiran-]').length,tabel:document.querySelectorAll('.tb-p').length,gambar:[...document.querySelectorAll('.gbr a')].map(a=>a.href),baris:document.querySelectorAll('#content tr').length}")
print({**n,'gambar':len(n['gambar'])});assert n['bagian']==n['nav']>100 and n['baris']>1000 and len(n['gambar'])==17 and all('setneg.go.id' in g and '#page=' in g for g in n['gambar'])
assert js("return !document.getElementById('content').innerText.includes('belum diubah menjadi teks')")
def ke(i,nama): buka('perpres-116-2026/'+i,1.2);shot(nama)
bg=js("return Object.fromEntries([...document.querySelectorAll('[id^=lampiran-] .no a:first-child')].map(a=>[a.textContent,a.closest('article').id]))")
ke('lampiran','l1');ke(bg['1.1. Analisis Situasi Pembangunan Bidang Kesehatan Indonesia'],'l2');ke(bg['1. Angka kematian ibu'],'l3');ke(bg['Aceh'],'l4')
ke(next(v for k,v in bg.items() if k.startswith('4.2 ')),'l5');ke(next(v for k,v in bg.items() if k.startswith('1.1.2.')),'l6')
print(js("return [document.getElementById('crumb').innerText,document.querySelector('#nav .pl.on').innerText]"))
# 2. Cari di dalam peraturan dan di semua peraturan
js("const q=document.getElementById('q');q.value='Tojo Una-Una';q.dispatchEvent(new Event('input'))");time.sleep(.6);h=js("return document.getElementById('results').innerText");print(h[:200]);shot('l7');assert 'Sulawesi Tengah' in h and 'Lampiran III' in h
js("document.querySelector('#results .hit').click()");time.sleep(1);assert js("return location.hash").startswith('#perpres-116-2026/lampiran-3-')
buka('beranda');js("const q=document.getElementById('hq');q.value='schistosomiasis';q.dispatchEvent(new Event('input'))");time.sleep(1.2);h=js("return document.getElementById('hResults').innerText");print(h[:400]);assert 'Lampiran I' in h and 'Pasal BAB' not in h;shot('l8')
js("const q=document.getElementById('hq');q.value='';q.dispatchEvent(new Event('input'))")
# 3. Lampiran lain hanya bertautan
buka('pp-5-2021/lampiran',2);n=js("return [...document.querySelectorAll('.lp')].map(c=>c.querySelectorAll('a').length)");print(n);assert n==[16,21,1,1];shot('l9')
buka('pp-24-2021/lampiran',1.5);assert js("return document.querySelectorAll('.lp a').length")==1;shot('l10')
# Semua peraturan masih terbuka, dan setiap lampiran punya tautan
n=js("return (async()=>{const k=await window.__TAURI__.core.invoke('muat');const x=[];let n=0;for(const r of k.katalog.peraturan){const t=await window.__TAURI__.core.invoke('baca',{slug:r.slug}),d=typeof t==='string'?JSON.parse(t):t;if(!d.lampiran||!d.lampiran.length)continue;n++;location.hash=r.slug;for(let i=0;i<60&&document.getElementById('regTitle').textContent!==d.singkatan;i++)await new Promise(z=>setTimeout(z,50));const c=[...document.querySelectorAll('.lp')];if(c.length!==d.lampiran.length||c.some(e=>!e.querySelector('a')))x.push(r.slug)}return [n,x,G]})()");print(n);assert n[0]==23 and not n[1] and not n[2]
# 4. PDF satu bagian
buka('perpres-116-2026/'+bg['Aceh'],1.5);p=js("return (async()=>{try{return JSON.stringify(await window.__TAURI__.core.invoke('buat_pdf',{slug:'perpres-116-2026',pasal:arguments[0],penjelasan:true,tanggal:'24 Desember 2026',cetak:false}))}catch(e){return 'GALAT '+e}})()",bg['Aceh']);assert 'Lampiran III Aceh' in p,p;print(p)
# 5. Ukuran huruf dan kontras, tetap sesudah dibuka ulang
buka('setelan');w=js("return innerWidth");shot('s1')
js("const s=document.getElementById('stUkuran');s.value='150';s.dispatchEvent(new Event('change',{bubbles:true}))");time.sleep(.8);w2=js("return innerWidth");print(w,w2);assert abs(w/w2-1.5)<.03
js("const s=document.getElementById('stKontras');s.value='tinggi';s.dispatchEvent(new Event('change',{bubbles:true}))");time.sleep(.3);shot('s2')
buka('uu-27-2022',1.5);shot('s3');buka('awal');shot('s4')
js("location.reload()");time.sleep(3);assert js("return [innerWidth,document.documentElement.dataset.kontras]")==[w2,'tinggi']
js("document.dispatchEvent(new KeyboardEvent('keydown',{key:'0',ctrlKey:true,bubbles:true}))");time.sleep(.6);assert js("return innerWidth")==w
js("document.documentElement.dataset.theme='gelap'");buka('perpres-116-2026/'+bg['1. Angka kematian ibu'],2);shot('s5')
js("document.getElementById('stKontras').value='';document.getElementById('stKontras').dispatchEvent(new Event('change'))");time.sleep(.3);shot('s6')
r('POST',f'/session/{wd.S}/window/rect',{'width':740,'height':800});time.sleep(.5);shot('s7')
assert js("return document.documentElement.scrollWidth<=innerWidth+1");tutup();print('LULUS')
