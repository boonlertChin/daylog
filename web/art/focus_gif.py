"""Focus-time GIF for the focus bar: three hammer blows, then a look at the work.

Overwrites web/public/focus.gif. Needs Pillow and the macOS font Arial Rounded Bold:
  python3 -m venv /tmp/gif && /tmp/gif/bin/pip install pillow
  /tmp/gif/bin/python web/art/focus_gif.py [--preview]   # --preview also saves a sheet of key frames to the temp folder
"""
import math,random,sys,tempfile
from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
W,H,S,N=480,270,3,60
SKIN='#c98a5e';SKIN2='#b87a50';HAIR='#2b4fa8';HAIR2='#3d66c9';YEL='#f6c12d';YEL2='#dfa615';INK='#3a2a22'
FP='/System/Library/Fonts/Supplemental/Arial Rounded Bold.ttf'
F1,F2=ImageFont.truetype(FP,56*S),ImageFont.truetype(FP,68*S)
def ease(x): x=max(0,min(1,x)); return x*x*(3-2*x)
def mix(a,b,k): return tuple(p+(q-p)*k for p,q in zip(a,b))
def hexmix(a,b,k):
    f=lambda c:[int(c[i:i+2],16) for i in(1,3,5)]
    return tuple(int(v) for v in mix(f(a),f(b),k))
# hammer pose = hand x, hand y, handle angle. Three 14-frame blows, then a look at the work.
HIT,UP,REST=(415,180,-180),(424,106,-62),(418,194,-85)
CY=14
def hammer(i):
    if i<3*CY:
        k=i%CY   # k=0 is contact
        if k<2: return HIT
        if k<9: return mix(HIT,UP,ease((k-1)/7))
        if k<11: return UP
        return mix(UP,HIT,((k-10)/4)**1.7)
    k=i-3*CY
    if k<2: return HIT
    if k<6: return mix(HIT,REST,ease((k-1)/4))
    if k<11: return REST
    if k<15: return mix(REST,UP,ease((k-10)/4))
    return mix(UP,HIT,((k-14)/4)**1.7)
def inspect(i):
    k=i-3*CY
    return ease((k-2)/4) if k<9 else 1-ease((k-10)/3)
