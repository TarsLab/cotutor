/**
 * 乘法单元的示范校对与独立批改。先从题面算出格值，再检查原稿写入位置。
 * 同一道题中，连加的方向、乘数和单位要对应。可以任选分法的题不拿示范当唯一答案。
 */
import type { TimesLessonPlan } from '../../schema/book-activity.ts';
import { multiplicationFact, num } from '../../schema/book-lesson-story.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { chainExpressions, familyExpressions, houseLabels, mixedExpressions, priceTags, rhymeRows, riverStones, signRows } from '../../schema/book-times-material.ts';
import { timesLayouts, type TimesTask } from '../../schema/book-times-tasks.ts';
import { operatorFor } from '../../schema/book-sharing-material.ts';
import type { BookInk } from '../../schema/index.ts';
import { questionNumbers, type OpenProblem } from './book-open-grade.ts';
import type { RowResult } from './book-reasoning-grade.ts';
import { evaluate, parseCalculation, type Calculation } from './book-calculation.ts';

const numbers = (n: number) => Array.from({ length: n }, (_, i) => i + 1);
const product = (a: number, b: number) => a + '×' + b + '=' + a * b;
const both = (a: number, b: number) => [product(a, b), product(b, a)];
const question = ['自拟问题', '相应答数'];
const counts = (n: number, skip: number) => numbers(n).slice(skip).map(i => n * i);
const calculate = (expr: string) => evaluate(expr.replaceAll('−', '-'), true)!;
const routes = [[0, 1, 6], [2, 5, 7], [3, 8, 10], [4, 9, 11]];

function facts(n: number) {
  // 第一行左式在二、四、五的口诀里已给出。最后一行两个乘数相同，只印了一式。
  return numbers(n).flatMap(i => {
    const value = i * n;
    const left = i === 1 && [2, 4, 5].includes(n) || i === 2 && n === 5;
    const printed = i === 1 && n !== 6 || i === 2 && n === 5;
    return [...(left ? [] : [value]), ...(i === n ? [] : [value]), ...(printed ? [] : [num(value)])];
  });
}

