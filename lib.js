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
  let mismatch = false, amount, ambiguous = false;
  const read = (ai, value) => {
    if (ai === '30' || ai === '37') {
      if (!/^\d{1,8}$/.test(value) || !+value || (amount != null && amount !== +value)) mismatch = true;
      amount = +value;
    }
    if ((ai === '01' || ai === '02') && (o['01'] ?? o['02'] ?? value) !== value) ambiguous = true;
    o[ai] = value;
  };
  if (/^\(\d{2,4}\)/.test(s)) {
    for (const m of s.matchAll(/\((\d{2,4})\)([^(]*)/g)) read(m[1], m[2].trim());
  } else {
    if (!/^(01|02)\d{14}/.test(s)) return null;
    while (s) {
      const ai = Object.keys(AI_FIXED).find(a => s.startsWith(a));
      if (ai) { read(ai, s.slice(2, 2 + AI_FIXED[ai])); s = s.slice(2 + AI_FIXED[ai]).replace(/^\u001d/, ''); continue; }
      const va = AI_VAR.find(a => s.startsWith(a)); if (!va) { mismatch ||= amount == null; break; } // 모르는 항목 뒤에 수량이 남아 있을 수 있다
      const e = s.indexOf('\u001d'); read(va, s.slice(va.length, e < 0 ? undefined : e)); s = e < 0 ? '' : s.slice(e + 1);
    }
  }
  if (ambiguous) return { ambiguous: true };
  const gtin = o['01'] || o['02']; if (!gtin || !/^\d{14}$/.test(gtin) || !gtinOk(gtin)) return null;
  return { gtin, lot: o['10'] || '', qty: mismatch ? 0 : (amount || 0), needsQty: mismatch };
}
// 라벨 한 장은 구분자 하나로 칸을 나눈다. 칸 안의 /나 빈칸까지 자르면 A100/R을 A100으로, LOT의 뒷자리를 수량으로 읽는다
const sureCut = s => /[|;\t\r\n^\u001d]/.test(s);
const codeTokens = s => String(s).split(sureCut(s) ? /[|;,\t\r\n^\u001d]+/ : /[\s,]/.test(s) ? /[\s,]+/ : /[~\/]+/).map(x => x.replace(/^[\s~\/]+|[\s~\/]+$/g, '')).filter(Boolean);
const lotOnly = s => s.replace(/^lot(\s*no)?\.?[\s:=#]+/i, '').trim();
function itemMatches(items, k) {
  const n = normCode(k); if (!n) return [];
  const exact = items.filter(i => normCode(i.code) === n || i.barcodes?.some(b => normCode(b) === n));
  if (exact.length || !/^\d{8,14}$/.test(n)) return exact;
  const g = trimGtin(n);
  return items.filter(i => i.barcodes?.some(b => trimGtin(normCode(b)) === g));
}
function lookupItem(items, k) {
  const n = normCode(k); if (!n) return null;
  const g = trimGtin(n);
  return items.find(i => normCode(i.code) === n) || items.find(i => (i.barcodes || []).some(b => { const m = normCode(b); return m === n || trimGtin(m) === g; })) || null;
}
// 스캔한 코드 → { item, lot, qty, key(품목을 뜻하는 부분), tokens }
function resolveCode(items, raw) {
  const code = String(raw ?? '').replace(/^\][A-Za-z]\d/, '').trim();
  const out = { item: null, lot: '', qty: 0, key: code, tokens: [] };
  const match = itemMatches(items, code);
  if (match.length > 1) return { ...out, ambiguous:true };
  if (match.length) return { ...out, item:match[0] };
  const g = parseGS1(code);
  if (g?.ambiguous) return { ...out, ambiguous:true };
  if (g) {
    const found = itemMatches(items, g.gtin);
    return { ...out, item: found.length === 1 ? found[0] : null, ambiguous: found.length > 1, lot: g.lot, qty: g.qty, key: trimGtin(g.gtin), gs1: true, needsQty: g.needsQty };
  }
  const t = codeTokens(code); out.tokens = t;
  if (t.length < 2) return out;
  const matches = t.map(x => itemMatches(items, x)), whole = normCode(code);
  // 자른 조각보다 긴 품번이 라벨에 그대로 있으면(A100/R/L5/20) 어디까지가 품번인지 사람이 고른다
  const longer = items.some(i => [i.code, ...(i.barcodes || [])].some(c => whole.includes(c = normCode(c)) && codeTokens(c).length > 1 && !t.some(x => normCode(x) === c)));
  if (longer || new Set(matches.flat()).size > 1) return { ...out, ambiguous:true };
  const i = matches.findIndex(list => list.length);
  out.key = t[i < 0 ? 0 : i];
  if (i >= 0) out.item = matches[i][0];
  const rest = t.filter((_, n) => n !== (i < 0 ? 0 : i));
  const q = rest.findIndex(x => /^(0|[1-9]\d{0,5})(\.\d+)?(\s+\D+)?$/.test(x)); // 20, 20 EA
  if (q >= 0) out.qty = parseFloat(rest.splice(q, 1)[0]);
  if ((q < 0 ? !sureCut(code) : !out.qty) || rest.some(x => (q < 0 ? x.split(/[\s~\/]+/) : [x]).some(y => /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(y)))) {
    out.qty = 0; out.needsQty = true;
  }
  if (rest.length) out.lot = lotOnly(rest[0]);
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
const TABLE_LIMIT = 16*1024*1024, SHEET_LIMIT = 24*1024*1024;
function tableTooLarge() { throw Error('크기가 커서 표를 읽지 않았습니다. 원본을 보관하고 파일을 나눠 주세요'); }
function brokenSheet() { throw Error('엑셀 파일이 손상돼 읽지 않았습니다. 원본을 다시 저장해 주세요'); }
async function readSheetBytes(stream,limit) {
  const reader=stream.getReader(), chunks=[];
  let n=0;
  try {
    for (;;) {
      const {value,done}=await reader.read();
      if (done) break;
      n+=value.length;
      if (n>limit) { await reader.cancel(); tableTooLarge(); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  const out=new Uint8Array(n);
  let i=0;
  for (const c of chunks) { out.set(c,i); i+=c.length; }
  return out;
}
async function unzip(buf) {
  if (buf.byteLength>TABLE_LIMIT) tableTooLarge();
  const v=new DataView(buf), u=new Uint8Array(buf); let e=buf.byteLength-22;
  while (e>=0 && v.getUint32(e,true)!==0x06054b50) e--;
  if (e<0) throw Error('엑셀 파일을 읽지 못했습니다. 원본을 .xlsx로 저장한 뒤 다시 여세요');
  const files=Object.create(null), n=v.getUint16(e+10,true);
  let p=v.getUint32(e+16,true), left=SHEET_LIMIT;
  if (n>2048) tableTooLarge();
  for (let i=0;i<n;i++) {
    if (p+46>e || v.getUint32(p,true)!==0x02014b50) brokenSheet();
    const m=v.getUint16(p+10,true), size=v.getUint32(p+20,true), nl=v.getUint16(p+28,true), xl=v.getUint16(p+30,true), cl=v.getUint16(p+32,true), o=v.getUint32(p+42,true);
    const len=v.getUint32(p+24,true), crc=v.getUint32(p+16,true);
    const name=new TextDecoder().decode(u.subarray(p+46,p+46+nl)).replace(/\\/g,'/');
    if (files[name] || o+30>e || v.getUint32(o,true)!==0x04034b50) brokenSheet();
    const st=o+30+v.getUint16(o+26,true)+v.getUint16(o+28,true);
    if (st+size>e || p+46+nl+xl+cl>e) brokenSheet();
    files[name]=async()=>{
      if (len>left) tableTooLarge();
      if (m!==0 && m!==8) brokenSheet();
      const data=u.subarray(st,st+size);
      // 크기 표시를 믿지 않고 실제 풀린 양을 센다.
      const bytes=m===0 ? data : await readSheetBytes(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')),len);
      if (bytes.length!==len || crc32(bytes)!==crc) brokenSheet();
      left-=len;
      return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
    };
    p+=46+nl+xl+cl;
  }
  return files;
}
// 품번의 끝자리가 반올림되지 않게 지수만큼 소수점만 옮긴다.
function expandNumber(value) {
  if (value.length>1024) tableTooLarge();
  const m = /^([+-]?)(\d*)(?:\.(\d*))?e([+-]?\d+)$/i.exec(value.trim());
  if (!m || (!m[2] && !m[3]) || Math.abs(+m[4])>324) brokenSheet();
  const digits=m[2]+(m[3] || ''), at=m[2].length + Number(m[4]);
  if (!/[1-9]/.test(digits)) return '0';
  const whole=at<=0 ? '0' : digits.slice(0,at).padEnd(at,'0').replace(/^0+(?=\d)/,'');
  const part=('0'.repeat(Math.max(0,-at))+digits.slice(Math.max(0,at))).replace(/0+$/,'');
  return (m[1]==='-' ? '-' : '') + whole + (part ? '.'+part : '');
}
async function readXlsx(buf,ask,pick) { // pick: 시트 이름들을 받아 고른 순서를 돌려준다
  const z=await unzip(buf), dom=async name=>{
    if (!z[name]) return null;
    const text=await z[name]();
    if (/<!DOCTYPE/i.test(text)) brokenSheet();
    const d=new DOMParser().parseFromString(text,'application/xml');
    if (d.querySelector('parsererror')) brokenSheet();
    return d;
  };
  const all = (n, t) => [...n.getElementsByTagNameNS('*', t)];
  const wb = await dom('xl/workbook.xml'), rel = await dom('xl/_rels/workbook.xml.rels');
  if (!wb) throw new Error('엑셀 파일을 읽지 못했습니다. 원본을 .xlsx로 저장한 뒤 다시 여세요');
  const tabs = all(wb,'sheet'), shown = tabs.filter(t => !/^(very)?hidden$/i.test(t.getAttribute('state')));
  let tab = shown[0] || tabs[0];
  if (!tab) brokenSheet();
  if (pick && shown.length > 1) {
    tab = shown[await pick(shown.map(t => t.getAttribute('name') || ''))];
    if (!tab) throw Error('시트를 고르지 않아 읽지 않았습니다');
  }
  const rid = [...tab.attributes].find(a => a.localName === 'id' && a.name !== 'sheetId')?.value;
  let tgt = 'worksheets/sheet1.xml';
  if (rid !== undefined) { // 연결이 없거나 둘이면 다른 시트를 대신 읽지 않는다
    const links = rel ? all(rel, 'Relationship').filter(r => r.getAttribute('Id') === rid) : [];
    tgt = links[0]?.getAttribute('Target');
    if (links.length !== 1 || !tgt) brokenSheet();
  }
  const sheet = await dom(tgt.startsWith('/') ? tgt.slice(1) : 'xl/' + tgt), ss = await dom('xl/sharedStrings.xml');
  if (!sheet || sheet.documentElement.localName!=='worksheet') brokenSheet();
  if (all(sheet,'c').some(c=>c.getAttribute('t')==='e')) throw Error('엑셀에 오류 값이 있어 읽지 않았습니다. 원본을 고친 뒤 다시 여세요');
  const on = (node,name) => /^(1|true)$/i.test(node.getAttribute(name));
  const zero = (node,name) => node.hasAttribute(name) && +node.getAttribute(name) === 0;
  const warnings = [];
  if (/^(very)?hidden$/i.test(tab.getAttribute('state'))) warnings.push('맨 앞에 있는 숨긴 시트를 읽습니다.');
  const styles = await dom('xl/styles.xml'), dates = new Set(), zeros = new Map(); // zeros: 00000 서식. 512가 00512로 보인다
  if (styles) {
    const custom = new Set(all(styles,'numFmt').filter(f => /[ymdhs]/i.test(
      (f.getAttribute('formatCode') || '').replace(/"[^"]*"|\\.|\[(?!(?:h+|m+|s+)\])[^\]]*\]/gi,'')
    )).map(f=>f.getAttribute('numFmtId')));
    const digits = new Map(all(styles,'numFmt').filter(f => /^00+$/.test(f.getAttribute('formatCode'))).map(f => [f.getAttribute('numFmtId'), f.getAttribute('formatCode').length]));
    const group=all(styles,'cellXfs')[0];
    if (group) all(group,'xf').forEach((x,i)=>{
      const id=x.getAttribute('numFmtId');
      if (digits.has(id)) zeros.set(i, digits.get(id));
      if (custom.has(id) || /^(1[4-9]|2[0-2]|2[7-9]|3[0-6]|4[5-7]|5[0-8])$/.test(id)) dates.add(i);
    });
  }
  if (all(sheet,'c').some(c=>{
    const type=c.getAttribute('t');
    return type==='d' || ((!type || type==='n') && dates.has(+c.getAttribute('s')) && c.textContent.trim());
  })) warnings.push('날짜 칸이 있습니다. 품번이 날짜나 숫자로 바뀌지 않았는지 확인하세요.');
  if (all(sheet,'mergeCell').length) warnings.push('합친 셀은 첫 칸에만 값이 들어갑니다.');
  // 엑셀은 너비가 0인 열과, 높이를 직접 0으로 정한 행도 숨긴다
  if (all(sheet,'col').some(c => on(c,'hidden') || zero(c,'width')) || all(sheet,'row').some(r => on(r,'hidden') || on(r,'customHeight') && zero(r,'ht')))
    warnings.push('숨긴 열이나 행도 함께 읽습니다.');
  if (warnings.length && !ask?.(warnings.join('\n')+'\n원본을 확인했나요? 이대로 열까요?'))
    throw Error('엑셀 원본을 확인한 뒤 다시 열어 주세요');
  const formulas=all(sheet,'f');
  if (formulas.length) {
    for (const f of formulas) {
      const cell=f.parentNode, cached=all(cell,'v')[0];
      // 빈 문자열을 계산한 경우와 계산값이 비어 있는 숫자 칸을 구분한다.
      if (!cached || (!cached.textContent.trim() && cell.getAttribute('t')!=='str'))
        throw Error('수식 결과가 없습니다. 표를 읽지 않았으니 원본을 계산한 뒤 값만 붙여넣으세요');
    }
    const msg='수식의 마지막 계산값이 지금과 다를 수 있습니다. 품번과 수량을 확인했다면 저장된 값으로 열까요?';
    if (!ask?.(msg)) throw Error('수식이 있어 읽지 않았습니다. 계산한 값만 붙여넣으세요');
  }
  const txt = n => all(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
  const strs = ss ? all(ss, 'si').map(txt) : [];
  const rows=all(sheet,'row');
  if (rows.length>65536) tableTooLarge();
  let count=0, expanded=0, lastRow=0;
  return rows.map(r => {
    const out = []; let c = -1, row = r.getAttribute('r');
    if (row!==null && (!/^[1-9]\d*$/.test(row) || +row>1048576)) brokenSheet();
    for (const cell of all(r, 'c')) {
      const address=cell.getAttribute('r'), at=address?.match(/^([A-Z]+)([1-9]\d*)$/);
      if (address!==null) {
        if (!at || +at[2]>1048576 || (row!==null && at[2]!==row)) brokenSheet();
        row=at[2];
      }
      const ref=at?.[1];
      c = ref ? [...ref].reduce((a, ch) => a * 26 + ch.charCodeAt(0) - 64, 0) - 1 : c + 1;
      const t = cell.getAttribute('t'), values = all(cell,'v'), inline = all(cell,'is');
      if (values.length>1 || inline.length>1 || (t==='inlineStr' ? values.length : inline.length)) brokenSheet();
      const val = values[0]?.textContent ?? '';
      if (!Number.isInteger(c) || c<0 || c>=16384) throw Error('엑셀 열 범위를 확인하세요');
      if (Object.hasOwn(out,c)) brokenSheet();
      if (t==='s' && (!/^\d+$/.test(val) || +val>=strs.length)) brokenSheet();
      out[c] = t === 's' ? strs[+val] ?? '' : t === 'inlineStr' ? txt(cell) : (!t || t === 'n') && /e/i.test(val) ? expandNumber(val) : val;
      if ((!t || t === 'n') && /^\d+$/.test(out[c])) out[c] = out[c].padStart(zeros.get(+cell.getAttribute('s')) || 0, '0');
      if ((expanded+=out[c].length)>SHEET_LIMIT) tableTooLarge();
    }
    const current=row===null ? lastRow+1 : +row;
    if (current<=lastRow || current>1048576) brokenSheet();
    lastRow=current;
    if ((count+=out.length)>1000000) tableTooLarge();
    return Array.from(out, x => String(x ?? '').trim());
  });
}
// 첫 기록의 따옴표 안에는 탭과 줄바꿈이 들어갈 수 있다.
function tableSeparator(text) {
  text=text.replace(/^(?:[ \t\ufeff]*[\r\n])+/, '');
  let quote=false, start=true;
  for (let i=text.charCodeAt(0)===0xfeff ? 1 : 0; i<text.length; i++) {
    const c=text[i];
    if (quote) {
      if (c==='"') { if (text[i+1]==='"') i++; else quote=false; }
    } else {
      if (c==='\t') return '\t';
      if (c==='\r'||c==='\n') break;
      if (start && c==='"') quote=true;
      start=c===',';
    }
  }
  return ',';
}
function parseTable(text,separator) { // 탭(시트에서 복사) 또는 쉼표(CSV)
  if (text.length>TABLE_LIMIT) tableTooLarge();
  if (/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(text)) throw Error('보이지 않는 문자가 있어 표를 읽지 않았습니다. 원본에서 해당 문자를 지우세요');
  text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const d=separator || tableSeparator(text);
  const rows = [[]]; let count=0;
  const field=()=>{ if (++count>1000000 || rows.at(-1).length>=16384 || rows.length>65536) tableTooLarge(); rows.at(-1).push(cur.trim()); };
  let cur = '', q = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else { q = false; closed = true; } } else cur += c; }
    else if (closed && c !== d && c !== '\n') {
      if (c !== ' ' && c !== '\t') throw Error('표에서 닫는 따옴표 뒤의 글자를 확인하세요');
    }
    else if (c === '"' && cur === '') q = true;
    else if (c === d) { field(); cur = ''; closed = false; }
    else if (c === '\n') { field(); cur = ''; closed = false; rows.push([]); }
    else cur += c;
  }
  if (q) throw Error('따옴표가 닫히지 않아 표를 읽지 않았습니다. 원본의 따옴표를 확인하세요');
  if (cur || rows.at(-1).length) field();
  return rows.filter(r => r.some(Boolean));
}
async function readTableFile(file,ask,pick) {
  if (file.size>TABLE_LIMIT) tableTooLarge();
  const buf = await file.arrayBuffer(), u = new Uint8Array(buf);
  // PK로 시작하는 품번과 압축 파일은 세 번째 바이트로 가른다
  if (u[0] === 0x50 && u[1] === 0x4b && [3,5,7].includes(u[2])) return (await readXlsx(buf,ask,pick)).filter(r => r.some(Boolean));
  if (u[0] === 0xd0 && u[1] === 0xcf && u[2] === 0x11 && u[3] === 0xe0) throw new Error('옛 형식(.xls)입니다. 엑셀에서 .xlsx로 다시 저장해 주세요');
  const le=u[0]===0xff && u[1]===0xfe, be=u[0]===0xfe && u[1]===0xff;
  const decode=encoding=>new TextDecoder(encoding,{fatal:true}).decode(buf);
  let t;
  try {
    if (le || be) t=decode(le ? 'utf-16le' : 'utf-16be');
    else if (u[0]===0xef && u[1]===0xbb && u[2]===0xbf) t=decode('utf-8');
    else {
      try { t=decode('utf-8'); }
      catch (e) { t=decode('euc-kr'); }
    }
  } catch (e) { throw Error('CSV 글자를 읽지 못했습니다. UTF-8로 다시 저장해 주세요'); }
  const d=tableSeparator(t), rows=parseTable(t,d);
  // CSV에서 엑셀의 숫자 자동 변환을 막으려 감싼 글자만 푼다
  if (d==='\t' || !t.trimStart().startsWith('"')) return rows;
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
