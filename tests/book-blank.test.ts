/**
 * 同组在平板上用同一个比例书写，收起后仍用各自印刷格里的坐标。
 * 细长横线、近方框和竖括号都应容得下新笔，也不能把以前写在两端的原笔截掉。
 */
import assert from 'node:assert/strict';
import { blankBox, blankPoint, blankPreview, equationPaths, questionInk, questionWindow } from '../src/ui/stage/blank-box.ts';
import { BookInkSchema, CELL_UNIT, SquareGradeSchema, type BookInk } from '../src/schema/index.ts';

for (const [w, h] of [[90, 30], [37, 39], [41, 31], [42, 24], [38, 22]]) {
  const cell = [120, 145, 120 + w, 145 + h];
  const sw = Math.round(CELL_UNIT * w / Math.max(w, h)), sh = Math.round(CELL_UNIT * h / Math.max(w, h));
  for (const size of ['square', 'wide', 'long'] as const) {
    const empty = blankBox(cell, size, []);
    const [x, y, width, height] = empty.viewBox.split(' ').map(Number);
    const rect = { left: 433.92, top: 424.53, height: 244.75, width: 244.75 * empty.ratio };
    const k = Math.min(rect.width / width, rect.height / height);
    for (const [u, v] of [[0, 0], [.17, .73], [.9, .2], [1, 1], [-4, 7]]) {
      const pt = blankPoint(empty.frame, rect, rect.left + rect.width / 2 + (u - .5) * width * k,
        rect.top + rect.height / 2 + (v - .5) * height * k)!;
      assert.ok(Math.abs(pt.x - x - Math.max(0, Math.min(1, u)) * width) <= .501);
      assert.ok(Math.abs(pt.y - y - Math.max(0, Math.min(1, v)) * height) <= .501);
    }
    assert.ok(x >= 0 && y >= 0 && x + width <= sw && y + height <= sh);
    assert.ok(Math.abs(2 * x + width - sw) <= 1 && Math.abs(2 * y + height - sh) <= 1);
    const ratio = size === 'long' ? 3.2 : size === 'square' ? 1 : 1.5;
    assert.ok(Math.abs(width - height * ratio) <= .5);
    assert.deepEqual(blankBox(cell, size, [[[x, y], [x + width, y + height]]]), empty);
    assert.equal(blankBox(cell, size, [[[0, 0], [sw, sh]]]).viewBox, '0 0 ' + sw + ' ' + sh);

    // 横屏每一类答案都能写到白板两端，边上的数字回到题面时不被细长横线压扁。
    const board = { left: 357, top: 424, width: 753, height: 274 };
    const aspect = board.width / board.height;
    const { frame } = blankBox(cell, size, [], aspect);
    const points = [.02, .1, .5, .9, .98].map(u => {
      const p = blankPoint(frame, board, board.left + u * board.width, board.top + u * board.height)!;
      assert.ok(Math.abs((p.x - frame[0]) / frame[2] - u) < .005);
      assert.ok(Math.abs((p.y - frame[1]) / frame[3] - u) < .005);
      assert.ok(p.x >= 0 && p.x <= sw && p.y >= 0 && p.y <= sh);
      return [p.x, p.y] as [number, number];
    });
    assert.deepEqual(blankBox(cell, size, [points], aspect).frame, frame);
    for (const stroke of [points, points.slice(0, 2), points.slice(-1)]) {
      const [l, t, w, h] = blankPreview(cell, size, [stroke]).viewBox.split(' ').map(Number);
      assert.ok(stroke.every(([x, y]) => x > l && x < l + w && y > t && y < t + h));
      assert.ok(Math.abs(2 * l + w - stroke[0][0] - stroke.at(-1)![0]) < .001);
    }
  }
}

