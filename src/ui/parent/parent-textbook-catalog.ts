/** 家长会员页的课本目录。筛选只用本次返回的目录，在本机按年级和安装状态交叉查找。 */
export const TEXTBOOK_CATALOG_CSS = String.raw`
  .wrap { max-width:816px; overflow-wrap:anywhere; }
  #textbook-center { scroll-margin-top:12px; }
  #textbook-title { font-size:21px; }
  #textbook-child { font-size:14px; color:var(--dim); }
  #textbook-list { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:12px; }
  .shelf-tools,.shelf-status,.shelf-title { display:flex; flex-wrap:wrap; align-items:center; gap:0 8px; }
  .shelf-tools { margin:6px 0 0; gap:6px 8px; }
  button#textbook-badge { border:0; margin-left:auto; }
  #textbooks { margin-left:auto; font-weight:600; min-width:44px; }
  .shelf-status { min-height:38px; margin:6px 0 8px; color:var(--dim); font-size:13px; font-variant-numeric:tabular-nums; row-gap:6px; }
  #textbook-count { font-weight:600; color:var(--ink); }
  #textbook-reset { min-height:44px; }
  #textbook-note { margin:8px 0 12px; }
  .shelf-help { font-size:14px; color:var(--dim); }
  .shelf-help .row { justify-content:flex-start; gap:0 16px; }
  .shelf-help a { display:inline-flex; align-items:center; min-height:44px; }
  .shelf-help summary { color:var(--accent); cursor:pointer; line-height:44px; }
  .shelf-help details p { max-width:44em; padding-bottom:8px; }
  .shelf-help details[open] { flex-basis:100%; }
  .shelf-book { display:flex; flex-direction:column; min-width:0; padding:14px; border-radius:12px; border:1px solid #e4dfd6; }
  .shelf-book[data-state="update"] { border-color:#e0b393; }
  .shelf-heading { display:flex; gap:12px; align-items:center; }
  .shelf-heading h3 { font-size:17px; }
  .shelf-heading .detail { font-variant-numeric:tabular-nums; text-wrap:pretty; }
  .shelf-heading .detail span { display:inline-block; max-width:100%; }
  .shelf-heading .detail span + span::before { content:"·"; margin:0 5px; }
  .shelf-cover { flex:none; width:46px; height:60px; padding:5px 4px 5px 8px; color:#7e411e; background:#f7e1cd;
    box-shadow:inset 4px 0 #8e4d272b,inset 0 -3px #00000008; border-radius:3px 6px 6px 3px;
    display:grid; align-content:center; justify-items:center; font-weight:650; font-size:14px; line-height:1.35; }
  .shelf-cover.second { background:#daebe6; color:#295a51; box-shadow:inset 4px 0 #295a5133,inset 0 -3px #00000008; }
  .shelf-cover small { font-size:12px; font-weight:500; }
  .shelf-book .state { display:inline-flex; background:#f4f2ee; padding:3px 7px; border-radius:6px; font-weight:500; }
  .shelf-book .state::before { display:none; }
  .shelf-book .state.active { background:#eaf2eb; }
  .shelf-book .state.warn { background:#fcf0e3; color:#974715; }
  .shelf-book .hint { margin:8px 0 0; }
  .shelf-book .book-actions { margin-top:auto; padding-top:12px; gap:4px 12px; }
  .book-actions button,.book-actions a { min-height:44px; display:inline-flex; align-items:center; justify-content:center; font-size:14px; }
  .book-actions .secondary,.book-actions .primary { padding:7px 12px; }
  .preview-textbook { gap:7px; color:#924116; background:#fcf3eb; border:1px solid #f1d9c6; }
  .book-actions .text { color:var(--dim); }
  .book-feedback { margin-top:10px; padding:9px 12px; background:#eaf2eb; border-radius:8px; color:#29543b; font-size:14px; }
  #textbook-empty { margin:0; padding:18px 0; text-align:center; color:var(--dim); font-size:15px; }
  @media(max-width:715px) {
    #textbook-list { grid-template-columns:minmax(0,1fr); gap:10px; }
    .shelf-book { padding:12px; }
    .shelf-status { min-height:44px; }
  }
  @media(max-width:410px) {
    #textbook-center { padding:12px; }
    .shelf-tools select { padding-inline:8px 24px; }
    #textbook-grade { width:100px; }
    #textbook-status { flex:1 1 142px; }
    .shelf-book .book-actions { gap:4px 9px; }
    .shelf-heading { gap:9px; }
    .shelf-heading h3 { font-size:16px; }
    .shelf-cover { width:40px; height:54px; }
  }
  @media(max-width:370px) {
    #textbook-reset { margin-left:auto; }
  }
`;

