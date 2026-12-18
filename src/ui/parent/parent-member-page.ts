/** 家长设置里的会员内容页。登录确认在云端页面进行，家长页只接收确认链接和设备摘要。孩子端继续用原有的书架。 */
import { BRAND_FOOTER, BRAND_JS } from '../shared/brand.ts';
import { faviconLinks } from '../shared/favicon.ts';
import { pageDomJs } from '../shared/page-dom.ts';
import { MEMBER_ICON, SETTINGS_CSS, SETTINGS_HEADER } from './settings-shell.ts';
import { TEXTBOOK_PREVIEW_CSS, TEXTBOOK_PREVIEW_HTML, TEXTBOOK_PREVIEW_JS } from './parent-textbook-preview.ts';
import { TEXTBOOK_BADGE_CSS, TEXTBOOK_NOTICE_JS } from './parent-textbook-notice.ts';
import { TEXTBOOK_UPDATE_CSS, TEXTBOOK_UPDATE_HTML, TEXTBOOK_UPDATE_JS } from './parent-textbook-update.ts';

export const PARENT_MEMBER_PAGE = String.raw`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="manifest" href="/parent/manifest.webmanifest">${faviconLinks()}
<title>家长 · 会员内容</title>
<style>
${SETTINGS_CSS}
  [hidden] { display:none !important; }
  h1,h2,h3,p,dd { margin:0; }
  a { color:var(--accent); }
  input,button,select { font:inherit; }
  button { cursor:pointer; }
  button:disabled { cursor:default; }
  :focus-visible { outline:3px solid #925122; outline-offset:3px; }
  .back { display:inline-flex; align-items:center; min-height:40px; color:var(--dim); text-decoration:none; font-size:14px; }
  h1 { font-size:26px; line-height:1.3; }
  h2,h3 { font-size:18px; line-height:1.4; }
  .card { background:#fff; border:1px solid var(--line); border-radius:14px; padding:16px 18px; }
  .row,.actions,.item-title,.parts { display:flex; align-items:center; flex-wrap:wrap; gap:6px 14px; }
  .row { justify-content:space-between; }
  .hint,.detail,.parts,.state { font-size:13px; color:var(--dim); }
  .hint,.detail { margin-top:4px; }
  .state { display:flex; align-items:center; gap:6px; }
  .state::before { content:""; width:7px; height:7px; border-radius:50%; background:currentColor; }
  .state.active { color:#316447; }
  .state.warn,.warn { color:#80511b; }
  .actions { margin-top:10px; }
  .primary,.secondary { min-height:44px; border-radius:9px; padding:8px 15px; font-size:14px; font-weight:600; }
  .primary { background:#a6491c; color:#fff; border:1px solid #a6491c; }
  .secondary { background:#fbfaf7; border:1px solid #d2cabd; }
  button:disabled { background:#eeece6; border-color:#ddd9ce; color:#777268; }
  .text { background:none; border:0; padding:4px 0; min-height:40px; color:var(--accent); font-size:14px; }
  #login-form,#login-info { margin-top:12px; }
  label { font-size:14px; font-weight:600; }
  #label { width:100%; min-height:44px; padding:9px 12px; margin-top:5px; color:var(--ink); background:#fbfaf7; border:1px solid #c6c1b6; border-radius:9px; }
  #confirm-link { display:inline-flex; align-items:center; text-decoration:none; }
  .notice,.feedback { margin-top:12px; border-radius:8px; padding:10px 12px; background:#f5f3ef; font-size:14px; }
  .notice.warn,.feedback.warn { background:#fbf1df; }
  .error { display:block; color:#943d31; font-size:14px; margin-top:6px; }
  .privacy { margin-top:12px; font-size:13px; color:var(--dim); }
  .privacy b { margin-right:6px; color:var(--ink); }
  .item { border-top:1px solid #e0dbd0; margin-top:16px; padding-top:16px; overflow-wrap:anywhere; }
  .item-title { flex-wrap:nowrap; gap:10px; }
  .book-actions a { display:inline-flex; align-items:center; min-height:44px; font-size:14px; }
  .icon { flex:none; display:grid; place-items:center; width:39px; height:39px; color:var(--accent); background:#f6e9dd; border-radius:10px; }
  .edition,.parts,.blurb { margin-top:8px; }
  .blurb { font-size:15px; }
  .item > button { margin-top:12px; }
  .path { margin-top:13px; padding:10px 12px; background:#eaf2eb; color:#29543b; border-radius:8px; font-size:14px; }
  .path b { display:block; font-size:13px; margin-bottom:2px; }
  .edits { margin-top:10px; font-size:14px; }
  .edits summary { cursor:pointer; color:var(--accent); padding:7px 0; }
  .edits pre { white-space:pre-wrap; overflow-wrap:anywhere; font:13px/1.6 ui-monospace,Menlo,monospace; background:var(--paper); padding:8px; border-radius:7px; }
  .sr-only { position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); }
  @media(max-width:500px) { .card { padding:14px; } .text { min-height:44px; } }
${TEXTBOOK_PREVIEW_CSS}
${TEXTBOOK_BADGE_CSS}
${TEXTBOOK_UPDATE_CSS}
</style></head><body><main class="wrap">
  ${SETTINGS_HEADER}
  <header><a href="/parent/settings" class="back">‹ 返回设置</a><h1>会员内容</h1></header>
  <div id="loading" role="status"><span>正在读取家庭电脑上的信息…</span> <button id="reload" class="secondary" hidden>重新读取</button></div>
  <section class="card" id="session" aria-labelledby="session-title" hidden>
    <div class="row"><h2 id="session-title">家庭会员</h2><span class="state" id="session-state"></span></div>
    <p class="hint">同一系统用户下的孩子和命令行共用这次登录。每户最多同时登录两台电脑。</p>
    <div id="login-info" hidden><strong id="computer"></strong><p class="detail" id="expiry"></p><p class="detail" id="login-expiry" hidden></p></div>
    <p class="error" role="alert" id="login-error" hidden></p>
    <form id="login-form" hidden>
      <p class="hint">每户在最近 24 小时内最多换机 3 次，最近 30 天内最多 10 次。在常用电脑上重新登录不计次数。</p>
      <label for="label">电脑名称</label><input id="label" maxlength="32" autocomplete="off" spellcheck="false" value="家庭电脑" required>
      <div class="actions"><button class="primary" id="login">登录这台电脑</button></div>
    </form>
    <div class="notice" id="confirmation" hidden>
      <b id="check"></b>
      <p>在新窗口输入内测用户名和密码，核对电脑名称和核对码。确认后回到这里，登录会自动完成。链接两分钟内有效。</p>
      <div class="actions"><a id="confirm-link" target="_blank" rel="noopener noreferrer" class="primary">打开登录页</a><button class="text" id="cancel-login">取消登录</button></div>
    </div>
    <div class="actions" id="session-tools" hidden><button class="secondary" id="refresh">刷新状态</button><button class="text" id="logout">退出这台电脑</button></div>
    <div class="notice warn" id="logout-box" hidden><b>退出这台电脑？</b><p>这台电脑当前系统用户下的所有孩子都会退出。已装内容仍然可以用，下次下载要重新登录。</p><div class="actions"><button class="secondary" id="cancel-logout">取消</button><button class="text" id="confirm-logout">确认退出</button></div></div>
  </section>
  <section class="card" id="textbook-center" aria-labelledby="textbook-title" hidden>
    <div class="row"><h2 id="textbook-title">课本中心 <span id="textbook-badge" hidden></span></h2><span class="detail" id="textbook-child"></span></div>
    <p class="hint">可以先试听样课，无需自备 PDF。安装整册分块时需要匹配的原件，分块包不含 PDF、配音或讲稿。</p>
    <div class="actions">
      <button class="secondary" id="textbooks" aria-controls="textbook-list">查看课本目录</button>
      <select class="secondary" id="textbook-grade" aria-label="按年级筛选课本" aria-controls="textbook-list" hidden></select>
      <span class="detail" id="textbook-checked"></span>
    </div>
    <p class="hint">已登录的会员每天自动检查一次目录，不会自动下载。</p>
    <p class="privacy"><b>PDF 留在家里</b>查看目录时只核对会员身份，家庭电脑在本机匹配原件。预览时另发分块包指纹，安装或查看更新时另发原件指纹和提取版本。手改内容不会上传。</p>
    <p class="notice" id="textbook-note" hidden></p><div id="textbook-list"></div>
  </section>
  <section class="card" id="library" aria-labelledby="child" hidden>
    <div class="row"><h2 id="child">给当前孩子的内容</h2><span class="detail" id="grade"></span></div>
    <p class="hint" id="basis"></p>
    <div class="actions"><button class="secondary" id="catalog">查看可下载内容</button></div>
    <p class="privacy"><b>会发出去什么</b>会员服务会收到设备凭据和 cotutor 版本，查找时另发教材册名（缺册的学科用年级和学期），下载时另发所选内容的编号。</p>
    <p class="notice" id="catalog-note" hidden></p><div id="items"></div>
  </section>
  ${BRAND_FOOTER}
</main><div class="sr-only" id="announce" role="status" aria-live="polite" aria-atomic="true"></div>
${TEXTBOOK_PREVIEW_HTML}
${TEXTBOOK_UPDATE_HTML}
<script>
(() => {
${BRAND_JS}
${pageDomJs(3200)}
  const base = '/api/parent/member';
  const show = (id, visible) => { $(id).hidden = !visible; };
  const write = (id, text) => { $(id).textContent = text; };
  const announce = text => write('#announce', text);
  const message = e => e instanceof TypeError ? '连不上家庭电脑，请检查网络后重试。' : e.message;
  const grades = '一二三四五六';
  const gradeFilter = $('#textbook-grade');
  gradeFilter.onchange = () => draw();
  let local = null, catalog = null, busy = '', edit = '', loginError = '', catalogNote = '', pending = null, timer = 0;
  let textbooks = null, textbookNote = '', checkedAt = 0, checkGeneration = 0;
  const reports = new Map();
  function clearPair() { clearTimeout(timer); pending = null; $('#confirm-link').removeAttribute('href'); }
  function clearCatalog() {
    closePreview(); closeUpdate(); checkGeneration++; checkedAt = 0;
    gradeFilter.value = '';
    catalog = textbooks = null; catalogNote = textbookNote = ''; reports.clear();
  }
${TEXTBOOK_PREVIEW_JS}
${TEXTBOOK_NOTICE_JS}
${TEXTBOOK_UPDATE_JS}
  function sizeText(size) {
    const [amount, unit] = size >= 1000000 ? [size / 1000000, 'MB'] : size >= 1000 ? [size / 1000, 'KB'] : [size, 'B'];
    return amount.toLocaleString('zh-CN', { maximumFractionDigits: 1 }) + ' ' + unit;
  }
  function partsText(parts) {
    const labels = { lecture: '段视频小课堂', bundle: '个动画小课堂', workbook: '册练习册' };
    return Object.entries(labels).flatMap(([kind, label]) => {
      const count = parts.filter(p => p.kind === kind).length;
      return count ? [(count === 1 ? '一' : count) + label] : [];
    });
  }
  function editDetails(report) {
    return h('details', { class: 'edits' }, h('summary', {}, '查看保留的修改（' + report.kept.length + ' 个文件）'),
      report.kept.map(path => {
        const d = report.differences[path];
        const content = d.lines?.length ? '− 本机　+ 上架版\n' + d.lines.join('\n') :
          '本机　' + (d.local || '已删去') + '\n上架版　' + (d.incoming || '已删去');
        return h('div', {}, h('code', {}, path), h('pre', {}, content));
      }));
  }
  function itemCard(id, offer, installed) {
    const item = offer || installed, report = reports.get(id);
    const available = offer && (!installed || offer.version > installed.version);
    let version = installed ? '已装第 ' + installed.version + ' 版' : '可下载第 ' + offer.version + ' 版';
    if (installed && available) version += ' · 可更新到第 ' + offer.version + ' 版';
    const parts = partsText(item.parts);
    if (offer) parts.push(sizeText(offer.size));
    const card = h('article', {class:'item', 'data-item':id},
      h('div',{class:'item-title'}, h('span',{class:'icon',html:'${MEMBER_ICON}'},null),h('div',{},h('h3',{},item.title),h('p',{class:'detail version'},version))),
      offer ? h('p',{class:'detail edition'}, [offer.subject, offer.source.edition + grades[offer.grade - 1] + '年级' + offer.term + '册', offer.source.unit].filter(Boolean).join(' · ')) : null,
      offer?.summary ? h('p',{class:'blurb'},offer.summary) : null,
      h('div',{class:'parts'},parts.map(t => h('span',{},t))));
    if (available && local.session.active) {
      const running = busy === 'pull/' + id;
      const label = running ? '正在下载并核对…' : report?.error ? (installed ? '重试更新' : '重试下载') : installed ? '更新这一套' : '下载这一套';
      card.append(h('button',{class:'primary pull',type:'button',disabled:!!busy || !!edit,on:{click:()=>pull(id)}},label));
    }
    if (report?.error) card.append(h('p',{class:'feedback warn',role:'alert'},report.error));
    if (report?.kept?.length) card.append(h('p',{class:'feedback'},'已更新到第 ' + report.item.version + ' 版，保留了你改过的文件。'));
    if (installed) {
      const ways = [...new Set(installed.openings.map(o => ['孩子首页',o.tutor,o.label].join(' › ')))];
      if (ways.length) card.append(h('div',{class:'path',tabindex:'-1'},h('b',{},'孩子从这里打开'),ways.map(t => h('p',{},t))));
      if (!ways.length || installed.lectureUnavailable) {
        const note = ways.length ? '这一套还有小课堂没显示在孩子首页。' : '已装好。当前孩子首页还没有对应入口。';
        card.append(h('div',{class:'notice',tabindex:'-1'},note,h('a',{href:'/parent/home'},'查看家长端的首页设置')));
      }
    }
    if (report?.kept?.length) card.append(editDetails(report));
    return card;
  }

  function textbookCard(book) {
    const { name, state, source, file } = book;
    const [label, hint] = {
      missing: ['缺少原件', (book.preview ? '无需 PDF 即可试听。' : '') + '安装分块前，请先在「课本」页放入这册 PDF，交给助手整理好，再回来刷新课本目录。'],
      mismatch: ['原件不匹配', '本机同名教材的内容与这份分块不符。请核对版本和印次。'],
      incompatible: ['版本不兼容', '请更新 cotutor 后再试。'],
      protected: ['保留已有内容', '本机已有分块或讲稿，课本中心不会覆盖。'],
      ready: ['原件已匹配', ''],
      installed: ['已安装', '分块已装好，可以离线使用。'],
      update: ['有新版', '点「查看更新」下载新版，逐页比较后再决定是否安装。']
    }[state];
    const running = busy === 'install/' + source;
    const disabled = !!busy || !!edit;
    const active = local.session.active;
    const installed = state === 'installed';
    const version = book.localRevision == null && !installed ? '第 ' + book.revision + ' 版'
      : '本机第 ' + (book.localRevision ?? book.revision) + ' 版' + (state === 'update' ? ' → 新版第 ' + book.revision + ' 版' : '');
    const card = h('article', {class:'item', 'data-state':state, 'data-source':source},
      h('div',{class:'row'},h('h3',{},name),h('span',{class:'state ' + (['ready','installed'].includes(state) ? 'active' : 'warn')},label)),
      h('p',{class:'detail'}, '基础分块 · ' + version + ' · ' + book.pages + ' 页 · ' + sizeText(book.bytes)),
      book.editedPages != null || installed ? h('p',{class:'detail'},'本机手改 ' + (book.editedPages ?? 0) + ' 页') : null,
      file && file.replace(/\.pdf$/i,'') !== name ? h('p',{class:'detail'},'本机文件 · ' + file) : null,
      hint && active ? h('p',{class:'blurb'},hint) : null);
    const actions = h('div',{class:'actions book-actions'});
    if (state === 'update' && active) {
      actions.append(h('button',{class:'primary view-textbook-update',type:'button',disabled,
        'aria-haspopup':'dialog','aria-controls':'textbook-update',on:{click:()=>compareTextbook(book)}},'查看更新'));
    }
    if (book.preview && active) {
      actions.append(h('button',{class:'secondary preview-textbook',type:'button',disabled,
        'aria-haspopup':'dialog','aria-controls':'textbook-preview',on:{click:()=>previewTextbook(book)}},'预览分块与试听'));
    }
    if (state === 'ready' && active) {
      actions.append(h('button',{class:'primary install-textbook',type:'button',disabled,
        on:{click:()=>installTextbook(book)}},running ? '正在下载并核对…' : book.error ? '重试下载并安装' : '下载并安装'));
    } else if (state !== 'incompatible') {
      const opened = file && ['installed','protected','update'].includes(state);
      const href = opened ? '/parent/books?file=' + encodeURIComponent(file) : '/parent/books';
      actions.append(h('a',{href},opened ? '查看分块' : '前往课本页'));
    }
    if (state === 'update' && active) {
      const deferred = remindLater(book);
      actions.append(h('button',{class:'text later-textbook',type:'button',disabled,on:{click:()=>{
        const later = remindLater(book,!deferred);
        book.feedback = later ? '这版在当前浏览器暂停提醒 24 小时。' : deferred ? '已恢复更新提醒。' : '浏览器无法保存提醒设置。';
        draw(); announce(book.feedback); focusBook(book);
      }}},deferred ? '恢复提醒' : '稍后提醒'));
    }
    if (book.rollback) {
      actions.append(h('button',{class:'secondary rollback-textbook',type:'button',disabled,on:{click:()=>rollbackTextbook(book)}},
        busy === 'rollback/'+source ? '正在回退…' : '回退到第 ' + book.rollback.revision + ' 版'));
    }
    if (actions.childElementCount) card.append(actions);
    if (book.error) card.append(h('p',{class:'feedback warn',role:'alert',tabindex:'-1'},book.error));
    else if (book.feedback) card.append(h('p',{class:'book-feedback',role:'status',tabindex:'-1'},book.feedback));
    return card;
  }

  function draw() {
    if (!local) return;
    const { loggedIn, active, problem, label, slots, coverageEnd, sessionExpiresAt, sessionMaxEnd } = local.session;
    write('#title',local.title); document.title = local.title + ' · 家长 · 会员内容';
    show('#session',true); show('#library',true); show('#textbook-center',true);
    write('#session-state',problem ? '状态待确认' : pending ? '等待确认' : active ? '已登录' : loggedIn ? '会员已到期' : '未登录');
    $('#session-state').className = 'state' + (active ? ' active' : loggedIn || problem ? ' warn' : '');
    show('#login-info',!!loggedIn);
    if (loggedIn) {
      write('#computer',label + ' · 电脑名额 ' + slots + '/2');
      const date = value => new Date(value).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hourCycle:'h23'});
      write('#expiry',active ? '会员有效至 ' + date(coverageEnd) + '（北京时间）' : '会员已到期，续期后可以重新下载。');
      show('#login-expiry',!!sessionExpiresAt);
      if (sessionExpiresAt) {
        const sliding = sessionMaxEnd && Date.parse(sessionExpiresAt) < Date.parse(sessionMaxEnd);
        write('#login-expiry','本机登录有效至 ' + date(sessionExpiresAt) + '（北京时间）。' +
          (sliding ? '联网使用会员功能会自动延长登录，最迟 ' + date(sessionMaxEnd) + ' 需重新登录。' : '届时需重新登录。'));
      }
    }
    show('#login-error',!!(loginError || problem)); write('#login-error',loginError || problem || '');
    show('#session-tools',!pending && !edit && (!!loggedIn || !!problem));
    show('#logout',!!loggedIn); show('#logout-box',edit === 'logout');
    show('#login-form',!loggedIn && !problem && !pending); show('#confirmation',!!pending);
    if (pending) {
      write('#check','核对码 ' + pending.check);
      $('#confirm-link').href = pending.link;
    }
    for (const id of ['#refresh','#logout','#label','#login','#cancel-login','#confirm-logout','#cancel-logout']) $(id).disabled = !!busy;
    write('#login',busy === 'login' ? '正在准备登录…' : '登录这台电脑');
    write('#textbook-child','给' + local.child + '安装');
    textbookBadge(active && textbooks || []);
    write('#textbook-checked',checkedAt ? '上次检查 ' + new Date(checkedAt).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}) : '');
    $('#textbooks').disabled = !active || !!busy || !!edit;
    write('#textbooks',busy === 'textbooks' ? '正在匹配本机原件…' : textbooks === null ? '查看课本目录' : '刷新课本目录');
    const inactiveNote = problem ? (textbooks ? '正显示上次保存的目录。' : '') + '请联网后刷新会员状态。' : loggedIn ? '续期后可以查看课本目录。' : '登录家庭会员后可以查看课本目录。';
    const booksNote = textbookNote || (!active ? inactiveNote : textbooks?.length === 0 ? '暂时没有可用的课本分块。' : '');
    write('#textbook-note',booksNote); show('#textbook-note',!!booksNote);
    const visibleBooks = (active || problem) && textbooks ? textbooks : [];
    const choices = [...grades].map(g => g + '年级').filter(g => visibleBooks.some(b => b.name.includes(g)));
    const selected = choices.length > 1 && choices.includes(gradeFilter.value) ? gradeFilter.value : '';
    gradeFilter.hidden = choices.length < 2;
    gradeFilter.disabled = !!busy || !!edit;
    gradeFilter.replaceChildren(new Option('全部年级', ''), ...choices.map(g => new Option(g, g)));
    gradeFilter.value = selected;
    $('#textbook-list').replaceChildren(...visibleBooks.filter(b => b.name.includes(selected)).map(textbookCard));
    write('#child','给' + local.child + '的内容');
    const match = local.match;
    const grade = match.grade ? grades[match.grade-1] + '年级' + match.term + '学期' : '';
    write('#grade',grade);
    const basis = match.books.length ? '按已放好的教材查找：' + match.books.join('、') + '。' : '';
    write('#basis',basis + (grade ? (basis ? '缺课本的学科按' : '还没有认出的课本，按') + grade + '查找。' : basis ? '' : '家长放好教材或在孩子档案里填好学期后，就能按教材查找。'));
    $('#catalog').disabled = !active || !!busy || !!edit;
    write('#catalog',busy === 'catalog' ? '正在查找…' : catalog === null ? '查看可下载内容' : '重新查看目录');
    const note = catalogNote || (!active ? (loggedIn || problem ? '已装的内容仍可以使用。' : '登录后可以查找新内容。已装的内容仍可以使用。') : catalog?.length === 0 ? '当前教材还没有能下载的内容，以后可以再来查看。' : '');
    write('#catalog-note',note); show('#catalog-note',!!note);
    const installed = new Map(local.installed.map(i=>[i.id,i]));
    const offers = new Map((catalog || []).map(i=>[i.id,i]));
    const ids = new Set([...offers.keys(),...installed.keys()]);
    $('#items').replaceChildren(...Array.from(ids,id=>itemCard(id,offers.get(id),installed.get(id))));
  }
  async function readLocal() {
    local = await api('GET',base);
    show('#loading',false);
  }
  async function load() {
    try {
      await readLocal(); draw(); void checkTextbooks();
      if (location.hash === '#textbook-center') $('#textbook-center').scrollIntoView();
    }
    catch(e) { show('#loading',true); $('#loading span').textContent = message(e); show('#reload',true); }
  }
  // 检查目录不阻塞登录和原来的内容目录。手动刷新或退出登录后，放弃过期响应。
  async function checkTextbooks() {
    if ((!local.session.active && !local.session.problem) || textbooks !== null) return;
    const generation = ++checkGeneration;
    const result = await api('POST',base+'/textbooks/check',{}).catch(()=>null);
    if (generation !== checkGeneration) return;
    if (result?.checkedAt || result?.books.length) {
      textbooks = result.books; checkedAt = result.checkedAt || 0;
      if (local.session.active && checkedAt && Date.now()-checkedAt >= 86400000) textbookNote = '正显示上次保存的目录，请联网后刷新。';
    } else if (local.session.active) textbookNote = '自动检查未完成，可手动查看课本目录。';
    draw();
  }
  function denied(e) {
    if (e.status === 401 && ['unauthorized','missing_session'].includes(e.body?.error)) {
      local.session = { loggedIn:false, active:false };
    } else if (e.status === 403 && e.body?.error === 'membership_expired') {
      local.session.active = false;
    } else return false;
    clearCatalog();
    catalogNote = e.message + ' 已装的内容仍可以使用。';
    return true;
  }
  async function run(name, task) {
    if (busy) return;
    busy = name; draw();
    try { await task(); }
    finally { busy = ''; draw(); }
  }
  $('#textbooks').onclick = () => run('textbooks',async()=>{
    ++checkGeneration; textbookNote = '';
    try {
      const result = await api('POST',base+'/textbooks',{});
      textbooks = result.books;
      checkedAt = result.checkedAt || Date.now();
      announce(textbooks.length ? '找到 ' + textbooks.length + ' 册课本分块。' : '暂时没有可用的课本分块。');
    } catch(e) {
      if (!denied(e)) textbookNote = message(e) + (textbooks ? ' 正显示上次保存的目录。' : '');
      announce(message(e));
    }
  });
  async function installTextbook(book) {
    const { source, sha256 } = book;
    book.error = '';
    await run('install/'+source,async()=>{
      try {
        const result = await api('POST',base+'/textbooks/install',{source,sha256});
        book.state = 'installed';
        book.file = result.file;
        book.localRevision = result.revision; book.editedPages = 0;
        announce('已为' + local.child + '安装「' + book.name + '」的基础分块。');
      } catch(e) {
        if (e.status === 409) {
          textbooks = [];
          textbookNote = message(e);
        } else if (!denied(e)) book.error = message(e);
        announce(message(e));
      }
    });
    const row = $('#textbook-list [data-source="' + CSS.escape(source) + '"]');
    (row?.querySelector('a,.install-textbook') || $('#textbooks')).focus();
  }
  $('#catalog').onclick = async () => {
    catalogNote = '';
    await run('catalog',async()=>{
      try {
        const found = await api('POST',base+'/catalog',{});
        catalog = found.items; local.match = found.match;
        announce(catalog.length ? '找到 ' + catalog.length + ' 套内容。' : '当前教材还没有能下载的内容。');
      } catch(e) {
        if (!denied(e)) { catalog = null; catalogNote = message(e); }
        announce(catalogNote);
      }
    });
  };
  async function pull(id) {
    reports.delete(id);
    await run('pull/'+id,async()=>{
      try {
        const result = await api('POST',base+'/pull',{id});
        reports.set(id,result);
        catalog = catalog?.map(i => i.id === id ? result.item : i) ?? null;
        const prior = local.installed.find(i=>i.id === id);
        local.installed = [...local.installed.filter(i=>i.id !== id),{...result.item,openings:prior?.openings || []}];
        announce('已装好「' + result.item.title + '」第 ' + result.item.version + ' 版。');
        await load();
      } catch(e) {
        if (!denied(e)) reports.set(id,{error:message(e)});
        announce(message(e));
      }
    });
    const row = $('#items [data-item="' + CSS.escape(id) + '"]');
    (row?.querySelector('.path') || row?.querySelector('.pull') || row?.querySelector('.notice'))?.focus();
  }
  $('#refresh').onclick = () => run('refresh',async()=>{ loginError = ''; clearCatalog(); await load(); });
  $('#logout').onclick = () => { edit = 'logout'; draw(); $('#cancel-logout').focus(); };
  $('#cancel-logout').onclick = () => { edit = ''; draw(); $('#logout').focus(); };
  $('#confirm-logout').onclick = () => run('logout',async()=>{
    loginError = '';
    try {
      local.session = await api('POST',base+'/logout',{});
      edit = ''; clearCatalog(); announce('这台电脑已退出。');
    } catch(e) { loginError = message(e); }
  });
  async function poll() {
    if (!pending) return;
    const { attemptId } = pending;
    await run('poll',async()=>{
      try {
        const result = await api('POST',base+'/login/poll',{attemptId});
        if (pending?.attemptId !== attemptId) return;
        if (result.waiting) { timer = setTimeout(poll,2000); return; }
        local.session = result; clearPair(); clearCatalog(); announce('已登录这台电脑。'); void checkTextbooks();
      } catch(e) {
        if (pending?.attemptId === attemptId) { clearPair(); loginError = message(e); }
      }
    });
  }
  $('#login-form').onsubmit = event => {
    event.preventDefault();
    run('login',async()=>{
      loginError = '';
      try {
        pending = await api('POST',base+'/login/start',{label:$('#label').value.trim()});
        timer = setTimeout(poll,2000);
        announce('请打开登录页，核对 ' + pending.check);
      } catch(e) { loginError = message(e); await load(); }
    });
  };
  $('#cancel-login').onclick = () => run('cancel',async()=>{
    const { attemptId } = pending;
    clearPair();
    try { await api('POST',base+'/login/cancel',{attemptId}); }
    catch(e) { if (e.status !== 410) loginError = message(e); }
  });
  $('#reload').onclick = load;
  addEventListener('pagehide',clearPair);
  addEventListener('pageshow',e=>{ if (e.persisted) { clearCatalog(); edit = loginError = ''; load(); } });
  load();
})();
</script></body></html>`;
