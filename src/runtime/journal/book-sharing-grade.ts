/**
 * 平均分与求商按题图条件核对。勾选与连线读取孩子留在卷上的选择，无需识图。
 * 开放分法和自选口诀保留多种解，只有必须互相对应的算式才一起批。
 */
import type { SharingLessonPlan } from '../../schema/book-activity.ts';
import { parseArithmetic } from '../../schema/book-arithmetic.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { candyGroups, cucumberGroups, fruitMatch, boneMatch, coveredExpressions, coveredNumber,
  operatorFor, operatorRows } from '../../schema/book-sharing-material.ts';
import { readCheck, type SharingTask } from '../../schema/book-sharing-tasks.ts';
import type { BookInk } from '../../schema/index.ts';
import { evaluate, rowChecks, type RowResult } from './book-reasoning-grade.ts';

function samples(task: SharingTask): (number | string)[] {
  switch (task) {
    case 'biscuits': return [8 / 2, 12 / 3];
    case 'fairCandy': case 'cucumbers': {
      const cucumber = task === 'cucumbers';
      return (cucumber ? cucumberGroups : candyGroups).map(parts =>
        (!cucumber || parts.length === 4) && new Set(parts).size === 1 ? '√' : '留白');
    }
    case 'leaves': return [16, 4, 4];
    case 'packs': return [10 / 2, 10 / 5, 16 / 2, 16 / 4, 16 / 8];
    case 'corn': return [14 / 2, 18 / 2];
    case 'wheels': return [12 / 3];
    case 'cubes': return [15 / 3, 15 / 5];
    case 'peaches': return [6 / 3, 6 / 2];
    case 'lanterns': return [24, 24 / 6];
    case 'dots': return [2, 3, 6].flatMap((n, i) => [12 / n, ...(i ? [12] : []), n, 12 / n]);
    case 'fish': return [15 / 5, 15 / 5];
    case 'stools': return [15, '÷', 3, 5];
    case 'carrots': return ['5×6=30', '30÷5=6', '30÷6=5'];
    case 'divideDots': return ['10÷5=2', '18÷3=6'];
    case 'monkeys': return [12 / 3, 12 / 4];
    case 'balloons': return [6 / 3];
    case 'fruit': case 'bones': {
      const board = task === 'fruit' ? fruitMatch : boneMatch;
      return board.sources.map((_, i) => board.column(i));
    }
    case 'translate': return ['12÷2=6', '30÷5=6', '25÷5=5'];
    case 'operators': return operatorRows.map(operatorFor);
    case 'covered': return coveredExpressions.map(coveredNumber);
    case 'rabbits': return ['30÷5=6', 6];
    case 'flowers': return ['5×4=20', 20, '10÷2=5', 5, '10−6=4', 4];
    case 'stories': return ['自选口诀乘法', '同句口诀除法'];
    default: return [];
  }
}

