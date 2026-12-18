/** 家长课本中心。新分块只在家长点「查看更新」时获取，比较期间不改生效版。只提交主动选择新版的冲突页。 */
export const TEXTBOOK_UPDATE_CSS = String.raw`
  #textbook-update { width:min(700px,calc(100% - 20px)); max-width:none; max-height:94vh; max-height:94dvh; border-radius:16px; background:white; color:var(--ink); padding:0; border:0; box-shadow:0 15px 60px #38292138; overscroll-behavior:contain; }
  #textbook-update::backdrop { background:#312a2175; }
  #textbook-update header,#textbook-update footer { position:sticky; background:white; padding:12px 20px; z-index:1; }
  #textbook-update header { top:0; border-bottom:1px solid var(--line); flex-wrap:nowrap; }
  #textbook-update header button { flex:none; min-width:44px; }
  #textbook-update footer { bottom:0; border-top:1px solid var(--line); }
  #textbook-update footer .actions { margin:0; justify-content:flex-end; gap:8px; }
  #textbook-update .update-body { padding:14px 20px; }
  #update-header { overflow-wrap:anywhere; }
  #update-summary { font-size:15px; font-weight:600; }
  #update-nav { display:flex; align-items:center; gap:8px; margin:12px 0; }
  #update-nav select { flex:1; min-width:0; min-height:44px; font:inherit; border:1px solid #d2cabd; background:white; color:inherit; padding:5px 8px; border-radius:9px; }
  #update-nav button { padding:0 10px; min-width:44px; }
  #update-views { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin:10px 0; }
  #update-views figure { margin:0; display:grid; gap:5px; justify-items:center; font-size:13px; color:var(--dim); text-align:center; }
  #update-views figcaption { font-size:15px; color:var(--ink); font-weight:600; }
  #update-views figure[data-choice="true"] figcaption { color:#8c3e18; }
  .update-paper { position:relative; width:100%; max-width:170px; aspect-ratio:1000 / 1413; border:1px solid #dedacf; background:#faf9f4; border-radius:6px; overflow:hidden; }
  #update-views figure[data-choice="true"] .update-paper { border-color:#b4531f; box-shadow:0 0 0 1px #b4531f; }
  .update-paper i { position:absolute; border-radius:2px; border:1px solid #70847f88; background:#81969123; }
  .update-paper i.changed { border-color:#af521d; background:#df8d4552; }
  .update-paper i.removed { min-width:3px; min-height:3px; border:1.5px dashed #a83149; background:#ca31631a; }
  #update-key { display:flex; flex-wrap:wrap; gap:4px 14px; }
  #update-key span { display:flex; align-items:center; gap:4px; }
  #update-key span::before { content:""; width:15px; height:10px; border:1px solid #af521d; background:#df8d4552; border-radius:2px; }
  #update-key span:last-child::before { border:1.5px dashed #a83149; background:#ca31631a; }
  #update-details { font-size:14px; line-height:1.65; overflow-wrap:anywhere; }
  #update-details summary { color:var(--accent); line-height:40px; cursor:pointer; }
  #update-details dl { margin:4px 0 10px; display:grid; grid-template-columns:auto 1fr; gap:4px 12px; padding:10px; border:1px solid var(--line); border-radius:8px; }
  #update-details dt { color:var(--dim); }
  #update-details dd { white-space:pre-wrap; }
  #update-decision { background:var(--paper); border:0; margin:10px 0 0; border-radius:10px; padding:0 12px; display:flex; gap:8px 18px; flex-wrap:wrap; }
  #update-decision label { min-height:44px; display:flex; align-items:center; gap:6px; cursor:pointer; }
  #update-decision input { margin:0; width:17px; height:17px; accent-color:var(--accent); }
  #update-plan { color:var(--dim); font-size:13px; margin-bottom:8px; }
  #update-error { margin:4px 0 8px; }
  .item .book-feedback { padding:8px 12px; background:#eaf2eb; color:#29543b; border-radius:8px; margin-top:10px; font-size:14px; }
  .book-actions .text { min-height:44px; }
  @media(max-width:480px) {
    #textbook-update header,#textbook-update footer,#textbook-update .update-body { padding:10px 12px; }
    #update-views { gap:6px; }
    #update-views figure { font-size:12px; }
    #update-views figcaption { font-size:14px; }
    #update-nav { gap:5px; }
    #update-nav button { padding:0 7px; }
    #update-nav select { padding:4px; }
    #update-decision { gap:6px 12px; padding:0 8px; }
  }
`;

