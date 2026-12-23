# Halaman depan: jejaring lima ikon di kiri dan sambutan di kanan; nama tersimpan, bisa diganti dan dihapus, dan tidak dibaca sebagai HTML.
import wd;from wd import *
mulai();tunggu("document.querySelectorAll('.pk').length");time.sleep(2)
J="return document.querySelector('.dp-sambut h1').textContent"
def nama(t):
    js("document.getElementById('sbUbah').click();document.getElementById('sbIsi').value=arguments[0];document.querySelector('#sbForm button').click()",t)
    return js(J)
assert js(J)=='Selamat datang di HukumApa';shot('s1')
from wd import r
G="return [...document.querySelectorAll('.jr-n')].map(a=>a.getAttribute('aria-label'))"
assert len(js(G))==5
k=js("const a=document.querySelector('.jr').getBoundingClientRect(),b=document.querySelector('.dp-sambut').getBoundingClientRect();return [a.right<=b.left+1,a.bottom<=innerHeight]")
assert k==[True,True],k
T="const e=document.getElementById(arguments[0]);return [getComputedStyle(e).transform,getComputedStyle(e.nextElementSibling).visibility]"
for i,n in enumerate(['awPeraturan','awPutusanPn','awPutusanMk','awRiset','awDiskusi']):
    assert js(T,n)==['none','hidden'],(n,js(T,n))
    el=r('POST',f'/session/{wd.S}/element',{'using':'css selector','value':'#'+n})
    r('POST',f'/session/{wd.S}/actions',{'actions':[{'type':'pointer','id':'m','actions':[{'type':'pointerMove','origin':el,'x':0,'y':0}]}]});time.sleep(.4)
    t,v=js(T,n);assert t!='none' and v=='visible',(n,t,v)
    k=js("const b=document.getElementById(arguments[0]).nextElementSibling.getBoundingClientRect();return [b.left>=0,b.right<=innerWidth,b.top>=0]",n);assert all(k),(n,k)
    shot(f'h{i+1}')
    r('POST',f'/session/{wd.S}/actions',{'actions':[{'type':'pointer','id':'m','actions':[{'type':'pointerMove','x':2,'y':400}]}]});time.sleep(.4)
for n,h,id in [('awRiset','#penelitian','riset'),('awDiskusi','#diskusi','obrol'),('awPutusanMk','#putusan-mk','mk'),('awPutusanPn','#putusan-pengadilan','pengadilan'),('awPeraturan','#paket','paket')]:
    js("document.getElementById(arguments[0]).click()",n);time.sleep(.4)
    assert js("return [location.hash,document.getElementById(arguments[0]).hidden]",id)==[h,False],n
    if id in('riset','obrol'): shot(id)
    js("location.hash='awal'");time.sleep(.3)
assert js("return [...document.querySelectorAll('#awal>.band')].map(x=>x.id||x.className).slice(0,3).join()")=='band depan,rak,mkRak'
js("document.getElementById('sbUbah').click()");assert js("return document.activeElement.id")=='sbIsi';time.sleep(.3);shot('s2')
js("document.getElementById('sbIsi').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))");assert js("return document.getElementById('sbForm').hidden")
assert nama('<b>A</b>')=='Selamat datang, <b>A</b>, di HukumApa'
assert nama('  Budi   Santoso ')=='Selamat datang, Budi Santoso, di HukumApa'
js("location.reload()");time.sleep(3);assert js(J)=='Selamat datang, Budi Santoso, di HukumApa';shot('s3')
js("document.documentElement.dataset.theme='gelap'");time.sleep(.3);shot('s4')
assert nama('')=='Selamat datang di HukumApa'
js("location.hash='setelan'");time.sleep(.5);js("document.getElementById('kredit').scrollIntoView({block:'center'})");time.sleep(.3);shot('s5')
assert js("return document.querySelector('#kredit a').href")=='https://github.com/bulabul14/HukumApa-Pack/tree/main/aplikasi'
print('LULUS');tutup()
