// 앱 파일: 네트워크 우선, 실패하면(오프라인) 캐시 사용
// 인식 라이브러리: 버전이 고정된 주소라 한 번 받으면 캐시에서 바로 사용
const CACHE = 'merp-v4', LIBS = 'merp-lib-v1';
const ASSETS = ['./', './index.html', './app.css', './lib.js', './secure.js', './app.js', './manifest.json', './icon-192.png', './icon-512.png'];
const isLib = u => /^(cdn|fastly)\.jsdelivr\.net$/.test(u.hostname) || (u.hostname === 'storage.googleapis.com' && u.pathname.startsWith('/mediapipe-models/'));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== LIBS).map(k => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (isLib(u)) {
    e.respondWith(caches.open(LIBS).then(async c => {
      const hit = await c.match(req.url); if (hit && (hit.type !== 'opaque' || req.mode === 'no-cors')) return hit;
      const res = await fetch(req); if (res.ok || res.type === 'opaque') c.put(req.url, res.clone());
      return res;
    }));
    return;
  }
  if (u.origin !== location.origin) return;
  e.respondWith(
    fetch(req.url, { cache: 'no-cache' }).then(res => { // 업데이트 직후 새 파일과 브라우저에 남은 이전 파일이 섞이지 않게 한다
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
