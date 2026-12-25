/**
 * 复习练习的家庭端核对。混合算式和连线从印刷题重算，香包的乘数可以交换。
 * 房间与分类都有多解。住户要不重不漏，开放分类在 book-table-grade.ts 按孩子的分法核对。
 */
import { orderValues, valuesBySlot } from '../../schema/book-exercise-slots.ts';
import type { PracticePlan } from '../../schema/book-activity.ts';
import { parsePracticeFact } from '../../schema/book-practice-lines.ts';
import { questionEquation } from '../../schema/book-practice-equations.ts';
import { isQuestionPlan, questionField, questionRoles, questions, type QuestionPlan } from '../../schema/book-practice-combinations.ts';
import { cardGroups, carTotals, homeRooms, practiceOrder, residentName } from '../../schema/book-practice-tables.ts';
import { practiceSymbol } from '../../schema/book-practice.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import type { BookInk } from '../../schema/index.ts';
import { rowChecks, type RowResult } from './book-reasoning-grade.ts';
import { inkBounds } from './book-work-image.ts';
export { readCars, readClassification } from './book-table-grade.ts';

// 手写识别与写格保留教材全角比较符号。
const writtenSign = { '=': '＝', '>': '＞', '<': '＜', '×': '×', '÷': '÷' };

// 只核对清楚的笔形，不看标准答案。尤其防止看见两边的算式后，识图把写反的尖角自动调正。
function clearSign(ink: BookInk['ink']) {
  const { l, r, t, b } = inkBounds(ink);
  const w = r - l, h = b - t;
  if (w < 40 || h < 25) return;
  const bars = ink.map(s => inkBounds([s]));
  const horizontal = bars.filter(p => p.r - p.l >= w * .65 && p.b - p.t <= h * .25);
  if (bars.length === 2 && horizontal.length === 2) return '＝';
  if (bars.length === 3 && horizontal.length === 1) {
    const [line] = horizontal, dots = bars.filter(p => p.r - p.l < w * .32 && p.b - p.t < h * .3);
    if (dots.some(p => p.b < line.t) && dots.some(p => p.t > line.b)) return '÷';
  }
  if (bars.length === 2 && bars.every(p => p.r - p.l > w * .65 && p.b - p.t > h * .7)) {
    const slopes = ink.map(s => (s.at(-1)![0] - s[0][0]) * (s.at(-1)![1] - s[0][1]));
    if (slopes[0] * slopes[1] < 0) return '×';
  }
  if (ink.length > 2) return;
  const points = ink.flat();
  const ends = points.filter(([, y]) => y < t + h * .18 || y > b - h * .18);
  const middle = points.filter(([, y]) => Math.abs(y - (b + t) / 2) < h * .21);
  if (ends.every(([x]) => x < l + w * .45) && middle.some(([x]) => x > l + w * .9)) return '＞';
  if (ends.every(([x]) => x > l + w * .55) && middle.some(([x]) => x < l + w * .1)) return '＜';
}

export function readPracticeSign(text: string, ink: BookInk['ink']) {
  const sign = ({ ...writtenSign, x: '×', X: '×' } as Record<string, string>)[text];
  if (typeof sign !== 'string') return '?';
  const shape = clearSign(ink);
  return shape && shape !== sign ? '?' : sign;
}

// 原笔按用途取值。分格算式的标准写法与交换乘数的写法只在左右两个位置不同。
function answersFor(e: ReturnType<typeof questionEquation>, swap = false) {
  return { answer: String(e.result), equation: e.text, operator: e.op, result: String(e.result),
    left: String(swap ? e.right : e.left), right: String(swap ? e.left : e.right) };
}

