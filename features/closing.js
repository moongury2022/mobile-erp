// {"name":"마감 대조","description":"한 작업일씩 골라 대상·제외 건수와 단위별 합계를 봅니다.","roles":["물류","생산","관리자"],"needs":[]}
function dayCheck(task, all, selected, loose) {
  const dates=[...new Set(all.map(r=>r.h.date))].sort().reverse();
  return `<label class="f">보낼 작업일<select id="b-date">${dates.map(d=>`<option value="${esc(d)}" ${selected===d?'selected':''}>${esc(d)}</option>`).join('')}</select></label>
    <div class="box" id="b-check">${dates.map(date=>{
      const rows=all.filter(r=>r.h.date===date), totals=new Map();
      let count=0;
      for (const r of rows) {
        const i=issues(r);
        if (i.stop.length || ((!loose || date!==selected) && i.warn.length)) continue;
        const unit=I(r.itemId)?.unit || '단위 없음', v=totals.get(unit) || {qty:0,bad:0};
        v.qty+=num(r.qty); v.bad+=num(r.bad); totals.set(unit,v); count++;
      }
      return `<p>${selected===date?'선택 · ':''}<b>${esc(date)}</b> · 대상 ${count}건 · 제외 ${rows.length-count}건
        ${[...totals].map(([unit,v])=>`<br>${esc(unit)} · ${TASKS[task].bad?'양품 '+qf(v.qty)+' · 불량 '+qf(v.bad):'수량 '+qf(v.qty)}`).join('')}</p>`;
    }).join('')}</div>
    <p class="note">선택한 날만 보냅니다. 다른 날과 제외한 자료는 대기로 남습니다.</p>`;
}

export default api => {
  const dates=new WeakMap();
  return {
    rowsForm({task,records,loose,b,filter}) {
      let date=dates.get(b);
      if (!records.some(r=>r.h.date===date)) date=records.some(r=>r.h.date===today()) ? today() : records[0]?.h.date;
      dates.set(b,date);
      filter(records.map(r=>r.h.date===date));
      return dayCheck(task,records,date,loose);
    },
    previewForm({b,refresh}) {
      const input=$('#b-date',b);
      input.onchange=api.guard(()=>{ dates.set(b,input.value); refresh(); });
    }
  };
};
