/**
 * 平均分与求商按题图条件核对。勾选与连线读取孩子留在卷上的选择，无需识图。
 * 开放分法和自选口诀保留多种解，只有必须互相对应的算式才一起批。
 */
import { valuesBySlot } from '../../schema/book-exercise-slots.ts';
import type { SharingLessonPlan } from '../../schema/book-activity.ts';
import { operatorFor, parseArithmetic } from '../../schema/book-arithmetic.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { coveredNumber, flowerEquations, isEqualShare, sharingBoard } from '../../schema/book-sharing-material.ts';
import type { SharingData } from '../../schema/book-sharing-source.ts';
import { readCheck, sharingLayouts } from '../../schema/book-sharing-tasks.ts';
import type { BookInk } from '../../schema/index.ts';
import { rowChecks, type RowResult } from './book-reasoning-grade.ts';

const divide = (total: number, d: number) => total + '÷' + d + '=' + total / d;

function samples({ task, material: m }: SharingData): (number | string)[] {
  switch (task) {
    case 'biscuits': return m.rows.map(([a, b]) => a / b);
    case 'fairCandy': case 'cucumbers': {
      const parts = task === 'cucumbers' ? m.parts : undefined;
      return m.options.map(xs => isEqualShare(xs, parts) ? '√' : '留白');
    }
    case 'leaves': return [m.total, m.each, m.total / m.each];
    case 'packs': return [m.sticks, m.cups].flatMap(row => row.sizes.map(n => row.total / n));
    case 'corn': return [m.total / m.each, m.moreTotal / m.each];
    case 'wheels': case 'balloons': return [m.total / m.parts];
    case 'cubes': case 'peaches': return [m.total / m.each, m.total / m.parts];
    case 'lanterns': return [m.total, m.total / m.each];
    case 'dots': return m.sizes.flatMap((n, i) => [m.total / n, ...(i ? [m.total] : []), n, m.total / n]);
    case 'fish': return [m.total / m.parts, m.total / m.parts];
    case 'stools': return [m.total, '÷', m.parts, m.total / m.parts];
    case 'carrots': {
      const n = m.each * m.bundles;
      return [m.each + '×' + m.bundles + '=' + n, divide(n, m.each), divide(n, m.bundles)];
    }
    case 'divideDots': return m.grids.map(g => divide(g.rows * g.cols, g[g.by]));
    case 'monkeys': return [m.total / m.each, m.total / m.other];
    case 'fruit': case 'bones': {
      const board = sharingBoard(m);
      return board.sources.map((_, i) => board.column(i));
    }
    case 'translate': return m.rows.map(row => divide(...row));
    case 'operators': return m.rows.map(operatorFor);
    case 'covered': return m.expressions.map(coveredNumber);
    case 'rabbits': return [divide(m.total, m.each), m.total / m.each];
    case 'flowers': return flowerEquations(m).flatMap(s => [s, s.split('=')[1]]);
    case 'stories': return ['自选口诀乘法', '同句口诀除法'];
    default: return [];
  }
}

export function sharingAnswers(plan: SharingLessonPlan, writes: { at: string; text: string }[]) {
  const values = samples(plan).map(String), ids = plan.groups.flat(), printed = printedCells(plan);
  const expected = sharingLayouts[plan.task].list ? valuesBySlot(plan, values) : values;
  if (expected.length !== ids.length || expected.includes('-1')) return;
  // 勾选题只在选中的图上示范画钩。桃子例题的两种讲法都写入同一个商。
  const left = new Map<string, number>(printed.map((id, i) => [id, expected[i] === '留白' ? 0 : plan.task === 'monkeys' && !i ? 2 : 1]));
  for (const { at, text } of writes) {
    const n = left.get(at);
    if (!n || text !== expected[ids.indexOf(at)]) return;
    left.set(at, n - 1);
  }
  if ([...left.values()].some(n => n !== 0)) return;
  return expected;
}

const correct = (): RowResult => ({ verdict: 'correct' });
const fail = (cell: string, verdict: RowResult['verdict'] = 'retry'): RowResult => ({ verdict, corrections: [cell] });

export function checkSharingChoice({ task, material }: SharingData, id: string, ink: BookInk['ink'], expected: string): RowResult {
  if (task === 'fruit' || task === 'bones') {
    const selected = decodeMatch(ink, sharingBoard(material).targets.length);
    return selected >= 0 && String(selected) === expected ? correct() : fail(id);
  }
  const checked = readCheck(ink);
  return checked === (expected === '√') ? correct() : fail(id);
}