export const TEXTBOOK_CATALOG_HTML = `
  <section class="card" id="textbook-center" aria-labelledby="textbook-title" hidden>
    <div class="row"><div class="shelf-title"><h2 id="textbook-title" tabindex="-1">课本中心</h2><span id="textbook-child"></span></div>
      <button class="text" id="textbooks" aria-controls="textbook-list">查看课本目录</button>
    </div>
    <div class="shelf-help">
      <p>试听无需自备 PDF。安装时需匹配原件。</p>
      <div class="row"><a href="/parent/books">前往课本页 ›</a>
      <details><summary>安装与隐私说明</summary>
        <p>先在「课本」页放入 PDF，交给助手整理好，再回来刷新课本目录。原件匹配后点「下载并安装」。分块包里没有 PDF、配音或讲稿。安装时会另行同步与教材和老师音色匹配的已审配音。</p>
        <p><b>PDF 留在家里。</b>会员每天自动检查一次目录，不会自动下载。查看目录时只核对会员身份，家庭电脑在本机匹配原件。预览时另发分块包指纹，安装或查看更新时另发原件指纹和提取版本。手改内容不会上传。</p>
      </details></div>
    </div>
    <p class="notice" id="textbook-note" role="status" hidden></p>
    <div class="shelf-tools" id="textbook-filters" hidden>
      <select class="secondary" id="textbook-grade" aria-label="按年级筛选课本" aria-controls="textbook-list"></select>
      <select class="secondary" id="textbook-status" aria-label="按状态筛选课本" aria-controls="textbook-list"></select>
      <button class="text" id="textbook-reset" hidden>清除筛选</button>
    </div>
    <div class="shelf-status" id="textbook-info" hidden>
      <span id="textbook-count"></span><span id="textbook-checked"></span>
      <button id="textbook-badge" aria-controls="textbook-list" hidden></button>
    </div>
    <p id="textbook-empty" hidden>没有符合条件的课本，换个年级或清除筛选试试。</p>
    <div id="textbook-list"></div>
  </section>`;

export const TEXTBOOK_FILTER_JS = String.raw`
  const bookStates = {
    update: ['有更新', 'warn'], ready: ['可安装', 'active'], installed: ['已安装', 'active'],
    missing: ['缺少原件', ''], mismatch: ['原件不匹配', 'warn'],
    protected: ['保留已有内容', ''], incompatible: ['版本不兼容', 'warn']
  };
  function filterTextbooks(books, grade, state) {
    const choices = [...'一二三四五六'].map(g => g + '年级').filter(g => books.some(b => b.name.includes(g)));
    if (!choices.includes(grade)) grade = '';
    if (!books.some(b => b.state === state)) state = '';
    const byGrade = books.filter(b => b.name.includes(grade));
    const counts = Object.keys(bookStates).filter(s => books.some(b => b.state === s))
      .map(s => [s, byGrade.filter(b => b.state === s).length]);
    const rows = byGrade.filter(b => !state || b.state === state);
    return { grade, state, choices, counts, rows };
  }
`;