def frame(i):
    im=Image.new('RGB',(W*S,H*S),'#2a2738'); d=ImageDraw.Draw(im)
    s=lambda *v:[x*S for x in v]
    def circ(x,y,r,c): d.ellipse(s(x-r,y-r,x+r,y+r),fill=c)
    def rr(a,b,c,e,r,f): d.rounded_rectangle(s(a,b,c,e),r*S,fill=f)
    def line(p,w,c):
        d.line([(x*S,y*S) for x,y in p],fill=c,width=int(w*S))
        for x,y in p: circ(x,y,w/2,c)
    hx0=i%CY if i<3*CY else i-3*CY      # frames since the last blow
    heat=max(0,1-hx0/8); look=inspect(i) if i>=3*CY else 0
    circ(345,128,116,'#3b3245'); circ(345,140,92,hexmix('#4a3a48','#523e48',heat))
    # tools on the wall
    T='#4c4358'
    line([(262,30),(262,66)],6,T); circ(262,28,9,T); circ(262,23,4.5,'#2a2738')
    line([(438,28),(438,70)],5,T); rr(424,22,452,36,3,T)
    line([(462,34),(462,70)],4,T); circ(462,32,6,T)
    L=(286,190); L=mix(L,(258,178),look)
    hm=hammer(i); bob=(1.8 if hx0<2 else 0)-1.5*look
    # hair, torso, apron, neck, head
    hx,hy=345-3*look,108+bob
    for a in range(0,360,30): circ(hx+36*math.cos(math.radians(a)),hy-9+33*math.sin(math.radians(a)),15,HAIR)
    rr(307,151+bob,383,250,24,YEL)
    line([(325,153+bob),(327,180)],6,'#6b4226'); line([(365,153+bob),(363,180)],6,'#6b4226')
    rr(320,172+bob,370,250,6,'#7d4e2d')
    rr(336,133+bob,354,159+bob,8,SKIN2)
    d.ellipse(s(hx-29,hy-32,hx+29,hy+34),fill=SKIN)
    for x,y,r in [(-25,-24,13),(-10,-33,14),(8,-34,14),(24,-25,13),(-33,-8,9),(33,-8,9)]: circ(hx+x,hy+y,r,HAIR)
    for x,y,r in [(-13,-40,5),(9,-42,5)]: circ(hx+x,hy+y,r,HAIR2)
    # goggles pushed up
    line([(hx-34,hy-20),(hx+34,hy-20)],5,'#2d2430')
    for q in(-1,1): circ(hx+q*12,hy-20,10.5,'#c9a15a'); circ(hx+q*12,hy-20,7,'#7fd6e8'); circ(hx+q*12-2,hy-22,2,'#e8fbff')
    ex0=-4*look
    for q in(-1,1):
        ex,ey=hx+q*12+ex0,hy+5+2*(1-look)
        circ(ex,ey,3.4,INK); circ(hx+q*19,hy+14,4.5,'#d8805f')
        if look<.5: line([(ex-q*5,ey-7.5),(ex+q*5,ey-8.5)],2.4,INK)
    if look>.5: d.arc(s(hx-9,hy+8,hx+6,hy+21),15,165,fill=INK,width=int(2.6*S))
    else: d.arc(s(hx-6,hy+13,hx+6,hy+20),20,160,fill=INK,width=int(2.4*S))
    # bench and anvil
    d.rectangle(s(0,226,W,H),fill='#6b4226'); d.rectangle(s(0,226,W,232),fill='#85552f')
    d.polygon([(x*S,y*S) for x,y in[(318,226),(330,208),(330,202),(366,202),(366,208),(378,226)]],fill='#5a6472')
    d.polygon([(x*S,y*S) for x,y in[(288,193),(312,193),(386,193),(386,205),(318,205)]],fill='#7b8797')
    d.rectangle(s(306,193,386,196),fill='#a3afbd')
    def arm(sx,sy,h,side):
        dx,dy=h[0]-sx,h[1]-sy; D=math.hypot(dx,dy) or 1
        b=max(37+35*max(0,min(1,(D-50)/70)),D/2+.5); a=math.sqrt(b*b-D*D/4); px,py=-dy/D,dx/D
        sc=px*side+py
        if sc<0: px,py=-px,-py
        a*=min(1,abs(sc)/.6); e=(sx+dx/2+px*a,sy+dy/2+py*a)
        m=mix(e,h,.2); line([e,h],12,SKIN); line([(sx,sy),e],19,YEL2); line([e,m],17,YEL2); circ(h[0],h[1],8.5,SKIN)
    # hot bar in tongs, held by the other hand
    an=math.radians(-14*look); ux,uy=math.cos(an),math.sin(an)
    at=lambda r:(L[0]+ux*r,L[1]+uy*r)
    line([at(0),at(26)],5,'#8a94a3')
    hot=hexmix('#ff7a2a','#ffc45a',heat)
    line([at(26),at(76)],11,'#c4481c'); line([at(27),at(75)],7,hot)
    arm(316,168+bob,L,-1)
    # hammer
    a=math.radians(hm[2]); vx,vy=math.cos(a),math.sin(a); P=(hm[0],hm[1]); q=lambda r,o=0:(P[0]+vx*r-vy*o,P[1]+vy*r+vx*o)
    line([q(-10),q(50)],5.5,'#b9824c')
    d.polygon([(x*S,y*S) for x,y in[q(43,-14),q(43,11),q(61,11),q(61,-14)]],fill='#8f9bab')
    d.polygon([(x*S,y*S) for x,y in[q(43,-14),q(43,-9),q(61,-9),q(61,-14)]],fill='#c3ccd6')
    arm(374,168+bob,P,1)
    # sparks
    if hx0<8:
        rnd=random.Random(i-hx0)
        for _ in range(16):
            g=math.radians(rnd.uniform(195,345)); v=rnd.uniform(6,13); k=hx0+.6; r=rnd.uniform(1.6,3)*(1-hx0/9)
            if hx0>rnd.uniform(4,8): continue
            x,y=358+math.cos(g)*v*k,184+math.sin(g)*v*k+.75*k*k
            if y<222: line([(x,y),(x-math.cos(g)*v*.45,y-(math.sin(g)*v+1.5*k)*.45)],r*1.5,'#ffd76a' if k<4 else '#ff9a3c')
    for w,y,f in(('FOCUS',56,F1),('TIME',114,F2)):
        d.text((22*S,y*S),w,font=f,fill='#ffc94d',stroke_width=5*S,stroke_fill='#17131f')
    return im.resize((W,H),Image.LANCZOS)
fr=[frame(i) for i in range(N)]
pick=[0,1,3,5,7,9,11,12,13,14,44,46,49,52,55,58]
sh=Image.new('RGB',(480*4,270*4))
for n,i in enumerate(pick): sh.paste(fr[i],(480*(n%4),270*(n//4)))
if '--preview' in sys.argv: sh.save(Path(tempfile.gettempdir())/'focus-preview.png')
q=[f.quantize(palette=sh.quantize(128,method=Image.MEDIANCUT),dither=0) for f in fr]
q[0].save(Path(__file__).parent.parent/'public'/'focus.gif',save_all=True,append_images=q[1:],duration=80,loop=0,optimize=False)
