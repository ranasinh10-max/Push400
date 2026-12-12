const CACHE = 'push400-v9';
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-512.png'];
const TRAINER = ["01_hype", "01_count", "01_instruct", "01_rest", "02_hype", "02_count", "02_instruct", "02_rest", "03_hype", "03_count", "03_instruct", "03_rest", "04_hype", "04_count", "04_instruct", "04_rest", "05_hype", "05_count", "05_instruct", "05_rest", "06_hype", "06_count", "06_instruct", "06_rest", "07_hype", "07_count", "07_instruct", "07_rest", "08_hype", "08_count", "08_instruct", "08_rest", "09_hype", "09_count", "09_instruct", "09_rest", "10_hype", "10_count", "10_instruct", "10_rest", "11_hype", "11_count", "11_instruct", "11_rest", "12_hype", "12_count", "12_instruct", "12_rest", "13_hype", "13_count", "13_instruct", "13_rest", "14_hype", "14_count", "14_instruct", "14_rest", "15_hype", "15_count", "15_instruct", "15_rest", "16_hype", "16_count", "16_instruct", "17_hype", "17_count", "17_instruct", "17_rest", "18_hype", "18_count", "18_instruct", "18_rest", "19_hype", "19_count", "19_instruct", "19_rest", "20_hype", "20_count", "20_instruct", "20_rest", "21_hype", "21_count", "21_instruct", "21_rest", "22_hype", "22_count", "22_instruct", "22_rest", "23_hype", "23_count", "23_instruct", "23_rest", "24_hype", "24_count", "24_instruct", "24_rest", "25_hype", "25_count", "25_instruct", "25_rest"];
const OPTIONAL = ['./lightweight.mp3', './hooo.mp3', './lightweight2.mp3', './yup.mp3',
  ...TRAINER.map(n => `./sounds/trainer/${n}.mp3`),
  './sounds/ambient/gym1.mp3', './sounds/ambient/gym2.mp3', './sounds/ambient/gym3.mp3'];   // never let a missing extra file break the whole app
self.addEventListener('install', e => {
  // the app itself is cached before the update counts as installed…
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
// …the sounds (about 4 MB) download quietly in the background afterwards, a few at a time
function cacheSounds() {
  return caches.open(CACHE).then(async c => {
    const todo = [];
    for (const u of OPTIONAL) if (!(await c.match(u))) todo.push(u);
    for (let i = 0; i < todo.length; i += 6)
      await Promise.all(todo.slice(i, i + 6).map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
  });
}
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
  cacheSounds();
});
self.addEventListener('message', e => { if (e.data === 'cache-sounds') e.waitUntil ? e.waitUntil(cacheSounds()) : cacheSounds(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(r => { const c = r.clone(); caches.open(CACHE).then(x => x.put('./index.html', c)); return r; })
      .catch(() => caches.match('./index.html')));
    return;
  }
  // Safari asks for audio in pieces (Range requests) and needs a proper partial (206) answer
  const range = e.request.headers.get('range');
  if (range) { e.respondWith(rangeResponse(e.request, range)); return; }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request).then(r => { if (r && r.ok && r.status === 200) { const c = r.clone(); caches.open(CACHE).then(x => x.put(e.request, c)); } return r; }).catch(() => hit);
    return hit || net;
  }));
});

async function rangeResponse(req, range) {
  let full = await caches.match(req.url, { ignoreSearch: true });
  if (!full) {
    try { full = await fetch(req.url); if (full.ok) { const c = full.clone(); caches.open(CACHE).then(x => x.put(req.url, c)); } else return full; }
    catch (err) { return new Response('', { status: 504 }); }
  }
  const buf = await full.arrayBuffer(), size = buf.byteLength;
  const m = /bytes=(\d*)-(\d*)/.exec(range) || [];
  let start = m[1] ? parseInt(m[1], 10) : 0, end = m[2] ? parseInt(m[2], 10) : size - 1;
  if (!m[1] && m[2]) { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
  end = Math.min(end, size - 1);
  if (start >= size || start > end) return new Response('', { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  return new Response(buf.slice(start, end + 1), { status: 206, statusText: 'Partial Content', headers: {
    'Content-Type': full.headers.get('Content-Type') || 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${size}`,
    'Content-Length': String(end - start + 1), 'Accept-Ranges': 'bytes' } });
}
