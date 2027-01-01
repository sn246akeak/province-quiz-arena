"""Draw the original pixel-art river pass. Run with Python and Pillow."""
from pathlib import Path
import math
import random
from PIL import Image, ImageDraw

rng = random.Random(228)
W,H = 512,192
im=Image.new("RGB",(W,H))
d=ImageDraw.Draw(im)
def box(x,y,u,v,c):
    d.rectangle((round(x),round(y),round(u),round(v)),c)
def ell(x,y,rx,ry,c):
    d.ellipse((round(x-rx),round(y-ry),round(x+rx),round(y+ry)),c)
def path(pts,c,w=1):d.line(pts,c,width=w)
def fill(pts,c):d.polygon(pts,c)
def mix(c1,c2,t):
    return tuple(round(a+(b-a)*t) for a,b in zip(bytes.fromhex(c1),bytes.fromhex(c2)))

for y in range(142):
    a=min(1,y/100)
    box(0,y,W,y,mix('35bcea','fff5ba',int(a*25)/25))
for r,c in [(55,'#cde8c2'),(49,'#e4edb7'),(41,'#fff0ac'),(31,'#fff7be'),(29,'#fffcd0')]:
    ell(256,73,r,r,c)
for j in range(94):
    x=rng.randrange(W);y=rng.randrange(12,99)
    if 202<x<310:continue
    box(x,y,x+rng.randrange(2,19),y,mix('95e5ef','fffbd5',y/123))
def cloud(x,y,s):
    for drop,clr in [(3,'#ffcb85'),(1,'#fff3b6'),(0,'#ffffe2')]:
        t=s*.075;h=round(t*.9)
        box(x,y+drop,x+s,y+drop+1,clr)
        for z,rx,ry in [(.18,.09,.036),(.30,.088,.069),(.46,.11,.102),(.63,.1,.057),(.75,.065,.036)]:
            ell(x+round(s*z),y+drop-round(ry*s*.35),round(rx*s),round(ry*s),clr)
    xx=x+round(s*.46)
    if s>55:
        path([(xx-14,y+2),(xx+3,y+2),(xx+5,y),(xx+5,y-3),(xx+3,y-5),(xx,y-5),(xx-2,y-3),(xx-2,y-2),(xx+1,y-2)],'#ffd587',2)
        path([(xx+9,y),(xx+15,y),(xx+18,y-3),(xx+21,y-3)],'#ffdc8b',1)

for x,y,s in [(-5,46,116),(87,34,101),(193,52,49),(245,17,96),(300,42,87),(386,30,98),(432,60,83),(138,61,62),(38,15,51),(279,61,62),(96,12,32)]:
    cloud(x,y,s)

def ridge(pts,base,shade,lit,edge,bottom):
    for j,((x,y),(u,v)) in enumerate(zip(pts,pts[1:])):
        height=y
        for a in range(x,u):
            n=(a-x)/(u-x)
            height=round(y+(v-y)*(.5-.5*math.cos(math.pi*n)))+rng.choice([0,0,0,1,1,-1])
            col=shade if v<y else base
            box(a,height,a,bottom,col)
            length=rng.randrange(2,10)
            if rng.random()<.73:
                box(a,height,a,min(bottom,height+length),lit if v>y else edge)
            if rng.random()<.6:
                box(a,height,a,height+rng.randrange(1,4),edge)
            if rng.random()<.19:
                start=height+rng.randrange(4,13)
                end=min(bottom,start+rng.randrange(3,18))
                if start<end:box(a,start,a,end,lit if v<y else shade)
ridge([(0,77),(28,53),(51,73),(72,47),(101,90),(124,61),(152,76),(177,49),(193,78),(209,73),(231,99),(247,85),(270,94),(293,67),(310,77),(328,53),(346,62),(358,46),(386,82),(415,67),(438,91),(463,61),(493,77),(512,57)],'#7dcac5','#63b8bf','#9adbc5','#b0e5c4',140)
for x,y,s in [(33,86,70),(174,83,57),(295,82,66),(365,84,94)]:
    cloud(x,y,s)
