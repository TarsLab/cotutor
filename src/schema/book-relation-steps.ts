/**
 * 用一排排等量的实物讲清总量、份数和每份数。舞台按同一排的分组定位手势，
 * 配音按手指经过的组数接着数。自评只唤起孩子的回忆，花留给孩子在书上涂。
 */
import type { RelationPlan } from './book-activity.ts';
import { comparePacks, shopUnits, type RelationModel } from './book-relations.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import { count, num, product, quotient, story, swipe, tap, type Point } from './book-lesson-story.ts';
import { parseArithmetic } from './book-arithmetic.ts';

export const reflectionRows = [
  '喜欢学习数学', '喜欢发现并提出生活中的数学问题', '不怕数学学习中的困难', '能尝试独立解决问题',
  '能发现自己哪里没听懂并及时向他人请教', '能检查出自己做错的题目并改正',
  '敢于把自己的想法讲给大家听', '会倾听别人的发言', '能和同伴合作完成学习任务',
];

type Model<K extends RelationModel['kind']> = Extract<RelationModel, { kind: K }>;
export type Bundle = { item: string; size: number; label?: string };
type Band = { label: string; groups: Bundle[] };
export type RelationPicture = { kind: 'relations'; index: number } & (
  | { display: 'groups'; bands: Band[] }
  | { display: 'grid'; columns: boolean }
  | { display: 'memory'; thought: string }
);

export function groupCenter(i: number, n: number, row: number, rows: number): Point {
  return [400 + (i - (n - 1) / 2) * Math.min(292, 748 / n), rows === 1 ? 178 : 90 + row * 166];
}
const repeat = (n: number, item: string, size = 1, label?: string) =>
  Array.from({ length: n }, () => ({ item, size, label }));
const numbers = (n: number, unit: string, step = 1) =>
  Array.from({ length: n }, (_, i) => (unit === '元' ? num : count)((i + 1) * step) + unit);

// 一排对应一次操作。数的是组数、实物总数还是花的钱，由本问的讲法决定。
function groups(title: string, index: number) {
  const bands: Band[] = [];
  const { frames, add, show } = story(title, { kind: 'relations', index, display: 'groups', bands });
  function line(label: string, items: Bundle[], speech: string, counts?: string[]) {
    bands.push({ label, groups: items });
    add(items.length === 1 ? 'ready' : 'count', label, speech);
    if (counts) frames.at(-1)!.counts = counts;
  }
  function finish(caption: string, speech: string, ...demo: string[]) {
    bands.forEach(({ groups }, i) => {
      const at = (k: number) => groupCenter(k, groups.length, i, bands.length);
      frames[i].action = groups.length === 1 ? tap(...at(0)) : swipe(at(0), at(groups.length - 1));
      frames[i].ms = 0;
    });
    show(caption, speech, ...demo);
    return frames;
  }
  return { line, finish };
}

