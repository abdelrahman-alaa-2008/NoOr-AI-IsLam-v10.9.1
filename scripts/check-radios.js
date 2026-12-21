// يفحص روابط البث الإذاعي فعلياً (GET بنطاق صغير) ويكتب جدولاً في ملخص GitHub Actions.
// STRICT=1 => تفشل الخطوة إذا كانت هناك إذاعة بلا أي مصدر حي. (10.9.3: يقرأ القائمة الجديدة QRP_STREAMS + sq:* من www/index.html)
const fs = require('fs');
const html = fs.readFileSync('www/index.html', 'utf8');
const stations = new Map();
const qs = html.match(/const QRP_STREAMS = \{([\s\S]*?)\n\s*\};/);
if (qs) {
  for (const k of ['cairo', 'saudi', 'algeria']) {
    const mm = qs[1].match(new RegExp(k + ':\\s*\\[([^\\]]*)\\]'));
    if (mm) stations.set('QRP_' + k.toUpperCase(), [...mm[1].matchAll(/'(https?:[^']+)'/g)].map((x) => x[1]));
  }
}
stations.set('RUQYAH (qurango)', ['https://qurango.net/radio/roqiah', 'https://backup.qurango.net/radio/roqiah']);
const sqs = [...html.matchAll(/SQ\('(Radio-Quran-[A-Za-z0-9]+)'\)/g)].map((m) => m[1]);
async function sqResolve(slug) {
  try {
    const r = await fetch('https://surahquran.com/' + slug + '.html', { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const t = await r.text();
    const bad = /surahquran\.com|pinimg|wikipedia|googleapis|gstatic|\.(png|jpe?g|svg|webp|css|js)(\?|$)/i;
    const all = (t.match(/https?:\/\/[^\s"'<>)\]\\]+/g) || []).filter((x) => !bad.test(x));
    return all.find((x) => /radiojar\.com|qurango\.net/i.test(x)) || all.find((x) => /\.(mp3|aac|m3u8)(\?|$)|\/(stream|live|listen|radio)[\/?]|:\d{4}\/?/i.test(x)) || null;
  } catch (e) { return null; }
}
async function probe(url) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 9000);
  const t0 = Date.now();
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Range: 'bytes=0-4095', 'User-Agent': 'Mozilla/5.0', 'Icy-MetaData': '0' } });
    const ct = (r.headers.get('content-type') || '').toLowerCase();
    let bytes = 0;
    if (r.body) { const rd = r.body.getReader(); const { value } = await rd.read(); bytes = value ? value.length : 0; try { await rd.cancel(); } catch (e) {} }
    return { ok: r.status < 400 && bytes > 0 && /audio|mpeg|aac|ogg|octet-stream|mpegurl/.test(ct), status: r.status, ct, ms: Date.now() - t0 };
  } catch (e) { return { ok: false, status: 0, ct: String(e.name || e.message), ms: Date.now() - t0 }; }
  finally { clearTimeout(t); }
}
(async () => {
  for (const slug of sqs) { const u = await sqResolve(slug); stations.set('sq:' + slug, u ? [u] : []); }
  const rows = ['| الإذاعة | الرابط | النتيجة | HTTP | النوع | ms |', '|---|---|---|---|---|---|'];
  const dead = [];
  for (const [name, urls] of stations) {
    if (!urls.length) { rows.push(`| ${name} | (لم يُستخرج رابط من الصفحة) | ❌ غير مؤكَّد | - | - | - |`); dead.push(name); continue; }
    const res = await Promise.all(urls.map(probe));
    res.forEach((r, i) => rows.push(`| ${name} | ${urls[i]} | ${r.ok ? '✅ حي' : '❌ لا يعمل'} | ${r.status} | ${r.ct} | ${r.ms} |`));
    if (!res.some((r) => r.ok)) dead.push(name);
  }
  const out = rows.join('\n') + `\n\nإذاعات بلا أي مصدر حي: ${dead.length ? dead.join(', ') : 'لا يوجد'}\n`;
  console.log(out);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '## فحص الإذاعات\n' + out);
  if (process.env.STRICT && dead.length) process.exit(1);
})();
