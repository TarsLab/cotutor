/** 第 76 页的原图手势和语音时钟。逐句手动放行，核对快划、续划和离开后不再往下念。 */
import assert from 'node:assert/strict';
import type { BookGridTool } from '../src/schema/index.ts';
import { SQUARES_ZONE } from '../src/schema/book-squares.ts';
import type { BookFollow } from '../src/schema/book-explanation.ts';
import { gridModes, gridWidth, readGridSeries, seriesTool } from '../src/schema/book-grid-series.ts';
import { gridLines, pageCues } from '../src/schema/book-voice-cues.ts';
import { finalGridFrame, firstGridFrame, gridAreas, gridGesture, gridReview, gridSteps } from '../src/ui/stage/book-grid-steps.ts';
import { guides } from './_book-current.ts';
import { check, done } from './_check.ts';

const squares = guides[SQUARES_ZONE];
function squareTool(mode: BookGridTool['mode'], script: BookFollow) {
  const entry = script.entries[gridModes.indexOf(mode)];
  assert.ok(entry.kind === 'grid' && entry.stage);
  return entry.stage.tool;
}

function guide(mode: BookGridTool['mode'], cell = 60, script = squares, tool = squareTool(mode, script)) {
  const said: string[] = [], queue: (() => void)[] = [];
  let frame = firstGridFrame(mode), ready = 0;
  const run = gridSteps({ tool,
    script,
    speak: text => { said.push(text); return new Promise<void>(resolve => queue.push(resolve)); },
    onReady: () => ready++,
  }, f => { frame = f; });
  async function play() {
    while (queue.length) { queue.shift()!(); await Promise.resolve(); }
  }
  const down = (x: number, y: number) => run.down(x, y, cell);
  function drag(x: number, y: number, u: number, v = y) {
    assert.ok(down(x, y));
    run.follow(u, v, true);
  }
  return { ...run, tool, said, ready: () => ready, frame: () => frame, play, down, drag };
}

const left = guide('rows');
assert.equal(left.down(.4, 1.5), false);
left.drag(.5, .5, .54);
assert.deepEqual(left.said, []);
assert.ok(left.down(.4, .8));
left.follow(2.8, .72, false);
assert.equal(left.frame().lit, 3);
assert.deepEqual(left.said, ['一']);
left.follow(.2, 1.3, true);
await left.play();
assert.deepEqual(left.said, ['一', '二', '三']);
left.drag(3.4, .6, 7.1, 1.3);
assert.equal(left.frame().lit, 8);
assert.equal(left.frame().spoken, 4);
assert.equal(left.down(.5, 1.5), false);
await left.play();
assert.equal(left.frame().row, 2);
assert.deepEqual(left.said, [...'一二三四五六七八']);
check('手指慢慢挪才逐格念，划回去不熄灭，续划不用够到边缘，老师数完才换行', true);

for (const y of [1.5, 2.5, 3.5]) {
  left.drag(.5, y, 6.3, y + .6);
  left.follow(8.2, y, true);
}
assert.equal(left.frame().row, 4);
assert.deepEqual(left.said.slice(8), ['两个八', '三个八', '四个八']);
assert.equal(left.frame().step, 'finish');
assert.equal(left.ready(), 0);
await left.play();
left.advance();
assert.equal(left.ready(), 1);
assert.equal(left.frame().step, 'ready');
assert.equal(left.down(.4, 3.5), false);
check('后三排不逐格念，四个八说完才指向括号，一笔只亮一排', true);

for (let lit = 0; lit < 8; lit++) {
  const row = guide('rows');
  for (let i = 0; i < lit; i++) row.drag(i + .5, .5, i + .88);
  assert.equal(row.frame().lit, lit);
  const action = gridGesture(row.tool, row.frame(), squares);
  assert.ok(action?.gesture === 'swipe');
  const x = action.from[0] / 100, end = action.to[0] / 100;
  assert.ok(x > 0 && x < end && end === 7.5);
  row.drag(x, .5, end - .08);
  await row.play();
  assert.deepEqual(row.said, [...'一二三四五六七八']);
  assert.equal(row.frame().row, 2);
  row.stop();
}
check('从每个续划位置沿图标滑到箭尖附近都能收完一行，剩两格时也不需要越过箭尖', true);

const middle = guide('slide');
assert.equal(middle.down(3, .5), false);
middle.drag(3, 1.5, 2);
assert.ok(middle.down(1.1, 1.75));
middle.follow(3.1, 2.8, false);
assert.equal(middle.frame().dx, 1);
middle.cancel();
assert.equal(middle.frame().dx, 0);
middle.drag(3, 2.5, 3.55, 2.8);
assert.equal(middle.down(4, 1.5), false);
assert.equal(middle.frame().dx, 1);
await middle.play();
assert.deepEqual(middle.said, ['排齐了，还是四个八。']);
assert.equal(middle.ready(), 1);
check('中图只拖动中间两排，取消就退回原位，移动半格就能吸附', true);