function expectedValues(task: TimesTask): (number | string)[] {
  switch (task) {
    case 'rides': return [4, 7, 2, '4+4+4=12'];
    case 'twenty': return ['2×20'];
    case 'rods': return [2, 2, 2, 2, 8, 2, 4, 8, 4, 4, 4, 12, product(4, 3), '3+3+3+3+3=15', product(3, 5)];
    case 'cherries': return [8, 3, product(3, 8)];
    case 'cake': return [3, 4, '4+4+4=12', product(4, 3)];
    case 'circles': return ['2+2+2=6', product(2, 3), '4+4+4+4+4=20', product(4, 5)];
    case 'houses': return [0, 1, 1, 2, 2, 3, 3, 3];
    case 'sumProduct': return [8 * 3, 8 * 3];
    case 'purple': return [6, 3, 3, 6];
    case 'split20': return [4, '5+5+5+5', 5, '4+4+4+4+4', '10+10=20'];
    case 'triangles': return [product(5, 3)];
    case 'repeated': return [8 * 5, 9 * 4, 15 * 3, 2 * 18];
    case 'change': return [7, 3];
    case 'fives': return [...counts(5, 1), ...facts(5)];
    case 'bananas': return [5, 4, 20, multiplicationFact(5, 4)];
    case 'fours': return [...counts(4, 1), ...facts(4)];
    case 'threes': return facts(3);
    case 'twos': return facts(2);
    case 'one': return [1, '一'];
    case 'facts': return [12, multiplicationFact(3, 4), 8, multiplicationFact(4, 2)];
    case 'objects': return [2, 3, 6, 3, 3, 9];
    case 'apples': return numbers(4).flatMap(n => [...(n === 1 ? [] : [n, '×', n]), n * n, multiplicationFact(n, n)]);
    case 'reverse': return [...both(2, 3), ...both(4, 5), ...both(1, 2)];
    case 'pencils': return [product(5, 2), product(5, 3)];
    case 'river': return routes.flat();
    case 'triples': return numbers(5).map(i => 3 * i);
    case 'shapes': return [6 / 3, 6 / 2, 4 * 2];
    case 'peaches': return [3, 4, '+', 1, 13];
    case 'columns': return [24, 4, 6];
    case 'sixes': return [...counts(6, 2), ...facts(6)];
    case 'sixFacts': return [3, 5, 4].flatMap(n => [num(n * 6), ...both(n, 6)]);
    case 'ants': return [3 * 6, 6 * 6];
    case 'mixed': return mixedExpressions.map(calculate);
    case 'trays': return [2, '×', 5, 10, '支', 6, '×', 3, 18, '本', 6, '×', 4, '−', 1, 23, '个'];
    case 'families': return familyExpressions.map(calculate);
    case 'compare': return [5 * 5 - 2, 6 * 4 - 2];
    case 'table': return numbers(6).flatMap(i => numbers(6).slice(i === 1 ? 2 : i === 2 ? 1 : 0).map(n => i * n));
    case 'signs': return signRows.map(operatorFor);
    case 'frogs': return [2, 3].flatMap(n => [n, 2 * n, 4 * n]);
    case 'stationery': return question;
    case 'paint': return [product(5, 4), 20, ...question];
    case 'tiles': return [product(6, 4), 24];
    case 'forest': return [product(4, 3), 12, product(4, 5), 20];
    case 'bouquets': return ['3+4=7', 7, product(6, 4), 24];
    case 'food': return ['5+4=9', 9, product(4, 3), 12, ...question];
    case 'sticks': return [product(4, 3), 12, product(6, 3), 18];
    case 'rhymes': return rhymeRows.flatMap((row, r) => row.flatMap((mask, c) => {
      const fact = multiplicationFact(r + 1, c + 1);
      if (mask === '_') return [fact];
      return mask.startsWith('_') ? [fact[0], fact.slice(2)] : [fact.slice(2)];
    }));
    case 'chains': return chainExpressions.map(calculate);
    case 'cars': return [product(5, 5), 25, '25+25=50', 50];
    case 'batteries': return ['4+6=10', 10, product(6, 4), 24];
    case 'cats': return [6, '×', 5, 30, '条'];
    default: return [];
  }
}

export function timesAnswers(plan: TimesLessonPlan, writes: { at: string; text: string }[]) {
  const expected = expectedValues(plan.task).map(String);
  const printed = printedCells(plan);
  if (expected.length !== plan.groups.flat().length || expected.includes('undefined')) return;
  const seen = new Set<string>();
  for (const { at, text } of writes) {
    const i = printed.indexOf(at);
    if (i < 0 || text !== expected[i]) return;
    seen.add(at);
  }
  if (seen.size !== printed.length) return;
  return expected;
}

const correct = (): RowResult => ({ verdict: 'correct' });
const fail = (cell: string, verdict: RowResult['verdict'] = 'retry'): RowResult => ({ verdict, corrections: [cell] });

export function checkTimesMove(plan: TimesLessonPlan, cells: string[], inks: (BookInk['ink'] | undefined)[], expected: string[]): RowResult {
  const { task } = plan;
  const choices = task === 'houses' ? houseLabels.length : task === 'river' ? riverStones.length : 17;
  const used = new Set<number>();
  for (const [i, ink] of inks.entries()) {
    if (!ink) continue;
    const n = decodeMatch(ink, choices);
    const value = String(task === 'triples' ? n + 1 : n);
    if (n < 0 || used.has(n) || !expected.includes(value)) return fail(cells[i]);
    used.add(n);
  }
  return correct();
}

