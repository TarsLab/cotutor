/** 家长设置里的会员内容页。登录确认在云端页面进行，家长页只接收确认链接和设备摘要。孩子端继续用原有的书架。 */
import { BRAND_FOOTER, BRAND_JS } from '../shared/brand.ts';
import { faviconLinks } from '../shared/favicon.ts';
import { pageDomJs } from '../shared/page-dom.ts';
import { MEMBER_ICON, SETTINGS_CSS, SETTINGS_HEADER } from './settings-shell.ts';
import { TEXTBOOK_CATALOG_CSS, TEXTBOOK_CATALOG_HTML, TEXTBOOK_CATALOG_JS } from './parent-textbook-catalog.ts';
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
  select.secondary {
    appearance:none; cursor:pointer; height:44px; min-width:0; padding:7px 28px 7px 10px; font-size:16px; font-weight:500; color:var(--ink);
    background:#fbfaf7 url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%236b675f' stroke-width='1.7' fill='none'/%3E%3C/svg%3E") no-repeat right 9px center;
  }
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
${TEXTBOOK_CATALOG_CSS}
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
${TEXTBOOK_CATALOG_HTML}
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
  let local = null, catalog = null, busy = '', edit = '', loginError = '', catalogNote = '', pending = null, timer = 0;
  const reports = new Map();
  function clearPair() { clearTimeout(timer); pending = null; $('#confirm-link').removeAttribute('href'); }
  function clearCatalog() {
    closePreview(); closeUpdate(); checkGeneration++; checkedAt = 0;
    checking = false; resetFilters(); restore = null;
    if (history.state?.textbook) history.replaceState({ ...history.state, textbook:null },'');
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

${TEXTBOOK_CATALOG_JS}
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
    drawTextbooks();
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
    }
    catch(e) { show('#loading',true); $('#loading span').textContent = message(e); show('#reload',true); }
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
      edit = ''; entry = ''; clearCatalog(); announce('这台电脑已退出。');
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
  addEventListener('pageshow',e=>{
    if (!e.persisted) return;
    const previous = history.state?.textbook;
    clearCatalog(); edit = loginError = ''; local = null;
    restore = previous;
    for (const id of ['#session','#textbook-center','#library','#reload']) show(id,false);
    show('#loading',true);
    load();
  });
  load();
})();
</script></body></html>`;
