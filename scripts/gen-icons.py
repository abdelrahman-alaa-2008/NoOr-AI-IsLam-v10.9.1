#!/usr/bin/env python3
import json
import os
import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)

SOURCE_PATH = 'assets/source-icon.png'
RAW = Image.open(SOURCE_PATH).convert('RGBA')


def clean_disc(im, out=1024, inset=6):
    a = np.asarray(im)[..., 3]
    ys, xs = np.where(a > 200)
    if len(xs) == 0 or len(ys) == 0:
        x0, x1, y0, y1 = 0, im.width, 0, im.height
    else:
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1

    side = min(x1 - x0, y1 - y0)
    cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
    half = max(1, side // 2 - inset)
    box = (cx - half, cy - half, cx + half, cy + half)

    d = im.crop(box).resize((out, out), Image.LANCZOS)
    rgb = Image.new('RGB', (out, out), (0, 0, 0))
    rgb.paste(d, mask=d.split()[3])

    mask = Image.new('L', (out * 4, out * 4), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, out * 4 - 1, out * 4 - 1), fill=255)
    mask = mask.resize((out, out), Image.LANCZOS)

    disc = rgb.convert('RGBA')
    disc.putalpha(mask)
    return disc


DISC = clean_disc(RAW)

fld = np.asarray(DISC.convert('RGB'))[420:520, 215:290].reshape(-1, 3)
EM = tuple(int(v) for v in np.median(fld, axis=0)) if fld.size else (5, 34, 22)
EM_DARK = tuple(int(v * 0.72) for v in EM)
print('emerald', EM)


def save(im, path, fmt='PNG'):
    os.makedirs(os.path.dirname(path) or '.', exist_ok=True)
    if fmt == 'PNG':
        im.save(path, fmt, optimize=True)
    else:
        im.save(path, fmt)


def circ(px):
    return DISC.resize((px, px), Image.LANCZOS)


def on_square(px, scale=0.94, bg=EM_DARK):
    sq = Image.new('RGB', (px, px), bg)
    d = int(round(px * scale))
    c = DISC.resize((d, d), Image.LANCZOS)
    sq.paste(c, ((px - d) // 2, (px - d) // 2), c)
    return sq


save(DISC, 'assets/source-icon-clean.png')
save(on_square(1024), 'assets/icon.png')
save(on_square(1024), 'assets/icon-only.png')

fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
d = int(1024 * 0.64)
fg.alpha_composite(DISC.resize((d, d), Image.LANCZOS), ((1024 - d) // 2,) * 2)
save(fg, 'assets/icon-foreground.png')
save(Image.new('RGB', (1024, 1024), EM_DARK), 'assets/icon-background.png')

RES = 'native/android-res'
DENS = {
    'mdpi': (48, 108),
    'hdpi': (72, 162),
    'xhdpi': (96, 216),
    'xxhdpi': (144, 324),
    'xxxhdpi': (192, 432),
}
for dn, (leg, ad) in DENS.items():
    b = f'{RES}/mipmap-{dn}'
    save(circ(leg), f'{b}/ic_launcher.png')
    save(circ(leg), f'{b}/ic_launcher_round.png')
    save(fg.resize((ad, ad), Image.LANCZOS), f'{b}/ic_launcher_foreground.png')
    save(Image.new('RGB', (ad, ad), EM_DARK), f'{b}/ic_launcher_background.png')

xml = (
    '<?xml version="1.0" encoding="utf-8"?>\n'
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
    '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
    '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
    '</adaptive-icon>\n'
)
os.makedirs(f'{RES}/mipmap-anydpi-v26', exist_ok=True)
for name in ('ic_launcher.xml', 'ic_launcher_round.xml'):
    with open(f'{RES}/mipmap-anydpi-v26/{name}', 'w', encoding='utf-8') as fh:
        fh.write(xml)
save(on_square(512, 0.96), f'{RES}/ic_launcher-playstore.png')

IOS = 'native/ios/AppIcon.appiconset'
items = []


def add_ios(idiom, size, scale):
    px = int(round(float(size) * scale))
    name = f'Icon-{px}.png'
    save(on_square(px), f'{IOS}/{name}')
    items.append({'idiom': idiom, 'size': f'{size}x{size}', 'scale': f'{scale}x', 'filename': name})


for s in (20, 29, 40, 60):
    add_ios('iphone', s, 2)
    add_ios('iphone', s, 3)
for s in (20, 29, 40, 76):
    add_ios('ipad', s, 1)
    add_ios('ipad', s, 2)
add_ios('ipad', 83.5, 2)
add_ios('ios-marketing', 1024, 1)

os.makedirs(IOS, exist_ok=True)
with open(f'{IOS}/Contents.json', 'w', encoding='utf-8') as fh:
    json.dump({'images': items, 'info': {'author': 'xcode', 'version': 1}}, fh, indent=2)

DISC.resize((256, 256), Image.LANCZOS).save(
    'build/icon.ico',
    format='ICO',
    sizes=[(s, s) for s in (16, 24, 32, 48, 64, 128, 256)],
)
save(circ(512), 'build/icon.png')
for name, px in {
    'Square44x44Logo': 44,
    'Square71x71Logo': 71,
    'Square150x150Logo': 150,
    'Square310x310Logo': 310,
    'StoreLogo': 50,
}.items():
    save(circ(px), f'build/appx/{name}.png')

for dst in ('www', '.'):
    save(circ(192), f'{dst}/icon-192.png')
    save(circ(512), f'{dst}/icon-512.png')
    save(circ(192), f'{dst}/icon-192x192.png')
    save(circ(512), f'{dst}/icon-512x512.png')
for px in (16, 32, 96):
    save(circ(px), f'www/favicon-{px}x{px}.png')
save(on_square(180, 0.96), 'www/apple-touch-icon.png')
save(on_square(512, 0.78), 'www/icon-maskable-512.png')
circ(256).save('www/favicon.ico', format='ICO', sizes=[(16, 16), (32, 32), (48, 48)])
print('done')
