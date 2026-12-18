/** 运行家长课本中心内联的选页、框对照和角标逻辑。提交只传冲突的 PDF 页序，提醒只记在当前浏览器。 */
import assert from 'node:assert/strict';
import { TEXTBOOK_PLAN_JS, TEXTBOOK_UPDATE_JS } from '../src/ui/parent/parent-textbook-update.ts';
import { TEXTBOOK_NOTICE_JS } from '../src/ui/parent/parent-textbook-notice.ts';

const { textbookPlan, changedBox, removedBoxes } = new Function(TEXTBOOK_PLAN_JS + ';return {textbookPlan,changedBox,removedBoxes}')();
const pages = ['local','remote','conflict','same','conflict'].map((kind, i) => ({page:i+6,kind}));
assert.deepEqual(textbookPlan(pages,new Set()),{conflicts:[pages[2],pages[4]],take:[],keep:3});
assert.deepEqual(textbookPlan(pages,new Set([6,7,8,9,99])),{conflicts:[pages[2],pages[4]],take:[8],keep:2});
assert.deepEqual(textbookPlan(pages,new Set([10,8])),{conflicts:[pages[2],pages[4]],take:[8,10],keep:1});
assert.deepEqual(textbookPlan([],new Set([8])),{conflicts:[],take:[],keep:0});

const box = {id:'poem',kind:'body',box:[80,120,630,700]};
const original = new Map([[box.id,box]]);
assert.equal(changedBox(original, structuredClone(box)),false);
assert.equal(changedBox(original, {...box,box:[80,121,630,700]}),true);
assert.equal(changedBox(original, {...box,id:'new'}),true);
assert.deepEqual(removedBoxes(original,[{...box,box:[0,0,20,20]}]),[]);
assert.deepEqual(removedBoxes(original,[{...box,id:'new'}]),[box]);

const saved = new Map<string,string>();
const storage = {
  setItem(key:string,value:string) { saved.set(key,value); },
  getItem(key:string) { return saved.get(key); },
  removeItem(key:string) { saved.delete(key); }
};
const badge = {hidden:false,textContent:''};
let now = 100;
const {remindLater,textbookBadge} = new Function('localStorage','Date','$',
  TEXTBOOK_NOTICE_JS + ';return {remindLater,textbookBadge}')(storage,{now:()=>now},()=>badge);
const book = {sha256:'a',state:'update'}, newer = {sha256:'b',state:'update'};
const shelf = [book, {sha256:'c',state:'installed'}, {sha256:'d',state:'protected'}];
textbookBadge(shelf);
assert.equal(badge.textContent,'1 册分块可更新');
assert(remindLater(book,true));
textbookBadge(shelf);
assert.equal(badge.hidden,true);
assert(!remindLater(newer));
textbookBadge([...shelf,newer]);
assert.equal(badge.textContent,'1 册分块可更新');
now += 86400000;
assert(!remindLater(book));
assert.equal(saved.size,0);
assert(remindLater(book,true));
assert(!remindLater(book,false));
assert.equal(saved.size,0);

// 直接跑弹窗的事件处理，覆盖关闭后的迟到响应、跨页选择、校验失败和可回退结果。
class Control {
  open = false;
  hidden = false;
  checked = false;
  style = {};
  dataset = {};
  children: unknown[] = [];
  onclick!: () => Promise<void> | void;
  onchange!: (e: {target:{value:string}}) => void;
  replaceChildren(...nodes: unknown[]) { this.children = nodes; }
  append(node:unknown) { this.children.push(node); }
  showModal() { this.open = true; }
  close() { this.open = false; }
  querySelector() { return this; }
  focus() {}
}
const nodes = new Map<string,Control>();
const $ = (id:string) => {
  if (!nodes.has(id)) nodes.set(id,new Control());
  return nodes.get(id)!;
};
const source = 'pdf', sha256 = 'raw', token = 'comparison', view = {boxes:[box],cells:0};
const row = {source,sha256,state:'update',name:'试用册',localRevision:1,revision:2};
const changes = pages.map(p => ({...p,printed:p.page-5,before:view,local:view,remote:view}));
let fail = true;
const calls: unknown[] = [];
async function api(method:string,path:string,body:unknown) {
  calls.push([method,path,body]);
  if (path.endsWith('/compare')) return {changes,token,from:1,to:2};
  if (fail) throw Object.assign(new Error('跨页不完整'),{status:409,body:{error:'textbook_merge'}});
  return {file:'试用册.pdf',revision:2,kept:[6,10],rollback:{revision:1,token:'backup'}};
}
const open = new Function('$','h','api','remindLater',`
  const base='/member', show=(id,visible)=>{$(id).hidden=!visible};
  const write=()=>{}, addEventListener=()=>{}, announce=()=>{}, draw=()=>{}, denied=()=>false;
  const CSS={escape:s=>s}, message=e=>e.message;` + TEXTBOOK_UPDATE_JS + ';return compareTextbook;')($,()=>new Control(),api,remindLater);
const cancelled = open(row);
$('#update-cancel').onclick();
await cancelled;
assert.equal($('#textbook-update').open,false);
assert.equal($('#update-confirm').hidden,true);
await open(row);
assert.equal($('#update-decision input[value=local]').checked,true);
$('#update-decision').onchange({target:{value:'remote'}});
$('#update-conflict').onclick();
assert.equal($('#update-decision input[value=local]').checked,true);
$('#update-conflict').onclick();
assert.equal($('#update-decision input[value=remote]').checked,true);
await $('#update-confirm').onclick();
assert.equal($('#update-error').hidden,false);
assert.equal($('#update-confirm').hidden,false);
assert.equal(row.state,'update');
fail = false;
await $('#update-confirm').onclick();
assert.deepEqual(calls.at(-1),['POST','/member/textbooks/update',{source,sha256,token,take:[8]}]);
assert.equal(row.state,'installed');
assert.equal(row.localRevision,2);
assert.equal($('#textbook-update').open,false);
console.log('家长课本更新的角标、提醒、逐页选择、重试与安装结果通过');
