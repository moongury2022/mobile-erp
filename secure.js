'use strict';
/* 보안 기능. 형식과 근거는 SECURITY.md 참고. 직접 만든 암호는 쓰지 않고 브라우저 내장 WebCrypto만 쓴다.
   1) 앱 잠금: PIN으로 이 기기의 자료를 암호화해 보관
   2) 봉투(seal): 등록한 중계 PC만 풀 수 있게 암호화하고, 이 기기의 서명을 붙인다. 중간 보관함은 내용을 볼 수 없다
   3) 외부 라이브러리 변조 검사 */
const SUB = crypto.subtle;
const enc8 = s => new TextEncoder().encode(s), dec8 = b => new TextDecoder().decode(b), rnd = n => crypto.getRandomValues(new Uint8Array(n));
const toB64 = a => {
  const u = new Uint8Array(a.buffer || a, a.byteOffset || 0, a.byteLength);
  // 큰 품목표를 잠글 때 바이트마다 임시 문자열을 만들지 않는다.
  if (typeof u.toBase64 === 'function') return u.toBase64();
  let s = '';
  for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
  return btoa(s);
};
const unB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const toU = a => toB64(a).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unU = s => { if (!/^[\w-]*$/.test(s)) throw new Error('형식이 잘못되었습니다'); return unB64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)); };
const cat = (...l) => { const o = new Uint8Array(l.reduce((n, x) => n + x.byteLength, 0)); let i = 0; for (const x of l) { o.set(new Uint8Array(x.buffer || x, x.byteOffset || 0, x.byteLength), i); i += x.byteLength; } return o; };
const sha = async (b, alg = 'SHA-256') => new Uint8Array(await SUB.digest(alg, b));
const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');

// ---------- 외부 라이브러리: 미리 확인해 둔 해시와 다르면 실행하지 않는다 ----------
async function verified(url, hash) {
  const r = await fetch(url); if (!r.ok) throw new Error('인식 기능을 내려받지 못했습니다');
  const b = await r.arrayBuffer(); if (toB64(await sha(b)) !== hash) { if (window.caches) for (const k of await caches.keys()) await (await caches.open(k)).delete(url); throw new Error('내려받은 인식 기능이 원본과 달라 실행하지 않았습니다. 다시 받아도 같으면 관리자에게 알리세요'); }
  return b;
}
const verifiedUrl = async (url, hash, type) => URL.createObjectURL(new Blob([await verified(url, hash)], { type }));

