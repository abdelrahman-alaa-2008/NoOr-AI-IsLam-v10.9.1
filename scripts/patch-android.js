const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const VERSION_NAME = '10.9.3';
const VERSION_CODE = 100903;

const mf = 'android/app/src/main/AndroidManifest.xml';
if (!fs.existsSync(mf)) {
  throw new Error(`AndroidManifest.xml not found at ${mf}`);
}

let x = fs.readFileSync(mf, 'utf8');

const perms = [
  'INTERNET',
  'ACCESS_NETWORK_STATE',
  'RECORD_AUDIO',
  'MODIFY_AUDIO_SETTINGS',
  'CAMERA',
  'POST_NOTIFICATIONS',
  'ACCESS_FINE_LOCATION',
  'ACCESS_COARSE_LOCATION',
  'VIBRATE',
  'WAKE_LOCK',
  'FOREGROUND_SERVICE',
  'FOREGROUND_SERVICE_MEDIA_PLAYBACK',
  'SCHEDULE_EXACT_ALARM',
  'USE_EXACT_ALARM',
  'RECEIVE_BOOT_COMPLETED',
  'READ_EXTERNAL_STORAGE',
  'WRITE_EXTERNAL_STORAGE'
];

const add = perms
  .filter((p) => !x.includes(`android.permission.${p}"`))
  .map((p) => {
    if (p === 'READ_EXTERNAL_STORAGE') {
      return `    <uses-permission android:name="android.permission.${p}" android:maxSdkVersion="32" />`;
    }
    if (p === 'WRITE_EXTERNAL_STORAGE') {
      return `    <uses-permission android:name="android.permission.${p}" android:maxSdkVersion="28" />`;
    }
    return `    <uses-permission android:name="android.permission.${p}" />`;
  })
  .join('\n');

const features = [
  'android.hardware.microphone',
  'android.hardware.camera',
  'android.hardware.location.gps',
  'android.hardware.sensor.compass'
]
  .filter((f) => !x.includes(`android:name="${f}"`))
  .map((f) => `    <uses-feature android:name="${f}" android:required="false" />`)
  .join('\n');

{
  const block = [add, features].filter(Boolean).join('\n');
  if (block && x.includes('</manifest>')) {
    x = x.replace('</manifest>', `${block}\n</manifest>`);
  }
}

if (x.includes('<application') && !x.includes('android:largeHeap="true"')) {
  x = x.replace('<application', '<application android:largeHeap="true"');
}

fs.writeFileSync(mf, x);

const vg = 'android/variables.gradle';
if (fs.existsSync(vg)) {
  let v = fs.readFileSync(vg, 'utf8');
  v = v.replace(/minSdkVersion\s*=\s*\d+/, 'minSdkVersion = 23');
  fs.writeFileSync(vg, v);
}

// ===== رقم الإصدار المعتمد (10.9.3 / 100903) =====
{
  const bg = 'android/app/build.gradle';
  let g = fs.readFileSync(bg, 'utf8');
  g = g
    .replace(/versionCode\s+\d+/, `versionCode ${VERSION_CODE}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${VERSION_NAME}"`);
  fs.writeFileSync(bg, g);

  const versionNameRe = new RegExp(`versionName\\s+"${VERSION_NAME.replace(/\./g, '\\.')}"`);
  const versionCodeRe = new RegExp(`versionCode\\s+${VERSION_CODE}`);
  if (!versionNameRe.test(g) || !versionCodeRe.test(g)) {
    throw new Error(`تعذّر ضبط رقم الإصدار في build.gradle إلى ${VERSION_NAME} (${VERSION_CODE})`);
  }
  console.log(`android version -> ${VERSION_NAME} (${VERSION_CODE})`);
}

console.log('android patched');