export const TEXTBOOK_UPDATE_HTML = String.raw`
<dialog id="textbook-update" aria-labelledby="update-title" aria-describedby="update-header">
  <header class="row">
    <div><h2 id="update-title">查看分块更新</h2><p class="detail" id="update-header"></p></div>
    <button type="button" class="text" id="update-close" autofocus>关闭</button>
  </header>
  <div class="update-body">
    <p role="status" id="update-wait">正在下载并校验新版，当前分块仍可使用…</p>
    <div id="update-result" hidden>
      <p id="update-summary"></p>
      <div id="update-page" hidden>
        <div id="update-nav">
          <button type="button" id="update-prev" class="secondary">上一页</button>
          <select id="update-select" aria-label="选择有改动的页面"></select>
          <button type="button" id="update-next" class="secondary">下一页</button>
        </div>
        <div class="row">
          <span id="update-page-label" aria-live="polite"></span>
          <div class="hint" id="update-key"><span>新增或移动</span><span>已删除</span></div>
        </div>
        <div id="update-views"></div>
        <div id="update-details"></div>
        <fieldset id="update-decision" hidden>
          <legend class="sr-only">冲突页的处理方式</legend>
          <label><input type="radio" name="update-choice" value="local">保留我的</label>
          <label><input type="radio" name="update-choice" value="remote">采用新版</label>
        </fieldset>
      </div>
    </div>
  </div>
  <footer>
    <p class="error" id="update-error" role="alert" hidden></p>
    <p id="update-plan" aria-live="polite" hidden></p>
    <div class="actions">
      <button type="button" id="update-conflict" class="text" hidden>下一处冲突</button>
      <button type="button" id="update-cancel" class="secondary">取消</button>
      <button type="button" id="update-retry" class="primary" hidden>重试</button>
      <button type="button" id="update-confirm" class="primary" hidden>确认安装</button>
    </div>
  </footer>
</dialog>`;

export const TEXTBOOK_PLAN_JS = String.raw`
  function textbookPlan(changes, selected) {
    const conflicts = changes.filter(c => c.kind === 'conflict');
    const take = conflicts.filter(c => selected.has(c.page)).map(c => c.page);
    const keep = changes.filter(c => c.kind === 'local').length + conflicts.length - take.length;
    return { conflicts, take, keep };
  }
  function changedBox(before, box) {
    const old = before.get(box.id);
    return !old || old.kind !== box.kind || box.box.some((v,i) => old.box[i] !== v);
  }
  function removedBoxes(before, boxes) {
    const remaining = new Set(boxes.map(b => b.id));
    return Array.from(before.values()).filter(b => !remaining.has(b.id));
  }
`;

