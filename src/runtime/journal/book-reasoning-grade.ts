/**
 * 数学课本的独立任务。示范和孩子做的题可能不同，凭据绑定本次独立任务的条件和作答。
 * 固定题识图只照抄，开放题另走整卷批改。家庭服务先核对题意与算式，再核对计算、单位和答数，不凭一个相同的得数通过整组。
 */
import type { ReasoningPlan } from '../../schema/book-activity.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import type { PaperVerdict } from '../../schema/book-squares.ts';
import { evaluate } from './book-calculation.ts';
export { evaluate } from './book-calculation.ts';

/** 仅供服务端校验示范和生成凭据。多解题列出一种成立的写法。 */
function examples(plan: ReasoningPlan, writes: { at: string; text: string }[]): string[][] {
  switch (plan.task) {
    case 'relay': return plan.relay.targets.map(n => [String(n * plan.relay.factor)]);
    case 'pairs': return [plan.material.factors.map(n => String(n * plan.material.factor))];
    case 'fingers': return [[String(plan.fingers.target), String(plan.fingers.target * 9)]];
    case 'intervals': {
      const { trees, gap } = plan.material;
      return [[String(gap), String(trees - 1), String(gap * (trees - 1)), plan.material.words.unit]];
    }
    case 'pose': {
      const { rows, cols, newRows } = plan.poster;
      // 问句由题稿示范，换一种问法不改变讲解用的总张数和每行张数。
      return plan.groups.map(([question], i) =>
        [writes.find(w => w.at === question)?.text.trim() ?? '', String(i ? rows * cols / newRows : rows * cols)]);
    }
    case 'compare': {
      const { each, students, more } = plan.material, total = each * students;
      return [[each + '×' + students + '=' + total, total + '+' + more + '=' + (total + more), String(total), String(total + more)]];
    }
    case 'price': {
      const { price, cups } = plan.material, total = price * cups;
      return [[price + '×' + (cups - 1) + '+' + price + '=' + total, String(total)]];
    }
    case 'patterns': return plan.material.sides.map(n => {
      const square = n * n;
      return [n + '×' + n + '=' + square, (n - 1) ** 2 + '+' + (2 * n - 1) + '=' + square];
    });
    case 'transfer': {
      const { seats, cabins, perCar } = plan.material, total = seats * cabins;
      return [[seats + '×' + cabins + '=' + total, total + '÷' + perCar + '=' + total / perCar, String(total), String(total / perCar)]];
    }
  }
}

export function reasoningAnswers(plan: ReasoningPlan, writes: { at: string; text: string }[]) {
  const samples = examples(plan, writes).flat(), ids = plan.groups.flat(), printed = printedCells(plan);
  if (samples.length !== ids.length || samples.some(s => !s) || printed.length !== writes.length ||
      printed.some(id => writes.find(w => w.at === id)?.text !== samples[ids.indexOf(id)])) return;
  return new Map(ids.map((id, i) => [plan.page + '.' + id, samples[i]]));
}

const compact = (s: string) => s.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replaceAll('/', '÷').replaceAll('−', '-');

// 可以分组算或直接连加。每一项都要对应整份，不能只核对最终的和。
function amounts(expr: string, each: number) {
  if (!/[+×]/.test(expr)) return false;
  return expr.split('+').every(term => {
    if (!/^[1-9]\d?(?:×[1-9]\d?){0,2}$/.test(term)) return false;
    const factors = term.split('×').map(Number);
    return factors.some(n => n % each === 0) && !(factors.length > 1 && factors.includes(1) && !expr.includes('+'));
  });
}

function equation(value: string, result: number, unit: string, models: (s: string) => boolean, subtraction: boolean): PaperVerdict {
  const parts = value.split('=');
  if (parts.length < 2 || parts.length > 6) return 'equation';
  const end = /^(\d+)(?:\(([\p{L}]+)\)|([\p{L}]+))?$/u.exec(parts.pop()!);
  if (!end) return 'equation';
  const values = parts.map(part => evaluate(part, subtraction));
  if (values.includes(undefined)) return 'equation';
  if (values.some(n => String(n) !== end[1])) return 'calculation';
  if (values[0] !== result || !models(parts[0])) return 'equation';
  const supplied = end[2] ?? end[3];
  return supplied && !unit.split('|').includes(supplied) ? 'unit' : 'correct';
}

export type RowResult = {
  verdict: PaperVerdict; corrections?: string[];
  unit?: string; value?: string; handwrittenUnit?: boolean; reason?: string;
};

