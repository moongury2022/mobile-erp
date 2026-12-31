const VER = '83bccf42', FILES = { 'index.html': 'sha256-26ja9NWUjmK4kO3jUOPxJKLu+WOfRCKdCP780vx/fCQ=', 'app.css': 'sha256-rUUx1cOgMwU2drPp+L7Be0WY8XtNDv4qwI02VLWaZ1w=', 'lib.js': 'sha256-jTdPRUDSp5LatUKGQ6DOuMpdlWL5PsZVMs7ONBLbW1Q=', 'secure.js': 'sha256-h1ArwnMf+3UZIqZDVxH+6rj17BMBXwQ4OfgLz3Swngo=', 'app.js': 'sha256-YNf0L9vfB4OJTyPsMGJPjU132+giXR9DK6mV2ClPJbU=', 'manifest.json': 'sha256-cGH0ud7otR26yA+A1PFEC6H4UMyfqK5cM7i+GygyfnE=', 'icon-192.png': 'sha256-2hipfl60FwX5C8pXiciZscb2kWUMFgmmBzJcXIGD3nU=', 'icon-512.png': 'sha256-2Ni+zhCCsxYeP1+MZ42jD3FxGWoiyiDwfSR3a5T7+jA=' }, PACKS = {"closing":{"name":"마감 대조","description":"한 작업일씩 골라 대상·제외 건수와 단위별 합계를 봅니다.","roles":["물류","생산","관리자"],"needs":[],"js":"sha256-jq5zD52paiU/5kRtiZ6y7zblfHfP6MhvepMP04W4aDs="},"count":{"name":"구역별 재고 실사","description":"맡은 구역을 따로 세고, 차이가 큰 품목만 다시 셉니다.","roles":["물류","관리자"],"needs":[],"js":"sha256-EJK7Td4GvZPYIIOgFQ7l0BgJQOzj7/Q7SRh0ykx3vlk="},"daybook":{"name":"하루 대조","description":"수집번호와 묶음 내역을 중계 PC로 보내 누락을 찾습니다.","roles":["생산","물류","관리자"],"needs":[],"js":"sha256-vQpHlvS7ciysvNsEhm7JUMEgXg5CRCvDQvw/ZgT2tjA="},"hold":{"name":"작업 조건 고정","description":"작업을 바꾸거나 자정이 될 때까지 조건 수정을 막습니다.","roles":["생산","물류"],"needs":[],"js":"sha256-/JtaXnPettZetW4bickJD2OK3e2uolYdY9MNnj6bTvQ="},"langs":{"name":"쉬운 한국어와 외국어","description":"화면 언어를 고릅니다. 입력한 내용과 ERP 파일은 그대로 둡니다.","roles":["물류","생산","관리자"],"needs":[],"js":"sha256-g+GTG+DFZ/jqwQ5hg0jEezF5YFKCkuhF3wtcL648L9Y=","css":"sha256-u4G0kBP/jVTZAQa1IDap7uLL8vUrDhIzgMS9j8wAnak="},"learn":{"name":"처음 3분","description":"연습 바코드 세 개로 찍기부터 보내기까지 따라 합니다.","roles":["물류","생산","관리자"],"needs":[],"js":"sha256-TIsGWSJjDU9oRfFL5//lWl1FfRjh3e19EaTvBI/x/3M=","css":"sha256-8fwO+T0Ft7DkX6kDxVp8oP/5YdnFNHZkPgKfKjQMMO4="},"lists":{"name":"중계 PC 목록","description":"승인받은 기기에서 품목·거래처·창고와 지시서를 받고 적용한 판을 알립니다.","roles":["물류","생산","관리자"],"needs":[],"js":"sha256-GnSKCvHcZe+iRVbkQZw7HhNIyic3QVawd14OXeAUlD0="},"night":{"name":"어두운 화면","description":"휴대폰이 어두운 테마일 때 눈부심을 줄입니다. 라벨은 흰색으로 인쇄합니다.","roles":["물류","생산","관리자"],"needs":[],"js":"sha256-8s5VT3ksXrokB/4StF+CuLvS8qyaOiEVdtUOs1TsElU=","css":"sha256-cIxGBBVhMtTlxd3VNmR+4fi/1kTfG6XWNHTIQxZGO84="},"orders":{"name":"지시서 대조","description":"입고·출하·작업지시의 품번, LOT와 남은 수량을 찍을 때 확인합니다.","roles":["생산","물류","관리자"],"needs":[],"js":"sha256-ZY23V1mkZtnlSl8H8JicnV6/jNgLzUITt32QKgC3g0U="},"readiness":{"name":"현장 준비","description":"카메라와 남은 공간, 인터넷 없이 쓸 파일을 확인합니다.","roles":["물류","생산","관리자"],"needs":[],"js":"sha256-cHlD5w5TqKhHTCkUnQieGO1N7Ovrne0a/+p4xoSczQc="},"receipt":{"name":"중계 결과와 정정","description":"등록한 PC 서명을 확인해 결과를 받고 실패한 자료를 정정합니다.","roles":["물류","생산","관리자"],"needs":[],"js":"sha256-AqoC15+k4WLf2l+Bk/ON+6dXagxsE7uVTfiRdgOcUQg="},"scanner":{"name":"외장 스캐너","description":"블루투스 스캐너와 산업용 단말기의 글쇠 속도와 끝 문자를 맞춥니다.","roles":["물류","생산"],"needs":[],"js":"sha256-XufUZ9Kekf2mgcS9fh3Q36yNHDaqh56/KSpujqc7n2o="},"sources":{"name":"줄별 합산 근거","description":"합친 줄마다 원래 수집번호와 수량을 봅니다.","roles":["생산","물류","관리자"],"needs":[],"js":"sha256-i8DRvLET/o7l4pIgDJaL9kgMYMv1eNd0Y1I4ScJ9uxg="}};
const CACHE = 'merp-app-' + VER, LIBS = 'merp-lib-v1';
const DEV = location.host === 'localhost:8765'; // serve.ps1로 시험할 때는 고친 파일이 바로 보이게 한다
// 인식 라이브러리: 버전이 고정된 주소라 한 번 받으면 캐시에서 바로 사용
const isLib = u => /^(cdn|fastly)\.jsdelivr\.net$/.test(u.hostname) || (u.hostname === 'storage.googleapis.com' && u.pathname.startsWith('/mediapipe-models/'));