const units: Partial<Record<TimesTask, string[]>> = {
  cherries: ['颗|个'], cake: ['块|个'], circles: ['个'], triangles: ['个'], pencils: ['支'],
  bananas: ['个|根'], ants: ['条'], compare: ['个|格'], paint: ['元|块|块钱'], tiles: ['块'],
  forest: ['画|笔'], bouquets: ['束', '朵'], food: ['元|块|块钱'], sticks: ['根'], cars: ['元|块|块钱'], batteries: ['节'],
};
const clean = (v: string) => v.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replaceAll('−', '-');
const repeated = (v: string) => /^(\d+)(?:\+\1)+(?:=\d+)?$/.test(v);
const commute = (expr: string) => expr.replace(/^(\d+)([+×])(\d+)$/, '$3$2$1');

// 木、林、森可分别按 4、8、12 画计，也可以把几个木合起来数。只凭和为二十不能通过。
function treeStrokes(term: Calculation): boolean {
  if (!term.op) return [4, 8, 12].includes(term.value);
  if (term.op === '+') return treeStrokes(term.left) && treeStrokes(term.right);
  if (term.op !== '×') return false;
  const trees = (n: Calculation): boolean => !n.op || n.op === '+' && trees(n.left) && trees(n.right);
  const wood = (n: Calculation) => !n.op && n.value === 4;
  return wood(term.left) && trees(term.right) || wood(term.right) && trees(term.left);
}

function equation(task: TimesTask, index: number, text: string, key: string): RowResult['verdict'] {
  if (task === 'split20' && index === 4) {
    // 前两行从 20 写起。最后一行既可以只写另一种分法，也可以仿照原书连写几个等式。
    const parts = text.split('=');
    const shown = ['5+5+5+5', '4+4+4+4+4', '5×4', '4×5'];
    if (!parts.some(s => /[+×-]/.test(s) && !shown.includes(s))) return 'equation';
    return parts.every(s => calculate(s) === 20) ? 'correct' : 'calculation';
  }
  const [expr, result, extra] = text.split('=');
  if (extra !== undefined) return 'equation';
  const formula = parseCalculation(expr, true);
  if (!formula) return 'equation';
  const actual = formula.value;
  if (result !== undefined && String(actual) !== result) return 'calculation';
  if (task === 'rides') return repeated(text) ? 'correct' : 'equation';
  const [canonical, target] = key.split('=');
  if (result === undefined && target !== undefined) return 'equation';
  if (expr === canonical || expr === commute(canonical)) return 'correct';
  if (task === 'cars' && index === 2 &&
      ['25×2', '2×25', '5×5×2', '2×5×5', '5×2×5', '10×5', '5×10', '5×5+5×5', '5×5+25', '25+5×5',
        Array(10).fill('5').join('+')].includes(expr)) return 'correct';
  if (task === 'forest') return formula.op && actual === +target && treeStrokes(formula) ? 'correct' : 'equation';
  if (canonical.includes('×') && repeated(expr) && actual === +target && task !== 'rods' && task !== 'cherries' && task !== 'circles' && task !== 'cake' && task !== 'triangles') {
    const [a, b] = canonical.split('×').map(Number);
    if (+expr.split('+')[0] === a || +expr.split('+')[0] === b) return 'correct';
  }
  return 'equation';
}

// 改写同一组中的一格时，逐格缩小剩余的合法排法。先填后面的数也可独立交卷。
function variants(task: TimesTask, index: number, key: string[]) {
  const rows = [key];
  const swap = (i: number, j: number) => {
    for (const row of rows.slice()) {
      const other = row.slice();
      [other[i], other[j]] = [other[j], other[i]];
      rows.push(other);
    }
  };
  switch (task) {
    case 'purple': rows.push(['3', '6', '6', '3']); break;
    case 'reverse': swap(0, 1); break;
    case 'sixFacts': swap(1, 2); break;
    case 'cake': rows.push(['4', '3', '3+3+3+3=12', key[3]]); break;
    case 'peaches': rows.push(['3', '5', '-', '2', '13']); swap(0, 1); break;
    case 'trays':
      if (index === 10) rows.push(['6', '×', '3', '+', '5', '23', '个']);
      swap(0, 2); break;
    case 'rods': if (!index) swap(5, 6); break;
    case 'columns': swap(1, 2); break;
    case 'cats': swap(0, 2); break;
    case 'objects': case 'bananas': swap(0, 1); break;
  }
  return rows;
}

