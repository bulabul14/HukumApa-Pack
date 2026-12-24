# Tombol "Hapus semua": butuh dua klik, menghapus peraturan dan putusan, mengecilkan berkas, dan isinya bisa diunduh lagi.
import wd,base64,os,glob;from wd import *
U=lambda:sum(os.path.getsize(f) for f in glob.glob(os.environ['XDG_DATA_HOME']+'/id.hukumapa.perpustakaan/perpustakaan.sqlite*'))//1024
mulai();tunggu("document.querySelectorAll('.pk').length");time.sleep(2)
B="document.querySelector('[data-hapus-semua]')"
print('kosong, tombol ada:',js(f"return !!{B}"))
d=base64.b64encode(open(SEMUA,'rb').read()).decode()
js("const b=Uint8Array.from(atob(arguments[0]),c=>c.charCodeAt(0));const t=new DataTransfer();t.items.add(new File([b],'semua.hukumapa'));const i=document.getElementById('pkBerkas');i.files=t.files;i.dispatchEvent(new Event('change',{bubbles:true}))",d)
tunggu("/dari 2\\d\\d/.test(document.getElementById('rbCount').textContent)",85);print(js("return document.getElementById('pesan').textContent"),U(),'KB')
js("location.hash='paket'");time.sleep(.3);js(B+".click()");time.sleep(.3);print(js(f"return {B}.textContent"));shot('e1')
time.sleep(4.2);print('sesudah 4 detik:',js(f"return [{B}.textContent,document.getElementById('pkRingkas').textContent]"))
js(B+".click()");js(B+".click()");t0=time.time();tunggu("document.getElementById('pkRingkas').textContent.startsWith('0 ')",60)
print('terhapus',round(time.time()-t0,1),'detik',U(),'KB',js(f"return [document.getElementById('pesan').textContent,!!{B},document.querySelectorAll('#mkRak [data-hapus]').length]"));shot('e2')
js("document.querySelector('.pk[data-p=dasar] [data-unduh]').click()");tunggu("document.getElementById('pkRingkas').textContent.startsWith('2 ')",30);print('unduh lagi OK')
tutup()
