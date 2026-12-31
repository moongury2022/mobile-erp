// {"name":"지시서 대조","description":"입고·출하·작업지시의 품번, LOT와 남은 수량을 찍을 때 확인합니다.","roles":["생산","물류","관리자"],"needs":[]}
export default api=>{
  let state=api.read()??{version:1,active:'',orders:[]};
  const names={ship:'제품출고',matin:'자재입고',prod:'생산실적',matout:'자재투입',move:'창고이동',count:'재고실사'};
  const tag=o=>'지시 ['+o.no+']'+(o.part?' · 분담 ['+o.part+']':'');
  const key=o=>o.task+':'+tag(o);
  const selected=()=>state.orders.find(o=>key(o)===state.active);
  const bind=(el,fn)=>el.onclick=api.guard(fn);
  const same=(a,b)=>a.task===b.task&&a.no===b.no;
  const title=o=>names[o.task]+' · '+o.no+(o.part?' · '+o.part:'');
  const strip=x=>String(x??'').trim().normalize('NFC');
  const matches=(task,value)=>state.orders.find(o=>o.task===task&&tag(o)===value);
  const fields={no:'지시번호',task:'업무',code:'품번',qty:'수량',lot:'LOT',part:'분담'};
  const labels={
    no:/^(?:지시|지시서|출하|출고|입고|출하지시|출고지시|입고예정|작업지시|생산지시)(?:서)?번호$|^번호$|^orderno$/i,
    task:/^(업무|업무구분|종류|구분|task)$/i,
    code:/^(품번|품목코드|제품코드|자재코드|품목번호|제품번호|자재번호|code)$/i,
    qty:/^(지시|출하|출고|입고|예정|작업|요청|계획|주문)?수량$|^qty$/i,
    lot:/^(lot|lotno|lot번호|로트|로트번호)$/i,
    part:/^(분담|담당|담당구역|작업조|조|part)$/i
  };
  const aliases={ship:['출하','출고','출하지시','출고지시'],matin:['입고','입고예정'],prod:['작업지시','생산','생산지시'],matout:['투입'],count:['실사'],move:['이동']};
  const taskOf=v=>Object.keys(names).find(k=>[k,names[k],...aliases[k]].includes(strip(v).replace(/\s|서$/g,'')));
  const header=v=>strip(v).replace(/[\s.*_-]/g,'');
  function detect(rows){
    let best={row:0,cols:{},dup:[],n:0};
    rows.slice(0,10).forEach((row,i)=>{
      const cols={},dup=[];
      row.forEach((h,c)=>{
        const k=Object.keys(labels).find(k=>labels[k].test(header(h)));
        if(!k)return;
        if(k in cols)dup.push(k);
        else cols[k]=c;
      });
      const n=Object.keys(cols).length;
      if(n>best.n)best={row:i,cols,dup,n};
    });
    const h=header(rows[best.row]?.[best.cols.no]);
    best.task=taskOf(h.replace(/번호$/,''))||'';
    return best;
  }
  function valueOK(v){
    return typeof v==='string'&&v.length<=80&&v===strip(v)&&!(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/.test(v));
  }
  function groupOK(o){
    return o&&Object.hasOwn(names,o.task)&&o.no&&valueOK(o.no)&&valueOK(o.part)&&!(/[[\]]/.test(o.no+o.part))&&
      Array.isArray(o.lines)&&o.lines.length>0&&o.lines.every(l=>l&&l.code&&valueOK(l.code)&&valueOK(l.lot)&&Number.isFinite(l.qty)&&l.qty>0&&l.qty<1e7&&num(l.qty)===l.qty);
  }
  function validate(list){
    if(!Array.isArray(list)||list.length>300||list.some(o=>!groupOK(o))||list.reduce((n,o)=>n+o.lines.length,0)>20000)throw Error('목록 형식과 크기를 확인하세요. 최대 분담 300개, 20,000줄입니다.');
    const seen=new Set();
    for(const o of list){
      if(seen.has(key(o)))throw Error('같은 지시번호와 분담이 두 번 있습니다.');
      if(list.some(x=>same(o,x)&&!!x.part!==!!o.part))throw Error(o.no+'의 분담이 일부만 있습니다. 모든 줄의 분담을 확인하세요.');
      seen.add(key(o));
    }
  }
  function parse(rows,d){
    const C=d.cols;
    if(d.dup.length)throw Error('제목이 겹칩니다. '+fields[d.dup[0]]+' 열을 고르세요.');
    for(const k of ['no','code','qty'])if(!(k in C))throw Error(fields[k]+' 열을 고르세요.');
    if(new Set(Object.values(C)).size!==Object.keys(C).length)throw Error('서로 다른 열을 고르세요.');
    const groups=new Map();
    for(let i=d.row+1;i<rows.length;i++){
      const get=k=>strip(rows[i][C[k]]),t=get('task'),task='task' in C?taskOf(t):d.task;
      if(!rows[i].some(x=>strip(x)))continue;
      const fail=s=>{throw Error((i+1)+'행 · '+s);};
      if(rows[i].slice(rows[d.row].length).some(x=>strip(x)))fail('제목보다 칸이 많습니다. 수량에 쉼표가 있다면 따옴표로 감싸세요.');
      if(!task)fail('업무를 확인하세요.');
      const no=get('no'),part=get('part'),code=get('code'),lot=get('lot'),v=get('qty');
      if(!no||!code)fail('지시번호와 품번을 채우세요.');
      if(![no,code,part,lot].every(valueOK)||/[[\]]/.test(no+part))fail('80자 이내로 쓰고 지시번호와 분담에서 대괄호를 빼세요.');
      if([no,code,part,lot].some(x=>/[\p{Cf}\u00a0]/u.test(x)))fail('번호와 분담, 품번, LOT에 보이지 않는 글자나 특수 공백이 있습니다.');
      const qty=Number(v.replaceAll(',',''));
      if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{1,4})?$/.test(v)||!(qty>0&&qty<1e7))fail('수량은 0보다 크고 천만 미만, 소수 넷째 자리까지 쓰세요.');
      const o={no,part,task,lines:[]},k=key(o);
      if(!groups.has(k))groups.set(k,o);
      groups.get(k).lines.push({code,lot,qty});
    }
    if(!groups.size)throw Error('지시할 줄이 없어 가져오지 않았습니다. 제목 아래에 자료를 넣으세요.');
    const next=[...groups.values()],orders=state.orders.map(o=>groups.get(key(o))||o);
    const fresh=next.filter(o=>!state.orders.some(x=>key(x)===key(o)));
    orders.push(...fresh);validate(orders);
    return {orders,next,updated:next.length-fresh.length};
  }
  const amount=(n,u='')=>qf(n)+u;
  // 지정 LOT부터 채우고, 나머지만 LOT가 비어 있는 줄에 나눈다.
  function progress(o,records=S.recs,candidate){
    const lines=o.lines.map(l=>({...l,left:l.qty})),byCode=new Map(),extras=[];
    const items=new Map(S.items.map(i=>[i.id,i]));
    for(const l of lines){
      const c=normCode(l.code);
      if(!byCode.has(c))byCode.set(c,[]);
      byCode.get(c).push(l);
    }
    const apply=r=>{
      const code=items.get(r.itemId)?.code||'',lot=strip(r.lot),pool=byCode.get(normCode(code))||[];
      const fit=pool.filter(l=>l.lot&&l.lot===lot).concat(pool.filter(l=>!l.lot));
      let left=num(r.qty);
      for(const l of fit){
        if(left<=0)break;
        const used=Math.min(l.left,left);
        l.left=num(l.left-used);left=num(left-used);
      }
      const why=!pool.length?'지시에 없는 품목 '+(code||'미확인')
        : !fit.length?'LOT 불일치 · 지정 '+[...new Set(pool.map(l=>l.lot))].slice(0,3).join(', ')+' · 입력 '+(lot||'없음')
        : left>0?'수량 초과 '+amount(left,items.get(r.itemId)?.unit):'';
      if(why)extras.push({why,left,code,lot});
      return why;
    };
    const rows=records.filter(r=>r.task===o.task&&r.tag===tag(o)&&(!candidate?.id||candidate.id!==r.id));
    // 다른 날짜로 옮기거나 수정 중인 정정 줄도 원본을 대신한다.
    const replaced=new Set();
    for(const r of S.recs)if(r.task===o.task && r.tag===tag(o)){
      let n=r.no;
      while(n?.endsWith('-R')){
        n=n.slice(0,-2);
        if(replaced.has(n))break;
        replaced.add(n);
      }
    }
    for(const b of S.batches)if(b.task===o.task && b.results){
      b.results.forEach((result,i)=>{
        if(result?.corrected)for(const n of b.docs?.[i]?.sources.flat()||[])replaced.add(n);
      });
    }
    for(const r of rows)if(!replaced.has(r.no))apply(r);
    const warning=candidate?apply(candidate):'';
    const missing=lines.filter(l=>l.left>0),totals=new Map();
    const units=new Map(S.items.map(i=>[normCode(i.code),i.unit]));
    for(const l of missing){
      const u=units.get(normCode(l.code))||' ('+l.code+')';
      totals.set(u,(totals.get(u)||0)+Math.round(l.left*10000));
    }
    const left=[...totals].map(([u,x])=>amount(x/10000,u)).join(', ');
    const done=!missing.length&&!extras.length;
    const note=done?'모두 맞았습니다':[(missing.length?'남은 '+missing.length+'줄 · 부족 '+left:''),
      extras.length?'다른 기록 '+extras.length+'건 · '+extras[0].why:''].filter(Boolean).join(' / ');
    return {lines,missing,extras,left,done,note,warning};
  }
  function listing(o){
    const p=progress(o),info=new Map(S.items.map(i=>[normCode(i.code),i]));
    const row=l=>{
      const i=info.get(normCode(l.code));
      return '<p><b>'+esc(l.code)+' '+esc(i?.name||'미등록')+'</b> · '+(l.lot?'LOT '+esc(l.lot):'LOT 자유')+
        '<br>남은 '+amount(l.left,esc(i?.unit))+' / 지시 '+qf(l.qty)+'</p>';
    };
    return '<p class="'+(p.extras.length?'warnbox':'note')+'">'+esc(p.note)+'</p><details><summary>지시 '+p.lines.length+'줄 자세히</summary>'+
      p.lines.map(row).join('')+p.extras.map(x=>'<p class="w">'+esc(x.code+' '+x.why)+'</p>').join('')+'</details>';
  }
  function dashboard(){
    let busy=false;
    openSheet('지시서 대조',api.guard((b,sh)=>{
      const picked=selected();
      b.innerHTML='<div class="btns"><button class="btn primary" id="o-add">지시서 가져오기</button></div>'+
        '<p class="note">이 기기에서 모은 수량만 셉니다. 두 사람이 나누면 각자 분담을 고르세요. 다른 기기와 자동으로 합쳐지지 않습니다. 생산은 양품을 셉니다.</p>'+
        (picked?'<div class="btns"><button id="o-stop" class="btn">지시 없이 찍기</button></div>':'')+
        (state.orders.length?'<p class="note">보내기를 마쳐도 모은 내역을 지우면 대조 수량도 사라집니다. 먼저 지시서를 정리하세요.</p>':'<p>엑셀이나 붙여넣기로 지시서를 넣으세요.</p>')+
        state.orders.map((o,i)=>({o,i})).sort((a,b)=>Number(b.o===picked)-Number(a.o===picked)).map(({o,i})=>
          '<div class="box" '+(picked===o?'data-active="'+i+'"':'')+'><b>'+(picked===o?'선택 중 · ':'')+esc(title(o))+'</b>'+listing(o)+
          '<div class="btns">'+(picked===o?'<button class="btn primary" id="o-start">작업 시작</button>':'<button class="btn" data-choose="'+i+'">이 지시 선택</button>')+
          '<button class="btn small" data-drop="'+i+'">목록에서 빼기</button></div></div>').join('');
      const change=async draft=>{
        if(busy)return;
        busy=true;
        const ok=await api.save(draft);busy=false;
        if(!ok)return toast('지시서를 저장하지 못해 이전 선택을 유지합니다. 저장 공간을 확인하고 다시 시도하세요.');
        state=draft;render();if(sh.el.classList.contains('open'))sh.draw();
      };
      bind($('#o-add',b),()=>{if(!busy)importOrders(sh);});
      if(picked){
        bind($('#o-stop',b),()=>change({...state,active:''}));
        bind($('#o-start',b),()=>{if(!busy){sh.close();startTask(picked.task);}});
      }
      $$('[data-choose]',b).forEach(el=>bind(el,()=>change({...state,active:key(state.orders[+el.dataset.choose])})));
      $$('[data-drop]',b).forEach(el=>bind(el,()=>{
        const o=state.orders[+el.dataset.drop];
        if(confirm(title(o)+' 지시만 목록에서 뺄까요? 모은 내역과 남긴 번호는 그대로 둡니다.'))
          return change({...state,active:o===picked?'':state.active,orders:state.orders.filter(x=>x!==o)});
      }));
    }));
  }
  function importOrders(parent){
    let rows,d,busy=false,readId=0;
    openSheet('지시서 가져오기',api.guard((b,sh)=>{
      if(!rows){
        b.innerHTML='<p>지시번호, 업무, 품번, 수량을 넣으세요. LOT와 분담은 필요할 때만 씁니다.</p>'+
          '<p class="note">같은 지시를 나누면 분담 칸에 구역이나 조를 적고 각자 맡은 수량만 넣으세요. 예를 들어 10상자를 두 사람이 6과 4로 나눠 적습니다.</p>'+
          '<div class="btns"><button class="btn primary" id="o-file">엑셀 파일 고르기</button></div>'+
          '<label class="f">또는 제목 줄까지 붙여넣기<textarea id="o-text" rows="5" placeholder="지시번호  업무  품번  수량&#10;S-01  출하  AA  12"></textarea></label>'+
          '<div class="btns"><button id="o-read" class="btn">붙여넣은 내용 읽기</button></div><p class="w" role="alert" id="o-error"></p>';
        function accept(v){
          if(!sh.el.classList.contains('open'))return;
          if(v.length<2||v.length>20010||v.some(r=>r.length>200))return $('#o-error',b).textContent='제목과 한 줄 이상, 20,000줄과 200열 이내인지 확인하세요.';
          rows=v;d=detect(rows);sh.draw();
        }
        bind($('#o-read',b),()=>{
          readId++;
          let table;
          try{table=parseTable($('#o-text',b).value);}
          catch(e){$('#o-error',b).textContent=e.message||'붙여넣은 표를 확인하세요.';return;}
          accept(table);
        });
        bind($('#o-file',b),async()=>{
          // 먼저 고른 큰 파일이 나중에 고친 표를 덮지 않게 한다.
          const id=++readId;
          const current=()=>api.active()&&id===readId&&sh.el.classList.contains('open');
          const [f]=await askFile('.xlsx,.csv,.txt,.tsv');
          if(!f||!current())return;
          try{const table=await readTableFile(f,msg=>current()&&confirm(msg),pickTab);if(current())accept(table);}
          catch(e){if(current())$('#o-error',b).textContent=e.message||'파일을 읽지 못해 가져오지 않았습니다. 지시서 원본을 확인하세요.';}
        });
        return;
      }
      const width=Math.max(...rows.map(r=>r.length));
      const opts=(ar,c)=>ar.map(([v,s])=>'<option value="'+v+'" '+(String(c)===String(v)?'selected':'')+'>'+esc(s)+'</option>').join('');
      b.innerHTML='<details '+(d.dup.length?'open':'')+'><summary>가져올 열 확인 · 제목 '+(d.row+1)+'행</summary>'+
        Object.entries(fields).map(([k,l])=>'<label class="f">'+l+'<select data-col="'+k+'"><option value="">없음</option>'+
          opts(Array.from({length:width},(_,i)=>[i,rows[d.row][i]||i+1+'열']),d.cols[k])+'</select></label>').join('')+'</details>'+
        ('task' in d.cols?'':'<label class="f">이 표의 업무<select id="o-task"><option value="">고르세요</option>'+opts(Object.entries(names),d.task)+'</select></label>')+
        '<p id="o-error" role="alert" class="w"></p><div id="o-preview"></div><div class="btns"><button id="o-back" class="btn">다시 고르기</button></div>';
      $$('[data-col]',b).forEach(el=>el.onchange=api.guard(()=>{
        const k=el.dataset.col;
        if(el.value==='')delete d.cols[k];else d.cols[k]=+el.value;
        d.dup=d.dup.filter(x=>x!==k);sh.draw();
      }));
      if($('#o-task',b))$('#o-task',b).onchange=api.guard(e=>{d.task=e.target.value;sh.draw();});
      bind($('#o-back',b),()=>{if(!busy){rows=null;sh.draw();}});
      let draft;
      try{draft=parse(rows,d);}catch(e){$('#o-error',b).textContent=e.message;return;}
      const {orders,next,updated}=draft;
      const known=new Set(S.items.map(i=>normCode(i.code)));
      const view=next.flatMap(o=>o.lines.map(l=>[title(o),l.code,l.lot,l.qty]));
      const missing=view.filter(v=>!known.has(normCode(v[1]))).length;
      $('#o-preview',b).innerHTML='<h3>지시·분담 '+next.length+'개 · '+view.length+'줄</h3>'+
        (missing?'<p class="warnbox">미등록 품번 '+missing+'줄 · 찍기 전에 품목을 확인하세요.</p>':'')+
        (updated?'<p class="warnbox">같은 업무·번호·분담 '+updated+'개를 새 목록으로 바꿉니다. 이미 모은 자료도 새 목록에 반영됩니다.</p>':'')+
        preview({head:['지시','품번','LOT','수량'],rows:view})+'<div class="btns"><button class="btn primary" id="o-commit">목록에 넣기</button></div>';
      bind($('#o-commit',b),async()=>{
        if(busy||updated&&!confirm('겹치는 지시의 줄 전체를 바꿀까요? 이미 찍은 기록은 그대로입니다.'))return;
        busy=true;
        const draft={...state,orders},ok=await api.save(draft);busy=false;
        if(!ok){$('#o-error',b).textContent='저장하지 못해 기존 목록을 유지합니다. 저장 공간을 확인하고 다시 시도하세요.';return;}
        state=draft;sh.close();render();if(parent.el.classList.contains('open'))parent.draw();
      });
    }));
  }
  function advice(r){
    const o=matches(r.task,r.tag);
    if(!o){
      const s=selected();
      if(r.tag)return {warning:'목록에 없는 '+r.tag+' 기록입니다. 원래 번호를 유지합니다.'};
      if(s)return {warning:title(s)+' 선택 중입니다. 이 자료는 지시 없이 저장합니다.'};
      return {};
    }
    const p=progress(o,S.recs,r);
    return {o,...p};
  }
  const reasons=['분할 전송','재고 부족','추가 요청','파손·불량','다른 LOT 사용','대체 품목','현장 확인'];
  function summaries(records){
    const ids=new Set(records.map(r=>r.id));
    const send=S.recs.filter(r=>r.status!=='new'||ids.has(r.id));
    return [...new Set(records.map(r=>r.tag).filter(Boolean))].map(value=>{
      const o=matches(records[0].task,value);
      const refs=records.filter(r=>r.tag===value).map(r=>r.id).sort();
      const group=JSON.stringify([records[0].task,refs]);
      if(!o)return {value,group,note:'지시서가 목록에 없습니다.',done:false};
      return {value,group,...progress(o,send)};
    });
  }
  function reason(value,group){
    return $$('.sheet.open [data-o-reason]').find(el=>el.dataset.oReason===value && (!group||el.dataset.oGroup===group))?.value||'';
  }
  // 전송할 줄이 같은 상태에서 합치기만 바꾸면 사유를 유지한다.
  function choices(p){
    const selected=reason(p.value,p.group);
    return '<label class="f">차이 사유<select data-o-reason="'+esc(p.value)+'" data-o-group="'+esc(p.group)+'">'+
      reasons.map(x=>'<option'+(x===selected?' selected':'')+'>'+x+'</option>').join('')+'</select></label>';
  }
  function noMemo(task){
    return mapOf(task).some(c=>c[1]==='memo')?'':'메모 열이 없습니다. 지시번호는 중계 문서에만 남습니다. 엑셀이나 표로 보내려면 메모 열을 넣으세요.';
  }
  return {
    start(){
      if(state.version!==1||typeof state.active!=='string')throw Error('지시서 형식을 확인하세요.');
      validate(state.orders);
    },
    more(){return '<button data-act="extra" data-k="orders">지시서 대조<span>'+esc(selected()?.no||'목록')+' ›</span></button>';},
    press:dashboard,
    headForm({task,b}){
      const o=selected();if(!o)return;
      const msg=task===o.task?progress(o).note:'다른 업무입니다. 이 지시의 수량에 들어가지 않습니다.';
      b.insertAdjacentHTML('afterbegin','<p class="'+(task===o.task?'box':'warnbox')+'"><b>'+esc(title(o))+'</b><br>'+esc(msg)+'</p>');
    },
    recordTag({task}){
      const o=selected();
      return o?.task===task?tag(o):'';
    },
    entryForm({task,id,itemId,tag:value,b,locked}){
      if(!selected()&&!value)return;
      const el=document.createElement('p');
      el.id='o-hint';el.setAttribute('role','status');
      $('#e-item',b).after(el);
      if(locked){el.textContent=value||'지시 없음';return;}
      const qty=$('#e-qty',b),lot=$('#e-lot',b);
      const draw=api.guard(()=>{
        const p=advice({task,id,itemId,tag:value,qty:num(qty.value),lot:lot.value});
        el.className=p.warning?'warnbox':'box';
        el.textContent=p.o?title(p.o)+' · '+(p.warning||'저장하면 '+p.note):p.warning;
      });
      draw();
      for(const input of [qty,lot])input.addEventListener('input',draw);
      for(const btn of $$('[data-d],[data-lot]',b))btn.addEventListener('click',()=>queueMicrotask(draw));
    },
    beforeSave(r){
      const p=advice(r);
      if(p.warning)return (p.o?title(p.o)+' · ':'')+p.warning;
    },
    saved(r){
      const o=matches(r.task,r.tag);
      if(o)return o.no+' · '+progress(o).note;
    },
    preview({task,records}){
      const list=summaries(records);
      if(!list.length)return '';
      return '<div class="box" id="o-recap"><b>이 묶음까지 보낼 때</b>'+
        list.map(p=>'<p>'+esc(p.value)+'<br>'+esc(p.note)+'</p>'+
          (p.done?'':choices(p))).join('')+
        (noMemo(task)?'<p class="w">'+noMemo(task)+'</p>':'')+'</div>';
    },
    beforeBatch({task,records}){
      const list=summaries(records);if(!list.length)return '';
      return [...list.filter(p=>!p.done).map(p=>p.value+' · '+p.note+' · '+(reason(p.value)||'사유 미선택')),noMemo(task)].filter(Boolean).join('\n');
    },
    batchNote({tag:value}){
      const why=reason(value);
      return why?'사유 '+why:'';
    },
    batch({batch}){
      const refs=[...new Set(batch.docs?.flatMap(d=>d.references||[]).filter(Boolean))];
      return refs.length?'<div class="box">'+refs.map(esc).join('<br>')+'</div>':'';
    }
  };
};
