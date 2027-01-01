"""Raster equivalents of the original web icons and stage for Canvas runtimes."""
from pathlib import Path
import re
from PIL import Image
import pymupdf

root = Path(__file__).resolve().parents[1]
public = root / 'public'
dest = root / 'platforms' / 'canvas'
dest.mkdir(exist_ok=True, parents=True)
Image.open(public / 'stage.webp').save(dest / 'stage.png', optimize=True)
app = (public / 'app.js').read_text(encoding='utf-8')
icons = []
pymupdf.TOOLS.set_aa_level(0)

def render(svg):
    with pymupdf.open(stream=svg.encode('utf-8'), filetype='svg') as doc:
        area = doc[0].get_pixmap(alpha=True)
        return Image.frombytes('RGBA', (area.width, area.height), area.samples)

for name in ['综合', '家乡梗', '地理', '百科', '人文', '诗词', '成语', '数学', 'cup', 'star', 'chart']:
    sprite = re.search(r'^\s*' + name + r':\s*\[([^\]]+)\]', app, re.M).group(1)
    paths = re.findall(r"""['"](#\w{6})\s+(M.*?)['"]""", sprite)
    assert paths, name
    path = ''.join(f'<path fill="{color}" d="{data}"/>' for color, data in paths)
    icons.append(render(f'<svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 18 18">{path}</svg>'))

icons.append(render((public/'logo.svg').read_text().replace('viewBox=', 'width="36" height="36" viewBox=')))
atlas = Image.new('RGBA', (36 * len(icons), 36))
for j, icon in enumerate(icons):
    atlas.alpha_composite(icon, (36*j, 0))
atlas.save(dest / 'icons.png', optimize=True)
