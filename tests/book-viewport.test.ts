/** 用孩子页内联的课状态和消息处理器检查挪窗。用手动时钟区分逐次上报和合并录课，避免依赖浏览器时序。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import type { Box, Lesson, PageSource, PhotoSpace } from '../src/schema/lesson.ts';
import { KID_PAGE } from '../src/ui/kid/kid-page.ts';

const from = KID_PAGE.indexOf('  const LS =');
const to = KID_PAGE.indexOf('  const bpNeighbors =', from);
assert.ok(from >= 0 && to > from, '孩子页的一节课处理器');
const book: PageSource = {
  kind: 'book', id: '数学.pdf#乘法', src: '数学.pdf', title: '乘法', layout: 'math', pages: [75, 76], cut: 40, pick: false,
};
const first: Box = [0, 0, 1000, 750], last: Box = [0, 1350, 1000, 2100];

function fixture(page: PageSource = book, reel = false) {
  const initial = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } });
  // 只替代页面外围的控件、消息出口和时钟。课状态、舞台去重和录课全部走页面原逻辑。
  return new Function('lessonPage', 'lessonStep', 'initial', 'REEL', `
    const noop = () => {}, TRIAL = false, PREVIEW = false;
    const S = { stage:{ id:'stage' }, thread:'0800-1', date:'2026-12-30', tutor:{ name:'老师' } };
    const BP = { base:'textbook', synthesize:false, vision:false }, RD = { rate:1 }, ZR = {};
    const deviceMedia = () => ({ capture:false });
    const LV = { on: true, model: { status:'idle' } }, dispatches = [], controls = [];
    const liveDispatch = e => dispatches.push(e.type), cvGhost = noop, syncSquareVoice = noop;
    let focused = false;
    const classList = { toggle:(k,on)=>{ if (k === 'book-squares') focused = on; }, remove:noop, contains:()=>false };
    const document = { body:{ classList } }, $ = () => ({ classList, setAttribute:noop });
    const tcOpen = () => null, tcSync = noop, pickHide = noop, cwShow = noop, hwMenu = noop;
    const unitPage = noop, motionShow = noop;
    const lnBook = noop, lnStage = noop, rdUi = noop, renderGo = give => controls.push(give), tutorColor = () => 'blue';
    const choiceView = () => ({}), choiceClear = noop, penInk = () => !focused && lsInk() > LS.inkAt;
    const readView = () => RD.menu ? { reader:{ preview:LS.readWindow?.[1] ? 1 : 0 } } : null;
    const homeworkBubble = noop, prepareEnglish = noop, prepareVisibleGroups = noop, previewSoon = noop, PV_HAND_MS = 1500;
    const sent = [], board = [], recorded = [];
    const postStage = m => { if (m.type === 'lesson') sent.push(structuredClone(m)); };
    const lvSend = m => { if (m.t === 'board') board.push(m.body); };
    const playRec = r => { if (r.k === 'lesson') recorded.push(r.l); };
    const timers = new Map();
    const setTimeout = (fn, ms) => { const tick = () => fn(); timers.set(tick, ms); return tick; };
    const clearTimeout = tick => timers.delete(tick);
    ${KID_PAGE.slice(from, to)}
    LS.on = true; LS.l = initial;
    lsShow();
    return { LS, RD, LV, sent, recorded, board, controls, dispatches, timers, receive:lsStageMsg, show:lsShow, capture:lsCapture };
  `)(lessonPage, lessonStep, initial, reel) as {
    LS: { l: Lesson; readWindow: Box | null };
    RD: { menu?: { title?: number } };
    LV: { on: boolean; model: { status: string } };
    controls: boolean[];
    dispatches: string[];
    sent: { type: string; lesson: Lesson; readonly: boolean; gridSession?: { oral: boolean; vision: boolean; synthesize: boolean }; read?: { reader: { preview: number } } }[];
    recorded: Lesson[];
    board: { k: string; base: string; thread: string; box?: Box; image?: string }[];
    timers: Map<() => void, number>;
    receive(m: { type: string; page?: string; box?: Box; image?: string; pts?: number[][]; space?: PhotoSpace; active?: boolean }): void;
    show(): void;
    capture(): void;
  };
}

const ui = fixture();
assert.equal(ui.sent[0].gridSession?.oral, false, '没有麦克风时不要求口述给老师');
assert.equal(ui.sent[0].gridSession?.vision, false);
assert.equal(ui.sent[0].gridSession?.synthesize, false);
for (const box of [first, last]) ui.receive({ type: 'view', page: book.id, box });
assert.deepEqual(ui.LS.readWindow, last);
assert.deepEqual(ui.LS.l.view, last);
assert.deepEqual(ui.board.map(b => [b.k, b.thread, b.base, b.box]), [first, last].map(b => ['view', '0800-1', book.id, b]));
assert.equal(ui.sent.length, 1, '孩子自己挪窗不回传整课');
assert.equal(ui.controls.length, 1, '孩子自己挪窗不重画首页控件');
assert.equal(ui.recorded.length, 1, '连续挪窗暂不写下一帧');
assert.deepEqual([...ui.timers.values()], [350]);
for (const tick of [...ui.timers.keys()]) tick();
assert.deepEqual(ui.recorded.map(l => l.view), [null, last], '录课保留最后一窗，不改写先前帧');
ui.show();
assert.equal(ui.sent.length, 1, '其他控件刷新也不补发仅视窗改变的课');
ui.receive({ type: 'ready' });
assert.deepEqual(ui.sent.map(m => m.lesson.view), [null, last], '舞台重新就绪要拿到最新窗');

ui.receive({ type: 'view', page: book.id, box: first });
ui.receive({ type: 'stroke', pts: [[1, 2], [3, 4]] });
assert.equal(ui.sent.length, 3, '落笔仍同步');
assert.deepEqual(ui.sent[2].lesson.view, first);
assert.deepEqual(lessonPage(ui.sent[2].lesson)?.kid.ink, [[[1, 2], [3, 4]]]);
ui.LS.l = lessonStep(ui.LS.l, { t: 'act', act: { k: '看', label: '例题', box: last } });
ui.show();
assert.equal(ui.sent.length, 4);
assert.deepEqual(ui.sent[3].lesson.look?.box, last, '老师带看仍同步');
ui.receive({ type: 'view', page: book.id, box: last });
ui.capture();
assert.deepEqual(ui.recorded.at(-1)?.view, last, '离开时能立即补录刚挪的窗');
assert.equal(ui.timers.size, 0);

const next = { ...book, id: '数学.pdf#除法', title: '除法' };
ui.LS.l = lessonStep(ui.LS.l, { t: 'act', act: { k: '翻', page: next } });
ui.show();
const reports = ui.board.length;
ui.receive({ type: 'view', page: book.id, box: last });
ui.receive({ type: 'shot', page: book.id, box: last, image: '旧图' });
assert.equal(ui.LS.l.view, null);
assert.equal(ui.LS.readWindow, null);
assert.equal(ui.board.length, reports, '晚到的窗与图都不能报在下一课');
ui.receive({ type: 'shot', page: next.id, box: first, image: '新图' });
assert.equal(ui.board.at(-1)?.base, next.id);
assert.equal(ui.board.at(-1)?.image, '新图');

const math = fixture();
math.receive({ type: 'view', page: book.id, box: last });
for (const active of [true, false]) math.receive({ type: 'squareFocus', page: book.id, active });
assert.deepEqual(math.controls, [false], '空卷开收不重画首页控件');
assert.deepEqual(math.recorded.at(-1)?.view, last, '进题时保留原书最后一窗');
assert.equal(math.timers.size, 0);
math.receive({ type: 'stroke', pts: [[1, 2], [3, 4]] });
for (const active of [true, false]) math.receive({ type: 'squareFocus', page: book.id, active });
assert.deepEqual(math.controls.slice(-3), [true, false, true], '待交的新笔在收卷后仍能给老师看');
math.LV.on = false;
math.show();
assert.equal(math.controls.at(-1), false, '独立书写时不显示给老师看');
const reading = fixture();
reading.LV.model.status = 'reading';
reading.receive({ type: 'squareFocus', page: book.id, active: true });
assert.deepEqual(reading.dispatches, ['readStop'], '进题先停点读');
assert.equal(reading.controls.length, 2, '同步点读控件');

const prose = fixture({ ...book, layout: 'prose', id: '语文.pdf#荷花' });
prose.RD.menu = {};
prose.show();
prose.receive({ type: 'readWindow', page: prose.LS.l.at!, box: last });
prose.receive({ type: 'view', page: prose.LS.l.at!, box: first });
assert.deepEqual(prose.sent.slice(1).map(m => m.read?.reader.preview), [0, 1, 0], '朗读菜单仍能跟随即时窗和停手窗预览');

const playback = fixture(book, true);
for (const box of [first, last, first]) {
  playback.LS.l = lessonStep(playback.LS.l, { t: 'view', box });
  playback.show();
}
assert.deepEqual(playback.sent.map(m => m.lesson.view), [null, first, last, first], '回放和向前拖动都要跟随记录的窗');
assert.ok(playback.sent.every(m => m.readonly));
assert.deepEqual(playback.recorded, []);
assert.deepEqual(playback.board, []);

const photo = fixture({ kind: 'photo', id: '作业', title: '作业', photos: [], pick: false });
const space = { after: 100, height: 800 };
photo.receive({ type: 'view', box: last });
photo.receive({ type: 'view', box: last, space });
assert.deepEqual(photo.sent.map(m => m.lesson.view), [null, last, last], '照片页仍同步视窗和坐标系');
assert.deepEqual(photo.sent.at(-1)?.lesson.viewSpace, space);
console.log('孩子挪窗、最新录课、换课迟到消息与回放位置通过');