function examples(plan: PracticePlan, measureUnits?: string[]): string[] {
  if (isQuestionPlan(plan)) return questions(plan).flatMap(q => {
    if (q.kind === 'pose') return ['自拟问题', '相应答数'];
    const values = answersFor(questionEquation(plan, q));
    return questionRoles(q).map(role => values[role]);
  });
  const { task, material: m } = plan;
  switch (task) {
    case 'homes': return [...m.rooms.map(r => r.name), ...homeRooms(m).map(r => r.direction)];
    case 'cars': {
      const { counts, split } = carTotals(m);
      return [...counts.map(String), ...m.headings, ...split.map(String)];
    }
    case 'symbols': return m.pairs.map(pair => writtenSign[practiceSymbol(pair)!]);
    case 'mixed': return m.expressions.map(expr => String(parsePracticeFact(expr)!.value));
    case 'measure': return m.segments.map(String);
    case 'lengthUnits': return measureUnits ?? [];
    case 'factsLife': return [...m.expressions.map(expr => String(parsePracticeFact(expr)!.value)), '自拟乘除问题', '相应答数'];
    case 'classify': {
      const { first } = cardGroups(m);
      return [m.words.category, ...first.map(b => b.label), m.words.quantity, ...first.map(b => String(b.ids.length))];
    }
    case 'matchFacts': return m.expressions.flatMap(expr => {
      const { fact, value } = parsePracticeFact(expr)!;
      return [String(value), String(m.rhymes.indexOf(fact))];
    });
  }
}

export function practiceAnswers(plan: PracticePlan, writes: { at: string; text: string }[], measureUnits?: string[]) {
  const values = examples(plan, measureUnits), ids = plan.groups.flat(), printed = printedCells(plan);
  const expected = plan.task === 'homes' || plan.task === 'cars' || plan.task === 'classify'
    ? orderValues(practiceOrder(plan), values)
    : valuesBySlot(plan, values);
  if (ids.length !== expected.length || expected.some(s => !s || s === '-1' || s === 'undefined') ||
      writes.length !== printed.length || printed.some(id => writes.find(w => w.at === id)?.text !== expected[ids.indexOf(id)])) return;
  return expected;
}

// 算式与答句可以各自重交。分格算式保留同一问所有已写的笔迹，交换因数时按整式选取要重看的格。
export function checkQuestionGroup(plan: QuestionPlan, group: string[], read: (string | undefined)[]): RowResult {
  const ids = plan.groups.flat().map(id => plan.page + '.' + id);
  const { question: q, cells, role } = questionField(plan, ids.indexOf(group[0]));
  if (q.kind === 'pose') throw Error('自拟问题要连同答数交给开放题批改');
  const e = questionEquation(plan, q);
  if (q.form !== 'split') {
    const { formula, expect, finish } = rowChecks(group, read);
    if (role === 'equation') formula(0, e.result, e.unit, expr => e.expressions.includes(expr), e.op === '-');
    else expect(0, e.result);
    return finish();
  }
  const unclear = group.filter((_, i) => read[i] === '?');
  if (unclear.length) return { verdict: 'unclear', corrections: unclear };
  const differences = (swap: boolean) => {
    const values = answersFor(e, swap);
    return cells.flatMap(({ slot, role }) => {
      const id = ids[slot], value = read[group.indexOf(id)];
      return value !== undefined && role !== 'question' && value !== values[role] ? [id] : [];
    });
  };
  let corrections = differences(false);
  if (e.op === '×') {
    const swapped = differences(true);
    if (swapped.length < corrections.length) corrections = swapped;
  }
  return corrections.length ? { verdict: 'retry', corrections } : { verdict: 'correct' };
}

// 房名只是一个可行示范。批改只约束一间一只、不重不漏。方向相对中心，和谁入住无关。
export function checkHomes(group: string[], read: (string | undefined)[], expected: string[],
  words: Parameters<typeof residentName>[1] = { suffix: '家', shortNames: true }): RowResult {
  const unclear = group.filter((_, i) => read[i] === '?');
  if (unclear.length) return { verdict: 'unclear', corrections: unclear };
  if (group.length === 1) {
    const direction = read[0]?.replace(/^(正|往|向)/, '').replace(/(面|边|方)$/, '');
    return direction === expected[0] ? { verdict: 'correct' } : { verdict: 'retry', corrections: group };
  }
  const allowed = new Set(expected.map(n => residentName(n, words))), seen = new Set<string>();
  const corrections = group.filter((_, i) => {
    if (read[i] === undefined) return false;
    const name = residentName(read[i]!, words);
    if (!name || !allowed.has(name) || seen.has(name)) return true;
    seen.add(name);
    return false;
  });
  return corrections.length ? { verdict: 'retry', corrections } : { verdict: 'correct' };
}