const right = guide('stair');
assert.equal(right.down(6, 2), false);
right.drag(2, 3, 2.2, 4.2);
assert.equal(right.frame().step, 'turn');
check('竖向翻看时在橙色块附近抬手，不误转方格', true);
right.drag(2, 3, 2);
assert.equal(right.frame().step, 'move');
right.drag(2, 2, 2.8, 1);
assert.equal(right.frame().step, 'move');
right.drag(2, 2, 5.5, 2.1);
assert.deepEqual([right.frame().dx, right.frame().dy], [5, -1]);
assert.deepEqual(right.said, ['转了四分之一圈。', '拼成了正方形，五个五。']);
await right.play();
assert.equal(right.ready(), 1);
const arrow = guide('stair');
assert.equal(arrow.down(2.3, .6), false);
arrow.drag(2.3, 2.6, 2.3);
arrow.drag(5, 1.6, 7.2, 1.2);
await arrow.play();
assert.deepEqual(arrow.frame(), right.frame());
check('点左块转四分之一圈，朝右拖过大半也能补到右上角，短拖保留朝向', true);

for (const pitch of [32, 60]) {
  const rows = guide('rows', pitch), slide = guide('slide', pitch), stair = guide('stair', pitch);
  assert.equal(rows.down(3.5, 1.3), false);
  rows.drag(3.5, .5, 3.5);
  assert.equal(rows.frame().lit, 0);
  assert.ok(rows.down(3.5, .6));
  assert.equal(rows.down(.5, .5), false);
  rows.follow(6, 2.6, false);
  rows.follow(7.5, 1.1, true);
  assert.deepEqual(gridAreas(rows.tool, rows.frame(), squares), []);
  await rows.play();
  assert.deepEqual(rows.said, [...'一二三四五六七八']);
  assert.equal(rows.down(3.5, .7), false);
  rows.drag(4.5, 1.4, 4.7, 3.8);
  assert.equal(rows.frame().lit, 0);
  rows.drag(5.5, 1.4, 7.5);
  assert.equal(rows.frame().row, 3);
  assert.ok(rows.down(.5, 2.5));
  rows.follow(7.5, 2.5, false);
  rows.cancel();
  assert.equal(rows.frame().row, 3);
  rows.drag(6.7, 2.5, 7.5);
  assert.equal(rows.frame().row, 4);
  assert.equal(slide.down(4, 3.2), false);
  slide.drag(4, 1.4, 4.6, 4.2);
  assert.equal(slide.frame().dx, 0);
  slide.drag(8, 1.6, 8.45, 1.3);
  assert.equal(slide.frame().dx, 1);
  assert.equal(stair.down(.4, 1.5), false);
  assert.ok(stair.down(3.5, 1.5));
  stair.follow(3.5, 3.5, false);
  stair.follow(3.5, 1.5, true);
  assert.equal(stair.frame().step, 'turn');
  stair.drag(3.5, 1.5, 3.5);
  assert.equal(stair.down(.4, 4.5), false);
  assert.equal(stair.down(7, 3.6), false);
  assert.ok(stair.down(5, 2));
  stair.follow(7.5, 1.5, false);
  stair.cancel();
  assert.equal(stair.frame().step, 'move');
  assert.deepEqual([stair.frame().dx, stair.frame().dy], [0, 0]);
  stair.drag(6.3, 1.75, 7.6, 1.5);
  assert.deepEqual([stair.frame().dx, stair.frame().dy], [5, -1]);
  for (const item of [slide, stair]) {
    assert.deepEqual(gridAreas(item.tool, item.frame(), squares), []);
    await item.play();
    assert.deepEqual(gridAreas(item.tool, item.frame(), squares), []);
  }
}
check('只在当前排、橙块和箭头带起手，跨排不换动作，从中段跟进也能走完，结束后整张图都可翻页', true);

for (const [mode, guide, dx, dy] of [
  ['rows', left, 0, 0], ['slide', middle, 1, 0], ['stair', right, 5, -1],
] as const) {
  const final = finalGridFrame(squareTool(mode, squares));
  assert.deepEqual(guide.frame(), final);
  assert.deepEqual([final.step, final.dx, final.dy], ['ready', dx, dy]);
}
check('三图回看与跟学结束的格子位置一致，平移保持一格，阶梯保持旋转并拼到右上角', true);

const count = guide('rows'), turn = guide('stair');
count.advance();
turn.advance();
turn.advance();
count.stop();
turn.stop();
await Promise.all([count.play(), turn.play()]);
assert.deepEqual(count.said, ['一']);
assert.equal(turn.ready(), 0);
assert.equal(count.down(.5, .5), false);
check('键盘可以依次推进，收起后不续念也不再指向括号', true);

const rows = gridReview(left.tool, squares);
assert.deepEqual(rows.slice(0, 4).map(s => s.progress), [1, 2, 3, 4].map(row => ({ phase: 'count', row })));
assert.deepEqual(rows.slice(0, 4).map(s => s.speech), ['八', '十六', '二十四', '三十二']);
assert.deepEqual(rows.slice(0, 4).map(s => s.expression), ['8', '8 + 8', '8 + 8 + 8', '8 + 8 + 8 + 8']);
assert.ok(rows.slice(0, 4).every(s => s.result === undefined));
check('点左图括号再按排累加，每个累计数单独配音，连加和亮起的排数一致', true);

