# Saringan jenis dan tahun di galeri peraturan. Butuh semua.hukumapa (lihat SEMUA di wd.py).
import wd,base64;from wd import *
mulai();tunggu("document.querySelectorAll('.pk').length");time.sleep(2)
d=base64.b64encode(open(SEMUA,'rb').read()).decode()
js("const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0));const t=new DataTransfer();t.items.add(new File([b],'semua.hukumapa'));const i=document.getElementById('pkBerkas');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))",d)
tunggu("/dari 2\\d\\d/.test(document.getElementById('rbCount').textContent)",85)
R="return [document.getElementById('rbCount').textContent,document.getElementById('rbJenis').innerText.replace(/\\n/g,' '),document.getElementById('rbStatus').innerText.replace(/\\n/g,' '),document.getElementById('rbTahun').selectedOptions[0].text,document.getElementById('rbTahun').options.length,[...document.querySelectorAll('#regs .me')].slice(0,3).map(x=>x.textContent)]"
def jenis(k): js("document.querySelector('#rbJenis [data-j=\"'+arguments[0]+'\"]').click()",k)
def tahun(y): js("const s=document.getElementById('rbTahun');s.value=arguments[0];s.dispatchEvent(new Event('change'))",str(y))
print('awal',js(R))
jenis('PP');print('PP',js(R));tahun(2021);print('PP 2021',js(R))
js("document.getElementById('rbTahun').scrollIntoView({block:'center'})");time.sleep(.4);shot('d1')
jenis('UU');print('UU 2021',js(R));js("document.querySelector('#rbStatus [data-s=dicabut]').click()");print('UU 2021 dicabut',js(R))
jenis('UUD');print('UUD 2021 dicabut',js(R),js("return document.getElementById('regs').innerText"));js("document.querySelector('#regs .rb-reset').click()");print('hapus saringan',js(R))
tahun(2001);print('2001',js(R));jenis('UUD');print('UUD 2001',js(R))
js("const q=document.getElementById('rbQ');q.value='pajak';q.dispatchEvent(new Event('input'))");time.sleep(.3);print('UUD+pajak',js(R))
js("document.querySelector('#regs .rb-reset').click()");js("const q=document.getElementById('rbQ');q.value='upah';q.dispatchEvent(new Event('input'))");jenis('PP');time.sleep(.3);print('PP+upah',js(R))
tutup()
