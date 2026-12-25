/**
 * 乘法单元的示范校对与独立批改。先从题面算出格值，再检查原稿写入位置。
 * 同一道题中，连加的方向、乘数和单位要对应。可以任选分法的题不拿示范当唯一答案。
 */
import { valuesBySlot } from '../../schema/book-exercise-slots.ts';
import type { TimesLessonPlan } from '../../schema/book-activity.ts';
import { multiplicationFact, num } from '../../schema/book-lesson-story.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { printedCells } from '../../schema/book-reasoning.ts';
import { addition, familyExpressions, houseTarget, partCounts, primerRows, productOf as product, riverRoutes,
  sequence, sumOf, tableEntries, timesExpression, wordParts } from '../../schema/book-times-material.ts';
import type { TimesMaterial } from '../../schema/book-times-source.ts';
import { timesLayouts } from '../../schema/book-times-tasks.ts';
import { operatorFor } from '../../schema/book-arithmetic.ts';
import type { BookInk } from '../../schema/index.ts';
import { questionNumbers, type OpenProblem } from './book-open-grade.ts';
import type { RowResult } from './book-reasoning-grade.ts';
import { evaluate, parseCalculation, type Calculation } from './book-calculation.ts';

const both = (a: number, b: number) => [product(a, b), product(b, a)];
const question = ['自拟问题', '相应答数'];
const times = (a: number, b: number) => [product(a, b), a * b];
const plus = (a: number, b: number) => [a + '+' + b + '=' + (a + b), a + b];
const ending = (a: number, b: number) => multiplicationFact(a, b).slice(2).replace(/^得/, '');

function expectedValues({ task, material: m }: TimesLessonPlan, answers: string[]): (number | string)[] {
  switch (task) {
    case 'rides': return [m.rows[1][1], m.rows[2][1], m.rows[2][0], addition(...m.example)];
    case 'twenty': return [m.pair.join('×')];
    case 'rods': {
      const [[a, n], [b, k], p] = m.rows;
      return [...Array(n).fill(a), a * n, a, n, a * n, ...Array(k).fill(b), b * k, product(b, k), addition(...p), product(...p)];
    }
    case 'cherries': return [m.pair[1], m.pair[0], product(...m.pair)];
    case 'cake': return [m.pair[1], m.pair[0], addition(...m.pair), product(...m.pair)];
    case 'circles': return m.rows.flatMap(p => [addition(...p), product(...p)]);
    case 'houses': return m.cards.map((_, i) => houseTarget(m, i));
    case 'sumProduct': return [m.pair[0] * m.pair[1], m.pair[0] * m.pair[1]];
    case 'purple': return [...m.pair, m.pair[1], m.pair[0]];
    case 'split20': return m.sizes.flatMap((a, i) => {
      const n = m.total / a;
      return i < 2 ? [n, sumOf(a, n)] : [addition(a, n)];
    });
    case 'triangles': return [product(m.cols, m.rows)];
    case 'repeated': return m.rows.map(([a, b]) => a * b);
    case 'change': return [m.rows[0][1] + 1, m.rows[1][1] - 1];
    case 'twos': case 'threes': case 'fours': case 'fives': case 'sixes':
      return [...m.counts.filter(n => n > 1).map(n => n * m.factor), ...primerRows(m).flatMap(({ g, n }) =>
        timesLayouts[task].rows[g].map(kind => kind === 'fact' ? ending(n, m.factor) : n * m.factor))];
    case 'one': return [m.factor * m.factor, ending(m.factor, m.factor)];
    case 'bananas': return [...m.pair, m.pair[0] * m.pair[1], multiplicationFact(...m.pair)];
    case 'facts': return m.rows.flatMap(([a, b]) => [a * b, multiplicationFact(a, b)]);
    case 'objects': return m.rows.flatMap(([a, b]) => [a, b, a * b]);
    case 'apples': return m.sides.slice(0, -1).flatMap((n, i) => [...(i ? [n, '×', n] : []), n * n, multiplicationFact(n, n)]);
    case 'reverse': return m.rows.flatMap(p => both(...p));
    case 'pencils': return m.rows.map(p => product(...p));
    case 'river': return riverRoutes(m).flat();
    case 'triples': return sequence(timesLayouts.triples.rows.length).map(i => m.each * i);
    case 'shapes': return [m.sum / m.addends, m.product / (m.sum / m.addends), m.squares * m.triangles];
    case 'peaches': return [m.each, m.full, '+', m.extra, m.each * m.full + m.extra];
    case 'columns': return [m.pair[0] * (m.pair[1] + 1), m.pair[0], m.pair[1] + 1];
    case 'sixFacts': return m.rows.flatMap(([a, b]) => [ending(a, b), ...both(Math.min(a, b), Math.max(a, b))]);
    case 'ants': return m.counts.map(n => m.legs * n);
    case 'mixed': case 'chains': return m.expressions.map(s => timesExpression(s).result);
    case 'trays': return m.rows.flatMap(([a, b], i) =>
      [a, '×', b, ...(i === 2 ? ['−', m.missing, a * b - m.missing] : [a * b]), answers[i]]);
    case 'families': return familyExpressions(m).map(s => timesExpression(s).result);
    case 'compare': return m.rows.map(([a, b, c]) => a * b - c);
    case 'table': return tableEntries(m).flatMap(([r, c]) => c ? [r * c] : []);
    case 'signs': return m.rows.map(operatorFor);
    case 'frogs': return m.counts.flatMap(n => partCounts(m, n));
    case 'stationery': return question;
    case 'paint': return [...times(m.items[m.buy[0]][1], m.buy[1]), ...question];
    case 'tiles': return times(...m.pair);
    case 'forest': return m.words.flatMap((_, i) => times(m.strokes, wordParts(m, i).length));
    case 'bouquets': return [...plus(m.flowers[0][1], m.flowers[1][1]), ...times(m.each, m.flowers[1][1])];
    case 'food': return [...plus(m.items[m.mix[0]][1], m.items[m.mix[1]][1]), ...times(m.items[m.buy[0]][1], m.buy[1]), ...question];
    case 'sticks': return [m.first, m.last].flatMap(n => times(n, 3));
    case 'rhymes': return m.masks.flatMap((row, r) => row.flatMap((mask, c) => {
      const fact = multiplicationFact(r + 1, c + 1);
      if (mask === '_') return [fact];
      return mask.startsWith('_') ? [fact[0], fact.slice(2)] : [fact.slice(2)];
    }));
    case 'cars': return [...times(m.price, m.perSet), addition(m.price * m.perSet, m.sets), m.price * m.perSet * m.sets];
    case 'batteries': return [...plus(...m.packs), ...times(m.packs[1], m.boards)];
    case 'cats': return [m.each, '×', m.count, m.each * m.count, answers[0]];
    default: return [];
  }
}

