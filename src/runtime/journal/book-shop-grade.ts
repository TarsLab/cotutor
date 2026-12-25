/**
 * 购物题的固定格按本问的条件核对，自拟问题按全部价签和已问条件核对。
 * 识图给出的等值算式可能换了商品、件数或单价，不能只验得数。
 */
import { orderValues } from '../../schema/book-exercise-slots.ts';
import { exchangeCost, shopWork } from '../../schema/book-shop.ts';
import type { ShopSheet, ShopQuestion } from '../../schema/book-shop-source.ts';
import { parseCalculation, type Calculation } from './book-calculation.ts';
import { questionNumbers, type OpenProblem } from './book-open-grade.ts';
import { rowChecks, type RowResult } from './book-reasoning-grade.ts';

type Slots = { fields: number[][] };
type Tag = ShopSheet['items'][number];
type Pose = Extract<ShopQuestion, { kind: 'pose' }>;

function answers(m: ShopSheet, p?: Slots) {
  const rows = m.questions.flatMap(q => {
    if (q.kind === 'pose') return [];
    const work = shopWork(m, q);
    const answer = { work, equation: false, text: String(work.value) };
    return q.form === 'answer' ? [answer] : [{ ...answer, equation: true, text: work.expression }, answer];
  });
  // 开放题在末组，不参与转写。只将前面的固定格按原笔顺序换位。
  return p ? orderValues(p.fields.flat().slice(0, rows.length), rows) : rows;
}

export function shopValues(m: ShopSheet, p: Slots, relation = false) {
  const values = answers(m, p).map(a => a.text);
  const pose = m.questions.at(-1);
  if (pose?.kind === 'pose') {
    const method = pose.operation === 'multiply' ? '乘法' : pose.operation === 'divide' ? '除法' : '';
    values.push('自拟' + (relation ? method : '') + '问题', '相应答数');
  }
  return values;
}

export function checkShop(m: ShopSheet, slot: number, cells: string[], raw: (string | undefined)[], p?: Slots): RowResult {
  const targets = answers(m, p);
  const { values, verdicts, formula, finish } = rowChecks(cells, raw);
  for (const [i, s] of values.entries()) {
    const target = targets[slot + i];
    if (!target) return { verdict: 'unavailable' };
    if (verdicts[i] !== 'correct') continue;
    const { value, left, op, right, units } = target.work;
    if (target.equation) {
      formula(i, value, units.join('|'), expr => expr === left + op + right ||
        op !== '÷' && expr === right + op + left ||
        op === '×' && right > 1 && expr === Array(right).fill(left).join('+'));
    } else {
      const number = /^(\d+)(?:\((\p{L}+)\)|(\p{L}+))?$/u.exec(s);
      const unit = number?.[2] ?? number?.[3];
      if (number?.[1] !== target.text) verdicts[i] = 'retry';
      else if (unit && !units.includes(unit)) verdicts[i] = 'unit';
    }
  }
  return finish();
}

const numbers = '[0-9一二两三四五六七八九十]+';
const compact = (text: string) => text.normalize('NFKC').replace(/\s/g, '');
// 旧版商品名可含括号等符号，按字面匹配。较长的词先取，避免一张价签命中两次。
const alternatives = (words: string[]) => [...new Set(words)].sort((a, b) => b.length - a.length)
  .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');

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

// 按名称和别称匹配，先取长词，避免「铅笔」和「自动铅笔」同时命中。
// 同名的价签必须说明单价。件数跟随商品，不能把另一种商品的数量借来用。
function mentioned(items: Tag[], text: string, priceInText: RegExp, budget?: number) {
  const labels = items.map(t => [t.name, ...t.aliases ?? []]);
  const hits = [...text.matchAll(new RegExp(alternatives(labels.flat()), 'gu'))];
  return hits.map((hit, i) => {
    const before = text.slice(i ? hits[i - 1].index + hits[i - 1][0].length : 0, hit.index);
    const prices = ((hits.length === 1 ? text : before).match(priceInText) ?? [])
      .filter(s => budget === undefined || !questionNumbers(s)(budget));
    const tagged = questionNumbers(prices.join('，'));
    const candidates = items.filter((_, j) => labels[j].includes(hit[0]));
    const matches = candidates.length === 1 ? candidates : candidates.filter(t => tagged(t.price));
    if (matches.length !== 1) return;
    const tag = matches[0];
    if (budget !== undefined && prices.some(s => !questionNumbers(s)(tag.price))) return;
    // 单件商品的数量可以在品名前后。「5元一盒」和「一盒水彩笔5元，买两盒」
    // 都用一盒说明单价。多种商品仍只从各自前面的短语取数。
    const piece = '(?:' + alternatives(tag.units) + ')';
    const part = (hits.length === 1 ? text : before)
      .replace(new RegExp(priceInText.source + '(?:[一1]' + piece + '的?)?', 'gu'), '，');
    const [first, second] = part.matchAll(new RegExp('(' + numbers + ')' + piece, 'gu'));
    const count = second && hits.length === 1 && tagged(tag.price) && /^[一1]$/.test(first[1])
      ? second[1] : first?.[1];
    return { tag, count: count && questionNumbers(count) };
  });
}

