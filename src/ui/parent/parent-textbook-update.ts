/** 家长课本中心。新分块只在家长点「查看更新」时获取，比较期间不改生效版。只提交主动选择新版的冲突页。 */
export const TEXTBOOK_UPDATE_CSS = String.raw`
  #textbook-update { width:min(676px,calc(100% - 24px)); max-width:none; max-height:calc(100vh - 24px); max-height:calc(100dvh - 24px); border-radius:18px; background:white; color:var(--ink); padding:0; border:0; box-shadow:0 22px 84px #21180f42; overscroll-behavior:contain; overflow-wrap:anywhere; }
  #textbook-update[open] { display:flex; flex-direction:column; }
  #textbook-update::backdrop { background:#312a2175; }
  #textbook-update header,#textbook-update footer { flex:none; padding:12px 20px; }
  #textbook-update header { border-bottom:1px solid var(--line); flex-wrap:nowrap; }
  #textbook-update .text { flex:none; min-width:44px; min-height:44px; color:#a6491c; }
  #textbook-update footer { border-top:1px solid var(--line); }
  #textbook-update footer .actions { margin:0; justify-content:flex-end; gap:8px; }
  #update-conflict { margin-right:auto; }
  #textbook-update .update-body { padding:8px 20px 14px; overflow:auto; overscroll-behavior:contain; }
  #textbook-update label { min-height:44px; display:flex; align-items:center; gap:6px; cursor:pointer; }
  #textbook-update input { margin:0; width:18px; height:18px; accent-color:#a6491c; }
  #update-filter { color:#a6491c; }
  #update-summary { font-size:15px; font-weight:600; }
  #update-nav { display:flex; align-items:center; gap:8px; margin:6px 0 10px; }
  #update-nav select { flex:1; min-width:0; background-color:white; }
  #update-nav button { padding:0 10px; min-width:44px; }
  #update-page-label { font-size:14px; }
  #update-decision { border:0; margin:10px 0 0; padding:0; min-width:0; display:flex; gap:8px; }
  #update-decision label { flex:1; justify-content:center; border:1px solid #dedacf; border-radius:10px; }
  #update-decision label:has(:checked) { background:#fcf3eb; border-color:#a6491c; color:#8c3e18; }
  #update-views { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:12px; margin:10px 0; }
  #update-views figure { margin:0; display:grid; gap:5px; justify-items:center; font-size:13px; color:var(--dim); text-align:center; }
  #update-views figcaption { font-size:15px; color:var(--ink); font-weight:600; }
  #update-views figure[data-choice="true"] figcaption { color:#8c3e18; }
  .update-paper { position:relative; width:100%; max-width:170px; aspect-ratio:1000 / 1413; border:1px solid #dedacf; background:#faf9f4; border-radius:6px; overflow:hidden; }
  #update-views figure[data-choice="true"] .update-paper { border-color:#b4531f; box-shadow:0 0 0 1px #b4531f; }
  .update-paper i { position:absolute; border-radius:2px; border:1px solid #70847f88; background:#81969123; }
  .update-paper i.changed { border-color:#af521d; background:#df8d4552; }
  .update-paper i.removed { min-width:3px; min-height:3px; border:1.5px dashed #a83149; background:#ca31631a; }
  #update-key { display:flex; justify-content:center; flex-wrap:wrap; gap:4px 14px; margin-bottom:10px; }
  #update-key span { display:flex; align-items:center; gap:4px; }
  #update-key span::before { content:""; width:15px; height:10px; border:1px solid #af521d; background:#df8d4552; border-radius:2px; }
  #update-key span:last-child::before { border:1.5px dashed #a83149; background:#ca31631a; }
  #update-details { font-size:14px; line-height:1.65; overflow-wrap:anywhere; }
  #update-details summary { color:#a6491c; padding:10px 0; min-height:44px; cursor:pointer; }
  #update-details dl { margin:4px 0 10px; display:grid; grid-template-columns:auto 1fr; gap:4px 12px; padding:10px; border:1px solid var(--line); border-radius:8px; }
  #update-details dt { color:var(--dim); }
  #update-details dd { white-space:pre-wrap; }
  #update-plan { font-size:14px; margin-bottom:8px; }
  #update-error { margin:0 0 8px; max-height:20vh; overflow:auto; }
  @media(max-width:480px) {
    #textbook-update header,#textbook-update footer,#textbook-update .update-body { padding:10px 12px; }
    #textbook-update .update-body { padding-top:4px; }
    #update-summary { font-size:14px; }
    #update-result .row { gap:0 6px; }
    #update-plan { font-size:13px; }
    #textbook-update footer .secondary,#textbook-update footer .primary { padding-inline:10px; }
    #update-views { gap:6px; }
    #update-views figure { font-size:12px; }
    #update-views figcaption { font-size:14px; }
    #update-nav { gap:5px; }
    #update-nav button { padding:0 7px; }
  }
  @media(max-width:390px) {
    #update-nav button { width:44px; font-size:0; }
    #update-nav button::before { content:""; display:inline-block; width:9px; height:9px; border:solid currentColor; border-width:0 2px 2px 0; transform:rotate(135deg); }
    #update-nav #update-next::before { transform:rotate(-45deg); }
    #update-nav select { padding-left:6px; }
  }
  @media(max-height:400px) {
    #textbook-update[open] { display:block; }
    #textbook-update .update-body { overflow:visible; }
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
      <div class="row">
        <p id="update-summary" role="status"></p>
        <label id="update-filter" hidden><input id="update-conflicts-only" type="checkbox">只看冲突</label>
      </div>
      <div id="update-page" hidden>
        <div id="update-nav">
          <button type="button" id="update-prev" class="secondary">上一页</button>
          <select id="update-select" class="secondary" aria-label="选择有改动的页面"></select>
          <button type="button" id="update-next" class="secondary">下一页</button>
        </div>
        <p id="update-page-label" aria-live="polite"></p>
        <fieldset id="update-decision" hidden>
          <legend class="sr-only">冲突页的处理方式</legend>
          <label><input type="radio" name="update-choice" value="local">保留我的</label>
          <label><input type="radio" name="update-choice" value="remote">采用新版</label>
        </fieldset>
        <div id="update-views"></div>
        <div class="hint" id="update-key"><span>新增或移动</span><span>已删除</span></div>
        <div id="update-details"></div>
      </div>
    </div>
  </div>
  <footer>
    <p class="error" id="update-error" role="alert" tabindex="-1" hidden></p>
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
  function closeUpdate(restore = true) {
    const book = comparison?.book;
    comparison = null;
    if (updateDialog.open) updateDialog.close();
    $('#update-views').replaceChildren();
    $('#update-select').replaceChildren();
    $('#update-details').replaceChildren();
    if (book && restore) focusBook(book,'.view-textbook-update,.refresh-book');
  }
  $('#update-close').onclick = $('#update-cancel').onclick = () => closeUpdate();
  updateDialog.oncancel = e => { e.preventDefault(); if (!comparison?.saving) closeUpdate(); };
  updateDialog.onclose = () => { if (!updateDialog.open && comparison) closeUpdate(); };
  addEventListener('pagehide', () => closeUpdate(false));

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
  function updateOption(c) {
    const choice = comparison.selected.has(c.page) ? '采用新版' : '保留我的';
    return updatePageName(c) + ' · ' + (c.kind === 'conflict' ? choice : updateLabels[c.kind]);
  }
  function showPlan() {
    const {changes, selected, visible, index} = comparison;
    const {keep, conflicts, take} = textbookPlan(changes,selected);
    const current = visible[index];
    show('#update-conflict', !$('#update-conflicts-only').checked && conflicts.some(c => c !== current));
    if (current) {
      const own = current.kind === 'local' || current.kind === 'conflict' && !selected.has(current.page);
      for (const view of $('#update-views').children) view.dataset.choice = String(view.dataset.view === (own ? 'local' : 'remote'));
      $('#update-decision input[value=local]').checked = own;
      $('#update-decision input[value=remote]').checked = !own;
    }
    const deal = take.length ? ' · ' + take.length + ' 页冲突改用新版' : '';
    write('#update-plan', keep || take.length ? '保留 ' + keep + ' 页手改' + deal + ' · 可回退' : '安装后可回退到更新前。');
    show('#update-plan',true);
  }
  // 仅筛选浏览范围。选择始终记 PDF 页序，整册安装摘要不随筛选改变。
  function listChanges(current) {
    const {changes} = comparison;
    const visible = comparison.visible = $('#update-conflicts-only').checked ? changes.filter(c => c.kind === 'conflict') : changes;
    $('#update-select').replaceChildren(...visible.map((c,i)=>h('option',{value:i},updateOption(c))));
    if (visible.length) switchPage(Math.max(0,visible.indexOf(current)));
    else showPlan();
  }
  $('#update-conflicts-only').onchange = () => listChanges(comparison.visible[comparison.index]);
  function switchPage(index) {
    const {visible} = comparison;
    const c = visible[index];
    if (!c) return;
    comparison.index = index;
    $('#update-select').value = String(index);
    $('#update-prev').disabled = index === 0;
    $('#update-next').disabled = index + 1 >= visible.length;
    const position = (index+1) + ' / ' + visible.length;
    write('#update-page-label', position + ' · PDF 第 ' + c.page + ' 页 · ' + updateLabels[c.kind]);
    const before = new Map(c.before.boxes.map(b => [b.id,b]));
    $('#update-views').replaceChildren(
      updateFigure('原版',c.before,'before',before),
      updateFigure('我的',c.local,'local',before),
      updateFigure('新版',c.remote,'remote',before));
    const explanation = {
      local:'新版没有改这页，保留你的修改。',
      remote:'你没有改这页，安装后采用新版。',
      same:'双方的修改一致，安装后与新版相同。',
      conflict:'冲突页默认保留我的。采用新版会替换这一页的手改。'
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
    updateDialog.scrollTop = $('.update-body').scrollTop = 0;
  }
  $('#update-select').onchange = e => switchPage(Number(e.target.value));
  for (const id of ['#update-prev','#update-next']) $(id).onclick = () => {
    switchPage(comparison.index + (id === '#update-prev' ? -1 : 1));
    if ($(id).disabled) $('#update-select').focus();
  };
  $('#update-conflict').onclick = () => {
    const {visible,index} = comparison;
    const next = visible.findIndex((c,i) => c.kind === 'conflict' && i > index);
    switchPage(next < 0 ? visible.findIndex(c => c.kind === 'conflict') : next);
    $('#update-select').focus();
  };
  $('#update-decision').onchange = e => {
    const {selected,visible,index} = comparison;
    const current = visible[index];
    if (current.kind !== 'conflict') return;
    if (e.target.value === 'remote') selected.add(current.page);
    else selected.delete(current.page);
    $('#update-select').children[index].textContent = updateOption(current);
    show('#update-error',false);
    showPlan();
  };

  function lockComparison(saving) {
    comparison.saving = saving;
    for (const id of ['#update-close','#update-cancel','#update-select','#update-conflict','#update-conflicts-only','#update-decision','#update-confirm']) $(id).disabled = saving;
    $('#update-prev').disabled = saving || comparison.index === 0;
    $('#update-next').disabled = saving || comparison.index + 1 >= comparison.visible.length;
    write('#update-confirm', saving ? '正在校验并安装…' : '确认安装');
  }
  function updateError(e) {
    if (denied(e)) {
      draw(); announce(message(e));
      focusAfterUpdate($(e.status === 401 ? '#login' : '#refresh'));
      return;
    }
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
      comparison.book.stale = true;
      comparison.book.error = '本机分块或目录已变化，请刷新课本目录。';
      write('#update-error',message(e) + ' 请关闭后刷新课本目录。');
      draw();
    } else if (!comparison.token) show('#update-retry',true);
    $('#update-error').focus();
  }
  async function compareTextbook(book) {
    const current = comparison = {book,changes:[],visible:[],selected:new Set(),index:0};
    $('#update-conflicts-only').checked = false;
    write('#update-header',book.name + ' · 第 ' + book.localRevision + ' 版 → 第 ' + book.revision + ' 版');
    for (const id of ['#update-error','#update-plan','#update-result','#update-conflict','#update-retry','#update-confirm']) show(id,false);
    show('#update-wait',true); lockComparison(false);
    if (!updateDialog.open) updateDialog.showModal();
    else $('#update-close').focus();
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
      show('#update-filter',conflicts.length > 0 && conflicts.length < changes.length);
      listChanges(conflicts[0]);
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
      closeUpdate(false);
      Object.assign(book,{state:'installed',file:result.file,localRevision:result.revision,editedPages:result.kept.length,
        rollback:result.rollback,error:'',feedback:'已安装第 ' + result.revision + ' 版，保留了 ' + result.kept.length + ' 页手改。'});
      remindLater(book,false);
      draw(); announce(book.feedback); focusBook(book);
    } catch (e) {
      if (current === comparison) { lockComparison(false); updateError(e); }
    }
  };
  function focusBook(book,selector = '.book-feedback,.feedback') {
    const row = textbookRow(book);
    focusAfterUpdate(row?.querySelector(selector) || ($('#textbooks').hidden ? $('#textbook-title') : $('#textbooks')));
  }
  function focusAfterUpdate(target) {
    target.focus();
    // WebKit 确认后有时仍聚焦在关闭中的弹窗，等 close 事件再交还焦点。
    if (document.activeElement === updateDialog) updateDialog.addEventListener('close', () => {
      if (target.isConnected && !updateDialog.open) target.focus();
    },{once:true});
  }
  async function rollbackTextbook(book) {
    const {source,rollback} = book;
    if (busy || !rollback) return;
    await run('rollback/'+source,async()=>{
      book.error = '';
      try {
        const {revision} = await api('POST',base+'/textbooks/rollback',{source,token:rollback.token});
        const result = await api('POST',base+'/textbooks/check',{}).catch(()=>null);
        const restored = result?.books.find(b => b.source === source && b.sha256 === book.sha256 && b.localRevision === revision);
        Object.assign(book,{state:'update',localRevision:revision,rollback:null,editedPages:undefined},restored);
        book.feedback = '已回退到第 ' + revision + ' 版。';
        announce(book.feedback);
      } catch (e) {
        book.error = message(e);
        if (e.status === 409) {
          book.rollback = null;
          book.stale = true;
          book.error += ' 请刷新课本目录。';
        }
        announce(book.error);
      }
    });
    focusBook(book);
  }
`;
