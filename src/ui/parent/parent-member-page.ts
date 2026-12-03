/** 家长设置里的会员内容页。进页只读家庭电脑，家长主动查找或下载才会联系会员服务。孩子端继续用原有的书架。 */
import { BRAND_FOOTER, BRAND_JS } from '../shared/brand.ts';
import { faviconLinks } from '../shared/favicon.ts';
import { pageDomJs } from '../shared/page-dom.ts';
import { MEMBER_ICON, SETTINGS_CSS, SETTINGS_HEADER } from './settings-shell.ts';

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
  input,button { font:inherit; }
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
  #code-form,#license-info { margin-top:12px; }
  label { font-size:14px; font-weight:600; }
  #code { width:100%; min-height:44px; padding:9px 12px; margin-top:5px; color:var(--ink); background:#fbfaf7; border:1px solid #c6c1b6; border-radius:9px; }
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
</style></head><body><main class="wrap">
  ${SETTINGS_HEADER}
  <header><a href="/parent/settings" class="back">‹ 返回设置</a><h1>会员内容</h1></header>
  <div id="loading" role="status"><span>正在读取家庭电脑上的信息…</span> <button id="reload" class="secondary" hidden>重新读取</button></div>
  <section class="card" id="license" aria-labelledby="license-title" hidden>
    <div class="row"><h2 id="license-title">家庭激活码</h2><span class="state" id="license-state"></span></div>
    <p class="hint">激活码由运行 cotutor 的家庭电脑保存，这台电脑上的孩子共用。</p>
    <div id="license-info" hidden><strong id="license-date"></strong><p class="detail" id="license-id"></p></div>
    <p class="error" id="license-problem" hidden></p>
    <div class="actions" id="license-tools" hidden><button class="text" id="replace">换一张码</button><button class="text" id="forget">忘记本机的码</button></div>
    <form id="code-form" autocomplete="off" hidden><label for="code">激活码</label><input id="code" type="password" maxlength="4096" autocomplete="off" spellcheck="false" placeholder="粘贴完整的激活码" aria-describedby="code-error" required>
      <p class="error" role="alert" id="code-error" hidden></p>
      <div class="actions"><button class="primary" id="activate" type="submit">激活这张码</button><button type="button" class="text" id="cancel-code" hidden>取消换码</button></div>
    </form>
    <div class="notice warn" id="forget-box" hidden><b>忘记这台电脑上的激活码？</b><p>所有孩子共用这张码。已装好的内容仍然可以用，下次下载要重新激活。</p><div class="actions"><button class="secondary" id="cancel-forget">取消</button><button class="text" id="confirm-forget">确认忘记</button></div></div>
  </section>
  <section class="card" id="library" aria-labelledby="child" hidden>
    <div class="row"><h2 id="child">给当前孩子的内容</h2><span class="detail" id="grade"></span></div>
    <p class="hint" id="basis"></p>
    <div class="actions"><button class="secondary" id="catalog">查看可下载内容</button></div>
    <p class="privacy"><b>会发出去什么</b>会员服务会收到激活码和 cotutor 版本，查找时另发教材册名（缺册的学科用年级和学期），下载时另发所选内容的编号。</p>
    <p class="notice" id="catalog-note" hidden></p><div id="items"></div>
  </section>
  ${BRAND_FOOTER}