export function sharingAnswers(plan: SharingLessonPlan, writes: { at: string; text: string }[]) {
  const expected = samples(plan.task).map(String), ids = plan.groups.flat(), printed = printedCells(plan);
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

export function checkSharingChoice(task: SharingTask, id: string, ink: BookInk['ink'], expected: string): RowResult {
  if (task === 'fruit' || task === 'bones') {
    const selected = decodeMatch(ink, (task === 'fruit' ? fruitMatch : boneMatch).targets.length);
    return selected >= 0 && String(selected) === expected ? correct() : fail(id);
  }
  const checked = readCheck(ink);
  return checked === (expected === '√') ? correct() : fail(id);
}

// 只判孩子自己写的一组乘、除法关系。口头编的故事留给孩子讲给老师听。
function stories(cells: string[], values: (string | undefined)[]): RowResult {
  const facts = [];
  for (const [i, text] of values.entries()) {
    if (!text) continue;
    const m = /^(\d+[×÷]\d+)=(\d+)$/.exec(text);
    const eq = m && parseArithmetic(m[1]);
    if (!eq || eq.op !== (i ? '÷' : '×')) return fail(cells[i], 'equation');
    if (eq.result !== +m[2]) return fail(cells[i], 'calculation');
    facts.push(eq);
  }
  const [mul, div] = facts;
  return div && (mul.result !== div.a || (mul.a !== div.b && mul.b !== div.b)) ? fail(cells[1], 'equation') : correct();
}

function unitOf(task: SharingTask, i: number): string {
  switch (task) {
    case 'biscuits': return '份';
    case 'leaves': return i === 2 ? '份' : '片';
    case 'packs': return i < 2 ? '份' : '盒';
    case 'corn': return '袋';
    case 'wheels': case 'cubes': case 'balloons': return '个';
    case 'stools': return i === 2 ? '名|人' : '个';
    case 'peaches': return i ? '个' : '盘';
    case 'lanterns': return i ? '串' : '个|盏';
    case 'dots': return [0, 3, 7].includes(i) ? '份' : '';
    case 'fish': return '条';
    case 'monkeys': return i ? '' : '只';
    case 'rabbits': return '个|笼|个笼子';
    case 'flowers': return '枝|支';
    case 'translate': return i === 0 ? '份' : i === 2 ? '个' : '';
    default: return '';
  }
}

export function checkSharing(plan: SharingLessonPlan, cells: string[], raw: (string | undefined)[], expected: string[]): RowResult {
  const { task, page, groups } = plan;
  if (raw.includes('?')) return { verdict: 'unclear', corrections: cells.filter((_, i) => raw[i] === '?') };
  const values = raw.map(v => v?.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replaceAll('/', '÷').replaceAll('−', '-'));
  if (task === 'stories') return stories(cells, values);
  const index = groups.flat().findIndex(id => page + '.' + id === cells[0]);
  if (task === 'carrots' && index > 0) {
    const used = new Set<string>();
    for (const [i, v] of values.entries()) {
      if (!v) continue;
      const eq = /^(30÷[56])=(\d+)(?:\((根|捆)\)|(根|捆))?$/.exec(v);
      if (!eq || used.has(eq[1])) return fail(cells[i], 'equation');
      if (evaluate(eq[1]) !== +eq[2]) return fail(cells[i], 'calculation');
      // 每捆五根，反过来用捆数作除数时求的是每捆的根数。
      const unit = eq[3] ?? eq[4];
      if (unit && unit !== (eq[1] === '30÷5' ? '捆' : '根')) return fail(cells[i], 'unit');
      used.add(eq[1]);
    }
    return correct();
  }
  const text = values[0], key = expected[0].replaceAll('−', '-');
  if (!text || index < 0) return { verdict: 'unavailable' };
  if (text === key) return correct();
  if (task === 'divideDots') {
    const match = /^(\d+)÷([1-9]\d?)=(\d+)(?:\((个|份)\)|(个|份))?$/.exec(text);
    if (!match || +match[1] !== (index ? 18 : 10)) return fail(cells[0], 'equation');
    return +match[2] * +match[3] === +match[1] ? correct() : fail(cells[0], 'calculation');
  }
  const unit = unitOf(task, index);
  if (key.includes('=')) {
    const [expression, result] = key.split('=');
    const alternatives = expression.includes('×') ? [expression, expression.split('×').reverse().join('×')] : [expression];
    const checks = rowChecks(cells, values);
    checks.formula(0, +result, task === 'carrots' ? '根' : unit, s => alternatives.includes(s), expression.includes('-'));
    return checks.finish();
  }
  const number = /^(\d+)(?:\((\p{L}+)\)|(\p{L}+))$/u.exec(text);
  if (number?.[1] === key) return unit.split('|').includes(number[2] ?? number[3]) ? correct() : fail(cells[0], 'unit');
  return fail(cells[0]);
}
