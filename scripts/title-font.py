"""Optional rebuild of the UI typeface with fonttools and brotli. Quiz text uses system fonts."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1] / 'public'
ui = ''.join((root / file).read_text(encoding='utf-8') for file in ['app.js', 'client.js', 'index.html', 'roster.js'])
font = TTFont(root / 'strong.woff2')
chars = {ord(ch) for ch in ui if '\u3400'<=ch<='\u9fff'}
subset_font = subset.Subsetter()
subset_font.populate(unicodes=chars)
subset_font.subset(font)
instantiateVariableFont(font, {'wght': 900}, inplace=True)
font.flavor = 'woff2'
font.save(root / 'arena-ui.woff2')
