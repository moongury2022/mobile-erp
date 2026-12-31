'use strict';

// 업무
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
// 사용자 그룹은 표시 순서만 바꾼다.
const GROUPS = {
  log: { l: '물류', d: '입고·출고·이동·실사', tasks: ['matin', 'ship', 'move', 'count'], today: [['matin', '오늘 입고'], ['ship', '오늘 출고']], ic: TASKS.ship.ic },
  prod: { l: '생산', d: '생산실적·자재투입', tasks: ['prod', 'matout'], today: [['prod', '오늘 실적'], ['matout', '오늘 투입']], ic: TASKS.prod.ic }
};
const myTasks = () => GROUPS[S.group] ? GROUPS[S.group].tasks : Object.keys(TASKS);
const otherTasks = () => Object.keys(TASKS).filter(k => !myTasks().includes(k));
const taskKeys = () => [...myTasks(), ...otherTasks()];

const FIELDS = {
  date: '일자', name: '품명', code: '품번', spec: '규격', unit: '단위', type: '품목자산분류', qty: '수량(양품)', bad: '불량수량', total: '생산수량(양품+불량)', lot: 'LOT 번호',
  wh: '창고', loc: '위치', toWh: '도착 창고', toLoc: '도착 위치', partner: '거래처', wo: '작업지시번호', wc: '워크센터', proc: '공정', worker: '작업자', ref: '참조번호', memo: '메모', raw: '스캔한 코드', no: '수집번호', time: '수집시각', fix: '고정값', blank: '(빈 열)'
};
// h 머리, r 표, c 확인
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
// 기기 번호로 수집·전송번호 충돌 방지
const newDid = () => [...crypto.getRandomValues(new Uint8Array(5))].map(x => '23456789ABCDEFGHJKMNPQRSTUVWXYZ'[x % 31]).join('');
// tmp 미확인 이름, seq 일별 순번
const blank = () => ({ did: newDid(), device: '', group: '', items: [], lists: { wh: [], loc: [], partner: [], wc: [], proc: [], worker: [] }, codes: {}, tmp: {}, seq: {}, recs: [], batches: [], maps: {}, screens: {}, head: {}, last: 'prod', opt: { plus: false }, relay: null });
let S;
const SAMPLE = 'RM-001,RM-002,FG-100,PK-001,FG-200';
function readCaptured(row) {
  if (row && row.h == null) row = {...row,h:{}};
  const v = row?.ts;
  if (typeof v !== 'string') return row;
  // 시간대가 없는 값은 지역을 추측하지 않는다.
  if (/^\d{13}$/.test(v)) return {...row,ts:Number(v)};
  if (!/^\d{4}-\d\d-\d\dT([01]\d|2[0-3]):[0-5]\d:[0-5]\d(\.\d{1,3})?(Z|[+-]\d\d:\d\d)$/.test(v) || !workDate(v.slice(0,10))) return row;
  const ts = Date.parse(v);
  return Number.isFinite(ts) ? {...row,ts} : row;
}
function serialDay(value) {
  if (typeof value !== 'string' && !Number.isSafeInteger(value)) return '';
  const s=String(value);
  const d=/^\d{1,6}$/.test(s) ? s.padStart(6,'0') : /^20\d{6}$/.test(s) ? s.slice(2) :
    /^20\d\d-\d\d-\d\d$/.test(s) ? s.slice(2).replaceAll('-','') : '';
  return d && workDate('20'+d.slice(0,2)+'-'+d.slice(2,4)+'-'+d.slice(4)) ? d : '';
}
function hydrate(d) {
  const b = blank(), s = { demo: (d.items || []).map(i => i.code).join() === SAMPLE, ...b, ...d, lists: { ...b.lists, ...d.lists }, opt: { ...b.opt, ...d.opt } };
  // 옛 백업에서 마지막 순번만 빠졌거나 남은 기록보다 작을 수 있다.
  let seq = { ...s.seq, d:serialDay(s.seq?.d) };
  for (const k of ['r', 'b']) if (typeof seq[k] === 'string' && /^\d+$/.test(seq[k])) seq[k] = Number(seq[k]);
  const seen = no => {
    if (typeof no !== 'string' || !no.startsWith(s.did + '-')) return;
    const m = /^(\d{6})-(B?)(\d+)$/.exec(no.slice(s.did.length + 1));
    if (!m || !serialDay(m[1]) || !Number.isSafeInteger(+m[3])) return;
    const day = m[1], k = m[2] ? 'b' : 'r';
    if (!seq.d || seq.d < day) seq = { d: day };
    if (seq.d === day && !(seq[k] >= +m[3])) seq[k] = +m[3];
  };
  if (Array.isArray(s.recs)) for (const r of s.recs) seen(r?.no);
  if (Array.isArray(s.batches)) for (const batch of s.batches) seen(batch?.no);
  if (Array.isArray(s.recs)) s.recs = s.recs.map(readCaptured);
  s.seq = seq;
  return s;
}
function storedState(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw Error('자료 형식을 확인하세요.');
  // 기기 자료도 복원 파일과 같은 목록과 번호 규칙으로 검사한다.
  checkBackup({app:'mcap',state:{items:[], ...d}});
  return hydrate(d);
}
function loadState() {
  const raw = localStorage.getItem(KEY);
  if (raw !== null) return storedState(JSON.parse(raw));
  if (localStorage.getItem(KEYE) !== null) throw Error('잠금 정보를 찾을 수 없습니다.');
  const n = blank();
  try { // 예전 직접 등록분만 승계
    const o = JSON.parse(localStorage.getItem('mlog-v1'));
    if (o) {
      n.items = (o.items || []).filter(i => !/^880123400/.test(i.barcode || '')).map(i => ({ id: i.id, name: i.name, code: i.code || '', spec: i.spec || '', unit: i.unit || '', type: '', lot: false, barcodes: i.barcode ? [i.barcode] : [] }));
      if (n.items.length) { n.lists.wh = (o.warehouses || []).map(w => w.name); n.lists.partner = (o.partners || []).map(p => p.name); }
    }
  } catch (e) {}
  return n;
}
const locked = () => Lock.on() && !Lock.key;
let writing = Promise.resolve();
const noSpace = () => { alertUI('저장 공간이 부족해 저장하지 못했습니다. ERP 저장을 확인한 자료만 정리하고 다시 시도하세요.'); return false; };
const nearFull = () => (localStorage.getItem(Lock.on() ? KEYE : KEY) || '').length > 3.5e6;
async function stopWindow() {
  for (const id of packs.keys()) unload(id);
  dead = true; activeHead = null; while (layers.length) dropLayer(topLayer());
  const el = $('#lock'); el.hidden = false; el.innerHTML = '<div><h2>다른 창에서 열었습니다</h2><p class="note">자료가 지워지지 않도록 이 창을 멈췄습니다. 다른 창에서 이어서 작업하세요.</p><button class="btn primary" style="width:100%;margin-top:18px">여기서 다시 열기</button></div>';
  $('button', el).onclick = () => location.reload();
  await writing; Lock.key = null; S = blank(); REFS = []; $('#view').innerHTML = '';
}
// 옛 자료에 없던 칸은 실패한 입력을 되돌릴 때 함께 뺀다.
function undoEdit(row, old, patch) {
  for (const k of Object.keys(patch)) {
    if (Object.hasOwn(old, k)) row[k] = old[k]; else delete row[k];
  }
}
function canWrite() {
  if (dead || locked()) return false;
  // 창이 살아 있는 동안 저장소만 비워져도 평문 저장으로 돌아가지 않는다.
  if (Lock.key && (!Lock.on() || localStorage.getItem(KEYE) === null)) {
    alertUI('잠금 자료가 사라져 저장하지 못했습니다. 창을 닫기 전에 설정에서 암호를 넣어 백업하세요.');
    return false;
  }
  return true;
}
// 암호화하는 사이 저장소가 비워지거나 다른 값으로 바뀔 수 있다.
function watchStorage() {
  const tag = localStorage.getItem(LOCK), data = localStorage.getItem(KEYE), key = Lock.key;
  return () => {
    if (dead) return false;
    if (key && key === Lock.key && tag && tag === localStorage.getItem(LOCK) && data && data === localStorage.getItem(KEYE)) return true;
    alertUI('기기에 저장된 자료가 달라져 쓰지 않았습니다. 다른 창과 백업을 확인하세요.');
    return false;
  };
}
let wholeSave = 0;
function save() { // 잠금 쓰기는 성공까지 기다린다.
  if (!canWrite()) return false;
  wholeSave++;
  const j = JSON.stringify(S);
  if (Lock.on()) return writing = writing.then(previous => {
    // 다른 화면에서 앞선 저장을 되돌렸으면 그 값이 섞인 사본을 쓰지 않는다.
    if (previous === false && j !== JSON.stringify(S)) {
      if (!dead) alertUI('앞선 저장이 취소되어 이 자료도 저장하지 못했습니다. 입력을 확인하고 다시 저장하세요.');
      return false;
    }
    return Lock.write(j, watchStorage());
  }).then(ok => ok !== false, () => dead ? false : noSpace());
  try { localStorage.setItem(KEY, j); return true; } catch (e) { return noSpace(); }
}
// 화면과 다음 작업에 쓸 값은 실제 기록이 끝난 뒤 한 번만 바꾼다.
function saveFields(fields, done, failed, replace = false) {
  const state = S, key = Lock.key;
  const finish = ok => {
    if (!ok) { if (!dead && S === state) failed?.(); return false; }
    if (replace) S = fields; else Object.assign(state, fields);
    done?.(); return true;
  };
  if (!canWrite()) return finish(false);
  const snapshot = () => JSON.stringify(replace ? fields : { ...state, ...fields });
  if (!Lock.on()) {
    try { localStorage.setItem(KEY, snapshot()); } catch (e) { return finish(noSpace()); }
    return finish(true);
  }
  // 서로 다른 설정을 연달아 저장하면 앞 작업이 반영된 뒤 다음 본문을 만든다.
  const epoch = wholeSave, names = Object.keys(fields), original = names.map(k => state[k]);
  const same = () => !dead && S === state && Lock.key === key && Lock.on() && wholeSave === epoch;
  const changed = () => { if (!dead) toast('자료가 바뀌었습니다. 다시 확인하고 저장하세요.', 4000); return false; };
  const job = writing.then(async () => {
    if (!same() || names.some((k, i) => state[k] !== original[i])) return changed();
    const before = JSON.stringify(state), current = watchStorage();
    const out = await Lock.seal(enc8(snapshot()), key);
    if (!current()) return false;
    if (!same() || before !== JSON.stringify(state)) return changed();
    localStorage.setItem(KEYE, toB64(out.iv) + '.' + toB64(out.ct));
    return true;
  }).catch(() => dead ? false : noSpace());
  writing = job;
  return job.then(finish);
}

// 다른 탭이 DB 갱신을 막아 키는 분리한다.
const _db = {}, STORES = { 'mcap-packs':d=>d.createObjectStore('packs'), mcap: d => { d.createObjectStore('photos'); d.createObjectStore('refs', { keyPath: 'id' }); }, 'mcap-keys': d => { d.createObjectStore('keys'); } };
const db = n => _db[n] || (_db[n] = new Promise((res, rej) => { const r = indexedDB.open(n); r.onupgradeneeded = () => STORES[n](r.result); r.onsuccess = () => res(r.result); r.onerror = () => { delete _db[n]; rej(r.error); }; }));
const idb = async (store, mode, fn) => { const d = await db(store === 'packs' ? pref : store === 'keys' ? 'mcap-keys' : 'mcap'); return new Promise((res, rej) => { const t = d.transaction(store, mode), q = fn(t.objectStore(store)); t.oncomplete = () => res(q && q.result); t.onabort = t.onerror = () => rej(t.error || new Error('사진 또는 키 저장이 중단됐습니다.')); }); };
let REFS = [];
const refsOf = id => REFS.filter(r => r.itemId === id);
const loadRefs = async () => { const l = await idb('refs', 'readonly', s => s.getAll()).catch(() => []) || []; REFS = (await Promise.all(l.map(o => openRef(o).catch(() => null)))).filter(Boolean); };

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 십진수의 다섯째 자리가 5일 때 곱셈 오차로 버리지 않는다.
const num = v => { const n = parseFloat(String(v ?? '').replace(/,/g, '')); if (!Number.isFinite(n)) return 0; if (Number.isInteger(n)) return n; const [d, e = 0] = String(n).split('e'); return Math.round(Number(d + 'e' + (+e + 4))) / 1e4; };
const qf = n => num(n).toLocaleString('ko-KR', { maximumFractionDigits: 4 });
const pad = (n, w = 2) => String(n).padStart(w, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const workDate = v => typeof v === 'string' && /^(?!0000)\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v;
const hm = ts => { const d = new Date(ts); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const I = id => I.byId ? I.byId.get(id) : S.items.find(i => i.id === id);
const empty = m => `<div class="empty">${m}</div>`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nameOrder = new Intl.Collator('ko', { numeric: true });
const byName = (a, b) => nameOrder.compare(a.name,b.name);
let toastT;
function toast(m, ms = 2200) { const t = $('#toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), Math.max(ms, Math.min(7000, 800 + t.textContent.length * 90))); } // 긴 안내는 읽을 만큼 더 보여 준다
let actx;
function beep(ok = true) {
  try { actx = actx || new AudioContext(); const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = ok ? 1400 : 380; g.gain.value = .12; o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + (ok ? .08 : .25)); } catch (e) {}
  if (navigator.vibrate) navigator.vibrate(ok ? 60 : [80, 60, 80]);
}

// 뒤로 한 장씩 닫기
// 열린 창 뒤의 단추는 탐색 대상에서도 뺀다.
function layerAccess(){
  const locked=!$('#lock').hidden,top=topLayer();
  for(const el of $$('body>header,body>main,body>nav'))el.inert=locked||!!top;
  for(const el of $$('#cam,.sheet'))el.inert=locked||!top||Number(el.style.zIndex)!==top.z||el.classList.contains('sheet')&&!el.classList.contains('open');
}
const watchLayer=new MutationObserver(layerAccess);
watchLayer.observe($('#layers'),{childList:true});
for(const el of [$('#lock'),$('#cam')])watchLayer.observe(el,{attributes:true,attributeFilter:['hidden','style']});
// 글자를 키우면 아래 메뉴가 높아지므로 본문 끝의 여백도 맞춘다.
new ResizeObserver(()=>document.documentElement.style.setProperty('--nav',$('#nav').offsetHeight+'px')).observe($('#nav'));
const layers = []; let spare = 0, flushing = false;
function pushLayer(L) { layers.push(L); L.z = 20 + layers.length; if (spare > 0) spare--; else history.pushState({ l: 1 }, ''); return L; }
function dropLayer(L) { const i = layers.indexOf(L); if (i < 0) return; layers.splice(i, 1); spare++; L.hide(); }
const topLayer = () => layers[layers.length - 1];
window.addEventListener('popstate', () => {
  if (flushing) { flushing = false; return; }
  if (topLayer()?.busy?.()) { history.pushState({l:1}, ''); return toast('저장 중입니다. 잠시 기다려 주세요'); }
  if (layers.length) return layers.pop().hide();
  if (spare > 0) { spare--; if (spare > 0) { const n = spare; spare = 0; flushing = true; history.go(-n); } }
});
function openSheet(title, draw, onClose, busy) {
  const el = document.createElement('div'); el.className = 'sheet';
  el.innerHTML = '<div class="bg"></div><div class="panel"><div class="sh"><h2></h2><button aria-label="닫기">✕</button></div><div class="body"></div></div>';
  const opener = document.activeElement;
  const L = pushLayer({ busy, hide() {
    const restore = el.contains(document.activeElement);
    el.classList.remove('open'); layerAccess();
    if (restore && opener?.isConnected && !opener.closest('[inert]')) opener.focus({preventScroll:true});
    setTimeout(() => el.remove(), 230); if (onClose) onClose();
  } });
  el.style.zIndex = L.z; $('#layers').append(el);
  const sh = { el, body: $('.body', el), close: () => dropLayer(L), title: t => { $('h2', el).textContent = t; }, draw(fn = draw) {
    fn(sh.body, sh);
    const footer=sh.body.lastElementChild;
    if(!footer?.matches('.btns')||!footer.querySelector('#e-save,#h-ok,#b-go'))return;
    // 아래 단추와 입력칸의 스크롤 영역을 분리해 서로 가리지 않게 한다.
    const scroll=document.createElement('div');scroll.className='sheet-scroll';
    while(sh.body.firstChild!==footer)scroll.append(sh.body.firstChild);
    footer.before(scroll);
  } };
  el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  $('h2',el).id='sheet-'+uid();el.setAttribute('aria-labelledby',$('h2',el).id);
  sh.title(title); $('.bg', el).onclick = $('.sh button', el).onclick = () => busy?.() ? toast('저장 중입니다. 잠시 기다려 주세요') : sh.close();
  sh.draw(); el.offsetWidth; el.classList.add('open');
  layerAccess();
  // 창을 겹쳐 열어도 보조 기기의 읽기 시작점은 맨 위 창이다.
  if (!el.inert && !el.contains(document.activeElement)) {
    el.tabIndex = -1;
    el.focus({preventScroll:true});
  }
  return sh;
}

// 작업 조건
function headOf(task) {
  const h = S.head[task]; if (!h) return { date: today() };
  return h._set === today() ? h : { ...h, date: today() };
}
const cleanHead = (task, h) => Object.fromEntries(TASKS[task].head.map(k => [k, h[k] || (k === 'date' ? today() : '')]));
const dateLabel = v => workDate(v) ? v.slice(v.slice(0,4) === today().slice(0,4) ? 5 : 0).replaceAll('-', '/') : v ? '일자 확인' : '';
const headText = (h, task) => TASKS[task].head.map(k => k === 'date' ? dateLabel(h.date) : h[k]).filter(Boolean).join(' · ');
function remember(h) { for (const [k, l] of Object.entries(HLIST)) if (h[k] && !S.lists[l].includes(h[k])) { S.lists[l] = [...S.lists[l], h[k]]; S.tmp[l] = [...(S.tmp[l] || []), h[k]]; } }
const headInput = (task, k, v) => {
  if (k === 'date') return `<label class="f">일자<input type="date" data-h="date" value="${esc(workDate(v) ? v : '')}"></label>`;
  const need = TASKS[task].need.includes(k) ? ' *' : '', l = HLIST[k], scan = k === 'wo' || k === 'ref' || k === 'loc';
  return `<div class="f">${HF[k]}${need}<div class="pick"><input data-h="${k}" aria-label="${HF[k]}" value="${esc(v || '')}" ${l ? `list="dl-${l}"` : ''} autocomplete="off">${scan ? `<button type="button" data-hscan="${k}" aria-label="${HF[k]} 찍기">📷</button>` : ''}</div></div>`;
};
const dataLists = () => Object.keys(LISTS).map(l => `<datalist id="dl-${l}">${S.lists[l].map(x => `<option value="${esc(x)}">`).join('')}</datalist>`).join('');
function bindHeadScan(b) { $$('[data-hscan]', b).forEach(x => x.onclick = async () => { const c = await scanOnce(HF[x.dataset.hscan] + ' 찍기', x => !resolveCode(S.items, x).item); if (c) $(`[data-h="${x.dataset.hscan}"]`, b).value = c.trim(); }); }
const readHead = b => Object.fromEntries($$('[data-h]', b).map(i => [i.dataset.h, i.value.trim()]));

let activeHead = null;
function headReady(task) {
  if (!activeHead || activeHead.task !== task) return false;
  if (activeHead.head !== S.head[task] || activeHead.head._set !== today()) {
    activeHead = null; return false;
  }
  return true;
}
function headSheet(task, next) {
  if (activeHead?.task !== task) activeHead = null;
  let busy = false;
  openSheet(`${TASKS[task].l} 작업 조건`, (b, sh) => {
    const day = today(), h = headOf(task);
    const old = S.head[task]?._set;
    const note =
      old && !workDate(old) ? '이전 설정 날짜를 읽지 못했습니다. 오늘 작업할 날짜와 조건을 다시 확인하세요.' :
      old && old !== day ? `${dateLabel(old)}에 정한 조건입니다. 오늘도 맞는지 확인해 주세요. 일자는 오늘로 바꿨으니 야간작업이면 고쳐 주세요.` :
      '날짜와 작업 조건을 확인하세요.';
    b.innerHTML = `<p class="${old && old !== day ? 'warnbox' : 'note'}" style="margin:0 2px 12px">${esc(note)}</p>
      ${TASKS[task].head.map(k => headInput(task, k, h[k])).join('')}${dataLists()}
      <div class="btns"><button class="btn primary" id="h-ok">${next ? '저장하고 찍기' : '저장'}</button></div>`;
    bindHeadScan(b);
    const changedDay = () => {
      const draft = readHead(b);
      if (draft.date === day) draft.date = today();
      sh.draw();
      for (const input of $$('[data-h]', b)) input.value = draft[input.dataset.h];
      camHeadText(); toast('날짜가 바뀌어 작업을 시작하지 않았습니다. 날짜와 작업 조건을 확인하세요.');
    };
    const commit = async after => {
      if (busy || dead || locked()) return;
      if (today() !== day) return changedDay();
      const prev = S.head[task], state = S, prevLists = S.lists, prevTmp = S.tmp;
      const fields = readHead(b);
      if (!workDate(fields.date)) return toast('작업일을 확인하세요.');
      const n = cleanHead(task, fields);
      busy = true;
      $$('button', b).forEach(x => x.disabled = true);
      const copy = lists => Object.fromEntries(Object.entries(lists).map(([key, list]) => [key, list.slice()]));
      S.lists = copy(prevLists); S.tmp = copy(prevTmp);
      remember(n);
      const head = S.head[task] = { ...n, _set: day };
      const ok = await save();
      busy = false;
      if (dead || state !== S || S.head[task] !== head) return;
      if (!ok) {
        if (prev) S.head[task] = prev; else delete S.head[task];
        S.lists = prevLists; S.tmp = prevTmp;
        $$('button', b).forEach(x => x.disabled = false);
        return;
      }
      if (!sh.el.classList.contains('open')) return;
      if (day !== today()) return changedDay();
      activeHead = {task, head}; after?.();
      sh.close(); render(); camHeadText(); if (next) next();
    };
    $('#h-ok', b).onclick = () => commit();
    hook('headForm',{task,b,sh,next,commit});
  });
}
function startTask(task) {
  return saveFields({ last:task }, () => {
    if (headReady(task)) collect(task); else headSheet(task, () => collect(task));
  });
}

// 카메라
// 실행 전 SHA-256 대조
const CDN = 'https://cdn.jsdelivr.net/npm/', CDNW = 'https://fastly.jsdelivr.net/npm/', VIS = CDN + '@mediapipe/tasks-vision@1.5.0/', JST = 'text/javascript';
const LIB = {
  bar: [CDN + 'barcode-detector@3.2.6/dist/iife/ponyfill.js', 'PjMnuFjBw7RXuzDJyLbJJ2R9NNyfFeu/NqdJ85lbKWw='], barW: [CDNW + 'zxing-wasm@3.1.9/dist/reader/zxing_reader.wasm', 'mDVM1lPKRd2HVnPDSrSw6ZVnLz7adY1qt5oe2Ld4EfE='],
  qr: [CDN + 'zxing-wasm@3.1.9/dist/iife/writer/index.js', 'xdMJgXcQ8I+pZRXTBasgInDV1EZMa9d2Ptm7MYYu2FM='], qrW: [CDNW + 'zxing-wasm@3.1.9/dist/writer/zxing_writer.wasm', 'NgJE8K4Yu9soX4n3bpOuTMnBmDwazOxz4rK76lmkSGw='],
  vis: [VIS + 'vision_bundle.mjs', 'hBJD+ubodaq8FO4VeO24yj63GKqikUaF3tua0Zil5D4='], visJs: [VIS + 'wasm/vision_wasm_internal.js', 'Z7StZ5RJcSs3EfKXmlgPiTmA4F5szsdMiRSQlDh+2LQ='], visW: [VIS + 'wasm/vision_wasm_internal.wasm', 'GaUhI/EwEbwQZVbVxA9d7aki4BIg67msypsscpK9ASI='],
  model: ['https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/1/mobilenet_v3_small.tflite', 'u7tMUaVaU5Ba8drsmVyhquNVBG+IObuMn1zpJxOUvEA=']
};
const photoLibs = () => [LIB.vis, LIB.visJs, LIB.visW, LIB.model];
const libErr = m => e => { throw /원본과/.test(e.message) ? e : new Error(m); };
const loadScript = async lib => { const src = await verifiedUrl(...lib, JST); await new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.append(s); }); };
let detP = null, embP = null, noNative = false;
const otherDetector = () => { noNative = true; detP = null; return detector(); }; // 내장 인식기 작동 여부 확인
function detector() {
  return detP || (detP = (async () => {
    try { if (!noNative && 'BarcodeDetector' in window) { const f = (await BarcodeDetector.getSupportedFormats()).filter(x => x !== 'unknown'); if (f.length) return new BarcodeDetector({ formats: f }); } } catch (e) {}
    const [wasmBinary] = await Promise.all([verified(...LIB.barW), window.BarcodeDetectionAPI || loadScript(LIB.bar)]); BarcodeDetectionAPI.prepareZXingModule({ overrides: { wasmBinary } });
    return new BarcodeDetectionAPI.BarcodeDetector({ formats: ['code_128', 'code_39', 'code_93', 'codabar', 'ean_13', 'ean_8', 'upc_a', 'upc_e', 'itf', 'qr_code', 'data_matrix', 'pdf417', 'aztec'] });
  })().catch(e => { detP = null; return libErr('인식 기능을 내려받지 못했습니다. 인터넷 연결을 확인하세요')(e); }));
}
function embedder() {
  return embP || (embP = (async () => {
    const [m, wasmLoaderPath, wasmBinaryPath, model] = await Promise.all([verifiedUrl(...LIB.vis, JST).then(u => import(u)), verifiedUrl(...LIB.visJs, JST), verifiedUrl(...LIB.visW, 'application/wasm'), verified(...LIB.model)]);
    return m.ImageEmbedder.createFromOptions({ wasmLoaderPath, wasmBinaryPath }, { baseOptions: { modelAssetBuffer: new Uint8Array(model), delegate: 'CPU' }, runningMode: 'IMAGE', l2Normalize: true });
  })().catch(e => { embP = null; return libErr('사진 인식 기능을 받지 못했습니다. 저장한 자료는 남아 있으니 인터넷에 연결해 다시 받으세요.')(e); }));
}
const Cam = { cfgs: [], stream: null, run: 0, torch: false, zoom: 1 };
const camTop = () => Cam.cfgs[Cam.cfgs.length - 1];
const camMsg = m => { $('#cam-msg').textContent = m; };
function camPaint() {
  const c = camTop(), el = $('#cam'); el.hidden = !c; if (!c) return;
  el.style.zIndex = c.layer.z; el.classList.toggle('photo', c.mode === 'photo');
  $('#cam-title').textContent = c.title; $('#cam-mode').hidden = !c.collect;
  $$('#cam-mode button').forEach(b => b.classList.toggle('on', b.dataset.k === c.mode));
  $$('#cam-mode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===c.mode));
  $('#cam-plus').setAttribute('aria-pressed',!!S.opt.plus);
  $('#cam-search').hidden = !c.collect; $('#cam-plus').hidden = !c.collect || c.mode === 'photo' || !!TASKS[c.collect].bad;
  $('#cam-plus').textContent = S.opt.plus ? '⚡ 1개씩 켜짐' : '⚡ 1개씩'; $('#cam-plus').classList.toggle('on', S.opt.plus);
  camHeadText();
  if (Cam.stream) camMsg(c.mode === 'photo' ? '자재·제품이 네모 안에 꽉 차게 찍어 주세요' : c.hint || '바코드를 네모 안에 맞춰 주세요');
}
function camHeadText() {
  const c = camTop(); if (!c) return;
  const e = $('#cam-head'), task = c.collect;
  e.hidden = !task;
  if (task) e.textContent = headReady(task) ? (hook('headLabel',{task}) || '').replace(/.+/,s=>s+' · ') + (headText(headOf(task), task) || '작업 조건 없음') + ' ✎' : '날짜와 조건 다시 확인 ✎';
}
function watchHeadDay() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  setTimeout(() => { camHeadText(); watchHeadDay(); }, midnight - now + 50);
}
watchHeadDay();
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
  } catch (e) { if (run === Cam.run) camMsg('카메라를 쓸 수 없습니다. 카메라를 허용하거나 아래에서 코드 입력 또는 사진 파일을 고르세요.'); return; }
  let det, bad = 0; try { det = await detector(); } catch (e) { return camMsg(e.message); }
  while (run === Cam.run && Cam.stream) {
    const c = camTop(), v = $('#cam-v');
    if (c && topLayer() === c.layer && c.mode === 'bar' && v.readyState >= 2) {
      try { const r = await det.detect(v); bad = 0; if (camTop() === c && topLayer() === c.layer) camSeen(r.map(x => x.rawValue).filter(x => x && scanAllowed(x) && (!c.accept || c.accept(x))), c); }
      catch (e) { if (!noNative && ++bad > 8) try { det = await otherDetector(); } catch (x) { return camMsg(x.message); } }
    }
    for (const x of Cam.cfgs) if (topLayer() !== x.layer) x.recent.forEach((t, k) => x.recent.set(k, performance.now()));
    await sleep(110);
  }
}
function stopCam() { Cam.run++; if (Cam.stream) Cam.stream.getTracks().forEach(t => t.stop()); Cam.stream = null; $('#cam-v').srcObject = null; }
// 라벨에 바코드가 여러 개(품목·LOT)일 수 있어 0.3초 동안 함께 모은다. 이미 읽은 코드는 화면에서 벗어났다 와야 다시 읽는다
function scanAllowed(value) {
  // 탭·줄바꿈과 GS1 구분자는 라벨을 나누는 데 쓴다.
  if (typeof value==='string' && value.length<=8192 && !/[\x00-\x08\x0b\x0c\x0e-\x1c\x1e-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(value)) return true;
  toast('코드가 너무 길거나 읽을 수 없어 넣지 않았습니다. 바코드를 확인하고 다시 찍으세요.');
  return false;
}
function camSeen(codes, c) {
  const now = performance.now(), old = codes.filter(x => c.recent.has(x) && now - c.recent.get(x) < 1200), fresh = codes.filter(x => !old.includes(x));
  old.forEach(x => c.recent.set(x, now));
  if (c.buf) fresh.forEach(x => c.buf.codes.add(x));
  else if (fresh.length) {
    if (old.length && !fresh.some(x => resolveCode(S.items, x).item)) return fresh.forEach(x => c.recent.set(x, now));
    c.buf = { t: now, codes: new Set(fresh) };
  }
  if (c.buf && now - c.buf.t >= 300) { const l = [...c.buf.codes]; c.buf = null; camFire(l, c); }
}
function camFire(codes, c) {
  codes=codes.filter(scanAllowed);
  if (!codes.length) return;
  const code = codes.find(x => resolveCode(S.items, x).item) || codes[0], now = performance.now();
  codes.forEach(x => c.recent.set(x, now));
  $('#cam').classList.add('hit'); setTimeout(() => $('#cam').classList.remove('hit'), 250);
  c.onCode(code, codes.filter(x => x !== code));
}
function scanOnce(title, accept, purpose) { return new Promise(res => { let got = null; const c = openCam({ title, accept, purpose, onCode: x => { if (accept && !accept(x)) { beep(false); return camMsg('다른 코드입니다. 다시 찍어 주세요'); } beep(); got = x; c.close(); }, onClose: () => res(got) }); }); }

const pickTab = names => new Promise(res => {
  let at = -1;
  const sh = openSheet('어느 시트를 읽을까요?', b => {
    b.innerHTML = `<div class="menu">${names.map((n, i) => `<button data-sheet="${i}">${esc(n)}</button>`).join('')}</div>`;
    $$('[data-sheet]', b).forEach(x => x.onclick = () => { at = +x.dataset.sheet; sh.close(); });
  }, () => res(at));
});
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
// 메모리가 큰 원본은 바로 비운다.
async function shotFromFile(file, keep) { const b = await createImageBitmap(file, { imageOrientation: 'from-image' }), s = Math.min(b.width, b.height), r = await shotFrom(b, b.width, b.height, { s, x: (b.width - s) / 2, y: (b.height - s) / 2 }); if (keep) r.bmp = b; else b.close(); return r; }
const askFile = (accept, multiple, capture) => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.multiple = !!multiple; if (capture) i.setAttribute('capture', 'environment'); i.onchange = () => res([...i.files]); i.oncancel = () => res([]); i.click(); });

