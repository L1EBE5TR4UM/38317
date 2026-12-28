let drafts;
const state = {
  type:'A',
  theme:'Default',
  themeVars: {...THEMES.Default},
};

/* ---------- TAB / TYPE ---------- */
$('tabs').addEventListener('click', (e)=>{
  const b = e.target.closest('button'); if(!b) return;
  for (const btn of $('tabs').children) btn.classList.toggle('active', btn===b);
  const tab = b.dataset.tab;
  document.querySelectorAll('[data-pane]').forEach(p=>{
    p.style.display = (p.dataset.pane===tab) ? '' : 'none';
  });
  if (tab==='styles') updatePhotoThemes();
});
/* TYPE 선택 (접이식): #typeBtn을 누르면 툴바 아래 #typeToggle 목록이 펼쳐지고, 고르면 접힘 */
function syncTypeUI(){
  $('typeToggle').querySelectorAll('[data-type]').forEach(btn=>{
    const on = btn.dataset.type === state.type;
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-selected', on ? 'true' : 'false');
    if (on){
      $('typeBtnName').textContent = btn.dataset.name || '';
      $('typeBtnUse').textContent = btn.dataset.use ? '· ' + btn.dataset.use : '';
      // 화면에는 TYPE 글자(A·B…) 대신 묶음 이름(LOG/CAST)을 보여 줌. 글자는 프리셋용 내부 구분값
      const grp = btn.closest('.type-list')?.previousElementSibling;
      $('typeBtnGroup').textContent = grp ? grp.textContent.trim() : 'TYPE';
    }
  });
  document.body.setAttribute('data-type', state.type);
}
function setTypeMenu(open){
  $('typeToggle').hidden = !open;
  $('typeBtn').setAttribute('aria-expanded', open ? 'true' : 'false');
}
$('typeBtn').addEventListener('click', ()=> setTypeMenu($('typeToggle').hidden));
$('typeToggle').addEventListener('click', (e)=>{
  const b = e.target.closest('[data-type]'); if(!b) return;
  state.type = b.dataset.type;
  syncTypeUI();
  setTypeMenu(false);
  $('typeBtn').focus();
  render();
});

/* ---------- THEMES UI ----------
   현재 테마 줄(미니 카드 + 이름 + ‹ ›) 아래에
   왼쪽 분류 메뉴(전체 / ★ 즐겨찾기 / 분위기 묶음)와 오른쪽 검색 + 아이콘 목록.
   즐겨찾기는 이 브라우저의 localStorage에만 저장된다. */
const FAV_KEY = 'log-library-theme-favs';
let themeFavs = new Set();
try{ themeFavs = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]').map(n => THEME_RENAMED[n] || n)); }catch(e){}
function saveThemeFavs(){ try{ localStorage.setItem(FAV_KEY, JSON.stringify([...themeFavs])); }catch(e){} }

