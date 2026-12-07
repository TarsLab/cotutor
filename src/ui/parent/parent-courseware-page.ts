/**
 * 家长的课件页。草稿和已发布课件共用选页器，范围框与缩图双向同步。家长预览始终能翻整个原件。
 */
import { faviconLinks } from '../shared/favicon.ts';
import { BRAND_CSS, BRAND_JS, titleLogo } from '../shared/brand.ts';
import { pageDomJs } from '../shared/page-dom.ts';
import { inlineScript } from '../shared/inline-lib.ts';

export const PARENT_COURSEWARE_PAGE = String.raw`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="manifest" href="/parent/manifest.webmanifest">${faviconLinks()}
<title>家长 · 课件</title>
<style>
:root{--ink:#2b2b2b;--dim:#746f66;--line:#e9e5dc;--accent:#b4531f;--green:#23764b;--ground:#f6f5f1}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--ground);color:var(--ink);font:16px/1.5 -apple-system,"PingFang SC",sans-serif}
main{max-width:980px;margin:auto;padding:24px max(20px,env(safe-area-inset-left)) 70px}
.top,nav,.ttl,.row,.bar,.file,.intro,.actions,label{display:flex;align-items:center;gap:12px}.top{gap:20px;margin-bottom:28px}.ttl{font-size:20px;font-weight:700;gap:8px}
nav{gap:0;padding:3px;background:#e9e6de;border-radius:12px;width:min(420px,52%)}nav a{flex:1;text-align:center;color:var(--dim);font-size:15px;padding:7px 0;border-radius:9px;text-decoration:none}nav [aria-current]{background:white;color:var(--ink);font-weight:600;box-shadow:0 1px 3px #0001}
button,.dev,input,select{font:inherit;color:inherit;border:1px solid #dedad0;background:white;border-radius:9px;padding:7px 13px;min-width:0}button,.dev{cursor:pointer;text-decoration:none;white-space:nowrap;font-size:15px}button:disabled{opacity:.4;cursor:default}.dev{margin-left:auto;color:var(--dim);font-size:13px}button:hover{border-color:#a19a8d}.primary{background:var(--accent);border-color:var(--accent);color:white;font-weight:600}
.grow,label input:not([type=checkbox]){flex:1;min-width:0}h1,h2,p{margin:0}h1{font-size:24px}h2{font-size:18px}p,small{font-size:14px;color:var(--dim)}.intro{justify-content:space-between;margin-bottom:14px}
.card{background:white;border-radius:15px;margin:14px 0;box-shadow:0 1px 2px #21120006}.bar,.file{padding:14px 20px}.file{border-top:1px solid var(--line);gap:16px}.dot{height:10px;width:10px;border-radius:50%}.tag,.count{font-size:13px;color:var(--dim);font-weight:400}.tag{display:inline-block;margin-left:8px;padding:2px 7px;background:#fbf0e3;border-radius:6px;color:#915022}.file b{overflow-wrap:anywhere}
.cover{width:46px;height:58px;background:#f4f1ea;object-fit:contain;border-radius:4px;box-shadow:0 1px 4px #0002}.file p{margin-top:4px}.actions{gap:8px}.empty{padding:16px 20px;color:var(--dim)}.album{justify-content:space-between;padding:16px 20px}
#album{appearance:none;width:44px;height:26px;background:#ccc6bb;padding:3px;border:0;border-radius:16px;cursor:pointer}#album:before{content:"";display:block;background:white;width:20px;height:20px;border-radius:50%;box-shadow:0 1px 2px #0003}#album:checked{background:var(--green)}#album:checked:before{transform:translateX(18px)}
dialog{border:0;border-radius:18px;padding:0;width:min(980px,95vw);height:min(89dvh,960px);max-width:none;max-height:none;color:inherit;box-shadow:0 20px 90px #0003}dialog[open]{display:flex;flex-direction:column}dialog::backdrop{background:#29261f66}dialog.short{width:min(500px,94vw);height:fit-content}.head{padding:16px 22px;flex:none;border-bottom:1px solid var(--line)}.head h2{overflow-wrap:anywhere}.fields{padding:14px 22px;display:flex;gap:12px;flex-wrap:wrap}.fields label{gap:8px;font-size:15px}.fields input,.fields select{max-width:100%}.fields p{width:100%}
#range{width:100%}.fields .range{flex:1 0 50%}.fields .name{flex:1 1 50%}.selected{color:var(--green);font-weight:600}.warn,#warning{color:#a33922;font-size:14px}.quiet{border:0;color:var(--accent);background:transparent}.warn{margin-right:auto}#warning:empty{display:none}#warning{padding:8px 20px}
.scroll{overflow:auto;overscroll-behavior:contain;background:var(--ground);padding:18px 22px;flex:1}.grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:18px 14px;align-content:start}
.sheet{position:relative;background:none;padding:0;border:0;color:var(--dim);line-height:1.6}.sheet img{width:100%;display:block;aspect-ratio:3/4;background:white;object-fit:contain;border-radius:8px;border:2px solid transparent;box-shadow:0 1px 5px #0001;margin-bottom:4px}.sheet i{position:absolute;right:7px;top:7px;width:24px;height:24px;background:white;border:1.5px solid #c9c6bf;border-radius:50%;font:600 16px/22px system-ui;color:transparent}.sheet[aria-pressed=true] img{border-color:var(--green)}.sheet[aria-pressed=true] i{background:var(--green);border-color:var(--green);color:white}.sheet[aria-pressed=false] img{opacity:.5}
.preview{padding:0 0 22px;text-align:center}.preview img{width:min(100%,760px);aspect-ratio:auto 3/4;background:white;box-shadow:0 2px 6px #0002}.preview p{padding:14px 0 7px}.short .fields label{flex:1 0 100%}.short select{flex:1}.short .actions{padding:12px 20px 20px;justify-content:flex-end}
${BRAND_CSS}
@media(max-width:720px){main{padding:16px 12px 48px}.top{flex-wrap:wrap;gap:10px;margin-bottom:18px}nav{width:100%;order:3}.bar,.file,.album,.head,.fields{padding:12px}.file{gap:10px;flex-wrap:wrap}.file .grow{min-width:60%}.file .actions{width:100%;justify-content:flex-end}.grid{grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.scroll{padding:12px}.preview{padding:0 0 15px}dialog:not(.short){width:100%;height:100dvh;border-radius:0;padding-top:env(safe-area-inset-top)}.fields{gap:9px}.fields .name,.fields .range{flex-basis:100%}.fields select{flex:1}.fields p{font-size:13px}.head{gap:8px}.head button{padding-inline:10px}.intro p{font-size:13px}.head h2{font-size:17px}button{font-size:14px}}
</style></head><body><main>
<header class="top"><div class="ttl"><span id="ct-mark" class="ct-draw ct-hover">${titleLogo(true)}</span>家长</div><nav aria-label="家长端"><a href="/parent/home">首页</a><a href="/parent">记录</a><a href="/parent/books">课本</a><a aria-current="page" href="/parent/courseware">课件</a><a href="/parent/notes">笔记</a><a href="/parent/settings">设置</a></nav><a class="dev" href="/dev" target="_blank" rel="noopener">工作台 ↗</a></header>
<div class="intro"><div><h1>课件</h1><p>传一份 PDF 或几张图片，选好孩子和老师一起看的页。</p></div><button id="upload" class="primary" disabled>传课件</button></div>
<p id="status" role="status"></p><div id="cards"></div>
<label class="album card">孩子能从相册加课件<input type="checkbox" role="switch" id="album" disabled></label></main>
<input type="file" id="picker" accept=".pdf,application/pdf,image/*" multiple hidden>
<dialog id="modal"></dialog>
<script>
${pageDomJs(3200)}
${BRAND_JS}
${inlineScript(new URL('../../shared/courseware.ts', import.meta.url))}
const base = '/api/parent/courseware', dlg = $('#modal'), statusLine = $('#status');
let state, owner, pending, busy = false;
const btn = (label, click, cls = '') => h('button', { type:'button', class:cls, on:{click} }, label);
const src = (r, n, type = 'thumb') => base + '/' + type + '?' + new URLSearchParams({ id:r.id, p:n, v:r.revision, draft:pending === r ? 1 : 0 });
const range = r => r.total === r.pages.length ? '全部' : '只看 ' + r.pages.length + ' 页 · ' + courseRange(r.pages);
const warn = e => { const msg = e.body?.error === 'local_only' ? '请在这台电脑上打开，或先设置家长 PIN。' : e.message; (dlg.open ? $('#warning') : statusLine).textContent = msg; };
const refresh = async () => {
  try {
    state = await api('GET', base);
    $('#album').disabled = false; $('#album').checked = state.album;
    $('#upload').disabled = !state.tutors.length;
    statusLine.textContent = state.tutors.length ? '' : '还没有启用「看课件」的老师。';
    const teachers = [...state.tutors];
    for (const r of state.items) if (!teachers.some(t => t.name === r.tutor)) teachers.push({name:r.tutor, display:r.tutor, unavailable:true});
    $('#cards').replaceChildren(...teachers.map(t => {
      const items = state.items.filter(r => r.tutor === t.name);
      return h('section',{class:'card'},h('div',{class:'bar'},h('i',{class:'dot',style:'background:'+(t.color || '#9b7d51')}),h('h2',{},t.display),h('span',{class:'count grow'},items.length + ' 份'),!t.unavailable && btn('传课件',()=>choose(t.name),'quiet')),
        items.length ? items.map(r => h('div',{class:'file'},h('img',{class:'cover',alt:'',src:src(r,r.pages[0]),loading:'lazy'}),
          h('div',{class:'grow'},h('b',{},r.name),r.by === 'kid' && h('span',{class:'tag'},'孩子加的'),h('p',{},(r.kind === 'pdf' ? 'PDF' : '图片')+' · '+r.total+' 页　'+range(r))),
          h('div',{class:'actions'},btn('打开',()=>preview(r)),btn('选页',()=>edit(r)),h('button',{'aria-label':'管理 '+r.name,on:{click:()=>manage(r)}},'⋯'))))
        : h('p',{class:'empty'},'还没有课件'));
    }));
  } catch(e) { warn(e); }
};
// 图片还没有尺寸时也先占好纸面，只请求视口上下各一排。大 PDF 不排一长队拦住孩子的阅读请求。
let observer;
const show = (title, controls, contents, small = false) => {
  observer?.disconnect();
  dlg.classList.toggle('short',small);
  dlg.replaceChildren(h('div',{class:'row head'},h('h2',{class:'grow'},title),...controls),h('div',{id:'warning',role:'alert'}),...contents);
  if (!dlg.open) dlg.showModal();
  const scroller = $('.scroll',dlg);
  if (scroller) {
    observer = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) if (isIntersecting) {
        observer.unobserve(target); target.src = target.dataset.src;
      }
    },{root:scroller,rootMargin:'190px 0px'});
    scroller.querySelectorAll('img[data-src]').forEach(img=>observer.observe(img));
  }
};
const cancel = () => {
  if (busy) return;
  const r = pending; pending = null; dlg.close(); dlg.replaceChildren();
  if (r) api('DELETE', base, {id:r.id,revision:r.revision,draft:true}).catch(warn);
};
dlg.addEventListener('close', () => observer?.disconnect());
dlg.addEventListener('cancel', e => { e.preventDefault(); cancel(); });
const info = r => {
  const name = h('input',{value:r.name,required:true,'aria-label':'名字'});
  const tutor = h('select',{'aria-label':'老师'}, state.tutors.map(t => h('option',{value:t.name,selected:t.name === r.tutor},t.display)));
  const fields = h('div',{class:'fields'},h('label',{class:'name'},'名字',name),h('label',{},'老师',tutor));
  return {fields,name,tutor};
};
const save = async (r, fields, pages, remove = false) => {
  if (busy || remove && !confirm('删掉「'+r.name+'」和它的原件？')) return;
  busy = true;
  try {
    await api(remove ? 'DELETE' : 'PUT',base,{id:r.id,revision:r.revision,draft:r === pending,name:fields.name.value,tutor:fields.tutor.value,pages});
    pending = null; dlg.close(); dlg.replaceChildren(); await refresh();
  } catch(e) {warn(e);} finally {busy = false;}
};
const manage = r => {
  const fields = info(r);
  show('管理课件',[btn('取消',cancel)], [fields.fields,h('div',{class:'actions'},btn('删除课件',()=>save(r,fields,r.pages,true),'warn'),btn('保存',()=>save(r,fields,r.pages),'primary'))],true);
};
const preview = r => {
  const seen = new Set(r.pages);
  show(r.name,[btn('选页',()=>edit(r),'primary'),btn('关上',cancel)],[h('div',{class:'scroll preview'},Array.from({length:r.total},(_,i)=>h('div',{},h('p',{class:seen.has(i+1)?'selected':''},'第 '+(i+1)+' 页 · '+(seen.has(i+1)?'孩子可看':'仅家长可看')),h('img',{alt:'第 '+(i+1)+' 页',decoding:'async','data-src':src(r,i+1,'page')}))))]);
};
const edit = r => {
  let pages = [...r.pages];
  const fields = info(r), input = h('input',{id:'range',placeholder:'5–12, 15',value:courseRange(pages)});
  const grid = h('div',{class:'scroll grid'}), count = h('span',{class:'selected'}), done = btn('保存',()=>save(r,fields,pages),'primary');
  const sync = (rewrite = true) => {
    const picked = new Set(pages || []);
    if (rewrite) input.value = courseRange(pages || []);
    input.setAttribute('aria-invalid',String(pages === null));
    count.textContent = pages === null ? '请检查页码' : '已选 '+picked.size+' / '+r.total+' 页';
    done.disabled = !picked.size || !fields.name.value.trim() || !fields.tutor.value;
    Array.from(grid.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(picked.has(i+1))));
  };
  for (let n=1;n<=r.total;n++) {
    const b = btn('',()=>{ const set = new Set(pages || []); if (set.has(n)) set.delete(n); else set.add(n); pages = [...set].sort((a,b)=>a-b); sync(); },'sheet');
    b.setAttribute('aria-label','第 '+n+' 页');
    b.append(h('img',{'data-src':src(r,n),alt:'',decoding:'async'}),h('i',{'aria-hidden':true},'✓'),String(n)); grid.append(b);
  }
  input.oninput = () => { pages = input.value.trim() ? courseNumbers(input.value,r.total) : []; sync(false); };
  fields.name.oninput = () => sync(false);
  fields.fields.append(h('label',{class:'range'},'只看',input),btn('全选',()=>{pages=Array.from({length:r.total},(_,i)=>i+1);sync();},'quiet'),count,h('p',{},'点掉不看的页，或填页码，如 5–12, 15。没选的页孩子和老师都看不到。'));
  show('选页',[btn('取消',cancel),done],[fields.fields,grid]); sync();
};
const choose = t => { if (busy) return; owner=t; $('#picker').value=''; $('#picker').click(); };
$('#upload').onclick=()=>choose(state.tutors[0].name);
$('#picker').onchange=async e => {
  const files = [...e.target.files]; if (!files.length || busy) return;
  if (files.some(f=>/\.pptx?$/i.test(f.name))) {statusLine.textContent='请在 WPS、PowerPoint 或 Keynote 里另存成 PDF 再传';return;}
  busy=true; statusLine.textContent='正在读课件…';
  try {
    const form=new FormData(); form.set('tutor',owner); files.forEach(f=>form.append('files',f));
    const res=await fetch(base+'/upload',{method:'POST',body:form}); const r=await res.json();
    if (!res.ok) throw new Error(r.message || '没有传好，请重试。');
    pending=r; statusLine.textContent=''; edit(r);
  } catch(e) {warn(e);} finally {busy=false;}
};
$('#album').onchange=async e => {
  const el=e.target; el.disabled=true;
  try {await api('PATCH',base,{album:el.checked});} catch(e) {el.checked=!el.checked;warn(e);} finally {el.disabled=false;}
};
refresh();
</script></body></html>`;
