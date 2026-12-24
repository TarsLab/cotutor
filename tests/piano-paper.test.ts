/**
 * 第 76 页琴键答卷。认图用替身，单独验送出去的图、抄录边界和本地判据。
 * 连加和拆两簇都要能过，不能只看两个答案恰巧写对就发勋章。
 */
import assert from 'node:assert/strict';
import { PNG } from 'pngjs';
import { readPianoPaper } from '../src/runtime/journal/piano-paper.ts';
import type { PaperVerdict } from '../src/schema/book-squares.ts';
import type { BookInk } from '../src/schema/index.ts';
import type { Look } from '../src/scenes/look.ts';
import { check, done } from './_check.ts';

type Ink = BookInk['ink'];
const pen: Ink = [[[100, 80], [220, 80], [100, 260]]];
const cells: Ink[] = [pen, [[[100, 80], [220, 260]]]];
const expected = ['49', '35'];
const white = '7×7=49（个）', black = '5×7=35（个）';
const keys = { white: 7, black: [1, 2, 4, 5, 6], octaves: 7 };
const model = 'test-vision';
const calls: Parameters<Look>[0][] = [];
const look = (text: string): Look => async o => {
  calls.push(o);
  return { ok: true, text, ms: 1 };
};
const read = (text: string) => readPianoPaper(pen, cells, expected, keys, model, look(text));
async function grade(verdict: PaperVerdict, work: string[], answers = expected) {
  const text = JSON.stringify({ work, answers });
  assert.equal(await read(text), verdict, text);
}

const dot: Ink = [[[127, 42], [129, 47]]];
const taps: Ink = [[[40, 40]], [[500, 300]]];
for (const [work, answers] of [[[], cells], [dot, cells], [taps, cells], [pen, [pen]], [pen, [pen, dot]]] as [Ink, Ink[]][]) {
  assert.equal(await readPianoPaper(work, answers, expected, keys, model, look('')), 'unclear');
}
assert.equal(calls.length, 0);
await grade('correct', [white, black]);
assert.equal(calls.length, 1);
const [call] = calls;
assert.equal(call.model, model);
assert.doesNotMatch(call.prompt, /琴|白键|黑键|乘|49|35|四十九|三十五/);
assert.equal(call.image.mime, 'image/png');
const { width, height, data } = PNG.sync.read(call.image.data);
const dark = (x: number, y: number) => data[(y * width + x) * 4] < 40;
assert.ok(dark(width / 2, 220) && dark(width / 4, 580) && dark(width * .75, 580));
assert.ok(dark(width / 4 - 40, 640) && dark(width * .75 + 40, 640));
assert.ok(!dark(5, 5) && !dark(width - 5, height - 5));
check('缺笔与误触不送认图，三块原笔合成一张图且提示词无题面和答案', true);

await grade('correct', ['黑键：７ ｘ ５＝３５个', '白：7*7=49 (个)'], ['４９', '３５']);
await grade('correct', ['7+7+7+7+7+7+7=49(个)', '5+5+5+5+5+5+5=35(个)']);
await grade('correct', ['7+7+7+7+7=35(个)', '7×6+7=49(个)']);
await grade('correct', ['3×7+7×2=35(个)', white]);
await grade('correct', [white, '7×(2+3)=35(个)']);
await grade('correct', [white, '2+3=5', '5×7=35(个)']);
await grade('correct', [white, '7×(2+3)=7×2+7×3=14+21=35(个)']);
await grade('correct', [white, '3×7=21(个)', '7×2=14', '14+21=35(个)']);
check('白黑两行可交换，乘法两序、连加、分组与拆两簇均可', true);

for (let groups = 2; groups <= 9; groups++) {
  const answers = [groups * 7, groups * 5].map(String);
  const solve = (work: string[]) => readPianoPaper(pen, cells, answers, { ...keys, octaves: groups }, model, look(JSON.stringify({ work, answers })));
  const line = '7×' + groups + '=' + answers[0] + '个';
  assert.equal(await solve([line, groups + '×5=' + answers[1] + '个']), 'correct');
  assert.equal(await solve([line, '2×' + groups + '=' + 2 * groups, groups + '×3=' + 3 * groups,
    2 * groups + '+' + 3 * groups + '=' + answers[1] + '个']), 'correct');
  assert.equal(await solve([line, groups + '×2+3×' + groups + '=' + answers[1] + '个']), 'correct');
  if (groups !== 7) assert.notEqual(await solve([white, black]), 'correct');
}
check('换成二至九组时，白黑两行与两簇小计按新图核对', true);

const changed = { white: 6, black: [1, 3, 4], octaves: 4 };
const solve = (work: string[]) => readPianoPaper(pen, cells, ['24', '12'], changed, model,
  look(JSON.stringify({ work: ['6×4=24个', ...work], answers: ['24', '12'] })));
assert.equal(await solve(['1×4=4', '2×4=8', '4+8=12个']), 'correct');
assert.equal(await solve(['3×4=12个']), 'correct');
assert.equal(await solve(['5×4=20个']), 'equation');
assert.equal(await solve(['6+6=12个']), 'equation');
assert.equal(await solve(['1×4=4', '4+8=12个']), 'equation');
check('换成每组白键六个、黑键一加二，按新键位核对分簇和总数', true);

await grade('equation', [white]);
await grade('equation', [white, white, black]);
await grade('equation', ['黑键：' + white, '白键：' + black]);
await grade('equation', [white, '17+18=35(个)']);
await grade('equation', [white, '7×6=35(个)']);
await grade('equation', [white, '7×2=14', '7×3=21', black]);
await grade('calculation', [white, '5×7=36(个)'], ['49', '36']);
await grade('calculation', [white, '7×5=7×7=35(个)']);
await grade('calculation', [white, '7×2=16', '7×3=21', '14+21=35(个)']);
await grade('unit', [white, '5×7=35']);
await grade('unit', ['7×7=49(组)', black]);
await grade('answer', [white, black], ['35', '49']);
await grade('answer', [white, black], ['49', '36']);
assert.equal(await readPianoPaper(pen, cells, ['48', '35'], keys, model,
  look(JSON.stringify({ work: [white, black], answers: expected }))), 'retry');
check('算式、单位、答句与本地参考值均需对上，额外矛盾的式子不能忽略', true);

await grade('unclear', [white, '?', black]);
await grade('unclear', [white, black], ['49', '?']);
await grade('unclear', [white, black], ['49']);
await grade('unclear', [white, black], ['49', '3或5']);
assert.equal(await read('49\n35'), 'unclear');
assert.equal(await read(JSON.stringify({ work: [white, black], answers: expected, correct: true })), 'unclear');
assert.equal(await readPianoPaper(pen, cells, expected, keys, model, async () => ({ ok: false, error: 'offline', ms: 0 })), 'unavailable');
assert.equal(await readPianoPaper(pen, cells, expected, keys, model, async () => { throw new Error('timeout'); }), 'unavailable');
check('不把猜字、残缺识图、模型自评或模型失败当成完成', true);
done();
