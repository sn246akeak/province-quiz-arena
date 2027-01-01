"""Original 128 px fighters. Run with Python 3.11+, reportlab, PyMuPDF and Pillow.
The GL-free game uses 12 hand-posed frames on a 4 by 3 atlas for each fighter.
"""
from io import BytesIO
from pathlib import Path
from math import sin, cos, radians
import re
from reportlab.pdfgen import canvas
from reportlab.lib import colors
from PIL import Image
import pymupdf

K='#202238'; W='#FFFEF6'; Y='#FFCA38'; R='#EB4C37'; B='#3976DE'; T='#128477'; INK='#202238'; PAPER='#FFF8E8'; GREY='#555968'; ORANGE='#FF9738'
def co(h): return colors.HexColor(h)
def save(x=0,y=0,s=1,angle=0):
    c.saveState();c.translate(x,y);c.scale(s,s);c.rotate(angle)
def end():c.restoreState()
def ink(fill,line,w):
    if fill: c.setFillColor(co(fill))
    if line: c.setStrokeColor(co(line));c.setLineWidth(w)
    c.setLineCap(1);c.setLineJoin(1)
def oval(x,y,rx,ry,f,line=K,w=2.6,a=0):
    save(x,y,1,a);ink(f,line,w);c.ellipse(-rx,-ry,rx,ry,fill=int(bool(f)),stroke=int(bool(line)));end()
def dot(x,y,r,f,line=None,w=2):oval(x,y,r,r,f,line,w)
def rect(x,y,width,height,rad,f,line=K,w=2.6):
    ink(f,line,w);c.roundRect(x,y,width,height,rad,fill=int(bool(f)),stroke=int(bool(line)))
def path(d,f=None,line=K,w=2.6):
    ink(f,line,w)
    p=c.beginPath()
    tok=iter(re.findall(r'[MLQCZ]|-?\d*\.?\d+',d))
    for a in tok:
        if a=="M": x,y=float(next(tok)),float(next(tok));p.moveTo(x,y)
        if a=="L": x,y=float(next(tok)),float(next(tok));p.lineTo(x,y)
        if a=="C":
            a1,b1,a2,b2,x,y=[float(next(tok)) for i in range(6)];p.curveTo(a1,b1,a2,b2,x,y)
        if a=="Q":
            a1,b1,x1,y1=[float(next(tok)) for i in range(4)];p.curveTo(x+2*(a1-x)/3,y+2*(b1-y)/3,x1+2*(a1-x1)/3,y1+2*(b1-y1)/3,x1,y1);x,y=x1,y1
        if a=="Z": p.close()
    c.drawPath(p,stroke=int(bool(line)),fill=int(bool(f)))
def poly(pts,f,line=K,w=2.6):
    path('M'+'L'.join(str(round(x,2))+' '+str(round(y,2)) for x,y in pts)+'Z',f,line,w)
def l(x,y,u,v,f=K,w=2.6):ink(None,f,w);c.line(x,y,u,v)
def star(x,y,r,f=Y,angle=0,line=None,w=1.8):
    pts=[(x+cos(radians(i*45+angle))*r*(0.31 if i%2 else 1),y+sin(radians(i*45+angle))*r*(0.31 if i%2 else 1)) for i in range(8)]
    poly(pts,f,line,w)
def inSide(sign): save(60,0);c.scale(sign,1);c.translate(-60,0)
def face(x=60,y=63,s=1,mode=0,dark=False):
    save(x,y,s);col=W if dark else K
    for a in [-1,1]:
        save(0);c.scale(a,1)
        if pose in (7,11):
            l(6,-4,15,4,col,2.7);l(6,4,15,-4,col,2.7)
        elif pose in (2,8,9,10):
            path("M6 1 Q11 -5 16 0",None,col,2.8)
        elif mode==1 and a==-1:
            path("M 7 2 Q 11 -4 16 1",None,col,3.1)
        else:
            oval(10.8,0,3.3,5.1,col,None,a=9 if mode in [0,2] else 0)
            dot(11.35,-2,1.12,K if dark else W)
        if mode in [0,2] and pose not in (2,7,8,9,10,11):l(6,-4,15,-8.2,col,2.5)
        oval(16.7,5.7,3.6,1.65,'#FD7964' if not dark else '#FFBA74',None,a=-12)
        end()
    if pose in (7,11):oval(0,8,4,3,col,None)
    elif pose in (4,5,6,9,10):path('M-6 5 Q0 7 6 5 Q0 19 -6 5Z','#F35553',col,1.8)
    elif mode==2:path('M-4 9 Q0 5 4 9',None,col,2.3)
    elif mode==3:
        path('M-5 6 Q0 8 5 6 Q0 17 -5 6Z','#F35553',col,1.8)
    elif mode==1:path('M-4 6 Q-1 11 5 6',None,col,2.4)
    else:path('M-4 8 Q1 10 5 6',None,col,2.35)
    end()
def leaf(x,y,a=0,s=1,col='#65C447'):
    save(x,y,s,a)
    path('M0 0 C-12 -9 -8 -22 1 -29 Q18 -8 0 0Z',col,K,2.1)
    path('M0 0 Q2 -9 0 -18',None,'#267446',1.8);end()