const themeIndex = indexThemes(THEMES);
const recentThemes = [];
const swatches = [
  ['빨강','#db6259'],['주황','#ec954f'],['노랑','#e6c552'],
  ['초록','#84b77c'],['청록','#52bcb6'],['파랑','#6899e0'],
  ['보라','#ac88da'],['분홍','#ed90b9'],['무채색','#aea9a6']
];
const tpDefaults = { filter:'전체', q:'', hue:-1, soft:false };
const tp = { open:true, ...tpDefaults };
const TP_FILTERS = ['전체','★','최근', ...THEME_GROUPS];
const themePicker = $('themePicker');
themePicker.innerHTML = `
  <div class="tp-now">
    <span data-tp-icon></span>
    <button type="button" class="tp-name" data-tp-act="toggle"><b></b><small></small></button>
    <div class="tp-arrows">
      <button type="button" class="tp-arrow" data-tp-act="prev" aria-label="이전 테마">&#8249;</button>
      <button type="button" class="tp-arrow" data-tp-act="next" aria-label="다음 테마">&#8250;</button>
    </div>
  </div>
  <div id="tp-similar">
    <button type="button" id="tp-expand" aria-expanded="false" aria-controls="tp-picks">사진에 어울리는 테마 보기</button>
    <div id="tp-picks" role="group" aria-label="사진에 어울리는 테마" hidden></div>
    <div id="tp-photo-info" hidden>
      <span id="tp-photo-status" role="status"></span>
      <input id="tp-photo-file" type="file" accept="image/*" aria-label="추천용 사진 선택" hidden>
    </div>
  </div>
  <div class="tp-body">
    <div class="tp-side" data-tp-tabs></div>
    <div class="tp-main">
      <div class="tp-search-row">
        <input type="search" class="tp-search" id="tp-search" aria-label="테마 이름 검색" placeholder="이름 검색" autocomplete="off" />
        <button type="button" class="tp-more" data-tp-more aria-haspopup="menu" aria-expanded="false" aria-label="즐겨찾기 백업 메뉴" hidden>&#8943;</button>
        <div class="tp-menu" data-tp-menu role="menu" hidden>
          <button type="button" role="menuitem" data-fav-act="export">즐겨찾기 JSON 내보내기</button>
          <button type="button" role="menuitem" data-fav-act="import">즐겨찾기 JSON 가져오기</button>
          <hr>
          <button type="button" role="menuitem" data-fav-act="copy">즐겨찾기 코드로 복사</button>
          <button type="button" role="menuitem" data-fav-act="paste">즐겨찾기 코드 붙여넣기</button>
          <hr>
          <button type="button" role="menuitem" data-fav-act="clear">즐겨찾기 모두 지우기</button>
        </div>
      </div>
      <div class="tp-hues" role="group" aria-label="대표 색상">
        ${swatches.map(([label,color],i) => `<button type="button" data-hue="${i}" aria-label="${label}" title="${label}" style="--swatch:${color}"></button>`).join('')}
      </div>
      <div class="tp-tools">
        <select id="tp-paper" aria-label="본문 배경">
          <option value="">본문 배경 전체</option><option value="white">흰색</option>
          <option value="light">밝은색</option><option value="dark">어두운색</option>
        </select>
        <button type="button" id="tp-soft" data-tp-act="soft">저채도</button>
      </div>
      <div class="tp-tools tp-results">
        <span id="tp-count" role="status"></span>
        <button type="button" data-tp-act="reset">초기화</button>
        <button type="button" id="tp-random" data-tp-act="random">랜덤 선택</button>
      </div>
      <div class="tp-list" data-tp-list role="listbox" aria-label="테마 목록"></div>
    </div>
  </div>`;

function themeMini(t, big){
  return `<span class="tp-m${big?' lg':''}" aria-hidden="true" style="background:${t.outerBg}">`
    + `<span class="tp-l" style="background:${t.hl}"></span>`
    + `<span class="tp-l" style="background:${t.text}"></span>`
    + `<span class="tp-l" style="background:${t.hl2 || t.hl}"></span>`
    + `<span class="tp-dot" style="background:${t.accent}"></span></span>`;
}
// 사진이 바뀔 때만 다시 분석한다. 테마 선택과 검색은 추천 순서에 영향을 주지 않는다.
let photoSource;
let photoRequest = 0;
function markPhotoChoice(){
  for (const button of $('tp-picks').children){
    button.setAttribute('aria-pressed',button.dataset.tpTheme===state.theme);
  }
}

