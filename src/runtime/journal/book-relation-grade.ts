/**
 * 家庭服务按价签、份数和实物图核对数量关系。识图只抄固定格，另交的提问须独立列式。
 * 一幅图两道除法可以换位，但不能拼接不同次的答案。只提问题的横线不应凭印刷得数过关。
 */
import { relationShop } from '../../schema/book-shop.ts';
import { checkShop, shopProblem, shopValues } from './book-shop-grade.ts';
import type { RelationPlan } from '../../schema/book-activity.ts';
import { comparePacks, type RelationModel } from '../../schema/book-relations.ts';
import { num } from '../../schema/book-lesson-story.ts';
import { questionUnit } from '../../schema/book-squares.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { questionNumbers, type OpenProblem } from './book-open-grade.ts';
import { evaluate, rowChecks, type RowResult } from './book-reasoning-grade.ts';

const money = ['元', '块钱', '块'];
const equation = (a: number, op: '×' | '÷', b: number) => {
  const expression = a + op + b, value = String(op === '×' ? a * b : a / b);
  return [expression + '=' + value, value];
};

// 用原题中的条件生成校稿、凭据所需的示例。自拟问题和仿写除法另按题意核对。
function samples(plan: RelationPlan): string[] {
  const m = plan.model;
  switch (m.kind) {
    case 'compare': {
      const { totals, best } = comparePacks(m.packs, m.buy);
      return [...totals, m.packs[best][0]].map(String);
    }
    case 'ask': {
      const unit = m.unit;
      return ['一' + unit + m.item + '多少钱', '买' + num(m.more) + unit + '这样的' + m.item + '要多少钱'];
    }
    case 'shop': return shopValues(relationShop(m), plan, true);
    case 'divide': {
      const { total, parts } = m;
      return [parts, total / parts].flatMap(n => [
        ...(m.mode === 'price' ? [String(total), String(n)] : []), ...equation(total, '÷', n),
      ]);
    }
    case 'rules': return [...m.expressions.map(expr => String(evaluate(expr))), ...m.examples.flatMap(n => [n + '÷' + n + '=1', n + '÷1=' + n])];
    case 'family': {
      const { each, groups } = m, total = each * groups;
      return [each, groups, total, total, each, groups, total, groups, each].map(String);
    }
    case 'split': return [String(m.total), '÷', String(m.parts), String(m.total / m.parts), m.units[0]];
    case 'contrast': case 'reflection': case 'brushes': case 'draw': return [];
  }
}

export function relationAnswers(plan: RelationPlan, writes: { at: string; text: string }[]): string[] | undefined {
  const expected = samples(plan), ids = plan.groups.flat(), printed = printedCells(plan);
  if (ids.length !== expected.length || expected.includes('undefined') || writes.length !== printed.length) return;
  const demo = new Map(writes.map(w => [w.at, w.text]));
  for (const id of printed) {
    const value = demo.get(id), target = expected[ids.indexOf(id)];
    if (value !== target && !(plan.model.kind === 'shop' && value === target + relationShop(plan.model).money[0])) return;
  }
  return expected;
}

const correct = (): RowResult => ({ verdict: 'correct' });
const clean = (s: string) => s.normalize('NFKC').replace(/\s/g, '').replaceAll('/', '÷').replace(/[xX*]/g, '×');

function checkFamily(cells: string[], values: (string | undefined)[], expected: string[]): RowResult {
  const swapped = cells.length === 3 ? [expected[1], expected[0], expected[2]] : [...expected.slice(3), ...expected.slice(0, 3)];
  const misses = [expected, swapped].map(option => cells.filter((_, i) => values[i] !== undefined && values[i] !== option[i]));
  // 两道除法写成同一道时保留第一道，指向第二道订正，先写哪种分法都一样。
  const [corrections] = misses.sort((a, b) => a.length - b.length || cells.indexOf(b[0]) - cells.indexOf(a[0]));
  return corrections.length ? { verdict: 'retry', corrections } : correct();
}

function checkFixed(m: RelationModel, index: number, cell: string, value: string, expected: string): RowResult {
  const fail = (verdict: RowResult['verdict']): RowResult => ({ verdict, corrections: [cell] });
  if (m.kind === 'rules' && index >= m.expressions.length) {
    const match = /^([1-9]\d?)÷([1-9]\d?)=(\d+)$/.exec(value);
    if (!match || match[2] !== (index % 2 ? '1' : match[1])) return fail('equation');
    return match[3] === (index % 2 ? match[1] : '1') ? correct() : fail('calculation');
  }
  let units: string[] = [];
  if (m.kind === 'compare') units = index === m.packs.length ? m.units : money;
  if (m.kind === 'split' && index === 4) return m.units.includes(value) ? correct() : fail('unit');
  if (m.kind === 'divide') units = m.mode === 'price'
    ? (index === 1 || index >= 6 ? m.units : money)
    : (index < 2 ? m.groupUnits : m.units);
  if (expected.includes('=')) {
    const [model, result] = expected.split('=');
    const { formula, finish } = rowChecks([cell], [value]);
    const [a, b] = model.split('×');
    formula(0, +result, units.join('|'), expr => expr === model ||
      !!b && (expr === b + '×' + a || expr === Array(+b).fill(a).join('+')));
    return finish();
  }
  if (value === expected) return correct();
  const number = /^(\d+)(?:\(([\p{L}]+)\)|([\p{L}]+))$/u.exec(value);
  if (number?.[1] === expected) return units.includes(number[2] ?? number[3]) ? correct() : fail('unit');
  return fail('retry');
}

function askProblem({ item, unit: piece, total, count, more }: Extract<RelationModel, { kind: 'ask' }>): OpenProblem {
  const price = total / count, first = total + '÷' + count;
  const stem = total + '元正好买' + count + piece + '同样的' + item + '。请为这个算式提出问题：';
  return {
    format: 'question', stems: [stem + first, stem + price + '×' + more], units: [money],
    rules: '每个框内只补一个问题。允许同义提问和省略题干已有的商品名。必须问到给定算式求的价钱，第二问要说清买几' + piece + '。只写答案、算式或问数量都填retry。',
    matches(question, expr, unit, index) {
      const text = clean(question);
      const asked = questionUnit(text, [piece, '份']);
      if (!money.includes(unit) || !/多少|几|价钱|价格|单价/.test(text) || asked && (asked === piece || !money.includes(asked))) return false;
      const supplied = questionNumbers(text);
      if (index === 0) return !supplied(more) && expr === first &&
        (/每|[一1][只个块份]|单价|单个/.test(text) || text.includes('一' + piece) || text.includes('1' + piece));
      return supplied(more) && [price + '×' + more, more + '×' + price, first + '×' + more,
        '(' + first + ')×' + more, more + '×(' + first + ')'].includes(expr);
    },
  };
}

export function relationProblem(m: RelationModel, last: number) {
  return m.kind === 'ask' ? askProblem(m) : m.kind === 'shop' ? shopProblem(relationShop(m), last) : undefined;
}

export function checkRelation(m: RelationModel, index: number, cells: string[], values: (string | undefined)[], expected: string[], plan?: RelationPlan) {
  if (m.kind === 'shop') return checkShop(relationShop(m), index, cells, values, plan);
  if (m.kind === 'family') return checkFamily(cells, values, expected);
  return checkFixed(m, index, cells[0], clean(values[0]!), expected[0]);
}