function alreadyBought(m: ShopSheet, pose: Pose, tag: Tag, n: number) {
  return !!pose.exclude?.some(p => m.items[p.item] === tag && p.count === n) ||
    m.questions.some(q => q.kind === 'cost' && m.items[q.item] === tag && q.count === n);
}

function matchesCost(m: ShopSheet, pose: Pose, tags: Tag[], text: string, expr: string, priceInText: RegExp) {
  const given = text.match(priceInText) ?? [];
  const named = mentioned(tags, text, priceInText);
  if (!named.length || named.some(t => !t)) return false;
  const items = named.flatMap(t => t ? [t] : []);
  const amount = questionNumbers(given.join('，'));
  const supplied = questionNumbers(text.replace(priceInText, '').replace(/一\p{Script=Han}的/gu, ''));
  const exchange = exchangeCost(m);
  if (items.length === 1 && /^[\d×()]+$/.test(expr)) {
    const [{ tag, count }] = items;
    if (given.length && !amount(tag.price) || /找|还差|剩|相差|便宜|贵多少/.test(text)) return false;
    const factors = expr.replace(/[()]/g, '').split('×').map(Number);
    const valid = (n: number) => n > 0 && (count || supplied)(n) && !alreadyBought(m, pose, tag, n) &&
      !(tag.name === exchange?.equivalent?.name && n === 1);
    if (factors.length === 2) {
      const [a, b] = factors;
      return a === tag.price && valid(b) || b === tag.price && valid(a);
    }
    // 问号价签可用原条件展开，不能换成另一对积相同的乘数。
    if (exchange && tag.name === exchange.equivalent?.name && factors.length === 3) {
      return factors.some((n, i) => {
        const rest = factors.filter((_, j) => i !== j);
        return valid(n) && rest.includes(exchange.count) && rest[0] * rest[1] === tag.price;
      });
    }
    return false;
  }
  if (pose.operation !== 'any') return false;
  const terms = costs(text, expr, amount);
  if (!terms || terms.length !== items.length) return false;
  const remaining = items.slice();
  const purchases = new Map<Tag, number>();
  for (const term of terms) {
    if (term.op && (term.op !== '×' || term.left.op || term.right.op)) return false;
    const a = term.op ? term.left.value : term.value, b = term.op ? term.right.value : undefined;
    const i = remaining.findIndex(({ tag, count }) => {
      if (b === undefined) return a === tag.price && (!count || count(1));
      const has = count || supplied;
      return a === tag.price && has(b) || b === tag.price && has(a);
    });
    if (i < 0) return false;
    const [{ tag }] = remaining.splice(i, 1);
    purchases.set(tag, (purchases.get(tag) ?? 0) + (b === undefined ? 1 : tag.price === a ? b : a));
  }
  if (expr.includes('-')) return true;
  if (purchases.size === 1) return !alreadyBought(m, pose, items[0].tag, purchases.get(items[0].tag)!);
  return purchases.size !== 2 || !m.questions.some(q => q.kind === 'mix' && q.items.every(i => purchases.get(m.items[i]) === 1));
}