$('#cam-mode').onclick = e => { const b = e.target.closest('button'); if (b) { camTop().mode = b.dataset.k; camPaint(); if (b.dataset.k === 'photo') embedder().catch(e => camMsg(e.message)); } };
$('#cam-ok').onclick = () => { const v = $('#cam-code').value.trim(); if (v && scanAllowed(v)) { $('#cam-code').value = ''; $('#cam-code').blur(); camTop().onCode(v, []); } };
$('#cam-code').onkeydown = e => { if (e.key === 'Enter') $('#cam-ok').onclick(); };
$('#cam-plus').onclick = () => saveFields({opt:{...S.opt,plus:!S.opt.plus}}, () => {
  camPaint(); toast(S.opt.plus ? '찍을 때마다 1개씩 더합니다' : '찍을 때마다 수량을 입력합니다');
});
$('#cam-search').onclick = () => { const c = camTop(); pickItem('품목 선택', it => beginEntry({ task: c.collect, itemId: it.id, via: 'manual' })); };
$('#cam-shot').onclick = async () => { const c = camTop(), s = await shotFromVideo(); if (!s) return toast('아직 사진을 찍지 못했습니다. 화면이 보이면 다시 찍으세요.'); beep(); c.onPhoto(s); };
$('#cam-file').onclick = async () => {
  const c = camTop(), [file] = await askFile('image/*'); if (!file) return;
  try { await camFile(c, file); } catch (e) { toast('사진을 읽지 못했습니다: ' + e.message); }
};
async function camFile(c, file) {
  const s = await shotFromFile(file, c.mode !== 'photo');
  if (c.mode === 'photo') return c.onPhoto(s);
  const find = async d => (await d.detect(s.bmp)).map(x => x.rawValue).filter(Boolean);
  let r; try { r = await find(await detector()); } catch (e) { if (noNative) throw e; r = await find(await otherDetector()); } finally { s.bmp.close(); }
  if (!r.length) { beep(false); return toast('사진에서 바코드를 찾지 못했습니다. 바코드가 선명한 사진을 고르세요.'); }
  camFire(r, c);
}
// 스캐너는 Enter로 끝난다.
let kb = '', kbT = 0;
function keyboardInput(e) {
  if (e.type==='visibilitychange') kb='';
  if (dead || locked() || !packs.size || ![...packs.values()].some(p=>p.f.keyboard)) return false;
  kb='';
  const reset = e.defaultPrevented || document.hidden || e.type==='focusin' || e.type==='visibilitychange' ||
    [document.activeElement,...e.composedPath()].some(el=>el?.isContentEditable || el?.matches?.('input,textarea,select,[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"]'));
  const result=hook('keyboard',reset ? {type:'reset'} : {
    type:e.type, key:e.key, code:e.code, data:e.data, time:e.timeStamp, composing:e.isComposing,
    ctrl:e.ctrlKey, alt:e.altKey, meta:e.metaKey, repeat:e.repeat
  });
  if (result==='take' && e.cancelable) e.preventDefault();
  return true;
}
for (const type of ['compositionstart','compositionupdate','compositionend','focusin','visibilitychange']) document.addEventListener(type,keyboardInput);
document.addEventListener('keydown', e => {
  if (keyboardInput(e)) return;
  if (document.hidden || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || e.ctrlKey || e.altKey || e.metaKey || dead || locked()) return;
  const now = performance.now(); if (now - kbT > 120) kb = ''; kbT = now;
  if (e.key === 'Enter') {
    const c = camTop(), code = kb; kb = ''; if (code.length < 3) return; e.preventDefault();
    if (!scanAllowed(code)) return;
    if (c && topLayer() === c.layer) c.onCode(code, []); else if (!layers.length) beginScan(S.last, code, []);
    else { beep(false); toast('방금 찍은 바코드는 저장되지 않았습니다. 열린 창을 저장하거나 닫고 다시 찍으세요', 3500); }
  } else if (e.key.length === 1) { if (e.key === ' ' && kb) e.preventDefault(); if (kb.length<=8192) kb += e.key; } // 코드 속 빈칸이 방금 누른 단추를 다시 누르지 않게
});

// 사진 인식
async function embed(canvas) { const r = (await embedder()).embed(canvas); return Float32Array.from(r.embeddings[0].floatEmbedding); }
function rank(vec) {
  const best = new Map();
  for (const r of REFS) { if (!I(r.itemId)) continue; let s = 0; for (let i = 0; i < vec.length; i++) s += vec[i] * r.vec[i]; const b = best.get(r.itemId); if (!b || s > b.sim) best.set(r.itemId, { itemId: r.itemId, sim: s, thumb: r.thumb }); }
  return [...best.values()].sort((a, b) => b.sim - a.sim).slice(0, 4);
}
const MAXREF = 12;
async function addRef(itemId, vec, thumb) {
  const mine = refsOf(itemId); if (mine.length >= MAXREF) return false;
  const r = { id: uid(), itemId, vec, thumb }, p = await packRef(r); await idb('refs', 'readwrite', s => s.put(p)); REFS.push(r); return true;
}
async function delRef(id) { await idb('refs', 'readwrite', s => s.delete(id)); REFS = REFS.filter(r => r.id !== id); }
function photoSheet(task, shot) {
  let vec = null, cands = null, err = '';
  const sh = openSheet('사진으로 품목 찾기', (b, sh) => {
    const trained = new Set(REFS.map(r => r.itemId)).size, learn = $('#ph-learn', b)?.checked !== false; // 살펴보는 동안 끈 것을 지킨다
    const lv = (c, i) => { const gap = c.sim - (cands[i + 1]?.sim ?? 0); return i === 0 && c.sim > .8 && gap > .08 ? '매우 비슷함' : c.sim > .6 ? '비슷함' : '불확실'; };
    b.innerHTML = `<img class="shot" src="${shot.thumb}" alt="">
      ${err ? `<div class="warnbox">${esc(err)}</div>` : !cands ? empty('사진을 살펴보는 중…<br>처음 한 번은 인식 기능(약 18MB)을 내려받습니다') : cands.length ? `<p class="lbl" style="margin-bottom:8px">맞는 품목을 눌러 주세요 (사진을 등록한 ${trained}개 품목 중에서 찾음)</p>${cands[0].sim < .55 ? '<div class="warnbox">확실한 후보가 없습니다. 아래에 없으면 다른 품목 선택을 눌러 주세요.</div>' : ''}${cands.map((c, i) => `<button class="cand ${i ? '' : 'top'}" data-c="${c.itemId}"><img src="${c.thumb}" alt=""><span class="main"><b>${esc(I(c.itemId).name)}</b><small>${esc([I(c.itemId).code, I(c.itemId).spec].filter(Boolean).join(' · '))}</small></span><span class="amt"><small style="font-size:13px">${lv(c, i)}</small><small>${Math.round(Math.max(0, c.sim) * 100)}%</small></span></button>`).join('')}` : '<div class="warnbox">아직 사진을 등록한 품목이 없습니다. 아래에서 품목을 고르면 이 사진을 기억해 두고, 다음부터 후보로 보여 줍니다.</div>'}
      <label class="chk"><input type="checkbox" id="ph-learn" ${learn ? 'checked' : ''}>고른 품목의 사진으로 기억하기</label>
      <div class="btns"><button class="btn ${cands && !cands.length ? 'primary' : ''}" id="ph-other">🔎 다른 품목 선택</button><button class="btn" id="ph-none">품목 미확인으로 저장</button></div>`;
    const choose = async id => {
      const learn = $('#ph-learn', b).checked && vec; sh.close();
      if (learn) await addRef(id, vec, shot.thumb).catch(() => {});
      beginEntry({ task, itemId: id, via: 'photo', blob: shot.blob });
    };
    $$('[data-c]', b).forEach(x => x.onclick = () => choose(x.dataset.c));
    $('#ph-other', b).onclick = () => pickItem('품목 선택', it => choose(it.id));
    $('#ph-none', b).onclick = () => { sh.close(); beginEntry({ task, itemId: '', via: 'photo', blob: shot.blob }); };
  });
  embed(shot.crop).then(v => { vec = v; cands = rank(v); }).catch(e => { err = e.message; cands = []; }).finally(() => { if (sh.el.isConnected) sh.draw(); });
  return sh;
}

