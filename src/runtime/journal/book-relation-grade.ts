/**
 * 家庭服务按价签、份数和实物图核对数量关系。识图只抄固定格，另交的提问须独立列式。
 * 一幅图两道除法可以换位，但不能拼接不同次的答案。只提问题的横线不应凭印刷得数过关。
 */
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
function samples(m: RelationModel): string[] {
  switch (m.kind) {
    case 'compare': {
      const { totals, best } = comparePacks(m.packs, m.buy);
      return [...totals, m.packs[best][0]].map(String);
    }
    case 'ask': {
      const unit = m.unit;
      return ['一' + unit + m.item + '多少钱', '买' + num(m.more) + unit + '这样的' + m.item + '要多少钱'];
    }
    case 'shop': {
      const [[, a], [, b]] = m.items;
      const second = m.equivalent ? [...equation(b, '×', m.second), String(b * m.second)] : equation(m.second, '÷', b);
      return [...equation(a, '×', m.first), ...second, m.equivalent ? '自拟乘法问题' : '自拟除法问题', '相应答数'];
    }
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
  const expected = samples(plan.model), ids = plan.groups.flat(), printed = printedCells(plan);
  if (ids.length !== expected.length || expected.includes('undefined') || writes.length !== printed.length) return;
  const demo = new Map(writes.map(w => [w.at, w.text]));
  for (const id of printed) {
    const value = demo.get(id), target = expected[ids.indexOf(id)];
    if (value !== target && !(plan.model.kind === 'shop' && value === target + '元')) return;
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
  if (m.kind === 'shop') units = !m.equivalent && index >= 2 ? m.units[m.items[1][0]] : money;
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

function shopProblem(m: Extract<RelationModel, { kind: 'shop' }>, index: number): OpenProblem {
  const { items, first, second, equivalent } = m;
  const [[a], [b, price]] = items;
  const units = items.map(([item]) => m.units[item]);
  const tags = items.map(([item, n], i) => item + '每' + units[i][0] + n + '元').join('，');
  const one = equivalent ? '一' + m.units[equivalent][0] + equivalent : '';
  const stem = tags + '。' + (equivalent
    ? second + units[1][0] + b + '的钱正好可以买' + one + '。另提一个用乘法解决的问题。'
    : '另提一个用除法解决的问题。');
  const prices = new Map(items);
  if (equivalent) prices.set(equivalent, second * price);
  // 两件商品可能都按「支」计数，别称和讲评仍须按所问商品选取。
  function itemIndex(question: string, expr: string, unit: string) {
    const pair = /^(\d+)÷(\d+)$/.exec(expr);
    if (!pair || !questionNumbers(question)(+pair[1])) return -1;
    return items.findIndex(([item, p], i) => question.includes(item) && p === +pair[2] &&
      !(item === b && +pair[1] === second) && units[i].includes(unit));
  }
  return {
    format: 'number', stems: [...Array(index).fill(''), stem], units: equivalent ? [money] : units,
    unitIndex: equivalent ? undefined : itemIndex,
    quantities: equivalent ? ['钱数'] : items.map(([item]) => item + '的数量'),
    rules: 'boxes依次为自拟问题和答数。只用题面价签和问题给出的条件，不采用其他手写答数。答数可省单位。' +
      (equivalent ? '不能重复买' + first + units[0][0] + a + '、买' + second + units[1][0] + b + '或求' + one + '价钱的问题。'
        : '不能重复用' + second + '元买' + b + '的问题。请按商品选择单位，' + items.map(([item], i) => item + '用' + units[i][0]).join('，') + '。'),
    matches(question, expr, unit) {
      if (!equivalent) return itemIndex(question, expr, unit) >= 0;
      const supplied = questionNumbers(question);
      const named = [...prices].filter(([name]) => question.includes(name));
      if (!named.length) return false;
      // 未知的单价可以从第二问现算。只接受原价签和件数，不能把 1+2×4 拆成 3×4。
      if (!money.includes(unit) || !/^[\d×()]+$/.test(expr)) return false;
      const factors = expr.replace(/[()]/g, '').split('×').map(Number);
      if (factors.length === 3 && named.some(([item]) => item === equivalent)) {
        return factors.some((n, i) => {
          const rest = factors.filter((_, j) => i !== j);
          return n > 1 && supplied(n) && rest.includes(price) && rest[0] * rest[1] === price * second;
        });
      }
      if (factors.length !== 2) return false;
      const [x, y] = factors;
      return named.some(([item, p]) => {
        const n = x === p ? y : y === p ? x : undefined;
        return !!n && supplied(n) && !(item === a && n === first || item === b && n === second || item === equivalent && n === 1);
      });
    },
  };
}

export function relationProblem(m: RelationModel, last: number) {
  return m.kind === 'ask' ? askProblem(m) : m.kind === 'shop' ? shopProblem(m, last) : undefined;
}

export function checkRelation(m: RelationModel, index: number, cells: string[], values: (string | undefined)[], expected: string[]) {
  if (m.kind === 'family') return checkFamily(cells, values, expected);
  return checkFixed(m, index, cells[0], clean(values[0]!), expected[0]);
}
