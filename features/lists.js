// {"name":"중계 PC 목록","description":"승인받은 기기에서 품목·거래처·창고와 지시서를 받고 적용한 판을 알립니다.","roles":["물류","생산","관리자"],"needs":[]}
const keyName='lists-receive-v1',alg={name:'ECDH',namedCurve:'P-256'};
const no=message=>{throw Error(message);};
const textOK=s=>typeof s==='string' && s.length<=240 && s===s.trim() && !/\p{C}/u.test(s);
const checked=s=>{
  const bytes=unU(s);
  if(toU(bytes)!==s)no('파일 글자가 바뀌었습니다.');
  return bytes;
};
async function receive(file,relay){
  if(!file.size || file.size>6000000)no('파일 크기를 확인하세요.');
  const text=await file.text();
  const parts=text.split('.');
  if(parts.length!==9 || parts[0]!=='FCL1')no('중계 PC 목록 파일 전체를 선택하세요.');
  const [,kid,did,who,epk,iv,ct,mac,sig]=parts;
  if(kid!==relay.kid || S.did!==did || !(await keyGet('sign')) || who!==toU(await sha(await devicePub())))no('이 기기용 파일이 아니어서 목록을 적용하지 않았습니다. 기기 번호와 중계 PC를 확인하세요.');
  const signer=await SUB.importKey('raw',cat(Uint8Array.of(4),checked(relay.spub)),{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
  const signed=text.slice(0,text.lastIndexOf('.'));
  if(!await SUB.verify({name:'ECDSA',hash:'SHA-256'},signer,checked(sig),enc8(signed)))no('중계 PC 서명이 달라 목록을 적용하지 않았습니다. 원본 파일과 등록한 PC를 확인하세요.');
  const mine=await keyGet(keyName);
  if(!mine)no('먼저 이 기기에서 목록 신청 파일을 보내세요.');
  const peer=await SUB.importKey('raw',cat(Uint8Array.of(4),checked(epk)),alg,false,[]);
  const secret=new Uint8Array(await SUB.deriveBits({name:'ECDH',public:peer},mine.privateKey,256));
  const k=await sha(cat(secret,enc8('FCL1|'+kid+'|'+epk)),'SHA-512');
  secret.fill(0);
  try{
    const hm=await SUB.importKey('raw',k.subarray(32),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    if(!await SUB.verify('HMAC',hm,checked(mac),enc8(signed.slice(0,signed.lastIndexOf('.')))))no('등록 정보가 다르거나 파일이 손상돼 목록을 적용하지 않았습니다. 중계 PC에서 이 기기용 파일을 다시 받으세요.');
    const aes=await SUB.importKey('raw',k.subarray(0,32),'AES-CBC',false,['decrypt']);
    const bytes=await SUB.decrypt({name:'AES-CBC',iv:checked(iv)},aes,checked(ct));
    return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  }finally{k.fill(0);}
}
async function request(state,share,previous=0){
  const relay=S.relay,did=S.did;
  const links=[];
  if(share){
    const stopped=new Set(state.off);
    for(const i of S.items)if(i.code&&!stopped.has(i.id))for(const bar of i.barcodes||[])links.push({code:i.code,bar});
    if(links.length>10000 || links.some(x=>!textOK(x.bar)||x.bar.length>120||x.bar.includes('|')))no('공유할 바코드의 길이와 구분 기호를 확인하세요.');
  }
  let pair=await keyGet(keyName);
  if(!pair){pair=await SUB.generateKey(alg,false,['deriveBits']);await keyPut(keyName,pair);}
  const key=toU(new Uint8Array(await SUB.exportKey('raw',pair.publicKey)).slice(1));
  const o={format:'list-request',v:1,did,key,version:state.version||0,ticket:state.ticket||'',share,links,made:Date.now()};
  if(previous){o.format='list-renew';o.previous=previous;}
  const data=await seal(relay,'lists',did,did+'-LIST',JSON.stringify(o));
  return new File([data],did+'-lists.txt',{type:'text/plain'});
}
const distinct=(rows,k)=>{
  const out=new Map();
  for(const row of rows){
    const key=normCode(row[k]);
    if(!key || out.has(key))no('번호 또는 이름이 비었거나 겹칩니다. '+row[k]);
    out.set(key,row);
  }
  return out;
};
function plan(o,prev){
  if(o.format!=='field-lists'||o.v!==1||!Number.isSafeInteger(o.version)||o.version<1||
     !/^\d{4}-\d\d-\d\d$/.test(o.date)||!/^[\w-]{32}$/.test(o.ticket)||!Array.isArray(o.rows)||
     o.rows.length<2||o.rows.length>20001||!Array.isArray(o.orders)||o.orders.length>20001)no('목록의 판과 형식을 확인하세요.');
  if(o.version<=(prev.version||0))no('현재 '+prev.version+'판입니다. 이전 판이나 같은 판은 적용하지 않으니 더 높은 판을 받으세요.');
  if(o.orders.length && (o.orders.length<2||o.orders[0].join()!=='지시번호,업무,품번,수량,LOT,분담'||
    !o.orders.every(r=>Array.isArray(r)&&r.length===6&&r.every(textOK))))no('지시서 열을 확인하세요.');
  if(o.rows[0].join()!=='구분,번호,이름,규격,단위,유형,LOT,바코드,이전번호')no('표 제목을 확인하세요.');
  const rows=o.rows.slice(1);
  for(const r of rows)if(!Array.isArray(r)||r.length!==9||!r.every((v,i)=>i===7?typeof v==='string'&&v.split('|').every(textOK):textOK(v))||
    !['품목','거래처','창고'].includes(r[0])||!r[1]||!r[2]||['__proto__','constructor','prototype'].includes(r[2])||!['Y','N',''].includes(r[6]))no('목록에 잘못된 줄이 있습니다.');
  const fresh=rows.filter(r=>r[0]==='품목');
  if(!fresh.length)no('품목이 없습니다.');
  const byCode=distinct(S.items.filter(i=>i.code),'code'), next=distinct(fresh,1);
  const pending=S.recs.filter(r=>r.status!=='done'),busy=new Set(pending.map(r=>r.itemId));
  const stats=[],warnings=[],off=[],retired=new Set(prev.off),kept=[],changes=[];
  const used=new Set(),items=[];
  const summary=(name,add,edit,gone)=>stats.push(name+' · 새로 '+add+'개, 바뀜 '+edit+'개, 없어짐 '+gone+'개');
  let add=0,edit=0,gone=0;
  for(const [,code,name,spec,unit,type,flag,bar,old] of fresh){
    const earlier=old&&byCode.get(normCode(old)),current=byCode.get(normCode(code));
    if(old && (next.has(normCode(old))||earlier&&current))no('이전번호와 새 품번이 함께 있습니다. '+code);
    const was=earlier||current;
    if(was && used.has(was.id))no('같은 품목을 여러 번 바꾸려 합니다.');
    const barcodes=[...new Set([...(was?.barcodes||[]),...bar.split('|').filter(Boolean)])];
    const item={...was,id:was?.id||uid(),code,name,spec,unit,type,lot:flag==='Y',barcodes};
    items.push(item);used.add(item.id);
    if(!was){add++;continue;}
    if(was.code!==code && busy.has(item.id))warnings.push('품번 '+name+' · '+was.code+' → '+code);
    const diff=[];
    if(retired.has(item.id))diff.push('다시 사용');
    for(const [k,title] of [['code','품번'],['name','품명'],['spec','규격'],['unit','단위'],['type','유형'],['lot','LOT']]){
      const show=v=>k==='lot'?(v?'관리':'미관리'):(v||'없음');
      if(show(was[k])!==show(item[k])){
        const line=title+' '+show(was[k])+' → '+show(item[k]);
        diff.push(line);
        if(busy.has(item.id)&&(k==='unit'||k==='lot'))warnings.push(code+' · '+line);
      }
    }
    const extra=barcodes.length-(was.barcodes||[]).length;
    if(extra)diff.push('바코드 '+extra+'개 추가');
    if(diff.length){edit++;changes.push(code+' · '+diff.join(', '));}
  }
  for(const i of S.items)if(!used.has(i.id)){
    items.push(i);
    if(!retired.has(i.id))gone++;
    if(busy.has(i.id)&&!retired.has(i.id))kept.push(i.name);
    else off.push(i.id);
  }
  summary('품목',add,edit,gone);
  const clash=newClash(items,S.items);
  if(clash.length)no('바코드가 겹칩니다. '+some3(clash));
  const lists={...S.lists},codes={...S.codes},tmp={...S.tmp};
  for(const [k,title] of [['partner','거래처'],['wh','창고']]){
    const part=rows.filter(r=>r[0]===title);
    const byNumber=distinct(part,1);distinct(part,2);
    const orig=S.codes[k]||{},names=new Set(S.lists[k]),map=new Map(part.map(r=>[r[2],r[1]]));
    const usedNames=new Set(pending.flatMap(r=>Object.keys(r.h||{}).filter(f=>HLIST[f]===k).map(f=>r.h[f])));
    let add=0,edit=0,gone=0;
    for(const [name,value] of map){
      if(!names.has(name))add++;
      else if(orig[name]!==value){
        edit++;
        const line=title+' '+name+' · '+(orig[name]||'번호 없음')+' → '+value;
        changes.push(line);if(usedNames.has(name))warnings.push(line);
      }
    }
    for(const name of names)if(!map.has(name)){
      gone++;
      if(usedNames.has(name)){
        const code=Object.hasOwn(orig,name)?orig[name]:'';
        const reused=code&&byNumber.get(normCode(code));
        if(reused)warnings.push(title+' 번호 '+code+' · 기존 '+name+' / 새 이름 '+reused[2]);
        map.set(name,code);kept.push(name);
      }
    }
    lists[k]=[...map.keys()];codes[k]=Object.fromEntries(map);
    tmp[k]=(S.tmp[k]||[]).filter(x=>map.has(x)&&!map.get(x));
    summary(title,add,edit,gone);
  }
  const value={deviceOnly:true,did:S.did,kid:S.relay.kid,version:o.version,date:o.date,off,ticket:o.ticket,orders:o.orders};
  return {stats,changes,kept,warnings,value,patch:{items,lists,tmp,codes}};
}
export default api=>{
  const read=()=>{
    const s=api.read();
    return S.relay && s?.kid===S.relay.kid && (s.did===undefined||s.did===S.did)?s:{version:0,off:[],orders:[]};
  };
  let source,off;
  const stopped=id=>{
    if(!S.relay)return false;
    if(source!==S.relay){source=S.relay;off=new Set(read().off);}
    return off.has(id);
  };
  const label=()=>{
    const v=read().version;
    return '<button data-k="lists" data-act="extra">중계 PC 목록<span>'+(v?v+'판':'신청')+' ›</span></button>';
  };
  function show(){
    if(!Lock.on()||!Lock.key||!S.relay)return toast('앱을 잠그고 중계 PC에 먼저 등록하세요.');
    const relay=S.relay;
    openSheet('중계 PC 목록',(b,sh)=>{
      const current=read();
      b.innerHTML='<div class="box"><b>'+esc(relay.name)+'</b><p id="l-current">'+(current.version?current.version+'판 · '+esc(current.date):'처음에는 목록을 신청하세요.')+'</p></div>'+
        '<p class="note">신청 또는 적용 확인 파일을 중계 PC로 보내세요. 관리자가 이 기기용으로 만든 목록 파일을 열면 바뀔 내용을 먼저 볼 수 있습니다.</p>'+
        '<label class="f"><span><input id="l-links" type="checkbox"> 품번과 바코드도 모아 보내기</span></label>'+
        '<button class="btn" style="width:100%" id="l-send">'+(current.version?'적용 확인 보내기':'목록 신청 보내기')+'</button>'+
        (current.version?'<div class="btns"><button class="btn" id="l-renew">교체한 PC에 다시 신청</button></div>':'')+
        '<div class="btns"><button class="btn primary" id="l-read">목록 파일 열기</button></div>'+
        (current.orders?.length?'<div class="btns"><button class="btn" id="l-order">지시서 '+(current.orders.length-1)+'줄 보기</button></div>':'')+
        '<p id="l-msg" role="alert" class="w" style="overflow-wrap:anywhere"></p><div id="l-view"></div>';
      const live=()=>api.active()&&relay===S.relay&&Lock.key&&sh.el.classList.contains('open');
      const msg=$('#l-msg',b),view=$('#l-view',b);
      let busy=false;
      const bind=(s,fn)=>{
        const el=$(s,b);if(!el)return;
        el.onclick=api.guard(async()=>{
          if(!live()||busy||!b.contains(el))return;
          busy=el.disabled=true;msg.textContent='';
          try{await fn();}
          catch(e){msg.textContent=e.name==='Error'?e.message:'목록을 적용했는지 확인하지 못했습니다. 현재 목록과 원본 파일, 저장 공간을 확인하세요.';}
          finally{busy=el.disabled=false;}
        });
      };
      const flag=$('#l-links',b);
      let changes=0;
      flag.onchange=()=>{changes++;};
      bind('#l-send',async()=>{
        const share=flag.checked,choice=changes;
        if(share&&!confirm('사용 중인 품번과 바코드를 중계 PC로 보냅니다. 관리자가 다른 기기에 나눠 줄 수 있습니다. 계속할까요?'))return;
        // 파일을 준비하는 동안 동의를 바꾸면 이전 선택으로 공유하지 않는다.
        const before=JSON.stringify(S),file=await request(read(),share);
        if(!live()||!b.contains(flag))return;
        if(choice!==changes||share!==flag.checked||before!==JSON.stringify(S))no('공유 선택이나 자료가 바뀌었습니다. 확인하고 다시 보내세요.');
        await shareOrSave([file],'목록 신청 및 적용 확인');
      });
      bind('#l-renew',async()=>{
        if(current.version!==read().version)no('목록이 바뀌었습니다. 다시 여세요.');
        if(!confirm('중계 PC를 교체했나요? 이 기기의 '+current.version+'판은 그대로 둡니다. 새 PC에 판 번호와 수신 키를 보내 다시 신청합니다. 품번과 바코드는 보내지 않습니다.'))return;
        const before=JSON.stringify(S),file=await request({},false,current.version);
        if(!live())return;
        if(before!==JSON.stringify(S))no('자료가 바뀌었습니다. 확인하고 다시 보내세요.');
        await shareOrSave([file],'교체한 PC에 목록 다시 신청');
      });
      bind('#l-order',()=>{
        const rows=current.orders;
        view.innerHTML='<div class="box" style="overflow-wrap:anywhere">'+rows.slice(0,11).map(r=>r.map(esc).join(' · ')).join('<br>')+'</div>'+
          (packs.has('orders')?'<button class="btn" id="l-open">전체를 지시서 대조에서 확인</button>':'<p class="note">처음 열 줄입니다. 전체를 넣으려면 지시서 대조를 켜세요.</p>');
        bind('#l-open',()=>{
          if(!packs.has('orders'))no('지시서 대조를 켜세요.');
          sh.close();hook('press',null,'orders');
          $('.sheet.open #o-add')?.click();
          const box=$('.sheet.open #o-text'),button=$('.sheet.open #o-read');
          if(!box||!button)return toast('지시서 가져오기 화면을 확인하세요.');
          // 붙여넣기에서 큰따옴표가 셀의 시작이나 끝으로 해석되지 않게 한다.
          const cell=v=>v.includes('"')?'"'+v.replaceAll('"','""')+'"':v;
          box.value=rows.map(r=>r.map(cell).join('\t')).join('\n');button.click();
        });
      });
      bind('#l-read',async()=>{
        view.replaceChildren();
        const [file]=await askFile('.txt,text/plain');
        if(!file||!live())return;
        const before=JSON.stringify(S),data=await receive(file,relay);
        if(!live())return;
        if(JSON.stringify(S)!==before)no('자료가 바뀌었습니다. 파일을 다시 여세요.');
        const p=plan(data,read());
        const lines=a=>a.slice(0,15).map(esc).join('<br>')+(a.length>15?'<br>외 '+(a.length-15)+'건':'');
        view.innerHTML='<h3>'+data.version+'판 · '+esc(data.date)+'</h3><div class="box" style="overflow-wrap:anywhere">'+lines(p.stats)+
          (data.orders.length?'<br>지시서 '+(data.orders.length-1)+'줄':'')+'</div>'+
          (p.changes.length?'<details style="overflow-wrap:anywhere"><summary>바뀌는 내용</summary>'+lines(p.changes)+'</details>':'')+
          '<p class="note">빠진 품목은 쓰지 않음으로 남깁니다. 아직 완료하지 않은 자료가 쓰는 항목은 그대로 둡니다. 목록에서 빠진 거래처와 창고도 그런 자료가 쓰는 것만 남깁니다.</p>'+
          (p.kept.length?'<p style="overflow-wrap:anywhere">남길 항목 '+lines(p.kept)+'</p>':'')+
          (p.warnings.length?'<p class="w" style="overflow-wrap:anywhere">완료하지 않은 자료의 번호·단위·LOT 변경 '+p.warnings.length+'건<br>'+p.warnings.map(esc).join('<br>')+'</p>':'')+
          '<div class="btns"><button id="l-apply" class="btn primary">이 판 받기</button></div>';
        bind('#l-apply',async()=>{
          if(p.warnings.length&&!confirm('보내지 않은 자료의 번호·단위·LOT가 달라집니다. 수량은 그대로입니다. '+p.warnings.length+'건\n'+some3(p.warnings)+'\n이대로 받을까요?'))return;
          if(!await api.catalog(before,p.patch,p.value,live))no('자료가 바뀌었거나 저장하지 못했습니다. 다시 열어 확인하세요.');
          source=relay;off=new Set(p.value.off);
          if(live()){sh.close();render();show();toast('목록을 적용했습니다. ‘적용 확인 보내기’를 누르세요.');}
        });
      });
    });
  }
  return {
    more:label,press:show,
    itemNote:id=>stopped(id)?' · 쓰지 않음':'',
    beforeSave:r=>stopped(r.itemId)?'목록에서 쓰지 않음으로 표시된 품목입니다.':''
  };
};