// 수집
function collect(task) {
  openCam({ title: TASKS[task].l, collect: task, onCode: (c, extra) => beginScan(task, c, extra), onPhoto: s => photoSheet(task, s) });
}
// 기록을 지워도 순번은 재사용하지 않는다.
const seqNo = (kind, prefix, w, state = S) => { const d = today().slice(2).replace(/-/g, ''); if (!(state.seq.d >= d)) state.seq = { d }; state.seq[kind] = (state.seq[kind] || 0) + 1; return `${state.did}-${state.seq.d}-${prefix}${pad(state.seq[kind], w)}`; };
// 뒤에 다른 번호까지 발급됐다면 그 번호를 되돌리지 않는다.
function reserveNo(next) {
  const owner = S, before = { ...S.seq }, no = next(), after = JSON.stringify(S.seq);
  return { no, cancel() {
    if (!dead && S === owner && JSON.stringify(S.seq) === after) S.seq = before;
  } };
}
const nextNo = () => seqNo('r', '', 3), nextBatchNo = () => seqNo('b', 'B', 2);
const shortNo = n => String(n || '').replace(/^[2-9A-Z]{5}-/, '');
// 대기 중 바뀐 값만 보여 주고, 적용하지 않으면 이 한 건을 넘긴다.
function scanCheck(task) {
  const state = S, key = Lock.key, before = cleanHead(task, headOf(task)), tag = hook('recordTag',{task});
  return () => {
    if (dead || locked() || !$('#lock').hidden || S !== state || Lock.key !== key) return false;
    const after = cleanHead(task, headOf(task)), now = hook('recordTag',{task});
    const diff = TASKS[task].head.filter(k => before[k] !== after[k])
      .map(k => dialogText(HF[k])+' · '+(before[k] || dialogText('없음'))+' → '+(after[k] || dialogText('없음')));
    if (tag !== now) diff.unshift((tag || dialogText('지시 없음'))+' → '+(now || dialogText('지시 없음')));
    if (!diff.length) return true;
    // 입력한 이름에 줄바꿈이나 안내와 같은 말이 있어도 그대로 보여 준다.
    const title = dialogText(TASKS[task].l)+' '+dialogText('찍은 뒤 작업 조건이 바뀌었습니다.');
    if (confirm([title, ...diff, dialogText('바뀐 조건으로 이 건을 넣을까요?')].join('\n'))) return true;
    beep(false); toast('방금 찍은 바코드는 저장되지 않았습니다. 조건을 확인하고 다시 찍으세요.', 4000);
    return false;
  };
}
function beginScan(task, code, extra) {
  if (!headReady(task)) return headSheet(task, () => beginScan(task, code, extra));
  return onScan(task, code, extra);
}
function onScan(task, code, extra) {
  if (S.head[task]?._set !== today()) return headSheet(task, () => beginScan(task, code, extra));
  hook('code',{task,code});
  const r = resolveCode(S.items, code);
  if (r.ambiguous) {
    beep(false);
    return pickItem('여러 품목이 맞습니다. 확인 후 고르세요', it => beginEntry({task,itemId:it.id,raw:code,via:'bar'}));
  }
  if (!r.item) { beep(false); return unknownSheet(task, code, r); }
  beep();
  if (r.needsQty) toast('상자 수량을 확인해 직접 입력하세요.', 4000);
  if (!r.needsQty && S.opt.plus && !TASKS[task].bad && (r.gs1 || !r.qty)) return plusOne(task, r, code); // 추정 수량은 사람이 확인
  beginEntry({ task, itemId: r.item.id, qty: r.qty || '', lot: r.lot, raw: code, via: 'bar', extra });
}
// 찍을 때의 이름. 설정의 이름을 나중에 바꿔도 자료에는 그대로 남는다.
const scannedBy = () => { const who = clean(S.device); return who ? { who } : {}; };
async function plusOne(task, r, code) {
  if (Lock.on()) {
    const check = scanCheck(task);
    for (let w; w !== writing;) await (w = writing); // 앞선 실패 복구 후 더한다.
    if (!check()) return;
  }
  const h = cleanHead(task, headOf(task)), k = JSON.stringify(h);
  const tag = hook('recordTag',{task});
  const keepRaw = mapOf(task).some(c => c[1] === 'raw'), by = scannedBy();
  let rec = S.recs.find(x => x.status === 'new' && x.task === task && (x.tag || '') === tag && x.itemId === r.item.id && (!keepRaw || x.raw === code) && (x.lot || '') === (r.lot || '') && (x.who === undefined || x.who === by.who) && JSON.stringify(x.h) === k); const old = rec && { ...rec };
  if (rec && issues(rec).stop.length) {
    beep(false); return toast('더하지 않았습니다. 모은 자료에서 기존 수량을 먼저 고치세요.', 4500);
  }
  const qty = num(num(rec?.qty) + (r.qty || 1));
  if (!proceed('beforeSave',{task,tag,id:rec?.id,itemId:r.item.id,qty,lot:r.lot,h})) return;
  const ticket = !rec && reserveNo(nextNo);
  if (rec) { rec.qty = qty; rec.ts = Date.now(); }
  else S.recs.push(rec = { id: uid(), no: ticket.no, ts: Date.now(), task, ...by, ...(tag ? {tag} : {}), itemId: r.item.id, raw: code, qty: r.qty || 1, bad: 0, lot: r.lot || '', memo: '', h, via: 'bar', status: 'new', photo: false });
  let ok = save(); if (ok.then) ok = await ok;
  if (!ok) {
    if (old) Object.assign(rec, old);
    else { S.recs = S.recs.filter(x => x !== rec); ticket.cancel(); }
    return;
  }
  const msg=hook('saved',rec);
  camMsg(msg || `${r.item.name}  +${r.qty || 1}  →  ${qf(rec.qty)}${r.item.unit || ''}`); toast(msg || `✔ ${r.item.name} ${qf(rec.qty)}${r.item.unit || ''}`); if (!camTop()) render();
}
// 복합 라벨의 품목 부분은 사람이 선택
const codeParts = (code, r) => r.tokens.length > 1 ? [...new Set([...r.tokens.filter(x => x.length > 2), code])] : [];
const partChips = (parts, code, key) => `<p class="lbl">이 코드에서 <b>품목</b>을 뜻하는 부분을 고르세요</p><div class="chips" style="flex-wrap:wrap;margin-top:6px">${parts.map(p => `<button data-p="${esc(p)}" aria-pressed="${p === key}" class="${p === key ? 'on' : ''}">${esc(p === code ? '전체' : p)}</button>`).join('')}</div>`;
function saveCodes(item, barcodes, done) {
  if (!S.items.includes(item)) return toast('품목이 바뀌었습니다. 다시 열어 주세요.');
  const items = S.items.map(i => i === item ? { ...i, barcodes } : i);
  const original = S.items;
  return saveFields({ items }, () => {
    // 열린 상세 창과 수량 창도 같은 품목을 보고 있다.
    item.barcodes = barcodes; S.items = original;
    done();
  });
}
function unknownSheet(task, code, r) {
  const parts = codeParts(code, r); let key = parts.length ? '' : r.key;
  const shotP = camTop() && Cam.stream ? shotFromVideo() : null;
  openSheet('등록되지 않은 코드', (b, sh) => {
    b.innerHTML = `<div class="box" style="margin-bottom:12px"><p class="lbl">읽은 코드</p><b style="word-break:break-all;font-size:17px">${esc(code)}</b></div>
      ${parts.length ? partChips(parts, code, key) : ''}
      <div class="btns"><button class="btn primary" id="u-link">품목에 연결하기</button></div>
      <p class="note" style="margin-bottom:12px">한 번 연결하면 다음부터 이 바코드를 바로 알아봅니다.</p>
      <div class="btns"><button class="btn" id="u-none">품목 미확인으로 저장</button></div>
      <p class="note">급하면 수량과 사진만 남기고, 품목은 사무실에서 고를 수 있습니다.</p>`;
    $$('[data-p]', b).forEach(x => x.onclick = () => { key = x.dataset.p; sh.draw(); });
    $('#u-link', b).onclick = () => !key ? toast('품목을 뜻하는 부분을 먼저 고르세요') : pickItem(`'${key.length > 18 ? key.slice(0, 18) + '…' : key}' 연결할 품목`, it => {
      saveCodes(it, [...new Set([...(it.barcodes || []), key])], () => {
        sh.close(); toast(`${it.name}에 연결했습니다`);
        beginEntry({ task, itemId: it.id, qty: r.qty || '', lot: r.lot, raw: code, via: 'bar' });
      });
    }, { create: true });
    $('#u-none', b).onclick = async () => { const s = await shotP; sh.close(); beginEntry({ task, itemId: '', qty: r.qty || '', lot: r.lot, raw: code, via: 'bar', blob: s && s.blob }); };
  });
}
function pickItem(title, cb, opt = {}) {
  openSheet(title, (b, sh) => {
    b.innerHTML = `<div class="bar"><input type="search" id="pk-q" placeholder="품명·품번·규격" autocomplete="off"></div><div class="list" id="pk-l"></div>${opt.create ? '<div class="btns"><button class="btn" id="pk-new">+ 새 품목으로 등록</button></div>' : ''}`;
    const recent = [...new Set(S.recs.slice(-40).reverse().map(r => r.itemId))];
    const draw = () => {
      const q = $('#pk-q', b).value.trim().normalize().toLowerCase().split(/\s+/).filter(Boolean);
      const l = S.items.filter(i => { const t = [i.name, i.code, i.spec].join(' ').normalize().toLowerCase(); return q.every(w => t.includes(w)); }).sort((x, y) => q.length ? byName(x, y) : ((recent.indexOf(x.id) + 1 || 999) - (recent.indexOf(y.id) + 1 || 999)) || byName(x, y));
      $('#pk-l', b).innerHTML = l.slice(0, 60).map(i => `<button class="row" data-id="${i.id}"><span class="main"><b>${esc(i.name)}${hook('itemNote',i.id)}</b><small>${esc([i.code, i.spec].filter(Boolean).join(' · '))}</small></span><span class="amt"><small>${esc(i.unit)}</small></span></button>`).join('') || empty(S.items.length ? '검색 결과가 없습니다' : '등록된 품목이 없습니다.<br>품목에서 ERP 품목을 먼저 가져오세요.');
    };
    $('#pk-q', b).oninput = draw; draw();
    $('#pk-l', b).onclick = e => { const r = e.target.closest('[data-id]'); if (r) { sh.close(); cb(I(r.dataset.id)); } };
    if (opt.create) $('#pk-new', b).onclick = () => itemEdit(null, it => { sh.close(); cb(it); });
  });
}
// 목록에서 지운 이름도 재확인
const unsure = (l, v) => (S.tmp[l] || []).includes(v) || !S.lists[l].includes(v);
const tmpNames = r => { const used = mapOf(r.task).map(c => c[1]); return Object.entries(HLIST).filter(([k, l]) => r.h[k] && used.includes(k) && unsure(l, r.h[k])).map(([k, l]) => [k, l, r.h[k]]); };
const validAmount = v => {
  if (typeof v !== 'number' && (typeof v !== 'string' || !/^\+?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(v.trim()))) return false;
  const n = typeof v === 'number' ? v : Number(v.replace(/,/g, ''));
  return n >= 0 && n === num(n) && Number.isSafeInteger(Math.round(n * 1e4));
};
const validCapture = ts => Number.isSafeInteger(ts) && Number.isFinite(new Date(ts).getTime());
function issues(r) {
  const it = I(r.itemId), T = TASKS[r.task], stop = [], warn = [];
  if (!it) stop.push('품목 미확인');
  if (!workDate(r.h.date)) stop.push('작업일 확인');
  if (!validAmount(r.qty) || (r.bad != null && r.bad !== '' && (!validAmount(r.bad) || (!T.bad && num(r.bad))))) stop.push('수량·불량을 다시 확인하세요');
  else if (!(num(r.qty) > 0 || (T.bad && num(r.bad) > 0) || (T.zero && r.qty !== '' && num(r.qty) === 0))) stop.push('수량 없음');
  if (!validCapture(r.ts)) stop.push('수집 시각 확인');
  if (it && it.lot && !clean(r.lot)) warn.push('LOT 없음');
  for (const k of T.need) if (!clean(r.h[k])) warn.push(HF[k] + ' 없음');
  if (it && !clean(it.code)) warn.push('품번 없음');
  if (num(r.qty) >= 1e7 || num(r.bad) >= 1e7) warn.push('수량이 너무 큼');
  for (const [k, l] of tmpNames(r)) warn.push(`${HF[k]} 이름 확인`);
  return { stop, warn, all: [...stop, ...warn] };
}

function beginEntry(d) {
  if (!headReady(d.task)) return headSheet(d.task, () => beginEntry(d));
  return entrySheet(d, S.head[d.task]);
}
function entrySheet(d, confirmed) {
  const rec = d.rec, task = rec ? rec.task : d.task, T = TASKS[task], locked = rec && rec.status !== 'new';
  let itemId = rec ? rec.itemId : d.itemId, blob = d.blob || null, h = rec ? { ...rec.h } : cleanHead(task, headOf(task)), photoUrl = '', busy = false, keep = () => {};
  const id = rec ? rec.id : uid(), tag = rec ? rec.tag : hook('recordTag',{task});
  const v = rec || { qty: d.qty || '', bad: '', lot: d.lot || '', memo: '' };
  const cur = { qty: v.qty, bad: v.bad || '', lot: v.lot, memo: v.memo };
  const extra = (d.extra || []).filter(x => !resolveCode(S.items, x).item);
  const sh = openSheet(rec ? `${T.l} ${shortNo(rec.no)}` : T.l, (b, sh) => {
    const frozen = hook('headLabel',{task});
    const it = locked ? itemAtSend(rec) : I(itemId), ref = it && !locked && refsOf(it.id)[0];
    b.innerHTML = `${locked ? `<div class="warnbox">묶음에 들어 있어 고칠 수 없습니다. ERP에 입력하지 않은 경우에만 ‘ERP 보내기’에서 묶음을 되돌리세요.</div>` : ''}
      <button class="itembox ${it ? '' : 'none'}" id="e-item">${photoUrl || ref ? `<img src="${photoUrl || ref.thumb}" alt="">` : ''}<span class="main"><b>${it ? esc(it.name) : '품목 미확인 — 눌러서 고르기'}</b><small>${it ? esc([it.code, it.spec].filter(Boolean).join(' · ')) : ''}</small>${(rec ? rec.raw : d.raw) ? `<small>코드 ${esc(rec ? rec.raw : d.raw)}</small>` : ''}</span></button>
      <div class="lbl">${T.q}${it && it.unit ? ` (${esc(it.unit)})` : ''}</div>
      <div class="qty"><button type="button" data-d="-1" aria-label="수량 1 빼기">−</button><input id="e-qty" aria-label="${esc(T.q)}" type="number" inputmode="decimal" value="${esc(cur.qty)}" placeholder="0"><button type="button" data-d="1" aria-label="수량 1 더하기">+</button></div>
      <div class="quick">${[10, 50, 100, 500].map(n => `<button type="button" data-d="${n}">+${n}</button>`).join('')}<button type="button" data-d="0">지우기</button></div>
      ${T.bad ? `<label class="f">불량 수량<input id="e-bad" type="number" inputmode="decimal" value="${esc(cur.bad)}" placeholder="0"></label>` : ''}
      <div class="f">LOT 번호${it && it.lot ? ' <b class="low">(LOT 관리 품목)</b>' : ''}<div class="pick"><input id="e-lot" aria-label="LOT 번호" value="${esc(cur.lot)}" autocomplete="off" autocapitalize="characters"><button type="button" id="e-lscan" aria-label="LOT 찍기">📷</button></div></div>
      ${extra.length ? `<div class="quick">${extra.map(x => `<button type="button" data-lot="${esc(x)}">함께 읽은 코드를 LOT로: ${esc(x)}</button>`).join('')}</div>` : ''}
      <label class="f">메모<input id="e-memo" value="${esc(cur.memo)}"></label>
      ${rec ? `<details style="margin-bottom:10px"><summary class="lbl" style="padding:6px 2px">작업 조건: ${esc(headText(h, task) || '없음')} ${frozen ? '('+esc(frozen)+')' : '(눌러서 수정)'}</summary><div style="padding-top:10px">${T.head.map(k => headInput(task, k, h[k])).join('')}${dataLists()}</div></details>` : `<p class="note" style="margin:0 2px 10px">${frozen ? esc(frozen)+' · ' : ''}작업 조건: ${esc(headText(h, task) || '없음')}</p>`}
      ${photoUrl ? `<img class="shot" src="${photoUrl}" alt="첨부 사진">` : ''}
      ${locked ? '' : `<div class="btns"><button class="btn small" id="e-photo">📷 ${photoUrl ? '사진 바꾸기' : '사진 첨부'}</button></div>
      <div class="btns">${rec ? '<button class="btn danger" id="e-del">삭제</button>' : ''}<button class="btn primary" id="e-save">${rec ? '저장' : camTop() ? '저장하고 더 찍기' : '저장'}</button></div>`}`;
    const f = s => $(s, b); keep = () => { cur.qty = f('#e-qty').value; if (T.bad) cur.bad = f('#e-bad').value; cur.lot = f('#e-lot').value; cur.memo = f('#e-memo').value; if (rec && !frozen) h = { ...h, ...readHead(b) }; };
    hook('entryForm',{task,id,itemId,tag,b,locked});
    if (locked) { $$('input', b).forEach(x => x.disabled = true); $$('.qty button,.quick button,.pick button', b).forEach(x => x.disabled = true); return; }
    if (frozen) $$('[data-h],[data-hscan]',b).forEach(x=>x.disabled=true); else bindHeadScan(b);
    f('#e-qty').onfocus = e => e.target.select();
    $$('[data-d]', b).forEach(x => x.onclick = () => { const n = +x.dataset.d; f('#e-qty').value = n ? Math.max(0, num(num(f('#e-qty').value) + n)) : ''; });
    $$('[data-lot]', b).forEach(x => x.onclick = () => { f('#e-lot').value = x.dataset.lot; });
    f('#e-item').onclick = () => { keep(); pickItem('품목 선택', x => {
      const prev = I(itemId);
      if (prev && prev.id !== x.id && prev.unit !== x.unit && (cur.qty !== '' || cur.bad !== '')) {
        if (!confirmUI(`단위가 바뀝니다. ${prev.unit || '단위 없음'} → ${x.unit || '단위 없음'}\n수량을 지우고 새 품목을 고를까요?`)) return;
        cur.qty = cur.bad = '';
      }
      itemId = x.id; sh.draw();
    }); };
    f('#e-lscan').onclick = async () => { const c = await scanOnce('LOT 찍기', x => { const r = resolveCode(S.items, x); return !r.item || !!r.lot; }); if (c) {
      const r = resolveCode(S.items, c); // 품목이 없으면 바코드 전체가 LOT다(20261231/01)
      f('#e-lot').value = (r.item || r.gs1 || sureCut(c)) && r.lot || lotOnly(c);
      f('#e-lot').dispatchEvent(new Event('input',{bubbles:true}));
    } };
    f('#e-photo').onclick = async () => { const [file] = await askFile('image/*', false, true); if (!file) return; try { blob = (await shotFromFile(file)).blob; } catch (e) { return toast('사진을 읽지 못했습니다. 다른 사진을 골라 주세요', 3000); } keep(); if (photoUrl) URL.revokeObjectURL(photoUrl); photoUrl = URL.createObjectURL(blob); sh.draw(); };
    const needsHead = () => confirmed && (!headReady(task) || S.head[task] !== confirmed);
    const checkAgain = () => headSheet(task, () => {
      confirmed = S.head[task]; h = cleanHead(task, headOf(task)); sh.draw();
    });
    f('#e-save').onclick = async () => {
      if (busy) return; keep();
      if (needsHead()) return checkAgain();
      if (!h.date && rec && workDate(rec.h.date)) {
        if (!confirmUI(`일자가 비었습니다. 원래 작업일 ${rec.h.date}로 저장할까요?`)) return;
      } else if (!workDate(h.date)) return toast('작업일을 확인하세요.');
      const qty = cur.qty === '' ? '' : num(cur.qty), bad = num(cur.bad);
      if (qty < 0 || bad < 0) return toast('수량이 음수여서 저장하지 않았습니다. 0 이상으로 고치세요');
      if ([cur.qty, cur.bad].some(v => v && (!Number.isFinite(+v) || (+v !== 0 && num(v) === 0)))) return toast('0으로 바뀌는 수량입니다. 소수 넷째 자리까지만 입력하세요');
      if (!(qty > 0 || bad > 0 || (T.zero && qty === 0))) { f('#e-qty').focus(); return toast('수량을 입력하세요'); }
      if ([cur.qty, cur.bad].some(v => v && !Number.isSafeInteger(Math.round(+v * 1e4)))) {
        return toast('그대로 저장할 수 없는 수량입니다. 크기와 소수 넷째 자리까지 확인하세요.', 4500);
      }
      const changes = [cur.qty, cur.bad].map((v,i) => v && num(v) !== +v ? `${i ? '불량' : '수량'} ${v} → ${num(v)}` : '').filter(Boolean);
      if (changes.length && !confirmUI(changes.join('\n') + '\n소수 넷째 자리까지 반올림해 저장할까요?')) return;
      const o = { itemId, ...(tag ? {tag} : {}), qty: qty || 0, bad, lot: cur.lot.trim(), memo: cur.memo.trim(), h: rec && frozen ? rec.h : cleanHead(task, { ...h, date: h.date || rec?.h.date }) }, old = rec && { ...rec };
      if (!proceed('beforeSave',{task,id,...o})) return;
      const btn = f('#e-save'), label = btn.textContent; btn.disabled = busy = true; btn.textContent = '저장 중…';
      let prior;
      const undoPhoto = async () => {
        if (o.photo && !dead) try { await idb('photos', 'readwrite', s => prior ? s.put(prior, id) : s.delete(id)); } catch (e) { toast('이전 사진을 복구하지 못해 첨부 사진이 다를 수 있습니다. 보내기 전에 사진을 확인하세요.', 5000); }
      };
      if (blob) { try { prior = await idb('photos', 'readonly', s => s.get(id)); const p = await packBlob(blob); await idb('photos', 'readwrite', s => s.put(p, id)); o.photo = true; } catch (e) { if (!confirmUI('사진을 저장하지 못했습니다. 사진은 빼고 자료만 저장할까요?')) { btn.disabled = busy = false; btn.textContent = label; return; } } }
      if (needsHead()) {
        await undoPhoto();
        btn.disabled = busy = false; btn.textContent = label;
        return checkAgain();
      }
      const owner = S, before = {seq:{...S.seq}, lists:{...S.lists}, tmp:{...S.tmp}};
      remember(o.h);
      if (rec) Object.assign(rec, o); else S.recs.push({ id, no: nextNo(), ts: Date.now(), task, ...scannedBy(), raw: d.raw || '', via: d.via || 'manual', status: 'new', photo: false, ...o });
      if (!await save()) {
        if (S === owner && !dead) {
          Object.assign(S, before);
          if (rec) undoEdit(rec, old, o); else S.recs = S.recs.filter(r => r.id !== id);
        }
        await undoPhoto();
        btn.disabled = busy = false; btn.textContent = label; return;
      }
      const msg=hook('saved',rec || S.recs.find(x=>x.id===id));
      sh.close(); render(); const n = S.recs.filter(r => r.status === 'new' && r.task === task).length;
      toast(msg || (rec ? '수정했습니다' : `✔ ${I(itemId)?.name || '품목 미확인'} ${qf(o.qty)} 저장`)); camPaint(); if (camTop()?.collect === task) camMsg(msg || `보내기 대기 ${n}건 · 다음 바코드를 비춰 주세요`);
      if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
    };
    if (rec) f('#e-del').onclick = async () => {
      if (busy || !confirmUI('이 자료와 첨부 사진을 지울까요?')) return;
      const owner = S, recs = S.recs; busy = true; S.recs = recs.filter(r => r !== rec);
      if (!await save()) { if (!dead && S === owner) S.recs = recs; busy = false; return; }
      sh.close(); render();
      try { await idb('photos', 'readwrite', s => s.delete(rec.id)); toast('삭제했습니다'); } catch (e) { toast('목록에서 지웠지만 사진이 기기에 남았습니다. 기기를 넘기기 전에 관리자에게 알리세요.', 4500); }
    };
  }, () => { if (photoUrl) URL.revokeObjectURL(photoUrl); }, () => busy);
  if (blob) { photoUrl = URL.createObjectURL(blob); sh.draw(); }
  else if (rec && rec.photo) idb('photos', 'readonly', s => s.get(rec.id)).then(openBlob).then(p => { if (p && sh.el.isConnected) { keep(); photoUrl = URL.createObjectURL(p); sh.draw(); } }).catch(() => {});
}

// ERP 전송
function cell(r, f) {
  const it = I(r.itemId) || {};
  switch (f) {
    case 'name': case 'code': case 'spec': case 'unit': case 'type': return it[f] || '';
    case 'qty': return num(r.qty);
    case 'bad': return TASKS[r.task].bad ? num(r.bad) : '';
    case 'total': return num(num(r.qty) + num(r.bad));
    case 'memo': return [r.tag,r.memo].filter(Boolean).join(' ');
    case 'lot': case 'raw': case 'no': return r[f] || '';
    case 'time': return hm(r.ts);
    case 'blank': return '';
    default: return r.h[f] || '';
  }
}
function mergeRecs(recs) {
  const m = new Map(), keys = new Map();
  for (const r of recs) {
    if (!keys.has(r.task)) keys.set(r.task, mapOf(r.task).map(c => c[1]).filter(k => ['raw','no','time'].includes(k)));
    const shown = keys.get(r.task).map(k => cell(r, k));
    const head = Object.keys(r.h).sort().map(k => [k, r.h[k]]);
    const k = JSON.stringify([r.task, r.itemId, r.lot, head, shown, r.tag || '']), x = m.get(k);
    if (!x) m.set(k, { ...r, nos: [r.no] }); else { x.nos.push(r.no); x.qty = num(num(x.qty) + num(r.qty)); x.bad = num(num(x.bad) + num(r.bad)); if (r.memo && !(x.memo || '').split(' / ').includes(r.memo)) x.memo = [x.memo, r.memo].filter(Boolean).join(' / '); }
  }
  return [...m.values()];
}
function relayMap(task) {
  const m = mapOf(task);
  if (!m.some(c=>c[1]==='code')) for (const c of m) if (c[1]==='name') c[2]='r';
  return m;
}
function tableGroups(task, recs, merge) {
  const heads = relayMap(task).filter(c => c[2] === 'h' && c[1] !== 'blank');
  if (!merge || heads.some(c => FTYPE[c[1]] === 'number')) return recs.map(r => ({...r, nos:[r.no]}));
  const groups = new Map();
  for (const r of recs) {
    const k = JSON.stringify(heads.map(c => clean(c[1] === 'fix' ? c[3] : cell(r,c[1]))));
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(r);
  }
  return [...groups.values()].flatMap(mergeRecs);
}
function tableOf(task, recs, merge) { const m = mapOf(task), rs = tableGroups(task,recs,merge); return { head: m.map(c => clean(c[0])), rows: rs.map(r => m.map(c => clean(c[1] === 'fix' ? c[3] : cell(r, c[1])))) }; }
const batchRecs = b => b.ids.map(id => S.recs.find(r => r.id === id)).filter(Boolean);
const batchTable = b => b.table || tableOf(b.task, batchRecs(b), b.merge); // 묶은 뒤 수정해도 본문은 유지