// ---------- 키 보관 (꺼낼 수 없는 CryptoKey 그대로 IndexedDB에) ----------
const keyGet = k => idb('keys', 'readonly', s => s.get(k)), keyPut = (k, v) => idb('keys', 'readwrite', s => s.put(v, k));
async function deviceKey() { // 이 기기의 서명 키. 개인키는 앱도 밖으로 꺼낼 수 없다
  let k = await keyGet('sign'); if (!k) { k = await SUB.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify']); await keyPut('sign', k); }
  return k;
}
const devicePub = async () => new Uint8Array(await SUB.exportKey('raw', (await deviceKey()).publicKey)).slice(1); // X||Y 64바이트

// ---------- 앱 잠금 ----------
const LOCK = 'mcap-lock', KEYE = 'mcap-v1e', ITER = 600000;
const OLD_STORE='mlog-v1', OLD_PREFIX='mcap-old-1:';
// 같은 화면에서는 표시 시계를 바꿔도 남은 대기 시간을 그대로 잰다.
let pinPause;
const retryDelay = fails => fails >= 5 ? Math.min(3600e3, 30e3 * 2 ** (fails - 5)) : 0;
function retryWait(m) {
  if (!m.until) { pinPause = null; return 0; }
  const now = performance.now();
  if (pinPause?.until !== m.until || pinPause.iv !== m.iv) {
    const left = Math.max(0, m.until - Date.now());
    pinPause = { until: m.until, iv: m.iv, end: now + Math.min(left, retryDelay(m.fails) || left) };
  }
  return Math.max(0, Math.ceil(pinPause.end - now));
}
const Lock = {
  key: null, // 자료 키. 잠기면 메모리에서 지운다
  on: () => !!localStorage.getItem(LOCK), meta: () => JSON.parse(localStorage.getItem(LOCK)),
  async kek(pin, salt, iter) { // PIN만으로는 다른 기기에서 풀 수 없게 이 기기에만 있는 키를 섞는다
    let d = await keyGet('pepper'); if (!d) { d = await SUB.generateKey({ name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign']); await keyPut('pepper', d); }
    const p = await SUB.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, await SUB.importKey('raw', enc8(pin), 'PBKDF2', false, ['deriveBits']), 256);
    return SUB.importKey('raw', await SUB.sign('HMAC', d, p), 'AES-GCM', false, ['encrypt', 'decrypt']);
  },
  async seal(b, key = Lock.key) { const iv = rnd(12); return { iv, ct: new Uint8Array(await SUB.encrypt({ name: 'AES-GCM', iv }, key, b)) }; },
  async open(o) { return SUB.decrypt({ name: 'AES-GCM', iv: o.iv }, Lock.key, o.ct); },
  async write(json, current) {
    const o = await Lock.seal(enc8(json));
    if (dead) throw new Error('다른 창에서 열었습니다');
    if (current && !current()) return false;
    localStorage.setItem(KEYE, toB64(o.iv) + '.' + toB64(o.ct));
  },
  async read() { const [iv, ct] = localStorage.getItem(KEYE).split('.').map(unB64); return dec8(await Lock.open({ iv, ct })); },
  async wrap(pin, raw) { const salt = rnd(16), iv = rnd(12); return { salt: toB64(salt), iter: ITER, iv: toB64(iv), k: toB64(await SUB.encrypt({ name: 'AES-GCM', iv }, await Lock.kek(pin, salt, ITER), raw)), fails: 0, until: 0 }; },
  async unwrap(pin) { const m = Lock.meta(); return new Uint8Array(await SUB.decrypt({ name: 'AES-GCM', iv: unB64(m.iv) }, await Lock.kek(pin, unB64(m.salt), m.iter), unB64(m.k))); },
  use: async raw => { Lock.key = await SUB.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); raw.fill(0); },
  async enable(pin, json) { // 암호화한 사본을 먼저 만들고 마지막에 원본을 지운다. 원본이 남아 있으면 덜 끝난 것이다(finish)
    const raw = rnd(32), m = await Lock.wrap(pin, raw); await Lock.use(raw);
    try { await Lock.write(json); localStorage.setItem(LOCK, JSON.stringify(m)); await Lock.finish(); return true; }
    catch (e) {
      // 이미 잠근 사진을 되돌리지 못하면 열쇠를 버리지 않는다. 그 열쇠로만 읽을 수 있다. 앱을 다시 열 때 마저 잠근다
      if (Lock.on()) try { await convertStores(null); } catch (x) { return false; }
      localStorage.removeItem(LOCK); localStorage.removeItem(KEYE); Lock.key = null; throw e;
    }
  },
  async protectOld() {
    const old=localStorage.getItem(OLD_STORE), key=Lock.key;
    if (old===null || old.startsWith(OLD_PREFIX)) return;
    // 옛 앱의 주문처럼 현재 앱에 옮겨지지 않은 내용도 원문 그대로 보존한다.
    const sealed=await Lock.seal(enc8(JSON.stringify(old)));
    if (dead || !key || key!==Lock.key || localStorage.getItem(OLD_STORE)!==old) throw Error('기기 자료가 바뀌었습니다. 다시 시도하세요');
    localStorage.setItem(OLD_STORE,OLD_PREFIX+toB64(sealed.iv)+'.'+toB64(sealed.ct));
  },
  async finish() { await convertStores(Lock.key); await Lock.protectOld(); localStorage.removeItem(KEY); },
  async change(pin, next) { const raw = await Lock.unwrap(pin); localStorage.setItem(LOCK, JSON.stringify(await Lock.wrap(next, raw))); raw.fill(0); },
  async disable(json) {
    await writing;
    const sealed=localStorage.getItem(OLD_STORE);
    let original;
    if (sealed?.startsWith(OLD_PREFIX)) {
      const [iv,ct]=sealed.slice(OLD_PREFIX.length).split('.').map(unB64);
      original=JSON.parse(dec8(await Lock.open({iv,ct})));
      if (typeof original!=='string') throw Error('옛 앱 자료를 확인하지 못했습니다. 잠금을 그대로 두고 관리자에게 알리세요');
    }
    const photos = [], refs = [];
    for (const id of await idb('photos', 'readonly', s => s.getAllKeys())) photos.push([id, await openBlob(await idb('photos', 'readonly', s => s.get(id)))]);
    for (const ref of await idb('refs', 'readonly', s => s.getAll())) refs.push(await openRef(ref));
    const d = await db('mcap');
    if (dead) throw new Error('다른 창에서 열었습니다');
    localStorage.setItem(KEY, json);
    try {
      // 그림 하나라도 못 쓰면 암호화한 원본을 모두 유지한다
      await new Promise((resolve, reject) => {
        const tx = d.transaction(['photos', 'refs'], 'readwrite');
        tx.oncomplete = resolve;
        tx.onabort = () => reject(tx.error || new Error('사진을 저장하지 못했습니다'));
        try {
          photos.forEach(([id,p]) => tx.objectStore('photos').put(p,id));
          refs.forEach(r => tx.objectStore('refs').put(r));
        } catch (e) { tx.abort(); reject(e); }
      });
      // 잠금을 끄기로 확인한 경우에만 같은 자리에 잠그기 전 형식을 복구한다.
      if (original!==undefined) {
        try {
          if (dead || localStorage.getItem(OLD_STORE)!==sealed) throw Error('기기 자료가 바뀌었습니다');
          localStorage.setItem(OLD_STORE,original);
        } catch(e) { await convertStores(Lock.key); throw e; }
      }
    } catch (e) { localStorage.removeItem(KEY); throw e; }
    localStorage.removeItem(LOCK); localStorage.removeItem(KEYE); Lock.key = null;
  },
  async tryPin(pin) { // 5번 틀리면 30초, 그 뒤로 틀릴 때마다 두 배(최대 1시간) 기다린다
    const m = Lock.meta(), wait = retryWait(m); if (wait > 0) return { wait };
    try { await Lock.use(await Lock.unwrap(pin)); if (m.fails) localStorage.setItem(LOCK, JSON.stringify({ ...m, fails: 0, until: 0 })); return { ok: true }; }
    catch (e) {
      const fails = m.fails + 1, delay = retryDelay(fails), until = delay ? Date.now() + delay : 0;
      localStorage.setItem(LOCK, JSON.stringify({ ...m, fails, until }));
      pinPause = { until, iv: m.iv, end: performance.now() + delay };
      return { fails, wait: delay };
    }
  }
};
const pinWeak = p => !/^\d{6,12}$/.test(p) ? 'PIN은 숫자 6~12자리로 입력하세요' : /^(\d)\1+$/.test(p) || '01234567890123456789'.includes(p) || '98765432109876543210'.includes(p) || /^(\d{2,3})\1+$/.test(p) ? '너무 쉬운 PIN입니다. 다른 숫자를 쓰세요' : '';
// 사진·학습 자료: 잠금이 켜져 있으면 암호화해 넣고, 읽을 때는 두 형식을 모두 읽는다
const packBlob = async (b, key = Lock.key) => key ? { type: b.type, ...await Lock.seal(await b.arrayBuffer(), key) } : b;
const openBlob = async o => o && o.ct ? new Blob([await Lock.open(o)], { type: o.type }) : o;
const packRef = async (r, key = Lock.key) => key ? { id: r.id, ...await Lock.seal(enc8(JSON.stringify({ i: r.itemId, t: r.thumb, v: toB64(r.vec) })), key) } : r;
const openRef = async o => { if (!o.ct) return o; const d = JSON.parse(dec8(await Lock.open(o))); return { id: o.id, itemId: d.i, thumb: d.t, vec: new Float32Array(unB64(d.v).buffer) }; };
async function convertStores(key) { // key: 암호화, null: 되돌리기. 중간에 멈춰도 섞인 채로 읽을 수 있다
  for (const id of await idb('photos', 'readonly', s => s.getAllKeys())) { const o = await idb('photos', 'readonly', s => s.get(id)); if (!!o?.ct === !!key) continue; const p = await packBlob(await openBlob(o), key); await idb('photos', 'readwrite', s => s.put(p, id)); }
  for (const o of await idb('refs', 'readonly', s => s.getAll())) { if (!!o.ct === !!key) continue; const p = await packRef(await openRef(o), key); await idb('refs', 'readwrite', s => s.put(p)); }
}

// ---------- 백업 파일 암호화 ----------
const pwKey = async (pw, salt, iter) => SUB.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, await SUB.importKey('raw', enc8(pw.normalize('NFC')), 'PBKDF2', false, ['deriveKey']), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
async function lockBackup(text, pw) { const salt = rnd(16), iv = rnd(12); return JSON.stringify({ app: 'mcap-enc', v: 1, iter: ITER, salt: toB64(salt), iv: toB64(iv), ct: toB64(await SUB.encrypt({ name: 'AES-GCM', iv }, await pwKey(pw, salt, ITER), enc8(text))) }); }
async function openBackup(o, pw) { if (o?.app!=='mcap-enc' || o.v!==1 || !Number.isInteger(o.iter) || !(o.iter >= 1e5 && o.iter <= 5e6) || ![o.salt,o.iv,o.ct].every(v=>typeof v==='string' && v.length)) throw new Error('백업 형식이 달라 열지 않았습니다. 원래 기기에서 다시 백업하세요'); try { return dec8(await SUB.decrypt({ name: 'AES-GCM', iv: unB64(o.iv) }, await pwKey(pw, unB64(o.salt), o.iter), unB64(o.ct))); } catch (e) { throw new Error('암호가 틀렸거나 파일이 손상돼 백업을 열지 않았습니다. 암호와 원본 파일을 확인하세요'); } }

// ---------- 중계 PC 등록 QR: FCP1.<암호화 공개키>.<서명 공개키>.<일회용 코드>.<만료(초)>.<옵션>.<이름> ----------
async function parsePair(text) {
  const invalid=()=>{throw Error('등록 QR을 읽지 못해 등록하지 않았습니다. 관리자가 보여 준 QR을 다시 찍으세요');};
  if (typeof text!=='string' || text.length>1024) invalid();
  const p=text.trim().split('.');
  if (p[0]!=='FCP1' || p.length!==7) throw Error('중계 PC의 등록 QR이 아닙니다');
  if (!/^\d{1,12}$/.test(p[4]) || !['-','x'].includes(p[5])) invalid();
  if (Number(p[4])*1000<=Date.now()) throw Error('만료된 등록 QR이라 등록하지 않았습니다. 중계 PC에서 새 QR을 받아 찍으세요');
  let pub,name;
  try {
    pub=unU(p[1]);
    const spub=unU(p[2]);
    name=new TextDecoder('utf-8',{fatal:true}).decode(unU(p[6]));
    if (pub.length!==64 || spub.length!==64 || unU(p[3]).length!==16 ||
        !name.trim() || name.length>40 || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(name)) invalid();
    await SUB.importKey('raw',cat(new Uint8Array([4]),pub),{name:'ECDH',namedCurve:'P-256'},false,[]);
    await SUB.importKey('raw',cat(new Uint8Array([4]),spub),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  } catch { invalid(); }
  return {relay:{pub:p[1],spub:p[2],kid:hex(await sha(pub)).slice(0,16),name,plain:p[5]==='x'},code:p[3]};
}
// 휴대폰과 중계 PC 화면에 똑같이 나와야 하는 확인 번호
async function checkNo(relay, pub) { const h = await sha(cat(enc8('fc-check|' + relay.kid + '|'), pub)); return String(((h[0] << 24 | h[1] << 16 | h[2] << 8 | h[3]) >>> 0) % 1e8).padStart(8, '0').replace(/(....)/, '$1 '); }

// 결과에는 업무 원문 대신 보냈던 묶음과 기기 공개키의 해시만 넣는다
// ---------- 봉투: ECDH(P-256, 매번 새 키) → SHA-512 → AES-256-CBC + HMAC-SHA256, 바깥에 기기 서명(ECDSA) ----------
const SEALF = ['fmt', 'v', 'kind', 'kid', 'from', 'id', 'at', 'epk', 'iv', 'ct'];
async function seal(relay, kind, from, id, text) {
  const e = await SUB.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']), epk = toU(new Uint8Array(await SUB.exportKey('raw', e.publicKey)).slice(1));
  const to = await SUB.importKey('raw', cat(new Uint8Array([4]), unU(relay.pub)), { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const z = new Uint8Array(await SUB.deriveBits({ name: 'ECDH', public: to }, e.privateKey, 256)), k = await sha(cat(z, enc8(`fc-sealed|1|${relay.kid}|${epk}`)), 'SHA-512'), iv = rnd(16);
  const ct = await SUB.encrypt({ name: 'AES-CBC', iv }, await SUB.importKey('raw', k.slice(0, 32), 'AES-CBC', false, ['encrypt']), enc8(text));
  const o = { fmt: 'fc-sealed', v: 1, kind, kid: relay.kid, from, id, at: new Date().toISOString(), epk, iv: toU(iv), ct: toU(ct) }, m = SEALF.map(f => o[f]).join('\n');
  o.mac = toU(await SUB.sign('HMAC', await SUB.importKey('raw', k.slice(32), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc8(m)));
  o.sig = toU(await SUB.sign({ name: 'ECDSA', hash: 'SHA-256' }, (await deviceKey()).privateKey, enc8(m + '\n' + o.mac)));
  z.fill(0); k.fill(0);
  return JSON.stringify(o);
}

// 화면을 준비하면서 쓸 수 있는 창을 먼저 확인한다.
let dead=false;
const onlyWindow = () => navigator.locks && new Promise(ok=>{
  let mine=false;
  navigator.locks.request('mcap',{steal:true},()=>{
    mine=true;
    ok();
    return new Promise(()=>{});
  }).catch(()=>{
    if (!mine) return ok();
    dead=true;
    if (typeof stopWindow==='function') stopWindow();
  });
});
const access = document.currentScript?.hasAttribute('data-app') && window.top===window.self && onlyWindow();
