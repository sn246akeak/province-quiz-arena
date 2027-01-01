"""Build one small transparent arcade lettering strip per winner using the bundled OFL font."""
import json
import subprocess
from pathlib import Path
from io import BytesIO
from PIL import Image, ImageDraw, ImageFont, ImageColor, ImageFilter, ImageChops
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1]
out = root / 'public' / 'finish'
out.mkdir(exist_ok=True)
src = """import {fighters} from './public/roster.js'
import {finishers} from './public/finishers.js'
console.log(JSON.stringify(Object.values(fighters).map(f=>({...f,line:finishers[f.province]}))))"""
entries = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', src], cwd=root).decode('utf8'))
font = TTFont(root / 'public' / 'strong.woff2')
all_chars = set(''.join(''.join(e['line'][:2]) for e in entries))
assert all(ord(c) in font.getBestCmap() for c in all_chars)
instantiateVariableFont(font, {'wght':900}, inplace=True)
font.flavor = None
buf = BytesIO()
font.save(buf)
face = ImageFont.truetype(BytesIO(buf.getvalue()), 54)
ink = '#150c2b'
white = '#ffffed'
W,H=272,86

def mix(a,b,t):
    x=ImageColor.getrgb(a)
    y=ImageColor.getrgb(b)
    return tuple(round(p+(q-p)*t) for p,q in zip(x,y))

def glyphs(line):
    mask=Image.new('L',(W,H))
    pen=ImageDraw.Draw(mask)
    x=9
    for i,c in enumerate(line):
        if c in '，！':
            if c=='！':
                pen.polygon([(x+2,9),(x+17,9),(x+12,39),(x+3,39)],fill=255)
                pen.rectangle((x+3,44,x+13,54),fill=255)
            else:
                pen.polygon([(x+1,42),(x+15,42),(x+15,54),(x+7,64),(x,64),(x+5,53),(x+1,53)],fill=255)
            x+=18
        else:
            pen.text((x+26,32),c,font=face,anchor='mm',fill=255)
            x+=52
    mask=mask.point(lambda v:255 if v>=100 else 0)
    box=mask.getbbox()
    raw=mask.crop(box)
    # Small optical compression keeps long phrases as bold as short ones.
    raw=raw.resize((min(raw.width,224),52 if '，' not in line else 56),Image.Resampling.NEAREST)
    mask=Image.new('L',(W,H))
    mask.paste(raw,(14,9))
    return mask.transform(mask.size,Image.Transform.AFFINE,(1,.16,-11,0,1,0),Image.Resampling.NEAREST)

def poster_line(line,accent,second):
    mask=glyphs(line)
    art=Image.new('RGBA',(W,H))
    def paint(color, stencil, dx=0, dy=0):
        layer=Image.new('RGBA',art.size,color)
        layer.putalpha(stencil)
        art.alpha_composite(layer,(dx,dy))
    outline=mask.filter(ImageFilter.MaxFilter(9))
    back=mask.filter(ImageFilter.MaxFilter(13))
    paint(ink,back,4,9)
    paint(ink,back,-1,1)
    paint('#ff5a35' if second else '#ef2754',outline,2,6)
    paint(ink,outline)
    highlight=ImageChops.subtract(mask,ImageChops.offset(mask,0,2))
    grad=Image.new('RGBA',(W,H))
    g=ImageDraw.Draw(grad)
    for y in range(9,68):
        t=(y-9)/58
        if t<.48:
            color=mix(white,accent,.06+t*(1.72 if second else 1.12))
        else:
            color=mix(accent,white,(t-.48)*(.55 if second else 1.28))
        g.line((0,y,W,y),fill=color)
        if y%3==1 and y>38:
            for x in range(y%5,W,5):
                g.point((x,y),fill=mix(accent,white,.54))
    grad.putalpha(mask)
    art.alpha_composite(grad)
    paint(white,highlight)
    return art.crop(art.getbbox())

def tile(index,entry):
    first,second,accent,*_=entry['line']
    image=Image.new('RGBA',(W,H*2))
    for n,line in enumerate((first,second)):
        row=poster_line(line,accent,n)
        assert row.width<W and row.height<=H
        image.alpha_composite(row,((W-row.width)//2,H*n+(H-row.height)//2))
    image.quantize(64,method=Image.Quantize.FASTOCTREE,dither=Image.Dither.NONE).save(out/(entry['id']+'.png'),optimize=True)
    return image

if __name__=='__main__':
    assert len(entries)==34
    for i,e in enumerate(entries): tile(i,e)
    print('Wrote 34 original knockout slogans.')
