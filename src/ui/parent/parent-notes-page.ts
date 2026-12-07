/**
 * 家长只读的笔记页。桌面并排显示分类与笔记，手机在两者间切换。
 * HTML 正文由服务端 Markdown 渲染器生成；其余文件名、检查、给助手的话都作为文字摆上去。
 */
import { faviconLinks } from '../shared/favicon.ts';
import { BRAND_CSS, BRAND_JS, titleLogo } from '../shared/brand.ts';
import { pageDomJs } from '../shared/page-dom.ts';

export const PARENT_NOTES_PAGE = String.raw`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
${faviconLinks()}<title>家长 · 笔记</title><style>
*{box-sizing:border-box}body{margin:0;background:#f6f5f1;color:#2b2b2b;font:16px/1.5 -apple-system,"PingFang SC","Hiragino Sans GB",sans-serif}
main{max-width:1140px;margin:auto;padding:20px 20px 64px}button,textarea{font:inherit}button,.btn{border:1px solid #e2dfd6;border-radius:9px;background:white;color:#2b2b2b;padding:7px 13px;font-size:14px;cursor:pointer;text-decoration:none}
button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid #ad501d;outline-offset:2px}a{color:#934315}
.top,.brand,nav,.dochead,.locked .command,.dialoghead{display:flex;align-items:center;gap:10px}.top{gap:20px;margin-bottom:16px}.brand{font-size:20px;font-weight:650;gap:7px}.brand svg{width:28px;height:28px}nav{padding:3px;gap:0;background:#e9e6de;border-radius:12px;width:min(435px,52%)}nav a{flex:1;white-space:nowrap;text-align:center;color:#615e57;text-decoration:none;font-size:15px;padding:7px 0;border-radius:9px}nav a[aria-current]{background:white;font-weight:650;color:#262521;box-shadow:0 1px 2px #0001}.dev{margin-left:auto;color:#655f55}
.layout{display:grid;grid-template-columns:250px minmax(0,1fr);align-items:start;gap:16px}.sidebar,article,.locked{background:white;border-radius:14px;min-width:0}.sidebar{padding:3px 0 12px}.sidegroup{margin:10px 0 0}.groupname{font-size:13px;color:#6b675f;padding:2px 14px 4px;margin:0;font-weight:500}.sidebar details>summary{cursor:pointer;padding:6px 14px;color:#57534b;font-size:14px}.sidebar details details{margin-left:12px}.nrow{display:flex;align-items:center;gap:6px;min-height:34px;padding:5px 14px;text-decoration:none;color:inherit;font-size:14.5px;overflow-wrap:anywhere}.nrow.sub{padding-left:26px}.nrow.current{background:#f7e8de;color:#883e18;font-weight:600}.nrow:hover{background:#f6f1eb}.nrow small{font-size:12px;color:#726b60;margin-left:auto;white-space:nowrap}.warn-dot{display:inline-block;flex:none;width:7px;height:7px;border-radius:50%;background:#cb801a}.tree{margin-top:8px}.tree .nrow{font-size:13px}.muted,.path{color:#69655d}.path{font:13px/1.6 ui-monospace,Menlo,monospace;overflow-wrap:anywhere}.dochead{padding:14px 22px;border-bottom:1px solid #eeeae2;flex-wrap:wrap}.dochead .grow{flex:1;min-width:130px}.dochead h1,.dialoghead h2{margin:0;font-size:20px;overflow-wrap:anywhere}.primary{background:#b6541e;color:white;border-color:#b6541e;font-weight:600}.use,.warning{padding:10px 22px;font-size:14px;overflow-wrap:anywhere}.use{background:#edf4eb;color:#235e3b}.warning{color:#80440b;background:#fff2e4}.fresh{background:#e2f3e6;color:#28723e;font-size:12px;margin-left:6px;padding:2px 6px;border-radius:6px}
.md{padding:4px 22px 20px;font-size:15.5px;line-height:1.75;overflow-wrap:anywhere;min-width:0}.md h1,.md h2,.md h3,.md h4,.md h5,.md h6{line-height:1.4;margin:18px 0 6px;scroll-margin-top:12px}.md h1{font-size:22px}.md h2{font-size:18px}.md h3{font-size:16px}.md p,.md ul,.md ol{margin:8px 0}.md ul,.md ol{padding-left:22px}.md a{color:#7443ac}.properties{display:grid;grid-template-columns:minmax(70px,130px) minmax(0,1fr);gap:5px 14px;background:#faf9f6;border-radius:10px;margin:10px 0 20px;padding:13px 20px;font-size:14px}.properties dt{font-family:ui-monospace,monospace;color:#625e55}.properties dd{margin:0}.prop-line{grid-column:1/-1}.md blockquote{margin:10px 0;border-left:3px solid #ccc;padding:6px 14px}.md .callout{border:0;background:#eef2fb;border-radius:10px;padding:10px 14px}.callout b{color:#305c96}.md img,.md iframe{max-width:100%;height:auto}.md iframe{width:100%;height:70dvh;border:0}.md figure{margin:15px 0}.md figcaption{color:#69655d}.read-cut{display:flex;align-items:center;gap:8px;color:#9d481c;font-size:13px;margin:12px 0}.read-cut:before,.read-cut:after{content:"";flex:1;border-top:1px dashed #ce916f}.faded{opacity:.52}.observation{background:#eaf1e6}.origin{display:inline-block;margin:3px 0 3px 6px;border-radius:6px;padding:2px 7px;background:#e9f1fc;color:#24568a!important;text-decoration:none;font:13px/1.55 inherit;font-size:13px;font-weight:400}.origin.manual{color:#69645d!important;background:#f0ede7}.md h2 .origin{float:right}.mem li{border-bottom:1px solid #eeeae2;padding:6px 0}.mem li:has(.origin){display:flex;align-items:baseline;justify-content:space-between;gap:8px}.mem li .origin{flex-shrink:0;max-width:52%}.md .unresolved{color:#89857e}.md pre,.command,.prompt{white-space:pre-wrap;overflow-wrap:anywhere;padding:10px 14px;border-radius:9px;background:#f4f2ed}.md .table-wrap{overflow-x:auto}.md table{border-collapse:collapse}.md td,.md th{border:1px solid #e1ded6;padding:4px 9px}.md hr{border:0;border-top:1px solid #dedbd4}
.locked{max-width:630px;margin:clamp(65px,17vh,145px) auto 0;padding:32px}.locked h1{font-size:22px}.locked p{margin:12px 0}.locked .command{background:#292827;color:white;justify-content:space-between}.locked small{color:#666055}.lock-icon{width:31px;height:34px;color:#ad501d}
dialog{border:0;border-radius:17px;padding:0;background:#f6f5f1;color:inherit;width:min(860px,calc(100% - 28px));max-height:90dvh;box-shadow:0 16px 65px #231d1640}dialog::backdrop{background:#24221bb0}.dialoghead{justify-content:space-between;padding:15px 22px;background:white;position:sticky;top:0}.dialogbody{padding:0 22px 18px}.dialogbody>p{font-size:14px;color:#666157}.step{position:relative;padding:14px 15px 15px 58px;background:white;border-radius:12px;margin:10px 0}.step b{font-size:15px}.step .num{position:absolute;left:16px;top:13px;border-radius:50%;background:#2b2a28;color:white;width:26px;height:26px;display:grid;place-items:center;font-size:14px}.step textarea{display:block;width:100%;margin-top:8px;min-height:82px;padding:10px;border:1px solid #dedad1;border-radius:8px}.step code{background:#f3f1ed;padding:6px;overflow-wrap:anywhere}.step .btn{margin:7px}.prompt{font-size:14px}.back,.phone-actions{display:none}#toast{position:fixed;z-index:3;bottom:20px;left:50%;transform:translateX(-50%);background:#292827;color:white;padding:8px 14px;border-radius:9px;opacity:0;pointer-events:none}#toast.on{opacity:1}
[hidden]{display:none!important}${BRAND_CSS}
@media(max-width:720px){main{padding:14px 12px 40px}.top{flex-wrap:wrap;gap:8px}nav{width:100%;order:3}.layout{display:block}.layout article{display:none}body.reading .top,body.reading .sidebar{display:none}body.reading article{display:block}body.reading .phone-actions{display:flex;justify-content:space-between;align-items:center;margin:10px 0}.back{display:inline;color:#a4491d}.dochead{padding:10px 6px;background:#f6f5f1}.dochead h1{font-size:19px}.dochead .primary{display:none}.use,.warning,.md{padding-left:14px;padding-right:14px}.md{font-size:15px}.locked{padding:20px;margin-top:11vh}.dialogbody{padding:0 12px 14px}.step{padding-left:45px}.step .num{left:10px}.path{font-size:12px}.origin{font-size:12px}.dochead .btn{font-size:12px}}
</style></head><body><main>
<header class="top"><div class="brand"><span id="ct-mark" class="ct-draw ct-hover">${titleLogo(true)}</span>家长</div><nav aria-label="家长端"><a href="/parent/home">首页</a><a href="/parent">记录</a><a href="/parent/books">课本</a><a href="/parent/courseware">课件</a><a href="/parent/notes" aria-current="page">笔记</a><a href="/parent/settings">设置</a></nav><a class="btn dev" href="/dev" target="_blank" rel="noopener">工作台 ↗</a></header>
<div id="status" role="status">正在读笔记…</div><div id="layout" class="layout" hidden><aside id="sidebar" class="sidebar" aria-label="笔记目录"></aside><div><div class="phone-actions" id="phoneActions"></div><article id="article"></article></div></div>
<section id="locked" class="locked" hidden><svg class="lock-icon" viewBox="0 0 32 36" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="15" width="24" height="18" rx="3"/><path d="M9 15V9a7 7 0 0114 0v6m-7 8v4"/></svg><h1>笔记只在那台电脑上打开</h1><p>笔记里有孩子的档案、记忆和日记。还没设家长密码，所以笔记只在装着 cotutor 的那台电脑上看得到。</p><p>想在 iPad 上也能看，先在那台电脑的终端里设个密码。</p><div class="command"><code>cotutor pin</code><button id="copyPin">复制</button></div><small>设好以后，在这台设备上输入一次家长密码即可。</small></section>
</main><dialog id="ask"><div class="dialoghead"><h2 id="askTitle"></h2><button id="close" aria-label="关上">×</button></div><div class="dialogbody"><p>交给你电脑上的编程助手改，它会照笔记格式写，改完再检查。</p><div class="step"><span class="num">1</span><label for="wish"><b>想怎么改</b></label><textarea id="wish" placeholder="写下想改的地方"></textarea></div><div class="step"><span class="num">2</span><b>在这台电脑上打开助手</b><div><code id="workspace"></code> <button id="copyDir">复制路径</button></div></div><div class="step"><span class="num">3</span><b>把这段话发给它</b><div class="prompt" id="prompt"></div><button class="primary" id="copyPrompt">复制这段话</button></div><p id="copied" role="status"></p></div></dialog><div id="toast" role="status"></div><script>
${pageDomJs(3000)}
${BRAND_JS}
const base = '/api/parent/vault/';
let library = null,
  current = null,
  version = '',
  sequence = 0,
  asked = null;
const pathInUrl = () => new URLSearchParams(location.search).get('path');
const button = (label, fn, cls = '') => h('button', { type: 'button', class: cls, on: { click: fn } }, label);
const noteHref = (p) => '/parent/notes?' + new URLSearchParams({ path: p });
function navLink(r, sub = false) {
  return h(
    'a',
    { href: r.href || noteHref(r.path), class: 'nrow' + (sub ? ' sub' : '') + (current?.path === r.path ? ' current' : '') },
    r.title,
    r.issue ? h('i', { class: 'warn-dot', title: '这篇有要改的' }) : null,
    r.count ? h('small', {}, r.count) : null
  );
}
function navigation() {
  const panel = $('#sidebar'),
    opened = new Set([...panel.querySelectorAll('details[open]')].map((e) => e.dataset.key));
  const group = (key, label, children, open) =>
    h('details', { 'data-key': key, open: open || opened.has(key) }, h('summary', {}, label), ...children);
  const content = [];
  for (const name of ['孩子', '老师们', '日记', '计划', '书和本子', '别的笔记']) {
    const rows = library.rows.filter((r) => r.group === name);
    if (!rows.length) continue;
    const bucket = h('section', { class: 'sidegroup' }, h('h2', { class: 'groupname' }, name));
    for (const sub of new Set(rows.map((r) => r.sub || ''))) {
      let part = rows.filter((r) => (r.sub || '') === sub);
      if (name === '日记' || name === '计划') part = part.sort((a, b) => b.path.localeCompare(a.path));
      if (sub)
        bucket.append(
          group(
            name + '/' + sub,
            sub,
            part.map((r) => navLink(r, true)),
            part.some((r) => r.path === current?.path) || (!panel.children.length && name === '老师们' && sub === rows[0].sub)
          )
        );
      else if (name === '日记' && part.length > 3)
        bucket.append(
          ...part.slice(0, 3).map((r) => navLink(r)),
          group(
            '日记/更早',
            '更早…',
            part.slice(3).map((r) => navLink(r)),
            part.slice(3).some((r) => r.path === current?.path)
          )
        );
      else bucket.append(...part.map((r) => navLink(r)));
    }
    content.push(bucket);
  }
  const children = new Map();
  for (const f of library.files) {
    const k = f.path.lastIndexOf('/'),
      dir = f.path.slice(0, k < 0 ? 0 : k);
    if (!children.has(dir)) children.set(dir, []);
    children.get(dir).push(f);
  }
  function directory(key, label, path) {
    const details = group(key, label, [], false);
    const fill = () => {
      if (!details.open || details.childElementCount > 1) return;
      for (const f of children.get(path) || []) {
        const name = f.path.split('/').pop();
        details.append(f.directory ? directory('tree/' + f.path, name, f.path) : navLink({ title: name, path: f.path }, true));
      }
    };
    details.addEventListener('toggle', fill);
    fill();
    return details;
  }
  const tree = directory('tree', '全部文件 ›', '');
  tree.className = 'tree';
  panel.replaceChildren(...content, tree);
}
async function copy(value) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(value);
    ok = true;
  } catch {}
  if (!ok) {
    const t = h('textarea', { 'aria-label': '复制内容' });
    t.value = value;
    ($('#ask').open ? $('#ask') : document.body).append(t);
    t.select();
    ok = document.execCommand('copy');
    t.remove();
  }
  const msg = ok ? '已复制' : '请选中文字复制';
  if ($('#ask').open) $('#copied').textContent = msg;
  else toast(msg);
}
function promptText() {
  if (!asked) return;
  const wish = $('#wish').value.trim();
  $('#prompt').textContent =
    '用 cotutor-vault 技能修改笔记「' +
    asked.path +
    '」（笔记文件夹在 ' +
    library.vault +
    '）。' +
    (wish || '（在上面写下想怎么改）') +
    ' 改完跑 cotutor vault check，告诉我检查结果。';
  $('#copyPrompt').disabled = !wish;
}
function ask() {
  if (!current) return;
  asked = current;
  $('#askTitle').textContent = '让助手改「' + asked.title + '」';
  $('#workspace').textContent = library.workspace;
  $('#wish').value = '';
  $('#copied').textContent = '';
  promptText();
  $('#ask').showModal();
  $('#wish').focus();
}
$('#wish').oninput = promptText;
$('#copyPrompt').onclick = () => copy($('#prompt').textContent);
$('#copyDir').onclick = () => copy(library.workspace);
$('#copyPin').onclick = () => copy('cotutor pin');
$('#close').onclick = () => $('#ask').close();
function doc(n, fresh) {
  const panel = $('#article'),
    ph = $('#phoneActions');
  ph.replaceChildren(
    h('a', { class: 'back', href: '/parent/notes' }, '‹ 笔记'),
    ...(n.editableWithAssistant ? [button('让助手改', ask, 'primary')] : [])
  );
  const time = new Date(n.mtime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  const head = h(
    'header',
    { class: 'dochead' },
    h(
      'div',
      { class: 'grow' },
      h('h1', {}, n.title),
      h('div', { class: 'path' }, n.path + ' · ' + time + ' 改过', fresh ? h('span', { class: 'fresh' }, '刚换上新的') : null)
    ),
    n.obsidian ? h('a', { class: 'btn', href: n.obsidian }, '在 Obsidian 里打开') : null,
    n.editableWithAssistant ? button('让助手改', ask, 'primary') : null
  );
  const md = h('div', { class: 'md' + (n.memory ? ' mem' : '') });
  if (n.html !== undefined) md.innerHTML = n.html;
  else if (n.type?.startsWith('image/')) md.append(h('img', { src: n.asset, alt: n.title }));
  else if (n.asset)
    md.append(h('a', { href: n.asset, target: '_blank', rel: 'noopener' }, '打开 PDF ›'), h('iframe', { src: n.asset, title: n.title }));
  panel.replaceChildren(
    head,
    ...n.issues.map((i) => h('div', { class: 'warning' }, h('b', {}, '这篇有要改的地方。'), i.detail + '。' + i.fix)),
    h('div', { class: 'use' }, n.use),
    md
  );
}
function locked() {
  current = library = asked = null;
  version = '';
  $('#ask').close();
  $('#wish').value = '';
  for (const sel of ['#article', '#sidebar', '#phoneActions', '#prompt', '#askTitle', '#workspace']) $(sel).replaceChildren();
  $('#layout').hidden = true;
  $('#status').hidden = true;
  $('#locked').hidden = false;
  document.body.classList.remove('reading');
}
async function load(follow = false) {
  const id = ++sequence,
    path = pathInUrl();
  try {
    const tree = await api('GET', base + 'tree');
    if (id !== sequence) return;
    const target = path || tree.defaultPath;
    const n = target ? await api('GET', base + 'note?' + new URLSearchParams({ path: target })) : null;
    if (id !== sequence) return;
    const fresh = follow && current?.path === n?.path && current?.mtime !== n?.mtime;
    library = tree;
    current = n;
    version = tree.version;
    $('#locked').hidden = true;
    $('#layout').hidden = false;
    $('#status').hidden = true;
    document.body.classList.toggle('reading', !!path);
    navigation();
    if (n) doc(n, fresh);
    else {
      $('#article').textContent = '笔记库里还没有笔记。';
      $('#phoneActions').replaceChildren();
    }
    if (!follow && location.hash) {
      let heading;
      try {
        heading = decodeURIComponent(location.hash.slice(1));
      } catch {}
      document.getElementById(heading)?.scrollIntoView();
    }
  } catch (e) {
    if (id !== sequence) return;
    if (e.body?.error === 'local_only') {
      locked();
      return;
    }
    if (e.status === 401) {
      location.reload();
      return;
    }
    if (path && e.status === 404) {
      history.replaceState(null, '', '/parent/notes');
      await load();
      toast('这篇已经移走了');
      return;
    }
    $('#status').textContent = e.message;
    $('#status').hidden = false;
  }
}
document.addEventListener('click', (e) => {
  const link = e.target.closest('a[href]');
  if (!link || link.origin !== location.origin || link.pathname !== '/parent/notes' || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
    return;
  e.preventDefault();
  history.pushState(null, '', link.href);
  load();
  if (!link.hash) window.scrollTo(0, 0);
});
onpopstate = () => load();
let polling = false;
setInterval(async () => {
  if (polling || document.hidden) return;
  polling = true;
  const id = sequence;
  try {
    const s = await api('GET', base + 'version');
    if (id === sequence && s.version !== version) await load(true);
  } catch (e) {
    if (id === sequence && e.body?.error === 'local_only') locked();
    else if (e.status === 401) location.reload();
  } finally {
    polling = false;
  }
}, 5000);
load();
</script></body></html>`;