function compare({ packs, buy }: Model<'compare'>, index: number) {
  const { totals, best } = comparePacks(packs, buy);
  const chosen = packs[best][0];
  const { line, finish } = groups(buy ? '都买 ' + buy + ' 双，怎样最省钱？' : '每双袜子各多少钱？', index);
  if (buy && index === 0) {
    line('先看每包有几双', packs.map(([size, price]) => ({ item: '袜子', size, label: price + ' 元' })),
      '手指划过每一种包装，数一数里面有几双。', packs.map(([n]) => count(n) + '双'));
    return finish('买的双数要一样', '每包的双数不同。都买够' + count(buy) + '双，再比总钱数。', '先算要几包，再算一共多少钱。');
  }
  const winner = chosen + ' 双装最便宜。';
  if (!buy && index === packs.length) {
    line('各拿出一双来比', totals.map((price, i) => ({ item: '袜子', size: 1, label: packs[i][0] + ' 双装，每双 ' + price + ' 元' })),
      '两边都只看一双袜子的价钱。', totals.map(n => num(n) + '元'));
    const diff = Math.max(...totals) - totals[best];
    return finish('比的是每一双', count(chosen) + '双装的每双便宜' + num(diff) + '元。', winner, '每双便宜 ' + diff + ' 元。');
  }
  const at = index - Number(!!buy);
  const [size, price] = packs[at], value = totals[at];
  if (!buy) {
    line(size + ' 双一共 ' + price + ' 元', repeat(size, '袜子'), '每双算一份。要把总钱数平均分成几份？', numbers(size, '份'));
    return finish('一份就是一双的钱', num(price) + '除以' + num(size) + '，每双' + num(value) + '元。',
      quotient(price, size) + '（元）', '每双 ' + value + ' 元。');
  }
  const n = buy / size, last = index === packs.length;
  line('每包 ' + size + ' 双，凑够 ' + buy + ' 双', repeat(n, '袜子', size, price + ' 元'),
    '每包有' + count(size) + '双。凑够' + count(buy) + '双要几包？', n > 1 ? numbers(n, '包') : undefined);
  if (last) line('都买 ' + buy + ' 双，比总钱数', packs.map(([k], i) => ({ item: '袜子', size: buy, label: k + ' 双装，' + totals[i] + ' 元' })),
    '每包' + num(price) + '元，' + count(n) + '包是' + num(value) + '元。看看哪一种花的钱最少。', totals.map(v => num(v) + '元'));
  return finish(last ? '比较同样双数的总价' : '每包 ' + price + ' 元',
    last ? '花' + num(totals[best]) + '元最少，选' + count(chosen) + '双装。' :
      count(n) + '包，每包' + num(price) + '元，一共' + num(value) + '元。',
    n === 1 ? '一包正好 ' + buy + ' 双。' : product(price, n) + '（元）', last ? winner : '共花 ' + value + ' 元。');
}

function ask({ item, unit = '个', total, count: n, more }: Model<'ask'>, index: number) {
  const price = total / n, many = index >= 4;
  const { line, finish } = groups(!index ? '根据算式补问题' : many ? product(price, more) + '（元）' : quotient(total, n) + '（元）', index);
  if (!index) {
    line('看看两个得数的单位', [price, price * more].map(v => ({ item: '钱', size: 1, label: v + ' 元' })),
      '两个算式都写好了，摸一摸得数后面的单位。');
    return finish('两问都和钱有关', '横线上要填问题。把条件和问题连起来读，再看能不能用给出的算式解答。', '我要问的是哪一笔钱？');
  }
  const amount = many ? more : n;
  line(many ? '每' + unit + ' ' + price + ' 元，要买几' + unit + '？' : total + ' 元正好买 ' + n + ' ' + unit,
    repeat(amount, item, 1, many ? price + ' 元' : undefined),
    many ? '一' + unit + item + '是' + num(price) + '元。算式里有几份这样的钱？' : '一样贵的' + item + '，每' + unit + '算一份。',
    numbers(amount, many ? unit : '份'));
  if (index === 1) return finish('看清总钱数', '这些' + item + '价钱一样，' + num(total) + '元是合起来的钱。', n + ' ' + unit + '同样的' + item + '共 ' + total + ' 元。');
  if (index === 2) return finish('平均分后看其中一份', num(total) + '元平均分成' + count(n) + '份，一份就是一' + unit + '的价钱。', '每' + unit + ' ' + price + ' 元。');
  if (index === 3) return finish('把一' + unit + '的价钱换成问号', '把每' + unit + num(price) + '元改成问句。一' + unit + item + '多少钱？', '一' + unit + item + '多少钱？');
  if (index === 4) return finish('从乘法里读出个数', '第二个乘数告诉我们要买' + count(more) + unit + '，求的是总钱数。', more + ' ' + unit + item + '，每' + unit + ' ' + price + ' 元。');
  return finish('把买几' + unit + '写进问题里', '买' + count(more) + unit + '这样的' + item + '要多少钱？', '买 ' + more + ' ' + unit + '这样的' + item + '要多少钱？');
}

