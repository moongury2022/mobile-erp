// {"name":"작업 조건 고정","description":"작업을 바꾸거나 자정이 될 때까지 조건 수정을 막습니다.","roles":["생산","물류"],"needs":[]}
export default api => {
  let held;
  const fixed = task => headReady(task) && held === activeHead;
  return {
    headLabel({task}) { return fixed(task) ? '고정 중' : ''; },
    headForm({task, b, sh, next, commit}) {
      const btn = $('#h-ok', b), note = document.createElement('p');
      note.className = 'note';
      btn.parentElement.before(note);
      if (fixed(task)) {
        note.className = 'warnbox';
        note.textContent = '고정 중 · 이 창에서 실수로 바꾸지 않도록 막았습니다.';
        $$('[data-h],[data-hscan]', b).forEach(x => x.disabled = true);
        btn.id = 'h-unlock';
        btn.textContent = '고정 풀기';
        btn.onclick = api.guard(() => {
          if (fixed(task) && !confirm('이 작업의 조건 고정을 풀까요? 이미 모은 자료는 그대로 둡니다.')) return;
          held = null;
          camHeadText();
          sh.draw();
        });
      } else {
        note.textContent = '고정하면 작업을 바꾸거나 자정이 될 때까지 조건을 고칠 수 없습니다.';
        btn.insertAdjacentHTML('beforebegin','<button class="btn" id="h-lock">고정하고 '+(next?'시작':'저장')+'</button>');
        $('#h-lock',b).onclick = api.guard(() => commit(() => { held = activeHead; }));
      }
    }
  };
};
