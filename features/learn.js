// {"name":"처음 3분","description":"연습 바코드 세 개로 찍기부터 보내기까지 따라 합니다.","roles":["물류","생산","관리자"],"needs":[]}
export default api=>{
  // 실제 품목표와 별도로 찾는다. 같은 번호가 등록돼 있어도 실물에는 닿지 않는다.
  const codes=['2000000000015','2000000000022','2000000000039'];
  function bars(code){
    const left='0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011'.split(' ');
    const right=n=>[...left[n]].map(b=>b==='1'?'0':'1').join('');
    // 연습 번호는 첫 자리가 2인 EAN-13이다.
    let bits='101';
    for(let i=0;i<6;i++){
      const n=code[i+1];
      bits+='LLGGLG'[i]==='L'?left[n]:[...right(n)].reverse().join('');
    }
    bits+='01010'+[...code.slice(7)].map(right).join('')+'101';
    const d=[...bits].map((bit,i)=>bit==='1'?'M'+(11+i)+' 1v'+(i<3||i>91||i>=45&&i<=49?26:23):'').join('');
    return `<svg viewBox="0 0 115 28" aria-hidden="true"><path stroke="currentColor" d="${d}"/></svg>`;
  }
  let sheet;
  function launch(){
    if(sheet)return;
    const events=new AbortController(),back=document.activeElement;
    let task='',rows=[],items=[],stage='choose',current=null;
    const prod=()=>task==='prod';
    const btn=(id,label,style='primary')=>`<button class="btn ${style}" data-l="${id}">${label}</button>`;
    const qty=(k,label)=>`<label class="f">${label}<input data-l="${k}" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="0"></label>`;
    function start(k){
      task=k;
      const names=prod()?['연습 덮개','연습 손잡이','연습 받침']:['연습 상자','연습 봉투','연습 포장끈'];
      items=names.map((name,i)=>({name,code:codes[i],qty:i+2,bad:prod()&&i===1?1:0}));
      stage='scan';
    }
    function form(){
      if(stage==='choose'){
        const options=['log','prod'];
        if(S.group==='prod')options.reverse();
        return `<h3>어떤 일을 연습할까요?</h3>
          <p>화면에서 바코드 세 개를 찍고 수량을 적은 뒤, 한 묶음으로 보내 봅니다.</p>
          ${options.map(k=>btn(k,k==='log'?'물류 · 자재입고':'생산 · 생산실적',k)).join('')}
          <p class="note">카메라와 중계 PC가 없어도 됩니다. 나중에 설정에서 다시 열 수 있습니다.</p>`;
      }
      if(stage==='done')return `<h3>보내기 연습을 마쳤습니다</h3>
        <p>연습한 세 건을 지웠습니다. 실제 작업에서는 중계 PC의 수신과 ERP 저장을 따로 확인하세요.</p>
        ${btn('finish','마치기')}`;
      if(stage==='scan'){
        const x=items[rows.length];
        return `<h3>바코드를 눌러 찍으세요</h3>
          <p>${prod()?'작업지시 연습-01 · 생산실적':'연습 창고 · 자재입고'}</p>
          <button class="learn-tag" data-l="scan" data-code="${x.code}"><strong>${x.name}</strong>${bars(x.code)}
            <span>${x.code}</span><b>바코드 찍기</b></button>
          <p class="note">실제 작업에서는 카메라로 라벨을 찍고 품명과 품번을 맞춰 보세요.</p>`;
      }
      if(stage==='qty'){
        return `<h3>${current.name}</h3><div class="learn-label">품번 ${current.code}</div>
          <p class="learn-target">${prod()?'양품 '+current.qty+'개 · 불량 '+current.bad+'개':'입고 수량 '+current.qty+'개'}를 적으세요.</p>
          <div class="learn-inputs">${qty('qty',prod()?'양품 수량':'입고 수량')}${prod()?qty('bad','불량 수량'):''}</div>
          ${btn('save','저장')} ${btn('again','다시 찍기','')}`;
      }
      const summary=rows.map(x=>`<div class="learn-row"><span>${x.name}</span><b>${x.qty}개${prod()?' · 불량 '+x.bad+'개':''}</b></div>`).join('');
      const total=k=>rows.reduce((sum,x)=>sum+x[k],0);
      const action={
        list:['세 건을 모았습니다','review','ERP 보내기'],
        review:['수량과 품목을 확인하세요','batch','3건 묶음 만들기 (보내기 전)'],
        batch:['한 묶음으로 준비했습니다','send','암호화해서 보내기 연습']
      }[stage];
      return `<h3>${action[0]}</h3><div class="box">${summary}</div>
        <p class="learn-target">${prod()?'양품':'입고'} ${total('qty')}개${prod()?' · 불량 '+total('bad')+'개':''}</p>
        ${btn(action[1],action[2])}`;
    }
    function draw(b,sh){
      const job=prod()?'생산':'물류';
      b.innerHTML=`<div class="learn" role="region" aria-label="처음 3분 연습">
        <div class="learn-progress"><b>연습 전용</b>${task&&stage!=='done'?job+' · '+rows.length+'건 / 3건':'실제로 보내지 않음'}</div>
        <div aria-live="polite">${form()}</div><div role="alert"></div>
        ${stage==='done'?'':'<button class="learn-skip" data-l="skip">건너뛰기</button>'}</div>`;
      b.closest('.panel').scrollTop=0;
      const title=b.querySelector('h3');
      title.tabIndex=-1;
      title.focus({preventScroll:true});
      b.onclick=api.guard(e=>{
        const target=e.target.closest('button[data-l]');
        if(!target||!b.contains(target)||!sheet)return;
        const msg=t=>{
          const note=b.querySelector('[role=alert]');
          note.textContent=t;
          note.scrollIntoView({block:'nearest',behavior:'instant'});
        };
        switch(target.dataset.l){
          case 'skip':case 'finish':return sh.close();
          case 'log':case 'prod':start(target.dataset.l);break;
          case 'scan':{
            const code=target.dataset.code;
            if(code!==codes[rows.length]||!gtinOk(code))return msg('표시된 연습 바코드를 확인하세요.');
            current=resolveCode(items,code).item;
            if(!current||current!==items[rows.length])return msg('품목이 다릅니다. 다시 찍으세요.');
            stage='qty';break;
          }
          case 'again':current=null;stage='scan';break;
          case 'save':{
            const value=k=>b.querySelector('[data-l='+k+']').value.trim();
            if(value('qty')!==String(current.qty)||prod()&&value('bad')!==String(current.bad))
              return msg(prod()?'양품 수량 '+current.qty+'개, 불량 수량 '+current.bad+'개를 적으세요.':'입고 수량 '+current.qty+'개를 적으세요.');
            rows.push({name:current.name,qty:Number(value('qty')),bad:prod()?Number(value('bad')):0});
            current=null;stage=rows.length===3?'list':'scan';break;
          }
          case 'review':stage='review';break;
          case 'batch':stage='batch';break;
          case 'send':clear();stage='done';break;
          default:return;
        }
        sh.draw();
      });
    }
    function clear(){items=[];rows=[];current=null;task='';}
    sheet=openSheet('처음 3분',draw,()=>{
      events.abort();
      const restore=sheet.el.contains(document.activeElement);
      clear();
      sheet.body.onclick=null;
      sheet.body.replaceChildren();
      sheet=null;
      if(restore&&back?.isConnected)back.focus({preventScroll:true});
    });
    // 화면 교체나 빈 곳을 누른 뒤에는 스캐너 입력이 문서로 바로 간다.
    const layer=topLayer();
    const isolate=api.guard(e=>{
      if(topLayer()!==layer)return;
      e.stopPropagation();
      if(e.type!=='keydown')return;
      if(e.key==='Escape'&&!e.isComposing){e.preventDefault();sheet.close();return;}
      const inside=sheet.el.contains(e.target);
      if(!inside&&['Enter',' '].includes(e.key))e.preventDefault();
      if(e.key!=='Tab')return;
      const stops=[...sheet.el.querySelectorAll('button:not(:disabled),input:not(:disabled)')];
      const edge=e.shiftKey?stops[0]:stops.at(-1);
      if(!inside||e.target===edge){
        e.preventDefault();
        (e.shiftKey?stops.at(-1):stops[0]).focus();
      }
    });
    for(const type of ['keydown','compositionstart','compositionupdate','compositionend'])
      document.addEventListener(type,isolate,{capture:true,signal:events.signal});
  }
  return {
    more:()=>`<button data-act="extra" data-k="${api.id}">처음 3분 따라 하기<span>연습 ›</span></button>`,
    press:launch,
    stop(){sheet?.close();}
  };
};