def glove(x,y,a,s,col,fl=False):
    save(x,y,s,a)
    if fl:c.scale(-1,1)
    rect(-9,2,18,13,4,col,K,2.8)
    rect(-8.5,7,17,3,1,W,None)
    path("M-9 5 C-16 1 -15 -13 -8 -14 Q-4 -18 4 -16 Q15 -16 14 -6 Q15 4 8 6 Z",col,K,2.9)
    path('M-9 3 Q1 8 11 0 Q9 7 4 6 L-8 5Z','#262139',None)
    path("M-7 6 Q-16 2 -12 -5 Q-8 -9 -4 -3 L-3 1",col,K,2.7)
    path('M-5 -11 Q-1 -14 4 -12',None,W,2.2)
    end()
# Poses use the same foot origin. Arm targets are absolute in the 120-pixel design space.
# dx, dy, torso angle, rear hand, lead hand
poses = [
 (0,  0,  0, (28,76,-26), (93,65,27)),
 (1,  2,  1, (29,79,-21), (92,68,25)),
 (0,  1, -1, (30,77,-22), (93,66,27)),
 (-6, 5, -8, (18,70,-45), (78,69,25)),
 (4, -3,  6, (40,72, 25), (103,51,73)),
 (6,  2,  8, (38,61, -5), (103,61,85)),
 (-4,-6,-10, (18,57,-40), (78,50,24)),
 (-6, 0,-12, (16,83,-70), (87,83,61)),
 (0,  5, -1, (42,61, 10), (78,59,-12)),
 (0,  0, -4, (21,48,-28), (97,40,19)),
 (0, -4,  4, (19,41,-19), (99,34,15)),
 (0,  9, -4, (23,91,-68), (91,89,64)),
]

def feet():
    for side in [-1,1]:
        inSide(side)
        lift=9 if pose in (6,10) else 0
        if pose == 6 and side == 1:
            l(62,80,93,74,K,12)
            path('M84 67 L93 62 L104 67 Q113 66 114 74 L112 81 L85 80Z',K)
            l(90,76,110,76,'#FFC353',3)
        else:
            shift=5 if pose in (3,4,5,7,11) else 0
            l(69,80,77+shift,99-lift,K,9)
            save(shift,-lift)
            path('M66 96 Q77 91 83 96 C92 96 94 106 88 107 L68 107 Q63 105 66 96 Z',K,K,2.6)
            l(69,104,87,104,'#F6CC74' if side<0 else '#96DBF9',2.2)
            end()
        end()

def scarf(f):
    path('M38 81 Q26 78 11 85 L19 87 L9 95 Q28 96 45 86Z',f,K,2.5)
    path('M39 82 Q58 91 81 80 L77 90 Q61 98 43 91Z',f,K,2.5)