export const TEXTBOOK_UPDATE_JS = String.raw`
  ${TEXTBOOK_PLAN_JS}
  const updateDialog = $('#textbook-update');
  const updateLabels = { local:'仅我改过', remote:'仅新版改动', same:'双方改动一致', conflict:'双方改动不同' };
  const updatePageName = c => c.printed != null ? '第 ' + c.printed + ' 页' : c.name || 'PDF 第 ' + c.page + ' 页';
  let comparison = null;
  function closeUpdate() {
    comparison = null;
    if (updateDialog.open) updateDialog.close();
    $('#update-views').replaceChildren();
    $('#update-select').replaceChildren();
    $('#update-details').replaceChildren();
  }
  $('#update-close').onclick = $('#update-cancel').onclick = closeUpdate;
  updateDialog.oncancel = e => { e.preventDefault(); if (!comparison?.saving) closeUpdate(); };
  updateDialog.onclose = () => { if (!updateDialog.open && comparison) closeUpdate(); };
  addEventListener('pagehide', closeUpdate);

  function updateFigure(label, view, key, before) {
    const paper = h('div',{class:'update-paper','aria-hidden':'true'});
    function addMark(item,style) {
      const [x,y,right,bottom] = item.box;
      const mark = h('i',{class:style});
      Object.assign(mark.style,{left:x/10+'%',top:y/10+'%',width:(right-x)/10+'%',height:(bottom-y)/10+'%'});
      paper.append(mark);
    }
    for (const item of view.boxes) addMark(item,changedBox(before,item) ? 'changed' : '');
    if (key !== 'before') for (const item of removedBoxes(before,view.boxes)) addMark(item,'removed');
    return h('figure',{'data-view':key},h('figcaption',{},label),paper,
      h('span',{},view.boxes.length+' 块 · '+view.cells+' 个格'));
  }
  function showPlan() {
    const {changes, selected, index} = comparison;
    const {keep, conflicts, take} = textbookPlan(changes,selected);
    const current = changes[index];
    show('#update-conflict', conflicts.some(c => c !== current));
    if (current) {
      const own = current.kind === 'local' || current.kind === 'conflict' && !selected.has(current.page);
      for (const view of $('#update-views').children) view.dataset.choice = String(view.dataset.view === (own ? 'local' : 'remote'));
      $('#update-decision input[value=local]').checked = own;
      $('#update-decision input[value=remote]').checked = !own;
    }
    const deal = conflicts.length ? '冲突页默认保留我的，已选 ' + take.length + ' 页采用新版。' : '';
    write('#update-plan',deal + '保留 ' + keep + ' 页手改。安装后可回退到更新前。');
    show('#update-plan',true);
  }
  function switchPage(index) {
    const {changes} = comparison;
    const c = changes[index];
    if (!c) return;
    comparison.index = index;
    $('#update-select').value = String(index);
    $('#update-prev').disabled = index === 0;
    $('#update-next').disabled = index + 1 >= changes.length;
    write('#update-page-label', updatePageName(c) + ' · PDF ' + c.page + ' · ' + updateLabels[c.kind]);
    const before = new Map(c.before.boxes.map(b => [b.id,b]));
    $('#update-views').replaceChildren(
      updateFigure('原版',c.before,'before',before),
      updateFigure('我的',c.local,'local',before),
      updateFigure('新版',c.remote,'remote',before));
    const explanation = {
      local:'新版没有改这页，保留你的修改。',
      remote:'你没有改这页，安装后采用新版。',
      same:'双方的修改一致，安装后与新版相同。',
      conflict:'你和新版都改了这页，请选择使用哪一份。'
    };
    $('#update-details').replaceChildren(...(c.details || []).map(s => h('p',{class:'detail'},s)),h('p',{},explanation[c.kind]));
    if (c.readings?.length) {
      const readings = h('details',{},h('summary',{},'查看名称或点读稿变化（' + c.readings.length + ' 处）'));
      for (const r of c.readings) {
        readings.append(h('dl',{},h('dt',{},'原版'),h('dd',{},r.before || '—'),
          h('dt',{},'我的'),h('dd',{},r.local || '—'),h('dt',{},'新版'),h('dd',{},r.remote || '—')));
      }
      $('#update-details').append(readings);
    }
    show('#update-decision',c.kind === 'conflict');
    showPlan();
  }
  $('#update-select').onchange = e => switchPage(Number(e.target.value));
  $('#update-prev').onclick = () => switchPage(comparison.index-1);
  $('#update-next').onclick = () => switchPage(comparison.index+1);
  $('#update-conflict').onclick = () => {
    const next = comparison.changes.findIndex((c,i) => c.kind === 'conflict' && i > comparison.index);
    switchPage(next < 0 ? comparison.changes.findIndex(c => c.kind === 'conflict') : next);
  };
  $('#update-decision').onchange = e => {
    const {selected,changes,index} = comparison;
    if (changes[index].kind !== 'conflict') return;
    if (e.target.value === 'remote') selected.add(changes[index].page);
    else selected.delete(changes[index].page);
    show('#update-error',false);
    showPlan();
  };

  function lockComparison(saving) {
    comparison.saving = saving;
    for (const id of ['#update-close','#update-cancel','#update-select','#update-conflict','#update-decision','#update-confirm']) $(id).disabled = saving;
    $('#update-prev').disabled = saving || comparison.index === 0;
    $('#update-next').disabled = saving || comparison.index + 1 >= comparison.changes.length;
    write('#update-confirm', saving ? '正在校验并安装…' : '确认安装');
  }
  function updateError(e) {
    if (denied(e)) { draw(); announce(message(e)); return; }
    write('#update-error',message(e));
    show('#update-error',true);
    show('#update-wait',false);
    if (e.status === 409 && e.body?.error !== 'textbook_merge') {
      comparison.token = null;
      show('#update-result',false);
      show('#update-conflict',false);
      show('#update-confirm',false);
      show('#update-retry',false);
      show('#update-plan',false);
      textbookNote = '本机分块或目录已变化，请刷新课本目录再查看更新。';
      write('#update-error',message(e) + ' 请关闭后刷新课本目录。');
      draw();
    } else if (!comparison.token) show('#update-retry',true);
  }
  async function compareTextbook(book) {
    const current = comparison = {book,changes:[],selected:new Set(),index:0};
    write('#update-header',book.name + ' · 第 ' + book.localRevision + ' 版 → 第 ' + book.revision + ' 版');
    for (const id of ['#update-error','#update-plan','#update-result','#update-conflict','#update-retry','#update-confirm']) show(id,false);
    show('#update-wait',true); lockComparison(false);
    if (!updateDialog.open) updateDialog.showModal();
    try {
      const {source,sha256} = book;
      const data = await api('POST',base+'/textbooks/compare',{source,sha256});
      if (current !== comparison) return;
      const {changes,from,to,token} = data;
      current.changes = changes; current.token = token;
      const {conflicts} = textbookPlan(changes,current.selected);
      write('#update-header',book.name + ' · 第 ' + from + ' 版 → 第 ' + to + ' 版');
      write('#update-summary',changes.length ? '共 ' + changes.length + ' 页改动 · ' + conflicts.length + ' 页冲突' : '版本已更新，逐页分块没有变化。');
      show('#update-wait',false);
      show('#update-result',true);
      show('#update-page',!!changes.length);
      show('#update-confirm',true);
      $('#update-select').replaceChildren(...changes.map((c,i)=>h('option',{value:i},updatePageName(c)+' · '+updateLabels[c.kind])));
      if (changes.length) switchPage(Math.max(0,changes.findIndex(c=>c.kind==='conflict')));
      else showPlan();
    } catch (e) { if (current === comparison) updateError(e); }
  }
  $('#update-retry').onclick = () => compareTextbook(comparison.book);
  $('#update-confirm').onclick = async () => {
    const current = comparison;
    if (!current?.token || current.saving) return;
    const {book,token,changes,selected} = current;
    const {source,sha256} = book;
    const {take} = textbookPlan(changes,selected);
    lockComparison(true); show('#update-error',false);
    try {
      const result = await api('POST',base+'/textbooks/update',{source,sha256,token,take});
      if (current !== comparison) return;
      closeUpdate();
      Object.assign(book,{state:'installed',file:result.file,localRevision:result.revision,editedPages:result.kept.length,
        rollback:result.rollback,error:'',feedback:'已安装第 ' + result.revision + ' 版，保留了 ' + result.kept.length + ' 页手改。'});
      remindLater(book,false);
      draw(); announce(book.feedback); focusBook(book);
    } catch (e) {
      if (current === comparison) { lockComparison(false); updateError(e); }
    }
  };
  function focusBook(book) {
    const row = $('#textbook-list [data-source="' + CSS.escape(book.source) + '"]');
    (row?.querySelector('.book-feedback,.feedback') || $('#textbooks')).focus();
  }
  async function rollbackTextbook(book) {
    const {source,rollback} = book;
    if (busy || !rollback) return;
    await run('rollback/'+source,async()=>{
      book.error = '';
      try {
        const {revision} = await api('POST',base+'/textbooks/rollback',{source,token:rollback.token});
        const result = await api('POST',base+'/textbooks/check',{}).catch(()=>null);
        const restored = result?.books.find(b => b.source === source && b.localRevision === revision);
        Object.assign(book,{state:'update',localRevision:revision,rollback:null,editedPages:undefined},restored);
        book.feedback = '已回退到第 ' + revision + ' 版。';
        announce(book.feedback);
      } catch (e) {
        book.error = message(e);
        if (e.status === 409) book.rollback = null;
        announce(book.error);
      }
    });
    focusBook(book);
  }
`;