// ===== الطبقة الأصلية: الأذان والتذكيرات في الخلفية =====
{
  const src = 'native/android';
  const dst = 'android/app/src/main/java/com/noor/islam';
  fs.mkdirSync(dst, { recursive: true });

  if (fs.existsSync(src)) {
    for (const f of fs.readdirSync(src)) {
      const fullSrc = path.join(src, f);
      if (fs.statSync(fullSrc).isFile()) {
        fs.copyFileSync(fullSrc, path.join(dst, f));
      }
    }
  }

  let m = fs.readFileSync(mf, 'utf8');

  if (!m.includes('REQUEST_IGNORE_BATTERY_OPTIMIZATIONS') && m.includes('</manifest>')) {
    m = m.replace(
      '</manifest>',
      '    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />\n</manifest>'
    );
  }

  if (!m.includes('.AlarmReceiver') && m.includes('</application>')) {
    m = m.replace(
      '</application>',
      '    <receiver android:name=".AlarmReceiver" android:exported="false" />\n' +
        '    <receiver android:name=".BootReceiver" android:exported="true"><intent-filter>' +
        '<action android:name="android.intent.action.BOOT_COMPLETED" />' +
        '<action android:name="android.intent.action.MY_PACKAGE_REPLACED" />' +
        '<action android:name="android.intent.action.TIME_SET" />' +
        '<action android:name="android.intent.action.TIMEZONE_CHANGED" />' +
        '<action android:name="android.intent.action.QUICKBOOT_POWERON" /></intent-filter></receiver>\n' +
        '    <service android:name=".AudioService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n' +
        '</application>'
    );
  }

  if (!m.includes('.PlayerService') && m.includes('</application>')) {
    m = m.replace(
      '</application>',
      '    <service android:name=".PlayerService" android:exported="false" android:foregroundServiceType="mediaPlayback" />\n' +
        '</application>'
    );
  }

  if (!m.includes('REQUEST_INSTALL_PACKAGES') && m.includes('</manifest>')) {
    m = m.replace(
      '</manifest>',
      '    <uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />\n</manifest>'
    );
  }

  m = m.replace(
    /\s*<provider[^>]*FileProvider[^>]*(?:\/>|>[\s\S]*?<\/provider>)/g,
    (match) => (match.includes('noorfp') ? '' : match)
  );

  const fpAuthority = 'com.noor.islam.noorfp';
  if (m.includes('</application>')) {
    m = m.replace(
      '</application>',
      `    <provider android:name="androidx.core.content.FileProvider" android:authorities="${fpAuthority}" android:exported="false" android:grantUriPermissions="true">` +
        `<meta-data android:name="android.support.FILE_PROVIDER_PATHS" android:resource="@xml/noor_file_paths" /></provider>\n</application>`
    );
  }

  fs.mkdirSync('android/app/src/main/res/xml', { recursive: true });
  fs.writeFileSync(
    'android/app/src/main/res/xml/noor_file_paths.xml',
    '<?xml version="1.0" encoding="utf-8"?>\n<paths><external-files-path name="updates" path="updates/" /></paths>\n'
  );

  {
    const wanted = [
      ['RecognitionService', '        <intent><action android:name="android.speech.RecognitionService" /></intent>'],
      ['vnd.android.package-archive', '        <intent><action android:name="android.intent.action.VIEW" /><data android:mimeType="application/vnd.android.package-archive" /></intent>']
    ]
      .filter(([key]) => !m.includes(key))
      .map(([, line]) => line);

    if (wanted.length > 0) {
      if (/<queries>/.test(m)) {
        m = m.replace('</queries>', `${wanted.join('\n')}\n    </queries>`);
      } else if (m.includes('</manifest>')) {
        m = m.replace('</manifest>', `    <queries>\n${wanted.join('\n')}\n    </queries>\n</manifest>`);
      }
    }
  }

  fs.writeFileSync(mf, m);

  // فحص نهائي يمنع التكرارات المتعارضة
  {
    const count = (re) => (m.match(re) || []).length;
    const checks = [
      ['<queries> blocks', count(/<queries>/g), 1],
      ['noorfp providers', count(/android:authorities="com\.noor\.islam\.noorfp"/g), 1],
      ['AlarmReceiver', count(/android:name="\.AlarmReceiver"/g), 1],
      ['BootReceiver', count(/android:name="\.BootReceiver"/g), 1],
      ['AudioService', count(/android:name="\.AudioService"/g), 1],
      ['PlayerService', count(/android:name="\.PlayerService"/g), 1],
      ['REQUEST_INSTALL_PACKAGES', count(/android\.permission\.REQUEST_INSTALL_PACKAGES"/g), 1],
      ['REQUEST_IGNORE_BATTERY_OPTIMIZATIONS', count(/android\.permission\.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS"/g), 1],
      ['largeHeap', count(/android:largeHeap="true"/g), 1]
    ];

    const bad = checks.filter(([, got, want]) => got !== want);
    if (bad.length) {
      throw new Error('AndroidManifest conflict: ' + bad.map(([n, g, w]) => `${n}=${g} (expected ${w})`).join(', '));
    }

    const permNames = (m.match(/<uses-permission[^>]*android:name="([^"]+)"/g) || []).map(
      (t) => t.match(/android:name="([^"]+)"/)[1]
    );
    const dup = permNames.filter((n, i) => permNames.indexOf(n) !== i);
    if (dup.length) {
      throw new Error('Duplicate permissions: ' + [...new Set(dup)].join(', '));
    }
    console.log('manifest validated (no duplicates)');
  }

  if (fs.existsSync('scripts/extract-audio.js')) {
    execSync('node scripts/extract-audio.js', { stdio: 'inherit' });
  }

  if (fs.existsSync('native/raw/pre_reminder.mp3')) {
    fs.mkdirSync('android/app/src/main/res/raw', { recursive: true });
    fs.copyFileSync('native/raw/pre_reminder.mp3', 'android/app/src/main/res/raw/pre_reminder.mp3');
  }

  console.log('native adhan layer installed');
}
```[cite: 23]

---

### 2. `scripts/gen-icons.py`
```python
#!/usr/bin/env python3
"""نور الإسلام 10.9.3 — يولّد الأيقونة الدائرية الرسمية بكل المقاسات من assets/source-icon.png دون إتلاف المصدر."""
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


# حفظ نسخة نظيفة مستقلة وعدم الكتابة فوق assets/source-icon.png
save(DISC, 'assets/source-icon-clean.png')
save(on_square(1024), 'assets/icon.png')
save(on_square(1024), 'assets/icon-only.png')

fg = Image.new('RGBA', (1024, 1024), (0, 0, 0, 0))
d = int(1024 * 0.64)
fg.alpha_composite(DISC.resize((d, d), Image.LANCZOS), ((1024 - d) // 2,) * 2)
save(fg, 'assets/icon-foreground.png')
save(Image.new('RGB', (1024, 1024), EM_DARK), 'assets/icon-background.png')

# Android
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

# iOS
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

# Windows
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

# Web / PWA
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
```[cite: 21]

---

### 3. `scripts/patch-ios.sh`
```bash
#!/usr/bin/env bash
set -euo pipefail

VERSION_NAME="10.9.3"
VERSION_CODE="100903"

PL="ios/App/App/Info.plist"
PBX="ios/App/App.xcodeproj/project.pbxproj"

pb() {
  if [ -f "$PL" ] && [ -x /usr/libexec/PlistBuddy ]; then
    /usr/libexec/PlistBuddy -c "$1" "$PL" >/dev/null 2>&1 || true
  fi
}

sed_inplace() {
  local expr="$1" file="$2"
  if sed --version >/dev/null 2>&1; then
    sed -i "$expr" "$file"
  else
    sed -i '' "$expr" "$file"
  fi
}

pb "Add :NSMicrophoneUsageDescription string للبحث الصوتي والتسجيل"
pb "Add :NSCameraUsageDescription string للكاميرا"
pb "Add :NSLocationWhenInUseUsageDescription string لحساب مواقيت الصلاة واتجاه القبلة"
pb "Add :NSLocationAlwaysAndWhenInUseUsageDescription string لحساب مواقيت الصلاة واتجاه القبلة"
pb "Add :NSMotionUsageDescription string للبوصلة والقبلة"

pb "Set :MinimumOSVersion 15.0"
pb "Add :MinimumOSVersion string 15.0"

pb "Add :UIBackgroundModes array"
pb "Add :UIBackgroundModes:0 string audio"

pb "Set :CFBundleIconName AppIcon"
pb "Add :CFBundleIconName string AppIcon"

if [ -f "$PBX" ]; then
  sed_inplace 's/IPHONEOS_DEPLOYMENT_TARGET = [0-9.]*;/IPHONEOS_DEPLOYMENT_TARGET = 15.0;/g' "$PBX"
  sed_inplace "s/MARKETING_VERSION = [^;]*;/MARKETING_VERSION = ${VERSION_NAME};/g" "$PBX"
  sed_inplace "s/CURRENT_PROJECT_VERSION = [^;]*;/CURRENT_PROJECT_VERSION = ${VERSION_CODE};/g" "$PBX"
  sed_inplace 's/ASSETCATALOG_COMPILER_APPICON_NAME = [^;]*;/ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;/g' "$PBX"
fi

if [ -f "ios/App/Podfile" ]; then
  sed_inplace "s/platform :ios, '[0-9.]*'/platform :ios, '15.0'/g" "ios/App/Podfile"
fi

pb "Set :CFBundleShortVersionString ${VERSION_NAME}"
pb "Add :CFBundleShortVersionString string ${VERSION_NAME}"
pb "Set :CFBundleVersion ${VERSION_CODE}"
pb "Add :CFBundleVersion string ${VERSION_CODE}"

echo "ios version -> ${VERSION_NAME} (${VERSION_CODE})"
echo "ios patched"

if [ -f "native/sounds/salamat.wav" ]; then
  cp "native/sounds/salamat.wav" "ios/App/App/salamat.wav"
fi

if compgen -G "native/sounds/adhan/*.wav" > /dev/null; then
  cp native/sounds/adhan/*.wav ios/App/App/
fi

if compgen -G "ios/App/App/*.wav" > /dev/null; then
  if ruby -e 'require "xcodeproj"' 2>/dev/null; then
    ruby -e '
require "xcodeproj"
proj = Xcodeproj::Project.open("ios/App/App.xcodeproj")
target = proj.targets.find { |t| t.name == "App" }
group = proj.main_group.find_subpath("App", true)
Dir["ios/App/App/*.wav"].sort.each do |f|
  name = File.basename(f)
  next if group.files.any? { |x| x.path == name }
  ref = group.new_reference(name)
  target.resources_build_phase.add_file_reference(ref, true)
end
proj.save
puts "sounds added to Xcode project"
'
  else
    echo "xcodeproj gem not installed; wav files copied to ios/App/App"
  fi
fi

echo "ios sounds installed"
```[cite: 24]

---

### 4. `scripts/set-repo.js`
```javascript
const fs = require('fs');

const name = process.argv[2];
if (!/^[\w.-]+$/.test(name || '')) {
  console.error('usage: node scripts/set-repo.js <repo-name>');
  process.exit(1);
}

const re = /(abdelrahman-alaa-2008(?:\/|\.github\.io\/))NoOr-AI-IsLam[\w.-]*?(?=\.git\b|[\/"'`\s)]|$)/g;
const targets = [
  'index.html',
  'www/index.html',
  'version.json',
  'version_2.json',
  'www/version.json',
  'README.md'
];

for (const file of targets) {
  if (!fs.existsSync(file)) continue;
  const content = fs.readFileSync(file, 'utf8');
  const updated = content.replace(re, (match, prefix) => prefix + name);
  if (updated !== content) {
    fs.writeFileSync(file, updated);
    console.log('updated', file);
  }
}
```[cite: 25, 28, 34, 41]

---

**تنبيه أخير لعدم ظهور أخطاء/تحذيرات إضافية:**
* تأكد من حذف النسخة المكررة `index (1).html` من المستودع[cite: 34, 35].
* في `android` داخل GitHub Actions، لو فشل الـ job مرة ثانية بعد التعديل فسببها غالباً خطوة خارج السكربتات (مثل `KEYSTORE_BASE64` أو خطأ داخل `Gradle` أو `check-radios.js` بوضع `STRICT: '1'`)[cite: 2].