export function checkTimes(plan: TimesLessonPlan, cells: string[], raw: (string | undefined)[], expected: string[]): RowResult {
  const { page, groups, task } = plan;
  const index = groups.flat().findIndex(id => page + '.' + id === cells[0]);
  if (index < 0) return { verdict: 'unavailable' };
  const row = groups.findIndex(g => g.some(id => page + '.' + id === cells[0]));
  const kinds = timesLayouts[task].rows.flat();
  let possible = variants(task, index, expected.map(clean));
  for (const [i, value] of raw.entries()) {
    if (value === undefined) continue;
    if (!value || value === '?') return fail(cells[i], 'unclear');
    const kind = kinds[index + i];
    let text = clean(value);
    if (kind === 'equation' || kind === 'digits') {
      const parts = /^([\d+×=()\-]+)(?:\((\p{L}+)\)|(\p{L}+))?$/u.exec(text);
      if (!parts) return fail(cells[i], kind === 'equation' ? 'equation' : 'retry');
      const unit = parts[2] ?? parts[3], allowed = units[task];
      if (unit && !allowed?.[Math.min(row, allowed.length - 1)].split('|').includes(unit)) return fail(cells[i], 'unit');
      text = parts[1];
    }
    let verdict: RowResult['verdict'] = kind === 'unit' ? 'unit' : 'retry';
    possible = possible.filter(values => {
      const key = values[i];
      if (text === key) return true;
      // 补积时也可简写阿拉伯数字。整句口诀和表中补乘数的空仍需按原题书写。
      if (kind === 'fact' && task !== 'rhymes' && /^\d{1,2}$/.test(text) && num(+text) === key) return true;
      if (kind === 'equation') {
        if (task === 'reverse' || task === 'sixFacts') {
          verdict = 'equation';
          return false;
        }
        verdict = equation(task, index + i, text, key);
        return verdict === 'correct';
      }
      return false;
    });
    if (!possible.length) return fail(cells[i], verdict);
  }
  return correct();
}

// 早餐可问几份的钱、差价、找零，或用给定的钱买几份。用量词把数量对应到商品。
const money = ['元', '块钱', '块'];
const portions = ['根', '张', '杯'];
const priceInText = /[\d一二两三四五六七八九十]+(?:元|块钱)/g;
// 先辨认付款额、找零与差价，再拆出实际购买的各项。只有加法能拆成多项花费。
function costs(text: string, expr: string, amount: (n: number) => boolean) {
  const root = parseCalculation(expr, true);
  if (!root?.op) return;
  const addends = (n: Calculation): Calculation[] => n.op === '+' ? [...addends(n.left), ...addends(n.right)] : [n];
  if (/找|剩/.test(text)) {
    let payment: Calculation = root;
    const spent: Calculation[] = [];
    while (payment.op === '-') {
      spent.push(...addends(payment.right));
      payment = payment.left;
    }
    if (!payment.op && amount(payment.value)) return spent;
    return;
  }
  if (/还差/.test(text)) {
    if (root.op === '-' && !root.right.op && amount(root.right.value)) return addends(root.left);
    return;
  }
  if (/比.+(?:多|少|贵|便宜)|相差|差多少/.test(text))
    return root.op === '-' ? [root.left, root.right] : undefined;
  return addends(root);
}

