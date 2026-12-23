'use strict';
/* ERP 현장입력: 현장에서 바코드·사진으로 모으고, ERP 화면의 열 순서대로 내보낸다.
   재고·원장은 ERP가 관리한다. 이 앱은 '아직 ERP에 넣지 않은 자료'만 다룬다. */

// ================= 업무 정의 =================
const HF = { date: '일자', wo: '작업지시번호', wc: '워크센터', proc: '공정', worker: '작업자', partner: '거래처', wh: '창고', loc: '위치', toWh: '도착 창고', toLoc: '도착 위치', ref: '참조번호 (수주·P/O 등)' };
const HLIST = { wh: 'wh', toWh: 'wh', loc: 'loc', toLoc: 'loc', partner: 'partner', wc: 'wc', proc: 'proc', worker: 'worker' };
const LISTS = { wh: '창고', loc: '위치', partner: '거래처', wc: '워크센터', proc: '공정', worker: '작업자' };
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${d}</svg>`;
const TASKS = {
  prod: { l: '생산실적', q: '양품 수량', bad: 1, head: ['date', 'wo', 'wc', 'proc', 'worker'], need: ['wo'], ic: svg('<path d="M3 21V10l6 4V10l6 4V4h6v17z"/>') },
  matin: { l: '자재입고', q: '입고 수량', head: ['date', 'partner', 'wh', 'loc', 'ref'], need: ['partner', 'wh'], ic: svg('<path d="M12 4v12M6 10l6 6 6-6M4 20h16"/>') },
  matout: { l: '자재투입', q: '투입 수량', head: ['date', 'wo', 'wh', 'loc'], need: ['wh'], ic: svg('<path d="M4 12h12M10 6l6 6-6 6M20 4v16"/>') },
  ship: { l: '제품출고', q: '출고 수량', head: ['date', 'partner', 'wh', 'ref'], need: ['partner', 'wh'], ic: svg('<path d="M1 5h14v11H1zM15 9h4l3 3v4h-7"/><circle cx="5.5" cy="18.5" r="2"/><circle cx="18" cy="18.5" r="2"/>') },
  move: { l: '창고이동', q: '이동 수량', head: ['date', 'wh', 'loc', 'toWh', 'toLoc'], need: ['wh', 'toWh'], ic: svg('<path d="M4 8h14l-4-4M20 16H6l4 4"/>') },
  count: { l: '재고실사', q: '실제 수량', zero: 1, head: ['date', 'wh', 'loc'], need: ['wh'], ic: svg('<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h3"/>') }
};
// 내보낼 수 있는 항목
const FIELDS = {
  date: '일자', name: '품명', code: '품번', spec: '규격', unit: '단위', type: '품목자산분류', qty: '수량(양품)', bad: '불량수량', total: '생산수량(양품+불량)', lot: 'LOT 번호',
  wh: '창고', loc: '위치', toWh: '도착 창고', toLoc: '도착 위치', partner: '거래처', wo: '작업지시번호', wc: '워크센터', proc: '공정', worker: '작업자', ref: '참조번호', memo: '메모', raw: '스캔한 코드', no: '수집번호', time: '수집시각', fix: '고정값', blank: '(빈 열)'
};
// 자동입력 자료에서 각 칸의 쓰임: h 머리(화면 위쪽 한 번) / r 표(줄마다 입력) / c 확인(ERP가 채운 값과 비교만)
const ROLES = { h: '머리', r: '표', c: '확인' };
const HEADF = { prod: ['date'], matin: ['date', 'partner'], matout: ['date', 'wo'], ship: ['date', 'partner'], move: ['date', 'wh', 'toWh'], count: ['date', 'wh'] };
const FTYPE = { date: 'date', qty: 'number', bad: 'number', total: 'number', code: 'lookup', partner: 'lookup', wh: 'lookup', toWh: 'lookup', loc: 'lookup', toLoc: 'lookup', wc: 'lookup', proc: 'lookup', worker: 'lookup', wo: 'lookup', fix: 'fixed', blank: 'skip' };
const defRole = (t, f) => HEADF[t].includes(f) ? 'h' : ['name', 'spec', 'unit', 'type'].includes(f) ? 'c' : 'r';
const DEFMAP = {
  prod: [['작업일', 'date'], ['작업지시번호', 'wo'], ['워크센터', 'wc'], ['제품명', 'name'], ['제품번호', 'code'], ['규격', 'spec'], ['공정', 'proc'], ['생산수량', 'total'], ['양품수량', 'qty'], ['불량수량', 'bad'], ['대표작업자', 'worker'], ['LotNo', 'lot'], ['특이사항', 'memo']],
  matin: [['입고일', 'date'], ['거래처', 'partner'], ['자재명', 'name'], ['자재번호', 'code'], ['규격', 'spec'], ['단위', 'unit'], ['수량', 'qty'], ['창고', 'wh'], ['LotNo', 'lot'], ['비고', 'memo']],
  matout: [['투입일', 'date'], ['작업지시번호', 'wo'], ['자재명', 'name'], ['자재번호', 'code'], ['규격', 'spec'], ['단위', 'unit'], ['투입수량', 'qty'], ['LotNo', 'lot'], ['출고창고', 'wh'], ['비고', 'memo']],
  ship: [['출고일', 'date'], ['거래처', 'partner'], ['품명', 'name'], ['품번', 'code'], ['규격', 'spec'], ['단위', 'unit'], ['수량', 'qty'], ['창고', 'wh'], ['Lot No.', 'lot'], ['P/O No.', 'ref'], ['특이사항', 'memo']],
  move: [['이동일', 'date'], ['품명', 'name'], ['품번', 'code'], ['규격', 'spec'], ['단위', 'unit'], ['수량', 'qty'], ['출고창고', 'wh'], ['도착창고', 'toWh'], ['LotNo', 'lot'], ['비고', 'memo']],
  count: [['실사일', 'date'], ['창고', 'wh'], ['위치', 'loc'], ['품명', 'name'], ['품번', 'code'], ['규격', 'spec'], ['단위', 'unit'], ['LotNo', 'lot'], ['실사수량', 'qty'], ['비고', 'memo']]
};
const mapOf = t => (S.maps[t] || DEFMAP[t]).map(([label, field, role, fix]) => [label, field, role || defRole(t, field), fix || '']);

// ================= 저장소 =================
const KEY = 'mcap-v1';
// did: 기기마다 다른 번호. 여러 명이 써도 수집번호·전송번호가 겹치지 않게 앞에 붙인다
const newDid = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => '23456789ABCDEFGHJKMNPQRSTUVWXYZ'[x % 31]).join('');
// codes: 목록 이름의 ERP 번호, tmp: 현장에서 처음 적어 아직 ERP 이름과 맞는지 확인하지 않은 값, seq: 날짜별 일련번호
const blank = () => ({ did: newDid(), device: '', items: [], lists: { wh: [], loc: [], partner: [], wc: [], proc: [], worker: [] }, codes: {}, tmp: {}, seq: {}, recs: [], batches: [], maps: {}, screens: {}, head: {}, last: 'prod', opt: { plus: false } });
let S;
function loadState() {
  try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) { const b = blank(); return { ...b, ...d, lists: { ...b.lists, ...d.lists }, opt: { ...b.opt, ...d.opt } }; } } catch (e) {}
  const n = blank();
  try { // 이전 버전에서 직접 등록한 품목·창고·거래처는 이어받는다 (샘플은 제외)
    const o = JSON.parse(localStorage.getItem('mlog-v1'));
    if (o) {
      n.items = (o.items || []).filter(i => !/^880123400/.test(i.barcode || '')).map(i => ({ id: i.id, name: i.name, code: i.code || '', spec: i.spec || '', unit: i.unit || '', type: '', lot: false, barcodes: i.barcode ? [i.barcode] : [] }));
      if (n.items.length) { n.lists.wh = (o.warehouses || []).map(w => w.name); n.lists.partner = (o.partners || []).map(p => p.name); }
    }
  } catch (e) {}
  return n;
}
S = loadState();
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { alert('저장 공간이 부족합니다. ERP 전송이 끝난 자료를 정리해 주세요.'); return false; } }

// 사진과 학습 자료는 용량이 커서 IndexedDB에 둔다
let _db;
const db = () => _db || (_db = new Promise((res, rej) => { const r = indexedDB.open('mcap', 1); r.onupgradeneeded = () => { r.result.createObjectStore('photos'); r.result.createObjectStore('refs', { keyPath: 'id' }); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }));
const idb = async (store, mode, fn) => { const d = await db(); return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onerror = () => rej(t.error); }); };
let REFS = []; // {id,itemId,vec,thumb}
const refsOf = id => REFS.filter(r => r.itemId === id);
const loadRefs = async () => { REFS = await idb('refs', 'readonly', s => s.getAll()).catch(() => []) || []; };

// ================= 유틸 =================
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); return isFinite(n) ? Math.round(n * 1e4) / 1e4 : 0; };
const qf = n => num(n).toLocaleString('ko-KR', { maximumFractionDigits: 4 });
const pad = (n, w = 2) => String(n).padStart(w, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const hm = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const I = id => S.items.find(i => i.id === id);
const empty = m => `<div class="empty">${m}</div>`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const byName = (a, b) => a.name.localeCompare(b.name, 'ko', { numeric: true });
let toastT;
function toast(m, ms = 2200) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), ms); }
let actx;
function beep(ok = true) {
  try { actx = actx || new AudioContext(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = ok ? 1400 : 380; g.gain.value = .12; o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + (ok ? .08 : .25)); } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(ok ? 60 : [80, 60, 80]);
}

// ================= 겹치는 화면 관리 (안드로이드 '뒤로'로 하나씩 닫힘) =================
const layers = []; let spare = 0, flushing = false;
function pushLayer(L) { layers.push(L); L.z = 20 + layers.length; if (spare > 0) spare--; else history.pushState({ l: 1 }, ''); return L; }
function dropLayer(L) { const i = layers.indexOf(L); if (i < 0) return; layers.splice(i, 1); spare++; L.hide(); }
const topLayer = () => layers[layers.length - 1];
window.addEventListener('popstate', () => {
  if (flushing) { flushing = false; return; }
  if (layers.length) return layers.pop().hide();
  if (spare > 0) { spare--; if (spare > 0) { const n = spare; spare = 0; flushing = true; history.go(-n); } }
});
function openSheet(title, draw, onClose) {
  const el = document.createElement('div'); el.className = 'sheet';
  el.innerHTML = '<div class="bg"></div><div class="panel"><div class="sh"><h2></h2><button aria-label="닫기">✕</button></div><div class="body"></div></div>';
  const L = pushLayer({ hide() { el.classList.remove('open'); setTimeout(() => el.remove(), 230); if (onClose) onClose(); } });
  el.style.zIndex = L.z; $('#layers').append(el);
  const sh = { el, body: $('.body', el), close: () => dropLayer(L), title: t => { $('h2', el).textContent = t; }, draw(fn = draw) { fn(sh.body, sh); } };
  sh.title(title); $('.bg', el).onclick = $('.sh button', el).onclick = sh.close;
  sh.draw(); el.offsetWidth; el.classList.add('open');
  return sh;
}

// ================= 작업 조건(한 번 정하면 계속 적용) =================
function headOf(task) {
  const h = S.head[task]; if (!h) return { date: today() };
  return h._set === today() ? h : { ...h, date: today() }; // 날짜는 하루가 지나면 오늘로 돌아간다
}
const cleanHead = (task, h) => Object.fromEntries(TASKS[task].head.map(k => [k, h[k] || '']));
const headText = (h, task) => TASKS[task].head.map(k => k === 'date' ? (h.date || '').slice(5).replace('-', '/') : h[k]).filter(Boolean).join(' · ');
function remember(h) { for (const [k, l] of Object.entries(HLIST)) if (h[k] && !S.lists[l].includes(h[k])) { S.lists[l].push(h[k]); (S.tmp[l] = S.tmp[l] || []).push(h[k]); } }
const headInput = (task, k, v) => {
  if (k === 'date') return `<label class="f">일자<input type="date" data-h="date" value="${esc(v || today())}"></label>`;
  const need = TASKS[task].need.includes(k) ? ' *' : '', l = HLIST[k], scan = k === 'wo' || k === 'ref' || k === 'loc';
  return `<div class="f">${HF[k]}${need}<div class="pick"><input data-h="${k}" value="${esc(v || '')}" ${l ? `list="dl-${l}"` : ''} autocomplete="off">${scan ? `<button type="button" data-hscan="${k}" aria-label="스캔">📷</button>` : ''}</div></div>`;
};
const dataLists = () => Object.keys(LISTS).map(l => `<datalist id="dl-${l}">${S.lists[l].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`).join('');
function bindHeadScan(b) { $$('[data-hscan]', b).forEach(x => x.onclick = async () => { const c = await scanOnce(HF[x.dataset.hscan] + ' 스캔', x => !resolveCode(S.items, x).item); if (c) $(`[data-h="${x.dataset.hscan}"]`, b).value = c.trim(); }); }
const readHead = b => Object.fromEntries($$('[data-h]', b).map(i => [i.dataset.h, i.value.trim()]));
function headSheet(task, next) {
  openSheet(`${TASKS[task].l} 작업 조건`, (b, sh) => {
    const h = headOf(task);
    b.innerHTML = `<p class="note" style="margin:0 2px 12px">한 번 정하면 다음 스캔부터 계속 적용됩니다. 모르는 칸은 비워 두고 나중에 채워도 됩니다.</p>${TASKS[task].head.map(k => headInput(task, k, h[k])).join('')}${dataLists()}
      <div class="btns"><button class="btn primary" id="h-ok">${next ? '저장하고 스캔 시작' : '저장'}</button></div>`;
    bindHeadScan(b);
    $('#h-ok', b).onclick = () => { const n = readHead(b); remember(n); S.head[task] = { ...n, _set: today() }; save(); sh.close(); render(); camHeadText(); if (next) next(); };
  });
}
function startTask(task) { S.last = task; save(); if (!S.head[task]) headSheet(task, () => collect(task)); else collect(task); }

// ================= 카메라 =================
const LIB = {
  bar: 'https://cdn.jsdelivr.net/npm/barcode-detector@3.2.6/dist/iife/ponyfill.js', barSri: 'sha256-PjMnuFjBw7RXuzDJyLbJJ2R9NNyfFeu/NqdJ85lbKWw=',
  vis: 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0', model: 'https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite',
  qr: 'https://cdn.jsdelivr.net/npm/zxing-wasm@3.1.9/dist/iife/writer/index.js'
};
const loadScript = (src, sri) => new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; if (sri) s.integrity = sri; s.onload = res; s.onerror = () => rej(new Error('인식 기능을 내려받지 못했습니다. 인터넷 연결을 확인하세요')); document.head.append(s); });
let detP = null, embP = null;
function detector() {
  return detP || (detP = (async () => {
    try { if ('BarcodeDetector' in window) { const f = (await BarcodeDetector.getSupportedFormats()).filter(x => x !== 'unknown'); if (f.length) return new BarcodeDetector({ formats: f }); } } catch (e) {}
    if (!window.BarcodeDetectionAPI) await loadScript(LIB.bar, LIB.barSri);
    return new BarcodeDetectionAPI.BarcodeDetector({ formats: ['code_128', 'code_39', 'code_93', 'codabar', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'qr_code', 'data_matrix', 'pdf417', 'aztec'] });
  })().catch(e => { detP = null; throw e; }));
}
function embedder() {
  return embP || (embP = (async () => {
    const m = await import(LIB.vis + '/vision_bundle.mjs'), fs = await m.FilesetResolver.forVisionTasks(LIB.vis + '/wasm');
    return m.ImageEmbedder.createFromOptions(fs, { baseOptions: { modelAssetPath: LIB.model, delegate: 'CPU' }, runningMode: 'IMAGE', l2Normalize: true });
  })().catch(e => { embP = null; throw new Error('사진 인식 기능을 불러오지 못했습니다. 처음 한 번은 인터넷 연결이 필요합니다'); }));
}
const Cam = { cfgs: [], stream: null, run: 0, torch: false, zoom: 1 };
const camTop = () => Cam.cfgs[Cam.cfgs.length - 1];
const camMsg = m => { $('#cam-msg').textContent = m; };
function camPaint() {
  const c = camTop(), el = $('#cam'); el.hidden = !c; if (!c) return;
  el.style.zIndex = c.layer.z; el.classList.toggle('photo', c.mode === 'photo');
  $('#cam-title').textContent = c.title; $('#cam-mode').hidden = !c.collect;
  $$('#cam-mode button').forEach(b => b.classList.toggle('on', b.dataset.k === c.mode));
  $('#cam-search').hidden = !c.collect; $('#cam-plus').hidden = !c.collect || c.mode === 'photo' || !!TASKS[c.collect].bad;
  $('#cam-plus').textContent = S.opt.plus ? '⚡ 1개씩 켜짐' : '⚡ 1개씩'; $('#cam-plus').classList.toggle('on', S.opt.plus);
  camHeadText();
  if (Cam.stream) camMsg(c.mode === 'photo' ? '자재·제품이 네모 안에 꽉 차게 찍어 주세요' : c.hint || '바코드를 네모 안에 맞춰 주세요');
}
function camHeadText() { const c = camTop(); if (!c) return; const e = $('#cam-head'); e.hidden = !c.collect; if (c.collect) e.textContent = (headText(headOf(c.collect), c.collect) || '작업 조건 없음') + ' ✎'; }
function openCam(cfg) {
  cfg = { mode: 'bar', recent: new Map(), buf: null, ...cfg }; Cam.cfgs.push(cfg);
  cfg.layer = pushLayer({ hide() { Cam.cfgs = Cam.cfgs.filter(x => x !== cfg); if (!Cam.cfgs.length) stopCam(); camPaint(); if (cfg.onClose) cfg.onClose(); render(); } });
  cfg.close = () => dropLayer(cfg.layer);
  $('#cam-code').value = ''; camPaint();
  if (!Cam.stream) startCam();
  return cfg;
}
async function startCam() {
  const run = ++Cam.run; camMsg('카메라를 켜는 중…');
  try {
    if (!navigator.mediaDevices) throw 0;
    const st = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    if (run !== Cam.run || !camTop()) return st.getTracks().forEach(t => t.stop());
    Cam.stream = st; const v = $('#cam-v'); v.srcObject = st; await v.play();
    const tr = st.getVideoTracks()[0], cap = tr.getCapabilities ? tr.getCapabilities() : {};
    if (cap.focusMode && cap.focusMode.includes('continuous')) tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    $('#cam-torch').hidden = !cap.torch; $('#cam-zoom').hidden = !(cap.zoom && cap.zoom.max >= 2);
    Cam.torch = false; Cam.zoom = 1; $('#cam-zoom').textContent = '1×';
    $('#cam-torch').onclick = () => { Cam.torch = !Cam.torch; tr.applyConstraints({ advanced: [{ torch: Cam.torch }] }).catch(() => {}); };
    $('#cam-zoom').onclick = () => { Cam.zoom = Cam.zoom === 1 ? 2 : 1; $('#cam-zoom').textContent = Cam.zoom + '×'; tr.applyConstraints({ advanced: [{ zoom: Cam.zoom }] }).catch(() => {}); };
    camPaint();
  } catch (e) { if (run === Cam.run) camMsg('카메라를 쓸 수 없습니다. 권한을 허용하거나, 아래에서 코드 입력·사진 파일을 이용하세요'); return; }
  let det; try { det = await detector(); } catch (e) { return camMsg(e.message); }
  while (run === Cam.run && Cam.stream) {
    const c = camTop(), v = $('#cam-v');
    if (c && topLayer() === c.layer && c.mode === 'bar' && v.readyState >= 2) {
      try { const r = await det.detect(v); if (camTop() === c && topLayer() === c.layer) camSeen(r.map(x => x.rawValue).filter(x => x && (!c.accept || c.accept(x))), c); } catch (e) {}
    }
    for (const x of Cam.cfgs) if (topLayer() !== x.layer) x.recent.forEach((t, k) => x.recent.set(k, Date.now())); // 입력창이 떠 있는 동안엔 같은 코드로 다시 뜨지 않게
    await sleep(110);
  }
}
function stopCam() { Cam.run++; if (Cam.stream) Cam.stream.getTracks().forEach(t => t.stop()); Cam.stream = null; $('#cam-v').srcObject = null; }
// 라벨에 바코드가 여러 개(품목·LOT)일 수 있어 0.3초 동안 함께 모은다. 이미 읽은 코드는 화면에서 벗어났다 와야 다시 읽는다
function camSeen(codes, c) {
  const now = Date.now(), old = codes.filter(x => now - (c.recent.get(x) || 0) < 1200), fresh = codes.filter(x => !old.includes(x));
  old.forEach(x => c.recent.set(x, now));
  if (c.buf) fresh.forEach(x => c.buf.codes.add(x));
  else if (fresh.length) {
    if (old.length && !fresh.some(x => resolveCode(S.items, x).item)) return fresh.forEach(x => c.recent.set(x, now)); // 방금 처리한 라벨의 나머지 코드
    c.buf = { t: now, codes: new Set(fresh) };
  }
  if (c.buf && now - c.buf.t >= 300) { const l = [...c.buf.codes]; c.buf = null; camFire(l, c); }
}
function camFire(codes, c) {
  const code = codes.find(x => resolveCode(S.items, x).item) || codes[0], now = Date.now();
  codes.forEach(x => c.recent.set(x, now));
  $('#cam').classList.add('hit'); setTimeout(() => $('#cam').classList.remove('hit'), 250);
  c.onCode(code, codes.filter(x => x !== code));
}
function scanOnce(title, accept) { return new Promise(res => { let got = null; const c = openCam({ title, accept, onCode: x => { beep(); got = x; c.close(); }, onClose: () => res(got) }); }); }
// 화면(또는 사진 파일)에서 인식용 네모 부분과 증빙용 전체 사진을 만든다
async function shotFrom(src, w, h, crop) {
  const cv = (sw, sh) => { const c = document.createElement('canvas'); c.width = sw; c.height = sh; return c; };
  const a = cv(320, 320); a.getContext('2d').drawImage(src, crop.x, crop.y, crop.s, crop.s, 0, 0, 320, 320);
  const k = Math.min(1, 1024 / Math.max(w, h)), f = cv(Math.round(w * k), Math.round(h * k)); f.getContext('2d').drawImage(src, 0, 0, f.width, f.height);
  return { crop: a, thumb: (() => { const t = cv(160, 160); t.getContext('2d').drawImage(a, 0, 0, 160, 160); return t.toDataURL('image/jpeg', .75); })(), blob: await new Promise(r => f.toBlob(r, 'image/jpeg', .72)) };
}
function shotFromVideo() {
  const v = $('#cam-v'); if (!Cam.stream || v.readyState < 2) return null;
  const w = v.videoWidth, h = v.videoHeight, vr = v.getBoundingClientRect(), fr = $('#cam-frame').getBoundingClientRect(), k = Math.max(vr.width / w, vr.height / h);
  const s = Math.min(fr.width / k, w, h), cx = w / 2 + (fr.left + fr.width / 2 - vr.left - vr.width / 2) / k, cy = h / 2 + (fr.top + fr.height / 2 - vr.top - vr.height / 2) / k;
  return shotFrom(v, w, h, { s, x: Math.max(0, Math.min(w - s, cx - s / 2)), y: Math.max(0, Math.min(h - s, cy - s / 2)) });
}
async function shotFromFile(file) { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(b.width, b.height); return { ...await shotFrom(b, b.width, b.height, { s, x: (b.width - s) / 2, y: (b.height - s) / 2 }), bmp: b }; }
const askFile = (accept, multiple, capture) => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = !!multiple; if (capture) i.setAttribute('capture', 'environment'); i.onchange = () => res([...i.files]); i.oncancel = () => res([]); i.click(); });

$('#cam-mode').onclick = e => { const b = e.target.closest('button'); if (b) { camTop().mode = b.dataset.k; camPaint(); if (b.dataset.k === 'photo') embedder().catch(e => camMsg(e.message)); } };
$('#cam-ok').onclick = () => { const v = $('#cam-code').value.trim(); if (v) { $('#cam-code').value = ''; $('#cam-code').blur(); camTop().onCode(v, []); } };
$('#cam-code').onkeydown = e => { if (e.key === 'Enter') $('#cam-ok').onclick(); };
$('#cam-plus').onclick = () => { S.opt.plus = !S.opt.plus; save(); camPaint(); toast(S.opt.plus ? '스캔할 때마다 1개씩 더합니다' : '스캔할 때마다 수량을 입력합니다'); };
$('#cam-search').onclick = () => { const c = camTop(); pickItem('품목 선택', it => entrySheet({ task: c.collect, itemId: it.id, via: 'manual' })); };
$('#cam-shot').onclick = async () => { const c = camTop(), s = await shotFromVideo(); if (!s) return toast('카메라가 준비되지 않았습니다'); beep(); c.onPhoto(s); };
$('#cam-file').onclick = async () => {
  const c = camTop(), [file] = await askFile('image/*'); if (!file) return;
  try { await camFile(c, file); } catch (e) { toast('사진을 읽지 못했습니다: ' + e.message); }
};
async function camFile(c, file) {
  const s = await shotFromFile(file);
  if (c.mode === 'photo') return c.onPhoto(s);
  const r = (await (await detector()).detect(s.bmp)).map(x => x.rawValue).filter(Boolean);
  if (!r.length) { beep(false); return toast('사진에서 바코드를 찾지 못했습니다'); }
  camFire(r, c);
}
// PDA·블루투스 스캐너: 글자를 빠르게 치고 Enter를 보내는 방식
let kb = '', kbT = 0;
document.addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || e.ctrlKey || e.altKey || e.metaKey) return;
  const now = Date.now(); if (now - kbT > 120) kb = ''; kbT = now;
  if (e.key === 'Enter') { const c = camTop(); if (kb.length >= 3) { e.preventDefault(); if (c && topLayer() === c.layer) c.onCode(kb, []); else if (!layers.length) onScan(S.last, kb, []); } kb = ''; }
  else if (e.key.length === 1) kb += e.key;
});

// ================= 사진 인식 =================
async function embed(canvas) { const r = (await embedder()).embed(canvas); return Float32Array.from(r.embeddings[0].floatEmbedding); }
function rank(vec) {
  const best = new Map();
  for (const r of REFS) { if (!I(r.itemId)) continue; let s = 0; for (let i = 0; i < vec.length; i++) s += vec[i] * r.vec[i]; const b = best.get(r.itemId); if (!b || s > b.sim) best.set(r.itemId, { itemId: r.itemId, sim: s, thumb: r.thumb }); }
  return [...best.values()].sort((a, b) => b.sim - a.sim).slice(0, 4);
}
const MAXREF = 12;
async function addRef(itemId, vec, thumb) {
  const mine = refsOf(itemId); if (mine.length >= MAXREF) return false;
  const r = { id: uid(), itemId, vec, thumb }; await idb('refs', 'readwrite', s => s.put(r)); REFS.push(r); return true;
}
async function delRef(id) { await idb('refs', 'readwrite', s => s.delete(id)); REFS = REFS.filter(r => r.id !== id); }
function photoSheet(task, shot) {
  let vec = null, cands = null, err = '';
  const sh = openSheet('사진으로 품목 찾기', (b, sh) => {
    const trained = new Set(REFS.map(r => r.itemId)).size;
    const lv = (c, i) => { const gap = c.sim - (cands[i + 1]?.sim ?? 0); return i === 0 && c.sim > .8 && gap > .08 ? '매우 비슷함' : c.sim > .6 ? '비슷함' : '불확실'; };
    b.innerHTML = `<img class="shot" src="${shot.thumb}" alt="">
      ${err ? `<div class="warnbox">${esc(err)}</div>` : !cands ? empty('사진을 살펴보는 중…<br>처음 한 번은 인식 기능(약 18MB)을 내려받습니다') : cands.length ? `<p class="lbl" style="margin-bottom:8px">맞는 품목을 눌러 주세요 (사진을 등록한 ${trained}개 품목 중에서 찾음)</p>${cands[0].sim < .55 ? '<div class="warnbox">확실한 후보가 없습니다. 아래에 없으면 다른 품목 선택을 눌러 주세요.</div>' : ''}${cands.map((c, i) => `<button class="cand ${i ? '' : 'top'}" data-c="${c.itemId}"><img src="${c.thumb}" alt=""><span class="main"><b>${esc(I(c.itemId).name)}</b><small>${esc([I(c.itemId).code, I(c.itemId).spec].filter(Boolean).join(' · '))}</small></span><span class="amt"><small style="font-size:13px">${lv(c, i)}</small><small>${Math.round(Math.max(0, c.sim) * 100)}%</small></span></button>`).join('')}` : '<div class="warnbox">아직 사진을 등록한 품목이 없습니다. 아래에서 품목을 고르면 이 사진을 기억해 두고, 다음부터 후보로 보여 줍니다.</div>'}
      <label class="chk"><input type="checkbox" id="ph-learn" checked>고른 품목의 사진으로 기억하기</label>
      <div class="btns"><button class="btn ${cands && !cands.length ? 'primary' : ''}" id="ph-other">🔎 다른 품목 선택</button><button class="btn" id="ph-none">품목 미확인으로 저장</button></div>`;
    const choose = async id => {
      const learn = $('#ph-learn', b).checked && vec; sh.close();
      if (learn) await addRef(id, vec, shot.thumb).catch(() => {});
      entrySheet({ task, itemId: id, via: 'photo', blob: shot.blob });
    };
    $$('[data-c]', b).forEach(x => x.onclick = () => choose(x.dataset.c));
    $('#ph-other', b).onclick = () => pickItem('품목 선택', it => choose(it.id));
    $('#ph-none', b).onclick = () => { sh.close(); entrySheet({ task, itemId: '', via: 'photo', blob: shot.blob }); };
  });
  embed(shot.crop).then(v => { vec = v; cands = rank(v); }).catch(e => { err = e.message; cands = []; }).finally(() => { if (sh.el.isConnected) sh.draw(); });
  return sh;
}

// ================= 수집 =================
function collect(task) {
  openCam({ title: TASKS[task].l, collect: task, onCode: (c, extra) => onScan(task, c, extra), onPhoto: s => photoSheet(task, s) });
}
// 일련번호는 따로 센다. 끝난 자료를 지우거나 기기 날짜가 뒤로 가도 같은 번호를 다시 쓰지 않는다
const seqNo = (kind, prefix, w) => { const d = today().slice(2).replace(/-/g, ''); if (!(S.seq.d >= d)) S.seq = { d }; S.seq[kind] = (S.seq[kind] || 0) + 1; return `${S.did}-${S.seq.d}-${prefix}${pad(S.seq[kind], w)}`; };
const nextNo = () => seqNo('r', '', 3), nextBatchNo = () => seqNo('b', 'B', 2);
const shortNo = n => String(n || '').replace(/^[2-9A-Z]{5}-/, '');
function onScan(task, code, extra) {
  const r = resolveCode(S.items, code);
  if (!r.item) { beep(false); return unknownSheet(task, code, r); }
  beep();
  if (S.opt.plus && !TASKS[task].bad) return plusOne(task, r, code);
  entrySheet({ task, itemId: r.item.id, qty: r.qty || '', lot: r.lot, raw: code, via: 'bar', extra });
}
function plusOne(task, r, code) {
  const h = cleanHead(task, headOf(task)), k = JSON.stringify(h);
  let rec = S.recs.find(x => x.status === 'new' && x.task === task && x.itemId === r.item.id && (x.lot || '') === (r.lot || '') && JSON.stringify(x.h) === k);
  if (rec) { rec.qty = num(rec.qty + (r.qty || 1)); rec.ts = Date.now(); }
  else S.recs.push(rec = { id: uid(), no: nextNo(), ts: Date.now(), task, itemId: r.item.id, raw: code, qty: r.qty || 1, bad: 0, lot: r.lot || '', memo: '', h, via: 'bar', status: 'new', photo: false });
  save(); camMsg(`${r.item.name}  +${r.qty || 1}  →  ${qf(rec.qty)}${r.item.unit || ''}`); toast(`✔ ${r.item.name} ${qf(rec.qty)}${r.item.unit || ''}`);
}
function unknownSheet(task, code, r) {
  let key = r.key;
  const parts = r.tokens.length > 1 ? [...new Set([...r.tokens, code])] : [];
  const shotP = camTop() && Cam.stream ? shotFromVideo() : null;
  openSheet('등록되지 않은 코드', (b, sh) => {
    b.innerHTML = `<div class="box" style="margin-bottom:12px"><p class="lbl">읽은 코드</p><b style="word-break:break-all;font-size:17px">${esc(code)}</b></div>
      ${parts.length ? `<p class="lbl">이 코드에서 <b>품목</b>을 뜻하는 부분을 고르세요</p><div class="chips" style="flex-wrap:wrap;margin-top:6px">${parts.map(p => `<button data-p="${esc(p)}" class="${p === key ? 'on' : ''}">${esc(p === code ? '전체' : p)}</button>`).join('')}</div>` : ''}
      <div class="btns"><button class="btn primary" id="u-link">품목에 연결하기</button></div>
      <p class="note" style="margin-bottom:12px">한 번 연결하면 다음부터 이 바코드를 바로 알아봅니다.</p>
      <div class="btns"><button class="btn" id="u-none">품목 미확인으로 저장</button></div>
      <p class="note">급하면 수량과 사진만 남기고, 품목은 사무실에서 고를 수 있습니다.</p>`;
    $$('[data-p]', b).forEach(x => x.onclick = () => { key = x.dataset.p; sh.draw(); });
    $('#u-link', b).onclick = () => pickItem(`'${key.length > 18 ? key.slice(0, 18) + '…' : key}' 연결할 품목`, it => {
      it.barcodes = [...new Set([...(it.barcodes || []), key])]; save(); sh.close(); toast(`${it.name}에 연결했습니다`);
      entrySheet({ task, itemId: it.id, qty: r.qty || '', lot: r.lot, raw: code, via: 'bar' });
    }, { create: true });
    $('#u-none', b).onclick = async () => { const s = await shotP; sh.close(); entrySheet({ task, itemId: '', qty: r.qty || '', lot: r.lot, raw: code, via: 'bar', blob: s && s.blob }); };
  });
}
function pickItem(title, cb, opt = {}) {
  openSheet(title, (b, sh) => {
    b.innerHTML = `<div class="bar"><input type="search" id="pk-q" placeholder="품명·품번·규격" autocomplete="off"></div><div class="list" id="pk-l"></div>${opt.create ? '<div class="btns"><button class="btn" id="pk-new">+ 새 품목으로 등록</button></div>' : ''}`;
    const recent = [...new Set(S.recs.slice(-40).reverse().map(r => r.itemId))];
    const draw = () => {
      const q = $('#pk-q', b).value.trim().toLowerCase().split(/\s+/).filter(Boolean);
      const l = S.items.filter(i => { const t = [i.name, i.code, i.spec].join(' ').toLowerCase(); return q.every(w => t.includes(w)); }).sort((x, y) => q.length ? byName(x, y) : ((recent.indexOf(x.id) + 1 || 999) - (recent.indexOf(y.id) + 1 || 999)) || byName(x, y));
      $('#pk-l', b).innerHTML = l.slice(0, 60).map(i => `<button class="row" data-id="${i.id}"><span class="main"><b>${esc(i.name)}</b><small>${esc([i.code, i.spec].filter(Boolean).join(' · '))}</small></span><span class="amt"><small>${esc(i.unit)}</small></span></button>`).join('') || empty(S.items.length ? '검색 결과가 없습니다' : '등록된 품목이 없습니다.<br>품목 메뉴에서 ERP 품목을 먼저 가져오세요.');
    };
    $('#pk-q', b).oninput = draw; draw();
    $('#pk-l', b).onclick = e => { const r = e.target.closest('[data-id]'); if (r) { sh.close(); cb(I(r.dataset.id)); } };
    if (opt.create) $('#pk-new', b).onclick = () => itemEdit(null, it => { sh.close(); cb(it); });
  });
}
// ERP로 나가는 열에 쓰이는 이름 중 아직 확인하지 않은 것 [칸, 목록, 값]
const tmpNames = r => { const used = mapOf(r.task).map(c => c[1]); return Object.entries(HLIST).filter(([k, l]) => r.h[k] && used.includes(k) && (S.tmp[l] || []).includes(r.h[k])).map(([k, l]) => [k, l, r.h[k]]); };
function issues(r) {
  const it = I(r.itemId), T = TASKS[r.task], stop = [], warn = [];
  if (!it) stop.push('품목 미확인');
  if (!(num(r.qty) > 0 || (T.bad && num(r.bad) > 0) || (T.zero && r.qty !== '' && num(r.qty) === 0))) stop.push('수량 없음');
  if (it && it.lot && !r.lot) warn.push('LOT 없음');
  for (const k of T.need) if (!r.h[k]) warn.push(HF[k] + ' 없음');
  if (it && !it.code) warn.push('품번 없음');
  if (num(r.qty) >= 1e7 || num(r.bad) >= 1e7) warn.push('수량이 너무 큼'); // 수량 칸에 바코드가 찍힌 경우
  for (const [k, l] of tmpNames(r)) warn.push(`${HF[k]} 이름 확인`);
  return { stop, warn, all: [...stop, ...warn] };
}
// d: 새 자료(task, itemId, qty, lot, raw, blob …) 또는 기존 자료(rec)
function entrySheet(d) {
  const rec = d.rec, task = rec ? rec.task : d.task, T = TASKS[task], locked = rec && rec.status !== 'new';
  let itemId = rec ? rec.itemId : d.itemId, blob = d.blob || null, h = rec ? { ...rec.h } : cleanHead(task, headOf(task)), photoUrl = '';
  const v = rec || { qty: d.qty || '', bad: '', lot: d.lot || '', memo: '' };
  const cur = { qty: v.qty, bad: v.bad || '', lot: v.lot, memo: v.memo };
  const extra = (d.extra || []).filter(x => !resolveCode(S.items, x).item);
  const sh = openSheet(rec ? `${T.l} ${shortNo(rec.no)}` : T.l, (b, sh) => {
    const it = I(itemId), ref = it && refsOf(it.id)[0];
    b.innerHTML = `${locked ? `<div class="warnbox">이미 전송 묶음에 들어간 자료라 고칠 수 없습니다. 고치려면 ERP 전송 메뉴에서 묶음을 되돌리세요.</div>` : ''}
      <button class="itembox ${it ? '' : 'none'}" id="e-item">${photoUrl || ref ? `<img src="${photoUrl || ref.thumb}" alt="">` : ''}<span class="main"><b>${it ? esc(it.name) : '품목 미확인 — 눌러서 고르기'}</b><small>${it ? esc([it.code, it.spec].filter(Boolean).join(' · ')) : ''}</small>${(rec ? rec.raw : d.raw) ? `<small>코드 ${esc(rec ? rec.raw : d.raw)}</small>` : ''}</span></button>
      <div class="lbl">${T.q}${it && it.unit ? ` (${esc(it.unit)})` : ''}</div>
      <div class="qty"><button type="button" data-d="-1">−</button><input id="e-qty" type="number" inputmode="decimal" value="${esc(cur.qty)}" placeholder="0"><button type="button" data-d="1">+</button></div>
      <div class="quick">${[10, 50, 100, 500].map(n => `<button type="button" data-d="${n}">+${n}</button>`).join('')}<button type="button" data-d="0">지우기</button></div>
      ${T.bad ? `<label class="f">불량 수량<input id="e-bad" type="number" inputmode="decimal" value="${esc(cur.bad)}" placeholder="0"></label>` : ''}
      <div class="f">LOT 번호${it && it.lot ? ' <b class="low">(LOT 관리 품목)</b>' : ''}<div class="pick"><input id="e-lot" value="${esc(cur.lot)}" autocomplete="off" autocapitalize="characters"><button type="button" id="e-lscan" aria-label="LOT 스캔">📷</button></div></div>
      ${extra.length ? `<div class="quick" style="margin-top:-4px">${extra.map(x => `<button type="button" data-lot="${esc(x)}">함께 읽은 코드를 LOT로: ${esc(x)}</button>`).join('')}</div>` : ''}
      <label class="f">메모<input id="e-memo" value="${esc(cur.memo)}"></label>
      ${rec ? `<details style="margin-bottom:10px"><summary class="lbl" style="padding:6px 2px">작업 조건: ${esc(headText(h, task) || '없음')} (눌러서 수정)</summary><div style="padding-top:10px">${T.head.map(k => headInput(task, k, h[k])).join('')}${dataLists()}</div></details>` : `<p class="note" style="margin:0 2px 10px">작업 조건: ${esc(headText(h, task) || '없음')}</p>`}
      ${photoUrl ? `<img class="shot" src="${photoUrl}" alt="첨부 사진">` : ''}
      ${locked ? '' : `<div class="btns"><button class="btn small" id="e-photo">📷 ${photoUrl ? '사진 바꾸기' : '사진 첨부'}</button></div>
      <div class="btns">${rec ? '<button class="btn danger" id="e-del">삭제</button>' : ''}<button class="btn primary" id="e-save">${rec ? '저장' : camTop() ? '저장하고 계속 스캔' : '저장'}</button></div>`}`;
    const f = s => $(s, b), keep = () => { cur.qty = f('#e-qty').value; if (T.bad) cur.bad = f('#e-bad').value; cur.lot = f('#e-lot').value; cur.memo = f('#e-memo').value; if (rec) h = { ...h, ...readHead(b) }; };
    if (locked) { $$('input', b).forEach(x => x.disabled = true); $$('.qty button,.quick button,.pick button', b).forEach(x => x.disabled = true); return; }
    bindHeadScan(b);
    f('#e-qty').onfocus = e => e.target.select();
    $$('[data-d]', b).forEach(x => x.onclick = () => { const n = +x.dataset.d; f('#e-qty').value = n ? Math.max(0, num(num(f('#e-qty').value) + n)) : ''; });
    $$('[data-lot]', b).forEach(x => x.onclick = () => { f('#e-lot').value = x.dataset.lot; });
    f('#e-item').onclick = () => { keep(); pickItem('품목 선택', x => { itemId = x.id; sh.draw(); }); };
    f('#e-lscan').onclick = async () => { const c = await scanOnce('LOT 스캔', x => { const r = resolveCode(S.items, x); return !r.item || !!r.lot; }); if (c) f('#e-lot').value = resolveCode(S.items, c).lot || c; };
    f('#e-photo').onclick = async () => { const [file] = await askFile('image/*', false, true); if (!file) return; keep(); blob = (await shotFromFile(file)).blob; photoUrl = URL.createObjectURL(blob); sh.draw(); };
    f('#e-save').onclick = async () => {
      keep(); const qty = cur.qty === '' ? '' : num(cur.qty), bad = num(cur.bad);
      if (qty < 0 || bad < 0) return toast('수량은 0보다 작을 수 없습니다');
      if (!(qty > 0 || bad > 0 || (T.zero && qty === 0))) { f('#e-qty').focus(); return toast('수량을 입력하세요'); }
      const o = { itemId, qty: qty || 0, bad, lot: cur.lot.trim(), memo: cur.memo.trim(), h: cleanHead(task, h) };
      const id = rec ? rec.id : uid();
      if (blob) { try { await idb('photos', 'readwrite', s => s.put(blob, id)); o.photo = true; } catch (e) { toast('사진은 저장하지 못했습니다'); } }
      remember(o.h);
      if (rec) Object.assign(rec, o); else S.recs.push({ id, no: nextNo(), ts: Date.now(), task, raw: d.raw || '', via: d.via || 'manual', status: 'new', photo: false, ...o });
      if (!save()) return;
      sh.close(); render(); const n = S.recs.filter(r => r.status === 'new' && r.task === task).length;
      toast(rec ? '수정했습니다' : `✔ ${I(itemId)?.name || '품목 미확인'} ${qf(o.qty)} 저장`); camPaint(); if (camTop()?.collect === task) camMsg(`전송 대기 ${n}건 · 다음 바코드를 비춰 주세요`);
      if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    };
    if (rec) f('#e-del').onclick = () => { if (confirm('이 자료를 삭제할까요?')) { S.recs = S.recs.filter(r => r !== rec); idb('photos', 'readwrite', s => s.delete(rec.id)).catch(() => {}); save(); sh.close(); render(); toast('삭제했습니다'); } };
  }, () => { if (photoUrl) URL.revokeObjectURL(photoUrl); });
  if (blob) { photoUrl = URL.createObjectURL(blob); sh.draw(); }
  else if (rec && rec.photo) idb('photos', 'readonly', s => s.get(rec.id)).then(p => { if (p && sh.el.isConnected) { photoUrl = URL.createObjectURL(p); sh.draw(); } }).catch(() => {});
}

// ================= ERP 전송 =================
function cell(r, f) {
  const it = I(r.itemId) || {};
  switch (f) {
    case 'name': case 'code': case 'spec': case 'unit': case 'type': return it[f] || '';
    case 'qty': return num(r.qty);
    case 'bad': return TASKS[r.task].bad ? num(r.bad) : '';
    case 'total': return num(num(r.qty) + num(r.bad));
    case 'lot': case 'memo': case 'raw': case 'no': return r[f] || '';
    case 'time': return hm(r.ts);
    case 'blank': return '';
    default: return r.h[f] || '';
  }
}
function mergeRecs(recs) { // 같은 품목·LOT·작업 조건끼리 수량을 더한다
  const m = new Map();
  for (const r of recs) {
    const k = JSON.stringify([r.itemId, r.lot, r.h]), x = m.get(k);
    if (!x) m.set(k, { ...r, nos: [r.no] }); else { x.nos.push(r.no); x.qty = num(x.qty + r.qty); x.bad = num(x.bad + r.bad); if (r.memo && !(x.memo || '').split(' / ').includes(r.memo)) x.memo = [x.memo, r.memo].filter(Boolean).join(' / '); }
  }
  return [...m.values()];
}
function tableOf(task, recs, merge) { const m = mapOf(task), rs = merge ? mergeRecs(recs) : recs; return { head: m.map(c => c[0]), rows: rs.map(r => m.map(c => c[1] === 'fix' ? c[3] : cell(r, c[1]))) }; }
const batchRecs = b => b.ids.map(id => S.recs.find(r => r.id === id)).filter(Boolean);
const batchTable = b => b.table || tableOf(b.task, batchRecs(b), b.merge); // 만든 뒤 품목이나 열을 고쳐도 묶음 내용은 바뀌지 않는다

// ---------- 중계 PC 자동입력용 자료 (형식 설명: RELAY.md) ----------
// 한 문서(doc) = ERP 화면에서 '신규 → 입력 → 저장' 한 번. 머리 칸 값이 같은 자료끼리 묶는다.
const clean = v => typeof v === 'number' ? v : String(v ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200d\ufeff]+/g, ' ').replace(/\u00a0/g, ' ').trim();
function buildDocs(no, task, recs, merge) {
  const cols = mapOf(task).map(([label, field, role, fix]) => ({ label: clean(label), field, type: FTYPE[field] || 'text', role, fix }));
  if (!cols.some(c => c.field === 'code')) cols.filter(c => c.field === 'name').forEach(c => { c.role = 'r'; }); // 품번 열이 없으면 품명으로 찾아 넣는다
  const val = (c, r) => clean(c.field === 'fix' ? c.fix : cell(r, c.field)), hc = cols.filter(c => c.role === 'h' && c.field !== 'blank'), rc = cols.filter(c => c.role !== 'h'), g = new Map();
  for (const r of recs) { const k = JSON.stringify(hc.map(c => val(c, r))); g.has(k) ? g.get(k).push(r) : g.set(k, [r]); }
  return [...g.values()].map((rs, n) => {
    const docId = `${no}-${n + 1}`, ls = merge ? mergeRecs(rs) : rs.map(r => ({ ...r, nos: [r.no] })), codes = {}, sum = f => num(rs.reduce((a, r) => a + num(r[f]), 0));
    for (const c of cols) { const l = HLIST[c.field]; if (l) for (const r of rs) { const v = r.h[c.field], x = v && S.codes[l] && S.codes[l][v]; if (x) (codes[c.field] = codes[c.field] || {})[clean(v)] = x; } }
    const ts = rs.map(r => r.ts);
    return {
      docId, task, taskName: TASKS[task].l, screen: S.screens[task] || '',
      head: hc.map(c => ({ label: c.label, field: c.field, type: c.type, value: val(c, rs[0]) })),
      columns: rc.map(c => ({ label: c.label, field: c.field, type: c.type, role: c.role === 'c' ? 'check' : 'input' })),
      rows: ls.map(r => rc.map(c => c.field === 'memo' ? [val(c, r), `[${docId}]`].filter(Boolean).join(' ') : val(c, r))), // 비고에 전송번호를 남겨 ERP에서 중복을 찾을 수 있게 한다
      sources: ls.map(r => r.nos), codes, check: { rows: ls.length, qty: sum('qty'), bad: sum('bad') },
      by: { device: S.did, name: clean(S.device) }, captured: { from: new Date(Math.min(...ts)).toISOString(), to: new Date(Math.max(...ts)).toISOString() }
    };
  });
}
const relayFile = b => JSON.stringify({ format: 'field-capture', version: 1, batch: b.no, createdAt: new Date(b.ts).toISOString(), docs: b.docs }, null, 1);
const preview = (t, n = 5) => `<div class="tblw"><table><tr>${t.head.map(h => `<th>${esc(h) || '&nbsp;'}</th>`).join('')}</tr>${t.rows.slice(0, n).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>${t.rows.length > n ? `<p class="note" style="margin:-4px 2px 10px">외 ${t.rows.length - n}줄</p>` : ''}`;
function makeBatch(task) {
  let merge = task !== 'prod', loose = false; // loose: 확인할 것이 남은 자료도 사람이 직접 입력할 목적으로 포함
  openSheet(`${TASKS[task].l} 보내기`, (b, sh) => {
    const all = S.recs.filter(r => r.status === 'new' && r.task === task), chk = all.map(r => ({ r, i: issues(r) }));
    const stop = chk.filter(x => x.i.stop.length), warn = chk.filter(x => !x.i.stop.length && x.i.warn.length), ok = chk.filter(x => !x.i.stop.length && (loose || !x.i.warn.length)).map(x => x.r);
    const names = [...new Map(all.flatMap(tmpNames).map(([k, l, v]) => [l + v, [l, v]])).values()], docs = ok.length ? buildDocs('', task, ok, merge) : [];
    const line = x => `<button class="row" data-e="${x.r.id}"><span class="main"><b>${esc(I(x.r.itemId)?.name || x.r.raw || '품목 미확인')}</b><small class="w">${esc(x.i.all.join(', '))}</small></span><span class="amt">${qf(x.r.qty)}</span></button>`;
    b.innerHTML = `${stop.length ? `<h3 style="margin-top:0">⛔ 채워야 보낼 수 있음 (${stop.length})</h3><div class="list">${stop.map(line).join('')}</div><p class="note">이 자료는 이번 묶음에서 빠지고 대기 상태로 남습니다.</p>` : ''}
      ${names.length ? `<h3 ${stop.length ? '' : 'style="margin-top:0"'}>새로 적은 이름 (${names.length})</h3><p class="note" style="margin:0 2px 8px">ERP에 등록된 이름과 한 글자도 다르지 않은지 확인하고 눌러 주세요. 틀렸다면 아래 자료를 열어 고치세요.</p><div class="chips" style="flex-wrap:wrap">${names.map(([l, v]) => `<button data-nm="${l}" data-v="${esc(v)}">${LISTS[l]} · ${esc(v)} ✔</button>`).join('')}</div>` : ''}
      ${warn.length ? `<h3 ${stop.length || names.length ? '' : 'style="margin-top:0"'}>⚠ 확인이 필요함 (${warn.length})</h3><div class="list">${warn.slice(0, 20).map(line).join('')}</div>
      <label class="chk"><input type="checkbox" id="b-l" ${loose ? 'checked' : ''}>이대로 포함하기 (사람이 직접 입력할 때만)</label>` : ''}
      ${ok.length ? `<h3>ERP에 들어갈 모양</h3>${preview(tableOf(task, ok, merge))}
      <p class="note" style="margin:-4px 2px 8px">${docs[0].head.map(x => esc(x.label)).join('·') || '머리 칸'} 값이 같은 것끼리 나눠 ERP에 <b>${docs.length}번</b> 저장합니다.</p>
      <label class="chk"><input type="checkbox" id="b-m" ${merge ? 'checked' : ''}>같은 품목·LOT는 한 줄로 합치기</label>
      <div class="btns"><button class="btn small" id="b-map">열 순서 바꾸기</button></div>
      <div class="btns"><button class="btn primary" id="b-go">${ok.length}건을 전송 묶음으로 만들기</button></div>` : empty('보낼 수 있는 자료가 없습니다')}`;
    $$('[data-e]', b).forEach(x => x.onclick = () => entrySheet({ rec: S.recs.find(r => r.id === x.dataset.e) }));
    sh.el._refresh = () => sh.draw();
    $$('[data-nm]', b).forEach(x => x.onclick = () => { const l = x.dataset.nm, v = x.dataset.v; if (!confirm(`ERP에 '${v}'(으)로 똑같이 등록되어 있나요?`)) return; S.tmp[l] = S.tmp[l].filter(y => y !== v); save(); render(); });
    if (warn.length) $('#b-l', b).onchange = e => { loose = e.target.checked; sh.draw(); };
    if (!ok.length) return;
    $('#b-m', b).onchange = e => { merge = e.target.checked; sh.draw(); };
    $('#b-map', b).onclick = () => mapSheet(task, () => sh.draw());
    $('#b-go', b).onclick = () => {
      const no = nextBatchNo(), auto = !ok.some(r => issues(r).warn.length); // 확인할 것이 남아 있으면 자동입력용 자료는 만들지 않는다
      const bt = { id: uid(), no, task, ts: Date.now(), merge, ids: ok.map(r => r.id), status: 'sent', table: tableOf(task, ok, merge), docs: auto ? buildDocs(no, task, ok, merge) : null };
      ok.forEach(r => { r.status = 'sent'; r.batch = bt.id; }); S.batches.push(bt); save(); sh.close(); render(); batchSheet(bt.id);
    };
  });
}
const fileName = (b, ext) => `${TASKS[b.task].l}_${ymd(new Date(b.ts))}_${b.no}.${ext}`;
const batchXlsx = b => { const t = batchTable(b); return makeXlsx([t.head, ...t.rows], TASKS[b.task].l); };
const batchTsv = (b, head) => { const t = batchTable(b), c = v => String(v).replace(/[\t\r\n]+/g, ' '); return [...(head ? [t.head] : []), ...t.rows].map(r => r.map(c).join('\t')).join('\r\n'); };
const batchCsv = b => { const t = batchTable(b), c = v => typeof v === 'string' && /^(0\d+|\d{12,})$/.test(v) ? `"=""${v}"""` : `"${String(v).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`; return '\ufeff' + [t.head, ...t.rows].map(r => r.map(c).join(',')).join('\r\n'); };
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
async function shareBatch(b) {
  const x = new File([batchXlsx(b)], fileName(b, 'xlsx'), { type: XLSX_TYPE }), c = new File([batchCsv(b)], fileName(b, 'csv'), { type: 'text/csv' });
  const f = navigator.canShare && [x, c].find(f => navigator.canShare({ files: [f] }));
  if (!f) { download(x.name, x); return toast('이 기기는 바로 공유가 안 되어 파일로 저장했습니다', 3500); }
  try { await navigator.share({ files: [f], title: f.name }); } catch (e) { if (e.name !== 'AbortError') { download(x.name, x); toast('공유하지 못해 파일로 저장했습니다', 3500); } }
}
function batchSheet(id) {
  const B = S.batches.find(x => x.id === id); if (!B) return;
  openSheet(`${TASKS[B.task].l} ${shortNo(B.no)}`, (b, sh) => {
    const t = batchTable(B), done = B.status === 'done';
    b.innerHTML = `${done ? `<div class="box" style="margin-bottom:12px"><b class="st-done">✔ ERP 입력 완료</b> <span class="lbl">${ymd(new Date(B.doneTs))} ${hm(B.doneTs)}</span></div>` : ''}
      ${preview(t, 8)}
      ${done ? '' : `<h3>1. 자료 옮기기</h3>
      <div class="btns" style="margin-top:0"><button class="btn primary" id="x-xl">엑셀 저장</button><button class="btn" id="x-sh">공유 (카톡·메일)</button></div>
      <div class="btns"><button class="btn" id="x-cp">복사 (ERP 표에 붙여넣기용)</button></div>
      <p class="note">복사는 제목 줄 없이 자료만 담습니다. ERP를 쓰는 PC에서는 엑셀 파일을 열어 자료 줄만 복사해 붙여넣으면 됩니다.</p>
      <h3>중계 PC 자동입력용</h3>${B.docs ? `<div class="list">${B.docs.map(d => `<div class="row"><span class="main"><b>${esc(d.head.map(x => x.value).filter(Boolean).join(' · ') || d.taskName)}</b><small>${esc(shortNo(d.docId))} · ${d.check.rows}줄</small></span><span class="amt">${qf(d.check.qty)}${d.check.bad ? `<small>불량 ${qf(d.check.bad)}</small>` : ''}</span></div>`).join('')}</div>
      <div class="btns"><button class="btn" id="x-js">자동입력 파일 저장 (저장 ${B.docs.length}번 분량)</button></div>` : '<div class="warnbox">확인이 필요한 자료가 들어 있거나 이전 버전에서 만든 묶음이라 자동입력용 파일은 만들 수 없습니다. 묶음을 되돌려 다시 만들어 주세요.</div>'}
      <h3>2. ERP에 넣은 뒤</h3>`}
      <div class="btns" style="margin-top:0"><button class="btn" id="x-un">${done ? '완료 취소' : '묶음 되돌리기'}</button>${done ? '<button class="btn" id="x-xl">엑셀 다시 받기</button>' : '<button class="btn green" id="x-ok">ERP 입력 완료</button>'}</div>
      ${done ? '' : '<p class="note">완료로 표시할 때까지 이 묶음은 ‘전송 중’으로 남습니다. 되돌리면 자료가 다시 대기 상태가 되어 고칠 수 있습니다.</p>'}`;
    const f = s => $(s, b);
    f('#x-xl').onclick = () => { download(fileName(B, 'xlsx'), batchXlsx(B)); toast('엑셀 파일을 저장했습니다'); };
    if (!done) {
      f('#x-sh').onclick = () => shareBatch(B);
      if (B.docs) f('#x-js').onclick = () => { download(fileName(B, 'json'), new Blob([relayFile(B)], { type: 'application/json' })); toast('자동입력 파일을 저장했습니다'); };
      f('#x-cp').onclick = async () => { try { await navigator.clipboard.writeText(batchTsv(B)); toast(`${t.rows.length}줄을 복사했습니다`); } catch (e) { toast('복사하지 못했습니다. 엑셀 저장을 이용하세요'); } };
      f('#x-ok').onclick = () => { if (!confirm(`${t.rows.length}줄을 ERP에 모두 입력하고 저장까지 확인하셨나요?`)) return; B.status = 'done'; B.doneTs = Date.now(); batchRecs(B).forEach(r => r.status = 'done'); save(); sh.close(); render(); toast('완료로 표시했습니다'); };
    }
    f('#x-un').onclick = () => {
      if (done) { B.status = 'sent'; delete B.doneTs; batchRecs(B).forEach(r => r.status = 'sent'); save(); render(); return sh.draw(); }
      if (!confirm('묶음을 풀고 자료를 대기 상태로 되돌릴까요?\nERP에 이미 입력했다면 두 번 들어갈 수 있으니 되돌리지 마세요.')) return;
      batchRecs(B).forEach(r => { r.status = 'new'; delete r.batch; }); S.batches = S.batches.filter(x => x !== B); save(); sh.close(); render(); toast('대기 상태로 되돌렸습니다');
    };
  });
}
function mapSheet(task, onDone) {
  let m = mapOf(task), scr = S.screens[task] || '';
  openSheet(`${TASKS[task].l} 열 순서`, (b, sh) => {
    b.innerHTML = `<p class="note" style="margin:0 2px 10px">ERP 입력 화면의 열 순서와 똑같이 맞추면 그대로 붙여넣을 수 있습니다. ERP에만 있는 열은 ‘(빈 열)’, 늘 같은 값은 ‘고정값’으로 두세요.</p>
      <label class="f">ERP 화면 이름 (자동입력 때 열 화면)<input id="mp-s" value="${esc(scr)}" placeholder="예: 작업실적입력"></label>
      <p class="note" style="margin:0 2px 10px">가운데 단추: <b>머리</b> 화면 위쪽에 한 번 입력 · <b>표</b> 줄마다 입력 · <b>확인</b> ERP가 저절로 채운 값과 비교만</p>
      <details style="margin-bottom:12px"><summary class="lbl" style="padding:6px 2px;font-size:14px;color:var(--pri)">ERP 제목 줄을 붙여넣어 자동으로 맞추기</summary><label class="f" style="margin-top:8px">ERP 화면을 엑셀로 내보낸 뒤 제목 줄을 복사해 붙여넣으세요<textarea id="mp-t" rows="3"></textarea></label><button class="btn small" id="mp-auto" style="width:100%">이 순서로 맞추기</button></details>
      <div id="mp-l">${m.map((c, i) => `<div class="col"><input data-i="${i}" value="${esc(c[0])}" placeholder="ERP 열 이름"><select data-i="${i}">${Object.entries(FIELDS).map(([k, l]) => `<option value="${k}" ${k === c[1] ? 'selected' : ''}>${l}</option>`).join('')}</select><button data-ro="${i}" class="ro ro-${c[2]}" aria-label="쓰임 바꾸기">${ROLES[c[2]]}</button><button data-up="${i}" aria-label="위로">↑</button><button data-rm="${i}" aria-label="삭제">✕</button></div>${c[1] === 'fix' ? `<div class="col"><input data-fx="${i}" value="${esc(c[3])}" placeholder="↑ 늘 넣을 값 (예: 본사)" style="border-style:dashed"></div>` : ''}`).join('')}</div>
      <div class="btns"><button class="btn small" id="mp-add">+ 열 추가</button><button class="btn small" id="mp-def">기본값으로</button></div>
      <div class="btns"><button class="btn primary" id="mp-ok">저장</button></div>`;
    const f = s => $(s, b), sw = (i, j) => { if (j >= 0 && j < m.length) { [m[i], m[j]] = [m[j], m[i]]; sh.draw(); } };
    f('#mp-s').oninput = e => { scr = e.target.value; };
    $$('.col input[data-i]', b).forEach(x => x.oninput = () => { m[+x.dataset.i][0] = x.value; });
    $$('[data-fx]', b).forEach(x => x.oninput = () => { m[+x.dataset.fx][3] = x.value; });
    $$('.col select', b).forEach(x => x.onchange = () => { const c = m[+x.dataset.i]; c[1] = x.value; c[2] = defRole(task, x.value); sh.draw(); });
    $$('[data-ro]', b).forEach(x => x.onclick = () => { const c = m[+x.dataset.ro]; c[2] = { r: 'h', h: 'c', c: 'r' }[c[2]]; sh.draw(); });
    $$('[data-up]', b).forEach(x => x.onclick = () => sw(+x.dataset.up, +x.dataset.up - 1));
    $$('[data-rm]', b).forEach(x => x.onclick = () => { m.splice(+x.dataset.rm, 1); sh.draw(); });
    f('#mp-auto').onclick = () => {
      const t = f('#mp-t').value.replace(/[\r\n]+$/, ''); if (!t.trim()) return toast('제목 줄을 붙여넣으세요');
      m = t.split(/\t|\n|,/).map(x => x.trim()).map(x => { const k = guessField(x); return [x, k, defRole(task, k), '']; }); const n = m.filter(c => c[1] === 'blank').length; sh.draw(); toast(`${m.length}개 열을 만들었습니다${n ? ` (빈 열 ${n}개 확인)` : ''}`, 3000);
    };
    f('#mp-add').onclick = () => { m.push(['', 'blank', 'r', '']); sh.draw(); };
    f('#mp-def').onclick = () => { m = DEFMAP[task].map(([l, k]) => [l, k, defRole(task, k), '']); sh.draw(); };
    f('#mp-ok').onclick = () => {
      if (!m.length) return toast('열이 하나 이상 필요합니다');
      if (m.some(c => c[1] === 'fix' && !c[3].trim())) return toast('고정값이 빈 열이 있습니다');
      S.maps[task] = m; S.screens[task] = scr.trim(); save(); sh.close(); if (onDone) onDone();
      toast(S.batches.some(x => x.task === task && x.status === 'sent') ? '저장했습니다. 이미 만든 묶음에는 적용되지 않으니, 되돌린 뒤 다시 만드세요' : '열 순서를 저장했습니다', 3500);
    };
  });
}

// ================= 품목 =================
function itemEdit(id, cb) {
  const i = id ? I(id) : { name: '', code: '', spec: '', unit: '', lot: false, type: '' };
  openSheet(id ? '품목 수정' : '품목 등록', (b, sh) => {
    b.innerHTML = `<label class="f">품명 *<input id="i-name" value="${esc(i.name)}"></label><div class="two"><label class="f">품번<input id="i-code" value="${esc(i.code)}"></label><label class="f">단위<input id="i-unit" value="${esc(i.unit)}"></label></div>
      <label class="f">규격<input id="i-spec" value="${esc(i.spec)}"></label><label class="f">품목자산분류<input id="i-type" value="${esc(i.type)}"></label><label class="chk"><input type="checkbox" id="i-lot" ${i.lot ? 'checked' : ''}>LOT 관리 품목</label>
      <p class="note" style="margin:0 2px 10px">품명·품번·규격은 ERP에 등록된 것과 똑같아야 붙여넣을 때 인식됩니다.</p>
      <div class="btns">${id ? '<button class="btn danger" id="i-del">삭제</button>' : ''}<button class="btn primary" id="i-ok">저장</button></div>`;
    const f = s => $(s, b);
    f('#i-ok').onclick = () => {
      const o = { name: f('#i-name').value.trim(), code: f('#i-code').value.trim(), unit: f('#i-unit').value.trim(), spec: f('#i-spec').value.trim(), type: f('#i-type').value.trim(), lot: f('#i-lot').checked };
      if (!o.name) return toast('품명을 입력하세요');
      if (o.code && S.items.some(x => x.id !== id && normCode(x.code) === normCode(o.code))) return toast('같은 품번이 이미 있습니다');
      let it = I(id); if (it) Object.assign(it, o); else S.items.push(it = { id: uid(), barcodes: [], ...o });
      save(); sh.close(); render(); toast('품목을 저장했습니다'); if (cb) cb(it);
    };
    if (id) f('#i-del').onclick = async () => {
      if (S.recs.some(r => r.itemId === id && r.status !== 'done')) return toast('아직 전송하지 않은 자료가 있어 삭제할 수 없습니다');
      if (!confirm(`'${i.name}'을(를) 삭제할까요? 연결한 바코드와 사진도 함께 삭제됩니다.`)) return;
      for (const r of refsOf(id)) await delRef(r.id); S.items = S.items.filter(x => x.id !== id); save(); sh.close(); while (layers.length) dropLayer(topLayer()); render(); toast('삭제했습니다');
    };
  });
}
function itemSheet(id) {
  openSheet(I(id).name, (b, sh) => {
    const i = I(id), rs = refsOf(id); if (!i) return; sh.title(i.name);
    b.innerHTML = `<div class="box"><b>${esc(i.code || '품번 없음')}</b><div class="lbl">${esc([i.spec, i.unit, i.type, i.lot ? 'LOT 관리' : ''].filter(Boolean).join(' · '))}</div></div>
      <h3>연결된 바코드 (${(i.barcodes || []).length})</h3><div class="tags">${(i.barcodes || []).map((c, n) => `<span>${esc(c)}<button data-rb="${n}" aria-label="삭제">✕</button></span>`).join('')}</div>
      <p class="note">품번이 적힌 바코드·QR은 연결하지 않아도 알아봅니다. 거래처가 붙인 다른 바코드만 연결하세요.</p>
      <div class="btns"><button class="btn" id="d-scan">📷 바코드 스캔해서 연결</button></div>
      <h3>사진 인식용 사진 (${rs.length}/${MAXREF})</h3><div class="thumbs">${rs.map(r => `<div><img src="${r.thumb}" alt=""><button data-rr="${r.id}" aria-label="삭제">✕</button></div>`).join('')}</div>
      <p class="note">앞·옆·포장 상태 등 3~5장을 찍어 두면 더 잘 찾습니다.</p>
      <div class="btns"><button class="btn" id="d-shot">📷 이어서 촬영</button><button class="btn" id="d-file">🖼 사진 파일</button></div>
      <div class="btns" style="margin-top:18px"><button class="btn" id="d-edit">품목 정보 수정</button></div>`;
    const f = s => $(s, b), learn = async s => { if (refsOf(id).length >= MAXREF) return toast(`사진은 품목당 ${MAXREF}장까지입니다`); camMsg('사진을 등록하는 중…'); try { await addRef(id, await embed(s.crop), s.thumb); toast(`사진 ${refsOf(id).length}장 등록됨`); } catch (e) { toast(e.message, 3500); } camPaint(); };
    $$('[data-rb]', b).forEach(x => x.onclick = () => { if (confirm('이 바코드 연결을 지울까요?')) { i.barcodes.splice(+x.dataset.rb, 1); save(); sh.draw(); } });
    $$('[data-rr]', b).forEach(x => x.onclick = async () => { await delRef(x.dataset.rr); sh.draw(); });
    f('#d-scan').onclick = async () => {
      const c = await scanOnce('연결할 바코드 스캔'); if (!c) return; const r = resolveCode(S.items, c);
      if (r.item) return toast(r.item.id === id ? '이미 이 품목으로 알아보는 바코드입니다' : `이미 '${r.item.name}'에 연결된 바코드입니다`, 3000);
      i.barcodes = [...(i.barcodes || []), r.key]; save(); sh.draw(); toast('바코드를 연결했습니다');
    };
    f('#d-shot').onclick = () => { embedder().catch(() => {}); openCam({ title: '사진 등록: ' + i.name, mode: 'photo', onCode() {}, onPhoto: learn, onClose: () => sh.draw() }); };
    f('#d-file').onclick = async () => { const fs = await askFile('image/*', true); if (fs.length) toast('사진을 등록하는 중…', 9000); for (const x of fs) await learn(await shotFromFile(x)); sh.draw(); };
    f('#d-edit').onclick = () => itemEdit(id, () => sh.draw());
  });
}
function importSheet() {
  let rows = null, det = null;
  const L = { name: '품명 *', code: '품번', spec: '규격', unit: '단위', type: '품목자산분류', lot: 'LOT 관리 여부', barcode: '바코드' };
  openSheet('ERP 품목 가져오기', (b, sh) => {
    if (!rows) {
      b.innerHTML = `<div class="box"><p>ERP의 <b>품목조회·자재조회</b> 화면에서 조회한 뒤 <b>엑셀로 내보내기</b> 한 파일을 고르세요. 품명, 품번, 규격, 단위, LOT 관리 여부를 알아서 찾습니다.</p><p class="lbl">제품과 자재 파일을 따로 가져와도 됩니다. 같은 품번은 새로 고쳐지고, 연결한 바코드와 사진은 그대로 남습니다.</p></div>
        <div class="btns"><button class="btn primary" id="im-f">엑셀 파일 고르기</button></div>
        <label class="f" style="margin-top:16px">또는 엑셀에서 제목 줄까지 복사해 붙여넣기<textarea id="im-t" rows="5"></textarea></label><button class="btn" id="im-p" style="width:100%">붙여넣은 내용 읽기</button>`;
      const go = r => { if (!r || r.length < 2) return toast('자료를 찾지 못했습니다'); rows = r; det = detectItemCols(r); sh.draw(); };
      $('#im-f', b).onclick = async () => { const [file] = await askFile('.xlsx,.csv,.txt,.tsv'); if (file) try { go(await readTableFile(file)); } catch (e) { toast(e.message || '파일을 읽지 못했습니다', 3500); } };
      $('#im-p', b).onclick = () => go(parseTable($('#im-t', b).value));
      return;
    }
    const w = Math.max(...rows.map(r => r.length)), hd = rows[det.row], C = det.cols, get = (r, k) => C[k] == null ? '' : (r[C[k]] || '').trim();
    const list = rows.slice(det.row + 1).map(r => ({ name: get(r, 'name'), code: get(r, 'code'), spec: get(r, 'spec'), unit: get(r, 'unit'), type: get(r, 'type'), lot: isYes(get(r, 'lot')), barcode: get(r, 'barcode') })).filter(x => x.name && !/^(total|합계|소계)$/i.test(x.name));
    const find = x => S.items.find(i => x.code ? normCode(i.code) === normCode(x.code) : i.name === x.name && i.spec === x.spec), upd = list.filter(find).length;
    b.innerHTML = `<p class="lbl" style="margin-bottom:8px">엑셀의 어느 열인지 확인하세요 (제목 줄: ${det.row + 1}번째)</p>${Object.entries(L).map(([k, l]) => `<div class="col"><span style="flex:0 0 110px;font-size:13px;align-self:center">${l}</span><select data-k="${k}"><option value="">(없음)</option>${Array.from({ length: w }, (_, c) => `<option value="${c}" ${C[k] === c ? 'selected' : ''}>${esc(hd[c] || `${c + 1}번째 열`)}</option>`).join('')}</select></div>`).join('')}
      <h3>미리보기</h3><div class="tblw"><table><tr><th>품명</th><th>품번</th><th>규격</th><th>단위</th><th>LOT</th></tr>${list.slice(0, 5).map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.code)}</td><td>${esc(x.spec)}</td><td>${esc(x.unit)}</td><td>${x.lot ? '관리' : ''}</td></tr>`).join('')}</table></div>
      <div class="btns"><button class="btn" id="im-b">다시 고르기</button><button class="btn primary" id="im-ok" ${list.length ? '' : 'disabled'}>${list.length}개 가져오기 (새로 ${list.length - upd} · 고침 ${upd})</button></div>`;
    $$('select', b).forEach(s => s.onchange = () => { if (s.value === '') delete C[s.dataset.k]; else C[s.dataset.k] = +s.value; sh.draw(); });
    $('#im-b', b).onclick = () => { rows = null; sh.draw(); };
    $('#im-ok', b).onclick = () => {
      for (const x of list) {
        const { barcode, ...o } = x; let it = find(x);
        if (it) { for (const k of ['name', 'code', 'spec', 'unit', 'type', 'lot']) if (C[k] != null) it[k] = o[k]; } else S.items.push(it = { id: uid(), barcodes: [], ...o });
        if (barcode && !it.barcodes.includes(barcode)) it.barcodes.push(barcode);
      }
      if (!save()) return; sh.close(); render(); toast(`품목 ${list.length}개를 가져왔습니다`);
    };
  });
}
async function labelSheet() {
  const q = UI.iq.trim().toLowerCase(), list = S.items.filter(i => i.code && (!q || [i.name, i.code, i.spec].join(' ').toLowerCase().includes(q))).sort(byName);
  if (!list.length) return toast('품번이 있는 품목이 없습니다');
  toast('QR 라벨을 만드는 중…', 6000);
  try {
    if (!window.ZXingWASM) await loadScript(LIB.qr);
    const out = []; for (const i of list) { const r = await ZXingWASM.writeBarcode(i.code, { format: 'QRCode', scale: 4 }); out.push(`<div class="label"><img src="data:image/svg+xml,${encodeURIComponent(r.svg)}" alt="${esc(i.code)}"><div style="min-width:0"><b>${esc(i.name)}</b>${esc(i.code)}<br>${esc(i.spec)}</div></div>`); }
    const html = `<div class="labels">${out.join('')}</div>`; $('#toast').classList.remove('show');
    openSheet(`QR 라벨 ${list.length}개`, b => { b.innerHTML = `<p class="note" style="margin:0 2px 10px">품번이 담긴 QR입니다. 바코드가 없는 자재·제품·선반에 붙이면 바로 스캔할 수 있습니다. 검색한 품목만 나옵니다.</p>${html}<div class="btns"><button class="btn primary" id="lb-p">인쇄 (PC에서 권장)</button></div>`; $('#lb-p', b).onclick = () => { $('#print').innerHTML = html; window.print(); }; });
  } catch (e) { toast('라벨을 만들지 못했습니다. 인터넷 연결을 확인하세요', 3500); }
}
function listsSheet() {
  openSheet('선택 목록 관리', (b, sh) => {
    b.innerHTML = `<p class="note" style="margin:0 2px 12px">한 줄에 하나씩 적거나 엑셀에서 열을 복사해 붙여넣으세요. ERP에 등록된 이름과 똑같아야 합니다. ERP 번호가 있으면 이름 옆 열에 함께 붙여넣으세요(이름, 번호 순서). 이름이 비슷한 거래처가 있어도 번호로 정확히 찾습니다.</p>${Object.entries(LISTS).map(([k, l]) => `<label class="f">${l} (${S.lists[k].length})${(S.tmp[k] || []).length ? ` <b class="low">· 현장에서 새로 적은 이름 ${S.tmp[k].length}개: ${esc(S.tmp[k].join(', '))}</b>` : ''}<textarea data-l="${k}" rows="3">${esc(S.lists[k].map(v => S.codes[k] && S.codes[k][v] ? v + '\t' + S.codes[k][v] : v).join('\n'))}</textarea></label>`).join('')}<p class="note" style="margin:0 2px 10px">저장하면 여기 있는 이름을 모두 ERP와 같은 것으로 확인한 것으로 봅니다.</p><div class="btns"><button class="btn primary" id="l-ok">저장</button></div>`;
    $('#l-ok', b).onclick = () => { $$('[data-l]', b).forEach(t => { const k = t.dataset.l, rows = t.value.split(/[\r\n]+/).map(x => x.split('\t').map(y => y.trim())).filter(x => x[0]); S.lists[k] = [...new Set(rows.map(x => x[0]))]; S.codes[k] = Object.fromEntries(rows.filter(x => x[1]).map(x => [x[0], x[1]])); }); S.tmp = {}; save(); sh.close(); render(); toast('목록을 저장했습니다'); };
  });
}

// ================= 탭 화면 =================
const UI = { tab: 'home', rt: '', rs: 'new', iq: '' };
const TITLES = { home: 'ERP 현장입력', recs: '수집함', send: 'ERP 전송', items: '품목', more: '설정' };
const pend = t => S.recs.filter(r => r.status === 'new' && (!t || r.task === t));
const VIA = { bar: '바코드', photo: '사진', manual: '직접' }, ST = { new: '대기', sent: '전송 중', done: 'ERP 완료' };
function recRow(r) {
  const it = I(r.itemId), is = r.status === 'new' ? issues(r).all : [];
  return `<button class="row" data-act="rec" data-id="${r.id}"><span class="badge c-${r.task}">${TASKS[r.task].l}</span><span class="main"><b>${esc(it ? it.name : r.raw || '품목 미확인')}</b><small>${esc([hm(r.ts), VIA[r.via] + (r.photo ? '📷' : ''), r.lot && 'LOT ' + r.lot, headText({ ...r.h, date: '' }, r.task)].filter(Boolean).join(' · '))}</small>${is.length ? `<small class="w">⚠ ${esc(is.join(', '))}</small>` : ''}</span><span class="amt">${qf(r.qty)}${num(r.bad) ? `<small>불량 ${qf(r.bad)}</small>` : ''}<small class="st-${r.status}">${ST[r.status]}</small></span></button>`;
}
const VIEWS = {
  home() {
    const p = pend(), miss = p.filter(r => !I(r.itemId)).length, td = S.recs.filter(r => ymd(new Date(r.ts)) === today()).length;
    return `${S.items.length ? '' : `<div class="box" style="margin-bottom:12px"><p><b>먼저 ERP 품목을 가져오세요</b></p><p class="lbl">품목이 있어야 바코드와 사진을 알아볼 수 있습니다. 처음이라면 샘플로 둘러봐도 됩니다.</p><div class="btns"><button class="btn primary" data-act="import">ERP 품목 가져오기</button><button class="btn" data-act="sample">샘플로 둘러보기</button></div></div>`}
      <div class="g3"><button class="card" data-act="tab" data-k="recs"><small>오늘 수집</small><b>${td}<span>건</span></b></button><button class="card" data-act="tab" data-k="send"><small>ERP 전송 대기</small><b>${p.length}<span>건</span></b></button><button class="card ${miss ? 'warn' : ''}" data-act="tab" data-k="recs"><small>품목 미확인</small><b>${miss}<span>건</span></b></button></div>
      <h3>무엇을 입력할까요?</h3><div class="g2">${Object.entries(TASKS).map(([k, T]) => `<button class="task c-${k}" data-act="start" data-k="${k}">${T.ic}<span><b>${T.l}${pend(k).length ? `<i>${pend(k).length}</i>` : ''}</b><small>${esc(S.head[k] ? headText({ ...headOf(k), date: '' }, k) || '조건 없음' : '눌러서 시작')}</small></span></button>`).join('')}</div>
      ${S.recs.length ? `<h3>방금 수집한 자료</h3><div class="list">${[...S.recs].sort((a, b) => b.ts - a.ts).slice(0, 5).map(recRow).join('')}</div>` : ''}`;
  },
  recs() {
    const l = S.recs.filter(r => (!UI.rt || r.task === UI.rt) && (!UI.rs || r.status === UI.rs)).sort((a, b) => b.ts - a.ts); let d = '', h = '';
    for (const r of l.slice(0, 300)) { const x = ymd(new Date(r.ts)); if (x !== d) { d = x; h += `<div class="day">${d}</div>`; } h += recRow(r); }
    const chip = (act, v, cur, t) => `<button data-act="${act}" data-k="${v}" class="${cur === v ? 'on' : ''}">${t}</button>`;
    return `<div class="chips">${chip('rs', 'new', UI.rs, '대기 ' + pend().length)}${chip('rs', 'sent', UI.rs, '전송 중')}${chip('rs', 'done', UI.rs, 'ERP 완료')}${chip('rs', '', UI.rs, '전체')}</div>
      <div class="chips">${chip('rt', '', UI.rt, '모든 작업')}${Object.entries(TASKS).map(([k, T]) => chip('rt', k, UI.rt, T.l)).join('')}</div><div class="list">${h || empty('자료가 없습니다')}</div>${l.length > 300 ? '<p class="note">최근 300건만 보입니다.</p>' : ''}`;
  },
  send() {
    const ts = Object.keys(TASKS).filter(k => pend(k).length), open = S.batches.filter(b => b.status === 'sent').sort((a, b) => b.ts - a.ts), done = S.batches.filter(b => b.status === 'done').sort((a, b) => b.doneTs - a.doneTs);
    const br = b => `<button class="row" data-act="batch" data-id="${b.id}"><span class="badge c-${b.task}">${TASKS[b.task].l}</span><span class="main"><b>${b.no}</b><small>${ymd(new Date(b.ts))} ${hm(b.ts)} · 자료 ${b.ids.length}건</small></span><span class="amt"><small class="st-${b.status}">${ST[b.status]}</small></span></button>`;
    return `<h3 style="margin-top:4px">보낼 자료</h3><div class="list">${ts.map(k => { const p = pend(k), s = p.filter(r => issues(r).stop.length).length, w = p.filter(r => { const i = issues(r); return !i.stop.length && i.warn.length; }).length; return `<button class="row" data-act="mk" data-k="${k}"><span class="badge c-${k}">${TASKS[k].l}</span><span class="main"><b>${p.length}건 확인하고 보내기</b>${s || w ? `<small class="w">${[s && `보낼 수 없음 ${s}`, w && `확인 필요 ${w}`].filter(Boolean).join(' · ')}</small>` : '<small>빠진 내용 없음</small>'}</span><span class="amt">›</span></button>`; }).join('') || empty('보낼 자료가 없습니다')}</div>
      ${open.length ? `<h3>ERP 입력을 기다리는 묶음</h3><div class="list">${open.map(br).join('')}</div>` : ''}${done.length ? `<h3>완료</h3><div class="list">${done.slice(0, 30).map(br).join('')}</div>` : ''}
      <h3>ERP 열 순서</h3><div class="menu">${Object.entries(TASKS).map(([k, T]) => `<button data-act="map" data-k="${k}">${T.l}<span>${S.maps[k] ? '직접 맞춤' : '기본값'} ›</span></button>`).join('')}</div>`;
  },
  items() {
    const q = UI.iq.trim().toLowerCase().split(/\s+/).filter(Boolean), l = S.items.filter(i => { const t = [i.name, i.code, i.spec, ...(i.barcodes || [])].join(' ').toLowerCase(); return q.every(w => t.includes(w)); }).sort(byName), nr = {};
    REFS.forEach(r => nr[r.itemId] = (nr[r.itemId] || 0) + 1);
    return `<div class="bar"><input type="search" id="iq" placeholder="품명·품번·규격·바코드" value="${esc(UI.iq)}"></div>
      <div class="btns" style="margin:0 0 10px"><button class="btn small" data-act="import">ERP 가져오기</button><button class="btn small" data-act="newItem">+ 직접 등록</button><button class="btn small" data-act="labels">QR 라벨</button></div>
      <div class="list">${l.slice(0, 200).map(i => `<button class="row" data-act="item" data-id="${i.id}"><span class="main"><b>${esc(i.name)}</b><small>${esc([i.code, i.spec, i.lot && 'LOT 관리'].filter(Boolean).join(' · '))}</small></span><span class="amt"><small>바코드 ${(i.barcodes || []).length}</small><small class="${nr[i.id] ? 'st-done' : ''}">사진 ${nr[i.id] || 0}</small></span></button>`).join('') || empty(S.items.length ? '검색 결과가 없습니다' : '등록된 품목이 없습니다')}</div>`;
  },
  more() {
    const dn = S.recs.filter(r => r.status === 'done').length;
    return `<h3 style="margin-top:4px">이 기기</h3><div class="box"><label class="f" style="margin:0">쓰는 사람 (자료마다 함께 기록됨)<input id="dev" value="${esc(S.device)}" placeholder="예: 생산1팀 김철수" maxlength="20"></label><p class="note">기기 번호 <b>${S.did}</b> · 여러 명이 써도 번호가 겹치지 않도록 이 기기에서 만든 모든 번호 앞에 붙습니다.</p></div>
      <h3>기준 자료</h3><div class="menu"><button data-act="import">ERP 품목 가져오기<span>${S.items.length}개 ›</span></button><button data-act="lists">창고·거래처·워크센터 목록<span>›</span></button></div>
      <h3>인식 기능</h3><div class="menu"><button data-act="prep">인터넷 없는 곳에서도 쓰게 미리 받기<span id="prep">약 18MB</span></button></div><p class="note">바코드와 사진은 모두 이 기기 안에서 인식합니다. 사진이 외부로 전송되지 않습니다.</p>
      <h3>자료 관리</h3><div class="menu"><button data-act="backup">백업 저장 (품목·바코드·학습 사진 포함)<span>›</span></button><button data-act="restore">백업에서 가져오기<span>›</span></button><button data-act="clean">ERP 입력이 끝난 자료 지우기<span>${dn}건</span></button><button data-act="sample">샘플 자료 넣기<span>›</span></button><button data-act="reset" class="low">전체 삭제<span>›</span></button></div>
      <p class="note">자료는 이 기기 안에만 있습니다. 전송하기 전에 앱이나 브라우저 데이터를 지우면 되찾을 수 없습니다. 다른 휴대폰에 품목과 학습 사진을 옮길 때도 백업 파일을 쓰세요. 수집 자료에 첨부한 증빙 사진은 백업에 들어가지 않습니다.</p>`;
  }
};
function render() {
  $('#title').textContent = TITLES[UI.tab]; $('#sub').textContent = S.device ? S.device : '현장에서 찍고, ERP로 보내기';
  $$('#nav [data-k]').forEach(b => b.classList.toggle('on', b.dataset.k === UI.tab));
  const n = pend().length; $('#navcnt').hidden = !n; $('#navcnt').textContent = n > 99 ? '99+' : n;
  const a = document.activeElement?.id === 'iq' ? $('#iq').selectionStart : null;
  $('#view').innerHTML = VIEWS[UI.tab]();
  if (a != null && $('#iq')) { $('#iq').focus(); $('#iq').setSelectionRange(a, a); }
  $$('.sheet').forEach(s => { if (s._refresh && s.classList.contains('open')) s._refresh(); }); // 보내기 화면에서 자료를 고치면 바로 반영
}
const abToB64 = a => { const u = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const b64ToF32 = s => new Float32Array(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer);
async function restore(text) {
  const d = JSON.parse(text); if (d.app !== 'mcap' || !Array.isArray(d.state?.items)) throw new Error('이 앱의 백업 파일이 아닙니다');
  const b = blank(), N = { ...b, ...d.state, lists: { ...b.lists, ...d.state.lists }, opt: { ...b.opt, ...d.state.opt } }, open = l => l.filter(r => r.status !== 'done').length;
  N.recs.forEach(r => { r.photo = false; });
  if (d.state.did === S.did) { // 같은 기기: 백업한 때로 되돌린다
    if (open(S.recs) && !confirm('이 기기의 자료가 백업 내용으로 바뀝니다. 아직 ERP에 보내지 않은 자료도 사라집니다. 계속할까요?')) return false;
    if (S.seq.d >= (N.seq.d || '')) N.seq = S.seq.d === N.seq.d ? { d: S.seq.d, r: Math.max(S.seq.r || 0, N.seq.r || 0), b: Math.max(S.seq.b || 0, N.seq.b || 0) } : S.seq;
  } else { // 다른 기기: 품목·목록·열 순서만 가져온다. 수집 자료까지 복사되면 두 기기에서 두 번 전송될 수 있다
    const n = open(N.recs), take = n && confirm(`다른 기기에서 만든 백업입니다. 아직 ERP에 보내지 않은 자료 ${n}건도 이 기기로 옮길까요?\n\n휴대폰을 바꾸는 경우에만 '확인'을 누르세요. 다른 사람에게 품목만 나눠 주는 것이면 '취소'를 누르세요. 품목과 목록은 어느 쪽이든 가져옵니다.`);
    const mine = S.items, to = {}; // 이 기기의 자료가 가리키는 품목을 새 품목으로 바꿔 연결한다
    for (const r of S.recs) if (r.itemId && !to[r.itemId]) { const o = mine.find(i => i.id === r.itemId); let x = o && N.items.find(i => i.id === o.id || (o.code && normCode(i.code) === normCode(o.code))); if (o && !x) N.items.push(x = o); if (x) to[r.itemId] = x.id; }
    S.recs.forEach(r => { r.itemId = to[r.itemId] || r.itemId; });
    const add = (own, more) => take ? [...own, ...more.filter(r => !own.some(o => o.id === r.id))] : own;
    Object.assign(N, { did: S.did, device: S.device, seq: S.seq, head: S.head, last: S.last, opt: S.opt, recs: add(S.recs, N.recs), batches: add(S.batches, N.batches) });
  }
  S = N;
  await idb('refs', 'readwrite', s => { s.clear(); for (const r of d.refs || []) s.put({ ...r, vec: b64ToF32(r.vec) }); }); await loadRefs(); save(); render();
}
function sample() {
  if (S.items.length && !confirm('지금 자료에 샘플을 더할까요?')) return;
  const add = (code, name, spec, unit, type, lot, barcodes = []) => { const x = S.items.find(i => i.code === code); if (x) return x; const o = { id: uid(), code, name, spec, unit, type, lot, barcodes }; S.items.push(o); return o; };
  const a = add('RM-001', '알루미늄 판재', '1T 1000×2000', '장', '원자재', true), b = add('RM-002', '육각볼트 M6', 'M6×20', 'EA', '원자재', false, ['8801234000024']), c = add('FG-100', '브라켓 A형', '100×50', 'EA', '제품', true); add('PK-001', '포장박스(중)', '400×300×200', 'EA', '저장품', false); add('FG-200', '브라켓 B형', '150×80', 'EA', '제품', true);
  const ls = { wh: ['자재창고', '제품창고', '생산현장'], partner: ['샘플금속', '샘플상사'], wc: ['프레스 1호기', '프레스 2호기'], proc: ['성형', '검사'], worker: ['홍길동'], loc: ['A-01', 'A-02'] }; for (const k in ls) S.lists[k] = [...new Set([...S.lists[k], ...ls[k]])];
  const rec = (task, it, qty, h, o = {}) => S.recs.push({ id: uid(), no: nextNo(), ts: Date.now() - S.recs.length * 6e4, task, itemId: it ? it.id : '', raw: it ? it.code : 'X-7731|L0921|40', qty, bad: 0, lot: '', memo: '', via: 'bar', status: 'new', photo: false, h: cleanHead(task, { date: today(), ...h }), ...o });
  const hi = { partner: '샘플금속', wh: '자재창고' }, hp = { wo: 'WO-1201', wc: '프레스 1호기', proc: '성형', worker: '홍길동' };
  rec('prod', c, 150, hp, { bad: 3, lot: 'P1223-A' }); rec('matin', a, 200, hi, { lot: '00417' }); rec('matin', b, 3000, hi); rec('matin', b, 500, hi); rec('matin', null, 40, hi, { lot: 'L0921' });
  S.head.prod = S.head.prod || { ...hp, date: today(), _set: today() }; S.head.matin = S.head.matin || { ...hi, date: today(), _set: today() };
  save(); render(); toast('샘플 자료를 넣었습니다');
}
const ACT = {
  tab: k => { UI.tab = k; render(); scrollTo(0, 0); }, start: k => startTask(k), scanLast: () => startTask(S.last), rs: k => { UI.rs = k; render(); }, rt: k => { UI.rt = k; render(); },
  rec: (k, id) => entrySheet({ rec: S.recs.find(r => r.id === id) }), mk: k => makeBatch(k), batch: (k, id) => batchSheet(id), map: k => mapSheet(k, render),
  item: (k, id) => itemSheet(id), newItem: () => itemEdit(), import: importSheet, labels: labelSheet, lists: listsSheet, sample,
  camClose: () => camTop().close(), camHead: () => { const c = camTop(); if (c.collect) headSheet(c.collect); },
  prep: async () => { const e = $('#prep'); e.textContent = '받는 중…'; try { await Promise.all([detector(), embedder()]); toast('준비됐습니다'); if ($('#prep')) $('#prep').textContent = '준비됨 ✔'; } catch (x) { toast(x.message, 3500); if ($('#prep')) $('#prep').textContent = '다시 시도'; } },
  backup: () => { download(`현장입력_백업_${today()}.json`, new Blob([JSON.stringify({ app: 'mcap', state: S, refs: REFS.map(r => ({ ...r, vec: abToB64(r.vec) })) })], { type: 'application/json' })); toast('백업 파일을 저장했습니다'); },
  restore: async () => { const [f] = await askFile('.json,application/json'); if (!f) return; try { if (await restore(await f.text()) !== false) toast('가져왔습니다'); } catch (e) { toast(e instanceof SyntaxError ? '백업 파일을 읽지 못했습니다' : e.message, 3500); } },
  clean: async () => { const d = S.recs.filter(r => r.status === 'done'); if (!d.length) return toast('지울 자료가 없습니다'); if (!confirm(`ERP 입력 완료로 표시한 ${d.length}건과 첨부 사진을 이 기기에서 지울까요?`)) return; await idb('photos', 'readwrite', s => { d.forEach(r => s.delete(r.id)); }).catch(() => {}); S.recs = S.recs.filter(r => r.status !== 'done'); S.batches = S.batches.filter(b => b.status !== 'done'); save(); render(); toast('정리했습니다'); },
  reset: async () => { const n = S.recs.filter(r => r.status !== 'done').length; if (!confirm(`품목, 바코드 연결, 학습 사진, 수집 자료를 모두 지웁니다.${n ? `\nERP에 보내지 않은 자료 ${n}건도 사라집니다.` : ''}\n되돌릴 수 없습니다. 계속할까요?`)) return; S = blank(); await idb('refs', 'readwrite', s => { s.clear(); }); await idb('photos', 'readwrite', s => { s.clear(); }); REFS = []; save(); render(); toast('모두 지웠습니다'); }
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) ACT[a.dataset.act](a.dataset.k, a.dataset.id); });
const onQ = e => { if (e.target.id === 'iq' && !e.isComposing) { UI.iq = e.target.value; render(); } };
document.addEventListener('input', onQ); document.addEventListener('compositionend', onQ);
document.addEventListener('change', e => { if (e.target.id === 'dev') { S.device = e.target.value.trim(); save(); $('#sub').textContent = S.device || '현장에서 찍고, ERP로 보내기'; toast('저장했습니다'); } });
document.addEventListener('visibilitychange', () => { if (document.hidden) stopCam(); else if (camTop()) startCam(); });

render(); loadRefs().then(render);
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
