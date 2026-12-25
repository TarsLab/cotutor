/**
 * 第 36 版及以前的数量关系题没有跟学分句。固定题的文字随旧版冻结，
 * 可换数的题按题面还原旧讲法。手势、图形和新稿校验均由教具决定。
 */
import { parseArithmetic } from './book-arithmetic.ts';
import type { LegacyWords } from './book-lesson-layout.ts';
import { count, num, product, quotient } from './book-lesson-story.ts';
import { comparePacks, type RelationModel } from './book-relations.ts';
import fixed from './book-relation-v36.json' with { type: 'json' };

type Model<K extends RelationModel['kind']> = Extract<RelationModel, { kind: K }>;
const numbers = (n: number, unit: string, step = 1) =>
  Array.from({ length: n }, (_, i) => (unit === '元' ? num : count)((i + 1) * step) + unit);

function script(title: string) {
  const frames: LegacyWords['frames'] = [];
  function line(caption: string, speech: string, counts?: string[]) {
    frames.push({ caption, speech, counts });
  }
  function finish(caption: string, speech: string, ...demo: string[]) {
    frames.push({ caption, speech, demo });
    return { title, frames };
  }
  return { line, finish };
}

function compare({ packs, buy }: Model<'compare'>, index: number) {
  const { totals, best } = comparePacks(packs, buy);
  const chosen = packs[best][0];
  const { line, finish } = script(buy ? '都买 ' + buy + ' 双，怎样最省钱？' : '每双袜子各多少钱？');
  if (buy && index === 0) {
    line('先看每包有几双',
      '手指划过每一种包装，数一数里面有几双。', packs.map(([n]) => count(n) + '双'));
    return finish('买的双数要一样', '每包的双数不同。都买够' + count(buy) + '双，再比总钱数。', '先算要几包，再算一共多少钱。');
  }
  const winner = chosen + ' 双装最便宜。';
  if (!buy && index === packs.length) {
    line('各拿出一双来比',
      '两边都只看一双袜子的价钱。', totals.map(n => num(n) + '元'));
    const diff = Math.max(...totals) - totals[best];
    return finish('比的是每一双', count(chosen) + '双装的每双便宜' + num(diff) + '元。', winner, '每双便宜 ' + diff + ' 元。');
  }
  const at = index - Number(!!buy);
  const [size, price] = packs[at], value = totals[at];
  if (!buy) {
    line(size + ' 双一共 ' + price + ' 元', '每双算一份。要把总钱数平均分成几份？', numbers(size, '份'));
    return finish('一份就是一双的钱', num(price) + '除以' + num(size) + '，每双' + num(value) + '元。',
      quotient(price, size) + '（元）', '每双 ' + value + ' 元。');
  }
  const n = buy / size, last = index === packs.length;
  line('每包 ' + size + ' 双，凑够 ' + buy + ' 双',
    '每包有' + count(size) + '双。凑够' + count(buy) + '双要几包？', n > 1 ? numbers(n, '包') : undefined);
  if (last) line('都买 ' + buy + ' 双，比总钱数',
    '每包' + num(price) + '元，' + count(n) + '包是' + num(value) + '元。看看哪一种花的钱最少。', totals.map(v => num(v) + '元'));
  return finish(last ? '比较同样双数的总价' : '每包 ' + price + ' 元',
    last ? '花' + num(totals[best]) + '元最少，选' + count(chosen) + '双装。' :
      count(n) + '包，每包' + num(price) + '元，一共' + num(value) + '元。',
    n === 1 ? '一包正好 ' + buy + ' 双。' : product(price, n) + '（元）', last ? winner : '共花 ' + value + ' 元。');
}

