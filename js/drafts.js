function initDrafts(){
  const key = 'log-library-drafts-v1';
  const setting = 'log-library-autosave';
  const toggle = $('autoSave');
  const status = $('draftStatus');
  const list = $('draftList');
  const initial = JSON.stringify(snapshot());
  let baseline = initial;
  let timer;
  let restoring = false;

  function read(){
    const rows = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(rows) || !rows.every(row => isPreset(row?.data) && row.data.fields && Number.isFinite(row.time))){
      throw new Error('Invalid drafts');
    }
    return rows;
  }

  function show(rows){
    list.replaceChildren();
    if (!rows.length) return;
    list.append('이어서 작성하시겠어요?');
    for (const row of rows){
      const {fields, type, theme} = row.data;
      const body = fields['f-body'] || '';
      const item = document.createElement('section');
      const title = document.createElement('strong');
      title.textContent = fields[type === 'E' ? 'f-ctitle' : 'f-title'] || '제목 없음';
      const preview = document.createElement('pre');
      preview.hidden = true;
      preview.textContent = body || '본문 없음';
      item.append(title, new Date(row.time).toLocaleString('ko-KR') + ' · ' + body.length + '자 · ' + theme, document.createElement('br'));

      function action(label, handler){
        const button = document.createElement('button');
        button.textContent = label;
        button.onclick = handler;
        item.append(button);
        return button;
      }
      action('이어서 작성', ()=>{
        const current = JSON.stringify(snapshot());
        if (current !== initial && current !== JSON.stringify(row.data) &&
            !confirm('현재 편집 내용을 선택한 임시 저장본으로 바꿀까요?')) return;
        clearTimeout(timer);
        timer = null;
        restoring = true;
        try{
          restore(row.data);
          baseline = JSON.stringify(snapshot());
          $('drafts').open = false;
          status.textContent = toggle.checked ? '복구됨' : '자동 저장 꺼짐';
        } finally {
          restoring = false;
        }
      });
      const view = action('미리보기', ()=>{
        preview.hidden = !preview.hidden;
        view.textContent = preview.hidden ? '미리보기' : '접기';
      });
      action('삭제', ()=>{
        if (!confirm('이 임시 저장본을 삭제할까요?')) return;
        try{
          const remaining = read().filter(r=>r.time !== row.time);
          localStorage.setItem(key, JSON.stringify(remaining));
          show(remaining);
          if (!timer) status.textContent = toggle.checked ? '자동 저장 켜짐' : '자동 저장 꺼짐';
        }catch{ status.textContent = '삭제 실패'; }
      });
      item.append(preview);
      list.append(item);
    }
  }

  function flush(){
    if (!timer) return;
    clearTimeout(timer);
    timer = null;
    try{
      if (!toggle.checked || localStorage.getItem(setting) === 'off') return;
      const data = snapshot();
      const value = JSON.stringify(data);
      if (value === baseline){
        status.textContent = '자동 저장 켜짐';
        return;
      }
      const previous = read().filter(r=>JSON.stringify(r.data) !== value);
      const rows = [{time:Date.now(), data}, ...previous.slice(0,2)];
      localStorage.setItem(key, JSON.stringify(rows));
      baseline = value;
      status.textContent = '✓ 자동 저장됨';
      show(rows);
    }catch{ status.textContent = '저장 실패 · 브라우저 저장 공간을 확인하세요'; }
  }

  function schedule(){
    if (restoring || !toggle.checked) return;
    clearTimeout(timer);
    status.textContent = '저장 대기 중';
    timer = setTimeout(flush, 2000);
  }

  function refresh(){
    try{
      toggle.checked = localStorage.getItem(setting) !== 'off';
      if (!toggle.checked){
        clearTimeout(timer);
        timer = null;
      }
      if (!timer) status.textContent = toggle.checked ? '자동 저장 켜짐' : '자동 저장 꺼짐';
      show(read());
    }catch{ status.textContent = '임시 저장소를 읽을 수 없습니다'; }
  }
  toggle.onchange = ()=>{
    try{
      localStorage.setItem(setting, toggle.checked ? 'on' : 'off');
      refresh();
      if (toggle.checked && JSON.stringify(snapshot()) !== baseline) schedule();
    }catch{
      clearTimeout(timer);
      timer = null;
      toggle.checked = false;
      status.textContent = '설정 저장 실패 · 이 탭에서 자동 저장 꺼짐';
    }
  };
  window.addEventListener('storage', e=>{
    if (!e.key || e.key === key || e.key === setting) refresh();
  });
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', ()=>{
    if (document.hidden) flush();
  });
  refresh();
  $('drafts').open = toggle.checked && !!list.childElementCount;
  return {schedule};
}
