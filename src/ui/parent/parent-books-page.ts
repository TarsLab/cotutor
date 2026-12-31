/**
 * 家长端「课本」收 PDF、看每本的结果。文件选择和拖放走同一个 XHR 队列，关弹层也能继续传。
 * 已核对原件的册由家长确认入册，其他册保留助手入口。结果页五秒重读一次，整册录音另查。
 */
import { faviconLinks } from '../shared/favicon.ts';
import { BRAND_CSS, BRAND_JS, titleLogo } from '../shared/brand.ts';
import { LESSON_CSS, LESSON_JS } from './parent-book-lesson.ts';
import { pageDomJs } from '../shared/page-dom.ts';
import { TEXTBOOK_BADGE_CSS, TEXTBOOK_BADGE_JS } from './parent-textbook-notice.ts';

export const PARENT_BOOKS_PAGE = String.raw`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="manifest" href="/parent/manifest.webmanifest">${faviconLinks()}
<title>家长 · 课本</title><style>
:root{--ground:#f6f5f1;--ink:#2b2b2b;--dim:#6b675f;--line:#e7e3da;--soft:#f8f7f4;--accent:#b4531f;--warm:#fbf1ea;--ok:#1f7043}
*{box-sizing:border-box}body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.5 -apple-system,"PingFang SC","Hiragino Sans GB",sans-serif}
main{max-width:980px;margin:auto;padding:24px max(20px,env(safe-area-inset-left)) 70px}button,input{font:inherit}
nav,.ttl,.row,.head,.book,.line,.intro,.tags,.actions,.top{display:flex;align-items:center;gap:12px}.top{gap:20px;margin-bottom:26px}.ttl{font-size:20px;font-weight:700;gap:8px}
nav{gap:0;padding:3px;background:#e9e6de;border-radius:12px;width:min(420px,50%)}nav a{flex:1;text-align:center;color:var(--dim);font-size:15px;padding:7px 0;border-radius:9px;text-decoration:none}
nav [aria-current]{background:white;color:var(--ink);font-weight:600;box-shadow:0 1px 3px #0001}
h1,h2,h3,p,pre{margin:0}h1{font-size:25px;line-height:1.25}h2,summary{font-size:17px;font-weight:650}h3{font-size:14px}
.intro{align-items:flex-start;margin-bottom:18px}.intro p{margin-top:6px;color:var(--dim);font-size:14px}.grow{flex:1;min-width:0;overflow-wrap:anywhere}
button,.btn{cursor:pointer;border:1px solid #ddd8ce;border-radius:10px;background:white;color:inherit;font-size:14px;padding:8px 13px;min-height:38px;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;gap:4px}
button:hover,.btn:hover{background:var(--soft)}button:focus-visible,a:focus-visible,summary:focus-visible{outline:2px solid var(--accent);outline-offset:3px}.primary,.primary:hover{background:var(--accent);border-color:var(--accent);color:white;font-weight:600}
.quiet,.link{background:transparent;color:var(--accent);border:0;padding:5px 4px}.dev{margin-left:auto;min-height:32px;font-size:13px;padding:4px 10px;color:var(--dim)}
.card{background:white;border-radius:14px;overflow:hidden;margin-bottom:14px}.head,.book,.line{padding:12px 18px}.head{border-bottom:1px solid var(--line);gap:9px}.line+.line,.book+.line,.head+.line{border-top:1px solid #efece6}
.book{gap:16px;padding-block:15px}.cover{width:56px;height:76px;border-radius:4px;flex:none;overflow:hidden;color:white;padding:6px;display:flex;flex-direction:column;justify-content:flex-end;font-weight:650;font-size:11px;line-height:1.4;box-shadow:inset 4px 0 #0001,0 1px 3px #0002}.cover img{width:100%;height:100%;object-fit:cover}
.dot{width:10px;height:10px;border-radius:50%;flex:none}.meta,small,.sub{font-size:13px;color:var(--dim);font-weight:400}.meta{display:block;margin:3px 0}.learned-mark{display:flex;align-items:center;gap:6px;color:#8f2a22}.learned-mark::before{content:'';flex:none;width:7px;height:13px;background:#d8453b;clip-path:polygon(0 0,100% 0,100% 100%,50% 74%,0 100%)}.tags,.actions,.row{flex-wrap:wrap;gap:6px}
.chip{display:inline-block;background:#efece6;color:#5f5b54;border-radius:7px;font-size:13px;padding:3px 8px}.ok{background:#e5f4ea;color:var(--ok)}.warm{background:#f7e8de;color:#8f3f14}.warn{color:#99412b;background:#fcf1eb}
.inbox{outline:2px solid #e7c7b2}.inbox .head{background:var(--warm)}.paper-icon{font-size:11px;border:1px solid #d8d2c6;border-radius:4px;color:var(--dim);padding:7px 3px}.section-label{margin:18px 10px 6px;color:var(--dim);font-size:14px}
.drop{padding:14px;border:1px dashed #cfc7b9;border-radius:10px;margin:12px 18px;color:var(--dim);text-align:center;font-size:14px}.dragging::after{content:"松开放进待整理";position:fixed;inset:10px;z-index:8;border:3px dashed var(--accent);border-radius:16px;background:#fbf1eaed;display:grid;place-content:center;color:var(--accent);font-size:24px;pointer-events:none}
progress{accent-color:var(--accent);height:8px;width:min(220px,100%);vertical-align:middle}
dialog{color:var(--ink);background:white;border:0;border-radius:16px;padding:0;width:min(560px,calc(100% - 24px));max-height:85dvh;box-shadow:0 24px 80px #0003}dialog::backdrop{background:#2a261f75}dialog .head{position:sticky;top:0;background:white;z-index:1}dialog .body{padding:4px 20px 20px}.step{padding:14px 0;border-bottom:1px solid var(--line)}.step:last-child{border:0}.step h3{margin-bottom:7px}.step p{font-size:14px;color:var(--dim);margin:5px 0}.step code,.prompt{display:block;background:var(--soft);border-radius:8px;padding:10px;white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0}
.report{padding:15px 18px;overflow-wrap:anywhere;font-family:inherit;font-size:15px;line-height:1.7}.report pre,.report .table-wrap{overflow:auto}.report table{border-collapse:collapse}.report td,.report th{padding:4px 8px;border:1px solid var(--line)}.detail summary{padding:13px 18px;cursor:pointer}.detail .line{padding-block:9px}.group{background:var(--soft);padding:8px 18px;color:var(--dim)}.crumb{margin-bottom:12px}.crumb a{color:var(--accent);text-decoration:none}
#toast{position:fixed;bottom:20px;left:50%;transform:translateX(-50%);z-index:20;background:#302d29;color:white;padding:8px 14px;border-radius:10px;opacity:0;pointer-events:none}#toast.on{opacity:1}.empty{padding:18px;color:var(--dim)}
.result-head{align-items:center}.facts,.units{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}.facts .detail .grow{display:grid;grid-template-columns:82px 1fr;align-items:baseline;gap:8px}.facts .detail .grow b{font-weight:500;color:var(--dim);font-size:14px}.facts .detail .grow .meta{font-size:14px;color:var(--ink)}.units{padding:0 18px 16px;align-items:start}.unit{min-width:0}.unit .line{padding:8px 4px;gap:8px;font-size:14px}.unit .group{padding:8px}
@media(max-width:700px){.facts,.units{grid-template-columns:1fr;gap:0}.units{padding:0 12px 12px}.result-head{flex-wrap:wrap}}
${BRAND_CSS}
${LESSON_CSS}
${TEXTBOOK_BADGE_CSS}
.center-links { display:flex; align-items:center; flex-wrap:wrap; gap:0 12px; margin-bottom:12px; }
#textbook-link { display:inline-flex; gap:8px; align-items:center; color:var(--accent); font-size:15px; font-weight:600; text-decoration:none; min-height:44px; }
#textbook-link span { color:var(--dim); font-weight:400; font-size:13px; }
@media(max-width:640px){main{padding:16px 12px 48px}.top{flex-wrap:wrap;gap:10px;margin-bottom:20px}nav{width:100%;order:3}.intro{gap:8px}.head,.book,.line{padding:11px 12px}.cover{width:43px;height:60px}.book{gap:10px;flex-wrap:wrap}.book>.actions{width:100%;justify-content:flex-end}.line{flex-wrap:wrap;gap:8px}.line .grow{min-width:45%}.head{flex-wrap:wrap}.head .grow{min-width:50%}.tags{gap:4px}.intro button{flex-shrink:0}.card{margin-bottom:12px}.step{padding-block:10px}}
.first-book{padding:20px;background:#fff;border-left:4px solid var(--accent)}.first-book p{margin-top:6px;font-size:14px}
.first-unit .head{justify-content:space-between}.first-unit .tags{margin-top:5px}
.first-unit .recent{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:center;padding:12px 18px}
.first-unit .talk{background:var(--warm);border-radius:10px;padding:11px 14px;font-size:15px;line-height:1.6}
.first-unit .talk h3,.first-unit summary{color:var(--accent);font-size:14px}.first-unit .talk h3{margin-bottom:4px}
.first-unit details{border-top:1px solid var(--line)}.first-unit summary{padding:11px 18px;cursor:pointer;min-height:44px}
.first-unit details .line{align-items:flex-start;border-top:1px solid var(--line);font-size:14px}
.first-unit details .meta{margin-top:6px}.first-unit .key{background:var(--soft);font-size:13px;color:var(--dim)}
@media(max-width:640px){.first-unit .recent{grid-template-columns:1fr;gap:10px;padding:12px}.first-unit summary{padding-inline:12px}.first-unit details .line .grow{min-width:100%}}
#modalBody .line{padding-inline:0;flex-wrap:wrap}#modalBody .grow{min-width:min(230px,100%)}.resources .actions{max-width:100%}
.inbox .meta,.resources .meta,.first-book p{line-height:1.6}.resources .head{background:var(--soft)}.resources .line{flex-wrap:wrap}.resources .grow{min-width:min(240px,100%)}
.chip.active{background:var(--ink);color:#fff}.semester{background:var(--soft);padding-block:8px;font-size:14px}.other .cover{width:36px;height:51px;font-size:9px;padding:3px}.other .actions{gap:10px}.other .meta{margin-bottom:0}.other b{font-size:15px}
.choice{margin:0 18px 12px;padding:6px 12px;border-radius:10px;display:flex;align-items:center;gap:8px;font-size:14px}.choice button{flex:none}.toggle{display:flex;align-items:center;gap:7px;cursor:pointer;font-size:14px;min-height:40px;white-space:nowrap}
.toggle input{appearance:none;-webkit-appearance:none;cursor:pointer;width:44px;height:26px;border-radius:15px;background:#d9d4c9;margin:0;flex:none;padding:3px}.toggle input::before{display:block;content:"";height:20px;width:20px;border-radius:50%;background:#fff;box-shadow:0 1px 2px #0003}.toggle input:checked{background:var(--ok)}.toggle input:checked::before{transform:translateX(18px)}.toggle input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
.cover span{display:block}.cover:not(:has(img)){justify-content:center;align-items:center;text-align:center;line-height:1.3}
@media(max-width:760px){.other{flex-wrap:wrap;gap:8px}.other .actions{width:100%;justify-content:flex-end;gap:7px}.other .grow{min-width:65%}.choice{margin:0 12px 10px;font-size:13px}.semester{flex-wrap:wrap}.intro{flex-wrap:wrap;align-items:center}.intro:not(.result-head) p{display:none}.intro button{padding-inline:10px}.other .btn,.other button{padding-inline:6px}.cover{padding:3px}.other .cover{padding:2px}.other .toggle{margin-right:auto}}
</style></head><body><main>
<header class="top"><div class="ttl"><span id="ct-mark" class="ct-draw ct-hover">${titleLogo(true)}</span><span id="family">家长</span></div><nav aria-label="家长端"><a href="/parent/home">首页</a><a href="/parent">记录</a><a aria-current="page" href="/parent/books">课本</a><a href="/parent/courseware">课件</a><a href="/parent/notes">笔记</a><a href="/parent/settings">设置</a></nav><a class="btn dev" href="/dev" target="_blank" rel="noopener">工作台 ↗</a></header>
<div class="center-links"><a id="textbook-link" href="/parent/member#textbook-center">课本中心 <span>试听样课、下载分块 ›</span></a><a id="textbook-badge" href="/parent/member#textbook-updates" hidden></a></div>
<div id="view" aria-busy="true">正在读课本…</div></main>
<input id="picker" type="file" accept=".pdf,application/pdf" multiple hidden>
<input id="packPicker" type="file" accept=".zones.json,application/json" hidden>
<dialog id="modal"><header class="head"><h2 id="dialogTitle" class="grow"></h2><button id="close" aria-label="关上">关上</button></header><div class="body" id="modalBody"></div></dialog>
<div id="toast" role="status"></div><script>
${pageDomJs(3200)}
${TEXTBOOK_BADGE_JS}
${BRAND_JS}
const base = '/api/parent/books';
let inboxPath = '教材/待整理/',
  lastState = '';
const initPrompt = () => '用 cotutor textbook inbox 和 adopt 把 ' + inboxPath + ' 里的课本放好，核对册名和体检结果。';
let workspace = '',
  snapshot = '',
  revision = 0,
  modalKind = '',
  uploads = [],
  pendingBooks = [],
  sending = false;
const btn = (label, fn, cl = '') =>
  h(
    'button',
    {
      type: 'button',
      class: cl,
      on: {
        click: () =>
          Promise.resolve()
            .then(fn)
            .catch((e) => notice(e.message))
      }
    },
    label
  );
const block = (cl, ...kids) => h('div', { class: cl }, ...kids);
const chip = (label, cl = '') => h('span', { class: 'chip ' + cl }, label);
const note = (label) => h('small', {}, label);
const title = (f) => f.replace(/\.pdf$/i, '');
const when = (s) =>
  s
    ? new Date(s).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })
    : '';
const size = (n) => (n < 1048576 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
const path = (part, file) => base + '/' + part + '?file=' + encodeURIComponent(file);
const resultLink = (file, label, tutor) => h('a', { class: 'btn', href: '/parent/books?' + new URLSearchParams(tutor ? {file, tutor} : {file}) }, label);
const progress = (value, max) => h('progress', { value, max: max || 1, 'aria-label': '完成进度' });
const fileLine = (label, meta, ...actions) =>
  block('line', block('grow', h('b', {}, label), meta && h('span', { class: 'meta' }, meta)), ...actions);
function notice(s) {
  if ($('#modal').open) {
    $('#modalBody').append(block('warn', s));
  } else toast(s);
}
function modal(kind, label, ...kids) {
  modalKind = kind;
  $('#dialogTitle').textContent = label;
  $('#modalBody').replaceChildren(...kids);
  if (!$('#modal').open) $('#modal').showModal();
}
$('#close').onclick = () => $('#modal').close();
$('#modal').addEventListener('close', () => {
  modalKind = '';
});
async function copy(s) {
  if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(s);
  else {
    const el = h('textarea', {}, s);
    ($('#modal').open ? $('#modal') : document.body).append(el);
    el.select();
    const ok = document.execCommand('copy');
    el.remove();
    if (!ok) throw Error('请按住文字复制');
  }
  const status = h('small', { role: 'status' }, '已复制');
  $('#modalBody').append(status);
  setTimeout(() => status.remove(), 1500);
}
function handoff(words = initPrompt(), task = '看封面和目录，认出学科、年级和版本。校外英语按系列和级别选册。有匹配的分块包时保留原件，其他扫描本先加一层字。同名会先问你。有分块包时可在课本页直接导入。') {
  const step = (name, ...kids) => block('step', h('h3', {}, name), ...kids);
  const shellQuote = (s) => "'" + s.replace(/'/g, "'\\''") + "'";
  modal(
    'handoff',
    '交给编程助手',
    step(
      '1　它会做这些',
      h('p', {}, task)
    ),
    step(
      '2　在这台电脑上打开助手',
      h('code', {}, workspace),
      btn('复制路径', () => copy(workspace)),
      h('p', {}, '在这个文件夹打开 Codex（推荐）或 Claude Code。')
    ),
    step(
      '3　把这段话发给它',
      block('prompt', words),
      btn('复制这段话', () => copy(words), 'primary'),
      h('p', {}, '也可以在这个文件夹的终端运行'),
      h('code', {}, 'codex exec ' + shellQuote(words))
    ),
    step(
      '4　要多久',
      h('p', {}, '一页半分钟上下，一百多页通常要一个多小时。额度用完会停，再叫助手接着做，分好的课会保留。回到结果页就能看进度。')
    )
  );
}
function confirmDelete(part, file, label) {
  const old = part === 'stale';
  modal(
    'delete',
    '删掉' + (old ? '旧分块' : '这本课本') + '？',
    block(
      'step',
      h('b', {}, label),
      h(
        'p',
        {},
        old
          ? '这份旧分块将从教材文件夹移除。'
          : part === 'file'
            ? '将删除这本 PDF、索引和封面。已经改过的分块会保留。'
            : '将从待整理删除这个 PDF。'
      )
    ),
    block(
      'actions',
      btn('保留', () => $('#modal').close()),
      btn(
        '删掉',
        async () => {
          await api('DELETE', old ? base + '/stale?sha=' + encodeURIComponent(file) : path(part, file));
          $('#modal').close();
          if (part === 'file' && new URLSearchParams(location.search).get('file') === file) location.assign('/parent/books');
          else await refresh();
        },
        'primary'
      )
    )
  );
}
// 上传回执只有文件名。版本和可用操作由新读到的收件箱决定，确认时服务端还会再验一次原件。
function inboxItem(i, removable) {
  const m = i.match;
  const info = [i.file, size(i.size), i.pages ? i.pages + ' 页' : '', when(i.at)].filter(Boolean).join(' · ');
  const del = removable && btn('删掉', () => confirmDelete('inbox', i.file, i.file), 'quiet');
  if (!m) {
    const why = i.problem ? 'PDF 读不出来，请换一份完整的原件。' :
      '未匹配可直接入册的版本。请核对出版社和册次，或让助手整理。' + (i.hasText ? '' : '扫描本可能需要加一层字。');
    return fileLine(i.file, why, !i.problem && btn('交给助手', () => handoff()), del);
  }
  if (m.existing) return fileLine(m.title, info + '。已有同一份原件，这份留在待整理。', resultLink(m.existing, '查看已入册的书'), del);
  if (m.conflict) return fileLine(m.title, info + '。' + m.conflict, btn('交给助手', () => handoff()), del);
  const put = btn('确认入册', async () => {
    if (sending) return notice('请等这批 PDF 传完后再入册。');
    put.disabled = true;
    put.textContent = '正在整理…';
    try {
      const { file } = await api('PUT', path('adopt', i.file) + '&sha256=' + m.sha256);
      location.assign('/parent/books?' + new URLSearchParams({ file }));
    } catch (e) {
      put.disabled = false;
      put.textContent = '确认入册';
      await refresh();
      if (modalKind === 'upload') showUploads();
      notice(e.message);
    }
  }, 'primary');
  return fileLine(m.title, info, chip('原件匹配', 'ok'), put, del);
}
function showUploads() {
  const busy = sending || uploads.some((u) => u.state === '传送中' || u.state === '等着传');
  const received = uploads.filter((u) => u.state === '收下了');
  const rows = uploads.map((u) => {
    if (!busy && u.state === '收下了') {
      const item = pendingBooks.find(i => i.file === u.name);
      return item ? inboxItem(item, false) : fileLine(u.name, '已上传，请回书架查看。', h('a', {class:'btn',href:'/parent/books'}, '查看待整理'));
    }
    return fileLine(
      u.name,
      u.state + (u.error ? ' · ' + u.error : ''),
      u.state === '传送中' ? progress(u.sent, u.size) : null,
      u.state === '传送中' || u.state === '等着传'
        ? btn(
            '停下',
            () => {
              u.state = '已停下';
              u.xhr?.abort();
              showUploads();
            },
            'quiet'
          )
        : null
    );
  });
  const kids = [
    ...rows,
    block(
      'drop',
      '把 PDF 拖到这里，或 ',
      btn('选文件', () => $('#picker').click())
    )
  ];
  if (received.length && !busy)
    kids.unshift(block('step', h('p', {}, '请核对册名和版本。确认后可以先读原书，再按需补齐讲稿和录音。')));
  else kids.unshift(block('step', h('p', {}, busy ? '正在上传和核对版本，请保持这一页开着。' :
    '可一次选择多本 PDF，无需改名。文件只传到家庭电脑。')));
  modal('upload', '传课本', ...kids);
}
function sendOne(file, u) {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    u.xhr = xhr;
    u.state = '传送中';
    xhr.open('POST', path('upload', file.name));
    xhr.setRequestHeader('Content-Type', 'application/pdf');
    xhr.upload.onprogress = (e) => {
      u.sent = e.loaded;
      if (modalKind === 'upload') showUploads();
    };
    xhr.onload = () => {
      let j = {};
      try {
        j = JSON.parse(xhr.responseText);
      } catch {}
      if (xhr.status === 200) {
        u.name = j.file;
        u.state = '收下了';
      } else {
        u.state = '没传上';
        u.error = j.message || '请重新选文件';
      }
    };
    xhr.onerror = () => {
      u.state = '没传上';
      u.error = '连接中断，请重新选文件';
    };
    xhr.onabort = () => {
      u.state = '已停下';
    };
    xhr.onloadend = () => {
      u.xhr = null;
      resolve();
    };
    xhr.send(file);
  });
}
async function enqueue(files) {
  if (!files.length) return;
  if (!sending) uploads = [];
  for (const f of files) uploads.push({ file: f, name: f.name, state: '等着传', size: f.size, sent: 0 });
  showUploads();
  if (sending) return;
  sending = true;
  try {
    for (const u of uploads) {
      if (u.state !== '等着传') continue;
      await sendOne(u.file, u);
      if (modalKind === 'upload') showUploads();
    }
    // 详情页也接受拖放。上传完才需要收件箱，不在这本书的定时刷新里反复读整架书。
    if (new URLSearchParams(location.search).has('file')) {
      pendingBooks = (await api('GET', base)).inbox;
    } else await refresh();
  } catch (e) {
    pendingBooks = [];
    toast(e.message);
  } finally {
    sending = false;
    if (modalKind === 'upload') showUploads();
  }
}
$('#packPicker').onchange = async (event) => {
  const file = event.target.files[0];
  event.target.value = '';
  if (!file) return;
  modal('pack', '导入分块包', h('p', {role:'status'}, '正在核对原件和分块…'));
  try {
    const response = await fetch(base + '/import', {method:'POST', headers:{'Content-Type':'application/json'}, body:file});
    const r = await response.json();
    if (!response.ok) throw new Error(r.message || '导入失败');
    modal('pack', '已导入分块包', h('p', {}, '《' + title(r.file) + '》已更新 ' + r.pages + ' 页。'));
    void refreshTextbookBadge();
    await refresh();
  } catch (e) { packError(e); }
};
function packError(e) {
  modal('pack', '课本资源未更新', h('p', {}, memberBookError(e)),
    h('p', {}, '要保留手改的页面，请在课本中心查看可用的分块更新。'),
    h('a', {class:'btn', href:'/parent/member#textbook-center'}, '前往课本中心'));
}
function memberBookError(e) {
  return e.body?.error === 'local_only' ? '请在家庭电脑上操作，或先设置家长 PIN。' : e.message;
}
$('#picker').onchange = (e) => {
  void enqueue([...e.target.files]);
  e.target.value = '';
};
const hasFiles = (e) => !previewMode && Array.from(e.dataTransfer?.types || []).includes('Files');
let depth = 0;
document.addEventListener('dragenter', (e) => {
  if (hasFiles(e)) {
    e.preventDefault();
    depth++;
    document.body.classList.add('dragging');
  }
});
document.addEventListener('dragover', (e) => {
  if (hasFiles(e)) e.preventDefault();
});
document.addEventListener('dragleave', () => {
  if (--depth <= 0) {
    depth = 0;
    document.body.classList.remove('dragging');
  }
});
document.addEventListener('drop', (e) => {
  if (!hasFiles(e)) return;
  e.preventDefault();
  depth = 0;
  document.body.classList.remove('dragging');
  void enqueue([...e.dataTransfer.files]);
});
function cover(b, t) {
  const term = title(b.file).match(/([一二三四五六七八九十]+年级)([上下]册)/);
  return h(
    'div',
    { class: 'cover', style: 'background:' + (t?.color || '#6b675f') + (b.cover ? ';padding:0' : '') },
    b.cover
      ? h('img', { src: b.cover, alt: '' })
      : [t?.subject || '课本', term && h('span', {}, term[1]), term && h('span', {}, term[2])]
  );
}
/** 这一册的「学到这儿」停在哪:家长只看，改要从孩子的学科页进 */
const learnedMark = (b) => (b.learned && !b.problem ? h('span', { class: 'meta learned-mark' }, b.learned) : null);

function shelfPage(data) {
  const { inbox, teachers, books, stale, extra } = data;
  const elements = [
    block(
      'intro',
      block(
        'grow',
        h('h1', {}, '课本'),
        h('p', {}, '每位老师在学一册。打开「首页摆出来」，孩子还能从首页直接翻到那一册。')
      ),
      btn('传课本', showUploads, 'primary'),
      btn('导入分块包', () => $('#packPicker').click())
    )
  ];
  if (!books.length && !inbox.length) {
    elements.push(block('card first-book', h('h2', {}, '放入第一本课本'),
      h('p', {}, '准备好自己的教材 PDF，点「传课本」或把文件拖到这里。匹配后确认入册，就可以在孩子端翻书、写字。'),
      h('p', {}, '目前支持直接确认统编版语文二年级下册和人教版数学二年级下册的指定原件。其他版本可交给助手整理。'),
      h('p', {class:'sub'}, '分块和讲稿不含原书。没有匹配的 PDF 时，会员可先到课本中心试听已提供的样课。')));
  }
  if (inbox.length)
    elements.push(block('card inbox',
      block('head', block('grow', h('h2', {}, '待整理 · ' + inbox.length + ' 本'),
        note('核对版本后确认入册。这里的文件还不会出现在孩子首页。'))),
      ...inbox.map(i => inboxItem(i, true)),
      block('drop', '还有别的课本，可以拖到这一页上。')));
  const oldLine = (s) =>
    fileLine(
      s.title || s.sha,
      '旧分块 · ' + s.pages + ' 页 · ' + when(s.at) + ' 修改',
      btn('删掉旧分块', () => confirmDelete('stale', s.sha, s.title || s.sha), 'quiet')
    );
  for (const t of teachers) {
    const save = async (part, file, on) => {
      const q = new URLSearchParams({ tutor: t.tutor });
      if (file) q.set('file', file);
      if (on !== undefined) q.set('on', on ? '1' : '0');
      await api('PUT', base + '/' + part + '?' + q);
      await refresh();
    };
    const toggle = (file) => h('label', { class: 'toggle' },
      h('input', { type: 'checkbox', role: 'switch', checked: t.extra.includes(file),
        'aria-label': title(file) + '，首页摆出来', on: { change: async (e) => {
          const el = e.currentTarget;
          el.disabled = true;
          try { await save('shelf', file, el.checked); }
          catch (err) { el.checked = !el.checked; notice(err.message); }
          finally { el.disabled = false; }
        } } }), '首页摆出来');
    const lines = [
      block(
        'head',
        h('span', { class: 'dot', style: 'background:' + t.color }),
        h('h2', {}, t.display),
        note('「' + t.activities.join('」「') + '」')
      )
    ];
    const b = books.find((v) => v.file === t.active);
    if (b) {
      lines.push(
        block(
          'book',
          cover(b, t),
          block(
            'grow',
            block('row', h('b', {}, title(b.file)), chip(t.chosen ? '在学 · 你选的' : '在学', 'active')),
            h('span', { class: 'meta' }, b.problem || b.pages + ' 页 · ' + b.total + ' 课' +
              (t.chosen ? '' : t.term && t.books.includes(b.file) ? ' · 照档案算的这学期' : t.all.length === 1 ? ' · 只有这一册' : '')),
            learnedMark(b),
            !b.problem &&
              block(
                'tags',
                chip('✓ 放好', 'ok'),
                chip(b.problems ? '体检有提醒' : '✓ 体检', b.problems ? 'warn' : 'ok'),
                chip(
                  (b.state === 'stalled' ? '像是停了 · ' : b.state === 'working' ? '在分 · ' : '') +
                    '分块 ' +
                    b.done +
                    '/' +
                    b.total +
                    ' 课',
                  b.state === 'complete' ? 'ok' : b.state === 'working' ? 'warm' : ''
                )
              ),
            b.state === 'working' ? progress(b.done, b.total) : null,
            !b.problem && b.textPages === 0
              ? block(
                  'row',
                  note('扫描本能铺页，老师读不到字。'),
                  btn(
                    '让助手加字',
                    () => handoff('给《' + title(b.file) + '》加一层字，核对后放好、体检。'),
                    'quiet'
                  )
                )
              : null
          ),
          block(
            'actions',
            b.problem
              ? btn('交给助手', () => handoff('检查《' + title(b.file) + '》这份 PDF。'))
              : resultLink(b.file, b.state === 'working' ? '看进度 ›' : '看结果 ›', t.tutor),
            b.total ? lessonLink(b.file, '', '看一课', t.tutor) : null,
            b.problem ? btn('删掉', () => confirmDelete('file', b.file, b.file), 'quiet') : null
          )
        )
      );
    }
    if (t.chosen && t.series.includes(t.active)) lines.push(block('choice',
      h('span', { class: 'grow' }, '校外系列按级别学，换学期仍用这一本。'),
      btn('改回自动选书', () => save('auto'), 'quiet')));
    else if (t.chosen) lines.push(block('choice warn',
      h('span', { class: 'grow' }, (t.term ? '这学期是' + t.term + '册。' : '') + '换学期后，回到照档案算的那一册，优先用同一版本。'),
      btn('改回这学期', () => save('auto'), 'quiet')));
    if (!b && t.all.length) lines.push(block('line', note('请选择一册，点「在学这本」。')));
    const others = t.all.filter(file => file !== t.active);
    if (others.length) lines.push(block('line semester', h('b', {}, '其他课本'), note('打开的排在孩子首页的日常入口后面。')));
    for (const file of others) {
      const other = books.find(v => v.file === file);
      if (!other) continue;
      lines.push(block('line other', cover(other, t),
        block('grow', block('row', h('b', {}, title(file)), t.series.includes(file) ? chip('校外系列') : t.term && t.books.includes(file) && chip('这学期')),
          h('span', { class: 'meta' }, other.problem || other.pages + ' 页 · ' + other.total + ' 课 · 分块 ' + other.done + '/' + other.total + ' 课'),
          learnedMark(other)),
        block('actions', !other.problem && toggle(file),
          !other.problem && btn('在学这本', () => save('use', file), 'quiet'),
          !other.problem && resultLink(file, '看结果 ›', t.tutor),
          other.total ? lessonLink(file, '', '看一课', t.tutor) : null,
          other.problem && btn('删掉', () => confirmDelete('file', file, file), 'quiet'))));
    }
    const hint = t.all.length ? '想加别的课本，可以再传一本。' :
      t.term && !t.optionalBook ? '这学期是' + t.term + '册，也可以先放下学期的课本。' : '上传教材 PDF 后核对版本。';
    lines.push(block('line', block('grow', note(hint)), btn('传课本', showUploads)));
    for (const s of stale.filter((s) => t.subject && s.title?.includes(t.subject))) lines.push(oldLine(s));
    elements.push(block('card', ...lines));
  }
  const rest = stale.filter((s) => !teachers.some((t) => t.subject && s.title?.includes(t.subject)));
  if (extra.length || rest.length)
    elements.push(
      h('h2', { class: 'section-label' }, '教材文件夹里还有'),
      block(
        'card',
        ...extra.map((f) =>
          fileLine(
            f,
            '直接放在教材文件夹里，还没对上铺课本的老师。',
            btn('挪进待整理', async () => {
              await api('PUT', path('move', f));
              await refresh();
            }),
            btn('删掉', () => confirmDelete('file', f, f), 'quiet')
          )
        ),
        ...rest.map(oldLine)
      )
    );
  return elements;
}
// 只讲实际留下的活动。首课的挑战另计，和下面按课本原题统计的练习记录分开。
function firstUnitCard(unit) {
  const heading = h('h2', {}, '第一单元学习小结');
  if (!unit) return block('card first-unit', block('head', heading), block('line', note('暂时读不到小结，稍后会自动重试。')));
  const { lessons, challenge, next } = unit;
  const recent = lessons.filter(l => l.last).sort((a, b) => b.last.localeCompare(a.last))[0];
  const lesson = l => {
    const game = l === lessons[0] && challenge.status !== 'new';
    return block('grow', h('b', {}, l.title),
      block('tags', l.viewed && chip('看过'), l.guided > 0 && chip('跟着做过 ' + l.guided + ' 题'),
        game && chip(l.independent ? '独立完成挑战' : l.assisted ? '提示后完成挑战' : '挑战进行中',
          l.independent ? 'ok' : l.assisted ? 'warm' : ''),
        !l.last && note('暂无记录')),
      game && block('meta', '挑战「' + challenge.title + '」 · ' + challenge.recall));
  };
  const details = h('details', { 'data-section':'first-unit' },
    h('summary', {}, '逐课看记录和提问'),
    ...lessons.map(l => block('line', lesson(l), block('grow', l.ask))),
    block('line key', '打开动景或听完朗读记为「看过」。跟学只记做完的题，重复不累加。第一课的挑战按最好的一轮记录，没用提示就完成的记为独立完成。'));
  return block('card first-unit',
    block('head', heading, recent && note('最近活动 ' + when(recent.last))),
    recent ? block('recent', lesson(recent),
      block('talk', h('h3', {}, '和孩子聊一聊'), h('p', {}, recent.ask),
        next && block('meta', '接下来可以读《' + next + '》')))
      : block('line', '还没有学习记录。先读《' + lessons[0].title + '》吧。'),
    details);
}
// 一次只读这本的作答摘要，详情页的定时刷新不能反复核对整本讲稿。
async function showPractice(book) {
  const status = h('p', { role:'status' }, '正在读练习记录…');
  modal('practice', book.title + ' · 练习记录', status);
  let rows;
  try { ({ rows } = await api('GET', path('practice', book.file))); }
  catch (e) { status.textContent = e.message || '练习记录暂时读不到。'; return; }
  if (!status.isConnected || !$('#modal').open) return;
  if (!rows.length) { status.textContent = '这本书还没有可以查看的答卷。'; return; }
  const sum = key => rows.reduce((n, row) => n + row[key], 0);
  const pending = sum('pending'), checked = sum('checked'), practiced = sum('practiced');
  status.textContent = '练过 ' + rows.length + ' 道题，共 ' + practiced + ' 处。已核对 ' + checked + ' 处，待一起看 ' + pending + ' 处。';
  const body = $('#modalBody');
  body.append(note('已核对表示检查过这次作答。写到一半或改写后还未交的部分也计入练习。'));
  for (const row of rows.sort((a,b) => Number(!!b.pending) - Number(!!a.pending))) {
    const page = row.printed ? '第 ' + row.printed + ' 页' : 'PDF 第 ' + row.page + ' 页';
    const left = row.practiced - row.checked - row.pending;
    const details = ['练过 ' + row.practiced + ' 处', '已核对 ' + row.checked + ' 处'];
    if (left) details.push('未核对 ' + left + ' 处');
    const label = [row.lesson, page, row.label].filter(Boolean).join(' · ');
    body.append(fileLine(label, details.join(' · '), row.pending ? chip('待一起看 ' + row.pending + ' 处', 'warm') : null));
  }
}
function homeStep(b, visible) {
  const qr = h('a', { class:'btn primary', href:'/parent/home#kidqr' }, '回首页扫码');
  if (visible) return fileLine('已在孩子首页', '现在就能翻书、写字。平板和电脑连同一个家庭网络，扫孩子端的码。', qr);
  const tutors = b.teachers.filter(t => t.onHome && t.all.includes(b.file));
  const t = tutors.find(t => t.tutor === new URLSearchParams(location.search).get('tutor')) || tutors[0];
  if (!t) return fileLine('课本还没摆出来', '请在家长首页显示对应的老师和课本入口。',
    h('a', {class:'btn primary', href:'/parent/home'}, '去设首页'));
  const show = btn('摆到孩子首页', async () => {
    show.disabled = true;
    try {
      const query = new URLSearchParams({file:b.file, tutor:t.tutor, on:'1'});
      await api('PUT', base + '/shelf?' + query);
      await refresh();
    } finally { show.disabled = false; }
  }, 'primary');
  return fileLine('让孩子打开这本书', t.display + ' · ' + (t.active ?
    '保留在学的《' + title(t.active) + '》和阅读位置，孩子可以另选这本预习。' : '把这册放到孩子的课本入口。'), show);
}
// 只在打开详情或重新安装时查当前代。核对本地对象不下载资源，不随五秒钟的列表刷新反复读录音。
function mathRecording(b) {
  const label = h('span', {}, '随稿录音');
  const status = h('span', {role:'status'}, b.generation ? '正在核对本机讲稿和录音…' : '未安装录音。获取数学讲稿时会一并下载已收录的录音。');
  if (b.generation) {
    void api('GET', path('guide-status', b.file) + '&generation=' + encodeURIComponent(b.generation)).then(({stats}) => {
      if (!stats) {
        status.textContent = '本机讲稿或配套文件缺失或损坏，请重新获取这册的讲稿。';
        return;
      }
      label.textContent = '随稿录音 · ' + stats.clips + ' 段';
      status.textContent = '已核对本机 ' + stats.questions + ' 份数学题稿。' +
        (stats.clips ? '只播放已收录的步骤。' : '这版未附录音。');
    }).catch(() => { status.textContent = '暂时无法核对，请刷新这本课本。'; });
  }
  return fileLine(label, status);
}
function reviewedAudio(b) {
  if (!b.gradeAudio) return b.layout === 'prose' && fileLine('已审配音', '未找到与本册和当前点读声音相符的配音，请核对教学包和音色。');
  const { revision, count, damaged, otherVoice, unavailable } = b.gradeAudio;
  const state = otherVoice ? '音色已变' : revision ? '第 ' + revision + ' 版 · ' + count + ' 处' : '未安装';
  const label = damaged ? '从会员修复' : revision ? '从会员同步' : '从会员下载';
  const sync = btn(label, async () => {
    sync.disabled = true;
    sync.textContent = '正在同步…';
    try {
      const r = await api('POST', path('grade-audio', b.file), {});
      toast('已审配音第 ' + r.revision + ' 版 · ' + (r.downloaded ? '下载了 ' + r.downloaded + ' 段录音' : '已核对，无需下载'));
      await refresh();
    } catch (e) {
      modal('audio', '已审配音未同步', h('p', {}, memberBookError(e)),
        h('a', { class: 'btn', href: '/parent/member' }, '查看会员状态'));
    } finally {
      sync.disabled = false;
      sync.textContent = label;
    }
  });
  const hint = damaged
    ? '这册有录音缺失或损坏，已停用受影响的部分。' + (unavailable ? '请恢复备份或请助手检查教学包。' : '请同步修复后再听。')
    : otherVoice ? '已装录音与老师当前的点读声音不匹配。' + (unavailable ? '换回原来的声音就能使用这份录音。' : '可以换回原来的声音，或下载当前声音的录音。')
    : (revision ? '' : '安装后，') + '已收录的课文和字词可以离线听。';
  return fileLine('已审配音　' + (damaged ? '需要修复' : state),
    hint + (unavailable ? '' : '同步时只发送年级、教材指纹和音色指纹。'), unavailable ? null : sync);
}
function resourceCard(b) {
  const visible = b.teachers.some(t => t.onHome && t.choices.some(c => c.file === b.file));
  const getPack = async source => {
    const waiting = h('p', { role:'status' }, '正在按原件核对并下载，请保持这一页开着。');
    modal('pack', '补齐课本资源', waiting);
    try {
      const r = await api('POST', path('fetch', b.file) + '&source=' + source, {});
      if (waiting.isConnected && $('#modal').open)
        modal('pack', '已更新课本资源', h('p', {}, '《' + title(r.file) + '》已更新 ' + r.pages + ' 页。'),
          r.guide === 'locked' && h('p', {}, '这家还未开通本册讲稿，已安装基础分块。'),
          r.gradeAudio?.note && h('p', {}, '已审配音　' + r.gradeAudio.note),
          btn('查看这本书', () => $('#modal').close()));
      void refreshTextbookBadge();
      snapshot = '';
      await refresh();
    } catch (e) {
      if (waiting.isConnected && $('#modal').open) packError(e);
    }
  };
  const count = b.guideUnits?.length;
  const match = b.knownTitle ? '原件匹配 · ' + b.knownTitle : '已入册 · ' + b.title;
  return block('card resources',
    block('head',h('h2', {}, '这本书怎么用')),
    homeStep(b, visible),
    fileLine(match, b.done ? '已分块 ' + b.done + ' / ' + b.total + ' 课。' : '可以按原页翻书，安装分块后能按课查看更细的内容。'),
    fileLine(count ? '随书讲稿 · 已装 ' + count + ' 个单元' : '随书讲稿 · 未安装整册讲稿',
      visible ? '会员下载按本册权益提供讲稿和配套资源。没有讲稿时只取基础分块。' : '现在只能获取基础分块。摆到孩子首页后，可从会员获取讲稿。'),
    b.layout === 'math' && mathRecording(b),
    reviewedAudio(b),
    fileLine('补齐课本资源', '按原件指纹查找，不上传 PDF。要对照手改的分块，请去课本中心。', block('actions',
      b.communityZones && btn('从社区获取',()=>getPack('community')),
      btn('从会员获取',()=>getPack('member')),
      h('a', {class:'btn',href:'/parent/member#textbook-center'}, '课本中心'))));
}
function resultPage(b) {
  const used = b.teachers.filter((t) => t.active === b.file);
  const shown = b.teachers.some(t => t.extra.includes(b.file));
  const complete = b.state === 'complete';
  const ocr = '给《' + b.title + '》加一层字，用 cotutor textbook adopt --ocr 放好并体检。';
  const card = (label, ...kids) => block('card', block('head', h('h2', {}, label)), ...kids);
  const section = (label, ...kids) =>
    h('details', { class: 'card detail', 'data-section': label, open: !complete }, h('summary', {}, label), ...kids);
  const els = [
    block('crumb', h('a', { href: '/parent/books' }, '‹ 课本'), '　/　' + (b.teachers[0]?.display || b.title)),
    block(
      'intro result-head',
      cover(b, used[0] || b.teachers[0]),
      block(
        'grow',
        h('h1', {}, b.title),
        h('p', {}, b.health.pages + ' 页 · ' + b.total + ' 课 · ' + (used.length ? '孩子现在用这本' : shown ? '首页已摆出' : '这本没在用'))
      ),
      chip(
        complete ? '✓ 分块完成' : b.done ? '部分课已分好' : '可读原书',
        complete ? 'ok' : 'warm'
      )
    )
  ];
  if (b.firstUnit !== undefined) els.push(firstUnitCard(b.firstUnit));
  els.push(resourceCard(b));
  if (b.practice) els.push(block('card', fileLine('孩子的练习', b.learned || '查看每道题练过的部分和需要一起看的地方。', btn('查看练习记录', () => showPractice(b)))));
  const report = b.reportHtml && card('助手的报告', linkedReport(b));
  if (complete && report) els.push(report);
  const recognized = b.title.match(/^(.+?)([一二三四五六七八九十]+年级[上下]册)-(.+)$/);
  const facts = block(complete ? 'folded' : 'facts');
  facts.append(
    section(
      '认成哪一本',
      b.from && fileLine('传上来的', b.from.file),
      fileLine('认成', recognized ? recognized.slice(1).join(' · ') : b.title),
      ...b.teachers.map((t) =>
        fileLine(
          '给谁用',
          t.display + '的「' + t.activities.join('」「') + '」 · ' + (t.active === b.file ? '在学' : t.extra.includes(b.file) ? '首页已摆出' : '现在没用这本')
        )
      ),
      b.from && fileLine('放好', when(b.from.at) + ' · ' + (b.from.ocr ? '助手加了一层字' : '原件已有文字层或未做加字'))
    )
  );
  const a = b.health;
  facts.append(
    section(
      '体检',
      fileLine('字', a.textPages + ' / ' + a.pages + ' 页有字'),
      fileLine('目录', a.lessons + ' 个目录项 · ' + b.total + ' 组按课分块', b.total ? lessonLink(b.file, '', '看一课') : null),
      fileLine('页码', a.numberedPages + ' 页认出印刷页码'),
      b.teachers.some((t) => t.subject === '语文') && fileLine('拼音', a.pinyin + ' 个字有拼音'),
      fileLine('能写的格', a.writableCells + ' 个'),
      ...a.problems.map((p) => block('line warn', p)),
      !a.textPages &&
        block(
          'line warn',
          block('grow', '扫描的图能铺，老师读不到字。按课翻、点读和能写的格都用不了。'),
          btn('让助手加字', () => handoff(ocr))
        )
    )
  );
  els.push(facts);
  const rows = [
    fileLine(
      '分好 ' + b.done + ' / ' + b.total + ' 课',
      b.last ? '上次存于 ' + when(b.last) : '还没有存过一课',
      progress(b.done, b.total)
    )
  ];
  if (!complete && a.textPages) rows.push(note('没有分块包的课可以照常打开，使用基础分块。'));
  const units = block('units');
  let sectionRows;
  let unit;
  for (const l of b.lessons) {
    if (!sectionRows || l.unit !== unit) {
      unit = l.unit;
      sectionRows = block('unit');
      units.append(sectionRows);
      if (unit) sectionRows.append(h('h3', { class: 'group' }, unit));
    }
    sectionRows.append(
      block(
        'line',
        block('grow', lessonLink(b.file, l.key, l.title)),
        l.done && note(when(l.at)),
        chip(l.done ? (l.by === 'pack' ? '✓ 分块包' : l.by === 'workbench' ? '✓ 工作台' : '✓ 分好') : '照规则', l.done ? 'ok' : '')
      )
    );
  }
  if (b.rollback) {
    const {source,token,revision} = b.rollback;
    const rollback = btn('回退到第 ' + revision + ' 版',async()=>{
      rollback.disabled = true;
      try {
        const r = await api('POST','/api/parent/member/textbooks/rollback',{source,token});
        toast('已回退到第 ' + r.revision + ' 版。');
        void refreshTextbookBadge();
      } finally { await refresh(); rollback.disabled = false; }
    },'rollback-textbook');
    rows.push(fileLine('恢复更新前的分块','使用本机备份，无需登录会员。',rollback));
  }
  if (b.guideUnits?.length) rows.push(h('p', {}, '已装讲稿　' + b.guideUnits.map(u => u.title).join('、')));
  if (b.hasLegacy) rows.push(h('a', { class:'btn', href:path('legacy', b.file), download:'textbook-zones.json' }, '导出原有分块'));
  els.push(card('分块', ...rows, units));
  if (!complete && report) els.push(report);
  els.push(
    block(
      'actions',
      btn('导入分块包', () => $('#packPicker').click()),
      btn('删掉这本', () => confirmDelete('file', b.file, b.file), 'quiet')
    )
  );
  return els;
}
async function refresh() {
  const id = ++revision,
    file = new URLSearchParams(location.search).get('file');
  try {
    const data = await api('GET', file ? path('result', file) : base);
    if (id !== revision) return;
    workspace = data.workspace;
    inboxPath = data.inboxPath;
    if (data.inbox) pendingBooks = data.inbox;
    $('#family').textContent = data.family;
    document.title = $('#family').textContent + ' · ' + (file ? data.title : '课本');
    const key = JSON.stringify(data);
    if (key === snapshot) return;
    const view = $('#view'),
      opened = new Map([...view.querySelectorAll('details')].map((d) => [d.dataset.section, d.open]));
    const els = file ? resultPage(data) : shelfPage(data);
    view.replaceChildren(...els);
    view.setAttribute('aria-busy', 'false');
    if (snapshot && data.state === lastState)
      for (const d of view.querySelectorAll('details')) if (opened.has(d.dataset.section)) d.open = opened.get(d.dataset.section);
    lastState = data.state;
    snapshot = key;
  } catch (e) {
    if (id !== revision) return;
    if (!snapshot)
      $('#view').replaceChildren(
        block('card line', block('grow', e.message), h('a', { class: 'btn', href: '/parent/books' }, '回课本页'))
      );
    else toast(e.message);
  }
}
async function poll() {
  if (!document.hidden && !sending) await refresh();
  setTimeout(poll, 5000);
}
${LESSON_JS}
if (previewMode) void openPreview(); else { watchTextbookBadge(); void poll(); }
</script></body></html>`;
