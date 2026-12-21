// نور الإسلام 10.9.2 — يطبّق أيقونات أندرويد الرسمية (عادية + متكيّفة بكل الكثافات) بعد cap add / capacitor-assets
const fs = require('fs');
const path = require('path');
const SRC = 'native/android-res';
const RES = 'android/app/src/main/res';
if (!fs.existsSync(RES)) { console.log('android res missing — skip'); process.exit(0); }
// منع التعارض: أي ic_launcher*.webp/png قديمة بنفس الاسم في مجلدات mipmap
for (const d of fs.readdirSync(RES)) {
  if (!d.startsWith('mipmap')) continue;
  for (const f of fs.readdirSync(path.join(RES, d))) {
    if (/^ic_launcher(_round|_foreground|_background)?\.(webp|png|xml)$/.test(f)) fs.unlinkSync(path.join(RES, d, f));
  }
}
let n = 0;
for (const d of fs.readdirSync(SRC)) {
  const dir = path.join(SRC, d);
  if (!d.startsWith('mipmap') || !fs.statSync(dir).isDirectory()) continue;
  fs.mkdirSync(path.join(RES, d), { recursive: true });
  for (const f of fs.readdirSync(dir)) { fs.copyFileSync(path.join(dir, f), path.join(RES, d, f)); n++; }
}
const ps = path.join(SRC, 'ic_launcher-playstore.png');
if (fs.existsSync(ps)) fs.copyFileSync(ps, 'android/app/src/main/ic_launcher-playstore.png');
console.log('android icons applied:', n, 'files');