// 중계 형식은 RELAY.md 참고
// 머리가 같으면 한 문서
const clean = v => typeof v === 'number' ? v : String(v ?? '').normalize('NFC').replace(/[\u0000-\u001f\u007f\u200b-\u200d\ufeff]+/g, ' ').replace(/\u00a0/g, ' ').trim();
function buildDocs(no, task, recs, merge) {
  const cols = relayMap(task).map(([label, field, role, fix]) => ({ label: clean(label), field, type: FTYPE[field] || 'text', role, fix }));
  // 전송번호로 중복 확인
  const val = (c, r) => clean(c.field === 'fix' ? c.fix : cell(r, c.field)), put = (c, r, id) => c.field === 'memo' ? [val(c, r), `[${id}]`].filter(Boolean).join(' ') : val(c, r), hc = cols.filter(c => c.role === 'h' && c.field !== 'blank'), rc = cols.filter(c => c.role !== 'h'), g = new Map();
  // 수량 머리는 한 번만 입력하므로 각 기록을 한 문서로 보낸다.
  const single = hc.some(c => c.type === 'number');
  for (const r of recs) { const k = single ? r : JSON.stringify(hc.map(c => val(c, r))); g.has(k) ? g.get(k).push(r) : g.set(k, [r]); }
  return [...g.values()].map((rs, n) => {
    const docId = `${no}-${n + 1}`, ls = merge ? mergeRecs(rs) : rs.map(r => ({ ...r, nos: [r.no] })), codes = {}, sum = f => rs.reduce((a, r) => a + Math.round(num(r[f]) * 1e4), 0) / 1e4;
    for (const c of cols) { const l = HLIST[c.field]; if (l) for (const r of rs) { const v = r.h[c.field], x = v && S.codes[l] && S.codes[l][v]; if (x) (codes[c.field] = codes[c.field] || {})[clean(v)] = x; } }
    const ts = rs.map(r => r.ts);
    return {
      docId, task, taskName: TASKS[task].l, screen: S.screens[task] || '',
      head: hc.map(c => ({ label: c.label, field: c.field, type: c.type, value: put(c, rs[0], docId) })),
      columns: rc.map(c => ({ label: c.label, field: c.field, type: c.type, role: c.role === 'c' ? 'check' : 'input' })),
      rows: ls.map(r => rc.map(c => put(c, r, docId))),
      ...(ls.some(r=>r.tag) ? {references:ls.map(r=>clean(r.tag))} : {}),
      sources: ls.map(r => r.nos), codes, check: { rows: ls.length, qty: sum('qty'), bad: sum('bad') },
      by: { device: S.did, name: [...new Set(rs.map(r => r.who || clean(S.device)))].filter(Boolean).join(' · ') }, captured: { from: new Date(Math.min(...ts)).toISOString(), to: new Date(Math.max(...ts)).toISOString() }
    };
  });
}
const relayFile = b => JSON.stringify({ format: 'field-capture', version: 1, batch: b.no, createdAt: new Date(b.ts).toISOString(), docs: b.docs }, null, 1);
const preview = (t, n = 5) => `<div class="tblw"><table><tr>${t.head.map(h => `<th>${esc(h) || '&nbsp;'}</th>`).join('')}</tr>${t.rows.slice(0, n).map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table></div>${t.rows.length > n ? `<p class="note" style="margin:-4px 2px 10px">외 ${t.rows.length - n}줄</p>` : ''}`;
function makeBatch(task) {
  let merge = task !== 'prod', loose = false; // loose는 수동 입력용
  openSheet(`${TASKS[task].l} 보내기`, (b, sh) => {
    const pending = pend(task), include = pending.map(()=>true);
    const extra = hook('rowsForm',{task,b,loose,records:structuredClone(pending),
      filter:mask=>include.forEach((v,i)=>{ include[i]=v && mask[i]===true; })});
    const all = pending.filter((r,i)=>include[i]), chk = all.map(r => ({ r, i: issues(r) }));
    const stop = chk.filter(x => x.i.stop.length), warn = chk.filter(x => !x.i.stop.length && x.i.warn.length), ok = chk.filter(x => !x.i.stop.length && (loose || !x.i.warn.length)).map(x => x.r);
    const names = [...new Map(all.flatMap(tmpNames).map(([k, l, v]) => [l + v, [l, v]])).values()], docs = ok.length ? buildDocs('', task, ok, merge) : [];
    const line = x => `<button class="row" data-e="${x.r.id}"><span class="main"><b>${esc(I(x.r.itemId)?.name || x.r.raw || '품목 미확인')}</b><small class="w">${esc(x.i.all.join(', '))}</small></span><span class="amt">${qf(x.r.qty)}</span></button>`;
    b.innerHTML = `${extra}${stop.length ? `<h3 style="margin-top:0">⛔ 채워야 보낼 수 있음 (${stop.length})</h3><div class="list">${stop.map(line).join('')}</div><p class="note">이 자료는 이번 묶음에서 빠지고 대기 상태로 남습니다.</p>` : ''}
      ${names.length ? `<h3 ${stop.length ? '' : 'style="margin-top:0"'}>새로 적은 이름 (${names.length})</h3><p class="note" style="margin:0 2px 8px">ERP에 등록된 이름과 한 글자도 다르지 않은지 확인하고 눌러 주세요. 틀렸다면 아래 자료를 열어 고치세요.</p><div class="chips" style="flex-wrap:wrap">${names.map(([l, v]) => `<button data-nm="${l}" data-v="${esc(v)}">${LISTS[l]} · ${esc(v)} ✔</button>`).join('')}</div>` : ''}
      ${warn.length ? `<h3 ${stop.length || names.length ? '' : 'style="margin-top:0"'}>⚠ 확인이 필요함 (${warn.length})</h3><div class="list">${warn.slice(0, 20).map(line).join('')}</div>
      <label class="chk"><input type="checkbox" id="b-l" ${loose ? 'checked' : ''}>이대로 포함하기 (사람이 직접 입력할 때만)</label>` : ''}
      ${ok.length ? `<h3>ERP 입력 미리 보기</h3>${preview(tableOf(task, ok, merge))}
      ${hook('preview',{task,records:ok,merge})}
      <p class="note" style="margin:-4px 2px 8px">${docs[0].head.map(x => esc(x.label)).join('·') || '머리 칸'} 값이 같은 것끼리 나눠 ERP에 <b>${docs.length}번</b> 저장합니다.</p>
      ${docs[0].head.some(c => c.type === 'number') ? '<p class="note">수량이 머리에 있어 한 건씩 따로 보냅니다.</p>' : `<label class="chk"><input type="checkbox" id="b-m" ${merge ? 'checked' : ''}>같은 품목·LOT는 한 줄로 합치기</label>`}
      <div class="btns"><button class="btn small" id="b-map">열 순서 바꾸기</button></div>
      <div class="btns"><button class="btn primary" id="b-go">${ok.length}건 묶음 만들기 (보내기 전)</button></div>` : empty('보낼 수 있는 자료가 없습니다')}`;
    hook('previewForm',{b,refresh:()=>{ loose=false; sh.draw(); }});
    $$('[data-e]', b).forEach(x => x.onclick = () => entrySheet({ rec: S.recs.find(r => r.id === x.dataset.e) }));
    sh.el._refresh = () => { loose=false; sh.draw(); };
    $$('[data-nm]', b).forEach(x => x.onclick = () => {
      const l = x.dataset.nm, v = x.dataset.v;
      if (!confirmUI(`ERP에 '${v}'(으)로 똑같이 등록되어 있나요?`)) return;
      const tmp = { ...S.tmp, [l]:(S.tmp[l] || []).filter(y => y !== v) };
      const lists = { ...S.lists, [l]:[...new Set([...S.lists[l], v])] };
      return saveFields({ tmp, lists }, render);
    });
    if (warn.length) $('#b-l', b).onchange = e => { loose = e.target.checked; sh.draw(); };
    if (!ok.length) return;
    if ($('#b-m', b)) $('#b-m', b).onchange = e => { merge = e.target.checked; sh.draw(); };
    $('#b-map', b).onclick = () => mapSheet(task, () => sh.draw());
    $('#b-go', b).onclick = async e => {
      if (!proceed('beforeBatch',{task,records:ok,merge})) return;
      const btn = e.currentTarget; btn.disabled = true;
      const ticket = reserveNo(nextBatchNo), no = ticket.no, auto = !S.demo && !ok.some(r => issues(r).warn.length);
      const lines = ok.map(r=>r.tag ? {...r,tag:[r.tag,hook('batchNote',{task,tag:r.tag})].filter(Boolean).join(' · ')} : r);
      const bt = { id: uid(), no, task, ts: Date.now(), merge, ids: ok.map(r => r.id), status: 'sent', out: 0, table: tableOf(task, lines, merge), docs: auto ? buildDocs(no, task, lines, merge) : null };
      // 수동 양식에 품명이 없어도 이후의 품목 수정과 구별한다.
      bt.itemsAtSend = [...new Set(ok.map(r => r.itemId))].map(id => {
        const { name, code, spec, unit } = I(id);
        return { id, name, code, spec, unit };
      });
      ok.forEach(r => { r.status = 'sent'; r.batch = bt.id; }); S.batches.push(bt);
      if (!await save()) { ticket.cancel(); ok.forEach(r => { r.status = 'new'; delete r.batch; }); S.batches = S.batches.filter(x => x !== bt); btn.disabled = false; return; }
      sh.close(); render(); batchSheet(bt.id);
    };
  });
}
const fileName = (b, ext) => `${TASKS[b.task].l}_${ymd(new Date(b.ts))}_${b.no}.${ext}`;
const batchXlsx = b => { const t = batchTable(b); return makeXlsx([t.head, ...t.rows], TASKS[b.task].l); };
const batchTsv = (b, head) => { const t = batchTable(b), c = v => String(v).replace(/[\t\r\n]+/g, ' '); return [...(head ? [t.head] : []), ...t.rows].map(r => r.map(c).join('\t')).join('\r\n'); };
// 휴대폰 CSV의 수식·날짜 변환 방지
const xlText = v => !/^\d{4}-\d\d-\d\d$/.test(v) && (/^[=+\-@]./.test(v) || (/^(?=.*\d)[\d\s.,:/()%+-]*(e[+-]?\d+)?$/i.test(v) && !/^[1-9]\d{0,10}$/.test(v)) || /^(true|false)$/i.test(v) || /^\d{1,4}\s*[년월일시]/.test(v) || /^(\d{1,2}[\s-]?)?(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s.-]?\d{0,4}$/i.test(v));
const batchCsv = b => {
  const t = batchTable(b), q = s => `"${s.replace(/"/g, '""')}"`, c = v => { const s = String(v).replace(/[\t\r\n]+/g, ' '); return typeof v !== 'string' || !xlText(s) ? q(s) : s.length < 250 ? q(`="${s.replace(/"/g, '""')}"`) : q("'" + s); };
  return '\ufeff' + [t.head, ...t.rows].map(r => r.map(c).join(',')).join('\r\n');
};
function download(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }
async function shareBatch(b) {
  const x = new File([batchXlsx(b)], fileName(b, 'xlsx'), { type: XLSX_TYPE }), c = new File([batchCsv(b)], fileName(b, 'csv'), { type: 'text/csv' });
  return shareOrSave([x, c], x.name);
}
const dayTime = ts => (ymd(new Date(ts)) === today() ? '' : ymd(new Date(ts)) + ' ') + hm(ts);
// 받는 쪽에 도착했다는 뜻은 아니다. 예전 판에서 만든 묶음은 알 수 없어 적지 않는다.
const outText = b => b.status !== 'sent' || b.results || b.out === undefined ? '' : b.out ? '내보냄 ' + dayTime(b.out) : '아직 안 내보냄';
async function exported(no) {
  // 공유하는 사이 앱이 잠겼다 열리면 자료를 새로 읽으므로 번호로 다시 찾는다.
  const b = !dead && !locked() && S.batches.find(x => x.no === no);
  if (!b || b.status !== 'sent') return;
  const before = {...b};
  b.out = Date.now();
  if (!await save()) return undoEdit(b, before, {out:0});
  render();
}
const resultStatus = b => b.corrected ? '처리 종료 · 정정 자료 별도' : 'ERP 입력 완료';
const pcOf = relay => relay.spub?.slice(-16);
// 같은 자료를 두 번 옮기지 못하게 번호 뒤에 -R을 붙인다. 사진은 원래 자료에 남는다.
const resend = rs => rs.map(r => ({ ...r, h: {...r.h}, id: uid(), no: r.no + '-R', batch: undefined, status: 'new', photo: false }));
async function storeResult(b, results, extra = []) {
  const rs = batchRecs(b), before = {...b}, old = rs.map(r=>r.status);
  const closed = results.every(x=>x?.status === 'done' || x?.corrected);
  b.results = results;
  if (S.relay?.spub) b.pc = pcOf(S.relay);
  if (closed) {
    b.corrected = results.some(x=>x.corrected);
    b.status = 'done'; b.doneTs = Date.now();
    rs.forEach(r=>r.status='done');
  }
  S.recs.push(...extra);
  if (!await save()) {
    if (!dead) {
      for (const k of Object.keys(b)) if (!Object.hasOwn(before,k)) delete b[k];
      Object.assign(b,before); rs.forEach((r,i)=>r.status=old[i]);
      S.recs = S.recs.filter(r=>!extra.includes(r));
    }
    throw new Error('결과를 저장하지 못했습니다. 다시 받으세요');
  }
}
function batchSheet(id) {
  const B = S.batches.find(x => x.id === id); if (!B) return;
  const inErp = new Set();
  openSheet(`${TASKS[B.task].l} ${shortNo(B.no)}`, (b, sh) => {
    const t = batchTable(B), done = B.status === 'done', open = !S.relay || S.relay.plain, docs = B.no.startsWith(S.did + '-') && B.docs;
    // 등록을 해제했거나 PC나 휴대폰을 바꾸면 남은 결과를 받을 수 없다.
    const stuck = B.results && !done && (!S.relay || !docs || B.pc && B.pc !== pcOf(S.relay));
    const left = stuck ? B.docs.map((d, i) => i).filter(i => B.results[i]?.status !== 'done' && !B.results[i]?.corrected) : [];
    b.innerHTML = `${done ? `<div class="box" style="margin-bottom:12px"><b class="st-done">✔ ${resultStatus(B)}</b> <span class="lbl">${ymd(new Date(B.doneTs))} ${hm(B.doneTs)}</span></div>` : ''}
      ${outText(B) ? `<p class="lbl">${outText(B)}</p>` : ''}
      ${preview(t, 8)}
      ${hook('batch',{batch:B,table:t})}

      ${hook('detail',{batch:B})}
      ${stuck ? `<h3>결과를 더 받을 수 없는 묶음</h3>
      <p class="note">ERP 비고에서 아래 전송번호를 하나씩 찾아보세요. ERP에 있는 것만 표시하세요. 표시한 것은 완료로 남습니다.</p>
      ${left.map(i => { const d = B.docs[i]; return `<label class="chk"><input type="checkbox" data-in="${i}" ${inErp.has(i) ? 'checked' : ''}><span class="main"><b>${esc(d.docId)}</b><small>${esc(d.head.filter(x => x.field !== 'memo').map(x => x.value).filter(Boolean).join(' · ') || d.taskName)} · ${d.check.rows}줄 · ${qf(d.check.qty)}</small></span></label>`; }).join('')}
      <div class="btns"><button class="btn" id="x-mv">나머지 자료를 대기로 옮기기</button></div>` : B.results ? '<p class="note">확인 필요는 ERP에서 비고를 조회하세요. 결과가 모두 올 때까지 중계 PC에서 다시 확인하세요.</p>' : `
      ${done ? '' : `${open ? `<h3>1. 자료 옮기기</h3>
      <div class="btns" style="margin-top:0"><button class="btn primary" id="x-xl">엑셀 저장</button><button class="btn" id="x-sh">파일 공유</button></div>
      <div class="btns"><button class="btn" id="x-cp">복사 (ERP 표에 붙여넣기용)</button></div>
      <p class="note">복사는 제목 줄 없이 자료만 담습니다. ERP를 쓰는 PC에서는 엑셀 파일을 열어 자료 줄만 복사해 붙여넣으면 됩니다. 이 파일들은 암호화되지 않으니 회사에서 허용한 방법으로만 옮기세요.</p>` : ''}
      <h3>${open ? '' : '1. '}중계 PC로 보내기</h3>${docs ? `<div class="list">${docs.map(d => `<div class="row"><span class="main"><b>${esc(d.head.filter(x => x.field !== 'memo').map(x => x.value).filter(Boolean).join(' · ') || d.taskName)}</b><small>${esc(shortNo(d.docId))} · ${d.check.rows}줄</small></span><span class="amt">${qf(d.check.qty)}${d.check.bad ? `<small>불량 ${qf(d.check.bad)}</small>` : ''}</span></div>`).join('')}</div>
      ${S.relay ? `<div class="btns"><button class="btn ${open ? '' : 'primary'}" id="x-js">🔒 암호화해서 보내기 (ERP 저장 ${docs.length}번)</button></div><p class="note">‘${esc(S.relay.name)}’에서만 열 수 있습니다. 중간에 누가 파일을 가져가도 내용을 볼 수 없습니다.</p>` : '<div class="btns"><button class="btn" data-act="relay">중계 PC 등록하기</button></div>'}` : `<div class="warnbox">${S.demo ? '샘플 자료는 중계 PC로 보낼 수 없습니다.' : B.docs ? '다른 휴대폰에서 만든 묶음이라 이 휴대폰에서는 보낼 수 없습니다. 보내지 않았다면 되돌려 다시 만드세요.' : '확인이 필요한 자료가 들어 있거나 이전 버전에서 만든 묶음이라 자동입력용 파일은 만들 수 없습니다. ERP에 넣지 않았을 때만 되돌려 다시 만드세요.'}</div>`}
      <h3>2. ERP에 넣은 뒤</h3>`}
      <div class="btns" style="margin-top:0"><button class="btn" id="x-un">${done ? '완료 표시 취소' : '묶음 되돌리기'}</button>${done ? open ? '<button class="btn" id="x-xl">엑셀 다시 받기</button>' : '' : '<button class="btn green" id="x-ok">ERP 입력 완료</button>'}</div>
      ${done ? '' : '<p class="note">‘완료 전’에는 아직 보내지 않은 묶음도 있습니다. ERP에 저장한 뒤에만 완료로 표시하세요.</p>'}`}`;
    const f = s => $(s, b); sh.el._refresh = () => sh.draw();
    hook('detailForm',{b,sh,batch:B});
    $$('[data-in]', b).forEach(x => x.onchange = () => { x.checked ? inErp.add(+x.dataset.in) : inErp.delete(+x.dataset.in); });
    if (stuck) f('#x-mv').onclick = async e => {
      const btn = e.currentTarget, move = left.filter(i => !inErp.has(i)), nos = move.flatMap(i => B.docs[i].sources.flat());
      const rs = batchRecs(B).filter(r => nos.includes(r.no));
      if (rs.length !== nos.length || rs.some(r => S.recs.some(x => x.no === r.no + '-R'))) return toast('벌써 옮겼거나 자료가 서로 달라 옮기지 않았습니다. 모은 자료를 확인하세요', 4500);
      if (!confirmUI(move.length ? `ERP 비고에서 전송번호를 찾아보았나요?\n표시하지 않은 전송번호 ${move.length}개의 자료를 대기로 옮깁니다. ERP에 이미 있다면 두 번 들어가니 취소하세요.` : '모두 ERP에 있는 것으로 하고 이 묶음을 끝낼까요?')) return;
      btn.disabled = true;
      const results = B.docs.map((d, i) => left.includes(i) ? { docId: d.docId, status: 'check', at: Date.now(), erpNo: '', message: '', ...B.results[i], ...(inErp.has(i) ? { status: 'done' } : { corrected: true }) } : B.results[i]);
      try { await storeResult(B, results, resend(rs)); } catch (x) { btn.disabled = false; return; }
      sh.draw(); render(); toast(move.length ? '대기 상태로 되돌렸습니다' : '완료로 표시했습니다');
    };
    if (B.results) return;
    const send = via => proceed('beforeSend',{via,batch:B});
    if (open) f('#x-xl').onclick = () => { if (!send('xlsx')) return; download(fileName(B, 'xlsx'), batchXlsx(B)); toast('엑셀 파일을 저장했습니다'); return exported(B.no); };
    if (!done) {
      if (open) f('#x-sh').onclick = async () => { if (send('share') && await shareBatch(B)) await exported(B.no); };
      if (docs && S.relay) bindSealed(f('#x-js'), 'batch', B.no, shortNo(B.no), () => relayFile(B),
        () => S.batches.includes(B) && B.status === 'sent' && !B.results, () => send('relay'), () => exported(B.no));
      if (open) f('#x-cp').onclick = async () => { if (!send('copy')) return; try { await navigator.clipboard.writeText(batchTsv(B)); toast(`${t.rows.length}줄을 복사했습니다`); } catch (e) { return toast('복사하지 못했습니다. 묶음은 남아 있으니 엑셀로 저장하세요'); } return exported(B.no); };
      f('#x-ok').onclick = async e => {
        const btn = e.currentTarget; if (!confirmUI(`${t.rows.length}줄을 ERP에 모두 저장한 경우에만 확인을 누르세요. 이 묶음을 완료로 표시할까요?`)) return;
        if (B.results || B.status === 'done') return;
        const rs = batchRecs(B), mark = s => { B.status = s; rs.forEach(r => r.status = s); }; btn.disabled = true; mark('done'); B.doneTs = Date.now();
        if (!await save()) { mark('sent'); delete B.doneTs; btn.disabled = false; return toast('완료 표시를 저장하지 못했습니다. 묶음은 남아 있으니 ERP에는 다시 넣지 마세요', 5000); }
        sh.close(); render(); toast('완료로 표시했습니다');
      };
    }
    f('#x-un').onclick = async e => {
      if (B.results) return;
      const btn = e.currentTarget, rs = batchRecs(B), owner = S, before = S.batches, mark = s => { B.status = s; rs.forEach(r => r.status = s); };
      if (done) { const at = B.doneTs; btn.disabled = true; mark('sent'); delete B.doneTs; if (!await save()) { mark('done'); B.doneTs = at; btn.disabled = false; return; } render(); return sh.draw(); }
      if (!confirmUI('확인을 누르면 묶음이 풀리고 자료가 대기로 돌아갑니다.\nERP에 이미 입력했다면 두 번 들어갈 수 있으니 취소하세요.')) return;
      btn.disabled = true; rs.forEach(r => { r.status = 'new'; delete r.batch; }); S.batches = before.filter(x => x !== B);
      if (!await save()) { if (!dead && S === owner) S.batches = before; rs.forEach(r => { r.status = 'sent'; r.batch = B.id; }); btn.disabled = false; return; }
      sh.close(); render(); toast('대기 상태로 되돌렸습니다');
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
      <div id="mp-l">${m.map((c, i) => `<div class="col"><input data-i="${i}" aria-label="${i+1}열 이름" value="${esc(c[0])}" placeholder="ERP 열 이름"><select data-i="${i}" aria-label="${i+1}열 항목">${Object.entries(FIELDS).map(([k, l]) => `<option value="${k}" ${k === c[1] ? 'selected' : ''}>${l}</option>`).join('')}</select><button data-ro="${i}" class="ro ro-${c[2]}" aria-label="${i+1}열 ${ROLES[c[2]]} 쓰임 바꾸기">${ROLES[c[2]]}</button><button data-up="${i}" aria-label="${i+1}열 위로">↑</button><button data-rm="${i}" aria-label="${i+1}열 삭제">✕</button></div>${c[1] === 'fix' ? `<div class="col"><input data-fx="${i}" value="${esc(c[3])}" placeholder="↑ 늘 넣을 값 (예: 본사)" style="border-style:dashed"></div>` : ''}`).join('')}</div>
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
      const t = f('#mp-t').value.replace(/[\r\n]+$/, ''); if (!t.trim()) return toast('엑셀의 첫 줄에 있는 열 이름을 붙여넣으세요');
      m = t.split(/\t|\n|,/).map(x => x.trim()).map(x => { const k = guessField(x); return [x, k, defRole(task, k), '']; }); const n = m.filter(c => c[1] === 'blank').length; sh.draw(); toast(`${m.length}개 열을 만들었습니다${n ? ` (빈 열 ${n}개 확인)` : ''}`, 3000);
    };
    f('#mp-add').onclick = () => { m.push(['', 'blank', 'r', '']); sh.draw(); };
    f('#mp-def').onclick = () => { m = DEFMAP[task].map(([l, k]) => [l, k, defRole(task, k), '']); sh.draw(); };
    f('#mp-ok').onclick = () => {
      if (!m.length) return toast('열이 하나 이상 필요합니다');
      if (m.some(c => c[1] === 'fix' && !c[3].trim())) return toast('고정값이 비어 저장하지 않았습니다. 늘 넣을 값을 적으세요');
      const has = (...k) => m.some(c => k.includes(c[1])), miss = [!has('code', 'name') && '품번·품명', !has('qty', 'total') && '수량', !has('memo') && '메모(중복 확인용 번호가 들어가는 비고 칸)'].filter(Boolean);
      if (miss.length && !confirmUI(`${miss.join(', ')} 열이 없습니다. 이대로 저장할까요?`)) return;
      return saveFields({ maps:{...S.maps,[task]:m.map(c => c.slice())}, screens:{...S.screens,[task]:scr.trim()} }, () => {
        sh.close(); if (onDone) onDone();
        toast(S.batches.some(x => x.task === task && x.status === 'sent') ? '열 순서를 저장했습니다. 기존 묶음은 그대로이니 ERP에 넣기 전에만 되돌려 다시 만드세요' : '열 순서를 저장했습니다', 3500);
      });
    };
  });
}