for (const [mode, formula, fact, total] of [
  ['rows', '8 + 8 + 8 + 8 = 8 × 4 =', '四八三十二。', 32],
  ['slide', '4 个 8　8 × 4 =', '四八三十二。', 32],
  ['stair', '5 个 5　5 × 5 =', '五五二十五。', 25],
] as const) {
  const review = gridReview(squareTool(mode, squares), squares);
  assert.ok(review.every(s => s.ms > 0 && pageCues(SQUARES_ZONE, undefined, squares).includes(s.speech)));
  const end = mode === 'rows' ? review.slice(4) : review;
  assert.deepEqual(end.map(s => s.progress), [{ phase: 'multiply' }, { phase: 'result' }, { phase: 'fill' }]);
  assert.ok(end.every(s => s.expression === formula));
  assert.deepEqual(end.map(s => s.result), [undefined, total, total]);
  assert.match(end[0].speech, mode === 'rows' ? /四个八相加/ : mode === 'slide' ? /一个也没多，一个也没少/ : /每排五个，一共五排/);
  assert.equal(end[1].speech, fact);
  assert.ok(end[2].speech.includes(total === 32 ? '三十二个小正方形' : '二十五个小正方形'));
}
check('三图按各自重点讲到乘法，口诀响起才补上得数，演示填入时说出小正方形总数', true);
const cues = Array.from({ length: 17 }, (_, i) => '新版第' + (i + 1) + '句');
cues[1] = cues[0];
const script = structuredClone(squares), entry = script.entries[0];
assert.ok(entry.kind === 'grid' && entry.stage);
entry.cues = cues;
const reviewCues = [cues[7], ...cues.slice(11)];
entry.stage.review.forEach((frame, i) => frame.speech = reviewCues[i]);
const changed = guide('rows', 60, script);
changed.advance();
await changed.play();
for (let i = 0; i < 3; i++) changed.advance();
await changed.play();
assert.deepEqual(changed.said, cues.slice(0, 11));
assert.deepEqual(gridReview(changed.tool, script).map(f => f.speech), reviewCues);
assert.equal(gridReview(left.tool, squares)[0].speech, '八');
check('相同的计数词仍各念一次，第一排数完和第一次累计共用题稿里的第八句', true);
// 舞台沿本书给出的路线实际落指。只有教具而没有随书编排时，不拦截翻页也不猜回看内容。
for (const [i, mode] of gridModes.entries()) {
  const run = guide(mode, 40), tool = run.tool;
  assert.equal(gridGesture(tool, run.frame()), undefined);
  assert.deepEqual(gridAreas(tool, run.frame()), []);
  assert.deepEqual(gridReview(tool), []);
  for (let k = 0; k < [tool.rows.length, 1, 2][i]; k++) {
    const action = gridGesture(tool, run.frame(), squares)!;
    const [x, y] = action.from, [u, v] = action.gesture === 'tap' ? action.from : action.to;
    assert.ok(x < gridWidth(tool) * 100 && y < tool.rows.length * 100);
    run.drag(x / 100, y / 100, u / 100, v / 100);
    await run.play();
  }
  assert.equal(run.ready(), 1);
  assert.deepEqual(run.frame(), finalGridFrame(tool));
}
check('随书路线能走到三图终点，缺稿时没有手势和回看', true);

// 独立验证不同尺寸的计数、平移和旋转。按键推进不依赖具体教材的坐标。
for (const rows of [3, 4, 5]) for (const cols of [3, 6, 9]) for (const side of [3, 4, 5]) {
  const shape = { rows, cols, side }, tools = gridModes.map(mode => seriesTool(mode, shape));
  assert.deepEqual(readGridSeries(tools), shape);
  const cues = [cols + 2 * rows + 1, 4, 5].map((n, i) => Array.from({ length: n }, (_, j) => i + '-' + j));
  const script: BookFollow = { v: 1, entries: cues.map((cues, i) => ({ kind: 'grid', hit: gridModes[i], cues })) };
  for (const [i, tool] of tools.entries()) {
    const run = guide(tool.mode, 40, script, tool);
    for (let k = 0; k < [rows, 1, 2][i]; k++) {
      run.advance();
      await run.play();
    }
    assert.equal(run.ready(), 1);
    assert.deepEqual(run.frame(), finalGridFrame(tool));
    const { totals, equation, fact, ending } = gridLines(tool, script);
    assert.deepEqual(run.said, cues[i].slice(0, i ? i : cols + rows - 1));
    assert.deepEqual([...(i ? [] : totals), equation, fact, ending], i ? cues[i].slice(i) : [cues[0][cols - 1], ...cues[0].slice(cols + rows - 1)]);
  }
}
check('不同尺寸的三图，按键能走到终点且朗读、累计与格数相符', true);
done();
