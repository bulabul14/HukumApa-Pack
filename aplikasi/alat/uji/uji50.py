# 0.4.6: penanda putusan MK, status di hasil pencarian, tingkat bukti, catatan dan sorotan, laporan lewat GitHub.
import wd,base64;from wd import *
def buka(h): js("location.hash=arguments[0]",h);time.sleep(1.2)
def tag(a): return js("return [...document.getElementById(arguments[0]).querySelectorAll('.no .tag')].map(x=>x.textContent)",a)
def lihat(a): js("document.getElementById(arguments[0]).scrollIntoView();scrollBy(0,-80)",a);time.sleep(.4)
def blok(a,q): js("""const w=document.createTreeWalker(document.getElementById(arguments[0]),4);let n;while(n=w.nextNode()){const i=n.data.indexOf(arguments[1]);if(i>=0){const r=document.createRange();r.setStart(n,i);r.setEnd(n,i+arguments[1].length);const s=getSelection();s.removeAllRanges();s.addRange(r);return true}}""",a,q);time.sleep(.5)
mulai();tunggu("document.querySelectorAll('.pk').length");time.sleep(1)
d=base64.b64encode(open(SEMUA,'rb').read()).decode()
js("const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0));const t=new DataTransfer();t.items.add(new File([b],'semua.hukumapa'));const i=document.getElementById('pkBerkas');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))",d)
tunggu("/dari 2\\d\\d/.test(document.getElementById('rbCount').textContent)",80)
# 1. Penanda MK
buka('uu-7-2017/pasal-222');print(tag('pasal-222'));assert tag('pasal-222')==['Dibatalkan MK'];lihat('pasal-222');shot('m1')
print(js("return [...document.querySelectorAll('.riwayat small a')].slice(0,3).map(a=>a.href)"))
assert js("return [...document.querySelectorAll('.riwayat small a')].every(a=>a.href.startsWith('https://s.mkri.id/')||a.href.includes('mkri.id'))")
print(js("const o={};document.querySelectorAll('.no .tag').forEach(t=>o[t.textContent]=(o[t.textContent]||0)+1);return o"))
js("scrollTo(0,0);document.querySelector('.bukti').open=true");time.sleep(.3);shot('m2')
# 2. Pencarian
buka('beranda');js("document.getElementById('hq').value='pencurian';document.getElementById('hForm').requestSubmit()");time.sleep(1.5);shot('c1')
print(js("return [...document.querySelectorAll('.hit')].slice(0,8).map(h=>h.querySelector('b').textContent+' | '+[...h.querySelectorAll('.tag')].map(t=>t.textContent))"))
js("document.getElementById('hq').value='pesangon';document.getElementById('hBerlaku').click()");time.sleep(1.5);print(js("return [...document.querySelectorAll('.hit-st')].map(h=>h.textContent).join()"));shot('c2')
assert js("return ![...document.querySelectorAll('.hit-st')].some(h=>/tidak berlaku|pengubah|Dihapus|Dibatalkan/.test(h.textContent))")
# 5. Catatan dan sorotan
buka('uu-27-2022/pasal-4');blok('pasal-4','Data Pribadi');assert not js("return document.getElementById('sorotBar').hidden");lihat('pasal-4');blok('pasal-4','Data Pribadi');shot('s1')
js("document.getElementById('sorotBtn').click()");time.sleep(.5);assert js("return document.querySelectorAll('#pasal-4 mark.sorot').length")==1
js("document.querySelector('#pasal-4 [data-catat]').click()");time.sleep(.2)
js("const f=document.querySelector('#pasal-4 .isian');f.t.value='<b>penting</b>\\nbaca lagi';f.requestSubmit()");time.sleep(.6)
assert js("return document.querySelector('#pasal-4 .cttn p').textContent")=='<b>penting</b>\nbaca lagi';shot('s2')
js("location.reload()");time.sleep(4);assert js("return document.querySelectorAll('#pasal-4 mark.sorot').length+'|'+document.querySelectorAll('#pasal-4 .cttn').length")=='1|1'
# Sorotan lintas butir dan yang bertumpuk dilebur
js("const a=document.querySelectorAll('#pasal-4 .ay'),r=document.createRange();r.setStart(a[0].lastElementChild,0);r.setEnd(a[2].lastElementChild.firstChild,5);const s=getSelection();s.removeAllRanges();s.addRange(r)");time.sleep(.5)
js("document.getElementById('sorotBtn').click()");time.sleep(.5);print('potongan',js("return [document.querySelectorAll('#pasal-4 mark.sorot').length,new Set([...document.querySelectorAll('#pasal-4 mark.sorot')].map(m=>m.dataset.i)).size]"));shot('s3')
# 4. Laporan
blok('pasal-4','spesifik');js("document.querySelector('#pasal-4 [data-lapor]').click()");time.sleep(.3)
f="document.querySelector('#pasal-4 .isian')";assert js(f"return {f}.tertulis.value")=='spesifik';js(f"{f}.harus.value='khusus'");shot('l1');js(f"{f}.requestSubmit()");time.sleep(.5)
buka('kontribusi');shot('k1');js("const f=document.getElementById('fMinta');f.nama.value='UU 27/2022';f.nama.dispatchEvent(new Event('input'))");assert not js("return document.getElementById('mintaAda').hidden")
js("const f=document.getElementById('fMinta');f.nama.value='UU Nomor 5 Tahun 1960';f.nama.dispatchEvent(new Event('input'));f.requestSubmit()");time.sleep(.4)
from urllib.parse import urlparse,parse_qs
L=[parse_qs(urlparse(x).query)["title"][0]+"\n"+parse_qs(urlparse(x).query)["body"][0] for x in open("/tmp/uji-bin/log").read().split("\n") if "issues/new" in x];print(*L,sep="\n---\n");assert len(L)==2 and 'khusus' in L[0] and 'penting' not in str(L)
buka('catatan');shot('s4');print(js("return document.getElementById('ctIsi').innerText"))
js("document.getElementById('ctEkspor').click()");time.sleep(1);print(js("return document.getElementById('pesan').textContent"))
js("document.getElementById('ctHapus').click()");time.sleep(.2);js("document.getElementById('ctHapus').click()");time.sleep(.5);assert js("return document.querySelectorAll('.ct').length")==0
buka('awal');shot('a1');buka('setelan');shot('t1')
print('LULUS');tutup()