// 품목
// 품번끼리는 앞의 0도 비교, 바코드는 GTIN
// 기존 충돌은 수정 허용
const itemKeys = it => [it.code, ...(it.barcodes || [])].map((v, i) => ({ it, v, bar: i > 0, c: normCode(v) })).filter(k => k.c).map(k => ({ ...k, id: JSON.stringify([it.id, k.bar, k.c]) }));
function newClash(items, old) {
  const had = new Set(old.flatMap(itemKeys).map(k => k.id)), seen = new Map(), out = [];
  for (const k of items.flatMap(itemKeys)) {
    const g = trimGtin(k.c), l = seen.get(g) || []; seen.set(g, l); k.old = had.has(k.id);
    const p = l.find(p => p.it.id !== k.it.id && (p.bar || k.bar || p.c === k.c) && !(p.old && k.old)), like = l.filter(p => p.bar === k.bar && p.c === k.c && p.old === k.old);
    if (p) out.push([p, k].map(y => `${y.it.name} (품번 ${y.it.code || '없음'}${y.bar ? `, 바코드 ${y.v}` : ''})`).join(' ↔ '));
    if (like.length < 2 && !like.some(p => p.it.id === k.it.id)) l.push(k); // 같은 열은 두 건이면 충분
  }
  return out;
}
const some3 = l => l.slice(0, 3).join('\n') + (l.length > 3 ? `\n외 ${l.length - 3}건` : '');
function confirmPending(items) {
  const edits = new Map(items.map(it => [it.id, it])), pending = new Map();
  for (const r of pend()) if (edits.has(r.itemId)) pending.set(r.itemId, (pending.get(r.itemId) || 0) + 1);
  const changes = [];
  for (const [id, count] of pending) {
    const old = I(id), next = edits.get(id);
    if (!old) continue;
    const diff = ['code', 'unit'].filter(k => (old[k] || '') !== (next[k] || ''))
      .map(k => `${FIELDS[k]} ${old[k] || '없음'} → ${next[k] || '없음'}`);
    if (diff.length) changes.push(`${old.name} 대기 ${count}건 · ${diff.join(', ')}`);
  }
  return !changes.length || confirmUI(changes.join('\n') + '\n대기 중인 자료도 바뀝니다. 수량은 그대로 두고 바꿀까요?');
}
function itemEdit(id, cb) {
  const i = id ? I(id) : { name: '', code: '', spec: '', unit: '', lot: false, type: '' };
  openSheet(id ? '품목 수정' : '품목 등록', (b, sh) => {
    b.innerHTML = `<label class="f">품명 *<input id="i-name" value="${esc(i.name)}"></label><div class="two"><label class="f">품번<input id="i-code" value="${esc(i.code)}"></label><label class="f">단위<input id="i-unit" value="${esc(i.unit)}"></label></div>
      <label class="f">규격<input id="i-spec" value="${esc(i.spec)}"></label><label class="f">품목자산분류<input id="i-type" value="${esc(i.type)}"></label><label class="chk"><input type="checkbox" id="i-lot" ${i.lot ? 'checked' : ''}>LOT 관리 품목</label>
      <p class="note" style="margin:0 2px 10px">품명·품번·규격은 ERP에 등록된 것과 똑같아야 붙여넣을 때 인식됩니다.</p>
      <div class="btns">${id ? '<button class="btn danger" id="i-del">삭제</button>' : ''}<button class="btn primary" id="i-ok">저장</button></div>`;
    const f = s => $(s, b);
    f('#i-ok').onclick = async e => {
      const btn = e.currentTarget, o = { name: f('#i-name').value.trim(), code: f('#i-code').value.trim(), unit: f('#i-unit').value.trim(), spec: f('#i-spec').value.trim(), type: f('#i-type').value.trim(), lot: f('#i-lot').checked };
      if (!o.name) return toast('품명을 입력하세요');
      let it = I(id); const old = it && { ...it }, nu = { barcodes: [], ...it, ...o, id: id || uid() }, clash = newClash([...S.items.filter(x => x !== it), nu], S.items);
      if (clash.length) return alertUI('다른 품목과 품번이나 바코드가 겹쳐 저장하지 않았습니다. 아래 품목을 확인하세요.\n\n' + some3(clash));
      if (it && !confirmPending([nu])) return;
      btn.disabled = true; if (it) Object.assign(it, o); else S.items.push(it = nu);
      if (!await save()) { if (old) undoEdit(it, old, o); else S.items = S.items.filter(x => x !== it); btn.disabled = false; return; }
      sh.close(); render(); toast('품목을 저장했습니다'); if (cb) cb(it);
    };
    if (id) f('#i-del').onclick = async () => {
      if (S.recs.some(r => r.itemId === id && r.status !== 'done')) return toast('완료 전 자료에 쓰여 지우지 않았습니다. 모은 자료에서 품목을 확인하세요');
      if (!confirmUI(`'${i.name}'을(를) 삭제할까요? 연결한 바코드와 사진도 함께 삭제됩니다.`)) return;
      const btn = f('#i-del');
      if (btn.disabled) return;
      btn.disabled = true;
      const refs = refsOf(id);
      if (!await saveFields({items:S.items.filter(x => x.id !== id)})) { btn.disabled = false; return; }
      REFS = REFS.filter(r => r.itemId !== id);
      sh.close(); while (layers.length) dropLayer(topLayer()); render();
      try {
        await idb('refs', 'readwrite', s => {
          try { refs.forEach(r => s.delete(r.id)); }
          catch (e) { s.transaction.abort(); throw e; }
        });
        toast('삭제했습니다');
      } catch (e) { toast('품목을 지웠지만 학습 사진을 정리하지 못했습니다.', 5000); }
    };
  });
}
function itemSheet(id) {
  openSheet(I(id).name, (b, sh) => {
    const i = I(id), rs = refsOf(id); if (!i) return; sh.title(i.name);
    b.innerHTML = `<div class="box"><b>${esc(i.code || '품번 없음')}</b><div class="lbl">${esc([i.spec, i.unit, i.type, i.lot ? 'LOT 관리' : ''].filter(Boolean).join(' · '))}</div></div>
      <h3>연결된 바코드 (${(i.barcodes || []).length})</h3><div class="tags">${(i.barcodes || []).map((c, n) => `<span>${esc(c)}<button data-rb="${n}" aria-label="${n+1}번 바코드 삭제">✕</button></span>`).join('')}</div>
      <p class="note">품번이 적힌 바코드·QR은 연결하지 않아도 알아봅니다. 거래처가 붙인 다른 바코드만 연결하세요.</p>
      <div class="btns"><button class="btn" id="d-scan">📷 바코드 찍어 연결</button></div>
      <h3>사진 인식용 사진 (${rs.length}/${MAXREF})</h3><div class="thumbs">${rs.map((r,n) => `<div><img src="${r.thumb}" alt=""><button data-rr="${r.id}" aria-label="${n+1}번 사진 삭제">✕</button></div>`).join('')}</div>
      <p class="note">앞·옆·포장 상태 등 3~5장을 찍어 두면 더 잘 찾습니다.</p>
      <div class="btns"><button class="btn" id="d-shot">📷 이어서 촬영</button><button class="btn" id="d-file">🖼 사진 파일</button></div>
      <div class="btns" style="margin-top:18px"><button class="btn" id="d-edit">품목 정보 수정</button></div>`;
    const f = s => $(s, b), learn = async s => { if (refsOf(id).length >= MAXREF) return toast(`사진은 품목당 ${MAXREF}장까지입니다`); camMsg('사진을 등록하는 중…'); try { await addRef(id, await embed(s.crop), s.thumb); toast(`사진 ${refsOf(id).length}장 등록됨`); } catch (e) { toast(e.message, 3500); } camPaint(); };
    $$('[data-rb]', b).forEach(x => x.onclick = () => {
      if (confirmUI('이 바코드 연결을 지울까요?')) return saveCodes(i, i.barcodes.filter((_,n) => n !== +x.dataset.rb), () => sh.draw());
    });
    $$('[data-rr]', b).forEach(x => x.onclick = async () => { try { await delRef(x.dataset.rr); } catch (e) { return toast('사진을 지우지 못했습니다. 잠시 뒤 다시 눌러 주세요', 3000); } sh.draw(); });
    f('#d-scan').onclick = async () => {
      const c = await scanOnce('연결할 바코드 찍기'); if (!c) return; const r = resolveCode(S.items, c);
      if (r.ambiguous) return toast('여러 품목에 연결된 번호입니다. 기존 연결을 확인하세요.', 4000);
      if (r.item) return toast(r.item.id === id ? '이미 이 품목으로 알아보는 바코드입니다' : `이미 '${r.item.name}'에 연결된 바코드입니다`, 3000);
      const link = k => saveCodes(i, [...new Set([...(i.barcodes || []), k])], () => {
        sh.draw(); toast('바코드를 연결했습니다');
      }), parts = codeParts(c, r);
      if (!parts.length) return link(r.key);
      openSheet('바코드 연결', (b2, s2) => { b2.innerHTML = partChips(parts, c, ''); $$('[data-p]', b2).forEach(x => x.onclick = () => { s2.close(); link(x.dataset.p); }); });
    };
    f('#d-shot').onclick = () => { embedder().catch(() => {}); openCam({ title: '사진 등록: ' + i.name, mode: 'photo', onCode() {}, onPhoto: learn, onClose: () => sh.draw() }); };
    f('#d-file').onclick = async () => { const fs = await askFile('image/*', true); let bad = 0; if (fs.length) toast('사진을 등록하는 중…', 9000); for (const x of fs) { let s; try { s = await shotFromFile(x); } catch (e) { bad++; continue; } await learn(s); } sh.draw(); if (bad) toast(`읽을 수 없는 사진 ${bad}장은 건너뛰었습니다`, 3500); };
    f('#d-edit').onclick = () => itemEdit(id, () => sh.draw());
  });
}
function importIndex(items, withNames) {
  const codes = new Map(), names = new Map();
  const key = it => JSON.stringify([it.name,it.spec]);
  function add(it, pos) {
    const code = normCode(it.code);
    if (code && !codes.has(code)) codes.set(code,it);
    if (withNames) {
      const k = key(it);
      if (!names.has(k)) names.set(k,new Map());
      names.get(k).set(it,pos);
    }
  }
  items.forEach(add);
  return {
    find(x) {
      if (x.code) return codes.get(normCode(x.code));
      // 품명이 바뀌어 같은 이름이 되더라도 원래 목록의 첫 항목을 쓴다.
      let first, min=Infinity;
      for (const [it,pos] of names.get(key(x)) || []) {
        if (pos<min) { first=it; min=pos; }
      }
      return first;
    },
    update(it, apply) {
      if (!withNames) return apply();
      const group=names.get(key(it)), pos=group.get(it);
      group.delete(it);
      apply();
      add(it,pos);
    },
    add
  };
}
function importSheet() {
  let rows = null, det = null, busy = false;
  const L = { name: '품명 *', code: '품번', spec: '규격', unit: '단위', type: '품목자산분류', lot: 'LOT 관리 여부', barcode: '바코드' };
  openSheet('ERP 품목 가져오기', (b, sh) => {
    if (!rows) {
      b.innerHTML = `<div class="box"><p>ERP의 <b>품목조회·자재조회</b> 화면에서 조회한 뒤 <b>엑셀로 내보내기</b> 한 파일을 고르세요. 품명, 품번, 규격, 단위, LOT 관리 여부를 알아서 찾습니다.</p><p class="lbl">제품과 자재 파일을 따로 가져와도 됩니다. 같은 품번은 새로 고쳐지고, 연결한 바코드와 사진은 그대로 남습니다.</p></div>
        <div class="btns"><button class="btn primary" id="im-f">엑셀 파일 고르기</button></div>
        <label class="f" style="margin-top:16px">또는 엑셀에서 제목 줄까지 복사해 붙여넣기<textarea id="im-t" rows="5"></textarea></label><button class="btn" id="im-p" style="width:100%">붙여넣은 내용 읽기</button>`;
      const go = r => { if (!r || r.length < 2) return toast('읽을 줄이 없어 가져오지 않았습니다. 제목과 자료를 함께 선택하세요'); rows = r; det = detectItemCols(r); sh.draw(); };
      $('#im-f', b).onclick = async () => { const [file] = await askFile('.xlsx,.csv,.txt,.tsv'); if (file) try { go(await readTableFile(file,msg=>confirmUI(msg),pickTab)); } catch (e) { toast(e.message || '파일을 읽지 못해 가져오지 않았습니다. 원본을 확인하세요', 3500); } };
      $('#im-p', b).onclick = () => { try { go(parseTable($('#im-t', b).value)); } catch(e) { toast(e.message,3500); } };
      return;
    }
    const w = Math.max(...rows.map(r => r.length)), hd = rows[det.row], C = det.cols, get = (r, k) => C[k] == null ? '' : (r[C[k]] || '').trim();
    const list = rows.slice(det.row + 1).map(r => ({ name: get(r, 'name'), code: get(r, 'code'), spec: get(r, 'spec'), unit: get(r, 'unit'), type: get(r, 'type'), lot: isYes(get(r, 'lot')), barcode: get(r, 'barcode') })).filter(x => x.name && !/^(total|합계|소계)$/i.test(x.name));
    const withNames = list.some(x=>!x.code);
    function prepare(old) {
      const touched = new Set();
      const draft = old.map(i => ({ ...i, barcodes: [...(i.barcodes || [])] }));
      const current = importIndex(draft,withNames);
      for (const x of list) {
        const { barcode, ...o } = x; let it = current.find(x);
        if (it) current.update(it,()=>{
          for (const k of ['name', 'code', 'spec', 'unit', 'type', 'lot']) if (C[k] != null && (k !== 'code' || o.code)) it[k] = o[k];
        });
        else {
          draft.push(it = { id: uid(), barcodes: [], ...o });
          current.add(it,draft.length-1);
        }
        touched.add(it);
        if (barcode && !it.barcodes.includes(barcode)) it.barcodes.push(barcode);
      }
      return {draft, count:touched.size, added:draft.length-old.length};
    }
    const {count, added} = prepare(S.items);
    b.innerHTML = `<p class="lbl" style="margin-bottom:8px">엑셀의 어느 열인지 확인하세요 (제목 줄: ${det.row + 1}번째)</p>${Object.entries(L).map(([k, l]) => `<div class="col"><span style="flex:0 0 110px;font-size:13px;align-self:center">${l}</span><select data-k="${k}"><option value="">(없음)</option>${Array.from({ length: w }, (_, c) => `<option value="${c}" ${C[k] === c ? 'selected' : ''}>${esc(hd[c] || `${c + 1}번째 열`)}</option>`).join('')}</select></div>`).join('')}
      <h3>미리보기</h3><div class="tblw"><table><tr><th>품명</th><th>품번</th><th>규격</th><th>단위</th><th>LOT</th></tr>${list.slice(0, 5).map(x => `<tr><td>${esc(x.name)}</td><td>${esc(x.code)}</td><td>${esc(x.spec)}</td><td>${esc(x.unit)}</td><td>${x.lot ? '관리' : ''}</td></tr>`).join('')}</table></div>
      <div class="btns"><button class="btn" id="im-b">다시 고르기</button><button class="btn primary" id="im-ok" ${list.length ? '' : 'disabled'}>${count}개 가져오기 (새로 ${added} · 고침 ${count - added})</button></div>`;
    $$('select', b).forEach(s => s.onchange = () => { if (s.value === '') delete C[s.dataset.k]; else C[s.dataset.k] = +s.value; sh.draw(); });
    $('#im-b', b).onclick = () => { rows = null; sh.draw(); };
    $('#im-ok', b).onclick = async () => {
      if (busy || dead || locked()) return;
      const state = S, old = S.items, parts = $$('button,select', b);
      const {draft, count} = prepare(old);
      const clash = newClash(draft, old);
      if (clash.length) return alertUI(`다른 품목과 품번이나 바코드가 겹쳐 가져오지 않았습니다.\n\n${some3(clash)}\n\n엑셀에서 고치거나 바코드 없이 가져오려면 바코드 열을 '(없음)'으로 고르세요.`);
      if (!confirmPending(draft)) return;
      busy = true; parts.forEach(x => x.disabled = true); S.items = draft;
      const ok = await save();
      busy = false;
      if (dead || S !== state) return;
      if (!ok) { S.items = old; parts.forEach(x => x.disabled = false); return; }
      sh.close(); render(); toast(`품목 ${count}개를 가져왔습니다`);
    };
  }, null, () => busy);
}
async function labelSheet() {
  const list = foundItems().filter(i => i.code);
  if (!list.length) return toast('품번이 없어 라벨을 만들지 않았습니다. 품목에 품번을 넣으세요');
  toast('QR 라벨을 만드는 중…', 6000);
  try {
    if (!window.ZXingWASM) { const [wasmBinary] = await Promise.all([verified(...LIB.qrW), loadScript(LIB.qr)]); ZXingWASM.prepareZXingModule({ overrides: { wasmBinary } }); }
    const out = []; for (const i of list) { const r = await ZXingWASM.writeBarcode(i.code, { format: 'QRCode', scale: 4 }); out.push(`<div class="label"><img src="data:image/svg+xml,${encodeURIComponent(r.svg)}" alt="${esc(i.code)}"><div style="min-width:0"><b>${esc(i.name)}</b>${esc(i.code)}<br>${esc(i.spec)}</div></div>`); }
    const html = `<div class="labels">${out.join('')}</div>`; $('#toast').classList.remove('show');
    openSheet(`QR 라벨 ${list.length}개`, b => { b.innerHTML = `<p class="note" style="margin:0 2px 10px">품번이 담긴 QR입니다. 바코드가 없는 자재·제품·선반에 붙이면 바로 찍을 수 있습니다. 검색한 품목만 나옵니다.</p>${html}<div class="btns"><button class="btn primary" id="lb-p">인쇄 (PC에서 권장)</button></div>`; $('#lb-p', b).onclick = () => { $('#print').innerHTML = html; window.print(); }; });
  } catch (e) { toast('라벨을 만들지 못했습니다. 품목은 그대로이니 인터넷 연결을 확인하세요', 3500); }
}
function listsSheet() {
  openSheet('선택 목록 관리', (b, sh) => {
    b.innerHTML = `<p class="note" style="margin:0 2px 12px">한 줄에 하나씩 적거나 엑셀에서 열을 복사해 붙여넣으세요. ERP에 등록된 이름과 똑같아야 합니다. ERP 번호가 있으면 이름 옆 열에 함께 붙여넣으세요(이름, 번호 순서). 이름이 비슷한 거래처가 있어도 번호로 정확히 찾습니다.</p>${Object.entries(LISTS).map(([k, l]) => `<label class="f">${l} (${S.lists[k].length})${(S.tmp[k] || []).length ? ` <b class="low">· 현장에서 새로 적은 이름 ${S.tmp[k].length}개: ${esc(S.tmp[k].join(', '))}</b>` : ''}<textarea data-l="${k}" rows="3">${esc(S.lists[k].map(v => S.codes[k] && S.codes[k][v] ? v + '\t' + S.codes[k][v] : v).join('\n'))}</textarea></label>`).join('')}<p class="note" style="margin:0 2px 10px">저장하면 여기 있는 이름을 모두 ERP와 같은 것으로 확인한 것으로 봅니다.</p><div class="btns"><button class="btn primary" id="l-ok">저장</button></div>`;
    $('#l-ok', b).onclick = () => {
      const lists = { ...S.lists }, codes = { ...S.codes };
      $$('[data-l]', b).forEach(t => {
        const k = t.dataset.l, rows = t.value.split(/[\r\n]+/).map(x => x.split('\t').map(y => y.trim())).filter(x => x[0]);
        lists[k] = [...new Set(rows.map(x => x[0]))];
        codes[k] = Object.fromEntries(rows.filter(x => x[1]).map(x => [x[0], x[1]]));
      });
      return saveFields({ lists, codes, tmp:{} }, () => { sh.close(); render(); toast('목록을 저장했습니다'); });
    };
  });
}

