// {"name":"외장 스캐너","description":"블루투스 스캐너와 산업용 단말기의 글쇠 속도와 끝 문자를 맞춥니다.","roles":["물류","생산"],"needs":[]}
const sampleText='ABC12345';
function sampleLabel(){
  // Code 39의 좁은 막대와 공백은 한 칸, 넓은 것은 두 칸이다.
  const widths=['121121211','211112112','112112112','212112111','211211112','112211112','212211111','111221112','211221111','121121211'];
  let x=12, bars='';
  for(const pattern of widths){
    for(const [i,w] of [...pattern].entries()){
      if(i%2===0)bars+='<rect x="'+x+'" width="'+w+'" height="38"/>';
      x+=Number(w);
    }
    x++;
  }
  return '<svg id="scan-sample" role="img" aria-label="시험 바코드 '+sampleText+'" style="display:block;width:100%;background:white" viewBox="0 -5 '+(x+11)+' 48"><g fill="black">'+bars+'</g></svg>';
}

const keys={};
function assign(chars,values){
  [...chars].forEach((c,i)=>keys[c]=values.split(' ')[i]);
}
assign('ㄱㄲㄳㄴㄵㄶㄷㄸㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅃㅄㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ','R R RT S SW SG E E F FR FA FQ FT FX FV FG A Q Q QT T T D W W C Z X V G');
assign('ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ','K O I O J P U P H HK HO HL Y N NJ NP NL B M ML L');
const first='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',middle='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',last=' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
function latin(s){
  return [...s.normalize('NFC')].map(c=>{
    const n=c.charCodeAt(0)-44032;
    if(n>=0 && n<11172)return keys[first[Math.floor(n/588)]]+keys[middle[Math.floor(n/28)%21]]+(keys[last[n%28]]||'');
    return keys[c]||c;
  }).join('');
}
const gs='\x1d';
function separate(code,custom){
  if(!/^(?:\][a-z]\d)?(?:01|02)\d{14}/i.test(code))return code;
  const clean=code.replace(/<GS>|\[GS\]|\\x1d|\\u001d|\^\]|␝/gi,gs);
  return custom ? clean.split(custom).join(gs) : clean;
}
const ends={Enter:'Enter',Tab:'Tab',idle:'끝 글자 없음'};
const safe=s=>typeof s==='string'&&s.length<=16&&!/[\x00-\x1f\x7f]/.test(s);
function valid(p){
  return p && safe(p.prefix)&&safe(p.suffix)&&['','|','~'].includes(p.sep)&&
    typeof p.end==='string'&&Object.hasOwn(ends,p.end)&&Number.isFinite(p.limit)&&p.limit>=14&&p.limit<=45;
}
const desc=p=>(p.prefix?'앞 '+p.prefix+' · ':'')+(p.suffix?'뒤 '+p.suffix+' · ':'')+ends[p.end]+' · '+p.limit+'ms';
function typing(){
  let el=document.activeElement;
  while(el?.shadowRoot?.activeElement)el=el.shadowRoot.activeElement;
  return el?.isContentEditable || el?.closest('input,textarea,select,[role="textbox"],[role="searchbox"],[role="combobox"],[role="spinbutton"]');
}
export default api=>{
  const saved=api.read()?.profiles;
  let profiles=[0,1].map(i=>valid(saved?.[i])?saved[i]:null);
  let tuning=null,candidate,working=false,wake,timer,buffer='',physical=false,prev=0,peak=0,composing=false,draft='',pendingEnd,discard=false,processKey=false;
  const reset=()=>{
    clearTimeout(timer);buffer=draft='';prev=peak=0;physical=composing=discard=processKey=false;pendingEnd=null;
  };
  function setup(){
    if(tuning)return;
    reset();candidate=null;
    tuning=openSheet('스캐너 맞추기',(b,sh)=>{
      b.innerHTML=`<p class="note">연결한 스캐너로 아래 바코드를 한 번 찍어 주세요.</p>
        ${sampleLabel()}<p style="text-align:center;letter-spacing:3px">${sampleText}</p>
        <p id="scan-note" class="box" role="status" style="overflow-wrap:anywhere">찍기를 기다립니다</p>
        <label class="f">기기<select id="scan-slot">${profiles.map((p,i)=>'<option value="'+i+'">'+(i+1)+'번 · '+(p?esc(desc(p)):'비어 있음')+'</option>').join('')}</select></label>
        <label class="f">GS1 구분 문자<select id="scan-sep"><option value="">기본 · GS, &lt;GS&gt;, [GS], ^]</option><option>|</option><option>~</option></select></label>
        <button class="btn primary" id="scan-keep" disabled style="width:100%">이대로 맞추기</button>
        <button class="btn" id="scan-forget" style="margin-top:8px;width:100%">이 기기 설정 지우기</button>
        <p class="note">두 기기는 앞이나 뒤 글자를 다르게 정하세요. 끝 글자가 없으면 한 번 찍고 잠시 띄우세요. 입력 칸을 벗어난 뒤 찍으세요.</p>`;
      const slot=$('#scan-slot',b),sep=$('#scan-sep',b),btn=$('#scan-keep',b),note=$('#scan-note',b);
      const forget=$('#scan-forget',b);
      slot.onchange=()=>{sep.value=profiles[slot.value]?.sep||'';forget.hidden=!profiles[slot.value];slot.blur();};
      sep.onchange=()=>sep.blur();slot.onchange();
      const store=api.guard(async remove=>{
        if(!sh.el.classList.contains('open') || slot.disabled)return;
        if(remove){
          if(!profiles[slot.value] || !confirm((+slot.value+1)+'번 스캐너 설정만 지울까요?'))return;
        }else if(!candidate || btn.disabled)return;
        const next=[...profiles];
        next[slot.value]=remove?null:{...candidate,sep:sep.value};
        if(!remove && !valid(next[slot.value]))return;
        const [a,z]=next;
        if(a && z && a.end===z.end && a.prefix===z.prefix && a.suffix===z.suffix){
          note.textContent='두 기기를 구분하려면 앞이나 뒤 글자 또는 끝 문자를 바꾸세요.';return;
        }
        btn.disabled=forget.disabled=slot.disabled=true;
        if(!await api.save({profiles:next})){
          btn.disabled=!candidate;forget.disabled=slot.disabled=false;note.textContent='스캐너 설정을 저장하지 못했습니다. 설정을 확인하고 다시 시도하세요.';return;
        }
        if(!api.active())return;
        profiles=next;sh.close();render();toast(remove?'스캐너 설정을 지웠습니다':'스캐너 설정을 저장했습니다');
      });
      btn.onclick=()=>store(false);
      forget.onclick=()=>store(true);
    },()=>{reset();candidate=null;tuning=null;});
  }
  function calibrate(text,end,slowest){
    const raw=text.includes(sampleText)?text:latin(text),pos=raw.toUpperCase().indexOf(sampleText);
    const p={prefix:raw.slice(0,pos),suffix:raw.slice(pos+sampleText.length),end,sep:'',limit:Math.min(45,Math.max(14,Math.ceil(slowest*1.6+4)))};
    candidate=pos>=0 && raw.toUpperCase().lastIndexOf(sampleText)===pos && valid(p) && slowest<=45 ? p : null;
    $('#scan-note',tuning.body).textContent=candidate?desc(p)+' · 맞으면 아래에서 저장하세요.':'시험 바코드가 다르거나 느립니다. 다시 찍어 주세요.';
    $('#scan-keep',tuning.body).disabled=!candidate;
    beep(!!candidate);
  }

  function choose(values){
    return new Promise(resolve=>{
      openSheet('읽은 코드 확인',(b,sh)=>{
        b.innerHTML='<p class="note">라벨과 같은 글자를 골라 주세요. 다르면 닫고 다시 찍으세요.</p>'+values.map((v,i)=>
          '<button class="row" data-read="'+i+'"><b style="overflow-wrap:anywhere">'+esc(v.split(gs).join('〈GS〉'))+'</b></button>').join('');
        $$('[data-read]',b).forEach(btn=>btn.onclick=api.guard(()=>{resolve(values[btn.dataset.read]);sh.close();}));
      },()=>resolve(null));
    });
  }
  const queue=[];
  const drain=api.guard(async()=>{
    if(working)return;
    clearTimeout(wake);working=true;
    try{
      while(queue.length){
        if(!api.active())return;
        const job=queue[0], c=camTop();
        if(document.hidden || typing() || layers.length && (!c || topLayer()!==c.layer || c!==job.cam)){
          wake=setTimeout(drain,90);return;
        }
        queue.shift();
        if(job.cam && job.cam!==c && !job.cam.collect){beep(false);toast('촬영 창을 닫아 이번 바코드는 넣지 않았습니다. 창을 다시 열고 찍으세요.');continue;}
        const code=job.options.length===1 ? job.options[0] : await choose(job.options);
        if(!code || !api.active() || job.check && !job.check())continue;
        const same=c && c===camTop() && topLayer()===c.layer;
        const header=/^(FCP1|FCR1)\./.exec(code)?.[1];
        if(header && (!same || c.purpose!==header)){beep(false);toast('등록 또는 결과 받기에서 찍어 주세요.');}
        else if(same)await c.onCode(code,[]);
        else await beginScan(job.task,code,[]);
      }
    }finally{working=false;}
  });
  function submit(values){
    const options=new Set();
    for(const raw of values){
      const translated=latin(raw);
      if(raw===translated){options.add(raw);continue;}
      const a=resolveCode(S.items,raw),b=resolveCode(S.items,translated);
      if(a.item || !b.item || b.lot)options.add(raw);
      if(b.item || !a.item)options.add(translated);
    }
    if(queue.length>=2048){beep(false);toast('대기 목록이 차서 이번 바코드는 넣지 않았습니다. 저장한 뒤 다시 찍으세요.',4500);return;}
    const cam=camTop(),task=cam?.collect||S.last;
    queue.push({task,options:[...options],cam,check:cam&&!cam.collect?null:scanCheck(task)});
    if(layers.length && topLayer()!==cam?.layer){
      beep();toast('바코드 대기 '+queue.length+'건 · 이 창을 마친 뒤 확인하세요');
    }
    drain();
  }

  function finish(end){
    const text=buffer,slowest=peak;
    reset();
    if(tuning && text){calibrate(text,end,slowest);return 'take';}
    if(text.length<3)return;
    const values=[];
    for(const p of profiles){
      if(!p || p.end!==end || slowest>p.limit)continue;
      const edge=(tag,front)=>{
        for(let i=0;i<=tag.length && i<=text.length;i++){
          const part=front?text.slice(0,i):text.slice(text.length-i);
          if(part===tag || latin(part)===tag)return i;
        }
        return -1;
      };
      const left=edge(p.prefix,true),right=edge(p.suffix,false);
      if(left<0 || right<0)continue;
      const body=text.slice(left,text.length-right);
      if(body.length>=3)values.push(separate(body,p.sep));
    }
    if(!values.length){
      if(slowest>(profiles.some(Boolean)?Math.max(...profiles.map(p=>p?.limit||0)):45))return;
      if(!profiles.some(Boolean))toast('먼저 설정에서 스캐너를 맞춰 주세요.');
      else {beep(false);toast('설정과 다릅니다. 끝 문자와 속도를 확인하세요.');}
      return 'take';
    }
    submit(values);
    return 'take';
  }

  function keyboard(e){
    if(e.type==='reset'){reset();return;}
    const idle=tuning ? 100 : Math.max(55,...profiles.map(p=>(p?.limit||0)*2+8));
    const interrupt=()=>{
      const partial=composing || (buffer && e.time-prev<=idle);
      reset();
      if(partial){
        discard='skip';prev=e.time;
        if(tuning)calibrate('','idle',0);
      }
    };
    // 잘린 라벨의 뒤쪽이 다른 품번과 같을 수 있다.
    if(discard){
      if(e.time-prev>idle)reset();
      else{
        prev=e.time;
        if(e.key==='Enter'||e.key==='Tab'){const skip=discard==='skip';reset();return skip?undefined:'take';}
        return;
      }
    }
    if(processKey && e.time-prev>idle)reset();
    if(e.repeat || e.meta || e.alt)return interrupt();
    if(buffer && !composing && e.time-prev>idle){
      if(tuning || profiles.some(p=>p?.end==='idle'))finish('idle');
      else reset();
    }
    const timeout=api.guard(()=>{
      if(composing)return;
      if(tuning || profiles.some(p=>p?.end==='idle'))finish('idle');
      else reset();
    });
    const drop=message=>{
      reset();discard=true;prev=e.time;
      if(tuning)calibrate('','idle',0);else beep(false);
      toast(message+' 다시 찍어 주세요.');
    };
    const add=value=>{
      if(!value)return;
      if(buffer)peak=Math.max(peak,e.time-prev);
      prev=e.time;
      buffer+=value;
      if(buffer.length>4096)return drop('너무 긴 코드입니다.');
      clearTimeout(timer);
      timer=setTimeout(timeout,idle);
    };
    if(processKey){
      processKey=false;
      if(!e.type.startsWith('composition')){
        drop('읽지 못한 글자가 있어 넣지 않았습니다.');
        if(e.key==='Enter'||e.key==='Tab'){reset();return 'take';}
        return;
      }
    }
    if(composing || e.type==='compositionstart' || e.type==='compositionupdate'){
      if(composing || buffer)peak=Math.max(peak,e.time-prev);
      prev=e.time;
    }
    // 어떤 단말기는 조합 시작 직전에 물리 키도 한 번 알린다.
    if(physical && e.type.startsWith('composition'))buffer=buffer.slice(0,-1);
    physical=false;
    if(e.type==='compositionstart' || e.type==='compositionupdate'){
      composing=true;draft=e.data||'';clearTimeout(timer);return;
    }
    if(e.type==='compositionend'){
      if(e.data==='')return interrupt();
      composing=false;add(e.data??draft);draft='';
      if(pendingEnd)return finish(pendingEnd);
      return;
    }
    if(e.key==='Shift'||e.key==='Control'||e.key==='CapsLock')return;
    if(e.ctrl && e.key!==']' && e.code!=='BracketRight')return interrupt();
    if(e.key==='Enter'||e.key==='Tab'){
      if(composing){pendingEnd=e.key;return tuning || profiles.some(p=>p && peak<=p.limit)?'take':undefined;}
      if(buffer)peak=Math.max(peak,e.time-prev);
      return finish(e.key);
    }
    if(composing)return;
    if(e.ctrl || e.key===gs){add(gs);return 'take';}
    if(e.key==='Process' || e.key==='Unidentified'){
      if(/^(Key[A-Z]|(?:Digit|Numpad)[0-9])$/.test(e.code)){add(e.code.slice(-1));physical=true;}
      else if(e.code==='Minus'||e.code==='NumpadSubtract'){add('-');physical=true;}
      else if(e.key==='Process'){
        if(buffer)peak=Math.max(peak,e.time-prev);
        processKey=true;prev=e.time;clearTimeout(timer);timer=setTimeout(reset,idle);
      }
      else if(e.key==='Unidentified'&&!e.composing)return drop('읽지 못한 글자가 있어 넣지 않았습니다.');
      return;
    }
    if(e.composing)return;
    if(e.key?.length!==1)return interrupt();
    const space=e.key===' ' && buffer.length>=2 && (tuning || profiles.some(p=>p && Math.max(peak,e.time-prev)<=p.limit));
    add(e.key);
    if(space)return 'take';
  }
  return {
    start(){if(!profiles.some(Boolean))setTimeout(api.guard(setup),60);},
    more:()=>'<button data-act="extra" data-k="scanner">스캐너 맞추기<span>'+profiles.filter(Boolean).length+'대 ›</span></button>',
    press:setup,keyboard
  };
};