async function updatePhotoThemes(file){
  const picks = $('tp-picks');
  if (picks.hidden || !tp.open || themePicker.closest('[data-pane]').style.display==='none') return;
  const src = state.type==='E'
    ? $('f-u-img').value.trim() || $('f-c-img').value.trim()
    : $('f-usehero').checked ? $('f-img').value.trim() : '';
  if (!file && src===photoSource) return;
  photoSource = src;
  const request = ++photoRequest;
  const status = $('tp-photo-status');
  const input = $('tp-photo-file');
  if (!file) input.value = '';
  picks.replaceChildren();
  input.hidden = true;
  if (!file && !src){
    status.textContent = '추천에 사용할 사진을 선택하세요.';
    input.hidden = false;
    return;
  }
  status.textContent = '사진의 색을 분석하고 있습니다.';
  const local = file && URL.createObjectURL(file);
  try{
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = local || src;
    await image.decode();
    if (request!==photoRequest) return;
    const names = photoThemes(image,themeIndex);
    for (const name of names){
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.tpTheme = name;
      const t = THEMES[name];
      const colors = [t.outerBg,t.card,t.hl,t.hl2 || t.hl,t.accent];
      button.innerHTML = '<span class="tp-strip" aria-hidden="true">'
        + colors.map(c => `<span style="background:${c}"></span>`).join('')
        + '</span>' + escapeHtml(name);
      picks.appendChild(button);
    }
    markPhotoChoice();
    status.textContent = file ? '기기에서 선택한 사진 기준' : '';
    input.hidden = !file;
  }catch{
    if (request!==photoRequest) return;
    status.textContent = '사진을 분석할 수 없습니다. 기기에서 사진을 선택하세요.';
    input.hidden = false;
  }finally{
    if (local) URL.revokeObjectURL(local);
  }
}
$('tp-photo-file').addEventListener('change',e=>{
  const file = e.target.files[0];
  if (file) updatePhotoThemes(file);
});
$('tp-expand').addEventListener('click', e=>{
  const picks = $('tp-picks');
  picks.hidden = !picks.hidden;
  $('tp-photo-info').hidden = picks.hidden;
  e.currentTarget.setAttribute('aria-expanded', !picks.hidden);
  e.currentTarget.textContent = picks.hidden ? '사진에 어울리는 테마 보기' : '사진에 어울리는 테마 접기';
  updatePhotoThemes();
});