// 잠금·등록·백업
const LOCKMS = 5 * 60e3; let hidAt = null;
async function lockNow() { $('#lock').hidden = false; await writing; Lock.key = null; location.reload(); }
async function wipeAll() { // 삭제 후 재등록 필요
  await writing; for (const n of ['photos', 'refs', 'keys']) await idb(n, 'readwrite', s => { s.clear(); });
  activeHead = null;
  [LOCK, KEYE, KEY, 'mlog-v1'].forEach(k => localStorage.removeItem(k)); Lock.key = null; S = blank(); REFS = [];
  await restartPacks();
}
const waitText = ms => ms > 90e3 ? Math.ceil(ms / 60e3) + '분' : Math.ceil(ms / 1e3) + '초';
const pinErr = r => r.wait > 0 ? `여러 번 틀렸습니다. ${waitText(r.wait)} 뒤에 다시 하세요` : `PIN이 다릅니다 (${r.fails}번 틀림)`;
const pinBox = (id, l) => `<label class="f">${l}<input id="${id}" class="pin" type="tel" autocomplete="off" maxlength="12"></label>`;
function lockScreen() {
  const el = $('#lock'); el.hidden = false;
  el.innerHTML = `<div><h2>🔒 잠겨 있습니다</h2><p class="note" id="lk-m">PIN을 입력하세요</p><input id="lk-p" aria-label="잠금 PIN" class="pin" type="tel" autocomplete="off" maxlength="12"><button class="btn primary" id="lk-ok" style="width:100%">열기</button><p style="margin-top:28px"><button class="btn small" id="lk-f">PIN을 잊었어요</button></p></div>`;
  const p = $('#lk-p'), ok = $('#lk-ok'), msg = m => { $('#lk-m').textContent = m; };
  const go = async () => {
    if (!p.value || ok.disabled) return; ok.disabled = true; msg('확인하는 중…'); const r = await Lock.tryPin(p.value); p.value = '';
    try {
      if (r.ok) {
        S = storedState(JSON.parse(await Lock.read()));
        const rest = localStorage.getItem(KEY); let bad = ''; // rest: 잠그다 만 자료
        try { await (rest ? Lock.finish() : Lock.protectOld()); }
        catch(e) { bad = (rest ? '사진을 모두 잠그지 못했습니다.' : '옛 앱 자료를 잠그지 못해 그대로 보일 수 있습니다.') + ' 저장 공간을 비우고 앱을 다시 여세요.'; }
        if (dead) return stopWindow();
        el.hidden = true; el.innerHTML = ''; await Promise.all([loadRefs(),startPacks()]); render();
        if (bad && !dead) alertUI(bad); // 화면을 연 뒤라야 켜 둔 언어로 나온다
        return;
      }
      msg(pinErr(r));
    }
    catch (e) { Lock.key = null; msg('저장된 자료를 읽지 못했습니다. 관리자에게 알려 주세요'); }
    ok.disabled = false; p.focus();
  };
  ok.onclick = go; p.onkeydown = e => { if (e.key === 'Enter') go(); };
  $('#lk-f').onclick = async () => { if (!confirmUI('PIN은 되찾을 수 없습니다. 이 기기의 자료를 모두 지우고 처음부터 시작할까요?\n아직 ERP에 보내지 않은 자료도 사라집니다.') || !confirmUI('확인을 누르면 이 기기의 앱 자료를 모두 지웁니다. 지우면 되돌릴 수 없습니다.')) return; await wipeAll(); location.reload(); };
}
function lockSheet(next) {
  const on = Lock.on();
  openSheet(on ? '앱 잠금' : '앱 잠금 켜기', (b, sh) => {
    b.innerHTML = `<p class="note" style="margin:0 2px 12px">${on ? '5분 넘게 다른 화면에 있다가 돌아오면 PIN을 묻습니다.' : '이 휴대폰에 있는 자료와 사진을 암호화하고, 앱을 열 때 PIN을 묻습니다. PIN을 잊으면 아직 보내지 않은 자료는 되찾을 수 없습니다.'}</p>
      ${on ? pinBox('k-0', '지금 PIN') : ''}${pinBox('k-1', '새 PIN (숫자 6~12자리)')}${pinBox('k-2', '새 PIN 한 번 더')}
      <div class="btns"><button class="btn primary" id="k-ok">${on ? 'PIN 바꾸기' : '잠금 켜기'}</button></div>
      ${on ? `<div class="btns"><button class="btn small" id="k-now">지금 잠그기</button>${S.relay ? '' : '<button class="btn small low" id="k-off">잠금 끄기</button>'}</div>${S.relay ? '<p class="note">중계 PC에 등록된 동안에는 잠금을 끌 수 없습니다.</p>' : ''}` : ''}`;
    const v = i => $('#k-' + i, b).value, busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (e) { toast('처리하지 못했습니다: ' + e.message, 3500); } btn.disabled = false; };
    const old = async () => { const r = await Lock.tryPin(v(0)); if (!r.ok) toast(pinErr(r), 3000); return r.ok; };
    $('#k-ok', b).onclick = e => busy(e.target, async () => {
      const w = pinWeak(v(1)); if (w) return toast(w, 3000); if (v(1) !== v(2)) return toast('두 PIN이 달라 바꾸지 않았습니다. 같은 숫자를 두 번 입력하세요.');
      let all = true;
      if (on) { if (!await old()) return; await Lock.change(v(0), v(1)); } else { toast('암호화하는 중…', 9000); all = await Lock.enable(v(1), JSON.stringify(S)); save(); }
      sh.close(); render(); if (!all) return alertUI('잠금을 켰지만 사진을 모두 잠그지 못했습니다. 저장 공간을 비우고 앱을 다시 여세요.');
      toast(on ? 'PIN을 바꿨습니다' : '잠금을 켰습니다'); if (next) next();
    });
    if (!on) return;
    $('#k-now', b).onclick = lockNow;
    if (!S.relay) $('#k-off', b).onclick = e => busy(e.target, async () => { if (!await old() || !confirmUI('잠금을 끄면 이 휴대폰을 주운 사람이 옛 앱 자료까지 볼 수 있습니다. 끌까요?')) return; await writing; await Lock.disable(JSON.stringify(S)); save(); sh.close(); render(); toast('잠금을 껐습니다'); });
  });
}
// 공유하거나 저장했을 때만 true. 공유 창에서 취소하면 false
async function shareOrSave(files, title) {
  const f = navigator.canShare && files.find(f => navigator.canShare({ files: [f] })), dl = m => { download(files[0].name, files[0]); toast(m, 3500); return true; };
  if (!f) return dl('이 기기는 바로 공유가 안 되어 파일로 저장했습니다');
  try { await navigator.share({ files: [f], title }); return true; } catch (e) { return e.name !== 'AbortError' && dl('공유하지 못해 파일로 저장했습니다'); }
}
const sealedFile = async (kind, id, text) => new File([await seal(S.relay, kind, S.did, id, text)], `${id}.fc.txt`, { type: 'text/plain' });
function bindSealed(btn, kind, id, title, body, valid = () => true, allow = () => true, sent = () => {}) {
  const state = S, key = Lock.key, relay = S.relay, did = S.did;
  const current = () => !dead && !locked() && $('#lock').hidden && state === S && key === Lock.key &&
    did === S.did && relay === S.relay && btn.closest('.sheet.open') && valid();
  btn.onclick = async () => {
    if (btn.disabled || !current() || !allow()) return;
    btn.disabled = true;
    try {
      const text = body(), file = await sealedFile(kind, id, text);
      // 암호화 중 창을 닫거나 등록·묶음을 바꾸면 이전 파일을 보내지 않는다.
      if (!current()) return;
      if (text !== body()) return toast('자료가 바뀌었습니다. 확인하고 다시 보내세요.', 4000);
      if (await shareOrSave([file], title)) await sent();
    } catch (e) {
      if (current()) toast('암호화한 파일을 보내지 못했습니다. 원래 자료는 남아 있으니 등록과 저장 공간을 확인하세요.', 4500);
    } finally { btn.disabled = false; }
  };
}
async function relaySheet() {
  if (!S.relay) {
    if (!S.device) { UI.tab = 'more'; render(); $('#dev').focus(); return toast('먼저 ‘쓰는 사람’에 이름을 적어 주세요', 3000); }
    if (!Lock.on()) { toast('회사 자료를 보내려면 먼저 앱 잠금을 켜야 합니다', 3000); return lockSheet(relaySheet); }
    return openSheet('중계 PC 등록', (b, sh) => {
      b.innerHTML = `<p class="note" style="margin:0 2px 12px">관리자가 직접 보여 준 등록 QR만 찍으세요. 암호화한 파일은 등록한 중계 PC에서만 열리며, 90일 넘게 쓰지 않으면 다시 승인받아야 합니다.</p>
        <div class="btns"><button class="btn primary" id="p-scan">📷 등록 QR 찍기</button></div>
        <details style="margin-top:12px"><summary class="lbl" style="padding:6px 2px">카메라를 쓸 수 없을 때</summary><label class="f" style="margin-top:8px">등록 문자 붙여넣기<textarea id="p-t" rows="3"></textarea></label><button class="btn small" id="p-ok" style="width:100%">등록</button></details>`;
      const pair = async t => { try { const p = await parsePair(t); if (!confirmUI(`'${p.relay.name}'에 등록할까요?${p.relay.plain?'\n암호화하지 않은 표 내보내기도 허용합니다.':''}\n관리자가 직접 보여 준 QR일 때만 진행하세요.`)) return; if (!await saveFields({relay:{...p.relay,code:p.code,at:Date.now()}})) return; sh.close(); render(); await relaySheet(); } catch (e) { toast(e.message, 3500); } };
      $('#p-scan', b).onclick = async () => { const t = await scanOnce('등록 QR 찍기', x => x.startsWith('FCP1.'), 'FCP1'); if (t) pair(t); };
      $('#p-ok', b).onclick = () => pair($('#p-t', b).value);
    });
  }
  const pub = await devicePub(), no = await checkNo(S.relay, pub);
  openSheet('중계 PC 등록', (b, sh) => {
    b.innerHTML = `<div class="box"><p style="margin:0"><b>${esc(S.relay.name)}</b></p><p class="lbl">확인 번호</p><div class="bigno">${no}</div><p class="note" style="margin:0">관리자에게 직접 화면을 보여 주거나 전화로 번호를 알려 주세요. 신청 파일과 함께 보내지 마세요.</p></div>
      <div class="btns"><button class="btn primary" id="p-reg">등록 신청 보내기</button></div><p class="note">신청 파일은 암호화되어 있어 중계 PC만 열 수 있습니다. 이미 승인받았다면 다시 보낼 필요가 없습니다.</p>
      <div class="btns"><button class="btn small low" id="p-un">등록 해제</button></div>`;
    bindSealed($('#p-reg', b), 'reg', S.did, '등록 신청',
      () => JSON.stringify({ v: 1, did: S.did, name: clean(S.device), pub: toU(pub), code: S.relay.code }));
    $('#p-un', b).onclick = () => { if (!confirmUI('이 휴대폰에서 중계 PC 등록을 지울까요? 다시 보내려면 새 QR로 등록하고 승인받아야 합니다.')) return; return saveFields({relay:null}, () => { sh.close(); render(); toast('등록을 해제했습니다'); }); };
  });
}
function backupSheet() {
  openSheet('백업 저장', (b, sh) => {
    b.innerHTML = `<p class="note" style="margin:0 2px 12px">백업 파일은 암호로 잠급니다. 가져올 때 같은 암호가 필요하고, 잊으면 열 수 없습니다. 중계 PC 등록 정보는 들어가지 않습니다.</p><label class="f">백업 암호 (10자 이상)<input id="bk-1" type="password" autocomplete="new-password"></label><label class="f">한 번 더<input id="bk-2" type="password" autocomplete="new-password"></label><label class="f"><input type="checkbox" id="allowed">이 백업을 받으면 지금 켠 기능만 목록에 표시</label><div class="btns"><button class="btn primary" id="bk-ok">저장</button></div>`;
    $('#bk-ok', b).onclick = async () => {
      const p = $('#bk-1', b).value; if (p.length < 10) return toast('암호는 10자 이상이어야 합니다'); if (p !== $('#bk-2', b).value) return toast('암호 두 개가 서로 다릅니다');
      download(`현장입력_백업_${today()}.json`, new Blob([await lockBackup(backupText($('#allowed',b).checked), p)], { type: 'application/json' })); sh.close(); toast('백업 파일을 저장했습니다');
    };
  });
}
const backupText = restrict => JSON.stringify({ app: 'mcap', state: { ...S, relay: null, allowed: restrict ? [...packs.keys()] : S.allowed }, refs: REFS.map(r => ({ ...r, vec: toB64(r.vec) })) });
const askPw = () => new Promise(res => { let v = null; openSheet('백업 암호', (b, sh) => { b.innerHTML = '<label class="f">백업할 때 정한 암호<input id="pw-1" type="password" autocomplete="off"></label><div class="btns"><button class="btn primary" id="pw-ok">가져오기</button></div>'; $('#pw-ok', b).onclick = () => { v = $('#pw-1', b).value; sh.close(); }; }, () => res(v)); });