export function shopProblem(m: ShopSheet, index: number): OpenProblem | undefined {
  const pose = m.questions.at(-1);
  if (pose?.kind !== 'pose') return;
  const tags = m.items.slice(), exchange = exchangeCost(m);
  const { money } = m;
  // 「块」既能指钱也能指橡皮。读付款额时跳过与件数混用的别称。
  const currency = money.filter((u, i) => !i || !tags.some(t => t.units.includes(u)));
  const priceInText = new RegExp(numbers + '(?:' + alternatives(currency) + ')', 'gu');
  const asksCost = new RegExp('(?:几|多少)(?:钱|' + alternatives(money) + ')');
  let stem = tags.map(t => t.name + '每' + t.units[0] + t.price + money[0]).join('，') + '。';
  const excluded: string[] = [];
  const purchase = (item: number, count: number) => {
    const t = tags[item];
    return count + t.units[0] + (tags.some(s => s !== t && t.name === s.name) ? t.price + money[0] + '的' : '') + t.name;
  };
  if (exchange?.equivalent) {
    const t = exchange.equivalent;
    const one = '一' + t.units[0] + t.name;
    stem += purchase(exchange.item, exchange.count) + '的钱正好可以买' + one + '。';
    excluded.push('求' + one + '的价钱');
    tags.push({ ...t, price: tags[exchange.item].price * exchange.count });
  }
  for (const q of m.questions) {
    if (q.kind === 'cost') excluded.push('买' + purchase(q.item, q.count));
    if (q.kind === 'quantity') excluded.push('用' + q.budget + money[0] + '买' + tags[q.item].name);
    if (q.kind === 'mix') excluded.push('买' + q.items.map(i => purchase(i, 1)).join('和'));
  }
  for (const q of pose.exclude ?? []) excluded.push('买' + purchase(q.item, q.count));
  const units = pose.operation === 'divide' ? [] : [money];
  const quantities = pose.operation === 'divide' ? [] : ['钱数'];
  const offset = units.length;
  if (pose.operation !== 'multiply') {
    units.push(...tags.map(t => t.units));
    quantities.push(...tags.map(t => t.name + '的数量'));
  }
  const repeats = (question: string) => {
    const text = compact(question);
    if (/找|剩|还差|相差|便宜|贵|比|如果|再买/.test(text)) return false;
    const prices = text.match(priceInText) ?? [];
    const hits = mentioned(tags, text, priceInText);
    if (hits.length === 1 && hits[0]) {
      const { tag, count } = hits[0];
      // 复述单价后再给预算，仍然可能是前面问过的那一问。
      if (/几|多少/.test(text) && !asksCost.test(text) && (!count || count(1))) {
        const amounts = prices.map(questionNumbers);
        return m.questions.some(q => q.kind === 'quantity' && tags[q.item] === tag &&
          amounts.some(has => has(q.budget)) && amounts.every(has => has(q.budget) || has(tag.price)));
      }
      if (!count || !asksCost.test(text)) return false;
      return tag.name === exchange?.equivalent?.name && count(1) ||
        m.questions.some(q => q.kind === 'cost' && tags[q.item] === tag && count(q.count)) ||
        !!pose.exclude?.some(p => tags[p.item] === tag && count(p.count));
    }
    return hits.length === 2 && hits.every(h => h?.count && h.count(1)) && !prices.length &&
      asksCost.test(text) &&
      m.questions.some(q => q.kind === 'mix' && q.items.every(i => hits.some(h => h?.tag === tags[i])));
  };
  const unitIndex = (question: string, expr: string, unit: string) => {
    const text = compact(question);
    const division = /^(\d+)÷(\d+)$/.exec(expr);
    if (!division) return offset && money.includes(unit) ? 0 : -1;
    if (pose.operation === 'multiply' || asksCost.test(text)) return -1;
    const [, a, b] = division;
    const prices = text.match(priceInText) ?? [];
    if (!questionNumbers(prices.join('，'))(+a)) return -1;
    const hits = mentioned(tags, text, priceInText, +a);
    const tag = hits[0]?.tag;
    if (hits.length !== 1 || !tag || tag.price !== +b || !tag.units.includes(unit) ||
        m.questions.some(q => q.kind === 'quantity' && tags[q.item] === tag && q.budget === +a)) return -1;
    return offset + tags.indexOf(tag);
  };
  return {
    format: 'number', stems: [...Array(index).fill(''), stem + pose.prompt], units, quantities, unitIndex,
    retryQuestion: question => repeats(question) ? '换一种商品或换个数量，再提一个不同的问题。' : undefined,
    rules: 'boxes依次为自拟问题和答数。按商品核对数量、单价和单位。只用题面价签和问题给出的条件，答数可省单位。' +
      (excluded.length ? '不能重复原题的' + excluded.join('、') + '。' : ''),
    matches(question, expression, unit) {
      const text = compact(question);
      const kind = unitIndex(text, expression, unit);
      return kind >= 0 && (kind >= offset || matchesCost(m, pose, tags, text, expression, priceInText));
    },
  };
}
