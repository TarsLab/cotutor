/**
 * 复习和关联的 15 种任务各换一题。另取格名和纸面条件，按手算结果检查交卷、
 * 反查入口和老师看到的位置。小表允许整体换一种排法，不能混用两种解的局部。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { correctRow, guideOnly, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { checkProducts, productLocation } from '../src/runtime/journal/book-product-grade.ts';
import { studyLocation } from '../src/runtime/journal/book-study-grade.ts';
import { bookActivities, type StudyPlan } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { connectionTasks, type ConnectionPlan } from '../src/schema/book-connections.ts';
import { column, connectionLayoutSteps, connectionReveal, places, tick } from '../src/schema/book-connections-steps.ts';
import { initialFollow } from '../src/schema/book-follow.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { swipe, tap } from '../src/schema/book-lesson-story.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { productExample } from '../src/schema/book-study-check.ts';
import { studyTasks } from '../src/schema/book-study.ts';
import { studyLayoutSteps, tableAt } from '../src/schema/book-study-steps.ts';
import { mathLesson } from './_book-math-paper.ts';

type Plan = StudyPlan | ConnectionPlan;
function change(p: Plan): string[] {
  const { task, material: m } = p;
  switch (task) {
    case 'bands':
      m.total = 24;
      m.sizes = [3, 4, 6, 24];
      return '3 8 8 4 6 6 6 4 4 24 1 1'.split(' ');
    case 'symbols':
      m.factor = 4;
      m.products = [20, 35];
      m.sums = [16, 21];
      return ['5', '7', '8', '13'];
    case 'history': m.slips[2] = [8, 8]; return [];
    case 'recall': m.fact = [4, 7]; m.groups = 6; return [];
    case 'triangle':
      m.gaps = [[6, 3], [7, 6], [8, 4], [9, 7]];
      m.focus = 5;
      m.swap = [4, 2];
      return ['三', '十八', '六七四十二', '三十二', '七九六十三'];
    case 'divisionTable': {
      // 十字往左移一列，另印第五行第七格。整表观察也要随空格数往前移。
      m.cross = [6, 4];
      m.printed.splice(-1, 1, m.cross, [5, 7]);
      const cols = ['56789', '456789', '3456789', '23456789', '12345689', '12356789', '123456789', '123456789', '123456789'];
      const rows = cols.map((cs, j) => [...cs].map(c => (j + 1) * Number(c) + '÷' + c));
      const values = rows.flat();
      p.groups = rows;
      const at = (s: string) => values.indexOf(s);
      p.fields = [[], [], ...values.map((_, i) => [i]), [], [], [at('18÷3'), at('30÷5')], [at('20÷4'), at('28÷4')]];
      p.sequence = [0, 1, 2, 71, 72, 73, 74];
      p.starts = p.fields.map((_, i) => i);
      return values;
    }
    case 'hideCell': m.cell = [7, 2]; return [];
    case 'network': m.each = 3; m.groups = 4; m.parts = [51, 38]; return [];
    case 'dots': m.rows = 3; m.cols = 4; m.extend = 5; return [];
    case 'priceMap': m.price = 6; m.quantity = 4; return [];
    case 'desks': m.rows = 3; m.cols = 6; return [];
    case 'compass': m.start = '西'; m.turn = -1; m.steps = 7; return [];
    case 'route': m.origin = 1; m.span = [1, 4]; return [];
    case 'buttons': m.lines[1] = [1, 1]; m.shapes.reverse(); return [];
    case 'products': {
      m.columns.reverse();
      m.intro = [3, 7];
      m.windows = [[12, null, 16, null], [12, null, null, null]];
      m.divisions = [[2, 3], [3, 3]];
      const result: string[] = [], division: string[] = [];
      for (let r = 1; r <= 9; r++) for (let c = 1; c <= 9; c++) {
        if (r + c !== 10) result.push(String(r * c));
        if (c > r) continue;
        division.push(r * c + '÷' + c + '=' + r);
        if (r !== c) division.push(r * c + '÷' + r + '=' + c);
      }
      return [...result, '15', '20', '15', '16', '20', ...division];
    }
  }
}

const plans: Record<string, Plan> = {};
let entries = 0, fields = 0;
for (const [zone, original] of Object.entries(bookActivities())) {
  if (original.layout !== 'study' && original.layout !== 'connections') continue;
  const p = structuredClone(original), id = '换题-' + p.task, values = change(p);
  p.groups = p.groups.map((row, i) => row.map((_, j) => id + i + '-' + j));
  plans[id] = p;
  assert.notDeepEqual(p.material, original.material);
  const names = p.groups.flat();
  assert.equal(names.length, values.length, id);
  fields += names.length;
  entries += p.starts.length;
  for (const i of p.starts.keys()) {
    const { picture, frames } = p.layout === 'study' ? studyLayoutSteps(p, i) : connectionLayoutSteps(p, i);
    assert.ok(picture.kind === p.layout && picture.task === p.task);
    assert.deepEqual(picture.material, p.material);
    for (const { action } of frames) if (action) {
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, id + i);
    }
  }
  const writes = names.slice(0, p.task === 'products' ? 77 : names.length).map((at, i) => ({ at, text: values[i] }));
  const sheet = mathLesson(id, p, writes), q = sheet.zones[0], a = q.teacher!.activity!;
  assert.deepEqual(GuideActivitySchema.parse(a), a);
  assert.equal(GuideActivitySchema.safeParse({ ...a, material: { ...p.material, answer: 3 } }).success, false);
  const missing = { ...a, material: undefined };
  assert.equal(publicActivity(normalizedActivity(id, missing), q.explanation!), undefined);
  assert.deepEqual(normalizedActivity(zone, missing), { ...a, material: original.material });
  const follow = initialFollow(zone, mathLesson(zone, original, []).zones[0].explanation!);
  assert.equal(publicActivity(a, { ...q.explanation!, follow }), undefined, id + ' 沿用旧稿');
  withBookActivities({ [id]: p }, () => {
    assert.deepEqual(activityProblems(q), [], id);
    assert.equal(guideOnly(sheet, id), !values.length);
    const rule = squareRule(sheet, id);
    if (!values.length) return assert.equal(rule, undefined);
    assert.ok(rule, id);
    assert.deepEqual([...rule.answers.values()], values, id);
    const write = q.explanation!.methods[0].steps.find(s => s.write?.length)!.write![0];
    write.text = '99';
    assert.equal(squareRule(sheet, id), undefined, id + ' 示范有误');
    const cells = [...rule.answers.keys()];
    if (p.task === 'bands') {
      assert.ok(correctRow(id, ['8', '3', '8'], values.slice(0, 3)));
      assert.ok(!correctRow(id, ['8', '3', '3'], values.slice(0, 3)));
    }
    if (p.task === 'triangle') {
      assert.match(studyLocation(p, cells[0]), /第6行第3格六前/);
      assert.match(studyLocation(p, cells[3]), /第8行第4格四八后/);
    }
    if (p.task === 'divisionTable') {
      assert.equal(studyLocation(p, cells[values.indexOf('30÷5')]), '第六行第五列的算式');
      assert.deepEqual(studyLayoutSteps(p, 72).frames[0].action, tap(...tableAt(6, 4)));
      a.fields[73].reverse();
      assert.ok(activityProblems(q).some(s => s.includes('作答位置')));
    }
    if (p.task === 'products') {
      const parts = pageParts(id);
      const option = (entries: [number, string][]) => productExample(p.material, p.groups, [{
        say: '换个方向摆。', write: entries.map(([i, text]) => ({ at: names[i], text })),
      }]);
      assert.ok(option([[0, '1'], [74, '16'], [75, '15'], [76, '20']]));
      assert.ok(!option([[0, '2']]));
      assert.ok(!option([[74, '16'], [75, '18']]));

      assert.equal(productLocation(p, cells[0]), '大表第1行第1列');
      assert.equal(productLocation(p, cells[72]), '左边小表的右上格');
      assert.equal(productLocation(p, cells[74]), '右边小表的右上格');
      const check = (row: string[]) => checkProducts(p, cells.slice(74, 77), row, values.slice(74, 77));
      assert.equal(check(['16', '15', '20']).verdict, 'correct');
      assert.equal(check(['14', '18', '21']).verdict, 'correct');
      assert.equal(check(['14', '15', '20']).verdict, 'retry');
      assert.equal(check(['48', '54', '56']).verdict, 'retry');
      assert.deepEqual(connectionReveal(p, parts[13], 1), [cells[74]]);
      assert.deepEqual(connectionReveal(p, parts[15], 2), cells.filter((_, i) => ['6÷2=3', '6÷3=2', '9÷3=3'].includes(values[i])));
      assert.deepEqual(connectionLayoutSteps(p, 1).frames[0].action, swipe([column(9), 193], [column(1), 193]));
    }
  });
}
assert.equal(Object.keys(plans).length, studyTasks.length + connectionTasks.length);
assert.deepEqual([entries, fields], [172, 248]); // 新表多印一格，少一处反查。
const route = plans['换题-route'], hide = plans['换题-hideCell'];
assert.ok(route.task === 'route' && hide.task === 'hideCell');
assert.deepEqual(studyLayoutSteps(hide, 0).frames[0].action, tap(...tableAt(7, 2)));
assert.deepEqual(connectionLayoutSteps(route, 2).frames[0].action, swipe(places[1], places[0]));
assert.deepEqual(connectionLayoutSteps(route, 4).frames[0].action, swipe([tick(1), 88], [tick(2), 88]));
for (const [task, bad] of Object.entries({
  bands: { total: 23 }, symbols: { sums: [15, 30] }, triangle: { gaps: [[7, 4], [8, 3], [7, 4], [9, 3]] },
  divisionTable: { cross: [1, 2] }, products: { windows: [[null, 24, null, 31], [null, null, null, 63]] },
  route: { span: [3, 1] }, buttons: { lines: [[6, 3]] }, dots: { rows: 8 }, history: { slips: [] },
})) {
  const { page, kind, starts, method, ...a } = plans['换题-' + task];
  assert.ok(!GuideActivitySchema.safeParse({ ...a, material: { ...a.material, ...bad } }).success, task);
}
