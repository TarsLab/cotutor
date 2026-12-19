/** 执行会员页实际的目录脚本，覆盖筛选、失效包、重连和过期的自动检查响应。 */
import assert from 'node:assert/strict';
import { TEXTBOOK_CATALOG_JS, TEXTBOOK_FILTER_JS } from '../src/ui/parent/parent-textbook-catalog.ts';

const filter = new Function(TEXTBOOK_FILTER_JS + ';return filterTextbooks')();
const books = [
  {name:'语文一年级上册-统编版',source:'1',sha256:'a',state:'missing'},
  {name:'语文二年级上册-统编版',source:'2',sha256:'b',state:'ready'},
  {name:'语文二年级上册-统编版',source:'2',sha256:'c',state:'incompatible'},
  {name:'语文二年级下册-统编版',source:'3',sha256:'d',state:'update'},
  {name:'扩展读物',source:'4',sha256:'e',state:'protected'}
];
assert.deepEqual(filter(books,'','').rows,books);
const second = filter(books,'二年级','ready');
assert.deepEqual(second.choices,['一年级','二年级']);
assert.deepEqual(second.rows,[books[1]]);
assert.deepEqual(second.counts,[['update',1],['ready',1],['missing',0],['protected',0],['incompatible',1]]);
assert.deepEqual(filter(books,'一年级','update').rows,[]);
assert.deepEqual(filter(books,'六年级','installed').rows,books);
assert.equal(filter(books,'','protected').rows[0],books[4]);

class Control {
  value = '';
  hidden = false;
  textContent = '';
  children: unknown[] = [];
  onclick!: () => unknown;
  focus() {}
  setAttribute() {}
  replaceChildren(...children: unknown[]) { this.children = children; }
  append(child:unknown) { this.children.push(child); }
  scrollIntoView() {}
}
const controls = new Map<string,Control>();
const $ = (id:string) => {
  if (!controls.has(id)) controls.set(id,new Control());
  return controls.get(id)!;
};
const session = {active:true, problem:''};
const calls: string[] = [];
let install = 409, catalog = 200;
const failure = (status:number) => Object.assign(new Error('目录已变化'),{status});
async function api(_: string,path: string) {
  calls.push(path);
  if (path.endsWith('/install')) {
    if (install !== 200) throw failure(install);
    return {file:'二上.pdf',revision:3};
  }
  if (path === '/textbooks' && catalog !== 200) throw failure(catalog);
  return {books:structuredClone(books),checkedAt:Date.now()};
}
const app = new Function('$','api','session','Control',`
  const local={session,child:'测试'}, history={}, location={}, base='', busy='', edit='', pending=null;
  const events={}, addEventListener=(name,handler)=>events[name]=handler;
  const announce=()=>{}, textbookBadge=()=>{}, sizeText=()=>'', remindLater=()=>false;
  const write=(id,t)=>$(id).textContent=t, show=(id,v)=>$(id).hidden=!v, h=()=>new Control(), Option=Control;
  const run=async(_,task)=>{await task();drawTextbooks()}, message=e=>e.message, denied=()=>false, focusBook=()=>{};
  const readLocal=async()=>Object.assign(session,{active:true,problem:''});
` + TEXTBOOK_CATALOG_JS + `
  return { check:checkTextbooks, install:installTextbook, draw:drawTextbooks,
    navigate(hash){location.hash=hash;events.hashchange()},
    clear(){checkGeneration++;textbooks=null}, books:()=>textbooks };
`)($,api,session,Control);
const grade = $('#textbook-grade'), state = $('#textbook-status');
const late = app.check();
app.clear();
await late;
assert.equal(app.books(),null);
await app.check();
app.navigate('#textbook-updates');
assert.equal(state.value,'update');
assert.equal($('#textbook-list').children.length,1);
app.navigate('#textbook-center');
assert.equal(state.value,'');
assert.equal($('#textbook-list').children.length,books.length);
grade.value = '二年级'; state.value = 'ready';
app.draw();
assert.equal($('#textbook-list').children.length,1);
const target = app.books()[1];
await app.install(target);
assert.equal(target.stale,true);
assert.equal(target.state,'ready');
assert.equal(grade.value,'二年级');
assert.equal(state.value,'ready');
assert.equal(app.books().length,books.length);
assert.equal(app.books()[2].stale,undefined);

session.active = false; session.problem = '暂时无法确认';
app.draw();
assert.equal($('#textbooks').textContent,'刷新会员状态');
catalog = 503;
await $('#textbooks').onclick();
assert.deepEqual(calls.slice(-2),['/textbooks','/textbooks/check']);
assert.match($('#textbook-note').textContent,/上次保存/);
assert.equal(grade.value,'二年级');
assert.equal(state.value,'ready');
assert.equal(app.books()[1].stale,undefined);
catalog = 200;
await $('#textbooks').onclick();
assert.equal($('#textbook-note').hidden,true);
install = 200;
await app.install(app.books()[1]);
assert.equal(app.books()[1].state,'installed');
assert.equal(grade.value,'二年级');
assert.equal(state.value,'');
$('#textbook-reset').onclick();
assert.equal(grade.value,'');
assert.equal($('#textbook-list').children.length,books.length);