function tpMatches(name, filter){
  if (filter === '전체') return true;
  if (filter === '★') return themeFavs.has(name);
  if (filter === '최근') return recentThemes.includes(name);
  return THEME_GROUP_OF[name] === filter;
}
function tpVisible(){
  const paper = $('tp-paper').value;
  const names = tp.filter==='최근' ? tp.recent : Object.keys(THEMES);
  const matches = names.filter(name => {
    const t = themeIndex[name];
    return tpMatches(name,tp.filter) && name.toLowerCase().includes(tp.q)
      && (tp.hue<0 || t.hue===tp.hue) && (!tp.soft || t.soft)
      && (!paper || (paper==='dark' ? !t.light : t[paper]));
  });
  return matches;
}
function resetSearch(){
  Object.assign(tp,tpDefaults);
  $('tp-search').value = $('tp-paper').value = '';
}
function refreshResults(){
  repaintChips();
  themePicker.querySelector('[data-tp-list]').scrollTop = 0;
}
function applyTheme(name){
  if (!THEMES[name]) return;
  const previous = recentThemes.indexOf(name);
  if (previous>=0) recentThemes.splice(previous,1);
  recentThemes.unshift(name);
  recentThemes.length = Math.min(18,recentThemes.length);
  state.theme = name;
  state.themeVars = {...THEMES[name]};
  for (const k of THEME_KEYS){
    const el = $('t-'+k); if(el){ el.value = state.themeVars[k]; }
    const lbl = $('t-'+k+'-v'); if(lbl){ lbl.textContent = state.themeVars[k]; }
  }
  repaintChips();
  const selected = themePicker.querySelector('.tp-cell[aria-selected="true"]');
  if (selected && tp.open){
    const box = themePicker.querySelector('[data-tp-list]');
    const row = selected.getBoundingClientRect(), view = box.getBoundingClientRect();
    if (row.top<view.top) box.scrollTop += row.top-view.top;
    if (row.bottom>view.bottom) box.scrollTop += row.bottom-view.bottom;
  }
  render();
}
// 테마 선택 UI 다시 그리기 (프리셋 불러오기 등에서도 호출)
function repaintChips(){
  const cur = THEMES[state.theme] ? state.theme : null;
  const t = cur ? THEMES[cur] : state.themeVars;
  themePicker.querySelector('[data-tp-icon]').innerHTML = themeMini(t, true);
  themePicker.querySelector('.tp-name b').textContent = cur || 'Custom';
  themePicker.querySelector('.tp-name small').textContent = tp.open ? '접기 ▴' : '펼치기 ▾';
  themePicker.querySelector('.tp-name').setAttribute('aria-expanded', tp.open);
  themePicker.querySelector('.tp-body').hidden = !tp.open;
  $('tp-similar').hidden = !tp.open;
  markPhotoChoice();
  updatePhotoThemes();
  // 즐겨찾기 백업 메뉴(⋯)는 ‘★ 즐겨찾기’ 탭에서만 보임
  themePicker.querySelector('[data-tp-more]').hidden = tp.filter !== '★';
  if (tp.filter !== '★') favMenu(false);

  const names = Object.keys(THEMES);
  themePicker.querySelector('[data-tp-tabs]').innerHTML = TP_FILTERS.map(f => {
    const n = names.filter(x => tpMatches(x, f)).length;
    return `<button type="button" class="tp-tab" data-tp-filter="${f}" aria-pressed="${f===tp.filter}">${f==='★'?'★ 즐겨찾기':f}<sup>${n}</sup></button>`;
  }).join('');

  const list = tpVisible();
  themePicker.querySelectorAll('[data-hue]').forEach(btn =>
    btn.setAttribute('aria-pressed',Number(btn.dataset.hue)===tp.hue));
  $('tp-soft').setAttribute('aria-pressed',tp.soft);
  $('tp-count').textContent = (tp.hue<0 ? '' : swatches[tp.hue][0]+' · ')+list.length+'개';
  $('tp-random').disabled = !list.some(n => n!==cur);
  themePicker.querySelectorAll('.tp-arrow').forEach(btn => btn.disabled = !list.length);
  const box = themePicker.querySelector('[data-tp-list]');
  if (!list.length){
    box.innerHTML = `<div class="tp-empty">${tp.filter==='★' && !themeFavs.size
      ? '즐겨찾기한 테마가 없습니다. 이름 옆 ☆를 눌러 추가하세요.'
      : '맞는 테마가 없습니다. 검색 조건을 바꾸거나 초기화하세요.'}</div>`;
    return;
  }
  box.innerHTML = `<div class="tp-grid">${list.map(n => {
    const fav = themeFavs.has(n), esc = escapeHtml(n);
    return `<div class="tp-cell" role="option" data-tp-theme="${esc}" aria-selected="${n===state.theme}" title="${esc}">`
      + themeMini(THEMES[n]) + `<span class="tp-n">${esc}</span>`
      + `<button type="button" class="tp-star" data-tp-star="${esc}" aria-pressed="${fav}" aria-label="${esc} 즐겨찾기">${fav?'★':'☆'}</button></div>`;
  }).join('')}</div>`;
}
function tpStep(d){
  const list = tpVisible();
  if (!list.length) return;
  let i = list.indexOf(state.theme);
  i = i < 0 ? 0 : (i + d + list.length) % list.length;
  applyTheme(list[i]);
}
themePicker.addEventListener('click', e=>{
  if (e.target.closest('[data-tp-more]')){ favMenu(themePicker.querySelector('[data-tp-menu]').hidden); return; }
  const favAct = e.target.closest('[data-fav-act]');
  if (favAct){ favMenu(false); favAction(favAct.dataset.favAct); return; }
  const swatch = e.target.closest('[data-hue]');
  if (swatch){
    const hue = Number(swatch.dataset.hue);
    tp.hue = tp.hue===hue ? -1 : hue;
    refreshResults(); return;
  }
  const act = e.target.closest('[data-tp-act]');
  if (act){
    switch (act.dataset.tpAct){
      case 'toggle': tp.open = !tp.open; repaintChips(); return;
      case 'prev': return tpStep(-1);
      case 'next': return tpStep(1);
      case 'reset': resetSearch(); break;
      case 'soft': tp.soft = !tp.soft; break;
      case 'random': {
        const pool = tpVisible().filter(n => n!==state.theme);
        if (pool.length) applyTheme(pool[Math.floor(Math.random()*pool.length)]);
        return;
      }
    }
    refreshResults(); return;
  }
  const star = e.target.closest('[data-tp-star]');
  if (star){
    const n = star.dataset.tpStar;
    themeFavs.has(n) ? themeFavs.delete(n) : themeFavs.add(n);
    saveThemeFavs(); repaintChips(); return;
  }
  const tab = e.target.closest('[data-tp-filter]');
  if (tab){
    tp.filter = tab.dataset.tpFilter;
    // 탐색 중에는 순서를 유지하고 최근 탭을 다시 열 때 갱신한다.
    if (tp.filter==='최근') tp.recent = recentThemes.slice();
    refreshResults(); return;
  }
  const cell = e.target.closest('[data-tp-theme]');
  if (cell) applyTheme(cell.dataset.tpTheme);
});
$('tp-search').addEventListener('input', e=>{ tp.q = e.target.value.trim().toLowerCase(); refreshResults(); });
$('tp-paper').addEventListener('change', refreshResults);

