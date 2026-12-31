/** 课页实际内联脚本。模拟合篇、换课和迟到的家庭服务回复，验证看过的时机和挑战的边界。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { UNIT_ENTRY_JS } from '../src/ui/kid/first-unit.ts';

const requests: { url: string; op: string; answer(value: unknown): void }[] = [];
const ui = new Function('requests', `
  const S = { tutor:{ subject:'语文', name:'老师' }, thread:'0800-1', date:'2026-12-31' };
  const page = entry => ({ id:'书#' + entry, entry, kind:'book', layout:'prose', src:'书' });
  const BP = { toc:{ page:page('目录'), firstUnit:[['合篇@1','第二首@1'],['春天@2'],['夏天@3']],
    entries:['合篇@1','第二首@1','春天@2','夏天@3'].map(entry => ({ page:page(entry), title:entry.split('@')[0] })) } };
  const LS = { on:true, l:{} }, RD = { generation:'甲' }, LV = { model:{ status:'quiet' } };
  const document = {}, REEL = false, PREVIEW = false, film = null, button = {hidden:true};
  let panel, dest;
  const $ = id => id === '#st-unit' ? button : { click:() => { dest = '目录'; } };
  const noop = () => {}, landscapeClose = noop, readerClose = noop, pickHide = noop, lsShow = noop;
  const bpGo = e => { dest = e.title; }, guidingSquares = () => false;
  const unitGameOpen = (_, options) => { panel = options; }, unitGameClose = () => { panel = undefined; };
  const api = (_, url, body) => new Promise(answer => requests.push({url,op:body.op,answer}));
  ${UNIT_ENTRY_JS}
  return { button, LS, view:unitViewed, panel:()=>panel, dest:()=>dest,
    go:entry => { const p = page(entry); RD.at = LS.l.at = p.id; return unitPage(p); },
    advance:() => unitNext(LS.l.at) };
`)(requests) as {
  button: { hidden: boolean; onclick(): void }; LS: { opening?: Promise<void> };
  go(entry: string): string | undefined; view(base: string): Promise<void>; advance(): void;
  panel(): { nextTitle: string; replay(signal: AbortSignal): Promise<void>; next(): void } | undefined; dest(): string | undefined;
};
const tick = () => new Promise(resolve => setImmediate(resolve));
assert.equal(ui.go('目录'), undefined);
assert.ok(ui.button.hidden);
assert.equal(ui.go('第二首@1'), 'challenge');
assert.ok(!ui.button.hidden);
assert.equal(requests.length, 0);
await Promise.all([ui.view('书#合篇@1'), ui.view('书#第二首@1'), ui.view('书#第二首@1')]);
assert.deepEqual(requests.map(r => r.op), ['view']);
assert.equal(new URL(requests[0].url, 'http://localhost').searchParams.get('base'), '书#第二首@1');
requests[0].answer(true);
ui.button.onclick();
ui.button.onclick();
await tick();
assert.deepEqual(requests.map(r => r.op), ['view','open']);
assert.equal(ui.go('春天@2'), 'next');
assert.ok(ui.button.hidden);
const opened = { deal:'一局', game:{}, saved:[] };
requests[1].answer(opened);
await tick();
assert.equal(ui.panel(), undefined, '翻走后不弹上一课');
ui.advance();
assert.equal(ui.dest(), '夏天');
ui.go('夏天@3');
ui.advance();
assert.equal(ui.dest(), '目录');
ui.go('合篇@1');
ui.advance();
await tick();
requests[2].answer(opened);
await tick();
const game = ui.panel()!;
assert.equal(game.nextTitle, '春天', '跳过合篇内另一首，进入下一编号课');
const ctrl = new AbortController();
const waiting = game.replay(ctrl.signal);
await tick();
ctrl.abort();
requests[3].answer(opened);
await waiting;
assert.equal(ui.panel(), game, '离开重玩时不重开');
game.next();
assert.equal(ui.dest(), '春天');
ui.go('别的单元@7');
assert.equal(ui.panel(), undefined);
assert.ok(ui.button.hidden);
