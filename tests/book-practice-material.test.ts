/**
 * 给综合练习换题号、条件和原图位置。独立核对本题示范、手势、识图和批改，
 * 核对每个数值、车序和人物都来自当前题面。识图只用本机替身。
 */
import assert from 'node:assert/strict';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { readOpenPaper } from '../src/runtime/journal/book-open-grade.ts';
import { checkHomes, checkQuestionGroup, practiceAnswers, readCars, readClassification } from '../src/runtime/journal/book-practice-grade.ts';
import { practicePlan, type PracticePlan } from '../src/schema/book-activity.ts';
import { words } from '../src/schema/book-exercise-words.ts';
import { practiceMaterial, publicPractice } from '../src/schema/book-practice-source.ts';
import { matchRoute, practiceLayoutSteps, sachetLayout } from '../src/schema/book-practice-steps.ts';
import { comparisonLabel, demoUnits, practiceTasks, type PracticeTask } from '../src/schema/book-practice.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { carPositions } from '../src/schema/book-situation-steps.ts';
import { activities } from './_book-current.ts';

// 题稿不能同时把同一字当成物品单位和行数，也不能让其中一个动物名吞掉另一个。
assert.equal(words.pose.safeParse({ item: '照片', action: '贴', mark: '照', units: ['张'], rows: ['张'] }).success, false);
const flock = { animals: ['鱼', '金鱼'], unit: '条', icon: 'labels', groups: ['缸'] };
assert.equal(words.poultry.safeParse(flock).success, false);
assert.equal(words.poultry.safeParse({ ...flock, animals: ['金鱼', '鲤鱼'], groups: ['种'] }).success, false);
assert.equal(words.patterns.safeParse({ units: ['颗|个'], icon: 'chess' }).success, false);
const plans: Record<string, PracticePlan> = {};
const units: ('厘米' | '米')[] = ['米', '厘米', '厘米', '厘米', '厘米'];
for (const original of Object.values(activities)) {
  if (original.layout !== 'practice') continue;
  const p = structuredClone(original);
  const id = '另编-' + p.task;
  if ('questions' in p.material) {
    const { questions, ...conditions } = p.material;
    assert.ok(questions.length);
    assert.equal(practiceMaterial.safeParse(conditions).success, false, id);
    if (p.task === 'sachets')
      assert.equal(practiceMaterial.safeParse({ ...conditions, strings: 6, perString: 4 }).success, false);
  }
  p.page = 108;
  p.groups = p.groups.map((row, i) => row.map((_, j) => p.task + i + '-' + j));
  let expected: string[];
  switch (p.task) {
    case 'factsLife':
      p.material.expressions[0] = '7×3';
      p.material.example = [4, 5];
      p.material.words = { item: '邮票', group: '册', unit: '枚', icon: 'dots' };
      assert.equal(practiceLayoutSteps(p, 0).frames[0].counts, 7);
      expected = ['21', '28', '42', '64', '3', '4', '6', '53', '25', '15', '自拟乘除问题', '相应答数'];
      break;
    case 'classify':
      p.material.cards.length = 14;
      p.material.cards[0].color = '绿';
      expected = ['类别', '一位数', '两位数', '张数', '9', '5'];
      break;
    case 'sachets':
      p.material = { ...p.material, rows: 4, cols: 9, questions: [
        { kind: 'total', form: 'split' }, { kind: 'each', parts: 6, form: 'split' },
        { kind: 'parts', each: 9, form: 'split' },
      ] };
      p.material.words = { item: '糖果', unit: '颗', group: '袋', action: '装', icon: 'dots' };
      assert.equal(sachetLayout(p.material, 2).cols, 4);
      const questions = p.material.questions.slice();
      questions[1] = { kind: 'each', parts: 5, form: 'split' };
      assert.equal(publicPractice({ ...p, material: { ...p.material, questions } }, {}), undefined);
      expected = ['36', '9', '×', '4', '36', '6', '36', '÷', '6', '6', '4', '36', '÷', '9', '4'];
      break;
    case 'matchFacts':
      assert.equal(practiceMaterial.safeParse({ ...p.material, links: { x: p.material.links.x, y: p.material.links.y } }).success, false);
      p.material.rhymes.reverse();
      p.material.links.y[0] = 540;
      assert.equal(matchRoute(0, p.material).row, 1);
      expected = '3 1 4 4 6 2 32 4 35 3 16 0 9 1 8 4 5 3 8 0'.split(' ');
      break;
    case 'symbols':
      assert.equal(practiceMaterial.safeParse({ pairs: p.material.pairs }).success, false);
      p.material.pairs[0] = ['6', '1=6'];
      assert.equal(publicPractice(p, {}), undefined, '乘一和除以一都成立时不能唯一判题');
      p.material.pairs[0] = ['24', '3=8'];
      expected = ['÷', '＝', '＞', '＜', '÷', '＞', '＜', '＝'];
      break;
    case 'mixed':
      p.material.expressions[0] = '7×7-29';
      expected = ['20', '80', '78', '54', '8', '16'];
      break;
    case 'compareLengths':
      p.material.knifeCm = 3;
      p.material.words = { items: ['红纸条', '蓝纸条'], icon: 'bars' };
      assert.equal(comparisonLabel(p.material, 0), '蓝纸条比红纸条短');
      assert.equal(comparisonLabel(p.material, 1), '红纸条比蓝纸条长');
      expected = ['4', '4'];
      break;
    case 'measure':
      assert.equal(practiceMaterial.safeParse({ segments: p.material.segments }).success, false);
      p.material.segments = [6, 3];
      assert.equal(practiceLayoutSteps(p, 1).frames[2].counts, 3);
      expected = ['6', '3'];
      break;
    case 'lengthUnits':
      p.material.student = '星星';
      p.material.words = { lines: ['身高__，手掌宽_。', '她一步大约长_。', '她的模型旗杆高_。'],
        icons: ['child', 'palm', 'step', 'line'] };
      p.material.scenes[4] = ['模型旗杆高', 40];
      const story = p.material.words;
      assert.equal(words.lengthUnits.safeParse({ ...story, lines: ['身高__，掌宽_。', '一步大约长_。', '旗杆高_米。'] }).success, false);
      const missing = { ...story, lines: ['身高_，掌宽_。', '一步大约长_。', '旗杆高_。'] };
      assert.equal(publicPractice({ ...p, measureUnits: units, material: { ...p.material, words: missing } }, {}), undefined);
      assert.equal(publicPractice(p, {}), undefined);
      assert.equal(practiceAnswers(p, []), undefined);
      assert.deepEqual(demoUnits(['星星身高 1 米 32 厘米']), ['米', '厘米']);
      expected = units;
      break;
    case 'homes': {
      p.material.rooms.reverse();
      p.material.rooms[0] = { name: '小鹿', at: [80, 50] };
      p.material.center = '小牛';
      const slots = p.groups[0], names = ['小鹿', '小猫', '小羊', '小兔'];
      assert.equal(checkHomes(slots, ['兔', '羊', '鹿', '猫'], names).verdict, 'correct');
      assert.equal(checkHomes(slots, ['狗', '兔', '羊', '猫'], names).verdict, 'retry');
      expected = [...names, '东', '西', '南', '北'];
      break;
    }
    case 'cars': {
      p.material.rows = [[1, 0, 2, 3], [4, 2, 1]];
      p.material.kinds.forEach((k, i) => k.sign = i === 1 || i === 4);
      const { cars, plain, marked } = carPositions(p.material);
      assert.equal(plain, cars[1]);
      assert.equal(marked[0], cars[0]);
      assert.deepEqual(practiceLayoutSteps(p, 7).frames.map(f => f.action?.from), [cars[0].at, cars[1].at, undefined]);
      expected = ['1', '2', '2', '1', '1', '车顶', '有小牌子', '没有小牌子', '3', '4'];
      break;
    }
    case 'poultry':
      p.material = { ...p.material, owner: '王爷爷', chickens: [5, 7], duckKinds: 2, each: 3,
        words: { animals: ['金鱼', '鲤鱼'], unit: '条', icon: 'labels', groups: ['缸'] } };
      assert.equal(checkQuestionGroup(p, [p.page + '.' + p.groups.flat()[0]], ['7+5=12（条）']).verdict, 'correct');
      assert.equal(checkQuestionGroup(p, [p.page + '.' + p.groups.flat()[0]], ['7+5=12（只）']).verdict, 'unit');
      assert.equal(checkQuestionGroup(p, [p.page + '.' + p.groups.flat()[0]], ['6+6=12']).verdict, 'equation');
      assert.equal(checkQuestionGroup(p, [p.page + '.' + p.groups.flat()[2]], ['3+3=6']).verdict, 'correct');
      assert.equal(checkQuestionGroup(p, [p.page + '.' + p.groups.flat()[2]], ['2+2+2=6']).verdict, 'equation');
      expected = ['5+7=12', '12', '2×3=6', '6', '自拟问题', '相应答数'];
      break;
  }
  const source = p.task === 'lengthUnits' ? { ...p, measureUnits: units } : p;
  if ('words' in source.material) {
    assert.equal(publicPractice({ ...source, material: { ...source.material, words: undefined } }, {}), undefined);
  }
  const compiled = publicPractice(source, {});
  assert.ok(compiled && !('measureUnits' in compiled), id);
  assert.deepEqual(compiled, p);
  const ids = p.groups.flat();
  const writes = printedCells(p).map(at => ({ at, text: expected[ids.indexOf(at)] }));
  assert.deepEqual(practiceAnswers(p, writes, p.task === 'lengthUnits' ? units : undefined), expected, id);
  if (writes.length) {
    writes[0].text = '旧题示范';
    assert.equal(practiceAnswers(p, writes, units), undefined);
  }
  assert.equal(publicPractice({ ...source, material: undefined }, {}), undefined, id);
  for (const i of p.starts.keys()) {
    const { picture, frames } = practiceLayoutSteps(p, i);
    assert.ok(picture.kind === 'practice');
    assert.deepEqual(picture.material, p.material);
    for (const { action } of frames) {
      if (!action) continue;
      for (const [x, y] of action.gesture === 'tap' ? [action.from] : [action.from, action.to])
        assert.ok(x > 0 && x < 800 && y > 0 && y < 340, id);
    }
  }
  plans[id] = p;
}
assert.equal(Object.keys(plans).length, practiceTasks.length);

