// {"name":"하루 대조","description":"수집번호와 묶음 내역을 중계 PC로 보내 누락을 찾습니다.","roles":["생산","물류","관리자"],"needs":[]}
function snapshot(state,day) {
  const groups=new Map(state.batches.map(b=>[b.id,b])), texts=new Map();
  const replies=new Map();
  for (const b of state.batches) if (b.results && b.docs) b.docs.forEach((doc,i)=>{
    for (const no of doc.sources.flat()) replies.set(no,b.results[i]?.status || '');
  });
  const lines=state.recs.filter(r=>r.h.date===day).map(r=>{
    const batch=groups.get(r.batch);
    if (batch?.docs && !texts.has(batch.no)) texts.set(batch.no,relayFile(batch));
    return {no:r.no,task:r.task,qty:r.qty,bad:r.bad||0,lot:r.lot||'',status:r.status,reply:replies.get(r.no)||'',batch:batch?.no||''};
  });
  return {lines,texts};
}
export async function dayFile(day) {
  if (dead || locked() || !S.relay || S.demo) throw Error('먼저 중계 PC를 등록하고 실제 작업에서 쓰세요');
  const date=new Date(day+'T00:00:00Z');
  if (!/^\d{4}-\d\d-\d\d$/.test(day) || !date.getUTCFullYear() || date.toISOString().slice(0,10)!==day) throw Error('작업일을 고르세요');
  const state=S, receiver=state.relay, did=state.did, id=did+'-'+day.replaceAll('-','')+'-DAY';
  const {lines,texts}=snapshot(state,day), digests={};
  for (const [no,raw] of texts) digests[no]=hex(await sha(enc8(raw)));
  const body=JSON.stringify({format:'field-day',version:1,device:did,day,lines,digests});
  const text=await seal(receiver,'batch',did,id,body);
  if (text.length>5*1024*1024) throw Error('하루 자료가 너무 큽니다. 중계 담당자에게 알려 주세요');
  if (dead || locked() || state!==S || receiver!==S.relay || did!==S.did || S.demo) throw Error('기기 설정을 다시 확인하세요');
  // 암호화하는 동안에도 스캔이나 전표 반영이 끝날 수 있다.
  const after=snapshot(state,day);
  if (JSON.stringify(lines)!==JSON.stringify(after.lines) || texts.size!==after.texts.size ||
      [...texts].some(([no,raw])=>raw!==after.texts.get(no))) throw Error('자료가 바뀌어 보내지 않았습니다. 작업일과 자료를 확인하고 다시 보내세요');
  return new File([text],id+'.day.txt',{type:'text/plain'});
}
export default api=>({
  more:()=>'<button data-act="extra" data-k="'+api.id+'">하루 대조 보내기<span>›</span></button>',
  press() {
    let cancelled=false;
    openSheet('하루 대조 보내기',b=>{
      b.innerHTML='<label class="f">작업일<input type="date" id="day-date" value="'+today()+'"></label>'+
        '<p class="note">정리하기 전에 대기·완료 전·완료 자료의 수집번호를 보냅니다. 실제 입출고 자료는 별도로 보내세요.</p>'+
        '<div class="btns"><button class="btn primary" id="day-send">암호화해서 보내기</button></div>';
      const btn=$('#day-send',b), date=$('#day-date',b);
      date.oninput=()=>{cancelled=true;};
      btn.onclick=api.guard(async()=>{
        const day=date.value;
        cancelled=false;
        btn.disabled=true;
        try {
          const file=await dayFile(day);
          // 창을 닫거나 날짜를 다시 골랐으면 이전 파일을 넘기지 않는다.
          if (!cancelled && day===date.value && api.guard(()=>true)()) await shareOrSave([file],file.name);
        } catch(e) { toast(e.message||'대조 파일을 만들지 못했습니다. 모은 자료와 중계 PC 등록을 확인하세요',4500); }
        finally { btn.disabled=false; }
      });
    },()=>{cancelled=true;});
  }
});
