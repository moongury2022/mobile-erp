'use strict';
// 화면과 무관한 공용 기능: 코드 해석, 엑셀 읽기·쓰기, 표 붙여넣기 해석

// ================= 코드 해석 =================
const normCode = s => String(s ?? '').trim().toUpperCase();
// 상품코드는 앞의 0 개수만 다를 수 있다(UPC·EAN·GTIN-14). 8자리까지만 줄여, 0으로 시작하는 다른 번호를 짧은 코드로 잘못 알아보지 않게 한다
const trimGtin = s => /^\d{8,14}$/.test(s) ? s.padStart(14, '0').replace(/^0{1,6}/, '') : s;
function gtinOk(g) { // 상품코드 검증숫자 확인 (GS1으로 잘못 읽는 것을 막는다)
  const d = g.padStart(14, '0'); let s = 0;
  for (let i = 0; i < 13; i++) s += +d[i] * (i % 2 ? 1 : 3);
  return (10 - s % 10) % 10 === +d[13];
}
const AI_FIXED = { '01': 14, '02': 14, '11': 6, '13': 6, '15': 6, '17': 6, '20': 2 };
const AI_VAR = ['10', '21', '30', '37', '240', '241', '400', '410'];
function parseGS1(code) {
  let s = String(code).replace(/^\][A-Za-z]\d/, '').replace(/^\u001d/, '');
  const o = {};
  if (/^\(\d{2,4}\)/.test(s)) {
    for (const m of s.matchAll(/\((\d{2,4})\)([^(]*)/g)) o[m[1]] = m[2].trim();
  } else {
    if (!/^(01|02)\d{14}/.test(s)) return null;
    while (s) {
      const ai = Object.keys(AI_FIXED).find(a => s.startsWith(a));
      if (ai) { o[ai] = s.slice(2, 2 + AI_FIXED[ai]); s = s.slice(2 + AI_FIXED[ai]).replace(/^\u001d/, ''); continue; }
      const va = AI_VAR.find(a => s.startsWith(a)); if (!va) break;
      const e = s.indexOf('\u001d'); o[va] = s.slice(va.length, e < 0 ? undefined : e); s = e < 0 ? '' : s.slice(e + 1);
    }
  }
  const gtin = o['01'] || o['02']; if (!gtin || !/^\d{14}$/.test(gtin) || !gtinOk(gtin)) return null;
  return { gtin, lot: o['10'] || '', qty: +(o['37'] || o['30'] || 0) || 0 };
}
const codeTokens = s => String(s).split(/[|;,\t\r\n^~\/\s\u001d]+/).filter(Boolean);
function lookupItem(items, k) {
  const n = normCode(k); if (!n) return null;
  const g = trimGtin(n);
  return items.find(i => normCode(i.code) === n) || items.find(i => (i.barcodes || []).some(b => { const m = normCode(b); return m === n || trimGtin(m) === g; })) || null;
}
// 스캔한 코드 → { item, lot, qty, key(품목을 뜻하는 부분), tokens }
function resolveCode(items, raw) {
  const code = String(raw ?? '').replace(/^\][A-Za-z]\d/, '').trim();
  const out = { item: null, lot: '', qty: 0, key: code, tokens: [] };
  if ((out.item = lookupItem(items, code))) return out;
  const g = parseGS1(code);
  if (g) return { ...out, item: lookupItem(items, g.gtin), lot: g.lot, qty: g.qty, key: trimGtin(g.gtin), gs1: true };
  const t = codeTokens(code); out.tokens = t;
  if (t.length < 2) return out;
  const i = t.findIndex(x => lookupItem(items, x));
  out.key = t[i < 0 ? 0 : i];
  if (i >= 0) out.item = lookupItem(items, t[i]);
  const rest = t.filter((_, n) => n !== (i < 0 ? 0 : i));
  const q = rest.findIndex(x => /^(0|[1-9]\d{0,5})(\.\d+)?$/.test(x));
  if (q >= 0) out.qty = +rest.splice(q, 1)[0];
  if (rest.length) out.lot = rest[0].replace(/^lot(no)?[:=#]/i, '');
  return out;
}

// ================= 엑셀 쓰기 (압축 없는 xlsx) =================
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zipStore(files) {
  const enc = new TextEncoder(), parts = [], dir = []; let off = 0;
  for (const [name, text] of files) {
    const n = enc.encode(name), d = enc.encode(text), crc = crc32(d);
    const h = new DataView(new ArrayBuffer(30));
    [[0, 0x04034b50, 4], [4, 20, 2], [6, 0, 2], [8, 0, 2], [10, 0, 2], [12, 0x5A21, 2], [14, crc, 4], [18, d.length, 4], [22, d.length, 4], [26, n.length, 2], [28, 0, 2]].forEach(([o, v, s]) => s === 4 ? h.setUint32(o, v, true) : h.setUint16(o, v, true));
    const c = new DataView(new ArrayBuffer(46));
    [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0, 2], [10, 0, 2], [12, 0, 2], [14, 0x5A21, 2], [16, crc, 4], [20, d.length, 4], [24, d.length, 4], [28, n.length, 2], [42, off, 4]].forEach(([o, v, s]) => s === 4 ? c.setUint32(o, v, true) : c.setUint16(o, v, true));
    parts.push(new Uint8Array(h.buffer), n, d); dir.push(new Uint8Array(c.buffer), n);
    off += 30 + n.length + d.length;
  }
  const size = dir.reduce((a, b) => a + b.length, 0), e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, size, true); e.setUint32(16, off, true);
  return new Blob([...parts, ...dir, new Uint8Array(e.buffer)], { type: XLSX_TYPE });
}
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const xml = s => String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ' ').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const colName = n => { let s = ''; for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
// rows: 숫자는 숫자 셀, 나머지는 글자 셀(품번·LOT의 앞자리 0이 지워지지 않게)
function makeXlsx(rows, sheetName = 'Sheet1') {
  const cols = Math.max(...rows.map(r => r.length));
  const widths = Array.from({ length: cols }, (_, c) => Math.min(40, Math.max(8, ...rows.map(r => [...String(r[c] ?? '')].reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 2 : 1), 2)))));
  const body = rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => v === '' || v == null ? '' : typeof v === 'number' ? `<c r="${colName(c)}${i + 1}"><v>${v}</v></c>` : `<c r="${colName(c)}${i + 1}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`).join('')}</row>`).join('');
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'http://schemas.openxmlformats.org/', R = M + 'officeDocument/2006/relationships', PR = M + 'package/2006/relationships';
  return zipStore([
    ['[Content_Types].xml', `${H}<Types xmlns="${M}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="${M}spreadsheetml/2006/main" xmlns:r="${R}"><sheets><sheet name="${xml(sheetName.replace(/[\\\/?*\[\]:]/g, ' ').slice(0, 31))}" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
    ['xl/worksheets/sheet1.xml', `${H}<worksheet xmlns="${M}spreadsheetml/2006/main"><cols>${widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData></worksheet>`]
  ]);
}