/* ---------- 즐겨찾기 백업 ----------
   즐겨찾기는 이 브라우저에만 저장되므로, 테마 이름 목록을 JSON 파일이나 복사용 코드로 옮긴다.
   형식: {"app":"log-library","kind":"theme-favs","version":1,"favs":["Peony", …]}
   가져올 때는 지금 목록에 합치고, 예전 이름은 THEME_RENAMED로 바꾸며, 없는 테마는 건너뛴다. */
function favMenu(open){
  const menu = themePicker.querySelector('[data-tp-menu]');
  menu.hidden = !open;
  themePicker.querySelector('[data-tp-more]').setAttribute('aria-expanded', open);
}
document.addEventListener('click', e=>{ if (!e.target.closest('.tp-search-row')) favMenu(false); });
document.addEventListener('keydown', e=>{ if (e.key === 'Escape') favMenu(false); });
function favPayload(){
  return JSON.stringify({ app:'log-library', kind:'theme-favs', version:1, favs:[...themeFavs] });
}
function favMerge(text){
  let data;
  try{ data = JSON.parse(text); }catch(err){ alert('즐겨찾기 코드를 읽지 못했습니다. 내보낸 JSON 내용을 그대로 붙여넣어 주세요.'); return; }
  const list = Array.isArray(data) ? data : (data && Array.isArray(data.favs) ? data.favs : null);
  if (!list){ alert('즐겨찾기 목록이 들어 있지 않은 파일입니다.'); return; }
  let added = 0, skipped = 0;
  list.forEach(raw => {
    const n = THEME_RENAMED[raw] || raw;
    if (!THEMES[n]){ skipped++; return; }
    if (!themeFavs.has(n)){ themeFavs.add(n); added++; }
  });
  saveThemeFavs(); repaintChips();
  alert(`즐겨찾기 ${added}개를 추가했습니다.` + (skipped ? ` (지금 없는 테마 ${skipped}개는 건너뜀)` : ''));
}
function favAction(act){
  if (act === 'export'){
    const blob = new Blob([favPayload()], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'log-library-favorites.json';
    a.style.position = 'fixed'; a.style.left = '-9999px';
    document.body.appendChild(a); a.click();
    setTimeout(()=>{ a.remove(); URL.revokeObjectURL(url); }, 100);
  } else if (act === 'import'){
    const input = document.createElement('input');
    input.type = 'file'; input.accept = '.json,application/json';
    input.addEventListener('change', ()=>{
      const f = input.files && input.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = ev => favMerge(ev.target.result);
      r.readAsText(f);
    });
    input.click();
  } else if (act === 'copy'){
    const text = favPayload();
    navigator.clipboard.writeText(text)
      .then(()=> alert(`즐겨찾기 ${themeFavs.size}개를 코드로 복사했습니다. 다른 기기에서 ‘코드 붙여넣기’로 넣으세요.`))
      .catch(()=> prompt('아래 코드를 복사하세요.', text));
  } else if (act === 'paste'){
    const text = prompt('복사해 둔 즐겨찾기 코드를 붙여넣으세요.');
    if (text) favMerge(text);
  } else if (act === 'clear'){
    if (!themeFavs.size) return;
    if (confirm(`즐겨찾기 ${themeFavs.size}개를 모두 지울까요? 지우기 전에 내보내기로 백업해 두면 되돌릴 수 있습니다.`)){
      themeFavs.clear(); saveThemeFavs(); repaintChips();
    }
  }
}

/* ---------- COLOR PICKERS ---------- */
THEME_KEYS.forEach(k=>{
  const el = $('t-'+k); const lbl = $('t-'+k+'-v');
  if(el){
    el.addEventListener('input', ()=>{
      state.themeVars[k] = el.value;
      if(lbl) lbl.textContent = el.value;
      render();
    });
  }
});

/* ---------- E TYPE(인물 소개) 사진 조정 슬라이더 값 표시 ---------- */
['u','c'].forEach(pre => ['zoom','fx','fy'].forEach(k => {
  const el = $(`f-${pre}-${k}`), lbl = $(`f-${pre}-${k}-v`);
  if (el && lbl) el.addEventListener('input', () => { lbl.textContent = el.value; });
}));

/* ---------- INPUT WIRING ---------- */
document.querySelectorAll('main input:not(#autoSave), main select, main textarea').forEach(el=>{
  if (themePicker.contains(el)) return;
  el.addEventListener('input', render);
  el.addEventListener('change', render);
});

/* ============================================================
   Smart-quote & ellipsis auto-convert for the body textarea.
   ============================================================ */
(()=>{
  const ta = $('f-body');
  if (!ta) return;
  let composing = false;
  ta.addEventListener('compositionstart', ()=>{ composing = true; });
  ta.addEventListener('compositionend',   ()=>{ composing = false; });

  function smartReplace(){
    const checkbox = $('f-smartquote');
    if (checkbox && !checkbox.checked) return;
    if (composing) return;

    const value = ta.value;
    const caret = ta.selectionStart;

    let out = '';
    let newCaret = caret;
    const isWord = (ch)=> /[A-Za-z0-9]/.test(ch || '');
    const opensAfter = (ch)=>{
      if (!ch) return true;
      return /[\s(\[\{<—\-]/.test(ch);
    };

    let i = 0;
    while (i < value.length){
      const ch = value[i];
      const prevOut = out.length ? out[out.length - 1] : '';
      if (ch === '.' && value[i+1] === '.' && value[i+2] === '.'){
        out += '\u2026';
        if (caret > i + 2) newCaret -= 2;
        else if (caret > i) newCaret = out.length;
        i += 3;
        continue;
      }
      if (ch === '"'){
        out += opensAfter(prevOut) ? '\u201C' : '\u201D';
        i++;
        continue;
      }
      if (ch === "'"){
        const next = value[i+1] || '';
        if (isWord(prevOut) && isWord(next)){
          out += '\u2019';
        } else {
          out += opensAfter(prevOut) ? '\u2018' : '\u2019';
        }
        i++;
        continue;
      }
      out += ch;
      i++;
    }

    if (out !== value){
      const delta = out.length - value.length;
      ta.value = out;
      const newPos = Math.min(out.length, Math.max(0, caret + delta));
      try{ ta.setSelectionRange(newPos, newPos); }catch(e){}
      render();
    }
  }

  ta.addEventListener('input', smartReplace);
})();

/* ---------- RENDER ---------- */
function render(){
  const html = buildHTML();
  // E TYPE(인물 소개) + 완전 투명 배경: 출력에 배경이 없으므로 미리보기도 테마 색을 깔지 않고
  // 블로그에 붙여넣었을 때처럼 흰 바탕 위에 그대로 보여줌 (어두운 틀 위에서는 글자가 안 보이기 때문)
  const previewTransparentC = state.type === 'E' && $('f-ctransparent').checked;
  $('previewFrame').style.background = previewTransparentC ? '#ffffff' : '';
  $('previewFrame').innerHTML = html;
  $('outputCode').textContent = html;
  updatePhotoThemes();
  drafts?.schedule();
}

/* ---------- COPY ---------- */
$('copyBtn').addEventListener('click', async ()=>{
  try{
    await navigator.clipboard.writeText($('outputCode').textContent);
    const btn = $('copyBtn'); btn.textContent='Copied!'; btn.classList.add('copied');
    setTimeout(()=>{ btn.textContent='Copy'; btn.classList.remove('copied'); }, 1400);
  }catch(e){
    const r = document.createRange(); r.selectNode($('outputCode'));
    window.getSelection().removeAllRanges(); window.getSelection().addRange(r);
    document.execCommand('copy'); window.getSelection().removeAllRanges();
    $('copyBtn').textContent='Copied!';
    setTimeout(()=>{ $('copyBtn').textContent='Copy'; }, 1400);
  }
});

/* ---------- PRESETS ---------- */
/* 프리셋 = 지금 TYPE·테마 색·모든 입력란(f-, t-) 값을 이름 붙여 이 브라우저에 저장한 것.
   v3에서 새로 시작: 예전(log-atelier-presets-v2, Log Atelier 내보내기) 형식은 읽지 않음 */
const PRESET_KEY = 'log-library-presets-v3';
const PRESET_VERSION = 3;
function loadPresets(){ try{ return JSON.parse(localStorage.getItem(PRESET_KEY)||'{}'); }catch{ return {}; } }
function savePresets(o){ localStorage.setItem(PRESET_KEY, JSON.stringify(o)); }
function snapshot(){
  const s = { app: 'log-library', kind: 'preset', v: PRESET_VERSION, type: state.type, theme: state.theme, vars: {...state.themeVars}, fields: {} };
  document.querySelectorAll('[id^="f-"], [id^="t-"]').forEach(el=>{
    if(el.type==='checkbox') s.fields[el.id] = el.checked;
    else if(el.type==='color' || el.type==='text' || el.type==='url' || el.type==='number' || el.type==='range' || el.tagName==='SELECT' || el.tagName==='TEXTAREA') s.fields[el.id] = el.value;
  });
  return s;
}
function isPreset(snap){
  return !!snap && typeof snap === 'object' && snap.app === 'log-library' && snap.kind === 'preset' && snap.v === PRESET_VERSION;
}
function restore(snap){
  if(!isPreset(snap)) return false;

  if($('typeToggle').querySelector(`[data-type="${snap.type}"]`)){
    state.type = snap.type;
    syncTypeUI();
  }

  if(snap.theme){
    // 이름이 바뀐 테마는 새 이름으로 (THEME_RENAMED)
    state.theme = THEME_RENAMED[snap.theme] || snap.theme;
  }

  const vars = (snap.vars && typeof snap.vars === 'object') ? snap.vars : null;
  if (vars){
    state.themeVars = { ...THEMES.Default, ...state.themeVars, ...vars };
    for (const k of THEME_KEYS){
      const el = $('t-'+k);
      if (el && state.themeVars[k] !== undefined){
        el.value = state.themeVars[k];
      }
      const lbl = $('t-'+k+'-v');
      if (lbl && state.themeVars[k] !== undefined){
        lbl.textContent = state.themeVars[k];
      }
    }
  }

  if (snap.fields && typeof snap.fields === 'object'){
    for (const [id, val] of Object.entries(snap.fields)){
      const el = document.getElementById(id);
      if (!el) continue;
      if (el.type === 'checkbox'){
        el.checked = !!val;
      } else {
        el.value = (val === null || val === undefined) ? '' : val;
      }
      const lbl = $(id+'-v');
      if (lbl) lbl.textContent = (val === null || val === undefined) ? '' : val;
    }
  }

  repaintChips();
  render();
  return true;
}
function refreshPresetList(){
  const sel = $('p-load'); const data = loadPresets();
  sel.innerHTML = '<option value="">— 저장된 프리셋 선택 —</option>';
  Object.keys(data).sort().forEach(name=>{
    const o = document.createElement('option'); o.value=name; o.textContent=name; sel.appendChild(o);
  });
}
$('p-save').addEventListener('click', ()=>{
  const name = ($('p-name').value||'').trim(); if(!name){ alert('프리셋 이름을 입력하세요.'); return; }
  const all = loadPresets(); all[name] = snapshot(); savePresets(all);
  refreshPresetList(); alert(`"${name}" 저장됨`);
});
$('p-delete').addEventListener('click', ()=>{
  const name = $('p-load').value || ($('p-name').value||'').trim();
  if(!name){ alert('삭제할 프리셋을 선택하세요.'); return; }
  const all = loadPresets(); delete all[name]; savePresets(all); refreshPresetList();
});
$('p-load').addEventListener('change', ()=>{
  const name = $('p-load').value; if(!name) return;
  if(!restore(loadPresets()[name])) alert('이 프리셋을 불러오지 못했습니다.');
});
$('p-export').addEventListener('click', ()=>{
  try{
    const snap = snapshot();
    const json = JSON.stringify(snap, null, 2);
    const blob = new Blob([json], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (($('p-name').value || '').trim() || 'log-library-preset') + '.json';
    a.style.position = 'fixed';
    a.style.left = '-9999px';
    document.body.appendChild(a);
    a.click();
    setTimeout(()=>{
      if(a.parentNode) document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }catch(err){
    alert('내보내기 중 오류: ' + err.message);
    console.error(err);
  }
});
$('p-import').addEventListener('click', ()=>{
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.style.position = 'fixed';
  input.style.left = '-9999px';
  document.body.appendChild(input);

  input.addEventListener('change', (e)=>{
    const f = e.target.files && e.target.files[0];
    if(!f){ document.body.removeChild(input); return; }
    const r = new FileReader();
    r.onload = (ev)=>{
      let snap;
      try{
        snap = JSON.parse(ev.target.result);
      }catch(err){
        alert('JSON을 파싱하지 못했습니다.\n오류: ' + err.message);
        if(input.parentNode) document.body.removeChild(input);
        return;
      }
      try{
        if(!restore(snap)) throw new Error('LOG LIBRARY v' + PRESET_VERSION + ' 프리셋 파일이 아닙니다. (예전 형식은 지원하지 않음)');
        alert('프리셋을 불러왔습니다.');
      }catch(err){
        alert('프리셋 적용 중 오류가 발생했습니다.\n' + err.message);
        console.error(err);
      }finally{
        if(input.parentNode) document.body.removeChild(input);
      }
    };
    r.onerror = ()=>{
      alert('파일을 읽지 못했습니다.');
      if(input.parentNode) document.body.removeChild(input);
    };
    r.readAsText(f);
  });

  input.click();
});

refreshPresetList();
syncTypeUI();
repaintChips();
render();
drafts = initDrafts();