export const TEXTBOOK_CATALOG_JS = String.raw`
${TEXTBOOK_FILTER_JS}
  const gradeFilter = $('#textbook-grade'), statusFilter = $('#textbook-status');
  let textbooks = null, textbookNote = '', checkedAt = 0, checkGeneration = 0, checking = false;
  let entry = location.hash, restore = history.state?.textbook;
  function resetFilters() { gradeFilter.value = statusFilter.value = ''; }
  function applyFilters() {
    drawTextbooks();
    announce($('#textbook-count').textContent);
  }
  gradeFilter.onchange = statusFilter.onchange = applyFilters;
  $('#textbook-reset').onclick = () => {
    resetFilters(); applyFilters();
    (gradeFilter.hidden ? statusFilter : gradeFilter).focus();
  };
  // 安装或回退后这册可能离开当前筛选。仅在目标仍在目录时放宽筛选，保留能匹配的年级。
  function textbookRow(book) {
    if (!book) return null;
    const selector = '#textbook-list [data-source="' + CSS.escape(book.source) + '"][data-sha="' + CSS.escape(book.sha256) + '"]';
    if (!$(selector) && textbooks?.includes(book)) {
      statusFilter.value = '';
      drawTextbooks();
    }
    return $(selector);
  }
  function textbookCard(book) {
    const { name, state, source, file, sha256 } = book;
    const [label, tone] = bookStates[state];
    const hint = {
      mismatch: '同名 PDF 内容不同，请核对版本和印次。',
      incompatible: '请更新 cotutor 后再试。',
      protected: '本机已有分块或讲稿，课本中心不会覆盖。',
      update: '先逐页比较，确认后才安装。'
    }[state];
    const running = busy === 'install/' + source;
    const disabled = !!busy || !!edit;
    const active = local.session.active;
    const installed = state === 'installed';
    const version = book.localRevision == null && !installed ? '第 ' + book.revision + ' 版'
      : '本机第 ' + (book.localRevision ?? book.revision) + ' 版' + (state === 'update' ? ' → 第 ' + book.revision + ' 版' : '');
    const title = name.match(/^(.+?)([一二三四五六])年级([上下])册-(.+)$/);
    const cover = title && title[1].length <= 2 ? h('span',{class:'shelf-cover' + (title[3] === '下' ? ' second' : ''),'aria-hidden':'true'},
      title[1],h('small',{},title[2] + title[3])) : null;
    const card = h('article', {class:'shelf-book','aria-label':name,'data-state':state,'data-source':source,'data-sha':sha256},
      h('div',{class:'shelf-heading'},cover,h('div',{},
        h('div',{class:'shelf-title'},h('h3',{},title ? name.slice(0,-title[4].length-1) : name),h('span',{class:'state '+tone},label)),
        h('p',{class:'detail'},[title?.[4],version,book.pages + ' 页',sizeText(book.bytes)].filter(Boolean)
          .map(text=>h('span',{},text))))),
      book.editedPages > 0 ? h('p',{class:'detail'},'本机手改 ' + book.editedPages + ' 页') : null,
      file && file.replace(/\.pdf$/i,'') !== name ? h('p',{class:'detail'},'本机文件 · ' + file) : null,
      hint ? h('p',{class:'hint'},hint) : null);
    const actions = h('div',{class:'actions book-actions'});
    if (book.stale && active) {
      actions.append(h('button',{class:'primary refresh-book',type:'button',disabled,on:{click:()=>refreshTextbooks(book)}},'刷新课本目录'));
    } else if (state === 'update' && active) {
      actions.append(h('button',{class:'primary view-textbook-update',type:'button',disabled,
        'aria-haspopup':'dialog','aria-controls':'textbook-update',on:{click:()=>compareTextbook(book)}},'查看更新'));
    } else if (state === 'ready' && active) {
      actions.append(h('button',{class:'primary install-textbook',type:'button',disabled,
        on:{click:()=>installTextbook(book)}},running ? '正在下载并核对…' : book.error ? '重试下载并安装' : '下载并安装'));
    }
    if (book.preview && active && !book.stale) {
      const play = h('span',{'aria-hidden':'true'},'▶');
      const action = actions.childElementCount ? '预览与试听' : '预览分块与试听';
      actions.append(h('button',{class:'secondary preview-textbook',type:'button',disabled,
        'aria-label':action + ' · ' + name,'aria-description':'无需 PDF 即可试听。',
        'aria-haspopup':'dialog','aria-controls':'textbook-preview',on:{click:()=>previewTextbook(book)}},play,action));
    }
    if (file && ['installed','protected','update'].includes(state)) {
      actions.append(h('a',{href:'/parent/books?file=' + encodeURIComponent(file)},'查看分块'));
    }
    if (state === 'update' && active && !book.stale) {
      const deferred = remindLater(book);
      actions.append(h('button',{class:'text later-textbook',type:'button',disabled,on:{click:()=>{
        const later = remindLater(book,!deferred);
        book.feedback = later ? '这版在当前浏览器暂停提醒 24 小时。' : deferred ? '已恢复更新提醒。' : '浏览器无法保存提醒设置。';
        draw(); announce(book.feedback); focusBook(book);
      }}},deferred ? '恢复提醒' : '稍后提醒'));
    }
    if (book.rollback && !book.stale) {
      actions.append(h('button',{class:'secondary rollback-textbook',type:'button',disabled,on:{click:()=>rollbackTextbook(book)}},
        busy === 'rollback/'+source ? '正在回退…' : '回退到第 ' + book.rollback.revision + ' 版'));
    }
    if (actions.childElementCount) card.append(actions);
    if (book.error) card.append(h('p',{class:'feedback warn',role:'alert',tabindex:'-1'},book.error));
    else if (book.feedback) card.append(h('p',{class:'book-feedback',role:'status',tabindex:'-1'},book.feedback));
    return card;
  }

  function drawTextbooks() {
    const { active, loggedIn, problem } = local.session;
    const books = (active || problem) && textbooks || [];
    const loading = checking || busy === 'textbooks';
    const disabled = !!busy || !!edit;
    write('#textbook-child',local.child + '的书架');
    textbookBadge(active ? books : []);
    $('#textbook-badge').disabled = disabled;
    $('#textbooks').disabled = disabled || checking;
    show('#textbooks',active || !!problem || (!loggedIn && !pending));
    write('#textbooks',loading ? '正在检查目录…' : problem ? '刷新会员状态' : !active ? '去登录' : textbooks === null ? '查看课本目录' : '刷新课本目录');
    const inactiveNote = problem ? (books.length ? '正显示上次保存的目录。' : '') + '请联网后刷新会员状态。' : loggedIn ? '续期后可以查看课本目录。' : pending ? '登录确认后将自动查看目录。' : '登录家庭会员后可以查看课本目录。';
    const note = textbookNote || (!active ? inactiveNote : textbooks?.length === 0 ? '暂时没有可用的课本分块。' : '');
    write('#textbook-note',note); show('#textbook-note',!!note);
    const view = filterTextbooks(books,restore?.grade ?? gradeFilter.value,restore?.state ?? statusFilter.value);
    gradeFilter.hidden = view.choices.length < 2;
    gradeFilter.disabled = statusFilter.disabled = $('#textbook-reset').disabled = disabled;
    gradeFilter.replaceChildren(new Option('全部年级', ''), ...view.choices.map(g => new Option(g, g)));
    gradeFilter.value = view.grade;
    statusFilter.replaceChildren(new Option('全部状态', ''), ...view.counts.map(([s,n])=>new Option((s === 'protected' ? '受保护' : bookStates[s][0]) + ' (' + n + ')',s)));
    statusFilter.value = view.state;
    const filtered = !!(view.grade || view.state);
    show('#textbook-filters',!!books.length);
    show('#textbook-reset',filtered);
    show('#textbook-info',!!books.length || !!checkedAt);
    show('#textbook-empty',!!books.length && !view.rows.length);
    write('#textbook-count',(filtered ? '找到 ' + view.rows.length + ' 册，共 ' : '共 ') + books.length + ' 册');
    write('#textbook-checked',checkedAt ? '上次检查 ' + new Date(checkedAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '');
    $('#textbook-list').setAttribute('aria-busy',String(loading));
    $('#textbook-list').replaceChildren(...view.rows.map(textbookCard));
  }

  function showUpdates() {
    resetFilters();
    statusFilter.value = 'update';
    applyFilters();
    statusFilter.focus();
  }
  $('#textbook-badge').onclick = showUpdates;
  // 只在当前历史记录里记筛选和相对位置，不保存家庭资料、册名或文件指纹。
  function rememberTextbooks() {
    if (!textbooks?.length) return;
    const {top,bottom} = $('#textbook-center').getBoundingClientRect();
    if (top >= innerHeight || bottom <= 0) return;
    const textbook = { grade:gradeFilter.value, state:statusFilter.value, top };
    history.replaceState({ ...history.state, textbook },'');
  }
  addEventListener('pagehide',rememberTextbooks);
  // 同一会员页切换入口时浏览器只改片段，不会重新加载目录。
  addEventListener('hashchange',()=>{
    entry = location.hash;
    if (!['#textbook-center','#textbook-updates'].includes(entry)) return;
    restore = null;
    if (!local || checking) return;
    resetFilters(); drawTextbooks(); locateCenter();
  });
  function locateCenter() {
    if (restore && textbooks) {
      scrollBy(0,$('#textbook-center').getBoundingClientRect().top - restore.top);
      restore = null;
      entry = '';
      return;
    }
    if (!['#textbook-center','#textbook-updates'].includes(entry)) return;
    if (entry === '#textbook-updates' && textbooks?.some(b => b.state === 'update')) showUpdates();
    $('#textbook-center').scrollIntoView();
    if (textbooks) entry = '';
  }
  // 自动检查不锁定会员页。退出或刷新后丢弃旧响应，避免把上次登录的书架画回来。
  async function checkTextbooks() {
    if ((!local.session.active && !local.session.problem) || textbooks !== null) { locateCenter(); return; }
    const generation = ++checkGeneration;
    checking = true; drawTextbooks();
    const result = await api('POST',base+'/textbooks/check',{}).catch(()=>null);
    if (generation !== checkGeneration) return;
    checking = false;
    if (result?.checkedAt || result?.books.length) {
      textbooks = result.books; checkedAt = result.checkedAt || 0;
      if (local.session.active && checkedAt && Date.now()-checkedAt >= 86400000) textbookNote = '正显示上次保存的目录，请联网后刷新。';
    } else if (local.session.active) textbookNote = '自动检查未完成，可手动查看课本目录。';
    drawTextbooks(); locateCenter();
  }
  $('#textbooks').onclick = () => {
    if (local.session.active || local.session.problem) return refreshTextbooks();
    $('#label').focus();
    $('#session').scrollIntoView();
  };
  async function refreshTextbooks(book) {
    textbookNote = '';
    await run('textbooks',async()=>{
      ++checkGeneration; checking = false;
      const reconnecting = !!local.session.problem;
      try {
        if (reconnecting) {
          await readLocal();
          if (local.session.problem) { textbookNote = local.session.problem + ' 请稍后再试。'; return; }
          if (!local.session.active) { clearCatalog(); return; }
          // 登录可能已经切换。重新向家庭电脑取同一登录的目录，不能直接沿用旧会话。
          textbooks = null; checkedAt = 0;
        }
        const result = await api('POST',base+'/textbooks',{});
        textbooks = result.books;
        checkedAt = result.checkedAt || Date.now();
        announce(textbooks.length ? '找到 ' + textbooks.length + ' 册课本分块。' : '暂时没有可用的课本分块。');
      } catch(e) {
        if (!denied(e)) {
          if (reconnecting && textbooks === null) {
            const cached = await api('POST',base+'/textbooks/check',{}).catch(()=>null);
            if (cached?.checkedAt) { textbooks = cached.books; checkedAt = cached.checkedAt; }
          }
          textbookNote = message(e) + (textbooks ? ' 正显示上次保存的目录。' : '');
          if (book) book.error = textbookNote;
        }
        announce(message(e));
      }
    });
    locateCenter();
    if (!local.session.active && !local.session.problem) return $(local.session.loggedIn ? '#refresh' : '#login').focus();
    const updated = book && textbooks?.find(b=>b.source === book.source && b.extractor === book.extractor);
    const row = textbookRow(updated);
    (row?.querySelector('.feedback') || row?.querySelector('button,a') || ($('#textbooks').hidden ? $('#textbook-title') : $('#textbooks'))).focus();
  }
  async function installTextbook(book) {
    const { source, sha256 } = book;
    book.error = '';
    await run('install/'+source,async()=>{
      try {
        const result = await api('POST',base+'/textbooks/install',{source,sha256});
        book.state = 'installed';
        book.file = result.file;
        book.localRevision = result.revision; book.editedPages = 0;
        book.feedback = '已为' + local.child + '安装第 ' + result.revision + ' 版分块。';
        announce(book.feedback);
      } catch(e) {
        if (!denied(e)) {
          book.stale = e.status === 409;
          book.error = message(e);
        }
        announce(message(e));
      }
    });
    if (!local.session.active) $(local.session.loggedIn ? '#refresh' : '#login').focus();
    else focusBook(book);
  }
`;