export function timesAnswers(plan: TimesLessonPlan, writes: { at: string; text: string }[], answerUnits: string[] = []) {
  const values = expectedValues(plan, answerUnits).map(String);
  const expected = timesLayouts[plan.task].list ? valuesBySlot(plan, values) : values;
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
  const { task, material: m } = plan;
  const choices = task === 'houses' ? m.labels.length : task === 'river' ? m.stones.length : task === 'triples' ? m.dots : 0;
  if (!choices) return { verdict: 'unavailable' };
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

const clean = (v: string) => v.normalize('NFKC').replace(/\s/g, '').replace(/[xX*]/g, '×').replaceAll('−', '-');
const repeated = (v: string) => /^(\d+)(?:\+\1)+(?:=\d+)?$/.test(v);
const commute = (expr: string) => expr.replace(/^(\d+)([+×])(\d+)$/, '$3$2$1');

// 合体字允许按整字和部件组合。仅仅凑到相同的笔画总数不能通过。
function treeStrokes(term: Calculation, m: TimesMaterial['forest']): boolean {
  if (!term.op) return term.value === m.strokes || m.words.some(([, parts]) => term.value === m.strokes * parts.length);
  if (term.op === '+') return treeStrokes(term.left, m) && treeStrokes(term.right, m);
  if (term.op !== '×') return false;
  const trees = (n: Calculation): boolean => !n.op || n.op === '+' && trees(n.left) && trees(n.right);
  const wood = (n: Calculation) => !n.op && n.value === m.strokes;
  return wood(term.left) && trees(term.right) || wood(term.right) && trees(term.left);
}

function totalCost({ perSet, price, sets }: TimesMaterial['cars'], expr: string) {
  const cost = perSet * price;
  const pairs = [[price * sets, perSet], [perSet * sets, price], [cost, sets]];
  if (pairs.some(([a, b]) => expr === a + '×' + b || expr === b + '×' + a)) return true;
  if (expr.split('×').sort().join() === [price, perSet, sets].sort().join()) return true;
  const parts = expr.split('+');
  return expr === sumOf(price, perSet * sets) || parts.length === sets && parts.every(s =>
    s === String(cost) || s === price + '×' + perSet || s === perSet + '×' + price);
}

function equation({ task, material: m }: TimesLessonPlan, index: number, text: string, key: string): RowResult['verdict'] {
  if (task === 'split20' && index === 4) {
    const parts = text.split('=');
    const shown = m.sizes.slice(0, 2).flatMap(a => [sumOf(a, m.total / a), a + '×' + m.total / a]);
    if (!parts.some(s => /[+×-]/.test(s) && !shown.includes(s))) return 'equation';
    return parts.every(s => evaluate(s, true) === m.total) ? 'correct' : 'calculation';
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
  if (task === 'cars' && index === 2 && totalCost(m, expr)) return 'correct';
  if (task === 'forest') return formula.op && actual === +target && treeStrokes(formula, m) ? 'correct' : 'equation';
  if (canonical.includes('×') && repeated(expr) && actual === +target && task !== 'rods' && task !== 'cherries' && task !== 'circles' && task !== 'cake' && task !== 'triangles') {
    const [a, b] = canonical.split('×').map(Number);
    if (+expr.split('+')[0] === a || +expr.split('+')[0] === b) return 'correct';
  }
  return 'equation';
}

// 改写同一组中的一格时，逐格缩小剩余的合法排法。先填后面的数也可独立交卷。
function variants({ task, material: m }: TimesLessonPlan, index: number, key: string[]) {
  const rows = [key];
  const swap = (i: number, j: number) => {
    for (const row of rows.slice()) {
      const other = row.slice();
      [other[i], other[j]] = [other[j], other[i]];
      rows.push(other);
    }
  };
  switch (task) {
    case 'purple': rows.push([key[1], key[0], key[3], key[2]]); break;
    case 'reverse': swap(0, 1); break;
    case 'sixFacts': swap(1, 2); break;
    case 'cake': rows.push([key[1], key[0], addition(m.pair[1], m.pair[0]), key[3]]); break;
    case 'peaches': rows.push([key[0], String(m.full + 1), '-', String(m.each - m.extra), key[4]]); swap(0, 1); break;
    case 'trays':
      if (key.length === 7) rows.push([key[0], '×', String(+key[2] - 1), '+', String(+key[0] - m.missing), key[5], key[6]]);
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
  const { single, rows } = timesLayouts[task];
  const kinds = rows.flat();
  let possible = variants(plan, index, expected.map(clean));
  for (const [i, value] of raw.entries()) {
    if (value === undefined) continue;
    if (!value || value === '?') return fail(cells[i], 'unclear');
    const kind = single ?? kinds[index + i];
    let text = clean(value);
    if (kind === 'equation' || kind === 'digits') {
      const parts = /^([\d+×=()\-]+)(?:\((\p{L}+)\)|(\p{L}+))?$/u.exec(text);
      if (!parts) return fail(cells[i], kind === 'equation' ? 'equation' : 'retry');
      const unit = parts[2] ?? parts[3], allowed = 'units' in plan.material ? plan.material.units : undefined;
      if (unit && !allowed?.[Math.min(row, allowed.length - 1)].includes(unit)) return fail(cells[i], 'unit');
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
        verdict = equation(plan, index + i, text, key);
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

function breakfast(m: TimesMaterial['food'], text: string, expr: string, unit: string) {
  const items = m.items.flatMap(([name, price, measure], i) => {
    if (![name, ...m.aliases[i]].some(label => text.includes(label))) return [];
    const count = text.match(new RegExp('([0-9一二两三四五六七八九十]+)' + measure))?.[1];
    return [{ price, unit: measure, count: count && questionNumbers(count) }];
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
  if (items.length === 1 && quantities.get(m.items[m.buy[0]][1]) === m.buy[1]) return false;
  if (items.length === 2 && m.mix.every(i => quantities.get(m.items[i][1]) === 1)) return false;
  return terms.length > 1 || expr.includes('×');
}

export function timesProblem({ task, material: m }: TimesLessonPlan, index: number): OpenProblem | undefined {
  if (task !== 'stationery' && task !== 'paint' && task !== 'food') return;
  const { items, buy: [indexBought, bought] } = m;
  const prices = items.map(([name, price]) => name + price + '元').join('，');
  const [name, price, measure] = items[indexBought];
  const exclude = (task === 'food' ? '买' + m.mix.map(i => items[i][0]).join('和') + '各一份，或' : '') +
    '买' + bought + measure + (task === 'paint' ? '单价' + price + '元的' : '') + name;
  return {
    format: 'number', stems: [...Array(index).fill(''), prices + '。另提一个' + (task === 'food' ? '数学' : '用乘法解决的') + '问题并解答。'],
    units: task === 'food' ? [money, ...items.map(([, , u]) => [u])] : [money],
    quantities: task === 'food' ? ['钱数', ...items.map(([name]) => name + '的数量')] : ['钱数'],
    rules: 'boxes依次为自拟问题和答数。商品、数量和单价要与问题一致，答数可省单位。不能重复原题的' + exclude + '。',
    matches(question, expression, unit) {
      const text = question.normalize('NFKC').replace(/\s/g, '');
      if (task === 'food') return breakfast(m, text, expression, unit);
      if (!money.includes(unit)) return false;
      // 「买4盒5元一盒的水彩笔」中，4 不是另一张价签。去掉单价再找数量。
      const given = text.match(priceInText) ?? [];
      const supplied = questionNumbers(items.reduce((s, [, , u]) => s.replaceAll('每' + u, '').replaceAll('一' + u + '的', ''), text.replace(priceInText, '')));
      const tagged = questionNumbers(given.join('，'));
      const named = items.filter(([name, price]) => text.includes(name)
        && (!given.length && task !== 'paint' || tagged(price)));
      const pair = /^(\d+)×(\d+)$/.exec(expression);
      if (named.length !== 1 || !pair) return false;
      const [[, price]] = named;
      const n = +pair[1] === price ? +pair[2] : +pair[2] === price ? +pair[1] : 0;
      return n > 0 && supplied(n) && !(named[0] === items[indexBought] && n === bought);
    },
  };
}