function ask({ item, unit = '个', total, count: n, more }: Model<'ask'>, index: number) {
  const price = total / n, many = index >= 4;
  const { line, finish } = script(!index ? '根据算式补问题' : many ? product(price, more) + '（元）' : quotient(total, n) + '（元）');
  if (!index) {
    line('看看两个得数的单位',
      '两个算式都写好了，摸一摸得数后面的单位。');
    return finish('两问都和钱有关', '横线上要填问题。把条件和问题连起来读，再看能不能用给出的算式解答。', '我要问的是哪一笔钱？');
  }
  const amount = many ? more : n;
  line(many ? '每' + unit + ' ' + price + ' 元，要买几' + unit + '？' : total + ' 元正好买 ' + n + ' ' + unit,
    many ? '一' + unit + item + '是' + num(price) + '元。算式里有几份这样的钱？' : '一样贵的' + item + '，每' + unit + '算一份。',
    numbers(amount, many ? unit : '份'));
  if (index === 1) return finish('看清总钱数', '这些' + item + '价钱一样，' + num(total) + '元是合起来的钱。', n + ' ' + unit + '同样的' + item + '共 ' + total + ' 元。');
  if (index === 2) return finish('平均分后看其中一份', num(total) + '元平均分成' + count(n) + '份，一份就是一' + unit + '的价钱。', '每' + unit + ' ' + price + ' 元。');
  if (index === 3) return finish('把一' + unit + '的价钱换成问号', '把每' + unit + num(price) + '元改成问句。一' + unit + item + '多少钱？', '一' + unit + item + '多少钱？');
  if (index === 4) return finish('从乘法里读出个数', '第二个乘数告诉我们要买' + count(more) + unit + '，求的是总钱数。', more + ' ' + unit + item + '，每' + unit + ' ' + price + ' 元。');
  return finish('把买几' + unit + '写进问题里', '买' + count(more) + unit + '这样的' + item + '要多少钱？', '买 ' + more + ' ' + unit + '这样的' + item + '要多少钱？');
}

function shop(model: Extract<Model<'shop'>, { first: number }>, index: number) {
  const { items, first, second, equivalent } = model;
  const [[a, p], [b, q], [c, r]] = items;
  const unitOf = (item: string) => model.units[item][0];
  const { line, finish } = script(equivalent ? '能从价签读到什么？' : '先看价钱，再看求什么');
  if (equivalent && index === 0) {
    line('找一找问号价签', '从左到右看价签，哪件器材的价钱还不知道？');
    return finish('问号要从条件里找', equivalent + '的价钱藏在题目的第二问里。', '先找和' + equivalent + '有关的那句话。');
  }
  if (equivalent && [1, 3, 7].includes(index)) {
    const i = index === 1 ? 0 : index === 3 ? 1 : 2;
    const [item, price] = items[i];
    const unit = unitOf(item);
    line('看清' + item + '的价签', '点一点' + item + '，看看一' + unit + '要多少钱。');
    return finish('这是一' + unit + '的价钱', '一' + unit + item + num(price) + '元。' + (i === 2 ? '要编乘法题，还得决定买几' + unit + '。' : ''),
      '一' + unit + item + ' ' + price + ' 元。');
  }
  if (index === (equivalent ? 2 : 0) || equivalent && index === 4) {
    const [item, price, n] = index === 4 ? [b, q, second] as const : [a, p, first] as const;
    const unit = unitOf(item);
    line('每' + unit + ' ' + price + ' 元', '每多买一' + unit + item + '，就再加' + num(price) + '元。',
      numbers(n, '元', price));
    return finish(n + ' 个 ' + price + ' 元合起来', num(price) + '乘' + num(n) + '，一共' + num(price * n) + '元。',
      product(price, n) + '（元）', '答：共 ' + price * n + ' 元。');
  }
  if (equivalent && (index === 5 || index === 6)) {
    const money = q * second, unit = unitOf(b), one = '一' + unitOf(equivalent) + equivalent;
    line(second + ' ' + unit + b, '先划过这' + count(second) + unit + b + '。', numbers(second, unit));
    line('正好买' + one, '同一笔钱正好买' + one + '，两边的钱有什么关系？');
    return index === 5 ? finish('同一笔钱', '正好可以买，说明两边的钱一样多。', second + ' ' + unit + b + '的钱＝' + one + '的钱。')
      : finish('不用再加一笔钱', count(second) + unit + b + '一共' + num(money) + '元，' + one + '也是' + num(money) + '元。',
        product(q, second) + '（元）', one + ' ' + money + ' 元。');
  }
  if (equivalent) {
    const n = 6, unit = unitOf(c);
    line('选一种器材，再定个数', '试着选' + c + '。每' + unit + num(r) + '元，买' + count(n) + unit + '要多少钱？', numbers(n, unit));
    return finish('这是一种问法', num(r) + '乘' + num(n) + '，一共' + num(r * n) + '元。你还想问什么？',
      '买 ' + n + ' ' + unit + c + '要多少钱？', product(r, n) + '（元）');
  }
  const own = index === 2;
  const [item, price] = own ? items[2] : items[1];
  const unit = unitOf(item);
  const amount = second / price;
  line('每花 ' + price + ' 元就拿一' + unit, (own ? '我想问，' : '') +
    num(second) + '元能买几' + unit + item + '？每花' + num(price) + '元就拿一' + unit + '。', numbers(amount, '元', price));
  return finish('总钱数里有几个 ' + price + ' 元', num(second) + '除以' + num(price) + '，可以买' + count(amount) + unit + item + '。',
    ...(own ? [second + ' 元可以买几' + unit + item + '？'] : []), quotient(second, price) + '（' + unit + '）');
}

