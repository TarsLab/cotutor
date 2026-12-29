/** 检查两条窄条各自恢复哪条边，演示收回后才换方向。制包时拦下把两个条件合在一次的解法。 */
import assert from 'node:assert/strict';
import { areaStripTool, areaStripProblem } from '../src/schema/legacy-math/area-strip-source.ts';
import { stripProgress } from '../src/schema/legacy-math/area-strip.ts';
const input = { kind: 'areaStrip' as const, add: 1, rightArea: 16, bottomArea: 25 };
const blanks = ['原宽', '原长', '原面积'].map((label, i) => ({ kind: 'digits' as const, label, suffix: i === 2 ? '平方米' : '米' }));
const demo = ['原宽 16÷1＝16（米）', '原长 25÷1＝25（米）', '25×16＝400（平方米）'];
const keys = [['16'], ['25'], ['400']];
assert.equal(areaStripProblem(input, blanks, demo, keys), undefined);
for (const data of [{ add: 0 }, { add: 2 }, { rightArea: 25 }, { bottomArea: 12 }, { length: 25 }])
  assert.ok(!areaStripTool.safeParse({ ...input, ...data }).success);
assert.ok(areaStripProblem(input, blanks, demo, [['25'], ['16'], ['400']]));
assert.ok(areaStripProblem(input, blanks, demo, [['16'], ['25'], ['442']]));
assert.ok(areaStripProblem(input, blanks, demo.slice().reverse(), keys));
assert.ok(areaStripProblem(input, blanks.map(b => ({ ...b, suffix: '米' })), demo, keys));
for (let n = 1; n <= 9; n++) for (let w = 1; w < 25; w++) for (let l = w + 1; l <= 32; l++) {
  const t = areaStripTool.parse({ ...input, add: n, rightArea: w * n, bottomArea: l * n });
  assert.equal(areaStripProblem(t, blanks,
    ['原宽 ' + w*n + '÷' + n + '＝' + w + '（米）', '原长 ' + l*n + '÷' + n + '＝' + l + '（米）', l + '×' + w + '＝' + l*w + '（平方米）'],
    [[String(w)], [String(l)], [String(l*w)]]), undefined);
}
for (const [step, expected] of [0, 1, 1, 0, -1, -1, 0].entries()) {
  assert.equal(stripProgress(step, 1), expected);
  assert.equal(stripProgress(step + 1, 0), expected);
  for (let t = 0; t <= 100; t++) {
    const v = stripProgress(step, t / 100);
    assert.ok(step <= 3 ? v >= 0 && v <= 1 : v <= 0 && v >= -1);
  }
}
console.log('长方形扩建的窄条、原边长和面积通过');