</main><div class="sr-only" id="announce" role="status" aria-live="polite" aria-atomic="true"></div>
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
  let local = null, catalog = null, busy = '', edit = '', refusal = '', codeError = '', catalogNote = '';
  const reports = new Map();
  function clearCode() { $('#code').value = ''; codeError = ''; }
  function clearCatalog() { catalog = null; catalogNote = ''; reports.clear(); }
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
    if (offer) {
      const size = offer.size;
      const [amount, unit] = size >= 1000000 ? [size / 1000000, 'MB'] : size >= 1000 ? [size / 1000, 'KB'] : [size, 'B'];
      parts.push(amount.toLocaleString('zh-CN', { maximumFractionDigits: 1 }) + ' ' + unit);
    }
    const card = h('article', {class:'item', 'data-item':id},
      h('div',{class:'item-title'}, h('span',{class:'icon',html:'${MEMBER_ICON}'},null),h('div',{},h('h3',{},item.title),h('p',{class:'detail version'},version))),
      offer ? h('p',{class:'detail edition'}, [offer.subject, offer.source.edition + grades[offer.grade - 1] + '年级' + offer.term + '册', offer.source.unit].filter(Boolean).join(' · ')) : null,
      offer?.summary ? h('p',{class:'blurb'},offer.summary) : null,
      h('div',{class:'parts'},parts.map(t => h('span',{},t))));
    if (available && local.license.active && !refusal) {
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

  function draw() {
    if (!local) return;
    const license = local.license, hasCode = !!(license.exp || license.problem);
    const active = license.active && !refusal;
    const expired = license.exp && !license.active;
    write('#title',local.title); document.title = local.title + ' · 家长 · 会员内容';
    show('#license',true); show('#library',true);
    write('#license-state',refusal || (license.problem ? '需要换码' : expired ? '已到期' : active ? '本机已激活' : '未激活'));
    $('#license-state').className = 'state' + (active ? ' active' : hasCode ? ' warn' : '');
    show('#license-info',!!license.exp);
    const [year, month, day] = (license.exp || '').split('-').map(Number);
    const date = year + ' 年 ' + month + ' 月 ' + day + ' 日';
    write('#license-date',license.exp ? (expired ? '有效期已于 ' + date + '结束。' : '有效至 ' + date + '（含当天）') : '');
    write('#license-id',(license.tier === 'basic' ? '基础会员' : (license.tier || '')) + ' · 编号尾号 ' + (license.tail || ''));
    show('#license-problem',!!license.problem); write('#license-problem',license.problem || '');
    show('#license-tools',hasCode && !edit);
    show('#code-form',!hasCode || edit === 'replace'); show('#cancel-code',edit === 'replace');
    show('#forget-box',edit === 'forget');
    for (const id of ['#replace','#forget','#activate','#cancel-code','#confirm-forget','#cancel-forget','#code']) $(id).disabled = !!busy;
    write('#activate',busy === 'activate' ? '正在激活…' : '激活这张码');
    write('#code-error',codeError); show('#code-error',!!codeError);
    $('#code').setAttribute('aria-invalid', String(!!codeError));
    write('#child','给' + local.child + '的内容');
    const match = local.match;
    const grade = match.grade ? grades[match.grade-1] + '年级' + match.term + '学期' : '';
    write('#grade',grade);
    const basis = match.books.length ? '按已放好的教材查找：' + match.books.join('、') + '。' : '';
    write('#basis',basis + (grade ? (basis ? '缺课本的学科按' : '还没有认出的课本，按') + grade + '查找。' : basis ? '' : '家长放好教材或在孩子档案里填好学期后，就能按教材查找。'));
    $('#catalog').disabled = !active || !!busy || !!edit;
    write('#catalog',busy === 'catalog' ? '正在查找…' : catalog === null ? '查看可下载内容' : '重新查看目录');
    const note = catalogNote || (!active ? (hasCode ? '换一张有效的码就能继续下载。已装的内容可以继续用。' : '激活后可以查看可下载内容。') : catalog?.length === 0 ? '当前教材还没有能下载的内容，以后可以再来查看。' : '');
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
    try { await readLocal(); draw(); }
    catch(e) { show('#loading',true); $('#loading span').textContent = message(e); show('#reload',true); }
  }
  function denied(e) {
    if (e.status !== 401) return false;
    const reason = e.body?.error;
    if (!['revoked','expired','missing_code','code'].includes(reason)) return false;
    clearCatalog();
    refusal = reason === 'revoked' ? '已被吊销' : reason === 'expired' ? '已到期' : '需要激活';
    catalogNote = e.message + ' 已装的内容可以继续用。';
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
  $('#replace').onclick = () => { clearCode(); edit = 'replace'; draw(); $('#code').focus(); };
  $('#cancel-code').onclick = () => { clearCode(); edit = ''; draw(); $('#replace').focus(); };
  $('#forget').onclick = () => { edit = 'forget'; draw(); $('#cancel-forget').focus(); };
  $('#cancel-forget').onclick = () => { edit = ''; draw(); $('#forget').focus(); };
  $('#confirm-forget').onclick = async () => {
    await run('forget',async()=>{
      try {
        local.license = await api('DELETE',base+'/activation',{});
        edit = refusal = ''; clearCatalog(); clearCode(); announce('家庭电脑已忘记这张码。');
      } catch(e) { catalogNote = message(e); announce(catalogNote); }
    });
    if (!edit) $('#code').focus();
  };
  $('#code-form').onsubmit = async event => {
    event.preventDefault();
    const code = $('#code').value.trim();
    codeError = '';
    await run('activate',async()=>{
      try {
        local.license = await api('PUT',base+'/activation',{code});
        edit = refusal = ''; clearCode(); clearCatalog(); announce('已在家庭电脑激活。');
      } catch(e) { codeError = message(e); }
    });
    (codeError ? $('#code') : $('#catalog')).focus();
  };
  $('#reload').onclick = load;
  addEventListener('pagehide',clearCode);
  addEventListener('pageshow',e=>{ if (e.persisted) { clearCatalog(); edit = refusal = ''; load(); } });
  load();
})();
</script></body></html>`;