// 탭
const UI = { tab: 'home', rt: '', rs: 'new', iq: '' };
const INAPP = /KAKAOTALK|NAVER\(inapp|Line\/|FB_IAB|Instagram|; wv\)/i.test(navigator.userAgent);
const TITLES = { home: 'ERP 현장입력', recs: '모은 자료', send: 'ERP 보내기', items: '품목', more: '설정' };
const pend = t => S.recs.filter(r => r.status === 'new' && (!t || r.task === t));
const VIA = { bar: '바코드', photo: '사진', manual: '직접' }, ST = { new: '대기', sent: '완료 전', done: 'ERP 완료' };
function itemAtSend(r) {
  if (r.status === 'new' || !r.batch) return I(r.itemId);
  const b = S.batches.find(v => v.id === r.batch);
  const item = b?.itemsAtSend?.find(v => v.id === r.itemId);
  if (item) return item;
  // 이전 묶음은 수집번호로 전송 당시 행을 찾는다.
  for (const d of b?.docs || []) {
    const i = d.sources?.findIndex(ns => ns.includes(r.no));
    if (!(i >= 0)) continue;
    const saved = {id:r.itemId};
    for (const k of ['name','code','spec','unit']) {
      const j = d.columns.findIndex(c => c.field === k);
      saved[k] = j < 0 ? d.head.find(c => c.field === k)?.value : d.rows[i][j];
    }
    if (saved.name || saved.code) return saved;
  }
  return I(r.itemId);
}
function recRow(r, day) {
  const it = itemAtSend(r), is = r.status === 'new' ? issues(r).all : [];
  return `<button class="row" data-act="rec" data-id="${r.id}"><span class="badge c-${r.task}">${TASKS[r.task].l}</span><span class="main"><b>${esc(it ? it.name : r.raw || '품목 미확인')}</b><small>${esc([validCapture(r.ts) ? day ? dayTime(r.ts) : hm(r.ts) : '', VIA[r.via] + (r.photo ? '📷' : ''), r.lot && 'LOT ' + r.lot, headText({ ...r.h, date: '' }, r.task)].filter(Boolean).join(' · '))}</small>${is.length ? `<small class="w">⚠ ${esc(is.join(', '))}</small>` : ''}</span><span class="amt">${qf(r.qty)}${num(r.bad) ? `<small>불량 ${qf(r.bad)}</small>` : ''}<small class="st-${r.status}">${ST[r.status]}</small></span></button>`;
}
function foundItems() {
  const q = UI.iq.trim().normalize().toLowerCase().split(/\s+/).filter(Boolean);
  return S.items.filter(i => { const t = [i.name, i.code, i.spec, ...(i.barcodes || [])].join(' ').normalize().toLowerCase(); return q.every(w => t.includes(w)); }).sort(byName);
}
function itemRows() {
  const l = foundItems(), nr = {};
  REFS.forEach(r => nr[r.itemId] = (nr[r.itemId] || 0) + 1);
  return (l.slice(0, 200).map(i => `<button class="row" data-act="item" data-id="${i.id}"><span class="main"><b>${esc(i.name)}${hook('itemNote',i.id)}</b><small>${esc([i.code, i.spec, i.lot && 'LOT 관리'].filter(Boolean).join(' · '))}</small></span><span class="amt"><small>바코드 ${(i.barcodes || []).length}</small><small class="${nr[i.id] ? 'st-done' : ''}">사진 ${nr[i.id] || 0}</small></span></button>`).join('') || empty(S.items.length ? '검색 결과가 없습니다' : '등록된 품목이 없습니다')) + (l.length > 200 ? empty(`${l.length}개 중 200개만 보입니다. 검색해서 찾아 주세요`) : '');
}
function fieldManifest(controller) {
  return new Promise((resolve, reject) => {
    const { port1, port2 } = new MessageChannel();
    const timeout = setTimeout(() => { port1.close(); reject(Error()); }, 3000);
    port1.onmessage = e => { clearTimeout(timeout); port1.close(); resolve(e.data); };
    controller.postMessage('field-manifest', [port2]);
  });
}
function usableType(name, response) {
  const type = (response.headers.get('Content-Type') || '').split(';')[0].trim().toLowerCase();
  if (name === 'index.html') return type === 'text/html';
  if (name === 'app.css') return type === 'text/css';
  return !name.endsWith('.js') || /^(application|text)\/(x-)?(java|ecma)script$/.test(type);
}
async function cachedFiles(cacheName, files) {
  let n = 0;
  const local = cacheName.startsWith('merp-app-');
  for (const [url, hash] of files) {
    const check = async r => {
      if (!r?.ok) return false;
      if (local && typeof url === 'string' && !url.includes('/features/') && !usableType(url.split('/').pop(),r)) return false;
      return toB64(await sha(await r.arrayBuffer())) === hash;
    };
    const first = await caches.match(url, {cacheName,ignoreSearch:local});
    if (await check(first)) { n++; continue; }
    if (local && first) {
      const cache = await caches.open(cacheName);
      for (const r of await cache.matchAll(url, {ignoreSearch:true})) {
        if (await check(r)) { n++; break; }
      }
    }
  }
  return n === files.length ? '파일 확인됨' : n + '/' + files.length + '개 확인';
}
const BUILD = 'b5d5377f';
const packs = new Map(), pref = 'mcap-packs';
const chosen = async () => await idb('packs','readonly',s=>s.get(1)) || [];
function unload(id) {
  const p = packs.get(id);
  p?.style?.remove();
  packs.delete(id);
  try { p?.f?.stop?.(); } catch(e) { console.error(id,e); }
}
const waitingPacks = new Set();
const selectedPacks = () => [...new Set([...packs.keys(),...waitingPacks])];
async function rememberPacks() {
  if (dead || locked()) throw Error();
  const ids = selectedPacks();
  if (ids.length) localStorage.setItem(pref,'1');
  await idb('packs','readwrite',s=>s.put(ids,1));
  if (!ids.length) localStorage.removeItem(pref);
}
function hook(key,data,only) {
  let out = '';
  for (const [id,p] of packs) if (!only || only===id) {
    const s = p.guard(()=>p.f[key]?.(key.endsWith('Form') ? data : structuredClone(data)))();
    if (typeof s==='string' && s) out += (key.startsWith('before')?'\n':'')+s;
  }
  return out;
}
const dialogText = text => hook('dialog',text) || text;
const confirmUI = text => confirm(dialogText(text));
const alertUI = text => alert(dialogText(text));
function proceed(key,data) {
  const why = hook(key,data);
  return !why || confirmUI(why+'\n그래도 계속할까요?');
}
async function packageList() {
  const m = await fieldManifest(navigator.serviceWorker.controller);
  if (m.app !== 'merp-app-'+BUILD) throw Error('새로 열고 다시 고르세요');
  return m;
}
async function turnOn(id,m) {
  if (packs.has(id)) return;
  const spec = m.packs[id];
  if (!spec?.js || S.allowed && !S.allowed.includes(id)) throw Error('쓸 수 없는 기능입니다');
  for (const dep of spec.needs) await turnOn(dep,m);
  async function file(ext) {
    try { return await read(ext); }
    catch (e) { throw Object.assign(Error('기능 파일을 받지 못했습니다',{cause:e}),{retryFile:true}); }
  }
  async function read(ext) {
    const c = await caches.open(m.app);
    const url = './features/'+id+'.'+ext, integrity = spec[ext];
    const copies = await c.matchAll(url,{ignoreSearch:true});
    const valid = async r => r.ok && 'sha256-'+toB64(await sha(await r.clone().arrayBuffer()))===integrity;
    for (const copy of copies) {
      try { if (await valid(copy)) return await copy.text(); }
      catch (e) { console.warn('기능 사본을 읽지 못했습니다',e.name); }
    }
    const r = await fetch(url,{cache:'no-store',integrity,signal:AbortSignal.timeout(12000)});
    if (!await valid(r)) throw Error('기능 파일을 다시 받아 주세요');
    await c.put(url+'?'+uid(),r.clone());
    return r.text();
  }
  const style = spec.css && document.createElement('style');
  if (style) style.textContent = await file('css');
  const url = URL.createObjectURL(new Blob([await file('js')],{type:'text/javascript'}));
  const active = () => !dead && !locked() && packs.get(id)===p;
  function fail(e) {
    if (!active()) return;
    unload(id);
    console.error(id,e);
    setTimeout(()=>{ render(); toast(spec.name+' 기능에 오류가 있어 껐습니다. 설정에서 다시 켜세요.',5000); });
    navigator.locks.request(pref,rememberPacks).catch(()=>toast('기능 설정을 저장하지 못했습니다. 다시 열어 켜진 기능을 확인하세요.'));
  }
  const guard = fn => (...args) => {
    if (!active()) return;
    try {
      const r = fn(...args);
      if (r?.then) r.catch(fail); else return r;
    } catch(e) { fail(e); }
  };
  const p = {style, guard, f:{}};
  try {
    const mod = await import(url);
    if (dead || locked()) throw Error();
    packs.set(id,p);
    p.f = mod.default({id,guard,active,read:()=>active() && structuredClone(S.extensions?.[id]),
      // 미리 본 자료가 바뀌면 덮어쓰지 않는다. 암호문 저장 뒤에만 화면 자료를 교체한다.
      catalog:(snapshot,{items,lists,tmp,codes},value,live)=>navigator.locks.request('mcap-data',async()=>{
        const state=S,key=Lock.key;
        if(!active() || !live() || !key || !Lock.on() || !S.relay || JSON.stringify(S)!==snapshot)return false;
        const patch={items,lists,tmp,codes,extensions:{...S.extensions,[id]:value}};
        const prior=writing;
        await prior;
        const stillHere=watchStorage();
        const sealed=await Lock.seal(enc8(JSON.stringify({...state,...patch})),key);
        if(!stillHere() || !active() || !live() || key!==Lock.key || !Lock.on() || state!==S || prior!==writing || JSON.stringify(S)!==snapshot)return false;
        localStorage.setItem(KEYE,toB64(sealed.iv)+'.'+toB64(sealed.ct));
        Object.assign(state,patch);activeHead=null;
        return true;
      }),
      // 여러 줄과 처리 표시를 같은 암호문으로 저장한다. 실패하면 순번도 쓰지 않는다.
      commitRecords:(value,rows,live)=>{
        const state=S, key=Lock.key, before=JSON.stringify(S), prior=writing;
        const data=structuredClone(value), entries=structuredClone(rows);
        const current=()=>active() && state===S && key && key===Lock.key && Lock.on() && prior===writing && live() && before===JSON.stringify(S);
        return navigator.locks.request('mcap-data',async()=>{
          await prior;
          if(!current())return false;
          const patch={extensions:{...S.extensions,[id]:data}};
          if(entries.length){
            const counters={did:S.did,seq:{...S.seq}};
            const ids=new Set(S.recs.map(r=>r.id)),numbers=new Set(S.recs.map(r=>r.no));
            for(const r of entries){
              r.id=uid(); r.no=seqNo('r','',3,counters); r.status='new';
              if(ids.has(r.id)||numbers.has(r.no)||!Object.hasOwn(TASKS,r.task)||!Number.isFinite(r.qty)||r.qty<0||issues(r).all.length)return false;
              ids.add(r.id);numbers.add(r.no);
            }
            patch.seq=counters.seq;patch.recs=[...S.recs,...entries];
          }
          const stillHere=watchStorage();
          const sealed=await Lock.seal(enc8(JSON.stringify({...S,...patch})),key);
          if(!stillHere() || !current())return false;
          localStorage.setItem(KEYE,toB64(sealed.iv)+'.'+toB64(sealed.ct));
          Object.assign(state,patch);
          return true;
        });
      },
      save:async value=>{
        const state=S, v=JSON.parse(JSON.stringify(value));
        return navigator.locks.request('mcap-data',async()=>{
          if (!active() || state!==S) return false;
          const prev=S.extensions;
          S.extensions={...prev,[id]:v};
          if (await save()) return true;
          if (state===S) { if (prev) S.extensions=prev; else delete S.extensions; }
          return false;
        });
      }});
    if (!p.f || p.f.then) throw Error();
    if (style) document.head.append(style);
    hook('start',null,id);
    if (!active()) throw Error();
  } catch(e) { unload(id); throw e; }
  finally { URL.revokeObjectURL(url); }
}
function selectPack(id,on) {
  return navigator.locks.request(pref,async () => {
    const m = await packageList(), reg = await navigator.serviceWorker.getRegistration();
    if (dead || locked() || reg.installing || reg.waiting || reg.active!==navigator.serviceWorker.controller) throw Error('다시 열고 고르세요');
    const before = new Map(packs), pending = [...waitingPacks];
    try {
      if (on) { for (const k of [id].flat()) await turnOn(k,m); }
      else {
        const drop = k => {
          for (const i of selectedPacks()) if (m.packs[i]?.needs.includes(k)) drop(i);
          waitingPacks.delete(k);
          unload(k);
        };
        drop(id);
      }
      for (const i of packs.keys()) waitingPacks.delete(i);
      await rememberPacks();
    } catch(e) {
      waitingPacks.clear();
      for (const i of pending) waitingPacks.add(i);
      for (const i of packs.keys()) if (!before.has(i)) unload(i);
      for (const [i,p] of before) if (!packs.has(i)) { packs.set(i,p); if (p.style) document.head.append(p.style); hook('resume',null,i); }
      throw e;
    }
    render();
  });
}
function restartPacks() {
  for (const id of packs.keys()) unload(id);
  return startPacks();
}
async function startPacks() {
  waitingPacks.clear();
  if (!window.caches || !navigator.locks) return;
  try {
    if (!localStorage.getItem(pref)) return;
    const ids=await chosen();
    if (!ids.length) return;
    const m=await packageList();
    for (const id of ids) try { await turnOn(id,m); }
    catch(e) {
      const name = m.packs[id]?.name || id;
      if (e.retryFile) {
        waitingPacks.add(id);
        console.warn('기능 파일 대기',id,e.cause?.name);
        toast(name+' 기능을 열지 못했습니다. 연결한 뒤 앱을 다시 여세요',5000);
      } else { console.error(id,e); toast(name+' 기능을 껐습니다',5000); }
    }
    for (const id of packs.keys()) waitingPacks.delete(id);
    if (ids.length!==selectedPacks().length) await navigator.locks.request(pref,rememberPacks).catch(e=>toast('기능 설정을 저장하지 못했습니다. 다시 열어 켜진 기능을 확인하세요.'));
  } catch(e) { console.error(e); toast('기능을 불러오지 못했습니다. 저장된 작업은 남아 있으니 연결을 확인하고 앱을 다시 여세요.'); }
}
async function featureSheet() {
  try {
    const {packs:list} = await packageList();
    openSheet('기능 고르기',(b,sh)=>{
      const visible=Object.entries(list).filter(([id])=>!S.allowed || S.allowed.includes(id));
      const common=visible.filter(([id,x])=>!packs.has(id) && !waitingPacks.has(id) && ['물류','생산'].every(r=>x.roles.includes(r))).map(([id])=>id);
      b.innerHTML = visible.map(([id,x])=>
        `<button class="row" data-pack="${id}"><span class="main"><b>${esc(x.name)}</b><small>${esc(x.description)} · ${esc(x.roles.join('·'))}</small></span><span>${waitingPacks.has(id)?'연결 대기 · 끄기':packs.has(id)?'끄기':'켜기'}</span></button>`
      ).join('') || '쓸 수 있는 기능이 없습니다';
      if(common.length>1) b.insertAdjacentHTML('afterbegin','<button class="btn" data-common>물류·생산 공통 기능 함께 켜기</button>');
      $$('[data-pack],[data-common]',b).forEach(btn=>btn.onclick=async () => {
        const id=btn.dataset.pack || common, on=!packs.has(id)&&!waitingPacks.has(id);
        const deps = id===common ? [] : on ? list[id].needs.filter(k=>!packs.has(k)) : selectedPacks().filter(i=>list[i]?.needs.includes(id));
        if (id===common && !confirmUI(common.map(k=>list[k].name).join(', ')+' 기능을 켤까요?')) return;
        if (deps.length && !confirmUI(deps.map(k=>list[k].name).join(', ')+(on?'도 필요합니다. 확인을 누르면 함께 켭니다.':'도 영향을 받습니다. 확인을 누르면 함께 끕니다.'))) return;
        $$('button',b).forEach(x=>x.disabled=true);
        try { await selectPack(id,on); }
        catch(e) { console.error(e); toast('기능을 바꾸지 못했습니다. 연결을 확인하고 앱을 다시 여세요.',4500); }
        sh.draw();
      });
    });
  } catch(e) { console.error(e); toast('앱을 다시 열고 고르세요'); }
}
const VIEWS = {
  home() {
    const p = pend(), miss = p.filter(r => !I(r.itemId)).length, now = S.recs.filter(r => validCapture(r.ts) && ymd(new Date(r.ts)) === today()), G = GROUPS[S.group], other = otherTasks(), op = p.filter(r => other.includes(r.task)).length;
    const late = S.demo ? 0 : [...p, ...S.batches.filter(b => b.status === 'sent' && b.out === 0 && !b.results).flatMap(batchRecs)].filter(r => Date.now() - r.ts >= 864e5).length;
    const stat = (l, n, act, warn) => `<button class="card ${warn ? 'warn' : ''}" ${act}><small>${l}</small><b>${n}<span>건</span></b></button>`, wait = stat('보내기 대기', p.length, 'data-act="tab" data-k="send"');
    const cond = k => esc(S.head[k] ? headText({ ...headOf(k), date: '' }, k) || '조건 없음' : '눌러서 시작');
    const top = [
      INAPP && '<div class="warnbox">다른 앱 안에서 열어 카메라가 작동하지 않거나 모은 자료가 Chrome에서 안 보일 수 있습니다. 작업 전에 Chrome에서 여세요.<div class="btns"><button class="btn small" data-act="outside">Chrome에서 열기</button></div></div>',
      S.demo && '<div class="warnbox">샘플로 둘러보는 중입니다. 실제 자료를 넣기 전에 샘플을 지워 주세요.<div class="btns"><button class="btn small" data-act="unsample">샘플 지우고 시작하기</button></div></div>',
      nearFull() && '<button class="warnbox missb" style="margin:0 0 10px" data-act="tab" data-k="more">⚠ 저장 공간이 거의 찼습니다. 설정에서 ERP 저장을 확인한 자료만 지우세요 ›</button>'
    ].filter(Boolean).join('');
    return `${top}${G ? '' : `<div class="box" style="margin-bottom:12px"><p><b>주로 어떤 일을 하시나요?</b></p><p class="lbl">고른 일에 맞춰 첫 화면이 바뀝니다. 설정에서 언제든 바꿀 수 있습니다.</p><div class="g2" style="margin-top:10px">${Object.entries(GROUPS).map(([k, g]) => `<button class="pickg" data-act="group" data-k="${k}">${g.ic}<b>${g.l}</b><small>${g.d}</small></button>`).join('')}</div></div>`}${S.items.length ? '' : `<div class="box" style="margin-bottom:12px"><p><b>먼저 ERP 품목을 가져오세요</b></p><p class="lbl">품목이 있어야 바코드와 사진을 알아볼 수 있습니다. 처음이라면 샘플로 둘러봐도 됩니다.</p><div class="btns"><button class="btn primary" data-act="import">ERP 품목 가져오기</button><button class="btn" data-act="sample">샘플로 둘러보기</button></div></div>`}
      <div class="g3">${G ? G.today.map(([k, l]) => stat(l, now.filter(r => r.task === k).length, `data-act="show" data-k="${k}"`)).join('') + wait : stat('오늘 모은 자료', now.length, 'data-act="tab" data-k="recs"') + wait + stat('품목 미확인', miss, 'data-act="tab" data-k="recs"', miss)}</div>
      ${G && miss ? `<button class="warnbox missb" data-act="show">⚠ 품목을 확인하지 못한 자료 ${miss}건 ›</button>` : ''}
      ${late ? `<button class="warnbox missb" data-act="tab" data-k="send">⚠ 하루 넘게 내보내지 않은 자료 ${late}건 ›</button>` : ''}
      <h3>무엇을 입력할까요?</h3><div class="g2 ${G ? 'tk-' + S.group : ''}">${myTasks().map(k => `<button class="task c-${k}" data-act="start" data-k="${k}">${TASKS[k].ic}<span><b>${TASKS[k].l}${pend(k).length ? `<i>${pend(k).length}</i>` : ''}</b><small>${cond(k)}</small></span></button>`).join('')}</div>
      ${other.length ? `<details class="more-t"><summary>다른 작업 (${other.map(k => TASKS[k].l).join(' · ')})${op ? ` <b class="low">대기 ${op}</b>` : ''}</summary><div class="menu">${other.map(k => `<button data-act="start" data-k="${k}">${TASKS[k].l}<span>${cond(k)}${pend(k).length ? ` · 대기 ${pend(k).length}` : ''} ›</span></button>`).join('')}</div></details>` : ''}
      ${S.recs.length ? `<h3>방금 모은 자료</h3><div class="list">${[...S.recs].sort((a, b) => b.ts - a.ts).slice(0, 5).map(r => recRow(r, true)).join('')}</div>` : ''}`;
  },
  recs() {
    const l = S.recs.filter(r => (!UI.rt || r.task === UI.rt) && (!UI.rs || r.status === UI.rs)).sort((a, b) => b.ts - a.ts); let d = '', h = '';
    for (const r of l.slice(0, 300)) { const x = validCapture(r.ts) ? ymd(new Date(r.ts)) : '수집 시각 확인'; if (x !== d) { d = x; h += `<div class="day">${d}</div>`; } h += recRow(r); }
    const chip = (act, v, cur, t) => `<button data-act="${act}" data-k="${v}" aria-pressed="${cur === v}" class="${cur === v ? 'on' : ''}">${t}</button>`;
    return `<div class="chips">${chip('rs', 'new', UI.rs, '대기 ' + pend().length)}${chip('rs', 'sent', UI.rs, '완료 전')}${chip('rs', 'done', UI.rs, 'ERP 완료')}${chip('rs', '', UI.rs, '전체')}</div>
      <div class="chips">${chip('rt', '', UI.rt, '모든 작업')}${taskKeys().map(k => chip('rt', k, UI.rt, TASKS[k].l)).join('')}</div><div class="list">${h || empty('자료가 없습니다')}</div>${l.length > 300 ? '<p class="note">최근 300건만 보입니다.</p>' : ''}`;
  },
  send() {
    const ts = taskKeys().filter(k => pend(k).length), open = S.batches.filter(b => b.status === 'sent').sort((a, b) => b.ts - a.ts), done = S.batches.filter(b => b.status === 'done').sort((a, b) => b.doneTs - a.doneTs);
    const br = b => `<button class="row" data-act="batch" data-id="${b.id}"><span class="badge c-${b.task}">${TASKS[b.task].l}</span><span class="main"><b>${b.no}</b><small>${ymd(new Date(b.ts))} ${hm(b.ts)} · 자료 ${b.ids.length}건</small>${outText(b) ? `<small class="out${b.out ? '' : ' w'}">${outText(b)}</small>` : ''}</span><span class="amt"><small class="st-${b.status}">${b.corrected ? '정정 처리' : ST[b.status]}</small></span></button>`;
    return `<h3 style="margin-top:4px">보낼 자료</h3><div class="list">${ts.map(k => { const p = pend(k), s = p.filter(r => issues(r).stop.length).length, w = p.filter(r => { const i = issues(r); return !i.stop.length && i.warn.length; }).length; return `<button class="row" data-act="mk" data-k="${k}"><span class="badge c-${k}">${TASKS[k].l}</span><span class="main"><b>${p.length}건 확인하고 보내기</b>${s || w ? `<small class="w">${[s && `보낼 수 없음 ${s}`, w && `확인 필요 ${w}`].filter(Boolean).join(' · ')}</small>` : '<small>빠진 내용 없음</small>'}</span><span class="amt">›</span></button>`; }).join('') || empty('보낼 자료가 없습니다')}</div>
      ${open.length ? `<h3>완료 전 묶음</h3><div class="list">${open.map(br).join('')}</div>` : ''}${done.length ? `<h3>완료</h3><div class="list">${done.slice(0, UI.old ? done.length : 30).map(br).join('')}</div>${done.length > 30 && !UI.old ? `<div class="btns"><button class="btn" data-act="olddone">지난 묶음 ${done.length - 30}개 더 보기</button></div>` : ''}` : ''}
      <h3>ERP 열 순서</h3><div class="menu">${taskKeys().map(k => `<button data-act="map" data-k="${k}">${TASKS[k].l}<span>${S.maps[k] ? '직접 맞춤' : '기본값'} ›</span></button>`).join('')}</div>`;
  },
  items() {
    return `<div class="bar"><input type="search" id="iq" placeholder="품명·품번·규격·바코드" value="${esc(UI.iq)}"></div>
      <div class="btns" style="margin:0 0 10px"><button class="btn small" data-act="import">품목 가져오기</button><button class="btn small" data-act="newItem">+ 직접 등록</button><button class="btn small" data-act="labels">QR 라벨</button></div>
      ${hook('items')}
      <div class="list" id="il">${itemRows()}</div>`;
  },
  more() {
    const dn = S.recs.filter(r => r.status === 'done').length;
    return `<h3 style="margin-top:4px">이 기기</h3><div class="box"><div class="lbl" style="margin:0 0 4px">주로 하는 일 (첫 화면 구성)</div><div class="seg">${Object.entries(GROUPS).map(([k, g]) => `<button data-act="group" data-k="${k}" aria-pressed="${S.group === k}" class="${S.group === k ? 'on' : ''}">${g.l}</button>`).join('')}</div><label class="f" style="margin:0">쓰는 사람 (자료마다 함께 기록됨)<input id="dev" value="${esc(S.device)}" placeholder="예) 생산 1조" maxlength="20"></label><p class="note">기기 번호 <b>${S.did}</b> · 여러 명이 써도 번호가 겹치지 않도록 이 기기에서 만든 모든 번호 앞에 붙습니다.</p></div>
      <div class="menu"><button data-act="features">기능 고르기<span>›</span></button>${hook('more')}</div>
      <h3>보안</h3><div class="menu"><button data-act="lock">앱 잠금 (PIN)<span class="${Lock.on() ? '' : 'low'}">${Lock.on() ? '켜짐' : '꺼짐'} ›</span></button><button data-act="relay">중계 PC 등록<span>${S.relay ? esc(S.relay.name) : '안 됨'} ›</span></button></div>
      <h3>기준 자료</h3><div class="menu"><button data-act="import">ERP 품목 가져오기<span>${S.items.length}개 ›</span></button><button data-act="lists">창고·거래처·워크센터 목록<span>›</span></button></div>
      ${hook('settings')}
      <h3>인식 기능</h3><div class="menu"><button data-act="prep">인터넷 없는 곳에서도 쓰게 미리 받기<span id="prep">약 18MB</span></button></div><p class="note">바코드와 사진은 모두 이 기기 안에서 인식합니다. 사진을 밖으로 보내지 않습니다.</p>
      <h3>자료 관리</h3><div class="menu"><button data-act="backup">백업 저장 (품목·바코드·학습 사진 포함)<span>›</span></button><button data-act="restore">백업에서 가져오기<span>›</span></button><button data-act="clean">ERP 입력이 끝난 자료 지우기<span>${dn}건</span></button>${S.demo ? '<button data-act="unsample">샘플 지우기<span>›</span></button>' : S.items.length || S.recs.length ? '' : '<button data-act="sample">샘플 자료 넣기<span>›</span></button>'}<button data-act="reset" class="low">전체 삭제<span>›</span></button></div>
      <p class="note">자료는 이 기기 안에만 있습니다. 보내기 전에 앱이나 브라우저 데이터를 지우면 되찾을 수 없습니다. 다른 휴대폰에 품목과 학습 사진을 옮길 때도 백업 파일을 쓰세요. 백업 파일은 암호로 잠깁니다. 모은 자료에 붙인 증빙 사진은 백업에 들어가지 않습니다.</p><p class="note">앱 버전 <span id="ver"></span></p>`;
  }
};
const subText = () => [GROUPS[S.group]?.l, S.device].filter(Boolean).join(' · ') || '현장에서 찍고, ERP로 보내기';
function render() {
  $('#title').textContent = TITLES[UI.tab]; $('#sub').textContent = subText();
  $$('#nav [data-k]').forEach(b => {
    const on=b.dataset.k===UI.tab;
    b.classList.toggle('on',on);
    if(on)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
  });
  const n = pend().length; $('#navcnt').hidden = !n; $('#navcnt').textContent = n > 99 ? '99+' : n;
  const a = document.activeElement?.id === 'iq' ? $('#iq').selectionStart : null;
  // 한 화면을 그리는 동안에만 사용해 수정·복원 뒤의 옛 항목이 남지 않게 한다.
  const prev = I.byId;
  try {
    if (['home','recs','send'].includes(UI.tab) && S.recs.length>10) {
      I.byId = new Map();
      for (const item of S.items) if (!I.byId.has(item.id)) I.byId.set(item.id,item);
    }
    $('#view').innerHTML = VIEWS[UI.tab]();
  } finally { I.byId = prev; }
  if (a != null && $('#iq')) { $('#iq').focus(); $('#iq').setSelectionRange(a, a); }
  $$('.sheet').forEach(s => { if (s._refresh && s.classList.contains('open')) s._refresh(); });
  if (UI.tab==='more') hook('settingsForm');
  if ($('#ver')) $('#ver').textContent = BUILD;
}
const b64ToF32 = s => new Float32Array(unB64(s).buffer);
// 같은 기기의 백업이면 그때로 되돌리고, 다른 기기의 백업이면 품목·목록·열 순서를 지금 것에 더한다
function checkBackup(d) {
  const fail=()=>{ throw Error('목록이나 번호가 잘못돼 백업을 적용하지 않았습니다. 원본 기기에서 다시 백업하세요'); };
  if (d?.app!=='mcap' || !Array.isArray(d.state?.items)) throw Error('이 앱의 백업 파일이 아니어서 가져오지 않았습니다. 현장입력 백업을 고르세요');
  const s=d.state, list=x=>Array.isArray(x) && x.every(v=>typeof v==='string');
  for (const rows of [s.items,s.recs??[],s.batches??[],d.refs??[]]) {
    if (!Array.isArray(rows)) fail();
    const ids=new Set();
    for (const row of rows) {
      if (!row || typeof row!=='object' || Array.isArray(row)) fail();
      // 이전 앱의 숫자 번호는 보존하되 화면에서 같은 번호로 보이는 중복은 막는다.
      if (typeof row.id==='string' ? !row.id.trim() : !Number.isSafeInteger(row.id)) fail();
      const id=String(row.id);
      if (ids.has(id)) fail();
      ids.add(id);
    }
  }
  if (s.recs===null || s.batches===null || s.items.some(i=>i.barcodes!=null && !list(i.barcodes))) fail();
  for (const k of ['lists','tmp','maps','codes','seq','head','screens','opt']) {
    if (k in s && (!s[k] || typeof s[k]!=='object' || Array.isArray(s[k]))) fail();
  }
  if (s.seq) {
    if (s.seq.d != null && s.seq.d !== '' && !serialDay(s.seq.d)) fail();
    for (const n of [s.seq.r,s.seq.b]) {
      if (n == null) continue;
      if ((typeof n !== 'number' && typeof n !== 'string') || !/^\d+$/.test(n) || !Number.isSafeInteger(+n)) fail();
    }
  }
  for (const dict of [s.lists,s.tmp]) if (dict && !Object.values(dict).every(list)) fail();
  if (s.maps && Object.values(s.maps).some(x=>!Array.isArray(x) || !x.every(Array.isArray))) fail();
}
async function restore(text) {
  const d = JSON.parse(text); checkBackup(d);
  const O = S, N = hydrate(d.state), same = N.did === O.did, ok = x => /^[\w-]{1,40}$/.test(x), tasks = Object.keys(TASKS), uniq = (...l) => [...new Set(l.flat())];
  if (N.allowed && (!Array.isArray(N.allowed) || !N.allowed.every(ok))) throw Error('기능 목록이 잘못돼 가져오지 않았습니다. 원본 기기에서 다시 백업하세요');
  // 다른 기기의 품목을 받아도 각 기기에서만 쓰는 작업은 섞지 않는다.
  if(!same && N.extensions) {
    N.extensions=Object.fromEntries(Object.entries(N.extensions).filter(([k,v])=>v?.deviceOnly!==true && O.extensions?.[k]?.deviceOnly!==true));
    if(!Object.keys(N.extensions).length)delete N.extensions;
  }
  if (O.extensions) N.extensions = {...O.extensions,...N.extensions};
  if (O.allowed && !N.allowed) N.allowed = O.allowed;
  N.items = N.items.filter(i => ok(i.id)); N.recs = N.recs.filter(r => ok(r.id) && tasks.includes(r.task)); N.batches = N.batches.filter(b => ok(b.id) && tasks.includes(b.task));
  const refs = (d.refs || []).filter(r => ok(r.id) && ok(r.itemId) && /^data:image\/\w+;base64,[\w+/=]+$/.test(r.thumb)).map(r => ({ id: r.id, itemId: r.itemId, thumb: r.thumb, vec: b64ToF32(r.vec) }));
  const skipped = [
    ['품목', d.state.items.length - N.items.length],
    ['모은 자료', (d.state.recs || []).length - N.recs.length],
    ['묶음', (d.state.batches || []).length - N.batches.length],
    ['학습 사진', (d.refs || []).length - refs.length]
  ].filter(([, n]) => n).map(([name, n]) => name + ' ' + n + '건');
  if (skipped.length && !confirmUI('읽을 수 없는 자료가 있습니다.\n' + skipped.join('\n') + '\n이 자료를 제외하고 나머지만 가져올까요?')) return false;
  let own = O.recs, take = true; const diff = [];
  if (same) {
    if (!confirmUI('확인을 누르면 백업한 때로 돌아가고 그 뒤에 모은 대기 자료는 사라집니다.\n\n이미 ERP에 넣고 지운 자료가 다시 보이면 삭제하세요. 같은 자료를 다시 보내지 마세요.')) return false;
    own = own.filter(r => r.status !== 'new'); // 전송 이력 중복 방지
    if (O.seq.d >= (N.seq.d || '')) N.seq = O.seq.d === N.seq.d ? { d: O.seq.d, r: Math.max(O.seq.r || 0, N.seq.r || 0), b: Math.max(O.seq.b || 0, N.seq.b || 0) } : O.seq;
  } else { // 기기 교체 때만 수집분 이동
    const n = N.recs.filter(r => r.status !== 'done').length, sure = (X, l, v) => X.lists[l].includes(v) && !(X.tmp[l] || []).includes(v), lists = {}, tmp = {}, codes = {};
    take = n > 0 && confirmUI(`다른 기기에서 만든 백업입니다. 아직 ERP에 보내지 않은 자료 ${n}건도 이 기기로 옮길까요?\n\n휴대폰을 바꾸는 경우에만 '확인'을 누르세요. 다른 사람에게 품목만 나눠 주는 것이면 '취소'를 누르세요. 품목과 목록은 어느 쪽이든 가져옵니다.`);
    for (const l in LISTS) {
      const mine = O.codes[l] || {}, his = N.codes[l] || {}; lists[l] = uniq(N.lists[l], O.lists[l]); tmp[l] = lists[l].filter(v => !sure(N, l, v) && !sure(O, l, v)); codes[l] = { ...mine, ...his };
      for (const v in mine) if (mine[v] && his[v] && mine[v] !== his[v] && O.recs.some(r => r.status !== 'done' && Object.keys(r.h).some(k => HLIST[k] === l && r.h[k] === v))) diff.push(`${LISTS[l]} 번호 · ${v}: ${mine[v]} → ${his[v]}`);
    }
    Object.assign(N, { did: O.did, device: O.device, seq: O.seq, head: O.head, last: O.last, opt: O.opt, lists, tmp, codes, maps: { ...O.maps, ...N.maps }, screens: { ...O.screens, ...N.screens } });
  }
  const to = {}, used = new Set(own.map(r => r.itemId));
  // 빈 품번을 채울 때도 첫 품목이 우선
  const byId = new Map(), byCode = new Map(), bars = new Map();
  const index = (i, p) => {
    if (!byId.has(i.id)) byId.set(i.id, p);
    const c = normCode(i.code);
    if (!byCode.has(c) || p < byCode.get(c)) byCode.set(c, p);
  };
  N.items.forEach(index);
  // 합치기 전 백업 기준
  const original = new Map(byCode);
  if (!same) for (const i of N.items) for (const b of i.barcodes || []) {
    const k = trimGtin(normCode(b)); if (!bars.has(k)) bars.set(k, i);
  }
  const lookup = v => {
    const c = normCode(v);
    return c && (N.items[original.get(c)] || bars.get(trimGtin(c)));
  };
  const matchCode = v => {
    const c = normCode(v);
    let p = byCode.get(c);
    // 위치가 달라져야 다시 찾는다.
    if (p != null && normCode(N.items[p].code) !== c) {
      while (++p < N.items.length && normCode(N.items[p].code) !== c) {}
      if (p === N.items.length) { byCode.delete(c); return; }
      byCode.set(c, p);
    }
    return p;
  };
  for (const o of O.items) {
    const p = byId.get(o.id) ?? (o.code ? matchCode(o.code) : undefined);
    const x = N.items[p], y = !x && !same && lookup(o.code);
    if (y) diff.push(`번호 ${o.code} · ${o.name}의 품번이면서 ${y.name}의 바코드`);
    const keep = same ? o.barcodes || [] : (o.barcodes || []).filter(c => { const z = lookup(c); if (z && z.id !== x?.id) diff.push(`바코드 ${c} · ${o.name} → ${z.name}`); return !z; });
    if (x) {
      to[o.id] = x.id; if (!same) { x.barcodes = [...(x.barcodes || []), ...keep]; if (!x.code && !(o.code && original.has(normCode(o.code)))) { x.code = o.code; index(x, p); } }
      if (o.code && normCode(x.code) !== normCode(o.code) && own.some(r => r.itemId === o.id && r.status !== 'done')) diff.push(`품번 · ${o.name}: ${o.code} → ${x.code || '없음'}`);
    } else if (!same || used.has(o.id)) {
      const added = { ...o, barcodes: keep }; index(added, N.items.length); N.items.push(added);
    }
  }
  // 대기 중인 번호나 연결 변경만 확인
  if (diff.length && !confirmUI(`이 기기와 백업이 서로 다릅니다. 백업대로 바꿀까요?\n\n${some3(diff)}\n\n바뀐 품번과 번호는 아직 ERP에 보내지 않은 자료에도 쓰입니다. 잘 모르면 '취소'를 누르세요.`)) return false;
  if (!same) for (const r of REFS) { const itemId = to[r.itemId] || r.itemId; if (!refs.some(x => x.id === r.id) && refs.filter(x => x.itemId === itemId).length < MAXREF) refs.push({ ...r, itemId }); }
  const ids = new Set(own.map(r => r.id));
  let have;
  try { have = new Set(await idb('photos', 'readonly', s => s.getAllKeys())); }
  catch (e) { throw new Error('사진 목록을 읽지 못해 가져오지 않았습니다. 다시 시도하세요.'); }
  // 이전 휴대폰이 보낸 묶음의 자료를 이 휴대폰에서도 따로 다뤘으면 멈춘다. 그대로 합치면 남은 줄이 대기로 풀려 같은 수량이 두 번 들어간다
  const mine = new Map(own.map(r => [r.id, r])), twice = take && !same && N.batches.find(b => b.ids.some(i => mine.has(i)) && b.ids.some(i => mine.get(i)?.batch !== b.id));
  if (twice) { alertUI(`두 휴대폰에서 같은 자료를 따로 다뤄서 가져오지 않았습니다. 그대로 합치면 ERP에 두 번 들어갈 수 있습니다.\n\n이전 휴대폰에서 보낸 묶음: ${shortNo(twice.no)}\n이 휴대폰에도 있는 자료:\n${some3(twice.ids.filter(i => mine.has(i)).map(i => shortNo(mine.get(i).no)))}\n\nERP에 들어갔는지 확인하세요. 들어갔으면 이 휴대폰에서 그 자료를 지우고, 아니면 이전 휴대폰에서 묶음을 되돌려 새로 백업한 뒤 다시 가져오세요.`); return false; }
  N.batches = [...O.batches.filter(b => own.some(r => r.batch === b.id)), ...(take ? N.batches.filter(b => !b.ids.some(i => ids.has(i))) : [])];
  N.recs = [...own.map(r => ({ ...r, itemId: to[r.itemId] || r.itemId })), ...(take ? N.recs.filter(r => !ids.has(r.id)) : [])];
  N.recs.forEach(r => { r.photo = have.has(r.id); if (r.status !== 'new' && !N.batches.some(b => b.id === r.batch)) { r.status = 'new'; delete r.batch; } });
  Object.assign(N, { relay: O.relay, group: O.group || N.group, demo: false });
  const packed = await Promise.all(refs.map(r => packRef(r)));
  await writing;
  if (dead || locked() || S !== O) return false;
  const key = Lock.on() ? KEYE : KEY, previous = localStorage.getItem(key);
  S = N; if (!await save()) { if (S === N) S = O; return false; }
  activeHead = null;
  const written = localStorage.getItem(key);
  try {
    await idb('refs', 'readwrite', s => {
      try { s.clear(); packed.forEach(p => s.put(p)); }
      catch (e) { s.transaction.abort(); throw e; }
    });
  } catch (e) {
    // 암호문 그대로 복구
    if (dead || locked() || S !== N || localStorage.getItem(key) !== written)
      throw new Error('학습 사진을 저장하지 못했고 자료가 바뀌어 되돌릴 수 없습니다. 보내기 전에 자료와 사진을 확인하세요.');
    try { if (previous === null) localStorage.removeItem(key); else localStorage.setItem(key, previous); }
    catch (err) { throw new Error('학습 사진 저장과 자료 되돌리기가 실패했습니다. 보내기 전에 자료를 확인하세요.'); }
    S = O;
    throw new Error('학습 사진을 저장하지 못해 이전 자료로 되돌렸습니다. 저장 공간을 확인하고 다시 가져오세요.');
  }
  if (dead || locked() || S !== N) return false;
  await restartPacks();
  REFS = refs;
  N.recs.forEach(r => have.delete(r.id));
  try { await idb('photos', 'readwrite', s => { have.forEach(k => s.delete(k)); }); }
  catch (e) { render(); throw new Error('자료는 가져왔지만 쓰지 않는 사진이 남았습니다. 기기를 넘기기 전에 관리자에게 알리세요.'); }
  render();
}
// 샘플 백업·전송 금지
async function noDemo() {
  if (!S.demo) return true; if (!confirmUI('샘플과, 둘러보는 동안 넣은 자료를 모두 지우고 실제 자료로 시작합니다. 계속할까요?')) return false;
  const { did, device, group, relay, seq, opt, allowed } = S;
  const next = { ...blank(), did, device, group, relay, seq, opt, allowed };
  if (!await saveFields(next, null, null, true)) return false;
  activeHead = null; REFS = [];
  await restartPacks(); render();
  try {
    for (const n of ['photos', 'refs']) await idb(n, 'readwrite', s => { s.clear(); });
  } catch (e) { toast('샘플을 지웠지만 사진을 정리하지 못했습니다.', 5000); return false; }
  toast('샘플을 지웠습니다'); return true;
}
function sample() {
  if (S.items.length || S.recs.length) return toast('이미 자료가 있어 샘플을 넣지 않았습니다', 3000);
  const data = { ...S, demo:true, seq:{...S.seq}, items:[], recs:[], head:{...S.head}, lists:{...S.lists} };
  const add = (code, name, spec, unit, type, lot, barcodes = []) => { const o = { id: uid(), code, name, spec, unit, type, lot, barcodes }; data.items.push(o); return o; };
  const a = add('RM-001', '알루미늄 판재', '1T 1000×2000', '장', '원자재', true), b = add('RM-002', '육각볼트 M6', 'M6×20', 'EA', '원자재', false, ['8801234000024']), c = add('FG-100', '브라켓 A형', '100×50', 'EA', '제품', true); add('PK-001', '포장박스(중)', '400×300×200', 'EA', '저장품', false); add('FG-200', '브라켓 B형', '150×80', 'EA', '제품', true);
  const ls = { wh: ['자재창고', '제품창고', '생산현장'], partner: ['샘플금속', '샘플상사'], wc: ['프레스 1호기', '프레스 2호기'], proc: ['성형', '검사'], worker: ['홍길동'], loc: ['A-01', 'A-02'] }; for (const k in ls) data.lists[k] = [...new Set([...data.lists[k], ...ls[k]])];
  const rec = (task, it, qty, h, o = {}) => data.recs.push({ id: uid(), no: seqNo('r','',3,data), ts: Date.now() - data.recs.length * 6e4, task, itemId: it ? it.id : '', raw: it ? it.code : 'X-7731|L0921|40', qty, bad: 0, lot: '', memo: '', via: 'bar', status: 'new', photo: false, h: cleanHead(task, { date: today(), ...h }), ...o });
  const hi = { partner: '샘플금속', wh: '자재창고' }, hp = { wo: 'WO-1201', wc: '프레스 1호기', proc: '성형', worker: '홍길동' };
  rec('prod', c, 150, hp, { bad: 3, lot: 'P1223-A' }); rec('matin', a, 200, hi, { lot: '00417' }); rec('matin', b, 3000, hi); rec('matin', b, 500, hi); rec('matin', null, 40, hi, { lot: 'L0921' });
  data.head.prod = data.head.prod || { ...hp, date: today(), _set: today() }; data.head.matin = data.head.matin || { ...hi, date: today(), _set: today() };
  return saveFields(data, () => { render(); toast('샘플 자료를 넣었습니다'); });
}
const ACT = {
  features:featureSheet, extra:(k,id)=>hook('press',id,k),
  group: k => {
    if (k === S.group) return;
    const tasks = GROUPS[k].tasks;
    return saveFields({group:k, last:tasks.includes(S.last) ? S.last : tasks[0]}, () => {
      render(); toast(`첫 화면을 ${GROUPS[k].l}용으로 바꿨습니다`);
    });
  },
  show: k => { UI.rt = k || ''; UI.rs = k ? '' : 'new'; ACT.tab('recs'); },
  tab: k => { UI.tab = k; render(); scrollTo(0, 0); }, start: k => startTask(k), scanLast: () => startTask(S.last), rs: k => { UI.rs = k; render(); }, rt: k => { UI.rt = k; render(); },
  rec: (k, id) => entrySheet({ rec: S.recs.find(r => r.id === id) }), mk: k => makeBatch(k), batch: (k, id) => batchSheet(id), olddone: () => { UI.old = true; render(); }, map: k => mapSheet(k, render),
  item: (k, id) => itemSheet(id), newItem: () => itemEdit(), import: async () => { if (await noDemo()) importSheet(); }, labels: labelSheet, lists: listsSheet, sample, unsample: noDemo,
  outside: () => { location.href = /KAKAOTALK/i.test(navigator.userAgent) ? 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href) : `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`; setTimeout(() => toast('열리지 않으면 이 앱의 메뉴에서 ‘다른 브라우저로 열기’를 눌러 주세요', 5000), 1500); },
  camClose: () => camTop().close(), camHead: () => { const c = camTop(); if (c.collect) headSheet(c.collect); },
  prep: async () => {
    const e = $('#prep');
    if (!e || e.closest('button').disabled) return;
    const button = e.closest('button');
    button.disabled = true;
    e.textContent = '받는 중…';
    try {
      // 성공분을 모두 기다려 센다.
      const files = [LIB.bar, LIB.barW, ...photoLibs()];
      const results = await Promise.allSettled(files.map(lib => verified(...lib)));
      const failed = results.find(r => r.status === 'rejected');
      const checks=[];
      hook('preparedForm',{wait:job=>checks.push(job)});
      if (failed) throw failed.reason;
      const {libs}=await fieldManifest(navigator.serviceWorker.controller);
      const stored=await cachedFiles(libs,files)==='파일 확인됨';
      await Promise.all(checks);
      if (!stored) throw Error('인식 파일을 모두 확인하지 못해 준비가 끝나지 않았습니다. 연결과 저장 공간을 확인하고 다시 시도하세요.');
      await Promise.all([detector(), embedder()]);
      e.textContent = '다시 받기';
      toast('인식 파일을 확인했습니다.');
    } catch (x) { toast(x.message, 3500); e.textContent = '다시 시도'; }
    finally { button.disabled = false; }
  },
  backup: () => S.demo ? toast('샘플은 백업할 수 없습니다. 먼저 샘플을 지우세요', 3000) : backupSheet(), lock: () => lockSheet(), relay: relaySheet,
  restore: async () => { const [f] = await askFile('.json,application/json'); if (!f) return; try { if (f.size>64*1024*1024) throw Error('백업 파일이 너무 큽니다. 가져오지 않았으니 64MB 이하의 백업을 고르세요'); let t = await f.text(); const o = JSON.parse(t); if (o.app === 'mcap-enc') { const pw = await askPw(); if (!pw) return; t = await openBackup(o, pw); } if (S.demo) checkBackup(JSON.parse(t)); if (await noDemo() && await restore(t) !== false) toast('가져왔습니다'); } catch (e) { toast(e instanceof SyntaxError ? '백업 파일을 읽지 못해 가져오지 않았습니다. 원본 기기에서 다시 백업하세요' : e.message, 3500); } },
  clean: async () => {
    const d = S.recs.filter(r => r.status === 'done'); if (!d.length) return toast('완료한 자료가 없어 지우지 않았습니다. 완료 상태를 확인하세요'); if (!confirmUI(`ERP 입력 완료로 표시한 ${d.length}건과 첨부 사진을 이 기기에서 지울까요?`)) return;
    const current = S, {recs, batches} = S;
    S.recs = recs.filter(r => r.status !== 'done'); S.batches = batches.filter(b => b.status !== 'done');
    if (!await save()) {
      if (!dead && !locked() && S === current) Object.assign(S, {recs, batches});
      return;
    }
    render();
    try { await idb('photos', 'readwrite', s => { d.forEach(r => s.delete(r.id)); }); }
    catch (e) { return toast('목록은 정리했지만 사진이 남았습니다. 기기를 넘기기 전에 관리자에게 알리세요.', 4500); }
    toast('정리했습니다');
  },
  reset: async () => { const n = S.recs.filter(r => r.status !== 'done').length; if (!confirmUI(`품목, 바코드 연결, 학습 사진, 모은 자료를 모두 지웁니다.${n ? `\nERP에 보내지 않은 자료 ${n}건도 사라집니다.` : ''}\n되돌릴 수 없습니다. 계속할까요?`)) return; await wipeAll(); save(); render(); toast('모두 지웠습니다'); }
};
document.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (a) ACT[a.dataset.act](a.dataset.k, a.dataset.id); });
document.addEventListener('input', e => { if (e.target.id === 'iq') { UI.iq = e.target.value; $('#il').innerHTML = itemRows(); } }); // 한글 조합 중 포커스 유지
document.addEventListener('change', e => {
  const input = e.target;
  if (input.id !== 'dev') return;
  const device = input.value.trim();
  saveFields({ device }, () => {
    $('#sub').textContent = subText(); toast('저장했습니다');
  }, () => { if (input.value.trim() === device) input.value = S.device; });
});
let swReg = null, swAt = Date.now();
document.addEventListener('visibilitychange', () => {
  document.body.classList.toggle('privacy',document.hidden && Lock.on());
  if (dead) return;
  if (document.hidden) {
    if (!hidAt) hidAt = { wall: Date.now(), start: performance.now() };
    return stopCam();
  }
  const hidden = hidAt;
  hidAt = null;
  // 절전 중 멈출 수 있는 경과 시계와 사용자가 바꿀 수 있는 기기 시계를 함께 확인한다.
  if (Lock.key && hidden) {
    const wall = Date.now() - hidden.wall;
    if (wall < 0 || wall >= LOCKMS || performance.now() - hidden.start >= LOCKMS) return lockNow();
  }
  const now = Date.now();
  if (swReg && (now < swAt || now - swAt >= 6 * 3600e3)) {
    swAt = now;
    swReg.update().catch(() => toast('새 버전을 확인하지 못했습니다. 연결을 확인하세요.'));
  }
  if (camTop()) { camHeadText(); startCam(); }
});