function shop(model: Model<'shop'>, index: number) {
  const { items, first, second, equivalent } = model;
  const [[a, p], [b, q], [c, r]] = items;
  const unitOf = (item: string) => shopUnits(model, item)[0];
  const { line, finish } = groups(equivalent ? '能从价签读到什么？' : '先看价钱，再看求什么', index);
  const tags = items.map(([item, price]) => ({ item, size: 1, label: price + ' 元' }));
  if (equivalent && index === 0) {
    line('找一找问号价签', [...tags, { item: equivalent, size: 1, label: '？元' }], '从左到右看价签，哪件器材的价钱还不知道？');
    return finish('问号要从条件里找', equivalent + '的价钱藏在题目的第二问里。', '先找和' + equivalent + '有关的那句话。');
  }
  if (equivalent && [1, 3, 7].includes(index)) {
    const i = index === 1 ? 0 : index === 3 ? 1 : 2;
    const [item, price] = items[i];
    const unit = unitOf(item);
    line('看清' + item + '的价签', [tags[i]], '点一点' + item + '，看看一' + unit + '要多少钱。');
    return finish('这是一' + unit + '的价钱', '一' + unit + item + num(price) + '元。' + (i === 2 ? '要编乘法题，还得决定买几' + unit + '。' : ''),
      '一' + unit + item + ' ' + price + ' 元。');
  }
  if (index === (equivalent ? 2 : 0) || equivalent && index === 4) {
    const [item, price, n] = index === 4 ? [b, q, second] as const : [a, p, first] as const;
    const unit = unitOf(item);
    line('每' + unit + ' ' + price + ' 元', repeat(n, item, 1, price + ' 元'), '每多买一' + unit + item + '，就再加' + num(price) + '元。',
      numbers(n, '元', price));
    return finish(n + ' 个 ' + price + ' 元合起来', num(price) + '乘' + num(n) + '，一共' + num(price * n) + '元。',
      product(price, n) + '（元）', '答：共 ' + price * n + ' 元。');
  }
  if (equivalent && (index === 5 || index === 6)) {
    const money = q * second, unit = unitOf(b), one = '一' + unitOf(equivalent) + equivalent;
    line(second + ' ' + unit + b, repeat(second, b), '先划过这' + count(second) + unit + b + '。', numbers(second, unit));
    line('正好买' + one, repeat(1, equivalent), '同一笔钱正好买' + one + '，两边的钱有什么关系？');
    return index === 5 ? finish('同一笔钱', '正好可以买，说明两边的钱一样多。', second + ' ' + unit + b + '的钱＝' + one + '的钱。')
      : finish('不用再加一笔钱', count(second) + unit + b + '一共' + num(money) + '元，' + one + '也是' + num(money) + '元。',
        product(q, second) + '（元）', one + ' ' + money + ' 元。');
  }
  if (equivalent) {
    const n = 6, unit = unitOf(c);
    line('选一种器材，再定个数', repeat(n, c, 1, r + ' 元'), '试着选' + c + '。每' + unit + num(r) + '元，买' + count(n) + unit + '要多少钱？', numbers(n, unit));
    return finish('这是一种问法', num(r) + '乘' + num(n) + '，一共' + num(r * n) + '元。你还想问什么？',
      '买 ' + n + ' ' + unit + c + '要多少钱？', product(r, n) + '（元）');
  }
  const own = index === 2;
  const [item, price] = own ? items[2] : items[1];
  const unit = unitOf(item);
  const amount = second / price;
  line('每花 ' + price + ' 元就拿一' + unit, repeat(amount, item, 1, price + ' 元'), (own ? '我想问，' : '') +
    num(second) + '元能买几' + unit + item + '？每花' + num(price) + '元就拿一' + unit + '。', numbers(amount, '元', price));
  return finish('总钱数里有几个 ' + price + ' 元', num(second) + '除以' + num(price) + '，可以买' + count(amount) + unit + item + '。',
    ...(own ? [second + ' 元可以买几' + unit + item + '？'] : []), quotient(second, price) + '（' + unit + '）');
}