// ================= 엑셀·CSV·붙여넣기 읽기 =================
async function unzip(buf) {
  const v = new DataView(buf), u = new Uint8Array(buf); let e = buf.byteLength - 22;
  while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('엑셀(xlsx) 파일이 아닙니다');
  const files = {}; let p = v.getUint32(e + 16, true);
  for (let i = 0, n = v.getUint16(e + 10, true); i < n; i++) {
    const m = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), o = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + nl)).replace(/\\/g, '/');
    const st = o + 30 + v.getUint16(o + 26, true) + v.getUint16(o + 28, true);
    files[name] = async () => { const d = u.subarray(st, st + size); return m === 0 ? new TextDecoder().decode(d) : new Response(new Blob([d]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); };
    p += 46 + nl + xl + cl;
  }
  return files;
}
async function readXlsx(buf) {
  const z = await unzip(buf), dom = async n => z[n] ? new DOMParser().parseFromString(await z[n](), 'application/xml') : null;
  const all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const wb = await dom('xl/workbook.xml'), rel = await dom('xl/_rels/workbook.xml.rels');
  if (!wb) throw new Error('엑셀(xlsx) 파일이 아닙니다');
  const rid = [...all(wb, 'sheet')[0].attributes].find(a => a.localName === 'id' && a.name !== 'sheetId')?.value;
  const tgt = (rel && all(rel, 'Relationship').find(r => r.getAttribute('Id') === rid)?.getAttribute('Target')) || 'worksheets/sheet1.xml';
  const sheet = await dom(tgt.startsWith('/') ? tgt.slice(1) : 'xl/' + tgt), ss = await dom('xl/sharedStrings.xml');
  const txt = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const strs = ss ? all(ss, 'si').map(txt) : [];
  return all(sheet, 'row').map(r => {
    const out = []; let c = -1;
    for (const cell of all(r, 'c')) {
      const ref = (cell.getAttribute('r') || '').match(/^[A-Z]+/);
      c = ref ? [...ref[0]].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : c + 1;
      const t = cell.getAttribute('t'), val = all(cell, 'v')[0]?.textContent ?? '';
      out[c] = t === 's' ? strs[+val] ?? '' : t === 'inlineStr' ? txt(cell) : (!t || t === 'n') && /\de/i.test(val) ? String(+val) : val; // 긴 바코드가 8.8E+12처럼 저장된 경우
    }
    return Array.from(out, x => String(x ?? '').trim());
  });
}
function parseTable(text) { // 탭(시트에서 복사) 또는 쉼표(CSV)
  text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const d = text.split('\n')[0].includes('\t') ? '\t' : ',';
  const rows = [[]]; let cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"' && cur === '') q = true;
    else if (c === d) { rows.at(-1).push(cur.trim()); cur = ''; }
    else if (c === '\n') { rows.at(-1).push(cur.trim()); cur = ''; rows.push([]); }
    else cur += c;
  }
  rows.at(-1).push(cur.trim());
  return rows.filter(r => r.some(Boolean));
}
async function readTableFile(file) {
  const buf = await file.arrayBuffer(), u = new Uint8Array(buf);
  if (u[0] === 0x50 && u[1] === 0x4b) return (await readXlsx(buf)).filter(r => r.some(Boolean));
  if (u[0] === 0xd0 && u[1] === 0xcf) throw new Error('옛 형식(.xls)입니다. 엑셀에서 .xlsx로 다시 저장해 주세요');
  let t; try { t = new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) { t = new TextDecoder('euc-kr').decode(buf); }
  const rows = parseTable(t);
  // CSV에서 엑셀의 숫자 자동 변환을 막으려 감싼 글자만 푼다
  if (t.includes('\t') || !t.startsWith('"')) return rows;
  return rows.map(row => row.map(value => {
    const match = /^="((?:[^"]|"")*)"$/.exec(value);
    return match ? match[1].replace(/""/g, '"') : value;
  }));
}
const ITEM_COLS = {
  name: /^(품명|품목명|자재명|제품명|품목|자재|제품)$/, code: /^(품번|품목번호|자재번호|제품번호|품목코드|자재코드|제품코드)$/, spec: /^규격$/,
  unit: /^(기준단위|단위|재고단위)$/, type: /자산분류|^품목구분$|^구분$/, lot: /lot.*관리/i, barcode: /바코드|barcode|gtin/i
};
function detectItemCols(rows) {
  let best = { row: 0, cols: {}, n: 0 };
  rows.slice(0, 10).forEach((r, i) => {
    const cols = {}; for (const [k, re] of Object.entries(ITEM_COLS)) { const c = r.findIndex(h => re.test(String(h || '').replace(/\s|\*/g, ''))); if (c >= 0) cols[k] = c; }
    const n = Object.keys(cols).length; if (n > best.n) best = { row: i, cols, n };
  });
  return best;
}
const isYes = v => /^(1|y|yes|true|예|o|관리|v|✓)$/i.test(String(v || '').trim());

