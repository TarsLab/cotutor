/**
 * 给表内乘法每个题型换题号、格名和条件。预期答案单列，不能由生产代码或旧示范生成。
 * 同一版式的变题须能编译、画图、独立判题，换条件后不能沿用旧稿的板书。
 */
import { handwritingPaper } from './_book-independent.ts';
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkTimes, checkTimesMove, timesAnswers, timesProblem } from '../src/runtime/journal/book-times-grade.ts';
import { timesLessonPlan, type TimesLessonPlan } from '../src/schema/book-activity.ts';
import { GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { timesLessonLayoutSteps } from '../src/schema/book-times-lesson.ts';
import { publicTimes, type TimesMaterial } from '../src/schema/book-times-source.ts';
import { timesTasks, type TimesTask } from '../src/schema/book-times-tasks.ts';
import { mathLesson } from './_book-math-paper.ts';
import { activities } from './_book-current.ts';

const changed: { [K in TimesTask]: [Partial<TimesMaterial[K]>, string, string[]?] } = {
  park: [{ rows: [[2, 4], [3, 3], [4, 4], [5, 3]] }, ''],
  rides: [{ rows: [[3, 4], [4, 3], [5, 4]], example: [3, 3] }, '3 4 5 3+3+3=9'],
  twenty: [{ pair: [4, 12] }, '4×12'],
  rods: [{ rows: [[3, 4], [5, 3], [2, 4]] }, '3 3 3 3 12 3 4 12 5 5 5 15 5×3=15 2+2+2+2=8 2×4=8'],
  cherries: [{ pair: [4, 5], pictures: [['一排樱桃', 80, 40, 950, 185]] }, '5 4 4×5=20'],
  array: [{ pair: [5, 4] }, ''],
  cake: [{ pair: [5, 3] }, '3 5 5+5+5=15 5×3=15'],
  circles: [{ rows: [[2, 4], [3, 3]] }, '2+2+2+2=8 2×4=8 3+3+3=9 3×3=9'],
  houses: [{ labels: ['5×3', '2×3', '4×6', '不连'] }, '1 2 2 0 0 3 3 3'],
  sumProduct: [{ pair: [5, 3] }, '15 15'],
  opinions: [{ rows: [[2, 6], [3, 4]] }, ''],
  purple: [{ pair: [4, 5] }, '4 5 5 4'],
  split20: [{ total: 12, sizes: [3, 4, 6] }, '4 3+3+3+3 3 4+4+4 6+6=12'],
  triangles: [{ cols: 6, rows: 4, move: 3 }, '6×4=24'],
  repeated: [{ rows: [[7, 4], [9, 3], [12, 3], [2, 19]] }, '28 27 36 38'],
  change: [{ rows: [[2, 4], [3, 6]] }, '5 5'],
  sign: [{ example: [5, 3] }, ''],
  fives: [{ factors: [2, 1, 4, 3, 5] }, '10 15 20 25 10 5 20 20 二十 15 15 十五 25 二十五'],
  relay: [{ pair: [2, 5] }, ''],
  bananas: [{ pair: [4, 3] }, '4 3 12 三四十二'],
  fours: [{ factors: [2, 1, 3, 4] }, '8 12 16 8 4 4 四 12 12 十二 16 十六'],
  threes: [{ factor: 4, factors: [1, 3, 4] }, '4 4 12 12 十二 16 十六'],
  twos: [{ factor: 3, factors: [2, 3] }, '6 9 九'],
  one: [{ factor: 2 }, '4 四'],
  facts: [{ rows: [[2, 6], [3, 5]] }, '12 二六十二 15 三五十五'],
  objects: [{ rows: [[4, 2], [5, 3]] }, '4 2 8 5 3 15'],
  apples: [{ sides: [2, 3, 4, 5, 6] }, '4 二二得四 3 × 3 9 三三得九 4 × 4 16 四四十六 5 × 5 25 五五二十五'],
  jumps: [{ runners: [['小鸭', 3], ['小牛', 4], ['小猫', 6]] }, ''],
  reverse: [{ rows: [[3, 4], [5, 6], [1, 3]] }, '3×4=12 4×3=12 5×6=30 6×5=30 1×3=3 3×1=3'],
  pencils: [{ rows: [[4, 2], [4, 3]], units: [['枝']] }, '4×2=8 4×3=12'],
  river: [{ totals: [8, 20, 16, 12], animals: ['小狗', '小兔', '小鸡', '小牛'] }, '4 9 11 0 1 6 2 5 7 3 8 10'],
  triples: [{ each: 4, dots: 21 }, '4 8 12 16 20'],
  shapes: [{ sum: 12, product: 20, triangles: 3 }, '4 5 12'],
  horses: [{ each: 4, full: 4, extra: 3 }, ''],
  peaches: [{ each: 5, full: 3, extra: 2 }, '5 3 + 2 17'],
  columns: [{ pair: [3, 4] }, '15 3 5'],
  sixes: [{ factors: [1, 2, 4, 3, 5, 6] }, '18 24 30 36 6 6 六 12 12 十二 24 24 二十四 18 18 十八 30 30 三十 36 三十六'],
  sixFacts: [{ rows: [[5, 4], [3, 4], [5, 3]], parts: [[16, 4], [15, 5]] },
    '二十 4×5=20 5×4=20 十二 3×4=12 4×3=12 十五 3×5=15 5×3=15'],
  ants: [{ counts: [2, 5] }, '12 30'],
  mixed: [{ expressions: ['2×4', '1×5', '6×4', '6×5', '3×5', '4×5', '5×6', '6×3', '4×6', '2×5+5', '3×5−7', '4×5−8'] },
    '8 5 24 30 15 20 30 18 24 15 8 12'],
  trays: [{ rows: [[3, 4], [4, 3], [5, 3]], missing: 2 }, '3 × 4 12 枝 4 × 3 12 本 5 × 3 − 2 13 只', ['枝', '本', '只']],
  families: [{ each: 4, counts: [2, 3, 4] }, '8 12 16 8 12 16 8 12 16'],
  compare: [{ rows: [[4, 5, 1], [6, 5, 3]] }, '19 27'],
  table: [{ printed: [[1, 1], [1, 3], [2, 4]], example: [1, 3] },
    '2 4 5 6 2 4 6 10 12 3 6 9 12 15 18 4 8 12 16 20 24 5 10 15 20 25 30 6 12 18 24 30 36'],
  signs: [{ rows: [[4, 3, 7], [3, 3, 6], [4, 3, 1], [2, 6, 12], [5, 6, 30], [6, 4, 10]] }, '+ + − × × +'],
  factors: [{ rows: [[3, 6], [2, 9], [4, 5]] }, ''],
  life: [{ pair: [5, 4] }, ''],
  frogs: [{ counts: [3, 4], end: 5, parts: [['只眼睛', 2], ['张嘴', 1], ['条腿', 4]] }, '6 3 12 8 4 16'],
  desks: [{ pair: [4, 3] }, ''],
  pouch: [{ buy: [2, 4] }, ''],
  stationery: [{ items: [
    { name: '直尺', price: 2, units: ['把'] }, { name: '书包', price: 9, units: ['个'] },
    { name: '彩笔', price: 3, units: ['支'] }, { name: '练习本', price: 4, units: ['本'] },
  ], questions: [{ kind: 'pose', prompt: '再提一个用乘法解决的问题并解答。', operation: 'multiply',
    example: { item: 0, count: 5 }, exclude: [{ item: 1, count: 2 }], separate: true }] }, '自拟问题 相应答数'],
  paint: [{ questions: [
    { kind: 'cost', item: 2, count: 5, buyer: '小丽', observe: true, form: 'equation' },
    { kind: 'pose', prompt: '再提一个用乘法解决的问题并解答。', operation: 'multiply', example: { item: 0, count: 3 } },
  ] }, '6×5=30 30 自拟问题 相应答数'],
  tiles: [{ pair: [4, 5] }, '4×5=20 20'],
  forest: [{ strokes: 3, base: '口', words: [['品', [[160, 80], [80, 240], [220, 240]]], ['吕', [[510, 80], [510, 240]]]] }, '3×3=9 9 3×5=15 15'],
  bouquets: [{ each: 4, flowers: [['红花', 4], ['黄花', 5]] }, '4+5=9 9 4×5=20 20'],
  food: [{ items: [
    { name: '烤红薯', price: 6, units: ['个'], aliases: ['红薯'] }, { name: '牛奶', price: 3, units: ['盒'] },
    { name: '小馒头', price: 2, units: ['只'], aliases: ['馒头'] },
  ], questions: [
    { kind: 'mix', items: [0, 1], form: 'equation' },
    { kind: 'cost', item: 1, count: 4, family: '小明', form: 'equation' },
    { kind: 'pose', prompt: '再提一个数学问题并解答。', operation: 'any', example: { item: 2, count: 2 } },
  ] }, '6+3=9 9 3×4=12 12 自拟问题 相应答数'],
  sticks: [{ first: 5, last: 7 }, '5×3=15 15 7×3=21 21'],
  review: [{ pair: [4, 3], example: [5, 3] }, ''],
  rhymes: [{ example: 2, masks: [['_'], ['_', '二二_'], ['一三_', '二三_', '三三_'], ['一四_', '二四_', '三四_', '_四_'],
    ['一五_', '_五_', '_五_', '_五_', '_'], ['_六_', '_六_', '_六_', '_六_', '_', '_']] },
    '一一得一 一二得二 得四 得三 得六 得九 得四 得八 十二 四 十六 得五 二 一十 三 十五 四 二十 五五二十五 一 得六 二 十二 三 十八 四 二十四 五六三十 六六三十六'],
  chains: [{ expressions: ['4×3-8', '5×3+20', '4×3+11', '5×2+8', '6×5+2', '3×6−5'] }, '4 35 23 18 32 13'],
  cars: [{ perSet: 4, price: 3, sets: 3 }, '3×4=12 12 12+12+12=36 36'],
  batteries: [{ packs: [3, 5], boards: 6 }, '3+5=8 8 5×6=30 30'],
  cats: [{ each: 4, count: 6, more: 8, compare: 30 }, '4 × 6 24 尾', ['尾']],
  journal: [{ pair: [4, 3], last: 1, example: [4, 2] }, ''],
};

const plans: Record<string, TimesLessonPlan> = {};
for (const [zone, original] of Object.entries(activities)) {
  if (original.layout !== 'timesLesson') continue;
  const p = structuredClone(original), id = '变题-' + p.task;
  p.page = 108;
  p.groups = p.groups.map((row, i) => row.map((_, j) => p.task + i + '-' + j));
  if (p.groups.length) p.paper = handwritingPaper(p.groups);
  const [patch, text, answerUnits] = changed[p.task];
  Object.assign(p.material, patch);
  assert.notDeepEqual(p.material, original.material, id);
  const { page, kind, starts, method, paper: _paper, ...a } = p;
  const source = { ...a, answerUnits };
  assert.ok(GuideActivitySchema.safeParse(source).success, id);
  for (const [k, v] of Object.entries(a.material)) {
    if (Array.isArray(v) && v.length) assert.equal(publicTimes({ ...source, material: { ...a.material, [k]: [] } }, {}), undefined, id + k);
  }
  const result = publicTimes(source, {});
  assert.deepEqual(result, a, id);
  assert.ok(result && !('answerUnits' in result));
  assert.equal(publicTimes({ ...source, material: { ...source.material, answers: [] } }, {}), undefined);
  assert.equal(publicTimes({ ...source, material: undefined }, {}), undefined, id);
  if (answerUnits) assert.ok(!publicTimes(a, {}));
  const expected = text ? text.split(' ') : [];
  const writes = printedCells(p).map((at, i) => ({ at, text: expected[i] }));
  assert.deepEqual(timesAnswers(p, writes, answerUnits), expected, id);
  if (writes.length) {
    writes[0].text = '过期';
    assert.equal(timesAnswers(p, writes, answerUnits), undefined);
  }
  const script = mathLesson(zone, original, []).zones[0].explanation!;
  const follow = script.follow!;
  if (original.task === 'triples') {
    const step = script.methods[0].steps[0];
    const layout = { kind: 'dots' as const, h: 6, w: 16 };
    step.tool = { kind: 'work', board: { mode: 'cards', instruction: '圈一圈', layout } };
    assert.equal(publicTimes(original, script), undefined, '主讲点阵和独立答卷不一致');
    layout.w = original.material.dots;
    assert.ok(publicTimes(original, script));
  }
  if (original.task === 'cars') {
    script.methods[0].steps[0].paper = '5×5=25（元）';
    script.methods[0].steps[1].paper = '25+25=50（元）';
    assert.ok(publicTimes(original, script));
    script.methods[0].steps[1].paper = '20+20=40（元）';
    assert.equal(publicTimes(original, script), undefined);
  }
  if (original.task === 'cherries') {
    const first = follow.entries[0];
    assert.ok(first.kind === 'lesson' && first.frames[0].counts);
    assert.ok(publicTimes(original, { follow }));
    first.frames[0].counts[0] = '九';
    assert.equal(publicTimes(original, { follow }), undefined, '计数和分组图不一致');
  }
  if (p.task === 'chains') {
    const { picture } = timesLessonLayoutSteps(p, 0);
    assert.ok(picture.kind === 'timesLesson' && picture.display === 'chain' && picture.result === 4);
  }
  if (p.task === 'shapes') assert.equal(timesLessonLayoutSteps(p, 1).frames[0].counts, 5);
  assert.equal(publicTimes(source, { follow }), undefined, id + ' 应拒绝旧板书');
  for (const i of starts.keys()) {
    const { picture, frames } = timesLessonLayoutSteps(p, i);
    assert.ok(picture.kind === 'timesLesson');
    for (const { action } of frames) {
      if (!action) continue;
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, id);
    }
  }
  plans[id] = p;
}
assert.equal(Object.keys(plans).length, timesTasks.length);

