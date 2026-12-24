/**
 * 平均分与求商逐题换材料、题号和格名，独立列出新答案。既要拒绝过期板书，
 * 也要允许孩子换一种分法、交换两道除法、选用示范以外的口诀。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkSharing, checkSharingChoice, sharingAnswers } from '../src/runtime/journal/book-sharing-grade.ts';
import { bookActivities, sharingLessonPlan, type SharingLessonPlan } from '../src/schema/book-activity.ts';
import { GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { initialFollow } from '../src/schema/book-follow.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';
import { encodeMatch } from '../src/schema/book-practice.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { sharingLessonLayoutSteps } from '../src/schema/book-sharing-lesson.ts';
import { publicSharing, type SharingMaterial } from '../src/schema/book-sharing-source.ts';
import { checkInk, sharingTasks, type SharingTask } from '../src/schema/book-sharing-tasks.ts';
import { mathLesson } from './_book-math-paper.ts';

const changed: { [K in SharingTask]: [Partial<SharingMaterial[K]>, string] } = {
  outing: [{ biscuits: [2, 5], oranges: [16, 4], candy: [3, 6] }, ''],
  candy: [{ piles: [2, 2, 5], middle: [2, 3, 4] }, ''],
  biscuits: [{ rows: [[12, 2], [8, 2]] }, '6 4'],
  fairCandy: [{ options: [[2, 3], [1, 1, 1], [2, 2], [1, 3]] }, '留白 √ √ 留白'],
  leaves: [{ total: 18, each: 6, pictures: [['新枫叶', 20, 40, 500, 600]] }, '18 6 3'],
  packs: [{ sticks: { total: 12, sizes: [2, 4] }, cups: { total: 12, sizes: [2, 3, 6] } }, '6 3 6 4 2'],
  oranges: [{ total: 12, parts: 4 }, ''],
  cucumbers: [{ parts: 3, options: [[3, 3], [1, 1, 2, 2], [2, 2, 2]] }, '留白 留白 √'],
  corn: [{ total: 10, moreTotal: 16 }, '5 8'],
  wheels: [{ total: 18 }, '6'],
  cubes: [{ total: 24, each: 4, parts: 6 }, '6 4'],
  peaches: [{ total: 12, each: 4, parts: 3, example: [18, 6] }, '3 4'],
  lanterns: [{ total: 36, cluster: 6, each: 9 }, '36 4'],
  counters: [{ total: 12, sizes: [2, 3, 4], columns: [2, 2, 3] }, ''],
  shoots: [{ total: 15, each: 5 }, ''],
  dots: [{ total: 16, sizes: [2, 4, 8] }, '8 2 8 4 16 4 4 2 16 8 2'],
  read: [{ rows: [[9, 3], [8, 4], [15, 3], [30, 6]] }, ''],
  plates: [{ total: 16, parts: 4 }, ''],
  fish: [{ total: 20 }, '4 4'],
  terms: [{ rows: [[8, 4], [12, 4], [18, 6], [20, 5]] }, ''],
  stools: [{ total: 16, parts: 4 }, '16 ÷ 4 4'],
  carrots: [{ each: 4, bundles: 5, units: [['根', '条'], ['捆']] }, '4×5=20 20÷4=5 20÷5=4'],
  divideDots: [{ grids: [{ rows: 3, cols: 4, by: 'rows' }, { rows: 4, cols: 5, by: 'cols' }] }, '12÷3=4 20÷5=4'],
  draw: [{ total: 12, each: 4, parts: 3 }, ''],
  sign: [{ total: 12, parts: 4 }, ''],
  monkeys: [{ total: 20, each: 4, other: 5 }, '5 4'],
  balloons: [{ total: 8, parts: 2 }, '4'],
  recall: [{ division: [12, 3], array: [4, 5] }, ''],
  map: [{ sum: [7, 2], product: [5, 3], division: [8, 2], inverse: [4, 5], example: [6, 3] }, ''],
  fruit: [{ pineapples: [8, 2], pomegranates: [12, 3], expressions: ['12÷3', '8÷2', '12÷4', '8÷4'] }, '1 0'],
  translate: [{ rows: [[15, 3], [12, 4], [24, 6]] }, '15÷3=5 12÷4=3 24÷6=4'],
  operators: [{ rows: [[10, 5, 2], [4, 3, 12], [3, 5, 8], [8, 2, 6], [30, 6, 5],
    [3, 4, 7], [9, 3, 6], [2, 3, 6], [18, 2, 9]] }, '÷ × + − ÷ + − × ÷'],
  covered: [{ expressions: ['18÷□=6', '□÷6=4', '21÷3=□', '□×6=42', '2×□=14', '3×3=□'] }, '3 24 7 7 7 9'],
  rabbits: [{ total: 24, each: 6, units: [['个', '笼子']] }, '24÷6=4 4'],
  flowers: [{ name: '月季花', total: 12, each: 4, first: 5, vases: 3 }, '4×3=12 12 12÷2=6 6 12−5=7 7'],
  bones: [{ total: 18, eaten: 9, questions: ['ate', 'share', 'left'] }, '0 2 1'],
  stories: [{ example: [2, 5], limit: 6 }, '自选口诀乘法 同句口诀除法'],
  journal: [{ total: 18, unit: '包' }, ''],
};

const plans: Record<string, SharingLessonPlan> = {};
for (const [zone, original] of Object.entries(bookActivities())) {
  if (original.layout !== 'sharingLesson') continue;
  const p = structuredClone(original), id = '新题-' + p.task;
  p.page = 108;
  p.groups = p.groups.map((row, i) => row.map((_, j) => id + i + '-' + j));
  const [patch, answers] = changed[p.task];
  Object.assign(p.material, patch);
  assert.notDeepEqual(original.material, p.material);
  const { page, kind, starts, method, ...source } = p;
  assert.ok(GuideActivitySchema.safeParse(source).success, id);
  assert.deepEqual(publicSharing(source, {}), source);
  assert.equal(publicSharing({ ...source, material: { ...source.material, answers: [] } }, {}), undefined);
  const missing = normalizedActivity(id, { ...source, material: undefined });
  assert.ok(missing.layout === 'sharingLesson' && !publicSharing(missing, {}));
  for (const [k, v] of Object.entries(p.material)) {
    if (Array.isArray(v)) assert.equal(publicSharing({ ...source, material: { ...p.material, [k]: [] } }, {}), undefined, id + k);
  }
  const script = mathLesson(zone, original, []).zones[0].explanation!;
  const follow = initialFollow(zone, script);
  if (original.task === 'carrots') {
    const step = script.methods[0].steps[0];
    step.paper = '5 × 6 ＝ 30　30 ÷ 6 ＝ 5';
    assert.ok(publicSharing(original, { ...script, follow }));
    step.paper = '5 × 6 ＝ 30　30 ÷ 5 ＝ 5';
    assert.equal(publicSharing(original, { ...script, follow }), undefined, '第二道主讲算式与图不符');
    delete step.paper;
    step.tool = { kind: 'share', each: 4 };
    assert.equal(publicSharing(original, { ...script, follow }), undefined, '主讲分物与题图不符');
  }
  assert.ok(publicSharing(original, { follow }), zone);
  assert.equal(publicSharing(source, { follow }), undefined, id + ' 沿用了旧示范');
  if (original.task === 'leaves') {
    const entry = follow.entries[1];
    assert.ok(entry.kind === 'lesson' && entry.frames[0].counts);
    entry.frames[0].counts[0] = '三份';
    assert.equal(publicSharing(original, { follow }), undefined, '逐组读数与画面不符');
  }
  const expected = answers ? answers.split(' ') : [];
  const writes = printedCells(p).flatMap((at, i) => expected[i] === '留白' ? [] : [{ at, text: expected[i] }]);
  if (p.task === 'monkeys') writes.splice(1, 0, writes[0]);
  assert.deepEqual(sharingAnswers(p, writes), expected, id);
  if (writes.length) assert.equal(sharingAnswers(p, writes.slice(1)), undefined);
  for (const i of starts.keys()) {
    const { picture, frames } = sharingLessonLayoutSteps(p, i);
    assert.ok(picture.kind === 'sharingLesson');
    if (picture.display === 'sets') assert.ok(picture.sizes.length % picture.columns === 0 && picture.labels.length >= picture.end, id);
    for (const { action } of frames) {
      if (!action) continue;
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, id);
    }
  }
  plans[id] = p;
}
assert.equal(Object.keys(plans).length, sharingTasks.length);

withBookActivities(plans, () => {
  const get = (task: SharingTask) => sharingLessonPlan('新题-' + task)!;
  const mark = (task: SharingTask, start: number, ...values: string[]) => {
    const p = get(task), keys = changed[task][1].split(' ').slice(start, start + values.length);
    const cells = p.groups.flat().slice(start, start + values.length).map(id => p.page + '.' + id);
    return checkSharing(p, cells, values, keys).verdict;
  };
  assert.equal(mark('carrots', 0, '5×4=20条'), 'correct');
  assert.equal(mark('carrots', 1, '20÷5=4（条）', '20÷4=5捆'), 'correct');
  assert.equal(mark('carrots', 1, '20÷5=4', '20÷5=4'), 'equation');
  assert.equal(mark('carrots', 1, '20÷4=5根', '20÷5=4捆'), 'unit');
  assert.equal(mark('carrots', 1, '30÷5=6', '30÷6=5'), 'equation');
  assert.equal(mark('divideDots', 0, '12÷6=2份'), 'correct');
  assert.equal(mark('divideDots', 0, '10÷5=2'), 'equation');
  assert.equal(mark('divideDots', 1, '20÷4=6'), 'calculation');
  assert.equal(mark('stories', 0, '4×6=24', '24÷6=4'), 'correct');
  assert.equal(mark('stories', 0, '4×6=24', '24÷3=8'), 'equation');
  assert.equal(mark('stories', 0, '7×3=21', '21÷7=3'), 'equation');
  assert.equal(mark('rabbits', 0, '24÷6=4笼子'), 'correct');
  assert.equal(mark('rabbits', 1, '4个笼子'), 'unit');
  assert.equal(mark('flowers', 0, '3×4=12枝'), 'correct');
  assert.equal(mark('flowers', 4, '12−5=7'), 'correct');
  assert.equal(mark('stools', 2, '4名'), 'correct');
  assert.equal(mark('stools', 2, '4个'), 'unit');
  assert.equal(checkSharingChoice(get('fruit'), '行', encodeMatch(1, 4), '1').verdict, 'correct');
  assert.equal(checkSharingChoice(get('fruit'), '行', encodeMatch(2, 4), '1').verdict, 'retry');
  assert.equal(checkSharingChoice(get('cucumbers'), '图', checkInk(true), '留白').verdict, 'retry');
  const reject = (task: SharingTask, bad: Record<string, unknown>) => {
    const p = get(task);
    assert.equal(publicSharing({ ...p, material: { ...p.material, ...bad } }, {}), undefined, task);
  };
  reject('oranges', { total: 16 });
  reject('candy', { middle: [1, 1, 1] });
  reject('cucumbers', { parts: 4 });
  reject('wheels', { total: 17 });
  reject('carrots', { each: 5 });
  reject('counters', { columns: [1, 2, 3] });
  reject('fruit', { expressions: ['12÷3', '8÷2', '8÷4', '12÷3'] });
  reject('bones', { questions: ['ate', 'ate', 'left'] });
  reject('covered', { expressions: Array(6).fill('□×5=16') });
  reject('covered', { expressions: Array(6).fill('□×□=16') });
  reject('operators', { rows: Array(9).fill([2, 2, 4]) });
  reject('leaves', { pictures: [['取图', 200, 180, 150, 400]] });
});
