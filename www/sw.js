const VER = 'noor-v10.9.3-100903-r1';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-192x192.png',
  './icon-512x512.png',
  './apple-touch-icon.png',
  './favicon-32x32.png',
  './icon-maskable-512.png',
  './favicon.ico',
  './version.json',
  './assets/audio/004017.mp3',
  './assets/img/nv-banner.webp',
  './assets/img/nv-mosque.webp',
  './assets/img/nv-dome.webp',
  './assets/audio/ayah_audio.mp3'
];
const API_HOSTS = ['api.alquran.cloud', 'www.mp3quran.net', 'api.aladhan.com', 'api.quran.com'];
const IMG_HOSTS = ['upload.wikimedia.org', 'commons.wikimedia.org'];
const AUDIO = [
  'abdulbasit',
  'alafasy',
  'banna',
  'fajr_abdulbasit',
  'fajr_alafasy',
  'fajr_makkah',
  'husary',
  'minshawi',
  'mulla',
  'mustafa',
  'naqshbandi',
  'refaat',
  'shaisha',
  'tauba_t1',
  'tauba_t2',
  'tauba_t3'
].map((n) => `./audio/${n}.mp3`);

async function warmCache() {
  const c = await caches.open(VER);
  await Promise.all(SHELL.map((u) => c.add(u).catch(() => {})));
  for (const u of AUDIO) await c.add(u).catch(() => {});
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    await warmCache();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const nc = await caches.open(VER);
    for (const k of await caches.keys()) {
      if (k === VER || k === 'noor-tafsir' || k === 'transformers-cache' || k === 'noor-asr-lib') continue;
      if (/^noor-v/.test(k)) {
        try {
          const oc = await caches.open(k);
          for (const rq of await oc.keys()) {
            if (/\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(rq.url) && !(await nc.match(rq))) {
              const rs = await oc.match(rq);
              if (rs) await nc.put(rq, rs);
            }
          }
        } catch {}
      }
      await caches.delete(k);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin && /\/(?:assets\/)?audio\/[^/]+\.mp3$/.test(u.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(VER);
      const hit = await c.match(u.href);
      if (!hit) return fetch(r);
      const rg = r.headers.get('range');
      if (!rg) return hit;
      const buf = await hit.arrayBuffer();
      const m = /bytes=(\d*)-(\d*)/.exec(rg) || [];
      let st = m[1] ? parseInt(m[1], 10) : 0;
      let en = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
      if (!m[1] && m[2]) {
        st = Math.max(0, buf.byteLength - parseInt(m[2], 10));
        en = buf.byteLength - 1;
      }
      en = Math.min(en, buf.byteLength - 1);
      if (st > en || st >= buf.byteLength) {
        return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.byteLength}` } });
      }
      return new Response(buf.slice(st, en + 1), {
        status: 206,
        statusText: 'Partial Content',
        headers: {
          'Content-Type': hit.headers.get('Content-Type') || 'audio/mpeg',
          'Accept-Ranges': 'bytes',
          'Content-Length': String(en - st + 1),
          'Content-Range': `bytes ${st}-${en}/${buf.byteLength}`
        }
      });
    })());
    return;
  }
  if (r.headers.has('range') || /\.(mp3|wav|ogg|m4a|aac)(\?|$)/i.test(u.pathname) || r.destination === 'audio' || r.destination === 'video') return;
  if (u.origin === location.origin && /\/version\.json$/.test(u.pathname)) {
    e.respondWith(
      fetch(r, { cache: 'no-store' }).catch(async () => (await (await caches.open(VER)).match(r, { ignoreSearch: true })) || Response.error())
    );
    return;
  }
  if (/transformers|onnxruntime|ort-wasm/.test(u.pathname) && (u.origin === location.origin || u.hostname === 'cdn.jsdelivr.net')) {
    e.respondWith((async () => {
      const c = await caches.open('noor-asr-lib');
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res && res.ok) c.put(r, res.clone());
      return res;
    })());
    return;
  }
  if (u.origin === location.origin) {
    if (r.mode === 'navigate' || /\/(index\.html)?$/.test(u.pathname)) {
      e.respondWith((async () => {
        const c = await caches.open(VER);
        try {
          const res = await fetch(r, { cache: 'no-cache' });
          if (res && res.ok) {
            c.put('./index.html', res.clone());
            return res;
          }
        } catch {}
        return (await c.match('./index.html')) || (await c.match(r, { ignoreSearch: true })) || Response.error();
      })());
      return;
    }
    e.respondWith((async () => {
      const c = await caches.open(VER);
      const hit = await c.match(r, { ignoreSearch: true }) || (r.mode === 'navigate' ? await c.match('./index.html') : null);
      if (hit) {
        e.waitUntil(fetch(r, { cache: 'no-cache' }).then((res) => { if (res && res.ok) return c.put(r, res.clone()); }).catch(() => {}));
        return hit;
      }
      try {
        const res = await fetch(r);
        if (res && res.ok) c.put(r, res.clone());
        return res;
      } catch {
        return r.mode === 'navigate' ? (await c.match('./index.html')) || Response.error() : Response.error();
      }
    })());
    return;
  }
  if (u.hostname === 'cdn.jsdelivr.net' && /transformers|onnxruntime/.test(u.pathname)) {
    e.respondWith((async () => {
      const c = await caches.open(VER);
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res && res.ok) c.put(r, res.clone());
      return res;
    })());
    return;
  }
  if (API_HOSTS.includes(u.hostname)) {
    e.respondWith((async () => {
      const c = await caches.open(VER);
      try {
        const res = await fetch(r);
        if (res && res.ok) c.put(r, res.clone());
        return res;
      } catch {
        return (await c.match(r)) || Response.error();
      }
    })());
    return;
  }
  if (IMG_HOSTS.includes(u.hostname) || r.destination === 'image') {
    e.respondWith((async () => {
      const c = await caches.open(VER);
      const hit = await c.match(r);
      const net = fetch(r).then((res) => { if (res && (res.ok || res.type === 'opaque')) c.put(r, res.clone()); return res; }).catch(() => null);
      return hit || (await net) || Response.error();
    })());
  }
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    for (const c of l) {
      if ('focus' in c) return c.focus();
    }
    return self.clients.openWindow('./');
  }));
});

self.addEventListener('message', (e) => {
  if (!e.data) return;
  if (e.data.type === 'SKIP_WAITING') self.skipWaiting();
  if (e.data.type === 'CLEAR_AND_RELOAD') {
    e.waitUntil((async () => {
      for (const k of await caches.keys()) await caches.delete(k);
      await warmCache();
      await self.skipWaiting();
    })());
  }
});