if (window.top !== window.self) document.body.remove(); // 외부 프레임 금지
else (async () => {
  await Promise.race([access || onlyWindow(), sleep(1500)]);
  if (dead) return stopWindow();
  if (locked()) { S=blank(); return lockScreen(); }
  try { S = loadState(); }
  catch (e) {
    dead = true; S = blank();
    const el = $('#lock'); el.hidden = false;
    el.innerHTML = '<div><h2>저장 자료를 읽을 수 없습니다</h2><p>원래 자료를 덮어쓰지 않도록 멈췄습니다. 이 기기의 자료를 지우지 말고 관리자에게 알려 주세요.</p><button class="btn primary">다시 읽기</button></div>';
    $('button', el).onclick = () => location.reload();
    return;
  }
  await startPacks(); if (dead) return; render(); loadRefs().then(render);
})();
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  const sw = navigator.serviceWorker, had = !!sw.controller;
  sw.addEventListener('controllerchange', () => {
    if (!had || dead) return;
    if (performance.now() < 2e4 && !layers.length && !Lock.key && !/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && !sessionStorage.getItem('upd')) { sessionStorage.setItem('upd', '1'); location.reload(); }
    else toast('새 버전을 받았습니다. 앱을 닫았다가 다시 열면 적용됩니다', 4000);
  });
  sw.register('sw.js').then(r => { swReg = r; }).catch(() => {});
}