withBookActivities(plans, () => {
  const get = (task: TimesTask) => timesLessonPlan('变题-' + task)!;
  const mark = (task: TimesTask, group: number, text: string) => {
    const p = get(task), start = p.groups.slice(0, group).flat().length;
    const cells = p.groups[group].map(id => p.page + '.' + id);
    const key = changed[task][1].split(' ').slice(start, start + cells.length);
    return checkTimes(p, cells, text.split(' '), key).verdict;
  };
  assert.equal(mark('cake', 0, '5 3 3+3+3+3+3=15 3×5=15'), 'correct');
  assert.equal(mark('cake', 0, '5 3 5+5+5=15 3×5=15'), 'equation');
  assert.equal(mark('peaches', 0, '4 5 − 3 17'), 'correct');
  assert.equal(mark('trays', 2, '2 × 5 + 3 13 只'), 'correct');
  assert.equal(mark('trays', 2, '2 × 5 + 3 13 个'), 'unit');
  assert.equal(mark('pencils', 0, '4×2=8枝'), 'correct');
  assert.equal(mark('pencils', 0, '4×2=8支'), 'unit');
  assert.equal(mark('forest', 1, '9+6=15 15'), 'correct');
  assert.equal(mark('forest', 1, '7+8=15 15'), 'equation');
  assert.equal(mark('cars', 1, '12×3=36 36'), 'correct');
  assert.equal(mark('cars', 1, '4×3×3=36 36'), 'correct');
  assert.equal(mark('cars', 1, '25×2=50 36'), 'equation');
  assert.equal(mark('split20', 2, '4×3=12'), 'equation');
  assert.equal(mark('split20', 2, '2×6=12'), 'correct');
  const shop = timesProblem(get('stationery'), 0)!;
  assert.equal(shop.matches!('买两件书包要花多少钱？', '9×2', '元', 0), false);
  assert.equal(shop.matches!('买三个书包要花多少钱？', '9×3', '元', 0), true);
  assert.equal(shop.matches!('买四个笔袋多少钱？', '6×4', '元', 0), false);
  const food = timesProblem(get('food'), 0)!;
  assert.equal(food.matches!('买四盒牛奶要花多少钱？', '4×3', '元', 0), false);
  assert.equal(food.matches!('买一个红薯和一盒牛奶多少钱？', '6+3', '元', 0), false);
  assert.equal(food.matches!('买两个红薯和一盒牛奶多少钱？', '6×2+3', '元', 0), true);
  assert.equal(food.matches!('买两个红薯和一盒牛奶多少钱？', '6+3×2', '元', 0), false);
  assert.equal(food.matches!('10元能买几只馒头？', '10÷2', '只', 0), true);
  for (const [task, choices, right, wrong] of [['triples', 21, 3, 2], ['houses', 4, 1, 0], ['river', 12, 11, 6]] as const) {
    const p = get(task);
    const ids = p.groups[0], expected = timesAnswers(p, [])!.slice(0, ids.length);
    const mark = (i: number) => checkTimesMove(p, ids, [encodeMatch(i, choices)], expected).verdict;
    assert.equal(mark(right), 'correct');
    assert.equal(mark(wrong), 'retry');
  }
  const invalid = (task: TimesTask, patch: object) => {
    const p = get(task);
    assert.equal(publicTimes({ ...p, material: { ...p.material, ...patch } }, {}), undefined, task);
  };
  invalid('river', { totals: [8, 12, 16, 18] });
  invalid('houses', { labels: ['5×3', '3×5', '2×3', '不连'] });
  invalid('table', { printed: [[1, 3], [2, 3], [4, 5]] });
  invalid('triangles', { move: 4, cols: 3 });
  invalid('triples', { dots: 18 });
  invalid('cherries', { pictures: [['越界', 0, 10, 1001, 599]] });
  invalid('split20', { total: 13 });
  invalid('signs', { rows: Array(6).fill([2, 2, 4]) });
});
