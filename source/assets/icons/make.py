import sys
from PIL import Image, ImageFilter
src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
mark = im.crop(im.getbbox())          # the W on its own, 960 x 564
BLACK = (0, 0, 0, 255)

def icon(size, fill, grow=0):
    """A square black tile with the mark centred, 'fill' of the width. grow thickens the lines a little for tiny sizes."""
    m = mark
    if grow:
        a = m.split()[3].filter(ImageFilter.MaxFilter(grow))
        solid = Image.new('RGBA', m.size, (184, 162, 109, 255)); solid.putalpha(a); m = solid
    big = 1024
    w = int(big * fill); h = round(w * m.height / m.width)
    tile = Image.new('RGBA', (big, big), BLACK)
    mm = m.resize((w, h), Image.LANCZOS)
    tile.alpha_composite(mm, ((big - w) // 2, (big - h) // 2))
    return tile.convert('RGB').resize((size, size), Image.LANCZOS)

import os
os.makedirs(out, exist_ok=True)
a, b, c = icon(16, 0.90, 13), icon(32, 0.86, 9), icon(48, 0.84, 5)
c.save(out + '/favicon.ico', format='ICO', sizes=[(16, 16), (32, 32), (48, 48)], append_images=[a, b])
icon(180, 0.70).save(out + '/apple-touch-icon.png')
icon(192, 0.72).save(out + '/icon-192.png')
icon(512, 0.72).save(out + '/icon-512.png')
a.save(out + '/_16.png'); b.save(out + '/_32.png')