function breakfast(text: string, expr: string, unit: string) {
  const names = [/玉米/, /鸡蛋饼|蛋饼/, /小米粥|粥/];
  const items = priceTags.food.flatMap(([, price], i) => {
    if (!names[i].test(text)) return [];
    const count = text.match(new RegExp('([0-9一二两三四五六七八九十]+)' + portions[i]))?.[1];
    return [{ price, unit: portions[i], count: count && questionNumbers(count) }];
  });
  if (!items.length) return false;
  const amount = questionNumbers((text.match(priceInText) ?? []).join('，'));
  const divide = /^(\d+)÷(\d+)$/.exec(expr);
  if (divide) return items.length === 1 && items[0].unit === unit && amount(+divide[1]) && +divide[2] === items[0].price;
  if (!money.includes(unit)) return false;
  const supplied = questionNumbers(text.replace(priceInText, ''));
  const terms = costs(text, expr, amount);
  if (!terms) return false;
  const quantities = new Map<number, number>();
  for (const term of terms) {
    if (term.op && (term.op !== '×' || term.left.op || term.right.op)) return false;
    const a = term.op ? term.left.value : term.value, b = term.op ? term.right.value : undefined;
    const found = items.find(({ price, count }) => {
      if (!b) return a === price;
      const has = count || supplied;
      return a === price && has(b) || b === price && has(a);
    });
    if (!found) return false;
    const n = !b ? 1 : found.price === a ? b : a;
    quantities.set(found.price, (quantities.get(found.price) ?? 0) + n);
  }
  if (items.some(({ price, count }) => {
    const n = quantities.get(price);
    return !n || (count ? !count(n) : n > 1 && !supplied(n));
  })) return false;
  if (expr.includes('-')) return true;
  if (items.length === 1 && quantities.get(4) === 3) return false;
  if (items.length === 2 && quantities.get(5) === 1 && quantities.get(4) === 1) return false;
  return terms.length > 1 || expr.includes('×');
}

export function timesProblem(task: TimesTask, index: number): OpenProblem | undefined {
  if (task !== 'stationery' && task !== 'paint' && task !== 'food') return;
  const items = priceTags[task];
  const prices = items.map(([name, price]) => name + price + '元').join('，');
  const exclude = task === 'paint' ? '买4盒单价5元的水彩笔' : task === 'stationery' ? '买3个笔袋' : '买煮玉米和小米粥各一份，或买3杯小米粥';
  return {
    format: 'number', stems: [...Array(index).fill(''), prices + '。另提一个' + (task === 'food' ? '数学' : '用乘法解决的') + '问题并解答。'],
    units: task === 'food' ? [money, ...portions.map(u => [u])] : [money],
    quantities: task === 'food' ? ['钱数', ...items.map(([name]) => name + '的数量')] : ['钱数'],
    rules: 'boxes依次为自拟问题和答数。商品、数量和单价要与问题一致，答数可省单位。不能重复原题的' + exclude + '。',
    matches(question, expression, unit) {
      const text = question.normalize('NFKC').replace(/\s/g, '');
      if (task === 'food') return breakfast(text, expression, unit);
      if (!money.includes(unit)) return false;
      // 「买4盒5元一盒的水彩笔」中，4 不是另一张价签。去掉单价再找数量。
      const given = text.match(priceInText) ?? [];
      const supplied = questionNumbers(text.replace(priceInText, '').replace(/每盒|一盒的/g, ''));
      const tagged = questionNumbers(given.join('，'));
      const named = items.filter(([name, price]) => text.includes(name)
        && (!given.length && task !== 'paint' || tagged(price)));
      const pair = /^(\d+)×(\d+)$/.exec(expression);
      if (named.length !== 1 || !pair) return false;
      const [[item, price]] = named;
      const n = +pair[1] === price ? +pair[2] : +pair[2] === price ? +pair[1] : 0;
      return n > 0 && supplied(n) && !(item === '笔袋' && n === 3 || item === '水彩笔' && price === 5 && n === 4);
    },
  };
}