// 第 75 页四格合起来约为 6.5:1。偏在白板一边、写满两端或只有一点，回显都不能压扁或改动原笔。
const row = [200, 350, 410, 382];
for (const [x, y, w, h] of [[180, 45, 320, 64], [0, 0, 1000, 152], [523, 38, 0, 0]]) {
  const ink: [number, number][][] = [[[x, y]], [[x + w, y + h]]];
  const original = structuredClone(ink);
  const [[[left, top]], [[right, bottom]]] = equationPaths(row, ink).paths;
  assert.deepEqual(ink, original);
  assert.ok(left > row[0] && right < row[2] && top > row[1] && bottom < row[3]);
  assert.ok(Math.abs(left + right - row[0] - row[2]) < .001);
  assert.ok(Math.abs(top + bottom - row[1] - row[3]) < .001);
  if (h) {
    assert.ok(Math.abs((right - left) / (bottom - top) - w / h) < .001);
    assert.ok(bottom - top > (row[3] - row[1]) * .5);
  }
}

// 旧笔迹迫使整格取景时，宽手写格左右留白，落笔仍限制在原格内。
const rect = { left: 10, top: 30, width: 300, height: 200 };
assert.deepEqual(blankPoint([0, 0, 100, 100], rect, 110, 80), { x: 25, y: 25, sx: 2, sy: 2 });
assert.equal(blankPoint([0, 0, 100, 100], rect, 18, 80)?.x, 0);
assert.equal(blankPoint([0, 0, 100, 100], rect, 18, 80, true)?.x, -21, '橡皮移到框外时不擦边缘');
assert.equal(blankPoint([0, 0, 100, 100], { ...rect, height: 0 }, 30, 58), undefined);

// 自拟问题一整句写在同一格。屏幕只显示局部，题面、原书和交卷仍按整行取笔。
{
  const board = { left: 357, top: 424, width: 753, height: 274 };
  const ratio = board.width / board.height;
  const first = questionWindow(ratio, []);
  assert.equal(first.frame[0], 0);
  assert.equal(questionWindow(ratio, [], -100).frame[0], 0);
  assert.equal(questionWindow(ratio, [], 2000).frame[0], first.max);
  const strokes: BookInk['ink'] = [];
  for (let i = 0; i < 200; i++) {
    const { frame } = questionWindow(ratio, strokes, i / 199 * first.max);
    strokes.push([.1, .45, .9].map(t => {
      const x = board.left + board.width * t, y = board.top + board.height * t;
      const point = blankPoint(frame, board, x, y)!;
      assert.ok(Math.abs((point.x - frame[0]) * point.sx - board.width * t) < 1);
      assert.ok(Math.abs(point.y * point.sy - board.height * t) < 1);
      return [point.x, point.y];
    }));
  }
  assert.equal(questionInk(strokes), strokes);
  const cell = '100.95-答11';
  assert.ok(BookInkSchema.safeParse({ ink: [], cells: { [cell]: strokes } }).success);
  assert.ok(SquareGradeSchema.safeParse({ cell, strokes }).success);
  const { frame } = questionWindow(ratio, strokes);
  assert.ok(frame[0] > 0 && strokes.at(-1)!.every(([x]) => x >= frame[0] && x <= frame[0] + frame[2]));
  assert.equal(questionWindow(3.2, strokes, 500).frame[0], 500, '转屏保留正在看的地方');
  const line = blankPreview(row, 'long', strokes, true);
  assert.equal(line.unit, blankPreview(row, 'long', strokes.slice(0, 1), true).unit, '写到末尾不加粗');
  assert.ok(strokes.flat().every(([x, y]) => x > line.frame[0] && x < line.frame[0] + line.frame[2] &&
    y > line.frame[1] && y < line.frame[1] + line.frame[3]));
  const original = equationPaths(row, strokes, true);
  assert.ok(original.paths.flat().every(([x, y]) => x > row[0] && x < row[2] && y > row[1] && y < row[3]));
  assert.ok(original.unit < row[3] - row[1]);

  const previous: BookInk['ink'] = [[[0, 325], [500, 650], [1000, 325]]];
  const kept = structuredClone(previous), extended = questionInk(previous);
  assert.deepEqual(previous, kept, '只打开旧字不改原笔');
  assert.equal(questionInk(extended), extended, '接着写只换一次坐标');
  assert.ok(extended[0].every(([x, y]) => x >= 0 && x < CELL_UNIT / 8 && y >= 0 && y <= frame[3]));
  const [[x, y], [u, v]] = extended[0];
  assert.ok(Math.abs((v - y) / (u - x) - .65) < .01);
}
