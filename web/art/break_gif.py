"""Take-a-break GIF for the focus bar: type, close the laptop, stretch, sip coffee.

Overwrites web/public/break.gif. Needs Pillow and the macOS font Arial Rounded Bold:
  python3 -m venv /tmp/gif && /tmp/gif/bin/pip install pillow
  /tmp/gif/bin/python web/art/break_gif.py [--preview]   # --preview also saves a sheet of key frames to the temp folder
"""
import math,sys,tempfile
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
W,H,S=480,270,3; N,FPS=66,12
SKIN='#c98a5e';SKIN2='#b87a50';HAIR='#2b4fa8';HAIR2='#3d66c9';YEL='#f6c12d';YEL2='#dfa615';INK='#3a2a22'
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf',50*S)
def ease(x): x=max(0,min(1,x)); return x*x*(3-2*x)
def key(t,ks):
    for (a,va),(b,vb) in zip(ks,ks[1:]):
        if a<=t<=b:
            e=ease((t-a)/(b-a)); 
            return tuple(p+(q-p)*e for p,q in zip(va,vb))
    return ks[-1][1]
TL,TR=(322,204),(368,204); CUP=(432,216)
LID=[(0,(56,)),(.20,(56,)),(.30,(5,)),(.90,(5,)),(.98,(56,)),(1,(56,))]
LH=[(0,TL),(.32,TL),(.42,(327,34)),(.54,(327,34)),(.63,(312,206)),(1,(322,204))]
RH=[(0,TR),(.14,TR),(.19,(368,158)),(.20,(368,158)),(.30,(368,208)),(.32,(368,208)),(.42,(363,34)),(.54,(363,34)),(.63,(421,203)),(.65,(421,203)),(.72,(367,139)),(.80,(367,139)),(.87,(421,203)),(.88,(421,203)),(.91,(368,208)),(.98,(368,158)),(1,TR)]
def frame(i):
    t=i/N; im=Image.new('RGB',(W*S,H*S),'#f3dfbf'); d=ImageDraw.Draw(im)
    s=lambda *v:[x*S for x in v]
    def circ(x,y,r,c): d.ellipse(s(x-r,y-r,x+r,y+r),fill=c)
    def rr(a,b,c,e,r,f): d.rounded_rectangle(s(a,b,c,e),r*S,fill=f)
    def line(p,w,c):
        d.line([(x*S,y*S) for x,y in p],fill=c,width=int(w*S),joint='curve')
        for x,y in p: circ(x,y,w/2,c)
    # room
    circ(345,120,112,'#ecd0a6')
    stretch=key(t,[(0,(0,)),(.33,(0,)),(.42,(1,)),(.54,(1,)),(.62,(0,)),(1,(0,))])[0]
    sip=key(t,[(0,(0,)),(.66,(0,)),(.72,(1,)),(.80,(1,)),(.86,(0,)),(1,(0,))])[0]
    typing=t<.14
    up=-5*stretch+math.sin(2*math.pi*2*t)*.8
    lid=key(t,LID)[0]
    # hair behind, torso, neck
    hx,hy=345,112+up-1*sip
    for a in range(0,360,30):
        circ(hx+36*math.cos(math.radians(a)),hy-9+33*math.sin(math.radians(a)),15,HAIR)
    rr(307,154+up,383,250,24,YEL)
    rr(336,136+up,354,162+up,8,SKIN2)
    # head
    d.ellipse(s(hx-29,hy-32,hx+29,hy+34),fill=SKIN)
    for x,y,r in [(-25,-24,13),(-10,-33,14),(8,-34,14),(24,-25,13),(-33,-8,9),(33,-8,9)]: circ(hx+x,hy+y,r,HAIR)
    for x,y,r in [(-13,-37,6),(9,-39,6),(26,-29,5),(-28,-27,5)]: circ(hx+x,hy+y,r,HAIR2)
    for q in(-1,1):
        ex,ey=hx+q*12,hy+3
        if stretch>.4 or sip>.6 or i==8: d.arc(s(ex-5,ey-4,ex+5,ey+4),10,170,fill=INK,width=int(2.6*S))
        else: circ(ex,ey+(2 if t<.2 else 0),3.4,INK)
        circ(hx+q*19,hy+12,4.5,'#d8805f')
    d.chord(s(hx-8,hy+9,hx+8,hy+23),0,180,fill='#fff4e6') if stretch>.4 else d.arc(s(hx-7,hy+9,hx+7,hy+20),15,165,fill=INK,width=int(2.6*S))
    # desk
    d.rectangle(s(0,216,W,H),fill='#a8683a'); d.rectangle(s(0,216,W,222),fill='#c07d4a')
    # hands
    l=list(key(t,LH)); r=list(key(t,RH))
    for a,b,k in((.32,.42,1),(.54,.63,.6)):
        if a<t<b:
            o=48*math.sin(math.pi*ease((t-a)/(b-a))); l[0]-=o; r[0]+=o*k
    if typing: l[1]+=2.5*math.sin(i*math.pi/2); r[1]-=2.5*math.sin(i*math.pi/2)
    held=.64<t<.875
    c=(r[0]+11,r[1]+13) if held else CUP
    if held and sip>0: c=(r[0]+11-26*sip,r[1]+13-6*sip)
    def cup():
        x,y=c
        d.arc(s(x+6,y-22,x+22,y-6),-100,100,fill='#e4572e',width=4*S)
        rr(x-13,y-27,x+13,y,5,'#e4572e'); rr(x-13,y-27,x+13,y-22,2,'#ff8a5c')
    def steam():
        x,y=c; k=1-sip
        if k<.1:return
        for q in(-5,5):
            pts=[(x+q+3*math.sin(j/3+2*math.pi*5*t*-1+q),y-32-j*2.2*k) for j in range(11)]
            line(pts,2.6,'#fff8ec')
    def arm(sx,sy,h,side):
        dx,dy=h[0]-sx,h[1]-sy; D=math.hypot(dx,dy) or 1
        b=max(37+35*max(0,min(1,(D-50)/70)),D/2+.5)
        a=math.sqrt(b*b-D*D/4); px,py=-dy/D,dx/D
        sc=px*side+py   # elbow points outward or down; straightens where the two swap
        if sc<0: px,py=-px,-py
        a*=min(1,abs(sc)/.6)
        e=(sx+dx/2+px*a,sy+dy/2+py*a)
        line([(sx,sy),e],19,YEL2); m=(e[0]+(h[0]-e[0])*.45,e[1]+(h[1]-e[1])*.45)
        line([e,m],17,YEL2); line([m,h],12,SKIN); circ(h[0],h[1],8.5,SKIN)
    if not held: steam();cup()
    arm(316,170+up,l,-1)
    if held: steam();cup()
    arm(374,170+up,r,1)
    # laptop
    if lid>8:
        rr(299,214-lid,391,216,6,'#6d7a88'); rr(303,218-lid,387,212,4,'#8593a2')
    rr(295,211,395,218,3,'#56616e')
    if lid<=8: rr(299,207,391,212,3,'#8593a2')
    # lettering
    for k,(w,y) in enumerate([('TAKE A',62),('BREAK',122)]):
        f=font if k==0 else font2
        d.text((22*S,y*S),w,font=f,fill='#7ff0dc',stroke_width=5*S,stroke_fill='#17483c')
    return im.resize((W,H),Image.LANCZOS)
font2=ImageFont.truetype(font.path,61*S)
fr=[frame(i) for i in range(N)]
pick=[12,17,23,24,26,29,36,37,39,41,45,47,52,56,58,60]
sh=Image.new('RGB',(480*4,270*4))
for n,i in enumerate(pick): sh.paste(fr[i],(480*(n%4),270*(n//4)))
if '--preview' in sys.argv: sh.save(Path(tempfile.gettempdir())/'break-preview.png')
pal=sh.quantize(96,method=Image.MEDIANCUT)
q=[f.quantize(palette=pal,dither=0) for f in fr]
q[0].save(Path(__file__).parent.parent/'public'/'break.gif',save_all=True,append_images=q[1:],duration=80,loop=0,optimize=False)
