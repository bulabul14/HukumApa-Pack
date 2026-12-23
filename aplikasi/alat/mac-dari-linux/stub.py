import os,re,sys,collections
FW={'OSAKit':'A','WebKit':'A','ApplicationServices':'A','CoreGraphics':'A','Carbon':'A','CoreVideo':'A','CoreFoundation':'A','AppKit':'C','QuartzCore':'A','Foundation':'C','Security':'A','SystemConfiguration':'A','CoreServices':'A','IOKit':'A','ColorSync':'A','CoreImage':'A','Metal':'A','CoreText':'A','Cocoa':'A','IOSurface':'A','CoreData':'A','CoreLocation':'A','CloudKit':'A','UserNotifications':'A'}
LIB={'objc':'/usr/lib/libobjc.A.dylib','iconv':'/usr/lib/libiconv.2.dylib'}
syms=collections.defaultdict(lambda:(set(),set()))
for l in open('/tmp/syms.txt'):
    lib,s=l.split(); 
    m=re.match(r'_OBJC_CLASS_\$_(.*)',s)
    if m: syms[lib][1].add('_'+m[1]) if False else syms[lib][1].add(m[1])
    else: syms[lib][0].add(s)
os.makedirs('/tmp/stub',exist_ok=True)
def tbd(p,inst,k):
    s,c=syms[k]
    t="--- !tapi-tbd\ntbd-version: 4\ntargets: [ x86_64-macos, arm64-macos ]\ninstall-name: '%s'\n"%inst
    if s or c:
        t+="exports:\n  - targets: [ x86_64-macos, arm64-macos ]\n"
        if s:t+="    symbols: [ %s ]\n"%', '.join("'%s'"%x for x in sorted(s))
        if c:t+="    objc-classes: [ %s ]\n"%', '.join(sorted(c))
    open(p,'w').write(t+"...\n")
for f,v in FW.items():
    os.makedirs(f'/tmp/stub/{f}.framework',exist_ok=True)
    tbd(f'/tmp/stub/{f}.framework/{f}.tbd',f'/System/Library/Frameworks/{f}.framework/Versions/{v}/{f}',f)
for l,i in LIB.items(): tbd(f'/tmp/stub/lib{l}.tbd',i,l)
