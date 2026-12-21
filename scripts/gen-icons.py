#!/usr/bin/env python3
"""نور الإسلام 10.9.3 — يولّد الأيقونة الدائرية الرسمية بكل المقاسات (Web / Android / iOS / Windows) من assets/source-icon.png
القاعدة: لا حواف بيضاء ولا زوايا — الشفافية للمنصات الدائرية، ولون زمردي مصمت (بدل الأبيض) للمنصات التي تفرض مربعاً."""
import os, json
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
RAW = Image.open('assets/source-icon.png').convert('RGBA')

def clean_disc(im, out=1024, inset=6):
    """قصّ دائري نظيف: نقصّ هامشاً صغيراً يزيل أي هالة بيضاء/نصف شفافة على الحافة ثم نطبّق قناع دائرة مصقول."""
    a = np.asarray(im)[..., 3]
    ys, xs = np.where(a > 200)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    side = min(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    box = (cx - side // 2 + inset, cy - side // 2 + inset, cx + side // 2 - inset, cy + side // 2 - inset)
    d = im.crop(box).resize((out, out), Image.LANCZOS)
    rgb = Image.new('RGB', (out, out), (0, 0, 0)); rgb.paste(d, mask=d.split()[3])
    m = Image.new('L', (out * 4, out * 4), 0)
    ImageDraw.Draw(m).ellipse((0, 0, out * 4 - 1, out * 4 - 1), fill=255)
    m = m.resize((out, out), Image.LANCZOS)
    disc = rgb.convert('RGBA'); disc.putalpha(m)
    return disc

DISC = clean_disc(RAW)
# لون الزمرد من حقل الأيقونة الداخلي (يطابق خلفية الدائرة)
fld = np.asarray(DISC.convert('RGB'))[420:520, 215:290].reshape(-1, 3)
EM = tuple(int(v) for v in np.median(fld, axis=0))
EM_DARK = tuple(int(v * 0.72) for v in EM)
print('emerald', EM)

def save(im, path, fmt='PNG'):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    im.save(path, fmt, optimize=True) if fmt == 'PNG' else im.save(path, fmt)

def circ(px):                       # دائرة شفافة الزوايا
    return DISC.resize((px, px), Image.LANCZOS)

def on_square(px, scale=0.94, bg=EM_DARK):   # دائرة فوق مربع زمردي مصمت (بلا شفافية وبلا أبيض)
    sq = Image.new('RGB', (px, px), bg)
    d = int(round(px * scale)); c = DISC.resize((d, d), Image.LANCZOS)
    sq.paste(c, ((px - d) // 2, (px - d) // 2), c)
    return sq

# ---------- الأصول الرئيسية ----------
save(DISC, 'assets/source-icon.png')
save(on_square(1024), 'assets/icon.png'); save(on_square(1024), 'assets/icon-only.png')
fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0)); d = int(1024 * 0.64); fg.alpha_composite(DISC.resize((d, d), Image.LANCZOS), ((1024 - d) // 2,) * 2)
save(fg, 'assets/icon-foreground.png'); save(Image.new('RGB', (1024, 1024), EM_DARK), 'assets/icon-background.png')

# ---------- Android ----------
RES = 'native/android-res'
DENS = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}
for dn, (leg, ad) in DENS.items():
    b = f'{RES}/mipmap-{dn}'
    save(circ(leg), f'{b}/ic_launcher.png'); save(circ(leg), f'{b}/ic_launcher_round.png')
    save(fg.resize((ad, ad), Image.LANCZOS), f'{b}/ic_launcher_foreground.png')
    save(Image.new('RGB', (ad, ad), EM_DARK), f'{b}/ic_launcher_background.png')
xml = ('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
       '    <background android:drawable="@mipmap/ic_launcher_background"/>\n    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n')
os.makedirs(f'{RES}/mipmap-anydpi-v26', exist_ok=True)
for n in ('ic_launcher.xml', 'ic_launcher_round.xml'):
    open(f'{RES}/mipmap-anydpi-v26/{n}', 'w', encoding='utf-8').write(xml)
save(on_square(512, 0.96), f'{RES}/ic_launcher-playstore.png')

# ---------- iOS (بلا شفافية) ----------
IOS = 'native/ios/AppIcon.appiconset'; items = []
def add(idiom, size, scale):
    px = int(round(float(size) * scale)); name = f'Icon-{px}.png'
    save(on_square(px), f'{IOS}/{name}')
    items.append({'idiom': idiom, 'size': f'{size}x{size}', 'scale': f'{scale}x', 'filename': name})
for s in (20, 29, 40, 60): add('iphone', s, 2); add('iphone', s, 3)
for s in (20, 29, 40, 76): add('ipad', s, 1); add('ipad', s, 2)
add('ipad', 83.5, 2); add('ios-marketing', 1024, 1)
open(f'{IOS}/Contents.json', 'w').write(json.dumps({'images': items, 'info': {'author': 'xcode', 'version': 1}}, indent=2))

# ---------- Windows ----------
DISC.resize((256, 256), Image.LANCZOS).save('build/icon.ico', format='ICO', sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)])
save(circ(512), 'build/icon.png')
for name, px in {'Square44x44Logo': 44, 'Square71x71Logo': 71, 'Square150x150Logo': 150, 'Square310x310Logo': 310, 'StoreLogo': 50}.items():
    save(circ(px), f'build/appx/{name}.png')

# ---------- Web / PWA ----------
for dst in ('www', '.'):
    save(circ(192), f'{dst}/icon-192.png'); save(circ(512), f'{dst}/icon-512.png')
    save(circ(192), f'{dst}/icon-192x192.png'); save(circ(512), f'{dst}/icon-512x512.png')
for px in (16, 32, 96): save(circ(px), f'www/favicon-{px}x{px}.png')
save(on_square(180, 0.96), 'www/apple-touch-icon.png')
# maskable: الدائرة داخل المنطقة الآمنة (80%) فوق زمردي مصمت
save(on_square(512, 0.78), 'www/icon-maskable-512.png')
circ(256).save('www/favicon.ico', format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])
print('done')