const memories = [
  ['挑一件小事', '翻开记忆', '想起这学期的一件小事，再决定怎样涂花。'],
  ['哪节课还想再上一次？', '一道想通的题', '想一想，那天最吸引你的是什么？'],
  ['在哪儿碰到过数学问题？', '一排排座位', '数座位时，你想过一共能坐几人吗？也可以想别的事。'],
  ['碰到难题时做了什么？', '停一停，换个办法', '可以回想一次你画过图，或者请教过别人的经历。'],
  ['哪一次自己先试了一步？', '我试着画了一行点', '别人提示之前，你是怎样开始的？'],
  ['哪里没听懂？', '我想再问一句', '想想哪句话没听懂，你当时是怎么问的？'],
  ['检查时发现了什么？', '我又读了一遍题', '有没有一次检查后，你补上了一个单位，或改了一个数？'],
  ['你讲过哪个小办法？', '我来讲讲', '回想一下，你是怎么向大家说清自己的想法的？'],
  ['你记住了谁的一句话？', '我听到的是……', '试着用自己的话说说同学的办法。'],
  ['合作时，你做了哪一步？', '一个人数，一个人记', '想想你们怎样分工，又是怎么一起做完的。'],
  ['挑一件还想练的事', '下次想试试', '翻一翻刚刚想起的事，哪件事你还想再练练？'],
  ['把计划说成一小步', '下次算完，我再读一遍题', '比如我想练习检查，下次算完就再读一遍题。你可以写下自己的办法。'],
];

const campusRows = [
  '能做好活动准备', '主动发言、讲解介绍', '能发现并提出问题', '能分享收获和体验',
  '能正确地解决遇到的问题', '在活动中能团结友爱、合作互助',
];
const campusMemories = [
  ['哪一刻印象最深？', '我当小导游', '把那一刻画下来，也可以写一句当时的感受。'],
  ['事先准备了什么？', '我带上了……', '想想你准备的东西，哪一样后来帮上了忙？'],
  ['你介绍过哪个地方？', '我说的第一句话', '试着再讲一遍。还没试过，也可以想想下次想介绍哪里。'],
  ['看到什么让你想问为什么？', '我想知道……', '把当时想问的问题再说一遍，还没想明白也可以记下来。'],
  ['你和谁分享过新发现？', '我发现……', '想想你当时是怎样把这个发现讲给别人听的。'],
  ['哪件事费了点劲？', '我试了这个办法', '先说哪里卡住了，再说试过的办法和结果。还没解决也可以圈出来。'],
  ['你和同伴怎样互相帮忙？', '我们一起……', '把两个人做的事连起来讲一讲。也可以等下次合作后再记。'],
];

// 两次实践的成长小档案用同一版式。题号只唤起一段回忆，每行单独展开。
const reflections = {
  campus: { title: '回想导游活动', rows: campusRows, memories: campusMemories },
  body: {
    title: '回想测量活动',
    rows: [
      '能用合适的方法调查', '选择合适的身体尺测量', '能分析测量数据、发现问题',
      '能主动与他人合作学习', '能正确地测量', '能积极地做好活动准备',
    ],
    memories: [
      ['你想记下哪次测量？', '我量了……', '画出量的东西，标出两头。也可以写一句当时的发现。'],
      ['你是怎样弄清楚的？', '我想知道……', '想想你问过谁，或者自己到哪里看过、量过。'],
      ['你选了哪种身体尺？', '我用……来量', '比画一下当时的动作，说说用它量哪里方便。'],
      ['比较了哪两个读数？', '我发现……', '指给同伴看，说说两次量的结果有什么相同或不同。'],
      ['你和同伴怎样分工？', '我们一起……', '说说你们怎样互相帮忙找起点、拿尺子或记结果。'],
      ['你是怎样检查的？', '我又看了看……', '回想接着量的时候，上一段的终点和下一段的起点有没有对上。'],
      ['活动前你准备了什么？', '我准备了……', '想想你带了哪些工具，又是怎样准备记录表的。'],
    ],
  },
};

export function reflectionEntries(model: Model<'reflection'>) {
  if (model.subject) return reflections[model.subject].rows.map((label, i) => ({ label, y: 652 + 40.4 * i }));
  return [...reflectionRows.map((label, i) => ({ label, y: 289 + 40.25 * i })),
    { label: '还想练习什么', y: 672 }, { label: '写下下一步的打算', y: 734 }];
}

function reflection(model: Model<'reflection'>, index: number) {
  const review = model.subject ? reflections[model.subject] : { title: '想想这学期的自己', rows: reflectionRows, memories };
  const [question, thought, speech] = review.memories[index];
  const title = review.rows[index - 1] ?? review.title;
  const { frames, add, show } = story(title, { kind: 'relations', index, display: 'memory', thought });
  add('ready', question, question, tap(400, 166));
  show('想一想自己的经历', speech, index === 0 ? '小红花由自己涂，也可以先留白。' :
    index === 11 ? '下次，我想……' : '我想起了一次……');
  return frames;
}

