// {"name":"현장 준비","description":"카메라와 남은 공간, 인터넷 없이 쓸 파일을 확인합니다.","roles":["물류","생산","관리자"],"needs":[]}
async function checkFieldFiles(box) {
  const ticket = box.ticket = {};
  const worker = navigator.serviceWorker?.controller;
  const screen = $('#field-screen', box), bar = $('#field-bar', box), photo = $('#field-photo', box);
  const selected = $('#field-packs', box);
  const unknown = '미확인 · 인터넷에 연결하고 앱을 다시 여세요.';
  try {
    if (!worker || !window.caches) throw Error();
    const { app, libs, files, packs:list } = await fieldManifest(worker);
    if (app!=='merp-app-'+BUILD) throw Error();
    const show = async (el, cache, list, tip) => {
      try {
        const text = await cachedFiles(cache, list);
        if (box.ticket === ticket) el.textContent = text === '파일 확인됨' ? text : text + ' · ' + tip;
        return text === '파일 확인됨';
      } catch (e) { if (box.ticket === ticket) el.textContent = unknown; }
    };
    const checkPacks = async () => {
      const keys = await (await caches.open(app)).keys(), checks = [];
      for (const id of packs.keys()) {
        const spec = list[id];
        if (!spec?.js) throw Error();
        for (const ext of spec.css ? ['js','css'] : ['js']) {
          const url = new URL('./features/'+id+'.'+ext,location.href).href;
          // 처음 골랐을 때는 주소 뒤에 고유 번호가 붙는다.
          checks.push([keys.find(k=>k.url.split('?')[0]===url) || url,spec[ext].slice(7)]);
        }
      }
      return show(selected, app, checks, '연결한 뒤 앱을 다시 여세요.');
    };
    const tip = '아래에서 미리 받으세요.';
    const [, barSaved, photoSaved] = await Promise.all([
      show(screen, app, Object.entries(files).map(([f, h]) => ['./' + f, h.slice(7)]), '연결한 뒤 앱을 다시 여세요.'),
      show(bar, libs, [LIB.bar, LIB.barW], tip),
      show(photo, libs, photoLibs(), tip),
      checkPacks()
    ]);
    if (worker !== navigator.serviceWorker.controller) throw Error();
    return box.ticket === ticket && barSaved && photoSaved;
  } catch (e) { if (box.ticket === ticket) selected.textContent = screen.textContent = bar.textContent = photo.textContent = unknown; }
}

function fieldStatus() {
  return `<h3>현장 준비</h3><div id="field-check" class="box">
    <p><b>카메라</b> <span id="field-camera" role="status">${navigator.mediaDevices?.getUserMedia ? '미확인 · 아래에서 열어 보세요.' : '쓸 수 없음 · Chrome에서 보안 연결로 여세요.'}</span></p>
    ${navigator.mediaDevices?.getUserMedia ? '<button class="btn" data-act="extra" data-k="readiness">카메라 열어 확인</button>' : ''}
    <p style="margin-top:12px"><b>저장 공간</b> <span id="field-space" role="status">확인 중…</span></p>
    <div id="field-files" role="status">
      <p><b>인터넷 없이 열기</b> <span id="field-screen">확인 중…</span></p>
      <p><b>켠 기능</b> <span id="field-packs">확인 중…</span></p>
      <p><b>바코드 인식</b> <span id="field-bar">확인 중…</span></p>
      <p><b>사진 인식</b> <span id="field-photo">확인 중…</span></p>
    </div>
    <p>파일이 있어도 작동하지 않을 수 있습니다. 인터넷을 끄고 앱을 다시 열어 실제로 찍어 보세요.</p>
  </div>`;
}
let tryingCamera = false;
async function tryCamera() {
  const out = $('#field-camera');
  if (!out || tryingCamera) return;
  tryingCamera = true;
  out.textContent = '확인 중… 권한 창에서 선택하세요.';
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' } } });
    out.textContent = stream.getTracks().some(t => t.kind === 'video' && t.readyState === 'live')
      ? '열림 · 바로 껐습니다. 실제 라벨도 찍어 보세요.' : '영상 없음 · 다른 카메라 앱을 닫고 다시 확인하세요.';
  } catch (e) {
    out.textContent = e.name === 'NotAllowedError' ? '권한 거부 또는 취소 · Chrome 사이트 설정에서 카메라를 허용하세요.'
      : e.name === 'AbortError' ? '확인 취소 · 다시 눌러 보세요.' : '열 수 없음 · 다른 카메라 앱을 닫고 다시 확인하세요.';
  } finally {
    tryingCamera = false;
    stream?.getTracks().forEach(t => t.stop());
  }
}
async function checkSpace(out) {
  try {
    if (nearFull()) { out.textContent = '저장 공간 부족 · 입력 완료 자료를 대조하고 정리하세요.'; return; }
    const { quota, usage } = await navigator.storage.estimate();
    if (!Number.isFinite(quota) || !Number.isFinite(usage)) throw Error();
    const mb = Math.max(0, Math.floor((quota - usage) / 1024 / 1024));
    out.textContent = mb < 18 ? '여유 공간 부족 · 기기 공간을 확보하고 다시 확인하세요.' : `약 ${mb}MB 남음 · 실제 저장 한도는 다를 수 있습니다.`;
  } catch (e) {
    out.textContent = '미확인 · 휴대폰 설정에서 남은 공간을 확인하세요.';
  }
}

export default () => ({
  settings:fieldStatus,
  press:tryCamera,
  settingsForm(){
    const box=$('#field-files'), space=$('#field-space');
    if (box) checkFieldFiles(box);
    if (space) checkSpace(space);
  },
  preparedForm({wait}){
    const box=$('#field-files');
    if(box) wait(checkFieldFiles(box));
  }
});