function divide({ item, total, parts }: Model<'divide'>, index: number) {
  const cups = item === '水杯', each = total / parts;
  const { line, finish } = script(cups ? '总钱数、每个的价钱和杯子数' : '分给几个班，还是每班几个？');
  if (!cups) {
    const byClass = index === 1;
    line(byClass ? '平均分给 ' + each + ' 个班' : '每班分 ' + parts + ' 个',
      byClass ? '每个框代表一个班。数一数有几个班。' : '每班拿走' + count(parts) + '个。数数一共拿走多少个。',
      byClass ? numbers(each, '个班') : numbers(each, '个', parts));
    if (byClass) line('再看其中一个班', '每班一样多，看一班就够了。', numbers(parts, '个'));
    return byClass ? finish('求每班的个数', num(total) + '除以' + num(each) + '，每班分' + count(parts) + '个。',
      quotient(total, each) + '（个）', '每班分 ' + parts + ' 个。')
      : finish('求班数', num(total) + '除以' + num(parts) + '，可以分给' + count(each) + '个班。',
        quotient(total, parts) + '（个班）', '可以分给 ' + each + ' 个班。');
  }
  if (index === 0 || index === 2) {
    const left = !index;
    line('一共花 ' + total + ' 元',
      left ? '数一数花这些钱买了几个同样的杯子。' : '点一下价签，看看一个杯子多少钱。', left ? numbers(parts, '个') : undefined);
    return left ? finish('已知总钱数和个数', num(total) + '元买' + count(parts) + '个，问每个多少钱。', total + ' 元买了 ' + parts + ' 个水杯。')
      : finish('已知总钱数和每个的价钱', '带了' + num(total) + '元，每个' + num(each) + '元，能买几个？', total + ' 元买 ' + each + ' 元一个的水杯。');
  }
  const share = index === 1;
  line(share ? '把总钱数平均分成 ' + parts + ' 份' : '每花 ' + each + ' 元拿一个水杯',
    share ? '每个杯子一样贵，每份的钱就一样多。' : '每次加上一个杯子的钱，什么时候刚好花完？',
    share ? numbers(parts, '份') : numbers(parts, '元', each));
  if (share) return finish('求每一份的钱数', num(total) + '除以' + num(parts) + '，每个' + num(each) + '元。',
    quotient(total, parts) + '（元）', '每个 ' + each + ' 元。');
  return index === 3 ? finish('求有几份', num(total) + '里面有' + count(parts) + '个' + num(each) + '，能买' + count(parts) + '个。',
    quotient(total, each) + '（个）', '能买 ' + parts + ' 个。')
    : finish('乘回去检查', '每个' + num(each) + '元，买' + count(parts) + '个，正好花' + num(total) + '元。', product(each, parts) + '（元）');
}