self.addEventListener('install', e => e.waitUntil(navigator.locks.request('mcap-packs', async () => {
  const prefs = await new Promise((ok,fail)=>{
    const r=indexedDB.open('mcap-packs');
    r.onupgradeneeded=()=>r.result.createObjectStore('packs');
    r.onerror=()=>fail(r.error);
    r.onsuccess=()=>{
      const d=r.result, q=d.transaction('packs').objectStore('packs').get(1);
      q.onsuccess=()=>ok(q.result || []);
      q.onerror=()=>fail(q.error);
      d.close();
    };
  });
  const files = {...FILES}, add = id => {
    const m = PACKS[id], key = 'features/'+id;
    if (!m?.js) throw Error(id);
    if (files[key+'.js']) return;
    files[key+'.js'] = m.js;
    if (m.css) files[key+'.css'] = m.css;
    m.needs.forEach(add);
  };
  prefs.forEach(add);
  const got = await Promise.all(Object.entries(files).map(async ([f, integrity]) => {
    const r = await fetch('./'+f,{cache:'reload',integrity:DEV && FILES[f] ? '' : integrity});
    if (!r.ok || (FILES[f] && !usableType(f,r))) throw Error(f);
    return [f,r];
  }));
  const fresh = !await caches.has(CACHE);
  const c = await caches.open(CACHE);
  const saved = await Promise.allSettled(got.map(([f,r]) => c.put('./'+f,r)));
  const failed = saved.find(result => result.status === 'rejected');
  if (failed) {
    // 쓰는 중인 같은 판을 지우지 않고 이번 설치가 만든 사본만 치운다.
    if (fresh) await caches.delete(CACHE);
    throw failed.reason;
  }
  await self.skipWaiting();
})));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('merp-') && k !== CACHE && k !== LIBS) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => {
  if (e.data === 'field-manifest') e.ports[0]?.postMessage({ app: CACHE, libs: LIBS, files: FILES, packs: PACKS });
});
function usableType(name, response) {
  const type = (response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (name === 'index.html') return type === 'text/html';
  if (name === 'app.css') return type === 'text/css';
  return !name.endsWith('.js') || /^(application|text)\/(x-)?(java|ecma)script$/.test(type);
}
async function validFile(response, name) {
  if (!response?.ok || !usableType(name, response)) return false;
  const digest = await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer());
  return FILES[name] === 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(digest)));
}
self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (isLib(u)) {
    e.respondWith(caches.open(LIBS).then(async c => {
      const hit = await c.match(req.url); if (hit && (hit.type !== 'opaque' || req.mode === 'no-cors')) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') {
        // 미리 받기는 응답 직후 저장본을 확인한다. 저장 실패 때도 온라인 인식은 쓸 수 있다.
        try { await c.put(req.url, res.clone()); }
        catch (err) { console.warn('인식 파일을 기기에 저장하지 못했습니다', err.name); }
      }
      return res;
    }));
    return;
  }
  const base = new URL('./', location).href, f = u.origin + u.pathname === base ? 'index.html' : (u.origin + u.pathname).replace(base, '');
  if (!Object.keys(FILES).includes(f)) return;
  e.respondWith((async () => {
    const opt = { ignoreSearch: true };
    let c, repair = false, copies = [];
    try {
      c = await caches.open(CACHE);
      copies = await c.matchAll('./' + f, opt);
    } catch (err) { console.warn('앱 저장소를 읽지 못했습니다', err.name); }
    const kept = DEV ? copies[0] : null;
    if (copies.length && !DEV) {
      for (const copy of copies) {
        try { if (await validFile(copy, f)) return copy; }
        catch (err) { console.warn('앱 파일 사본을 읽지 못했습니다', err.name); }
      }
      // 혼합된 사본은 통신이 끊겨도 다른 판과 함께 실행하지 않는다.
      repair = true;
      try { await c.delete('./' + f, opt); }
      catch (err) { console.warn('손상된 사본을 지우지 못했습니다', err.name); }
    }
    let r;
    try { r = await fetch(req.url, DEV ? { cache: 'no-cache' } : { cache: 'no-cache', integrity: FILES[f] }); }
    catch (err) { if (kept) return kept; throw err; }
    if (r.ok && !DEV && !usableType(f,r)) throw Error(f);
    if (c && r.ok) {
      // 손상 파일을 지운 주소는 아직 사용 중일 수 있다.
      const key = './' + f + (repair ? '?' + crypto.randomUUID() : '');
      try { await c.put(key, r.clone()); }
      catch (err) { console.warn('앱 파일을 기기에 저장하지 못했습니다', err.name); }
    }
    return r;
  })());
});
