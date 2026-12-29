# Tampilan 0.5.0: halaman menu, bacaan, belah layar, dan menu. Isi tab ada di iframe; f() menjalankan skrip di dalam bacaan yang sedang dipakai.
import wd; from wd import *
import sys
def siap():
    tunggu("window.KERANGKA&&document.querySelector('iframe.on')&&document.querySelector('iframe.on').contentWindow.HA&&!document.querySelector('iframe.on').contentDocument.querySelector('.home:not([hidden]),#reader:not([hidden]),#banding:not([hidden])')?0:1"); time.sleep(.5)
    js("window.__g=[];const w=x=>{if(x.__p)return;x.__p=1;x.addEventListener('error',e=>window.__g.push(e.message+' '+(e.filename||'').split('/').pop()+':'+e.lineno));x.addEventListener('unhandledrejection',e=>window.__g.push('R '+(e.reason&&e.reason.stack||e.reason)))};w(window);setInterval(()=>document.querySelectorAll('iframe').forEach(f=>{try{w(f.contentWindow)}catch(e){}}),50)")
def f(c,*a): return js("const w=(document.querySelector('iframe.fokus')||document.querySelector('iframe.on')).contentWindow,X=[...arguments];return (function(window,document,location,HA){"+c.replace('arguments[','X[')+"}).call(w,w,w.document,w.location,w.HA)",*a)
def info(n): print(n,js("return [[...document.querySelectorAll('.tab')].map(t=>t.innerText+(t.classList.contains('on')?'*':'')).join('|'),[...document.querySelectorAll('iframe.on')].map(f=>[f.contentWindow.location.hash,f.contentWindow.innerWidth,f.contentDocument.documentElement.scrollWidth,Math.round(f.contentWindow.scrollY)].join(' ')).join(' ; '),document.querySelectorAll('iframe').length,window.__g]"),flush=True)
def buka(a,n=None,t=1.2,baru=False):
    js('KERANGKA.buka(arguments[0],{baru:arguments[1]})',a,baru); time.sleep(t)
    if n: shot(n)
    info(n or a)
def klik(q): js("const e=document.querySelector(arguments[0]);if(!e)throw Error('tak ada '+arguments[0]);e.click()",q)
def fk(q): f("const e=document.querySelector(arguments[0]);if(!e)throw Error('tak ada '+arguments[0]);e.click()",q)
def menu(k): js("window.__TAURI__.event.emitTo('main','menu',arguments[0])",k); time.sleep(.5)
def seret(x0,y0,x1,y1,sh=None):
    a=[{'type':'pointerMove','duration':0,'x':int(x0),'y':int(y0)},{'type':'pointerDown','button':0},{'type':'pointerMove','duration':120,'x':int((x0+x1)/2),'y':int((y0+y1)/2)},{'type':'pointerMove','duration':120,'x':int(x1),'y':int(y1)}]
    P=lambda ac: r('POST',f'/session/{wd.S}/actions',{'actions':[{'type':'pointer','id':'m','parameters':{'pointerType':'mouse'},'actions':ac}]})
    P(a)
    if sh: shot(sh)
    P([{'type':'pointerUp','button':0}]); time.sleep(.4)
def kotak(q): return js("const r=document.querySelector(arguments[0]).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.left,r.right,r.width]",q)
def ukuran(w,h): r('POST',f'/session/{wd.S}/window/rect',{'width':w,'height':h,'x':0,'y':0}); time.sleep(.5)
ISI=['uud-1945','kuhp','uu-1-2026','uu-11-2008','uu-13-2003','uu-27-2026','uu-8-1981','uu-31-1999','uu-3-2025','uu-34-2004','uu-20-2001','mk-238-puu-xxiii-2025','mk-197-puu-xxiii-2025','uu-7-1983','uu-27-2022']
if __name__=='__main__':
    mulai(); time.sleep(2); ukuran(1440,900); siap(); shot('a0'); info('kosong')
    f("window.parent.__TAURI__.core.invoke('unduh',{slug:arguments[0]}).then(()=>window.__ok=1,e=>window.__ok=String(e))",ISI)
    e=time.time()+90
    while time.time()<e and not f('return window.__ok'): time.sleep(.3)
    print('unduh',f('return window.__ok')); js('KERANGKA.sinkron("muat",null)'); time.sleep(1.5)
    js("localStorage.setItem('hukumapa-sematan',JSON.stringify(['kuhp','uu-27-2022','uu-11-2008']));KERANGKA.sinkron('sematan',null)")
    buka('kuhp/pasal-613','a1',2); buka('uu-11-2008/pasal-27','a2',1.5)
    f("document.querySelector('#pasal-27 [data-fav]').click()")
    js("KERANGKA.depan()"); time.sleep(.6); shot('a3'); info('depan')
    for i,h in enumerate(['terakhir','favorit','beranda','peraturan','putusan-mk','putusan-pengadilan','perda','forum','opini','akun','paket','setelan/tampilan','catatan','direktori','rincian/uu-13-2003','putusan-mk/mk-238-puu-xxiii-2025']): buka(h,'b%02d'%i,1.2)
    buka('perda',None,.5); f("document.querySelector('[data-w=\"35\"]').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); time.sleep(.5); shot('c1')
    buka('peraturan',None,.5); f("const q=document.querySelector('[data-cari]');q.value='uu 13/2003';q.dispatchEvent(new Event('input',{bubbles:true}))"); time.sleep(.6); shot('c2')
    buka('kuhp/pasal-613',None,1); fk('#lnBuka'); time.sleep(.3); shot('c3'); fk('#lnBuka')
    f("document.querySelector('#pasal-613 .ver-lk').click()"); time.sleep(1.2); shot('c4')
    fk('#kol [data-daftar-tombol]'); time.sleep(.5); shot('c5'); fk('#sidebar [data-daftar-tombol]')
    menu('cari'); time.sleep(.3); shot('c6'); f("document.querySelector('#cariTutup').click()")
    klik('#lonceng'); time.sleep(.3); shot('c7'); klik('#lonceng'); klik('#lain'); time.sleep(.2); shot('c8'); klik('#lain')
    klik('#lipat'); buka('uu-13-2003/pasal-59',None,1.5); menu('p-dua'); time.sleep(1); buka('uu-27-2026/pasal-87','c9',2)
    ukuran(1000,700); shot('d1'); klik('#lipat')
    print('galat',js('return window.__g')); tutup()
