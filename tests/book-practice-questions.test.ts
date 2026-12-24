/** 共享题稿的舞台入口。给同一课追加一组改过题号、空格名和讲解起点的原图题，核对跳转、取图及笔迹归属。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookGuideAreas } from '../src/chalk/kit/book-guide.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { activities } from '../src/schema/book-activity-data.ts';
import { illustrationInk, illustrationPlan } from '../src/schema/book-illustration.ts';
import { isBookCellId } from '../src/schema/regions.ts';
import { pageGuide } from '../src/schema/book-page-steps.ts';
import { pageParts, PAGE_STARTS } from '../src/schema/book-squares.ts';
import { practiceTool, type BookMathTool } from '../src/schema/index.ts';
import { pageGesture } from '../src/ui/stage/book-page-gesture.ts';
import { gridModes, seriesTool } from '../src/schema/book-grid-series.ts';
import { currentSquares, firstUnpassed, gridSeriesKeys, pageQuestionBox, pianoCells, practicePage } from '../src/ui/stage/book-practice-questions.ts';
import { pageGrades, pageHelp } from '../src/ui/stage/book-square-grade.ts';
import { check, done } from './_check.ts';

const file = new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url);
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
  PAGE_STARTS[id] = plan.starts;
  guides.push(area);
  return area;
}

const first = copy('76-1.3', '121-1.3'), second = copy('76-1.3', '121-2.3');
const keys = copy('76-1.2', '121-2.6'), otherKeys = copy('76-1.2', '121-3.6');
const cake = copy('79-1.3', '121-4'), cards = copy('74-2', '121-5');
const jump = copy('76-1.5', '121-6'), fact = copy('76-1.1', '121-7');
const tools: Record<string, BookMathTool> = {};
for (const a of guides) for (const p of pageParts(a.id)) {
  const tool = practiceTool(a.script, p.start);
  if (tool) tools[p.key] = tool;
}
const varied = illustrationPlan(second.id)!;
assert.ok(varied.task === 'grid');
varied.diagram = { rows: 5, cols: 9, side: 3 };
for (const [i, part] of pageParts(second.id).entries()) tools[part.key] = seriesTool(gridModes[i], varied.diagram);
const questions = practicePage(guides, tools);
assert.deepEqual(questions.map(q => q.zone), guides.map(a => a.id));
assert.deepEqual(gridSeriesKeys(tools).sort(), questions.flatMap(q => q.grid?.keys ?? []).sort());
const left = pageParts(first.id), right = pageParts(second.id);
const practice = { page: second.page, zone: second.id, start: right[1].start, box: second.box };
assert.deepEqual(currentSquares(questions, practice)?.keys, right.map(p => p.key));
assert.deepEqual(currentSquares(questions, practice, left[1].cells[0])?.keys, left.map(p => p.key));
assert.equal(currentSquares(questions, practice, pianoCells(keys.id).cells[0]), undefined);
assert.equal(firstUnpassed(right, right[0].cells), right[1]);
const missing = { ...tools };
delete missing[left[1].key];
assert.deepEqual(practicePage([first, second], missing).map(q => q.zone), [second.id]);
// 混入另一道题的右图时，单幅图仍是合法的阶梯，尺寸与本题不符应拒绝。
const swapped = { ...tools, [right[2].key]: tools[left[2].key] };
assert.deepEqual(practicePage([first, second], swapped).map(q => q.zone), [first.id]);
check('同课三组不同尺寸的方格图各用自己的教具和求助起点，缺图或错图只关闭受影响的一题', true);

const grades = pageGrades('', questions, () => {}).snapshot();
assert.notEqual(grades[first.id].remember, grades[second.id].remember);
const allInk = [first.id, second.id, '76-1.3'].flatMap(id => illustrationInk(id).marks);
for (const id of [keys.id, otherKeys.id, '76-1.2']) {
  const { markId, workId, cells } = pianoCells(id);
  assert.deepEqual(cells, questions.find(q => q.zone === id)!.groups[0]);
  allInk.push(markId, workId, ...cells);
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
plan.pictures = [['数列甲', 20, 100, 300, 140], ['数列乙', 20, 200, 390, 260]];
const parts = pageParts(jump.id);
assert.deepEqual(pageQuestionBox(jump, parts[2]), [20, 100, 300, 140]);
assert.deepEqual(pageQuestionBox(jump, parts[5]), [20, 200, 390, 260]);
const single = illustrationPlan(fact.id)!;
assert.ok(single.task === 'fact');
single.facts[0] = [6, 1];
const lesson = pageGuide(fact.id, 0, fact.script.follow)!;
const motion = pageGesture(lesson, lesson.frames[0])!.action;
assert.ok(motion.to[0] > motion.from[0]);
check('数列取当前行裁图，只有一组圆点也可滑动', true);
done();
