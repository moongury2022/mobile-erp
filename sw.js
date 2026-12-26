// 앱 파일은 한 벌로 받아 두고 항상 그 벌로 연다. 신호가 약한 곳에서도 바로 열리고, 이전 파일과 새 파일이 섞이지 않는다.
// 파일을 고친 뒤 release.ps1을 실행하면 아래 줄이 새로 만들어진다. 이 줄이 바뀌어야 휴대폰이 새 버전을 받는다
const VER = '5560090b', FILES = { 'index.html': 'sha256-+A/rciMl/rgzl4krZl3LZrcg2LJkdWtIqVL9jupzA7s=', 'app.css': 'sha256-7/6/h4/a5v0oFBvxpcpeIuhEkYtDOyyiZ7ZuvOUWeIA=', 'lib.js': 'sha256-NUXOJVHuaReX9Y5oMLghUS7MH0PTUoiyzE0x5LhvCsw=', 'secure.js': 'sha256-gRnBkGEKh05A+YChe3wybrwLQ6RA4OlFAqDXGRZGVdM=', 'app.js': 'sha256-zqssBCVGW65KGYdYzkNooFWK+UTEYJ9fhW1ffh2qjMU=', 'manifest.json': 'sha256-cGH0ud7otR26yA+A1PFEC6H4UMyfqK5cM7i+GygyfnE=', 'icon-192.png': 'sha256-2hipfl60FwX5C8pXiciZscb2kWUMFgmmBzJcXIGD3nU=', 'icon-512.png': 'sha256-2Ni+zhCCsxYeP1+MZ42jD3FxGWoiyiDwfSR3a5T7+jA=' };
const CACHE = 'merp-app-' + VER, LIBS = 'merp-lib-v1';
const DEV = location.host === 'localhost:8765'; // serve.ps1로 시험할 때는 고친 파일이 바로 보이게 한다
// 인식 라이브러리: 버전이 고정된 주소라 한 번 받으면 캐시에서 바로 사용
const isLib = u => /^(cdn|fastly)\.jsdelivr\.net$/.test(u.hostname) || (u.hostname === 'storage.googleapis.com' && u.pathname.startsWith('/mediapipe-models/'));

self.addEventListener('install', e => e.waitUntil((async () => { // 해시가 하나라도 다르면 설치하지 않고 쓰던 버전을 계속 쓴다
  const got = await Promise.all(Object.entries(FILES).map(async ([f, integrity]) => { const r = await fetch('./' + f, DEV ? { cache: 'reload' } : { cache: 'reload', integrity }); if (!r.ok) throw new Error(f); return [f, r]; }));
  const c = await caches.open(CACHE); await Promise.all(got.map(([f, r]) => c.put('./' + f, r)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('merp-') && k !== CACHE && k !== LIBS) await caches.delete(k);
  await self.clients.claim();
})()));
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
  const base = new URL('./', location).href, f = u.origin + u.pathname === base ? 'index.html' : (u.origin + u.pathname).replace(base, '');
  if (!Object.keys(FILES).includes(f)) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), kept = await c.match('./' + f); if (kept && !DEV) return kept;
    try { const r = await fetch(req.url, DEV ? { cache: 'no-cache' } : { cache: 'no-cache', integrity: FILES[f] }); if (r.ok) await c.put('./' + f, r.clone()); return r; } catch (x) { if (kept) return kept; throw x; }
  })());
});
