# Sambutan di halaman awal: di atas "Mau mencari apa?", nama tersimpan, bisa diganti dan dihapus, dan tidak dibaca sebagai HTML.
import wd;from wd import *
mulai();tunggu("document.querySelectorAll('.pk').length");time.sleep(2)
J="return document.querySelector('.sambut h1').textContent"
def nama(t):
    js("document.getElementById('sbUbah').click();document.getElementById('sbIsi').value=arguments[0];document.querySelector('#sbForm button').click()",t)
    return js(J)
assert js(J)=='Selamat datang di HukumApa';shot('s1')
assert js("return [...document.querySelectorAll('#awal>.band')].map(x=>x.id||x.className).slice(0,3).join()")=='band sambut,band aw,rak'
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
