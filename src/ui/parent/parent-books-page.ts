/**
 * 家长端「课本」收 PDF、看每本的结果。文件选择和拖放走同一个 XHR 队列，关弹层也能继续传。
 * 结果页地址带册名，五秒重读服务端的磁盘结果。助手由家长从 workspace 打开，页面只提供要复制的话。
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
const resultLink = (file, label, tutor) => h('a', { class: 'btn', href: '/parent/books?' + new URLSearchParams({file, tutor}) }, label);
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
function showUploads() {
  const busy = uploads.some((u) => u.state === '传送中' || u.state === '等着传');
  const received = uploads.filter((u) => u.state === '收下了');
  const rows = uploads.map((u) =>
    fileLine(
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
    )
  );
  const kids = [
    ...rows,
    block(
      'drop',
      '把 PDF 拖到这里，或 ',
      btn('选文件', () => $('#picker').click())
    )
  ];
  if (received.length && !busy)
    kids.push(
      block(
        'step',
        h('b', {}, '收下了 ' + received.length + ' 本'),
        h('p', {}, '在 ' + inboxPath + ' 里等助手。到 ' + workspace + ' 打开 Codex 或 Claude Code，把这段话发给它。'),
        block('prompt', initPrompt()),
        block(
          'actions',
          btn('复制这段话', () => copy(initPrompt()), 'primary'),
          btn('助手会做什么、要多久 ›', () => handoff(), 'quiet')
        )
      )
    );
  else kids.unshift(block('step', h('p', {}, '不用改名，不用选学科或年级，一次可以传几本。传完前请保持这一页开着。')));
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
      await refresh();
    }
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
  modal('pack', '分块包未导入', h('p', {}, memberBookError(e)),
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
  if (inbox.length)
    elements.push(
      block(
        'card inbox',
        block(
          'head',
          block('grow', h('h2', {}, '待整理 · ' + inbox.length + ' 本'), note('在 ' + inboxPath + ' 里等助手，孩子那边还看不到。')),
          btn('交给助手', () => handoff(), 'primary')
        ),
        ...inbox.map((i) =>
          block(
            'line',
            h('span', { class: 'paper-icon' }, 'PDF'),
            block(
              'grow',
              h('b', {}, i.file),
              h(
                'span',
                { class: 'meta' },
                [size(i.size), i.pages != null ? i.pages + ' 页' : '', when(i.at)].filter(Boolean).join(' · ')
              )
            ),
            note(i.problem ? 'PDF 读不出来' : i.hasText ? '有字' : '没有字，助手会先加一层字'),
            chip('等助手', 'warm'),
            btn('删掉', () => confirmDelete('inbox', i.file, i.file), 'quiet')
          )
        ),
        block('drop', '还有别的课本，可以拖到这一页上。')
      )
    );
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
    const missing = !t.optionalBook && !t.books.length && t.term ? '还没有' + (t.subject || '') + t.term + '册。' : '';
    lines.push(block('line', block('grow', note(missing + (t.all.length ? '想加别的课本，把 PDF 传进来，再交给助手放好。' : '把课本 PDF 传进来，再交给助手放好。'))), btn('传课本', showUploads)));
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
        complete ? '✓ 分块完成' : b.done ? '部分课已分好' : '照规则',
        complete ? 'ok' : 'warm'
      )
    )
  ];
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
  if (b.gradeAudio) {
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
    els.push(block(damaged ? 'card warn' : 'card', fileLine('已审配音　' + state,
      hint + (unavailable ? '' : '同步时只发送年级、教材指纹和音色指纹。'), unavailable ? null : sync)));
  }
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
  const getPack = async (source) => {
    modal('pack','获取分块包',h('p', {role:'status'},'正在按 PDF 指纹查找…'));
    try {
      const r = await api('POST', path('fetch',b.file) + '&source=' + source, {});
      modal('pack','已导入分块包', h('p', {}, '《'+title(r.file)+'》已更新 '+r.pages+' 页。'),
        r.gradeAudio?.note ? h('p', {}, '已审配音　' + r.gradeAudio.note) : '');
      void refreshTextbookBadge();
      await refresh();
    } catch (e) { packError(e); }
  };
  rows.push(fileLine('按 PDF 指纹查找分块包', (b.gradeAudio && !b.gradeAudio.unavailable ? '从会员获取时也会同步已审配音。' : '只发送原件指纹和兼容版本。') + '手改过的分块可在课本中心对照更新。',
    block('actions', b.communityZones && btn('从社区获取',()=>getPack('community')), btn('从会员获取',()=>getPack('member')))));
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
  if (!document.hidden) await refresh();
  setTimeout(poll, 5000);
}
${LESSON_JS}
if (previewMode) void openPreview(); else { watchTextbookBadge(); void poll(); }
</script></body></html>`;
