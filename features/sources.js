// {"name":"줄별 합산 근거","description":"합친 줄마다 원래 수집번호와 수량을 봅니다.","roles":["생산","물류","관리자"],"needs":[]}
function sourceDetails(task, recs, groups) {
  if (!groups || groups.flat().length !== recs.length || new Set(groups.flat()).size !== recs.length) return '<p class="warnbox">원본 수집번호를 확인할 수 없습니다. 보내기 전에 묶음과 원본을 대조하세요.</p>';
  const src = new Map(recs.map(r=>[r.no,r]));
  if (src.size !== recs.length || groups.some(g=>!g.length || g.some(no=>!no || !src.has(no)))) return '<p class="warnbox">원본 수집번호를 확인할 수 없습니다. 보내기 전에 묶음과 원본을 대조하세요.</p>';
  return '<h3>줄별 합산 근거</h3>' + groups.map((nos,i)=>{
    const rs = nos.map(no=>src.get(no)), sum = key => qf(rs.reduce((a,r)=>a+num(r[key]),0));
    const total = '수량 '+sum('qty')+(TASKS[task].bad?' · 불량 '+sum('bad'):'');
    return `<details class="box" data-sources><summary>${i+1}줄 · ${nos.length}건 · ${total}</summary>
      ${rs.map(r=>`<p data-source="${esc(r.no)}"><b>${esc(r.no)}</b> · ${qf(r.qty)} · 불량 ${qf(r.bad)}<br>LOT ${esc(r.lot || '없음')} · ${esc(r.memo || '메모 없음')}</p>`).join('')}</details>`;
  }).join('');
}
function batchDetails(b,t) {
  const recs=batchRecs(b), unknown=()=>sourceDetails(b.task,recs,null);
  if (!Array.isArray(b.docs) || !b.docs.length || recs.length!==b.ids.length || !Array.isArray(t.head)) return unknown();
  // 전송 뒤 열 설정과 품목명이 달라질 수 있어 저장된 열과 원본의 고정값만 맞춘다.
  const src=new Map(recs.map((r,i)=>[r.no,{r,i}])), seen=new Set(), groups=[];
  for (const d of b.docs) {
    if (!Array.isArray(d?.sources) || !d.sources.length || !Array.isArray(d.rows) ||
        d.rows.length!==d.sources.length || !Array.isArray(d.columns)) return unknown();
    const check=[];
    for (const [j,col] of d.columns.entries()) {
      if (!['qty','bad','total','lot','no'].includes(col?.field)) continue;
      const matches=t.head.flatMap((h,k)=>clean(h)===col.label?[k]:[]);
      check.push({j,field:col.field,k:matches.length===1?matches[0]:-1});
    }
    for (const [i,nos] of d.sources.entries()) {
      if (!Array.isArray(nos) || !nos.length || (!b.merge && nos.length!==1) || !Array.isArray(d.rows[i])) return unknown();
      for (const no of nos) {
        if (!no || !src.has(no) || seen.has(no)) return unknown();
        seen.add(no);
      }
      const rs=nos.map(no=>src.get(no).r), line=b.merge?mergeRecs(rs):rs;
      if (line.length!==1) return unknown();
      const saved=t.rows[b.merge?groups.length:src.get(nos[0]).i];
      if (!Array.isArray(saved)) return unknown();
      for (const {j,field,k} of check) {
        const value=clean(cell(line[0],field));
        if (d.rows[i][j]!==value || (k>=0 && clean(saved[k])!==value)) return unknown();
      }
      groups.push(nos);
    }
  }
  if (groups.length!==t.rows.length || seen.size!==recs.length) return unknown();
  return sourceDetails(b.task,recs,b.merge?groups:recs.map(r=>[r.no]));
}
export default () => ({
  preview({task, records, merge}) {
    return sourceDetails(task, records, tableGroups(task,records,merge).map(r=>r.nos));
  },
  batch({batch, table}) { return batchDetails(batch,table); }
});