ridge([(0,88),(47,51),(83,97),(107,77),(135,110),(166,81),(190,102),(211,86),(240,114),(258,105),(274,113),(295,92),(312,78),(339,112),(370,83),(399,100),(427,62),(468,100),(501,66),(512,85)],'#2c9fa4','#238b9f','#52b6ad','#90d493',141)
# The river below the pass
box(0,118,512,157,'#6fcede')
for j in range(170):
    x=rng.randrange(W);y=rng.randrange(118,154)
    box(x,y,x+rng.randrange(1,18),y,rng.choice(['#b6ede2','#dcf4cd','#44b3cd','#83e5de']))
for j in range(55):
    y=rng.randrange(118,150);x=256+rng.randint(115-y,y-115)
    box(x-3,y,x+rng.randrange(1,11),y,'#fff1b4')
# A winding section of the wall
def passwall(points):
    for dy,col,w in [(5,'#436d7c',7),(3,'#a39278',6),(1,'#debb83',5),(0,'#fff1b5',2)]:
        path([(x,y+dy) for x,y in points],col,w)
    for (x,y),(u,v) in zip(points,points[1:]):
        for a in range(x,u,4):
            b=round(y+(v-y)*(a-x)/(u-x))
            box(a,b-2,a+2,b,'#fff2bd');box(a,b,a+1,b+2,'#d79965')

def tower(x,y,w):
    fill([(x-w,y),(x+w,y),(x+w+2,y+w*2),(x-w-3,y+w*2)],'#586878')
    fill([(x-w,y),(x+3,y),(x+3,y+w*2),(x-w-2,y+w*2)],'#d7ab79')
    box(x-w-2,y-2,x+w+1,y+2,'#875450')
    for a in range(x-w-2,x+w,4):box(a,y-4,a+2,y-1,'#ffd58d')
    box(x-w-3,y-1,x+w+2,y,'#fee5a0')
    for a in range(x-w+2,x+3,4):box(a,y+5,a+1,y+8,'#58454b')
    path([(x+1,y-4),(x+1,y-16)],'#473343')
    fill([(x+2,y-16),(x+12,y-14),(x+9,y-12),(x+13,y-10),(x+2,y-11)],'#da4131')
    box(x+3,y-15,x+5,y-13,'#ffbf33')
passwall([(264,117),(275,107),(288,104),(302,90),(318,83),(326,87),(340,95),(371,98),(408,86)])
tower(316,81,8);tower(282,104,5)
passwall([(98,109),(129,89),(151,86),(172,94),(180,91),(200,104),(210,114)])
tower(171,88,6)
# tree clusters on both slopes
def pine(x,y,s):
    box(x-1,y-s,x+1,y,'#25454e')
    for j in range(3):
        z=y-s-1+int(s*j*.21);r=round(s*(.19+j*.054))
        fill([(x-r,z+7),(x,z-2),(x+r+1,z+8)],'#115265')
        fill([(x-r+1,z+5),(x,z-2),(x+1,z+1)],'#489e66')

for sign in [1,-1]:
    xs=list(range(235))
    for x in xs:
        y=round(94+55*x/237-8*math.sin(x/21)+rng.uniform(-2,2))
        u=x if sign==1 else W-1-x
        box(u,y,u,164,'#1e7e77')
        box(u,y,u,y+6,'#62b268')
        if x%3==0 and x<224:pine(u,y+6,rng.randint(7,22))
    for j in range(250):
        x=rng.randint(0,208);u=x if sign==1 else W-1-x
        y=round(118+41*x/213+rng.uniform(-5,20))
        r=rng.randint(2,10)
        ell(u,y,r,r*.65,'#125062')
        ell(u,y-2,r*.9,r*.54,rng.choice(['#14685a','#157c70','#249363']))
        ell(u-1,y-4,r*.48,r*.35,rng.choice(['#5dab3b','#5fb956','#40a772']))
