/**
 * 在临时家庭按不同的格序交卷。手算期望值，模拟识图故意返回错号、重号、原题单位和别的正确分法。
 * 演示、答卷与识图位置分别核对，避免输入输出一起按错误的次序调换也能通过。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { readCars, readClassification } from '../src/runtime/journal/book-table-grade.ts';
import { squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { answerKind, type PracticePlan } from '../src/schema/book-activity.ts';
import { activityProblems, GuideActivitySchema } from '../src/schema/book-activity-source.ts';
import { publicActivity } from '../src/schema/book-illustration-source.ts';
import { practiceMaterial } from '../src/schema/book-practice-source.ts';
import { cardAt, practiceLayoutSteps } from '../src/schema/book-practice-steps.ts';
import { roomField } from '../src/schema/book-practice-tables.ts';
import { printedCells } from '../src/schema/book-reasoning.ts';
import { routeMove, routeStart, routeValid } from '../src/schema/book-route-moves.ts';
import { RouteToolSchema } from '../src/schema/book-route.ts';
import { carPositions } from '../src/schema/book-situation-steps.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import type { Look } from '../src/scenes/look.ts';
import { mathLesson, mathPaper } from './_book-math-paper.ts';
import { cards, items, rooms } from './_book-practice-tables.ts';

function invalid(plan: PracticePlan, change: (m: typeof plan.material) => void) {
  const m = structuredClone(plan.material);
  change(m);
  assert.equal(practiceMaterial.safeParse(m).success, false);
}
invalid(cards, m => { if ('cards' in m) m.cards[0].number = 7; });
invalid(cards, m => { if ('cards' in m) m.words.again.column = 2; });
invalid(cards, m => { if ('cards' in m) m.words.first.bins[0].values = ['紫']; });
invalid(rooms, m => { if ('rooms' in m) m.rooms[0].at = [30, 62]; });
invalid(rooms, m => { if ('rooms' in m) m.rooms[0].at = [75, 62]; });
invalid(items, m => { if ('kinds' in m) m.kinds[1].tag = '灰色'; });
invalid(items, m => { if ('kinds' in m) m.rows[0][0] = m.kinds.length; });

const map = { kind: 'homes', center: '班长', places: ['小满', '小宇', '小巧'], sides: ['北', '东', '南'] };
const tool = RouteToolSchema.parse({ mode: 'route', map, instruction: '安排座位' });
assert.equal(RouteToolSchema.safeParse({ ...tool, map: { ...map, sides: ['北', '南', '南'] } }).success, false);
const start = routeStart(tool);
assert.deepEqual(start, [-1, -1, -1]);
assert.deepEqual(routeMove(tool, start, [0, 2]), [-1, -1, 0]);
assert.equal(routeMove(tool, start, [0, 3]), undefined);
assert.equal(routeValid(tool, [0, 1, 2, -1]), false);
assert.equal(roomField(rooms, 3).direction, '东');

const frames = (p: PracticePlan, i: number) => practiceLayoutSteps(p, i).frames.slice(0, -1);
assert.deepEqual(frames(cards, 0).map(f => f.action?.from), [cardAt(1), cardAt(0), cardAt(5)]);
assert.deepEqual(frames(cards, 2).map(f => f.action?.from), [cardAt(1), cardAt(4), cardAt(0), cardAt(5)]);
assert.deepEqual(frames(cards, 3).map(f => f.action?.from), [cardAt(2), cardAt(0)]);
const layout = carPositions(items.material);
assert.deepEqual(frames(items, 6).map(f => f.action?.from), [1, 0, 2].map(i => layout.cars[i].at));
assert.deepEqual(frames(items, 1).map(f => f.action?.from), [1, 4, 6].map(i => layout.cars[i].at));
assert.match(frames(items, 1)[1].note!, /1件/);

const root = await mkdtemp(join(tmpdir(), 'book-tables-'));
const seen = (data: unknown) => ({ ok: true as const, ms: 1, text: typeof data === 'string' ? data : JSON.stringify(data) });
async function exercise(p: PracticePlan, expected: string[], facts: number[], before: Look, after: Look, wrong: number[]) {
  const id = '另编' + p.task;
  await withBookActivities({ [id]: p }, async () => {
    const ids = p.groups.flat(), writes = printedCells(p).map(at => ({ at, text: expected[ids.indexOf(at)] }));
    const lesson = mathLesson(id, p, writes), q = lesson.zones[0], a = q.teacher!.activity!;
    assert.deepEqual(GuideActivitySchema.parse(a), a);
    assert.deepEqual(activityProblems(q), []);
    assert.deepEqual(publicActivity(a, q.explanation!), a);
    for (const [i, cell] of ids.entries()) assert.equal(answerKind(id, cell), facts.includes(i) ? 'fact' : 'digits');
    const rule = squareRule(lesson, id);
    assert.ok(rule?.edition);
    assert.deepEqual([...rule.answers.values()], expected);
    const paper = mathPaper(root, rule);
    assert.deepEqual(pageParts(id).map(part => part.cells), p.fields.map(row => row.map(j => paper.ids[j])));
    await paper.save();
    const old = await paper.submit(before);
    assert.equal(old.medal, false);
    assert.deepEqual(old.corrections, wrong.map(i => paper.ids[i]), JSON.stringify(old));
    for (const item of paper.items) item.strokes[0][0][0] += 40;
    await paper.save();
    const correct = await paper.submit(after);
    assert.equal(correct.medal, true, JSON.stringify(correct));
    assert.equal((await paper.status()).medal, true);
    const bad = structuredClone(q);
    bad.teacher!.activity!.fields.at(-2)![0] = 99;
    assert.ok(activityProblems(bad).length);
  });
}

try {
  const sets = [[7], [4, 62], [37, 12, 19]];
  const labels = ['颜色', '红', '蓝', '紫', '枚数'];
  const paper = (p: PracticePlan) => ({
    image: { data: Buffer.from('模拟'), mime: 'image/jpeg' as const },
    fields: p.groups.flat().map((cell, i) => ({ cell, box: [0, 50 * i, 800, 50 * i + 30] as [number, number, number, number] })),
  });
  const [group] = cards.groups;
  for (const bad of [[[6], [2, 5], [1, 3, 4]], [[7], [4, 37], [62, 12, 19]], [[7], [4, 62], [37, 12, 12]]]) {
    const result = await readClassification(cards, group, group.map(() => true), '模拟',
      async () => seen({ written: [...labels, '1', '2', '3'], sets: bad, valid: true }), paper(cards));
    assert.equal(result.verdict, 'unavailable', '错号、成员对调或重复时均不能采信识图');
  }
  const partial = await readClassification(cards, group, group.map((_, i) => i !== 6), '模拟',
    async () => { throw Error('缺少表头不请求识图'); }, paper(cards));
  assert.equal(partial.verdict, 'answer');
  const [rejected] = await readCars(items, [items.groups[1]], new Set(items.groups[1]), new Set(), '模拟',
    async () => seen({ written: ['', '', '', '', '颜色', '蓝色', '红色', '黄色', '2', '4', '2'],
      sets: [[1, 6], [2, 4, 5, 7], [3, 8]], valid: true }), paper(items));
  assert.equal(rejected.verdict, 'unavailable', '两种颜色件数相等也要核对成员');
  await exercise(cards, ['2', '紫', '颜色', '枚数', '红', '1', '蓝', '3'], [1, 2, 3, 4, 6],
    async () => seen({ written: [...labels, '1', '2张', '3'], sets, valid: true }),
    async ({ prompt }) => {
      assert.match(prompt, /6枚贴纸分成3类.*37紫色圆形/);
      assert.match(prompt, /坐标依次为\[\[20,160,880,236\],\[20,480,880,556\]/);
      return seen({ written: [...labels, '1', '2枚', '3'], sets, valid: true });
    }, [7]);
  await exercise(rooms, ['小宇', '小巧', '小满', '东', '南', '北'], [0, 1, 2, 3, 4, 5],
    async () => seen('小满\n巧\n小宇\n西\n南\n北'), async ({ prompt }) => {
      assert.match(prompt, /右方座位对应的方向/);
      assert.doesNotMatch(prompt, /动物|房子/);
      return seen('小满\n小宇\n小巧\n正东\n南面\n北');
    }, [1, 3]);
  const table = (a: string, b: string) => seen({
    written: [a, '2', '2', '1', '颜色', '蓝色', '红色', '黄色', '2件', b, '2'],
    sets: [[3, 8], [2, 4, 5, 7], [1, 6]], valid: true,
  });
  await exercise(items, ['2', '1', '3', '2', '黄色', '2', '蓝色', '4', '颜色', '2', '红色'], [4, 6, 8, 10],
    async () => table('1', '7'), async ({ prompt }) => {
      assert.match(prompt, /种类分4种.*8件文具分成3类/);
      assert.doesNotMatch(prompt, /辆|顶牌|车型/);
      return table('3件', '4');
    }, [2, 5]);
} finally {
  await rm(root, { recursive: true, force: true });
}