function equalGroups(model: Model<'family' | 'brushes'>, index: number) {
  const pendants = model.kind === 'family';
  const [size, n] = pendants ? [model.each, model.groups] : [5, 6];
  const item = pendants ? '葫芦' : '笔', group = pendants ? '串' : '筒', unit = pendants ? '个' : '支';
  const at = index - Number(!pendants), total = size * n;
  const { line, finish } = script('看清每' + group + '有多少，再数有几' + group);
  if (at < 0 || pendants && !at) {
    line('只看第一' + group, '先数数一' + group + '有多少' + item + '。', numbers(size, unit));
    if (at < 0) return finish('每筒一样多', '每筒五支笔，图上有六筒。', '一筒 5 支。');
  }
  const findEach = at === (pendants ? 2 : 1);
  line(findEach ? '平均分成 ' + n + ' ' + group : '每' + group + ' ' + size + ' ' + unit, !at ? '每多一' + group + '，就多' + count(size) + unit + '。' :
      findEach ? '每一' + group + '都一样多。先数有几' + group + '。' : '每' + count(size) + unit + '圈成一组，能圈几组？',
    !at ? numbers(n, unit, size) : numbers(n, group));
  if (!at) return finish('求一共多少', num(size) + '乘' + num(n) + '，一共' + num(total) + unit + '。', product(size, n) + '（' + unit + '）');
  if (findEach) {
    line('只取其中一' + group, '数一数这一' + group + '里有多少' + item + '。', numbers(size, unit));
    return finish('求每' + group + '的数量', num(total) + '除以' + num(n) + '，每' + group + count(size) + unit + '。', quotient(total, n) + '（' + unit + '）');
  }
  return finish('求有几' + group, num(total) + '除以' + num(size) + '，正好' + count(n) + group + '。', quotient(total, size) + '（' + group + '）');
}

function rules({ expressions }: Model<'rules'>, index: number) {
  const expr = expressions[index];
  const { line, finish } = script(expr ?? '两列各有什么规律？');
  if (!expr) {
    line('除以自己', '两个点，每两个一组。');
    line('除以一', '还是两个点，每个点单独一组。', numbers(2, '组'));
    return finish('挑两个大于零的数试试', '这里都是大于零的数。除以自己得一，除以一得自己。再换两个数试试。', '2 ÷ 2 = 1，2 ÷ 1 = 2', '3 ÷ 3 = 1，3 ÷ 1 = 3');
  }
  const { a, b, result } = parseArithmetic(expr)!;
  line(a + ' 个点，每 ' + b + ' 个一组', '把' + count(a) + '个点，每' + count(b) + '个圈一组。',
    result > 1 ? numbers(result, '组') : undefined);
  return finish(result === 1 ? '正好圈一组' : '有几个点就有几组', num(a) + '除以' + num(b) + '得' + num(result) + '。', quotient(a, b));
}

function split({ total, parts }: Model<'split'>, index: number) {
  const { line, finish } = script('看图分一分 ' + total + ' 元');
  const share = total / parts;
  line('整条表示 ' + total + ' 元', '从左边开始，每人一段，一共分成几段？', numbers(parts, '段'));
  if (!index) return finish('每段一样长', '整条是大家合起来的钱。一个问号问的是一个人的钱。', '平均分成 ' + parts + ' 份。');
  line('每份的钱同样多', '每人试着分' + num(share) + '元。加起来正好是' + num(total) + '元吗？', numbers(parts, '元', share));
  return finish('每人分到一份', num(total) + '除以' + num(parts) + '，每人分' + num(share) + '元。', quotient(total, parts) + '（元）');
}

export function legacyRelationWords(model: RelationModel, index: number): LegacyWords | undefined {
  switch (model.kind) {
    case 'compare': return compare(model, index);
    case 'ask': return ask(model, index);
    case 'shop':
      return 'questions' in model ? undefined : shop(model, index);
    case 'reflection': return fixed[model.subject ?? 'semester'][index];
    case 'divide': return divide(model, index);
    case 'brushes': case 'family': return equalGroups(model, index);
    case 'rules': return rules(model, index);
    case 'split': return split(model, index);
    case 'contrast': case 'draw': return fixed[model.kind][index];
  }
}
