// {"name":"중계 결과와 정정","description":"등록한 PC 서명을 확인해 결과를 받고 실패한 자료를 정정합니다.","roles":["물류","생산","관리자"],"needs":[]}
const RESULT_LABELS = {queued:'받음', working:'입력 중', done:'저장 확인', check:'확인 필요', failed:'입력 실패'};
function resultView(b) {
  if (!b.results) return '';
  return b.docs.map((d,i) => {
    const x = b.results[i];
    return `<div class="box"><b>${esc(shortNo(d.docId))} · ${x ? RESULT_LABELS[x.status] : '결과 대기'}</b>
      ${x?.erpNo ? '전표 ' + esc(x.erpNo) : ''}
      ${x?.message ? '<p>' + esc(x.message) + '</p>' : ''}
      <details><summary>해당 수집번호</summary>${d.sources.flat().map(esc).join(' · ')}</details>
      ${x?.corrected ? '정정 자료를 대기로 옮겼습니다' : x?.ticket ? '<button class="btn" data-retry="' + i + '">고칠 자료를 대기로 옮기기</button>' : ''}</div>`;
  }).join('');
}

async function verifyResult(text, batch) {
  const invalid = () => { throw new Error('이 묶음의 결과인지 확인할 수 없어 반영하지 않았습니다. 보낸 휴대폰과 묶음번호를 확인하세요'); };
  const relay = S.relay;
  if (!relay || !batch.docs || !batch.no.startsWith(S.did + '-') || !Lock.key || typeof text !== 'string' || text.length > 4e6) invalid();
  const key = await SUB.importKey('raw', cat(new Uint8Array([4]), unU(relay.spub)), { name:'ECDSA', namedCurve:'P-256' }, false, ['verify']);
  const device = toU(await sha(await devicePub())), hash = hex(await sha(enc8(relayFile(batch))));
  const out = new Map();
  for (const line of text.trim().split(/\r?\n/)) {
    const [tag,body,sig,...extra] = line.split('.');
    if (tag !== 'FCR1' || extra.length || !body || !sig || !await SUB.verify({ name:'ECDSA', hash:'SHA-256' }, key, unU(sig), enc8(tag + '.' + body))) throw new Error('중계 PC 서명이 다릅니다. 결과를 반영하지 않았으니 등록한 PC에서 원본을 다시 받으세요');
    const o = JSON.parse(dec8(unU(body)));
    if (o.b !== batch.no || o.h !== hash || o.d !== device || !Array.isArray(o.a) || !o.a.length) invalid();
    for (const x of o.a) {
      if (out.has(x.id) || !batch.docs.some(d => d.docId === x.id) || !Number.isSafeInteger(x.t) || !['queued','working','done','check','failed'].includes(x.s) || typeof x.n !== 'string' || typeof x.m !== 'string') invalid();
      out.set(x.id, {docId:x.id, status:x.s, at:x.t, erpNo:x.n, message:x.m, ticket:x.s === 'failed' && x.r === true ? line : ''});
    }
  }
  if (dead || !Lock.key || relay !== S.relay || !S.batches.includes(batch)) invalid();
  return out;
}

export default api => {
  let processing;
  async function applyResult(b, text, open=()=>true) {
    if (!api.active() || !open()) throw Error('결과 창을 다시 열어 주세요');
    const updates = await verifyResult(text,b);
    if (!api.active() || !open()) throw Error('결과 창을 다시 열어 주세요');
    if (b.status === 'done') return false;
    let changed = false;
    const results = b.docs.map((d,i) => {
      const x = updates.get(d.docId), old = b.results?.[i];
      if (!x || old && (old.corrected || old.status === 'done' || old.at >= x.at || old.ticket && !x.ticket)) return old || null;
      changed = true;
      return x;
    });
    if (changed) { await storeResult(b, results); hook('result',b); }
    return changed;
  }
  async function correctResult(b,i,open) {
    const x = b.results[i];
    const proof = await verifyResult(x.ticket,b);
    if (!api.active() || !open() || x.corrected || b.results[i] !== x || !proof.get(b.docs[i].docId)?.ticket) return false;
    const nos = b.docs[i].sources.flat(), rs = batchRecs(b).filter(r=>nos.includes(r.no));
    if (!nos.length || nos.length !== rs.length || new Set(rs.map(r=>r.no)).size !== rs.length || rs.some(r=>r.status !== 'sent' || S.recs.some(a=>a.no===r.no+'-R'))) throw new Error('원본과 수집번호를 대조하세요');
    if (!confirm('중계 PC에서 원본 입력을 막았습니다. 실패한 자료만 대기로 옮길까요?')) return false;
    // 재시도는 같은 정정 번호로 중복 방지
    const extra = rs.map(r=>({...r, h:{...r.h}, id:uid(), no:r.no+'-R', batch:undefined, status:'new', photo:false}));
    const results = [...b.results]; results[i] = {...x, corrected:true};
    await storeResult(b, results, extra);
    return true;
  }
  return {
    applyResult,
    detail({batch:B}) {
      const docs = B.no.startsWith(S.did + '-') && B.docs, done=B.status==='done';
      return resultView(B) + (docs && S.relay && !done ? '<h3>중계 PC 결과 받기</h3><div class="btns"><button class="btn" id="x-qr">결과 QR 찍기</button><button class="btn" id="x-file">결과 파일 열기</button></div>' : '');
    },
    detailForm({b,sh,batch:B}) {
      const f = s => $(s, b);
      const open = () => sh.el.classList.contains('open');
      const accept = async action => {
        if (!api.active() || !open() || processing?.() || !S.batches.includes(B)) return;
        processing = open;
        try {
          const changed = await action();
          if (api.active() && open() && changed != null) { sh.draw(); render(); toast(changed ? '처리 결과를 반영했습니다' : '새 결과가 없습니다'); }
        } catch (e) { if (api.active() && open()) toast(e.message || '결과를 받지 못했습니다. 묶음을 확인하고 원본을 다시 받으세요', 4500); }
        finally { if (processing===open) processing=undefined; }
      };
      if (f('#x-qr')) {
        f('#x-qr').onclick = () => accept(async () => {
          const text = await scanOnce('결과 QR 찍기', s => s.startsWith('FCR1.'), 'FCR1');
          if (text) return applyResult(B,text,open);
        });
        f('#x-file').onclick = () => accept(async () => {
          const [file] = await askFile('.txt,text/plain');
          if (!file || !open() || !api.active()) return;
          if (file.size > 4e6) throw new Error('결과 파일이 너무 커서 열지 않았습니다. 중계 PC에서 결과 QR을 한 장씩 찍으세요');
          return applyResult(B,await file.text(),open);
        });
      }
      if (B.results) $$('[data-retry]',b).forEach(el => el.onclick = () => accept(()=>correctResult(B,+el.dataset.retry,open)));
    }
  };
};