def mainfig(i):
    # Natural food and object silhouettes, with arms in a guard position
    accent={1:Y,2:R,3:B,4:R,5:T,6:B,7:R,8:'#589DDD',9:T,10:R,11:'#198666',12:Y,13:T,14:B,15:'#FF9235',16:'#D83860',17:R,18:Y,19:R,20:T,21:B,22:'#ED502E',23:'#DD4240',24:'#F4894B',25:Y,26:'#F5B82C',27:'#BA5139',28:ORANGE,29:B,30:T,31:'#159277',32:'#AD6C42',33:R,34:'#3372CD'}[i]
    dx,dy,tilt,back,front=poses[pose]
    feet()
    if i!=10:
        for shoulder,hand in ((42,back),(77,front)):
            x,y,angle=hand
            l(shoulder+dx,73+dy,x,y+7,K,9)
    save(60+dx,60+dy,1,tilt)
    c.translate(-60,-60)
    if i==1:
        l(60,9,60,95,K,6);l(60,10,60,94,'#D99552',2.8)
        for x,y,r in [(60,78,16),(58,26,17),(60,53,24)]:
            dot(x,y,r,'#B42B3A',K,2.8);dot(x-1,y-3,r-3,'#F64A32');oval(x-r*.38,y-r*.56,r*.32,2.6,'#FFF1BE',None,a=-25)
        star(82,26,7,Y,17,K,1.6);face(60,52,0.9,1)
    if i==2:
        for d in ['M49 86 C101 68 26 52 60 34 Q89 15 63 15','M69 85 C17 64 99 54 56 30 Q42 21 52 16']:
            path(d,None,K,20);path(d,None,'#BB6329',14.5);path(d,None,'#F9AB3B',10);path(d,None,'#FFDA78',3)
        for x,y,a in [(46,29,45),(74,35,-25),(65,13,60),(47,77,50),(58,23,-45),(72,75,-52)]:
            oval(x,y,3,1.3,W,None,a=a)
        oval(59,57,21,15,'#FFD37F',None);face(59,54,.94,3)
    if i==3:
        path('M16 88 L16 47 Q60 21 104 47 L104 88 L84 88 C80 63 40 63 36 88Z','#A2B3BF')
        path('M18 55 Q60 31 102 55 L102 65 Q60 42 18 65Z','#D4DFE2',None)
        for a in [-1,1]:
            inSide(a)
            path('M78 64 Q82 48 88 63 L88 67Z',PAPER,K,1.8)
            path('M90 68 Q95 55 100 69 L100 71Z',PAPER,K,1.8)
            l(83,75,101,75,'#526675',1.6);l(87,81,103,81,'#526675',1.6);end()
        for x in [18,32,46,60,74,88,102]:
            y=32+abs(x-60)**2/160
            rect(x-2,y-11,4,15,1,'#CFDCCF',K,1.9)
            dot(x,y-12,3.4,'#F2F4E2',K,1.8)
        path('M16 45 Q60 19 104 45',None,K,6);path('M16 45 Q60 19 104 45',None,'#FBE4BA',2.8)
        face(60,52,.88,0)
    if i==4:
        path('M41 32 C42 42 16 39 30 80 Q31 90 40 92 L80 92 Q91 89 92 73 C101 35 76 44 79 32Z','#643334')
        oval(60,61,27,23,'#824529',None)
        path('M40 44 Q34 46 34 54',None,'#F9B66B',3)
        poly([(60,39),(82,60),(60,81),(38,60)],'#FFBB3C',K,2)
        rect(41,25,37,12,5,'#2C2534')
        path('M34 30 L40 19 Q59 14 80 19 L87 32 L74 29 L65 33 L52 29 L41 34Z',R)
        l(40,24,81,24,Y,2.8);face(60,59,.78,0)
    if i==5:
        scarf('#22AAA0')
        dot(60,59,34,W,K,2.5)
        for a in [-1,1]:
            inSide(a)
            oval(90,54,14,7,'#FEBD8C',a=-18)
            path('M78 51 C69 39 78 18 94 26 C116 38 90 61 87 45 C85 35 95 35 93 42',None,K,12)
            path('M78 51 C69 39 78 18 94 26 C116 38 90 61 87 45 C85 35 95 35 93 42',None,'#DA9450',7.1)
            end()
        oval(60,62,25,24,'#F8D499',K,2.1)
        path('M34 37 Q30 24 44 24 Q48 10 62 19 Q75 13 80 26 Q96 30 86 42 Q81 51 70 45 Q62 52 53 46 Q41 51 34 37Z',W)
        face(60,64,1.06,3)
    if i==6:
        scarf(B)
        path('M13 63 Q23 68 28 50 Q30 37 42 36 Q54 25 62 33 Q76 26 82 38 Q95 37 97 54 Q99 60 108 59 Q108 92 60 93 Q20 93 13 63Z','#D7A660')
        path('M12 63 C12 56 21 50 25 39 Q28 28 40 30 Q47 16 60 24 Q73 15 80 31 Q92 25 96 41 Q105 41 108 59 Q105 70 96 68 Q66 39 27 69 Q18 74 12 63Z','#FFE1A2')
        path('M17 66 C26 58 30 35 57 36 C83 34 97 60 105 61 Q101 85 62 88 Q29 89 17 66Z','#FFFBDF',K,2.4)
        for d in ['M26 40 L32 50','M39 30 Q39 41 46 44','M59 24 Q54 30 60 36','M79 31 L74 40','M96 42 L90 50']:path(d,None,K,2.1)
        path('M20 69 Q57 93 101 65 Q95 85 60 87 Q35 87 20 69Z','#F7D287',None)
        path('M39 51 Q43 45 51 45',None,W,4)
        face(60,60,1.18,0)
    if i==7:
        for d in ['M49 74 Q44 92 28 91 Q19 89 19 96','M70 76 Q79 96 91 88 Q102 86 104 94']:
            path(d,None,K,6.3);path(d,None,'#FFC664',2.4)
        path('M49 32 Q20 56 43 81 L51 92 L60 81 L71 92 Q72 84 78 77 C93 55 76 34 70 32 Q65 26 49 32Z','#FFDB90')
        l(57,32,64,18,'#38863F',5.4)
        for a in [-60,0,58]:leaf(60,32,a,0.85)
        for x,y in [(50,20),(60,14),(70,19),(60,24)]:dot(x,y,6,R,K,1.8);dot(x-1,y-2,1.5,W)
        path('M43 43 Q48 39 52 41 M64 73 L72 71 M43 69 L51 71',None,'#B47644',1.9)
        face(60,55,1.02,1)
    if i==8:
        l(60,32,54,13,K,5);leaf(58,24,64,.73,'#8AC76B')
        path('M46 34 C29 49 19 60 29 80 Q45 103 83 88 C109 69 86 47 75 36 Q64 17 46 34Z','#35465D')
        path('M40 46 Q34 54 35 61',None,'#718CA7',5)
        path('M24 67 L33 72 L37 65 L47 78 L55 73 L67 78 L77 70 L83 76 L95 62 L94 80 L80 92 L54 96 L33 89Z','#75C9FC',K,2)
        poly([(36,72),(51,79),(58,93),(41,87)],'#BBF0FF',None)
        poly([(65,80),(87,76),(79,89),(58,93)],'#DFFBFF',None)
        star(87,38,10,'#CBF2FF',10,K,1.5)
        face(60,56,1.11,0,True)
    if i==9:
        oval(60,79,32,14,'#C17025')
        path('M27 79 C16 44 39 37 47 28 L43 20 L56 23 L65 16 L70 24 L81 23 L75 31 Q103 54 93 78 Q64 90 27 79Z','#FFF7DA')
        path('M28 72 Q54 86 93 69 L92 79 Q64 89 28 78Z','#F4BB6A',None)
        path('M37 43 Q50 37 50 29 M54 41 L60 30 M69 30 L79 41',None,'#C8934B',2.4)
        for x,y,a in [(43,35,20),(82,41,40),(38,49,-40),(64,26,80),(52,41,20),(76,35,-40)]:
            save(x,y,1,a);rect(-4,-2.2,8,4.4,1,'#4B9E4E',None);end()
        for x,y in [(44,46),(60,36),(73,43),(88,56),(35,60)]:oval(x,y,1.9,1.1,'#7C4D2D',None,a=40)
        face(60,60,1.06,1)
    if i==10:
        for a in [-1,1]:
            inSide(a)
            for j in range(3):path(f'M82 {68+j*6} L{94+j*4} {79+j*5} L{92+j*4} {88+j*5}',None,K,4)
            l(81,66,92,45,K,9);l(81,66,92,45,R,3.4)
            path('M83 51 C66 21 89 18 90 10 L92 31 L105 15 C122 40 100 58 83 51Z','#EF5C47')
            path('M99 44 Q109 34 105 27',None,'#FFB35C',3)
            end()
        path('M24 64 L24 49 L34 51 L43 42 L58 45 L71 41 L82 50 L94 48 L92 66 Q87 91 60 92 Q32 89 24 64Z','#498885')
        oval(60,72,24,16,'#FFE7B3',None)
        path('M40 46 L43 34 M77 45 L76 34',None,K,6)
        for x in [42,77]:dot(x,34,5.6,'#A4D9B4',K,2.6)
        face(59,65,1.05,2)
    if i==11:
        leaf(53,63,-51,1.64,'#50B166');leaf(65,62,45,1.69,'#52B44B')
        path('M41 72 Q44 42 58 11 Q76 18 83 62 Q88 89 64 94 Q43 92 41 72Z','#A6D947')
        path('M45 64 Q47 38 59 17 Q53 46 56 50 Q74 39 77 25 Q87 49 83 63 Q76 43 45 64Z','#D9EA76',None)
        path('M51 46 Q55 43 58 29 M52 85 Q68 84 75 77',None,'#5D9E39',2.2)
        face(61,64,1.06,1)
    if i==12:
        path('M29 90 L47 69 L45 37 L65 28 L68 48 L96 42 L97 53 L72 64 L75 81 L90 93 L58 89Z','#A96845')
        path('M42 88 L56 78 L51 40 L60 37 L60 78 L66 90Z','#DFAA63',None)
        for x,y,s in [(88,40,.76),(36,41,.82),(55,24,1)]:
            save(x,y,s)
            path('M-30 9 Q-38 -3 -22 -6 Q-16 -19 -2 -12 Q8 -17 16 -7 Q32 -8 32 7 Q23 13 12 9 Q4 15 -8 9 Q-20 14 -30 9Z','#258061')
            path('M-24 -2 Q-19 -9 -12 -7 Q2 -20 16 -6 Q26 -6 27 -1 Q15 -4 11 1 Q0 -4 -9 1Z','#8FCD51',None)
            end()
        oval(61,63,20,16,'#F2BE77',None);face(61,61,1.01,3)
    if i==13:
        path('M22 41 L98 41 L95 84 Q60 104 25 84Z','#E2A456')
        path('M25 51 Q62 68 94 50 L92 80 Q71 96 28 82Z','#FFD67F',None)
        oval(60,37,44,18,'#555468')
        for a in range(0,360,18):
            x,y=cos(radians(a)),sin(radians(a))
            l(60+42*x,37+16*y,60+24*x,37+8*y,'#333346',1.8)
        oval(60,35,24,8,'#C78241',K,2.2);oval(60,35,16,4.7,'#493238',None)
        for x in [30,36,82,88]:rect(x-1,54,3,5,1,K,None)
        rect(54,79,13,13,4,'#983F29',K,2);l(60.5,82,60.5,91,K,1.6)
        face(60,67,1,0)
    if i==14:
        path('M44 18 Q55 37 37 48 Q13 70 43 90 L43 96 L78 96 L78 90 Q106 68 83 49 Q63 37 77 18 Z','#F4FBFF')
        path('M74 47 Q99 69 74 87 L60 90 Q83 83 80 58Z','#BDDDF2',None)
        oval(60,18,18,5,'#C0E4FF','#264998',2.7)
        path('M49 31 Q60 36 71 31 M46 42 Q60 48 74 42 M41 87 Q60 92 79 87',None,'#2C60CB',3.5)
        for a in [-1,1]:
            inSide(a)
            path('M80 51 Q72 43 66 53 Q82 48 88 64 M59 85 C67 69 79 85 76 75 C71 69 66 80 74 78',None,'#387ACD',2.3);end()
        face(60,63,1.04,1)
    if i==15:
        path('M45 54 Q39 31 26 13 Q45 8 57 33 L59 4 Q74 13 71 37 Q82 16 94 17 Q78 38 77 55Z','#3AAB50')
        path('M51 52 L38 20 Q53 38 57 50 L65 17 L67 51 L82 31 L70 56Z','#9BDE51',None)
        path('M45 46 Q57 50 77 44 L76 79 Q74 93 60 93 Q46 93 44 79Z','#FBFFE6')
        path('M46 46 Q58 49 76 45 L75 54 Q59 59 46 53Z','#B0D970',None)
        path('M72 57 L72 79 M49 78 L49 82',None,'#B8C9A5',2)
        path('M40 45 L19 35 L25 45 L13 51 Q34 54 45 49Z',R)
        path('M41 41 Q59 44 78 39 L78 47 Q59 53 40 49Z',R,K,2)
        for j in [53,60,67]:l(j,90,j-1,96,'#995C31',1.8)
        face(60,67,.84,0)
    if i==16:
        for a in [-58,58]:leaf(60,90,a,1.2,'#4AA375')
        for ring,radius,col,n in [(0,31,'#EF5471',9),(1,23,'#FB8996',8)]:
            for step in range(n):
                a=step*360/n+20*ring;rad=radians(a)
                oval(60+radius*sin(rad),54-radius*cos(rad),15,16,col,K if ring==0 else '#B83459',2.1,a)
        dot(60,54,22,'#FFCB51',K,2.2)
        for j in range(6):
            a=radians(j*60);dot(60+18*cos(a),54+18*sin(a),1.8,'#E79632')
        face(60,53,.96,3)
    if i==17:
        for x in [70,80]:
            l(x,46,x+13,9,K,6.4);l(x,46,x+13,9,'#DD7046',2.5)
        oval(60,55,38,13,'#9D5433')
        for i0 in range(6):
            x=28+i0*10;y=40-(2.5-abs(2.5-i0))*4
            path(f'M{x} 50 C{x-1} {y} {x+16} {y} {x+15} 50',None,'#834522',7)
            path(f'M{x} 50 C{x-1} {y} {x+16} {y} {x+15} 50',None,'#FFCA4E',3.8)
        for x,y in [(37,42),(52,31),(73,36),(60,45),(80,45)]:
            save(x,y,1,x-40);rect(-3,-2,7,5,1,'#4B9828',None);end()
        rect(42,85,36,9,3,'#4A8EB0')
        path('M20 52 Q60 59 100 52 Q94 91 60 90 Q25 89 20 52Z','#FFF6DA')
        path('M23 58 Q60 65 97 58',None,'#3479B1',2.2)
        path('M41 47 C33 59 45 71 40 77 M83 45 C78 56 87 62 78 70',None,'#9A5B26',5.2)
        path('M41 47 C33 59 45 71 40 77 M83 45 C78 56 87 62 78 70',None,'#FFCA4E',2.6)
        face(60,71,.92,0)
    if i==18:
        path('M30 90 C60 75 17 34 58 24 C107 16 97 104 30 90Z','#E93A2A')
        path('M41 90 Q67 86 81 50 Q87 86 41 90Z','#B32234',None)
        path('M48 43 Q51 34 61 34',None,'#FF9172',4)
        path('M45 32 Q48 22 61 21 Q56 11 43 15 L48 7 Q65 4 69 21 Q84 22 88 36 L74 31 L66 39 L61 29Z','#5AB14E')
        face(65,55,.96,2)
    if i==19:
        # The stylized lion mask
        for a in [-1,1]:
            inSide(a)
            path('M70 41 Q84 9 102 17 Q107 41 89 48Z',R)
            path('M84 34 Q88 23 99 22 Q97 36 84 34Z',Y,K,2)
            end()
        path('M28 64 Q13 30 46 22 Q61 8 76 23 Q110 31 91 76 Q56 102 28 64Z',R)
        path('M26 68 Q24 88 39 85 Q38 97 51 91 Q59 104 69 91 Q81 97 82 85 Q96 86 93 67Z','#FFF4CF')
        path('M42 82 L43 87 M52 84 L53 90 M65 85 L64 94 M75 82 L75 87',None,'#D79F72',1.8)
        path('M31 63 Q61 51 90 64 L85 75 Q59 92 35 76Z','#C5342E')
        path('M40 68 Q60 75 80 67 Q73 82 57 79 Q49 80 40 68Z',K)
        path('M51 77 Q61 72 68 77 Q61 81 51 77Z','#FC6357',None)
        for a in [-1,1]:
            inSide(a)
            dot(79,47,19,'#FFF4CD',K,2.7);dot(79,47,14,Y,K,2)
            dot(78,48,11,W,K,1.6)
            if pose in (2,7,11): path("M69 48 L78 45 L86 49",None,K,3)
            else: dot(75,48,8,K);dot(77,45,3.1,W)
            path('M63 41 C59 32 70 25 83 24 Q97 19 98 30 Q98 39 91 36 Q89 31 83 35 Q76 40 63 41Z',W,K,2.4)
            dot(86,66,5.5,'#FF743A',K,1.5);end()
        path('M49 23 Q53 15 53 11 Q59 3 66 11 Q67 18 72 23 L60 35Z',Y)
        dot(60,20,7,'#20A390',K,2);dot(58,18,2.3,W)
        path('M46 63 Q49 55 59 58 Q71 54 75 63 Q70 69 60 67 Q52 69 46 63Z',Y,K,2)
        dot(54,62,2.2,K);dot(66,62,2.2,K)
    if i==20:
        l(59,36,63,22,K,5)
        leaf(61,31,-68,.81);leaf(61,28,48,.96,'#248B54')
        oval(60,62,37,32,'#FF9325')
        path('M29 72 Q57 93 91 70 Q83 94 59 92 Q39 90 29 72Z','#EB6920',None)
        path('M37 49 Q43 40 51 40',None,'#FFCC68',4.1)
        for x,y in [(80,47),(85,52),(75,43),(51,79),(47,76),(38,68),(71,77)]:dot(x,y,1.25,'#C4561E')
        face(60,60,1.1,1)
    if i==21:
        path('M30 41 L48 27 L71 27 L90 43 L96 76 L81 90 L58 95 L35 89 L24 77Z','#85C853')
        path('M44 49 L39 87 L30 78 L33 50Z M83 48 L88 78 L78 88 L76 51Z','#4CA555',None)
        path('M30 41 L49 26 L71 26 L90 43 L64 50Z','#FFF5C6')
        path('M64 37 L70 14 L90 10',None,K,8.2)
        path('M64 37 L70 14 L90 10',None,'#FF735F',4)
        l(68,20,72,21,W,2.5)
        face(60,66,1.08,3)
    if i==22:
        for a in [-1,1]:
            inSide(a)
            oval(97,59,12,10,None,K,8);oval(97,59,12,10,None,'#DE9544',3.4)
            end()
        path('M23 42 L28 77 Q33 94 60 94 Q90 94 92 77 L97 42Z','#45495C')
        path('M32 77 Q59 92 89 76 Q86 89 61 91 Q43 91 32 77Z','#BF5530',None)
        oval(60,42,40,18,'#FF622C',K,2.6)
        for a in [-1,1]:
            inSide(a);l(73,27,73,57,K,2);l(28,42+a*5,93,42+a*5,K,2.1);end()
        for x,y,r in [(35,40,3),(61,50,2),(82,42,4),(52,30,3),(66,43,3),(81,18,3.5),(37,22,4)]:dot(x,y,r,Y)
        for x,y in [(51,24),(68,18)]:
            save(x,y);path('M0 0 C-9 -7 6 -10 0 -16',None,'#E25530',3.4);end()
        face(60,71,.95,0,True)
    if i==23:
        scarf(R)
        for x in [32,88]:dot(x,34,15,K,K,1);dot(x,34,8,'#51445D')
        oval(60,58,37,33,W)
        for a in [-1,1]:
            inSide(a);oval(76,57,11.5,14,K,None,a=-25)
            dot(73,55,5.6,W);dot(71.5,56,3.6,K);dot(71,54,1.1,W);l(67,53,80,46,K,3.2)
            oval(79,71,5,2,'#FF9879',None)
            end()
        path('M54 65 Q60 61 66 65 Q60 75 54 65Z',K,None)
        path('M54 73 Q60 77 65 73',None,K,2.2)
        save(48,27,.98,-21)
        path('M-16 -14 Q0 -19 16 -14 Q18 7 0 20 Q-17 10 -16 -14Z',R,K,2.5)
        path('M-12 -10 L0 -2 L12 -10 L8 3 L0 8 L-8 3Z',W,K,1.5)
        path('M-10 -4 L-2 0 L-2 3 L-9 1Z M10 -4 L2 0 L2 3 L9 1Z',K,None)
        dot(0,-10,3,Y);l(-3,10,3,10,K,2.2);end()
    if i==24:
        for a in [-1,1]:
            inSide(a)
            path('M60 46 C43 28 69 8 90 19 Q97 27 94 38 Q69 45 60 46Z','#248553')
            path('M60 44 L88 26',None,'#8BC262',2.2)
            end()
        path('M60 43 C40 29 41 10 52 10 Q60 10 61 15 Q72 4 79 13 Q88 26 60 43Z','#9BC94D',K,2)
        l(62,42,62,21,'#417437',2)
        path('M49 43 Q60 37 70 43 Q79 47 77 54 Q88 64 75 75 Q77 84 66 91 L51 91 L47 81 Q36 71 39 60 Q40 48 49 43Z','#FFF1D6')
        path('M43 51 Q50 52 58 49 M51 80 Q65 77 75 75',None,'#C39964',2.5)
        for d in ['M51 83 Q37 97 27 89','M69 79 Q99 84 98 93']:path(d,None,K,2.5)
        face(59,63,.9,3)
        dot(92,91,15,W,K,2.1)
        poly([(92,84),(99,89),(96,96),(88,96),(85,89)],K,None)
        for j in range(5):
            a=radians(72*j-90);l(92+6*cos(a),91+6*sin(a),92+13*cos(a),91+13*sin(a),K,1.4);dot(92+13*cos(a),91+13*sin(a),3,K)
    if i==25:
        path('M43 50 Q44 65 37 76 Q37 95 59 94 Q84 94 82 76 Q77 66 78 50Z','#FFEDB8')
        path('M42 51 Q61 60 79 50 L79 64 Q60 59 42 64Z','#DBA667',None)
        oval(60,48,43,12,'#F2C171')
        path('M15 49 C11 25 39 10 64 12 Q100 13 105 46 Q107 59 93 56 Q61 47 31 56 Q15 60 15 49Z','#A14B27')
        path('M18 47 Q75 50 92 26 Q99 32 103 48 Q106 57 89 53 Q60 46 32 54 Q17 58 18 47Z','#75352A',None)
        path('M30 33 Q39 22 55 21',None,'#ED9953',4.3)
        face(60,71,.99,1)
    if i==26:
        for a in [-1,1]:
            inSide(a)
            path('M76 38 C92 35 107 28 103 11 Q113 16 110 32 Q105 50 83 53Z','#FFF1C4')
            oval(91,54,12,7,'#855043',a=-20);end()
        path('M29 44 Q44 21 57 25 Q74 17 90 40 L94 77 L85 74 L89 90 L74 87 L73 96 L56 91 L41 95 L40 86 L29 89 L30 73 L23 79Z','#633C34')
        path('M29 48 Q29 27 47 29 Q54 20 50 14 Q66 12 69 23 L77 19 Q92 26 92 44 L80 41 L78 50 L67 41 L61 55 L54 44 L45 52 L43 41Z','#945B43')
        face(60,59,1.19,2,True)
        oval(60,75,18,10,'#F8BF82',K,2.4)
        for x in [54,66]:oval(x,74,2.3,3,K,None)
    if i==27:
        path('M34 70 L86 70 L85 92 L35 92Z','#905442')
        for x in [37,48,59,70]:
            for y in [78,85]:rect(x,y,10,7,1,'#B7714C',K,1.3);dot(x+5,y+3,1,Y)
        rect(33,27,54,51,13,'#C78055')
        rect(39,37,42,39,10,'#E0A776',None)
        for a in [-1,1]:
            inSide(a)
            path('M72 33 L84 32 L88 54 L80 60Z','#764536');end()
        path('M30 41 Q25 23 48 20 L70 20 Q92 22 90 42 L81 44 L74 36 L62 34 L40 39Z','#975438')
        rect(55,10,23,16,6,'#B07852');l(62,12,62,22,K,2);l(68,12,68,22,K,2)
        path('M35 32 Q55 23 82 31',None,'#D99968',2.6)
        face(60,56,1,0)
    if i==28:
        path('M41 37 Q31 24 18 23 L24 32 L10 34 L23 43 L11 50 L23 58 L12 65 Q25 75 42 69Z','#1A8070')
        path('M34 41 Q42 23 53 24 L47 11 Q63 10 68 23 L76 8 Q88 15 82 34 Q77 48 94 61 Q105 77 86 82 L61 79 Q56 88 58 93 L30 91 Q40 66 34 41Z','#48B6A1')
        path('M47 29 L40 45 L57 38 L53 47 L73 32 L83 38 L74 25 Q62 20 47 29Z','#187263',K,2)
        oval(77,70,18,11,'#B1D9A3',K,2,a=12)
        for x in [74,85]:oval(x,69,2,2.4,K,None)
        for x in [48,70]:
            oval(x,53,3.6,5.2,K,None);dot(x+1,51,1.3,W)
        l(42,45,51,49,K,2.1);l(66,49,73,45,K,2.1)
        for a in [0,1]:path(f'M{40+a*8} 77 L{34+a*8} 86',None,Y,2.4)
    if i==29:
        poly([(24,37),(51,20),(91,27),(96,78),(65,96),(26,85)],'#85C9E9')
        poly([(24,37),(51,20),(91,27),(67,44)],'#E5FAFF',K,2.1)
        poly([(67,44),(91,27),(96,78),(65,96)],'#50A6ED',K,2)
        poly([(30,45),(50,48),(31,69)],'#CDF5FF',None)
        poly([(69,48),(88,34),(72,69)],'#9DE8FC',None)
        poly([(45,86),(91,57),(91,72),(67,91)],'#AEF1FF',None)
        star(27,32,12,W,9,K,1.7);star(93,20,7,B)
        face(55,63,1.06,1)
    if i==30:
        l(58,30,69,14,K,4);leaf(65,22,47,.75)
        path('M53 21 Q84 19 80 49 Q78 60 73 71 L44 67 C42 54 34 28 53 21Z','#F55336')
        path('M49 37 Q50 31 56 29',None,'#FFAC7A',3.4)
        face(60,46,.91,3)
        oval(60,65,25,7,'#515773')
        path('M35 62 Q60 71 85 62 L82 90 Q60 99 38 90Z','#B3CAD4')
        path('M38 70 Q60 78 83 70 L83 83 Q60 92 38 83Z','#F5FAE9',None)
        star(61,80,5,R)
        save(31,32,.9,-38);rect(-17,-7,34,13,4,'#379B8D');l(-12,-2,10,-2,'#A8F3C5',2);end()
    if i==31:
        l(60,26,60,13,K,6);path('M60 13 Q75 3 77 14 Q77 19 70 15',None,'#3B8057',3.7)
        oval(60,57,33,39,'#E6B84E')
        for sign in [-1,1]:
            inSide(sign)
            for d in ['M50 22 Q85 62 86 78','M38 29 Q63 55 76 90','M31 41 Q40 67 67 93','M30 61 Q41 77 49 90','M65 20 Q88 44 91 60']:
                path(d,None,'#FFE497',2.0)
            end()
        oval(60,58,23,17,'#FFDA7B',None)
        path('M39 38 Q46 29 55 28',None,'#FFF2B4',3.2);face(60,57,1.06,1)
    if i==32:
        path('M30 30 L89 30 L83 89 Q60 99 37 89Z','#F2BF80')
        path('M39 83 L35 38 L44 38 L47 87Z','#FFDB9D',None)
        l(66,33,82,7,K,11);l(66,33,82,7,'#EE6D6D',6)
        rect(26,25,68,11,4,W)
        for x,y in [(44,81),(52,86),(63,86),(73,81),(60,76),(68,72),(49,71),(76,87)]:
            dot(x,y,4.6,'#4F3843',K,1.1);dot(x-1.2,y-1.2,1.1,'#EBB1A4')
        face(60,53,1.1,0)
    if i==33:
        l(62,25,77,9,K,3.4);l(71,8,85,8,K,3.4)
        rect(32,19,56,76,8,'#168477')
        rect(36,25,48,22,4,'#9FD4DB')
        for x in [44,60,76]:
            rect(x-5.6,28,11.2,15,2,'#CBF3F3',K,1.8)
        rect(33,49,54,29,3,'#FFE4A5',K,1.8)
        rect(45,15,30,10,4,'#F9B928',K,2)
        l(56,19,63,19,K,1.8)
        for x in [43,77]:dot(x,85,4.6,Y,K,2);dot(x,84,2,W)
        rect(52,82,16,7,2,K,None)
        face(60,62,.96,1)
    if i==34:
        path('M17 46 L25 62 L35 86 Q60 102 85 86 L103 46Z','#D88137')
        for x in range(26,99,9):l(x,49,41+(x-26)*.53,86,'#F5B761',3)
        oval(60,48,45,29,'#F9A139')
        oval(60,45,42,25,'#FFCE54',K,2.2)
        oval(60,45,35,20,'#F9AF28','#C07830',2.1)
        oval(60,46,33,17,'#FFDC64',None)
        for x,y,r,a in [(40,37,7,-20),(56,31,3,5),(80,36,6,21),(85,50,3,-62),(59,60,4,0),(33,51,3,-48)]:
            oval(x,y,r,r*.58,'#AE511F',None,a=a)
        face(60,46,1,3)
    end()
    if i != 10:
        glove(*back,.86,accent,True)
        glove(*front,1.13 if pose in (4,5) else .98,accent)