function divide({ item, total, parts }: Model<'divide'>, index: number) {
  const cups = item === '水杯', each = total / parts;
  const { line, finish } = groups(cups ? '总钱数、每个的价钱和杯子数' : '分给几个班，还是每班几个？', index);
  if (!cups) {
    const byClass = index === 1;
    line(byClass ? '平均分给 ' + each + ' 个班' : '每班分 ' + parts + ' 个', repeat(each, item, parts),
      byClass ? '每个框代表一个班。数一数有几个班。' : '每班拿走' + count(parts) + '个。数数一共拿走多少个。',
      byClass ? numbers(each, '个班') : numbers(each, '个', parts));
    if (byClass) line('再看其中一个班', repeat(parts, item), '每班一样多，看一班就够了。', numbers(parts, '个'));
    return byClass ? finish('求每班的个数', num(total) + '除以' + num(each) + '，每班分' + count(parts) + '个。',
      quotient(total, each) + '（个）', '每班分 ' + parts + ' 个。')
      : finish('求班数', num(total) + '除以' + num(parts) + '，可以分给' + count(each) + '个班。',
        quotient(total, parts) + '（个班）', '可以分给 ' + each + ' 个班。');
  }
  if (index === 0 || index === 2) {
    const left = !index;
    line('一共花 ' + total + ' 元', repeat(left ? parts : 1, item, 1, left ? '？元' : each + ' 元'),
      left ? '数一数花这些钱买了几个同样的杯子。' : '点一下价签，看看一个杯子多少钱。', left ? numbers(parts, '个') : undefined);
    return left ? finish('已知总钱数和个数', num(total) + '元买' + count(parts) + '个，问每个多少钱。', total + ' 元买了 ' + parts + ' 个水杯。')
      : finish('已知总钱数和每个的价钱', '带了' + num(total) + '元，每个' + num(each) + '元，能买几个？', total + ' 元买 ' + each + ' 元一个的水杯。');
  }
  const share = index === 1;
  line(share ? '把总钱数平均分成 ' + parts + ' 份' : '每花 ' + each + ' 元拿一个水杯', repeat(parts, item, 1, share ? '？元' : each + ' 元'),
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
  const { line, finish } = groups('看清每' + group + '有多少，再数有几' + group, index);
  if (at < 0 || pendants && !at) {
    line('只看第一' + group, repeat(size, item), '先数数一' + group + '有多少' + item + '。', numbers(size, unit));
    if (at < 0) return finish('每筒一样多', '每筒五支笔，图上有六筒。', '一筒 5 支。');
  }
  const findEach = at === (pendants ? 2 : 1);
  line(findEach ? '平均分成 ' + n + ' ' + group : '每' + group + ' ' + size + ' ' + unit,
    repeat(n, item, size), !at ? '每多一' + group + '，就多' + count(size) + unit + '。' :
      findEach ? '每一' + group + '都一样多。先数有几' + group + '。' : '每' + count(size) + unit + '圈成一组，能圈几组？',
    !at ? numbers(n, unit, size) : numbers(n, group));
  if (!at) return finish('求一共多少', num(size) + '乘' + num(n) + '，一共' + num(total) + unit + '。', product(size, n) + '（' + unit + '）');
  if (findEach) {
    line('只取其中一' + group, repeat(size, item), '数一数这一' + group + '里有多少' + item + '。', numbers(size, unit));
    return finish('求每' + group + '的数量', num(total) + '除以' + num(n) + '，每' + group + count(size) + unit + '。', quotient(total, n) + '（' + unit + '）');
  }
  return finish('求有几' + group, num(total) + '除以' + num(size) + '，正好' + count(n) + group + '。', quotient(total, size) + '（' + group + '）');
}

function rules({ expressions }: Model<'rules'>, index: number) {
  const expr = expressions[index];
  const { line, finish } = groups(expr ?? '两列各有什么规律？', index);
  if (!expr) {
    line('除以自己', repeat(1, '点', 2), '两个点，每两个一组。');
    line('除以一', repeat(2, '点'), '还是两个点，每个点单独一组。', numbers(2, '组'));
    return finish('挑两个大于零的数试试', '这里都是大于零的数。除以自己得一，除以一得自己。再换两个数试试。', '2 ÷ 2 = 1，2 ÷ 1 = 2', '3 ÷ 3 = 1，3 ÷ 1 = 3');
  }
  const { a, b, result } = parseArithmetic(expr)!;
  line(a + ' 个点，每 ' + b + ' 个一组', repeat(result, '点', b), '把' + count(a) + '个点，每' + count(b) + '个圈一组。',
    result > 1 ? numbers(result, '组') : undefined);
  return finish(result === 1 ? '正好圈一组' : '有几个点就有几组', num(a) + '除以' + num(b) + '得' + num(result) + '。', quotient(a, b));
}

function split({ total, parts }: Model<'split'>, index: number) {
  const { line, finish } = groups('看图分一分 ' + total + ' 元', index);
  const share = total / parts;
  line('整条表示 ' + total + ' 元', repeat(parts, '一段', 1, '？元'), '从左边开始，每人一段，一共分成几段？', numbers(parts, '段'));
  if (!index) return finish('每段一样长', '整条是大家合起来的钱。一个问号问的是一个人的钱。', '平均分成 ' + parts + ' 份。');
  line('每份的钱同样多', repeat(parts, '钱', share), '每人试着分' + num(share) + '元。加起来正好是' + num(total) + '元吗？', numbers(parts, '元', share));
  return finish('每人分到一份', num(total) + '除以' + num(parts) + '，每人分' + num(share) + '元。', quotient(total, parts) + '（元）');
}

function contrast(index: number) {
  const { line, finish } = groups(index ? '哪里不同？' : '哪里相同？', index);
  line('左题　15 元买 3 个', repeat(3, '水杯', 1, '？元'), '左题的十五元是谁的钱？', numbers(3, '个'));
  line('右题　15 元，每个 5 元', repeat(3, '水杯', 1, '5 元'), '右题每花五元就能买一个。', numbers(3, '元', 5));
  return index ? finish('看清问题问的单位', '左题问每个几元，右题问能买几个。', '15 ÷ 3 = 5（元）', '15 ÷ 5 = 3（个）')
    : finish('先找总钱数', '两个十五元说的都是总钱数。两题都用除法。', '总钱数都是 15 元。');
}

export function dotCenter(row: number, col: number): Point {
  return [235 + col * 110, 81 + row * 91];
}
function draw(index: number) {
  const columns = index % 2 === 0, by = columns ? '列' : '行';
  const n = columns ? 4 : 3, size = columns ? 3 : 4;
  const { frames, add, show } = story('同一幅点图，换个方向看', { kind: 'relations', index, display: 'grid', columns });
  if (!index) add('move', '先画出第一行', '横着画四个点。再添两行，每列就有三个点了。', swipe(dotCenter(0, 0), dotCenter(0, 3)));
  add('count', '每' + by + ' ' + size + ' 个点', columns ? '竖着圈一列，看看有几列。' : '横着圈一行，看看有几行。',
    swipe(dotCenter(columns ? 1 : 0, columns ? 0 : 1.5), dotCenter(columns ? 1 : 2, columns ? 3 : 1.5)));
  frames.at(-1)!.counts = numbers(n, by);
  const caption = '每' + by + ' ' + size + ' 个，共 ' + n + ' ' + by;
  if (index < 2) show(caption, num(size) + '乘' + num(n) + '，一共十二个点。', product(size, n));
  else show(caption, '十二除以' + num(size) + '，商是' + num(n) + '，数的是' + by + '数。', quotient(12, size));
  return frames;
}

export function relationSteps(plan: RelationPlan, index: number): LessonFrame[] {
  const { model } = plan;
  switch (model.kind) {
    case 'compare': return compare(model, index);
    case 'ask': return ask(model, index);
    case 'shop': return shop(model, index);
    case 'reflection': return reflection(model, index);
    case 'divide': return divide(model, index);
    case 'brushes': case 'family': return equalGroups(model, index);
    case 'contrast': return contrast(index);
    case 'rules': return rules(model, index);
    case 'split': return split(model, index);
    case 'draw': return draw(index);
  }
}