# Red guardrails and sunlit timber.
box(0,148,W,153,'#612538');box(0,148,W,149,'#f88e48');box(0,150,W,151,'#c13c25')
box(0,158,W,162,'#7e2734');box(0,158,W,159,'#ffaf5a')
for x in range(0,513,16):
    box(x-1,151,x+1,161,'#a92c27')
    box(x,152,x,159,'#f06434')
for x in [9,55,106,165,219,293,347,407,457,503]:
    box(x-4,142,x+4,164,'#572638');box(x-3,142,x+2,163,'#c93d29');box(x-3,143,x-2,163,'#fc8740')
    box(x-5,141,x+5,144,'#5c2834');box(x-4,141,x+4,142,'#ed9742')
    ell(x,139,3,3,'#923c29');ell(x,138,2,2,'#ffdb69')
box(0,163,W,191,'#cd6341')
for y,u,highlight,base in [(163,166,'#ffdc89','#fba556'),(167,171,'#ffcc72','#e78246'),(172,179,'#ffbc61','#ec8c50'),(180,189,'#ffae6a','#e78048')]:
    box(0,y,512,u-1,base);box(0,y,512,y,highlight)
    path([(0,u),(512,u)],'#ac4940')
    for j in range(25):
        x=rng.randrange(W);b=rng.randint(y+1,u-1)
        box(x,b,x+rng.randint(2,18),b,highlight if rng.random()<.75 else '#d56439')
    for x in range((y%2)*52,W,104):
        L=x-256
        path([(x,y+1),(x+int(L*.046),u)],'#a54235')
box(0,188,W,191,'#6f2435');box(0,188,W,189,'#fcb352')

# Paint two partially visible pavilions, mirrored after drawing a separate transparent layer.
def corner():
    layer=Image.new('RGBA',(96,162));z=ImageDraw.Draw(layer)
    def bar(x,y,a,b,col):z.rectangle((x,y,a,b),col)
    dark='#422335';gold='#ffc742';red='#d13224';ruby='#831a28'
    bar(0,2,12,161,dark);bar(0,29,9,159,red);bar(4,19,7,157,'#fc6a33')
    for y in [46,124,146]:
        bar(0,y,13,y+6,dark);bar(0,y+2,11,y+4,gold)
    for x,y,r in [(32,47,8),(61,26,6)]:
        bar(x-1,0,x,y+27,dark)
        bar(x-1,y+14,x+1,y+25,red)
        z.ellipse((x-r-2,y-r-4,x+r+2,y+r+5),fill=dark)
        z.ellipse((x-r,y-r-2,x+r,y+r+3),fill=red)
        z.ellipse((x-r+2,y-r-2,x+r-2,y+r+2),fill='#ff7828')
        z.ellipse((x-r+4,y-r-2,x+r-4,y+r+2),fill='#ffad38')
        for h in (y-r-3,y+r+2):
            bar(x-4,h,x+4,h+3,ruby);bar(x-3,h+1,x+3,h+2,gold)
    for x,y in [(5,35),(12,28),(21,22),(38,14)]:
        bar(x,y-5,x+11,y+6,dark);bar(x+2,y-3,x+9,y+3,ruby);bar(x+1,y-2,x+11,y,red)
        bar(x+3,y,x+8,y+1,gold)
    z.polygon([(0,40),(14,40),(35,27),(61,16),(83,0),(0,0)],fill=dark)
    for offset,c1,w in [(0,red,5),(-5,gold,3),(-9,dark,5),(-13,'#49526a',7),(-19,'#202c4b',6)]:
        z.line([(0,36+offset),(39,20+offset),(58,14+offset),(78,offset)],fill=c1,width=w)
    for x in range(1,60,7):
        y=36-int(x*.40)
        z.line([(x,y-10),(x+3,y-18)],fill='#7593a3',width=3)
        bar(x,y-8,x+3,y-7,'#151933')
    return layer
cap=corner();im.paste(cap,(0,0),cap)
cap=cap.transpose(Image.Transpose.FLIP_LEFT_RIGHT);im.paste(cap,(W-cap.width,0),cap)
im.save(Path(__file__).resolve().parents[1]/'public'/'stage.webp',lossless=True,method=6)