// ================= ERP 열 이름 → 수집 항목 추측 =================
function guessField(label) {
  const s = String(label || '').replace(/\s|\*/g, '');
  const rules = [[/지시수량|유효|소요|사업단위|차수|거래처번호|사업자|현재고|금액|단가|시간|공수|인원|부서|환율|통화/, 'blank'], [/불량/, 'bad'], [/생산수량|총수량/, 'total'], [/수량/, 'qty'], [/lot/i, 'lot'], [/작업지시/, 'wo'],
    [/자산분류/, 'type'], [/품번|(품목|자재|제품)(번호|코드)/, 'code'], [/품명|(품목|자재|제품)명|^품목$/, 'name'], [/규격/, 'spec'], [/단위/, 'unit'], [/(도착|입고이동|이동후).*창고/, 'toWh'], [/창고/, 'wh'], [/(도착).*위치/, 'toLoc'], [/위치|로케이션/, 'loc'],
    [/거래처|공급처|고객/, 'partner'], [/워크센터/, 'wc'], [/공정/, 'proc'], [/작업자|담당자/, 'worker'], [/비고|특이|메모|적요/, 'memo'], [/P\/?O|수주|주문|참조/i, 'ref'], [/일자|날짜|일$/, 'date']];
  return (rules.find(([re]) => re.test(s)) || [0, 'blank'])[1];
}