// 只判孩子自己写的一组乘、除法关系。口头编的故事留给孩子讲给老师听。
function stories(limit: number, cells: string[], values: (string | undefined)[]): RowResult {
  const facts = [];
  for (const [i, text] of values.entries()) {
    if (!text) continue;
    const m = /^(\d+[×÷]\d+)=(\d+)$/.exec(text);
    const eq = m && parseArithmetic(m[1]);
    if (!eq || eq.b > limit || (i ? eq.result : eq.a) > limit || eq.op !== (i ? '÷' : '×')) return fail(cells[i], 'equation');
    if (eq.result !== +m[2]) return fail(cells[i], 'calculation');
    facts.push(eq);
  }
  const [mul, div] = facts;
  return div && (mul.result !== div.a || (mul.a !== div.b && mul.b !== div.b)) ? fail(cells[1], 'equation') : correct();
}

function unitOf({ task, material: m }: SharingData, i: number): string[] {
  if (!('units' in m)) return [];
  const [first, second] = m.units;
  switch (task) {
    case 'leaves': case 'stools': return i === 2 ? second : first;
    case 'packs': return i < 2 ? first : second;
    case 'peaches': case 'lanterns': return m.units[i];
    case 'dots': return [0, 3, 7].includes(i) ? first : [];
    case 'monkeys': return i ? [] : first;
    case 'translate': return i === 0 ? first : i === 2 ? second : [];
    default: return first;
  }
}

export function checkSharing(plan: SharingLessonPlan, cells: string[], raw: (string | undefined)[], expected: string[]): RowResult {
  const { task, page, groups } = plan;
  if (raw.includes('?')) return { verdict: 'unclear', corrections: cells.filter((_, i) => raw[i] === '?') };
  const values = raw.map(v => v?.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replaceAll('/', '÷').replaceAll('−', '-'));
  if (task === 'stories') return stories(plan.material.limit, cells, values);
  const index = groups.flat().findIndex(id => page + '.' + id === cells[0]);
  if (task === 'carrots' && index > 0) {
    const { each, bundles, units } = plan.material;
    const used = new Set<number>();
    for (const [i, v] of values.entries()) {
      if (!v) continue;
      const eq = /^(\d+)÷(\d+)=(\d+)(?:\((\p{L}+)\)|(\p{L}+))?$/u.exec(v);
      if (!eq || +eq[1] !== each * bundles || ![each, bundles].includes(+eq[2]) || used.has(+eq[2]))
        return fail(cells[i], 'equation');
      if (+eq[2] * +eq[3] !== +eq[1]) return fail(cells[i], 'calculation');
      // 用每捆的根数作除数，求的是捆数。交换两道算式时，单位也跟着换。
      const unit = eq[4] ?? eq[5];
      if (unit && !units[Number(+eq[2] === each)].includes(unit)) return fail(cells[i], 'unit');
      used.add(+eq[2]);
    }
    return correct();
  }
  const text = values[0], key = expected[0].replaceAll('−', '-');
  if (!text || index < 0) return { verdict: 'unavailable' };
  if (text === key) return correct();
  const unit = unitOf(plan, index);
  if (task === 'divideDots') {
    const { rows, cols } = plan.material.grids[index];
    const match = /^(\d+)÷([1-9]\d?)=(\d+)(?:\((\p{L}+)\)|(\p{L}+))?$/u.exec(text);
    if (!match || +match[1] !== rows * cols) return fail(cells[0], 'equation');
    if (+match[2] * +match[3] !== +match[1]) return fail(cells[0], 'calculation');
    const suffix = match[4] ?? match[5];
    return suffix && !unit.includes(suffix) ? fail(cells[0], 'unit') : correct();
  }
  if (key.includes('=')) {
    const [expression, result] = key.split('=');
    const alternatives = expression.includes('×') ? [expression, expression.split('×').reverse().join('×')] : [expression];
    const checks = rowChecks(cells, values);
    checks.formula(0, +result, unit.join('|'), s => alternatives.includes(s), expression.includes('-'));
    return checks.finish();
  }
  const number = /^(\d+)(?:\((\p{L}+)\)|(\p{L}+))$/u.exec(text);
  if (number?.[1] === key) return unit.includes(number[2] ?? number[3]) ? correct() : fail(cells[0], 'unit');
  return fail(cells[0]);
}
