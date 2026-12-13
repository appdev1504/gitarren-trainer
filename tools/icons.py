"""Zeichnet das App-Icon (Gitarre + Stern) in 180/192/512 px ins Repo-Wurzelverzeichnis."""
import math, os
from PIL import Image, ImageDraw
OUT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = 2048
bg = Image.new('RGBA', (S, S), (35, 87, 140, 255))
g = Image.new('RGBA', (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(g)
cx = S // 2
wood, edge, dark, neck = (236, 196, 128, 255), (120, 72, 40, 255), (52, 34, 26, 255), (92, 58, 40, 255)
d.rounded_rectangle([cx - 70, 260, cx + 70, 1100], 30, fill=neck)
d.rounded_rectangle([cx - 105, 120, cx + 105, 380], 40, fill=dark)
for y in (180, 250, 320):
    d.ellipse([cx - 150, y - 22, cx - 106, y + 22], fill=(220, 214, 200, 255))
    d.ellipse([cx + 106, y - 22, cx + 150, y + 22], fill=(220, 214, 200, 255))
def body(fill, grow):
    d.ellipse([cx - 330 - grow, 860 - grow, cx + 330 + grow, 1440 + grow], fill=fill)
    d.ellipse([cx - 430 - grow, 1220 - grow, cx + 430 + grow, 1960 + grow], fill=fill)
    d.rectangle([cx - 300 - grow, 1200, cx + 300 + grow, 1450], fill=fill)
body(edge, 26); body(wood, 0)
d.ellipse([cx - 165, 1095, cx + 165, 1425], fill=(170, 110, 60, 255))
d.ellipse([cx - 125, 1135, cx + 125, 1385], fill=dark)
d.rounded_rectangle([cx - 190, 1640, cx + 190, 1720], 22, fill=dark)
for i in range(6):
    x = cx - 50 + i * 20
    d.line([(x, 300), (x, 1680)], fill=(245, 240, 228, 255), width=7)
g = g.rotate(-38, resample=Image.BICUBIC, center=(cx, S // 2 + 60))
g = g.transform(g.size, Image.AFFINE, (1, 0, 40, 0, 1, -40), resample=Image.BICUBIC)
img = Image.alpha_composite(bg, g)
st = ImageDraw.Draw(img)
pts = [(470 + (190 if k % 2 == 0 else 80) * math.cos(-math.pi / 2 + k * math.pi / 5), 470 + (190 if k % 2 == 0 else 80) * math.sin(-math.pi / 2 + k * math.pi / 5)) for k in range(10)]
st.polygon(pts, fill=(255, 209, 102, 255))
for size in (180, 192, 512):
    img.resize((size, size), Image.LANCZOS).convert('RGB').save(os.path.join(OUT, f'icon-{size}.png'))