/** 按原题位置核对算式和答数。undefined 是没交的格，区别于交了但没看清的 ?。 */
export function rowChecks(cells: string[], raw: (string | undefined)[]) {
  const values = raw.map(s => s === undefined ? '' : compact(s));
  const verdicts: PaperVerdict[] = values.map(v => !v || v === '?' ? 'unclear' : 'correct');
  const expect = (i: number, expected: number, wrong: PaperVerdict = 'answer') => {
    if (verdicts[i] === 'correct' && values[i] !== String(expected)) verdicts[i] = wrong;
  };
  const formula = (i: number, total: number, unit: string, accepts: (expr: string) => boolean, subtraction = false) => {
    if (verdicts[i] === 'correct') verdicts[i] = equation(values[i], total, unit, accepts, subtraction);
  };
  const finish = (): RowResult => {
    if (raw.length !== cells.length || !raw.some(s => s !== undefined)) return { verdict: 'unclear' };
    const corrections = cells.filter((_, i) => raw[i] !== undefined && verdicts[i] !== 'correct');
    return corrections.length ? { verdict: verdicts[cells.indexOf(corrections[0])], corrections } : { verdict: 'correct' };
  };
  return { values, verdicts, expect, formula, finish };
}

export function checkReasoning(plan: ReasoningPlan, index: number, cells: string[], raw: (string | undefined)[]): RowResult {
  const { values, verdicts, expect, formula, finish } = rowChecks(cells, raw);
  switch (plan.task) {
    case 'fingers':
      expect(0, plan.fingers.target, 'retry');
      expect(1, plan.fingers.target * 9, 'retry');
      break;
    case 'intervals': {
      const { trees, gap } = plan.material, spaces = trees - 1;
      const reversed = values[0] === String(spaces) || values[1] === String(gap);
      expect(0, reversed ? spaces : gap, 'retry');
      expect(1, reversed ? gap : spaces, 'retry');
      expect(2, spaces * gap, 'retry');
      const { unit } = plan.material.words;
      if (verdicts[3] === 'correct' && ![unit, unit === '米' ? 'm' : 'cm'].includes(values[3])) verdicts[3] = 'unit';
      break;
    }
    case 'compare': {
      const { each, students, more } = plan.material, total = each * students;
      formula(0, total, plan.material.words.unit, s => amounts(s, each));
      const sources = [total, each + '×' + students, students + '×' + each];
      const sums = sources.flatMap(n => [n + '+' + more, more + '+' + n]);
      for (const [n, k] of [[each, students], [students, each]]) {
        if (k === more) sums.push(k + '×' + (n + 1), (n + 1) + '×' + k, k + '×(' + n + '+1)', '(' + n + '+1)×' + k);
      }
      formula(1, total + more, plan.material.words.unit, s => sums.includes(s));
      expect(2, total); expect(3, total + more);
      break;
    }
    case 'price': {
      const { price, cups } = plan.material, total = price * cups;
      formula(0, total, plan.material.words.unit, s => amounts(s, price) ||
        (s.startsWith(price + '×(') || s.endsWith(')×' + price)) && /^(?:\d×)?\(\d\+\d\)(?:×\d)?$/.test(s));
      expect(1, total);
      break;
    }
    case 'patterns': {
      const n = plan.material.sides[index];
      formula(0, n * n, plan.material.words.units.join('|'), s => s === n + '×' + n);
      // 可以一圈圈添，也可以按一行一行、黑白两色分开加。
      formula(1, n * n, plan.material.words.units.join('|'), s => s.includes('+') && !/[×÷]/.test(s));
      break;
    }
    case 'transfer': {
      const { seats, cabins, perCar } = plan.material, total = seats * cabins;
      formula(0, total, plan.material.words.unit, s => amounts(s, seats));
      const byCabin = seats + '÷' + perCar;
      const models = [total + '÷' + perCar, byCabin + '×' + cabins, '(' + byCabin + ')×' + cabins, cabins + '×(' + byCabin + ')'];
      for (const expr of [seats + '×' + cabins, cabins + '×' + seats])
        models.push(expr + '÷' + perCar, '(' + expr + ')÷' + perCar);
      if (!(seats % perCar)) {
        const n = seats / perCar;
        models.push(n + '×' + cabins, cabins + '×' + n, Array(cabins).fill(n).join('+'));
      }
      formula(1, total / perCar, plan.material.words.vehicleUnit, s => models.includes(s));
      expect(2, total); expect(3, total / perCar);
      break;
    }
    default: return { verdict: 'unclear' };
  }
  return finish();
}
