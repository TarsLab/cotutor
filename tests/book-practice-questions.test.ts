/** 共享题稿的舞台入口。给同一课追加一组改过题号、空格名和讲解起点的原图题，核对跳转、取图及笔迹归属。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookGuideAreas } from '../src/chalk/kit/book-guide.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { activities } from './_book-current.ts';
import { illustrationInk, illustrationPlan } from '../src/schema/book-illustration.ts';
import { isBookCellId } from '../src/schema/regions.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { pageGuide } from '../src/schema/book-page-steps.ts';
import { PageStageSchema } from '../src/schema/book-stage.ts';
import { lessonExtras, pageParts } from '../src/schema/book-squares.ts';
import { currentSquares, firstUnpassed, pageQuestionBox, paperCellLookup, practicePage } from '../src/ui/stage/book-practice-questions.ts';
import { pageGrades, pageHelp } from '../src/ui/stage/book-square-grade.ts';
import { check, done } from './_check.ts';

const file = new URL('./fixtures/math-2a-follow.zones.json', import.meta.url);
const original = parseZonePack(readFileSync(file, 'utf8')).content.pages.flatMap(({ page, zones }) =>
  bookGuideAreas({ page, zones: zones.flatMap(z => [z, ...z.children ?? []])
    .map(({ id, kind, box, explanation, regions }) => ({ id, kind, label: id, box, explanation, regions })) }));
const guides = original.filter(a => a.page === 81);

// 独立进程内模拟新题稿编译后的索引，不改整册基准数据。这里刻意不沿用原格名里的「上」「下」「白键」。
function copy(from: string, id: string) {
  const plan = structuredClone(illustrationPlan(from)!);
  const area = structuredClone(original.find(a => a.id === from)!);
  const cells = new Map(plan.groups.flat().map((name, i) => [name, id.replaceAll('.', '点') + '-新格' + i]));
  plan.groups = plan.groups.map(row => row.map(c => cells.get(c)!));
  for (const region of area.regions) region.id = cells.get(region.id)!;
  area.id = id;
  area.page = plan.page = 126;
  if (plan.task === 'grid') {
    const steps = area.script.methods[0].steps;
    steps.splice(1, 0, structuredClone(steps[1]));
    plan.starts = plan.starts.map(n => n ? n + 1 : 0);
  }
  activities[id] = plan;
  guides.push(area);
  return area;
}

const first = copy('76-1.3', '121-1.3'), second = copy('76-1.3', '121-2.3');
const keys = copy('76-1.2', '121-2.6'), otherKeys = copy('76-1.2', '121-3.6');
const cake = copy('79-1.3', '121-4'), cards = copy('74-2', '121-5');
const jump = copy('76-1.5', '121-6'), fact = copy('76-1.1', '121-7');
const varied = illustrationPlan(second.id)!;
assert.ok(varied.task === 'grid');
varied.diagram = { rows: 5, cols: 9, side: 3 };
const questions = practicePage(guides);
assert.deepEqual(questions.map(q => q.zone), guides.map(a => a.id));
const lookup = paperCellLookup(questions);
const printed = pageParts(keys.id)[0].cells[0];
const cells = [{ kind: 'blank' as const, id: printed, box: [12, 14, 18, 20] as [number, number, number, number] }];
const attached = pageParts(cake.id)[0].cells[0];
const extra = lookup(cells, attached, 'entry')!;
const { top, sy, box: [l, t, r, b] } = cake;
assert.deepEqual(extra, { kind: 'blank', id: attached, box: [l, top + t * sy, r, top + b * sy] });
assert.equal(lookup(cells, attached, 'field'), extra);
assert.equal(lookup(cells, printed, 'entry'), cells[0]);
assert.equal(lookup(cells, '126.未声明', 'field'), undefined);
assert.equal(cells.length, 1);
const sameId = [{ ...cells[0], id: attached }];
assert.equal(lookup(sameId, attached, 'field'), sameId[0]);
assert.deepEqual(lookup(sameId, attached, 'entry'), extra);
assert.equal(lookup(sameId, printed, 'field'), undefined);
assert.equal(paperCellLookup([])(cells, attached, 'entry'), undefined);
check('同课重开复用附卷位置，不添加原书格，换页或换题区丢弃旧索引', true);

const left = pageParts(first.id), right = pageParts(second.id);
const grid = currentSquares(questions, undefined, right[1].key)!;
assert.deepEqual(grid.keys, right.map(p => p.key));
assert.deepEqual(grid.cells, right.map(p => p.cells[0]));
assert.ok(!Object.hasOwn(grid, 'tools'), '首屏不重建随书画面');
// 答卷开着某一格时以那一格为准。
assert.deepEqual(currentSquares(questions, left[1].cells[0], right[1].key)?.keys, left.map(p => p.key));
assert.equal(currentSquares(questions, pageParts(keys.id)[0].cells[0]), undefined);
assert.equal(currentSquares(questions), undefined);
assert.equal(firstUnpassed(right, right[0].cells), right[1]);
// 题面、题号与触点不动，只换声明。舞台应能改为每次从头讲、跳过第二问、只记录已揭晓的格。
const marks = varied.marks!;
varied.marks = { ...marks, resume: 'always', next: [2, null, null], help: { onlyRevealed: 0 } };
assert.equal(firstUnpassed(right, right[0].cells), right[0]);
assert.equal(nextGuideStart(second.id, right[0].start), right[2].start);
assert.equal(nextGuideStart(second.id, right[2].start), undefined);
const helped: string[] = [];
pageHelp(right[0], { phase: 'group' }, cell => helped.push(cell), () => []);
assert.equal(helped.length, 0);
pageHelp(right[0], { phase: 'group' }, cell => helped.push(cell), () => right[0].cells);
assert.deepEqual(helped, right[0].cells);
varied.marks = marks;
const missing = { ...first, regions: first.regions.slice(1) };
assert.deepEqual(practicePage([missing, second]).map(q => q.zone), [second.id]);
check('同课三组不同尺寸的方格图各用自己的教具和求助起点，缺一个空只关闭受影响的一题', true);

const grades = pageGrades('', questions, () => {}).snapshot();
assert.notEqual(grades[first.id].remember, grades[second.id].remember);
const allInk = [first.id, second.id, '76-1.3'].map(id => lessonExtras(id, 0)[2]);
for (const id of [keys.id, otherKeys.id, '76-1.2']) {
  const [{ cells }] = pageParts(id);
  assert.deepEqual(cells, questions.find(q => q.zone === id)!.groups[0]);
  allInk.push(lessonExtras(id, 0)[2], illustrationInk(id).work, ...cells);
}
allInk.push(illustrationInk(cake.id).question, illustrationInk('79-1.3').question);
assert.ok(allInk.every(isBookCellId));
assert.equal(new Set(allInk).size, allInk.length);
for (const a of [cake, cards]) {
  const [part] = pageParts(a.id);
  const help: string[] = [];
  pageHelp(part, { phase: 'result' }, (cell, p) => help.push(cell + '/' + p.phase));
  assert.deepEqual(help, [part.cells[0] + '/group']);
}
check('同页琴键、三图和自拟问题各自保存，翻卡和自拟题示范不算已告知答案', true);

const plan = illustrationPlan(jump.id)!;
plan.marks!.crop = { groups: [[20, 100, 300, 140], [20, 200, 390, 260]] };
const parts = pageParts(jump.id);
assert.deepEqual(pageQuestionBox(jump, parts[2]), [20, 100, 300, 140]);
assert.deepEqual(pageQuestionBox(jump, parts[5]), [20, 200, 390, 260]);
const single = illustrationPlan(fact.id)!;
assert.ok(single.task === 'fact');
single.facts[0] = [6, 1];
const [entry] = fact.script.follow!.entries;
assert.ok(entry.kind === 'page' && entry.stage);
entry.stage = PageStageSchema.parse({
  ...entry.stage, picture: { kind: 'fact', each: 6, groups: 1, rhyme: '一六得六' },
});
const lesson = pageGuide(fact.id, 0, fact.script.follow)!;
assert.equal(lesson.picture.groups, 1);
assert.equal(lesson.frames[0].phase, 'fact');
check('数列取当前行裁图，单列原图按本次题稿取值', true);
const reflection = activities['54-2'];
const nested = bookGuideAreas({ page: reflection.page, zones: [{
  id: '54-2', label: '成长小档案', kind: 'problem', box: [10, 380, 900, 900],
  children: [{ id: '54-2.1', label: '自评', kind: 'table', box: [40, 610, 890, 885],
    regions: [{ id: '一行花', label: '涂一涂', box: [550, 625, 790, 660], kind: 'draw' }] }],
  explanation: { methods: [{ id: '回想', name: '回想',
    steps: reflection.starts.flatMap((_, i) => [{ hit: '第' + i + '行', say: '想一想。' }, { say: '说说看。' }]) }] },
}] });
assert.equal(nested[0].regions[0].id, '一行花');
const [memory] = practicePage(nested);
assert.equal(memory.area, nested[0], '保留按题异步补稿的引用');
assert.deepEqual(memory.area.ownRegions, []);
assert.equal(memory.parts.length, reflection.starts.length);
assert.equal(memory.groups.length, 0);
check('自评表仍有逐行入口，孩子在下层表格里涂的花不算答格', true);
done();
