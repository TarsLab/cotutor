/** 课本顶栏的学校进度面板。翻书只提供初选页，点确认才保存；换话题后忽略上一本的迟到响应。 */
export const SCHOOL_CSS = `
  #st-school { display:none; }
  #stage.bp.bk #st-school:not([hidden]) { display:flex; align-items:center; gap:6px; height:40px; flex:none; padding:0 12px; font:600 16px/1 system-ui; border:0; border-radius:50%; background:white; color:var(--ink); box-shadow:0 2px 10px #0002; cursor:pointer; }
  @media(max-width:650px) { #st-school span { display:none; } #stage.bp.bk #st-school:not([hidden]) { padding:0 10px; } }
  #st-school svg { width:21px; height:21px; }
  #school-panel { width:min(340px,calc(100vw - 48px)); box-sizing:border-box; border:0; border-radius:18px; padding:20px; color:var(--ink); background:var(--paper,#fffdf7); }
  #school-panel::backdrop { background:#28261f55; }
  #school-panel header, #school-panel footer { display:flex; gap:8px; align-items:center; justify-content:space-between; }
  #school-panel h2 { margin:0; font-size:21px; }
  #school-panel label { display:grid; gap:5px; margin:12px 0; font-size:14px; }
  #school-panel select, #school-panel button { font:inherit; border:1px solid #c9c5b9; border-radius:9px; min-height:40px; padding:5px 10px; color:inherit; background:white; }
  #school-panel #school-mark { background:#235943; color:white; border-color:#235943; }
`;
export const SCHOOL_BUTTON = '<button type="button" id="st-school" title="学校进度" aria-label="学校进度" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4z"/><path d="m9 9 2 2 4-4"/></svg><span>学校进度</span></button>';
export const SCHOOL_HTML = `<dialog id="school-panel" aria-labelledby="school-title">
  <header><h2 id="school-title">学校进度</h2><button id="school-close" type="button">关闭</button></header>
  <p id="school-book"></p><p id="school-current" role="status"></p>
  <label>学到哪一课<select id="school-entry"></select></label><label>课本页码<select id="school-page"></select></label>
  <footer><button id="school-undo" type="button" hidden>撤销上次标记</button><button id="school-mark" type="button">我学到这里了</button></footer>
</dialog>`;
export const SCHOOL_JS = `
  const schoolPanel = $('#school-panel'), schoolEntry = $('#school-entry'), schoolPage = $('#school-page');
  let schoolVisit = null;
  const schoolClose = () => { schoolVisit = null; if (schoolPanel.open) schoolPanel.close(); };
  const schoolPages = (preferred) => {
    const entry = schoolVisit?.data?.entries.find(e => e.key === schoolEntry.value);
    schoolPage.replaceChildren(...(entry?.pages || []).map(p => new Option('第 ' + p.printed + ' 页', p.page)));
    if (entry?.pages.some(p => p.page === preferred)) schoolPage.value = String(preferred);
  };
  const schoolDraw = (v, message) => {
    const { entries, title, state } = v.data;
    const marked = entries.find(e => e.key === state.current?.entry);
    const saved = state.current;
    const label = saved && (saved.title ? '《' + saved.title + '》' : '') + (saved.printed ? '第 ' + saved.printed + ' 页' : 'PDF 第 ' + saved.page + ' 页');
    $('#school-book').textContent = title;
    $('#school-current').textContent = (message || '') + (saved ? '已学到' + label : '还没有标记学校进度');
    schoolEntry.replaceChildren(...entries.map(e => new Option(entries.some(other => other.key !== e.key && other.title === e.title) ? e.title + '（第 ' + e.pages[0].printed + ' 页）' : e.title, e.key)));
    const here = entries.find(e => e.key === v.entry);
    schoolEntry.value = (here || marked || entries[0])?.key || '';
    schoolPages(here && v.page || (schoolEntry.value === marked?.key ? saved?.page : null));
    $('#school-mark').disabled = !schoolPage.value;
    $('#school-undo').hidden = state.previous === undefined;
    $('#school-undo').disabled = false;
  };
  const schoolLoad = async (v, message) => {
    const data = await api('GET', v.url);
    if (schoolVisit !== v) return;
    v.data = data; schoolDraw(v, message);
  };
  const schoolOpen = async () => {
    const p = LS.l && lessonPage(LS.l);
    if (REEL || PREVIEW || !S.thread || p?.kind !== 'book') return;
    const url = '/api/kid/textbook/progress?' + new URLSearchParams({ tutor:S.tutor.name, date:S.date, thread:S.thread });
    const key = S.tutor.name + '/' + S.thread + '/' + p.id;
    const page = PV.threadKey === key && Number.isInteger(PV.last) ? PV.last : LS.l.pdfPage;
    const v = { url, thread:S.thread, entry:p.entry, page };
    schoolVisit = v;
    try { await schoolLoad(v); if (schoolVisit === v && !schoolPanel.open) schoolPanel.showModal(); }
    catch { if (schoolVisit === v) { schoolClose(); toast('稍后再看看学校进度'); } }
  };
  const schoolSave = async (undo) => {
    const v = schoolVisit;
    if (!v?.data || v.busy || v.thread !== S.thread) return;
    v.busy = true; $('#school-mark').disabled = $('#school-undo').disabled = true;
    try {
      const edit = undo ? {undo:true} : {mark:{page:Number(schoolPage.value)}};
      const state = await api('PUT', v.url, {source:v.data.source, revision:v.data.state.revision, ...edit});
      if (schoolVisit === v) { v.data.state = state; v.entry = state.current?.entry; v.page = state.current?.page; schoolDraw(v); }
    } catch (e) {
      if (schoolVisit === v) {
        schoolDraw(v);
        if (e.status === 409) {
          try { await schoolLoad(v, '进度已更新。'); } catch { if (schoolVisit === v) toast('稍后再看看学校进度'); }
        } else toast('稍后再标记一次');
      }
    } finally { v.busy = false; }
  };
  $('#st-school').onclick = schoolOpen;
  $('#school-close').onclick = schoolClose;
  schoolPanel.addEventListener('close', () => { if (!schoolPanel.open) schoolVisit = null; });
  schoolEntry.onchange = () => schoolPages();
  $('#school-mark').onclick = () => schoolSave(false);
  $('#school-undo').onclick = () => schoolSave(true);
`;