def rasterize(index):
    global c,pose
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=(128,128))
    for pose in range(len(poses)):
        c.translate(8,120)
        c.scale(14/15,-14/15)
        mainfig(index)
        c.showPage()
    c.save()
    sheet=Image.new('RGBA',(128*4,128*3))
    with pymupdf.open(stream=buf.getvalue(),filetype='pdf') as doc:
        for j,p in enumerate(doc):
            pix=p.get_pixmap(alpha=True)
            frame=Image.frombytes('RGBA',(128,128),pix.samples)
            x,y,u,v=frame.getbbox()
            assert x>0 and y>0 and u<128 and v<128, (index,j,x,y,u,v)
            sheet.alpha_composite(frame,((j%4)*128,(j//4)*128))
    return sheet

def paletted(im,colors=96):
    return im.quantize(colors=colors,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE)

def export():
    public=Path(__file__).resolve().parents[1]/'public'
    dest=public/'fighters'
    dest.mkdir(exist_ok=True)
    ids=re.findall(r"^  \['[^']+', '([a-z]+)',",(public/'roster.js').read_text(encoding='utf-8'),re.M)
    assert len(ids)==34 and len(set(ids))==34
    atlas=Image.new('RGBA',(7*56,5*56))
    pymupdf.TOOLS.set_aa_level(0)
    for n,name in enumerate(ids):
        sheet=rasterize(n+1)
        paletted(sheet).save(dest/(name+'.png'),optimize=True)
        icon=sheet.crop((4,4,124,124)).resize((56,56),Image.Resampling.NEAREST)
        atlas.alpha_composite(icon,(n%7*56,n//7*56))
    paletted(atlas,256).save(public/'portraits.png',optimize=True)

if __name__=='__main__':
    export()