function paper(cells: string[]) {
  return { fields: cells.map((cell, i) => ({ cell, box: [0, i * 100, 900, i * 100 + 90] as [number, number, number, number] })),
    image: { data: Buffer.from('模拟'), mime: 'image/jpeg' as const } };
}
const reply = (data: unknown) => ({ ok: true as const, text: JSON.stringify(data), ms: 1 });
await withBookActivities(plans, async () => {
  const find = (task: PracticeTask) => practicePlan('另编-' + task)!;
  const cards = find('classify'), cars = find('cars'), farm = find('poultry');
  assert.ok(cards.task === 'classify' && cars.task === 'cars' && farm.task === 'poultry');
  const life = find('factsLife'), question = '每个书架有四册书，五个书架有几册书';
  const [book] = await readOpenPaper('另编-factsLife', [{ index: 3, cells: life.groups[3], question }], '模拟', async ({ prompt }) => {
    assert.match(prompt, /可选.*册/);
    return reply({ rows: [{ index: 3, question, expression: '4×5', written: '20册', unit: '册', verdict: 'correct' }] });
  }, paper(life.groups[3]));
  assert.equal(book.verdict, 'correct');
  const [group] = cards.groups;
  assert.equal((await readClassification(cards, group, group.map(() => true), '模拟', async ({ prompt }) => {
    assert.match(prompt, /14张卡片.*1绿色三角形/);
    return reply({ written: ['类别', '一位数', '两位数', '张数', '9', '5'],
      left: [1, 2, 3, 4, 5, 6, 7, 8, 9], right: [10, 11, 12, 13, 14], valid: true });
  }, paper(group))).verdict, 'correct');
  const ids = cars.groups.flat();
  const grades = await readCars(cars, [cars.groups[1]], new Set(ids), new Set(), '模拟', async ({ prompt }) => {
    assert.match(prompt, /同一批7辆车.*每排依次有4、3辆/);
    return reply({ written: ['', '', '', '', '', '车顶', '无牌', '有牌', '4', '3'],
      left: [2, 3, 4, 6], right: [1, 5, 7], valid: true });
  }, paper(ids));
  assert.equal(grades[0].verdict, 'correct');
  const cells = farm.groups[2];
  async function open(question: string, expression: string, written: string, unit = '条') {
    const [grade] = await readOpenPaper('另编-poultry', [{ index: 2, cells, question }], '模拟', async ({ prompt }) => {
      assert.match(prompt, /王爷爷.*金鱼.*5条.*7条.*2种.*鲤鱼.*3条/);
      assert.doesNotMatch(prompt, /刘奶奶|鸡|鸭/);
      return reply({ rows: [{ index: 2, question, expression, written, unit, verdict: 'correct' }] });
    }, paper(cells));
    return grade.verdict;
  }
  assert.equal(await open('金鱼比鲤鱼多几条', '12-6', '6'), 'correct');
  assert.equal(await open('鲤鱼比金鱼多几条', '12-6', '6'), 'unavailable');
  assert.equal(await open('金鱼是鲤鱼的几倍', '12÷6', '2', '倍'), 'correct');
  assert.equal(await open('金鱼和鲤鱼一共有多少种', '2+2', '4', '种'), 'correct');
  assert.equal(await open('金鱼和鲤鱼一共有多少条', '12+6', '18'), 'correct');
  assert.equal(await open('金鱼比鲤鱼多几条', '7-1', '6'), 'unavailable', '答数相同也要核对取数');
  assert.equal(await open('王爷爷家养了多少条鲤鱼', '2×3', '6'), 'retry');
});
