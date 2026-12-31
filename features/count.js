// {"name":"구역별 재고 실사","description":"맡은 구역을 따로 세고, 차이가 큰 품목만 다시 셉니다.","roles":["물류","관리자"],"needs":[]}
const titles=['창고','구역','품번','LOT','전산수량','담당기기','확인기기'];
const no=message=>{throw Error(message);};
const codeOk=v=>/^[2-9A-Z]{5}$/.test(v);
const done=r=>r.qty!=null||r.skip;
const delta=r=>r.stock==null||r.qty==null?null:num(r.qty-r.stock);
const total=z=>z.rows.filter(done).length;
const zoneName=z=>z.wh+' · '+z.loc;
// 중계 표에서 같아지는 한글과 공백은 구역과 단건에서도 같이 본다.
const same=(a,b)=>clean(a)===clean(b);
const key=(wh,loc,code,lot)=>JSON.stringify([clean(wh),clean(loc),normCode(clean(code)),clean(lot)]);
const text=v=>String(v??'').trim().normalize('NFC');
const qty=v=>{
  const s=text(v);
  if(!/^\d{1,7}(\.\d{1,4})?$/.test(s))no('수량은 0부터 소수 넷째 자리까지 적으세요.');
  return Number(s);
};
const validDay=date=>typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(Date.parse(date))&&new Date(date).toISOString().slice(0,10)===date;
// 백업에서 돌아온 표는 전산수량을 보이거나 일부만 대기로 옮기기 전에 확인한다.
function validPlan(d){
  const count=n=>Number.isFinite(n)&&n>=0&&n<1e7&&n===num(n);
  const stamp=n=>Number.isSafeInteger(n)&&Number.isFinite(new Date(n).getTime());
  const flag=v=>v===undefined||typeof v==='boolean';
  const field=v=>typeof v==='string'&&v.length<=120&&clean(v)===v&&!/\p{C}/u.test(v);
  const named=v=>Number.isSafeInteger(v)||typeof v==='string'&&v.trim()!=='';
  if(d.v!==1||d.deviceOnly!==true||d.did!==S.did||!validDay(d.date)||!stamp(d.start)||
     !count(d.limit)||!d.limit||!Array.isArray(d.zones)||!d.zones.length)return false;
  const seen=new Set(),zones=new Set();
  for(const z of d.zones){
    if(!z||!field(z.wh)||!z.wh||!field(z.loc)||!z.loc||!field(z.main)||!codeOk(z.main)||
       !field(z.check)||z.check&&!codeOk(z.check)||z.main===z.check||z.main!==d.did&&z.check!==d.did||
       !flag(z.sent)||!flag(z.closed)||z.sent&&!z.closed||!Array.isArray(z.rows)||!z.rows.length)return false;
    const zk=JSON.stringify([z.wh,z.loc]);
    if(zones.has(zk)||seen.size+z.rows.length>5000)return false;
    zones.add(zk);
    for(const r of z.rows){
      if(!r||!named(r.id)||!named(r.code)||!field(r.lot)||!flag(r.skip)||!flag(r.again)||
         r.stock!==null&&!count(r.stock)||r.qty!=null&&!count(r.qty)||r.first!=null&&!count(r.first)||
         r.skip&&r.qty!=null||r.again&&(r.qty==null||z.closed)||z.closed&&!done(r)||done(r)&&!stamp(r.at))return false;
      const k=key(z.wh,z.loc,r.code,r.lot);
      if(seen.has(k))return false;
      seen.add(k);
    }
  }
  return true;
}
function itemIndex(){
  const index=new Map();
  for(const it of S.items){
    const c=normCode(it.code);
    index.set(c,index.has(c)?null:it);
  }
  return index;
}
function workbook(rows,date,limit){
  const first=rows[0]?.map(text);
  if(first?.join('|')!==titles.join('|')||first.length!==titles.length)no('첫 줄의 제목과 순서를 확인하세요.');
  if(rows.length<2||rows.length>5001)no('한 번에 1~5천 줄을 넣으세요.');
  if(!validDay(date))no('실사일을 확인하세요.');
  if(!limit)no('다시 셀 차이 기준은 0보다 크게 적으세요.');
  const index=itemIndex(),zones=new Map(),seen=new Set();
  for(const [j,row] of rows.slice(1).entries()){
    const values=titles.map((_,i)=>text(row[i])),[wh,loc,code,lot,stock,main,check]=values;
    const fail=msg=>no((j+2)+'행 · '+msg);
    if(row.slice(7).some(text)||values.some(v=>v.length>120||/\p{C}/u.test(v)||clean(v)!==v))fail('열과 글자를 확인하세요.');
    if(!wh||!loc||!code||!codeOk(main)||check&&(!codeOk(check)||main===check))fail('창고, 구역, 품번과 기기 번호를 확인하세요.');
    const zk=JSON.stringify([wh,loc]),k=key(wh,loc,code,lot);
    if(seen.has(k))fail('같은 구역의 품번과 LOT가 겹칩니다.');
    seen.add(k);
    const z=zones.get(zk)||{wh,loc,main,check,rows:[]};
    if(z.main!==main||z.check!==check)fail('한 구역에 담당과 확인 기기를 같게 적으세요.');
    zones.set(zk,z);
    if(main!==S.did&&check!==S.did)continue;
    if(!S.lists.wh.includes(wh)||unsure('wh',wh)||unsure('loc',loc))fail('창고와 위치 이름을 먼저 확인하세요.');
    const it=index.get(normCode(code));
    if(!it)fail('품번이 없거나 겹칩니다. 품목 목록에서 품번을 확인하세요.');
    if(it.lot&&!lot)fail('LOT를 적으세요.');
    try{
      z.rows.push({id:it.id,code:it.code,unit:it.unit||'',lot,stock:stock===''?null:qty(stock)});
    }catch(e){fail(e.message);}
  }
  const mine=[...zones.values()].filter(z=>z.rows.length);
  if(!mine.length)no('이 기기가 맡은 구역이 없습니다. 기기 번호를 확인하세요.');
  return {v:1,deviceOnly:true,did:S.did,date,limit,start:Date.now(),zones:mine};
}
const button=(k,label,style='')=>'<button class="btn '+style+'" id="c-'+k+'">'+label+'</button>';
const bar=html=>'<div class="btns">'+html+'</div>';
const note=s=>'<p class="note">'+s+'</p>';
const field=(id,label,attr)=>'<label class="f">'+label+'<input autocomplete="off" id="c-'+id+'" '+attr+'></label>';
export default api=>{
  let screen;
  function open(){
    if(screen?.el.classList.contains('open'))return;
    let checked=false,zone=-1,line=-1,replacing=false,pending=false,find='';
    screen=openSheet('구역별 재고 실사',(b,sh)=>{
      b.style.overflowWrap='anywhere';
      if(!Lock.on()||!Lock.key){b.innerHTML=note('설정에서 잠금을 켠 뒤 열어 주세요.');return;}
      const d=api.read(),z=d?.zones?.[zone],get=k=>$('#c-'+k,b);
      const live=()=>api.active()&&screen===sh&&sh.el.classList.contains('open')&&Lock.on()&&!!Lock.key;
      const draw=()=>{if(live())sh.draw();};
      const act=(el,fn)=>{
        if(!el)return;
        el.onclick=api.guard(async()=>{
          if(!live()||pending||!b.contains(el))return;
          pending=true;el.disabled=true;
          get('alert').textContent='';
          try{await fn();}
          catch(e){if(live())get('alert').textContent=e.name==='Error'?e.message:'저장 여부를 확인하지 못했습니다. 공간과 잠금을 확인한 뒤 실사표를 다시 여세요.';}
          finally{pending=false;el.disabled=false;}
        });
      };
      const bind=(k,fn)=>act(get(k),fn);
      const saveTo=async(value,rows=[])=>{
        if(!live()||JSON.stringify(api.read())!==original)no('자료가 바뀌었습니다. 닫고 다시 열어 주세요.');
        if(!await api.commitRecords(value,rows,live))no('저장하지 못했습니다. 잠금과 실사표를 확인한 뒤 다시 시도하세요.');
      };
      const original=JSON.stringify(d);
      const page=(title,html)=>{
        sh.title(title);
        b.innerHTML='<div id="c-alert" class="w" role="alert"></div>'+html;
        b.scrollTop=0;
      };
      if(!checked&&d!=null&&!validPlan(d)){
        page('구역별 재고 실사',note('실사표의 기기 번호, 수량이나 처리 표시가 맞지 않습니다. 원래 기기에서 확인하거나 정상 백업을 복원하세요.'));return;
      }
      checked=true;
      if(!z){
        const all=d?.zones.every(x=>x.sent);
        page('구역별 재고 실사',note('내 기기 <b>'+esc(S.did)+'</b> · 담당만 보낼 수 있습니다.')+
          (d?'<div class="box"><b>'+esc(d.date)+' · '+d.zones.filter(x=>x.closed).length+'/'+d.zones.length+'구역 끝냄</b>'+
          note('다시 세기 기준 · 차이 '+qf(d.limit)+' 이상')+'</div><div class="list">'+
          d.zones.map((x,i)=>'<button class="row" data-zone="'+i+'"><span class="main"><b>'+esc(zoneName(x))+'</b><small>'+
            (x.main===S.did?'담당':'확인 전용')+' · '+(x.sent?'처리 완료':x.closed?'끝냄':'세는 중')+'</small></span><span class="amt">'+total(x)+' / '+x.rows.length+'</span></button>').join('')+'</div>':'')+
          (!d||all||replacing?'<h3>'+(all?'새 실사':replacing?'실사표 교체':'실사표 받기')+'</h3>'+field('date','실사일','type="date" value="'+today()+'"')+
          field('limit','다시 셀 차이 기준','inputmode="decimal" value="5"')+note('엑셀 제목 줄 · '+titles.join(', '))+
          note('전산수량이 없으면 빈칸으로 둡니다. 한 구역을 따로 셀 때만 확인기기를 적으세요.')+
          bar(button('load','엑셀 열기','primary')):'')+
          (d&&!all?note('저장한 구역은 다음 날에도 이어서 셀 수 있습니다.')+
          bar(button('replace',replacing?'교체 취소':'잘못 받은 실사표 교체','small')):''));
        for(const el of $$('[data-zone]',b))act(el,()=>{zone=+el.dataset.zone;line=-1;find='';draw();});
        bind('replace',()=>{replacing=!replacing;draw();});
        bind('load',async()=>{
          const date=get('date').value,limit=qty(get('limit').value);
          const [file]=await askFile('.xlsx,.csv,.tsv');
          if(!file||!live())return;
          const data=workbook(await readTableFile(file,undefined,pickTab),date,limit);
          if(!live())return;
          const remain=d?.zones.filter(x=>!x.sent).reduce((n,x)=>n+total(x),0)||0;
          if(replacing&&!confirm('아직 마치지 않은 '+remain+'줄의 입력과 기존 실사표를 지우고 교체할까요?\n이미 만든 보내기 대기는 남습니다.'))return;
          if(!confirm(data.date+' · '+data.zones.length+'구역 '+data.zones.reduce((a,x)=>a+x.rows.length,0)+'줄을 시작할까요?'+(d?'\n기존 실사표 대신 새 실사표를 엽니다. 기존 대기 자료는 남습니다.':'')))return;
          await saveTo(data);replacing=false;draw();
        });
        return;
      }
      const back=()=>{replacing=false;zone=-1;line=-1;find='';draw();};
      const revisit=!!z.rows.find(x=>x.again);
      const allowed=r=>!revisit||r.again;
      const waiting=r=>revisit?r.again:!done(r);
      // 다른 기기의 품목을 합친 뒤에는 같은 품번의 내부 번호가 바뀔 수 있다.
      let index=itemIndex();
      const current=r=>{
        const it=index.get(normCode(r.code));
        return it?.code===r.code&&(it.id===r.id||!I(r.id))?it:null;
      };
      const moves=r=>{
        const it=current(r);
        return it?S.recs.filter(m=>m.ts>=d.start&&m.itemId===it.id&&
          ['matin','ship','matout','move'].includes(m.task)&&(!r.lot||!m.lot||same(r.lot,m.lot))&&
          (!m.h?.wh||same(m.h.wh,z.wh)||same(m.h.toWh,z.wh))):[];
      };
      const label=r=>{
        const it=current(r);
        return esc(r.code)+' · '+esc(it?.name||'품목 확인')+(r.lot?'<br>LOT '+esc(r.lot):'')+
          (it&&it.id!==r.id?'<br>품목 연결을 확인하세요.':'');
      };
      const top=()=>{line=-1;find='';draw();};
      const update=async(change,rows)=>{
        const next=structuredClone(d);
        change(next.zones[zone]);await saveTo(next,rows);
      };
      const left=z.rows.filter(waiting).length;
      const status=zoneName(z)+' · '+(z.main===S.did?'담당':'확인 전용');
      const r=z.rows[line];
      if(r&&!z.closed&&allowed(r)){
        const seen=moves(r);
        page(revisit?'다시 세기':'수량 세기',note(esc(status)+' · 남은 '+left+'줄')+
          '<div class="box"><b>'+label(r)+'</b> '+esc(r.unit)+'</div>'+
          (seen.length?'<p class="w">실사 중 입출고·이동 '+seen.length+'건이 있습니다. 현물을 확인하세요.</p>':'')+
          (!revisit&&done(r)?note(r.skip?'세지 않음으로 표시했습니다.':'저장한 수량 '+qf(r.qty)+' · 새로 적으면 바뀝니다.'):'')+
          '<div style="display:flex;gap:8px;margin-top:12px">'+
          field('pack','상자 수','inputmode="numeric" placeholder="0"')+
          field('size','한 상자 들이','inputmode="decimal" placeholder="0"')+'</div>'+
          field('each','낱개','inputmode="decimal" placeholder="직접 센 수량"')+
          '<div class="box" id="c-sum" aria-live="polite">수량을 적어 주세요.</div>'+
          bar(button('save','저장하고 다음','primary')+button('zero','0개로 확인'))+
          bar((revisit?'':button('skip','세지 않음'))+button('top','구역 목록')));
        const calculate=()=>{
          const a=text(get('pack').value),b=text(get('size').value),c=text(get('each').value);
          if(!a&&!b&&!c)no('수량을 적어 주세요.');
          if(a&&!/^\d+$/.test(a))no('상자 수는 정수로 적으세요.');
          const boxes=qty(a||'0'),size=qty(b||'0'),pieces=qty(c||'0');
          if(!!boxes!==!!size)no('상자 수와 들이를 함께 적으세요.');
          const q=num(boxes*size+pieces);
          if(!q)no('빈 곳이 맞으면 0개로 확인을 누르세요.');
          if(q>=1e7)no('계산한 수량이 너무 큽니다.');
          return q;
        };
        for(const k of ['pack','size','each'])get(k).oninput=api.guard(()=>{
          try{get('sum').textContent='합계 '+qf(calculate())+' '+r.unit;}
          catch(e){get('sum').textContent=e.message;}
        });
        const mark=async(qty,skip=false)=>{
          if((skip||qty===0)&&!confirm(r.code+(skip?' · 세지 않은 채 보낼 자료에서 뺄까요?':' · 0개가 맞나요?')))return;
          await update(x=>{
            const v=x.rows[line];
            if(v.again){v.first=v.qty;delete v.again;}
            v.skip=skip;v.qty=qty;v.at=Date.now();
          });
          const next=api.read().zones[zone];
          const candidates=next.rows.map((_,i)=>(line+1+i)%next.rows.length);
          line=candidates.find(i=>waiting(next.rows[i]))??-1;
          find='';draw();
        };
        bind('save',()=>mark(calculate()));
        bind('zero',()=>mark(0));bind('skip',()=>mark(null,true));bind('top',top);
        return;
      }
      const skipped=z.rows.filter(v=>v.skip).length;
      const primary=z.main===S.did;
      const sendable=z.rows.filter(v=>!v.skip&&v.qty!=null);
      const different=sendable.filter(v=>delta(v)!=null&&delta(v)!==0);
      const changed=z.rows.filter(v=>moves(v).length);
      const review=()=>'<div class="box"><b>실사 '+sendable.length+'줄 · 차이 '+different.length+'줄</b>'+
        note('처음과 다시 센 수량이 다르면 마지막 값을 씁니다.')+
        (changed.length?'<p class="w">실사 중 입출고·이동 '+changed.length+'줄을 확인하세요.</p>':'')+
        (z.sent?note(primary&&sendable.length?'보내기 대기에 넣었습니다. ‘ERP 보내기’에서 확인하세요.':'처리를 마쳤습니다.'):
        primary?bar(button('transfer',sendable.length?sendable.length+'줄 보내기 대기에 넣기':'보낼 자료 없이 마치기','primary')):
        note('확인 전용입니다. 담당자에게 확인 결과를 알려 주세요. 수량은 보내지 않습니다.')+bar(button('checked','확인 마치기','primary')))+'</div>';
      const details=v=>{
        const deltaText=delta(v)==null?'': ' · 차이 '+(delta(v)>0?'+':'')+qf(delta(v));
        return '<small>'+(v.skip?'세지 않음':(v.first==null?'':'처음 '+qf(v.first)+' → ')+'실사 '+qf(v.qty))+
          (v.stock==null?' · 전산 값 없음':' · 전산 '+qf(v.stock))+deltaText+'</small>';
      };
      const summary=z.closed?'끝냄':(revisit?'다시 세기 ':'남은 ')+left+'줄';
      page(zoneName(z),note(esc(d.date)+' · '+(z.main===S.did?'담당':'확인 전용')+' · '+summary+' · 세지 않음 '+skipped+'줄')+
        (z.closed?review():
        bar(button('scan','바코드 찍기')+(left?button('next',revisit?'다시 세기':'이어서 세기','primary'):button('finish','구역 끝냄','green'))))+
        bar(button('back','전체 구역'))+
        field('find','품번 · 품명 · LOT 찾기','type="search"')+'<div id="c-rows" class="list"></div>');
      bind('back',back);
      bind('checked',async()=>{
        if(primary||z.sent||!z.closed)return;
        await update(x=>{x.sent=true;});back();
      });
      bind('transfer',async()=>{
        if(!primary||z.sent||!z.closed)return;
        const existing=new Set(S.recs.filter(m=>m.task==='count'&&m.h?.date===d.date)
          .map(m=>key(m.h.wh,m.h.loc,I(m.itemId)?.code,m.lot||'')));
        index=itemIndex();
        const linked=[];
        const rows=sendable.map(v=>{
          const it=current(v);
          if(it?.code!==v.code||(it.unit||'')!==v.unit||it.lot&&!v.lot)no('품번, 단위나 LOT가 바뀌었습니다. '+v.code+' 품목을 확인하세요.');
          if(it.id!==v.id)linked.push(v.code+' · '+it.name);
          const k=key(z.wh,z.loc,v.code,v.lot);
          if(existing.has(k))no(v.code+' · 같은 날 같은 위치와 LOT의 실사가 이미 있습니다. 기존 자료를 확인하세요.');
          existing.add(k);
          return {task:'count',itemId:it.id,ts:v.at,h:cleanHead('count',{date:d.date,wh:z.wh,loc:z.loc}),
            raw:'',via:'manual',qty:v.qty,bad:0,lot:v.lot,memo:'',photo:false};
        });
        const warning=[...new Set(rows.map(v=>hook('beforeSave',v)).filter(Boolean))].slice(0,3).join('\n');
        const action=rows.length?rows.length+'줄을 보내기 대기에 넣을까요?':'보낼 자료 없이 마칠까요?';
        if(!confirm(zoneName(z)+' · 세지 않음 '+skipped+'줄 제외\n'+
          (changed.length?'입출고·이동이 있는 '+changed.length+'줄을 확인하세요.\n':'')+
          (linked.length?'목록이 바뀌었습니다. 품번과 품명을 확인하세요.\n'+some3(linked)+'\n':'')+
          (warning?warning+'\n':'')+action))return;
        await update(x=>{x.sent=true;},rows);
        render();back();
      });

      const pick=i=>{line=i;draw();};
      bind('next',()=>pick(z.rows.findIndex(waiting)));
      bind('scan',async()=>{
        const code=await scanOnce('구역 안의 품목 찍기');
        if(!code||!live())return;
        const found=resolveCode(S.items,code);
        const ids=z.rows.flatMap((v,i)=>allowed(v)&&found.item&&current(v)===found.item&&(!found.lot||same(found.lot,v.lot))?[i]:[]);
        if(!ids.length)no('품번과 LOT가 실사표에 없어 넣지 않았습니다. 구역과 라벨을 확인하세요.');
        if(ids.length>1){find=found.item.code;draw();return;}
        pick(ids[0]);
      });
      bind('finish',async()=>{
        if(left||!confirm('세지 않은 '+skipped+'줄은 보내지 않습니다. 구역을 마칠까요?'))return;
        await update(x=>{
          for(const v of x.rows)if(v.first==null&&delta(v)!=null&&Math.abs(delta(v))>=d.limit)v.again=true;
          if(!x.rows.some(v=>v.again))x.closed=true;
        });
        top();
      });
      const list=()=>{
        const q=normCode(find),box=get('rows');
        const visible=z.rows.flatMap((v,i)=>{
          if(!allowed(v)||q&&![v.code,current(v)?.name,v.lot].some(s=>normCode(s).includes(q)))return [];
          const tag=v.skip?'세지 않음':revisit?'다시 세기':done(v)?'저장함':'미실사';
          const movement=moves(v);
          const info=movement.length?'<small class="w">실사 중 '+movement.map(m=>TASKS[m.task].l+' '+hm(m.ts)).join(' · ')+'</small>':'';
          const content='<span class="main"><b>'+label(v)+'</b>'+(z.closed?details(v):'')+info+'</span>';
          return [z.closed?'<div class="row">'+content+'</div>':'<button class="row" data-line="'+i+'">'+content+'<span class="amt">'+tag+'</span></button>'];
        });
        box.innerHTML=visible.join('')||empty('해당 품목이 없습니다.');
        if(!z.closed)for(const el of $$('[data-line]',box))act(el,()=>pick(+el.dataset.line));
      };
      get('find').value=find;
      get('find').oninput=api.guard(e=>{find=e.target.value;list();});
      list();
    });
  }
  return {
    more:()=>'<button data-act="extra" data-k="count">구역별 재고 실사<span>›</span></button>',
    press:open,
    beforeSave(r){
      if(r.task!=='count'||r.id&&S.recs.some(x=>x.id===r.id))return;
      if(S.recs.some(x=>x.task==='count'&&x.itemId===r.itemId&&x.h?.date===r.h?.date&&same(x.h?.wh,r.h?.wh)&&same(x.h?.loc,r.h?.loc)&&same(x.lot,r.lot)))
        return '같은 날과 위치에 같은 품목·LOT의 실사 자료가 있습니다.';
    }
  };
};
