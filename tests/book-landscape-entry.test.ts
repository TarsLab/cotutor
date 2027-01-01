/** 用孩子页的实际入口脚本控制请求先后。翻书、换诗或安装代改变后，晚到的回复不能把上一幅画挂回来。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { LANDSCAPE_ENTRY_JS } from '../src/ui/kid/book-landscape.ts';

const pending: { url:string; reply:(value:{ canvas:boolean })=>void }[] = [];
const live = new Function('pending', `
  const S = { stage:true }, LS = { on:true, l:{} }, RD = { parts:[1], generation:'a' };
  const REEL = false, PREVIEW = false, film = null, document = { hidden:false };
  const page = { id:'书#诗', entry:'诗@2', src:'书', kind:'book', layout:'prose', title:'诗' };
  const dir = { ...page, id:'书#目录', entry:null, title:'目录' };
  const BP = { toc:{ page:dir, opening:page.entry, entries:[{title:'诗',page}] } };
  const label = {}, motionButton = { querySelector:()=>label };
  let current, spot = 0, landscape = null, motionChoice = null;
  const motionUrl = (p,k,gen) => p.entry + '/' + k + '/' + gen;
  const api = (_,url) => new Promise(reply=>pending.push({url,reply}));
  const readerTapOk = () => true, filmTitle = () => spot;
  const landscapeReadTitle = () => RD.k;
  const landscapeOpen = (title,url) => { landscape = { title,url }; };
  const landscapeClose = () => { landscape = null; };
  const lessonPage = () => current;
  const visit = p => { current = p; LS.l.at = p.id; motionShow(p); };
  const bpGo = e => visit(e.page);
  ${LANDSCAPE_ENTRY_JS}
  return { dir:()=>visit(dir), turned:()=>{ motionTurned = performance.now(); }, wait:()=>{ motionFrom = 0; }, click:motionButton.onclick, button:motionButton, label, RD,
    show:k=>{ spot=k; visit(page); }, scene:()=>landscape?.url };
`)(pending) as {
  dir():void; turned():void; wait():void; click():void; button:{ hidden:boolean }; label:{ textContent:string };
  RD:{ generation:string; mode:string; k:number }; show(k:number):void; scene():string|undefined;
};
const finish = async (i:number, canvas = true) => {
  pending[i].reply({canvas});
  await new Promise(resolve=>setImmediate(resolve));
};
live.dir();
assert.ok(live.button.hidden);
await finish(0);
assert.equal(live.label.textContent, '《诗》');
live.click();
assert.equal(live.scene(), undefined);
assert.equal(pending[1].url,'诗@2/0/a');
await finish(1);
assert.equal(live.scene(),'诗@2/0/a&play=landscape');
live.click();
assert.equal(live.scene(),undefined);
live.show(1);
live.show(4);
live.show(4);
assert.equal(pending.length,4);
await finish(3,false);
await finish(2);
assert.ok(live.button.hidden);
live.RD.generation = 'b';
live.show(4);
await finish(4);
live.click();
assert.equal(live.scene(),'诗@2/4/b&play=landscape');
live.click();
live.RD.mode = 'playing';
live.RD.k = 1;
live.show(4);
await finish(5);
live.click();
assert.equal(live.scene(),'诗@2/1/b&play=landscape');
live.click();
live.dir();
live.show(0);
await finish(6);
assert.ok(live.button.hidden);
await finish(7);
assert.equal(live.scene(),undefined);
assert.equal(live.label.textContent,'');
// 按箭头翻来的课，按钮晚一步露面时可能正在手指底下。头半秒按了不算，过后照常。
live.dir();
live.turned();
live.show(1);
await finish(9);
assert.equal(live.button.hidden,false);
live.click();
assert.equal(live.scene(),undefined);
live.wait();
live.click();
assert.equal(live.scene(),'诗@2/1/b&play=landscape');
