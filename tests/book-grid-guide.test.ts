/** 第 76 页的原图手势和语音时钟。逐句手动放行，核对快划、续划和离开时不会把后续动作交给老师。 */
import assert from 'node:assert/strict';
import type { BookCutAction, BookGridTool } from '../src/schema/index.ts';
import { firstGridFrame, gridSteps } from '../src/ui/stage/book-grid-steps.ts';
import { check, done } from './_check.ts';

function guide(mode: BookGridTool['mode']) {
  const said: string[] = [], actions: BookCutAction[] = [], queue: (() => void)[] = [];
  let frame = firstGridFrame(mode), ready = 0;
  const run = gridSteps(mode, {
    onAction: action => actions.push(action),
    speak: text => { said.push(text); return new Promise<void>(resolve => queue.push(resolve)); },
    onReady: () => ready++,
  }, f => { frame = f; });
  async function play() {
    while (queue.length) { queue.shift()!(); await Promise.resolve(); }
  }
  function drag(x: number, y: number, u: number, v = y) {
    assert.ok(run.down(x, y));
    run.follow(u, v, true);
  }
  return { ...run, actions, said, ready: () => ready, frame: () => frame, play, drag };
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
assert.deepEqual(left.actions, [0, 1, 2, 3].map(row => ({ op: 'row', row })));
assert.deepEqual(left.said.slice(8), ['两个八', '三个八', '四个八']);
assert.equal(left.frame().step, 'finish');
assert.equal(left.ready(), 0);
await left.play();
left.advance();
assert.equal(left.ready(), 1);
assert.equal(left.frame().step, 'ready');
assert.equal(left.down(.4, 3.5), false);
check('后三排不逐格念，四个八说完才指向括号，一笔只记一排', true);

const middle = guide('slide');
assert.equal(middle.down(3, .5), false);
middle.drag(3, 1.5, 2);
assert.ok(middle.down(1.1, 1.75));
middle.follow(3.1, 2.8, false);
assert.equal(middle.frame().dx, 1);
middle.cancel();
assert.equal(middle.frame().dx, 0);
assert.deepEqual(middle.actions, []);
middle.drag(3, 2.5, 3.55, 2.8);
assert.equal(middle.down(4, 1.5), false);
assert.deepEqual(middle.actions, [{ op: 'slide', shift: 1 }]);
await middle.play();
assert.deepEqual(middle.said, ['排齐了，还是四个八。']);
assert.equal(middle.ready(), 1);
check('中图只拖动中间两排，取消不送动作，移动半格就能吸附', true);

const right = guide('stair');
assert.equal(right.down(6, 2), false);
right.drag(2, 3, 2);
assert.equal(right.frame().step, 'move');
right.drag(2, 2, 2.8, 1);
assert.deepEqual(right.actions, [{ op: 'turn' }]);
right.drag(2, 2, 5.5, 2.1);
assert.deepEqual(right.actions, [{ op: 'turn' }, { op: 'move', x: 5, y: 0 }]);
assert.deepEqual(right.said, ['转了四分之一圈。', '拼成了正方形，五个五。']);
await right.play();
assert.equal(right.ready(), 1);
const arrow = guide('stair');
arrow.drag(2.3, .6, 2.3);
arrow.drag(5, 1.6, 7.2, 1.2);
assert.deepEqual(arrow.actions, right.actions);
await arrow.play();
check('点左块转四分之一圈，朝右拖过大半也能补到右上角，短拖保留朝向', true);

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
done();
