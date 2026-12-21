/**
 * 人教二上课本的跟做脚本。服务端按 speech 备音、按 summary 告诉提问中的老师孩子做到了哪里。
 * 舞台用同一帧的动作和图示画指尖。step 是本入口里的帧号，换一个小问就从零起。
 * 示范写法只留在跟做里，独立交卷另起白纸，开放题的示范只取一种做法。
 */
import { PAGE_STARTS, type SquareProgress } from './book-squares.ts';

type Point = [number, number];
type Action = { gesture: 'tap'; from: Point } | { gesture: 'swipe' | 'drag'; from: Point; to: Point };
export type LessonPicture =
  | { kind: 'share'; item: 'apple' | 'brush' | 'dot'; each: number; groups: number; by: 'pack' | 'round' }
  | { kind: 'berries' }
  | { kind: 'columns'; each: number; groups: number }
  | { kind: 'week'; weeks: number }
  | { kind: 'lotus'; index: number }
  | { kind: 'cards' }
  | { kind: 'petals'; factor: number }
  | { kind: 'objects'; item: 'fish' | 'wall' | 'cake'; groups: number };

export interface LessonFrame {
  step: number;
  phase: SquareProgress['phase'];
  speech: string;
  ms: number;
  summary: string;
  title: string;
  picture: LessonPicture;
  caption: string;
  action?: Action;
  demo?: string[];
}

// 教具坐标系为 800 × 340。动作的起点和终点也供舞台摆放图形，用同一条线算手势进度。
export const LOTUS_PRODUCTS = [21, 42, 35, 28, 14];
export const LOTUS_FACTORS = [6, 3, 4, 2, 5];
export const lotusX = (i: number) => 88 + 156 * i;
export const columnX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 74;
export const columnY = (i: number, each: number) => 148 + (i - (each - 1) / 2) * 30;
export const weekY = (i: number) => 90 + 51 * i;
export function petalPoint(factor: number, radius: number): Point {
  const angle = (factor - .5) * 2 * Math.PI / 9;
  return [400 + radius * Math.sin(angle), 164 - radius * Math.cos(angle)];
}
export const objectX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 112;
export const sourceX = (i: number, total: number) => 400 + (i - (total - 1) / 2) * 68;
export const trayX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * (720 / groups);

const tap = (x: number, y: number): Action => ({ gesture: 'tap', from: [x, y] });
const swipe = (from: Point, to: Point): Action => ({ gesture: 'swipe', from, to });
const drag = (from: Point, to: Point): Action => ({ gesture: 'drag', from, to });
const digits = '零一二三四五六七八九';
function num(n: number) {
  if (n < 10) return digits[n];
  return (n < 20 ? '' : digits[Math.floor(n / 10)]) + '十' + (n % 10 ? digits[n % 10] : '');
}
const count = (n: number) => n === 2 ? '两' : num(n);
const fact = (a: number, b: number) => num(Math.min(a, b)) + num(Math.max(a, b)) + (a * b < 10 ? '得' : '') + num(a * b);
const product = (a: number, b: number) => a + ' × ' + b + ' = ' + a * b;

function story(title: string, picture: LessonPicture) {
  const frames: LessonFrame[] = [];
  function add(phase: LessonFrame['phase'], caption: string, speech: string, action?: Action, demo?: string[]) {
    const step = frames.length;
    const summary = [title, caption, ...(demo ?? [])].join('，');
    frames.push({ step, phase, title, picture, caption, speech, summary, action, demo,
      ms: action ? 0 : demo ? 1500 : 950 });
  }
  const show = (caption: string, speech: string, ...demo: string[]) => add('fill', caption, speech, undefined, demo);
  return { frames, add, show };
}

function share(item: 'apple' | 'brush' | 'dot', by: 'pack' | 'round') {
  const apple = item === 'apple', brush = item === 'brush', pack = by === 'pack';
  const groups = brush ? 5 : apple && !pack ? 2 : 3, each = pack || brush ? 2 : 3;
  const total = groups * each, units = apple ? '个' : brush ? '支' : '个';
  const box = brush ? '盒' : apple ? '袋' : '框';
  const title = apple ? pack ? '6 个苹果，每 2 个装一袋' : '6 个苹果，平均分给 2 只小熊'
    : brush ? pack ? '10 支牙刷，试试每 2 支装一盒' : '10 支牙刷，试试平均装进 5 个盒子'
    : '9 个点，平均放进 3 个框';
  const { frames, add, show } = story(title, { kind: 'share', item, each, groups, by });
  const turns = pack ? groups : each, batch = pack ? each : groups;
  for (let i = 0; i < turns; i++) {
    // 给两只熊分一轮时，指尖跟着其中一个苹果落到它所在的盘子，避开两盘的接缝。
    const bear = apple && !pack ? (i < 2 ? 0 : 1) : undefined;
    const from: Point = [sourceX(i * batch + (bear ?? (batch - 1) / 2), total), 72];
    const to: Point = [bear !== undefined ? trayX(bear, groups) + (i - 1) * 62 : pack ? trayX(i, groups) : 400, 228];
    const caption = pack ? '每' + box + ' ' + each + ' ' + units + '　' + (i ? '已装 ' + i + ' ' + box : '先装一' + box)
      : (apple ? '每只小熊' : '每' + box) + (i ? '已有 ' + i + ' ' + units : '先分 1 ' + units);
    const speech = pack ? i === 0 ? '每' + count(each) + units + '装一' + box + '。' : '装好了' + count(i) + box + '。'
      : i === 0 ? (apple ? '给两只小熊各分一个。' : '每' + box + '先放一' + units + '。')
      : (apple ? '每只小熊' : '每' + box) + '都有' + count(i) + units + '了，再分一轮。';
    add('move', caption, speech, drag(from, to));
  }
  if (apple) {
    if (pack) show('每袋 2 个，正好装完', '六除以二等于三。这里的三，是三袋。', '可以装 3 袋。', '6 ÷ 2 = 3');
    else show('两只小熊分得一样多', '六除以二等于三。每只小熊分得三个苹果。', '每只分 3 个苹果。', '6 ÷ 2 = 3');
  } else if (brush) {
    if (pack) show('一种装法', '十除以二等于五。每盒两支，可以装五盒。', '每 2 支装一盒，可以装 5 盒。', '10 ÷ 2 = 5');
    else show('一种装法', '十除以五等于二。平均装进五个盒子，每盒两支。', '平均装在 5 个盒子里，每盒装 2 支。', '10 ÷ 5 = 2');
  } else show('看一个框里有几个点', '九除以三等于三。九里面有三个三。', '9 里面有 3 个 3。', '9 ÷ 3 = 3');
  return frames;
}

function berries() {
  const { frames, add, show } = story('24 里面有几个 4？', { kind: 'berries' });
  add('count', '看看红框里的一组', '上下两排，每排两颗。', tap(100, 150));
  add('group', '每 4 颗圈一组', '四颗是一组，照这样接着圈。', swipe([220, 150], [700, 150]));
  show('每圈 4 颗，一共 6 圈', '二十四除以四等于六。二十四里面有六个四。', '24 里面有 6 个 4。', '24 ÷ 4 = 6');
  return frames;
}

function columns(each: number, groups: number, missing?: 'left' | 'right') {
  const title = missing ? (missing === 'left' ? '□ × ' + each : each + ' × □') + ' = ' + each * groups
    : each + ' × ' + groups + ' = □';
  const { frames, add, show } = story(title, { kind: 'columns', each, groups });
  const first = columnX(0, groups);
  add('count', missing ? '一共有 ' + each * groups + ' 个点' : '先看一列',
    missing ? '把' + num(each * groups) + '个点，每' + num(each) + '个排成一列。' : '一列有' + num(each) + '个点。',
    swipe([first, columnY(0, each)], [first, columnY(each - 1, each)]));
  add('group', '每列 ' + each + ' 个', '一列是一个' + num(each) + '，再数列数。', swipe([first, 148], [columnX(groups - 1, groups), 148]));
  add('result', groups + ' 个 ' + each, count(groups) + '个' + num(each) + '，' + fact(each, groups) + '。');
  const result = missing === 'left' ? product(groups, each) : product(each, groups);
  show(fact(each, groups), missing ? '所以方框里填' + num(groups) + '。'
    : num(each) + '乘' + num(groups) + '和' + num(groups) + '乘' + num(each) + '，都得' + num(each * groups) + '。', result);
  return frames;
}

function calendar(weeks: number) {
  const { frames, add, show } = story(weeks + ' 个星期有多少天？', { kind: 'week', weeks });
  for (let i = 0; i < weeks; i++) {
    add('swipe', i ? i + ' 个星期，' + i * 7 + ' 天' : '2025 年 6 月',
      i ? count(i) + '个星期有' + num(i * 7) + '天，再添一个星期。' : '从星期日到星期六，整整一排是一个星期。',
      swipe([175, weekY(i)], [625, weekY(i)]));
  }
  show(weeks + ' 个 7 天', fact(7, weeks) + '。' + count(weeks) + '个星期有' + num(7 * weeks) + '天。',
    product(7, weeks) + '（天）', '答：' + weeks + ' 个星期有 ' + 7 * weeks + ' 天。');
  return frames;
}

function lotus(index: number) {
  const factor = LOTUS_FACTORS[index], value = factor * 7;
  const { frames, add, show } = story('连一连', { kind: 'lotus', index });
  add('fact', '7 × ' + factor, '这片荷叶上写着七乘' + num(factor) + '。', tap(lotusX(index), 265));
  add('result', fact(7, factor), fact(7, factor) + '，连到' + num(value) + '。', drag([lotusX(index), 225], [lotusX(LOTUS_PRODUCTS.indexOf(value)), 102]));
  show(fact(7, factor), '七乘' + num(factor) + '等于' + num(value) + '。', product(7, factor));
  return frames;
}

function cards() {
  const { frames, add, show } = story('翻两张卡片，说一句口诀', { kind: 'cards' });
  add('turn', '第一张', '先翻一张。', tap(295, 158));
  add('turn', '第一张是 5', '是五，再翻一张。', tap(505, 158));
  add('result', '5 和 7', '五和七，五七三十五。');
  show('五七三十五', '一条口诀，两道乘法算式。换一对卡片，你来试。', product(5, 7), product(7, 5));
  return frames;
}

function petals(factor: number) {
  const { frames, add, show } = story('算一算', { kind: 'petals', factor });
  add('fact', '花心是 9 ×', '花心的九，乘里面一圈的数。', tap(400, 184));
  add('swipe', '9 × ' + factor, '这一瓣是' + num(factor) + '，算出九乘' + num(factor) + '，写在外圈。', swipe([400, 164], petalPoint(factor, 133)));
  show(fact(9, factor), fact(9, factor) + '，这一瓣填' + num(factor * 9) + '。', product(9, factor));
  return frames;
}

function objects(item: 'fish' | 'wall' | 'cake') {
  const fish = item === 'fish', cake = item === 'cake', groups = fish ? 6 : 7;
  const { frames, add, show } = story(cake ? '提一个能用乘法解决的问题，再解答' : '看图列式计算', { kind: 'objects', item, groups });
  const first = objectX(0, groups);
  add('count', fish ? '先看 1 条鱼' : cake ? '先看 1 个蛋糕' : '先看 1 组积木',
    fish ? '看这条鱼，鱼身、鱼鳍和鱼尾都要数。' : cake ? '我们可以数蛋糕上的草莓。' : '只有一块厚。每层三块，叠了三层。', tap(first, 156));
  add('group', fish ? '每条鱼用 7 块拼板' : cake ? '每个蛋糕上有 3 颗草莓' : '每组 3 × 3 = 9（块）',
    fish ? '一条鱼用七块拼板。数一数这样的鱼。' : cake ? '每个蛋糕上都有三颗草莓，数一数蛋糕。' : '三三得九，每组九块，再数组数。',
    swipe([first, 156], [objectX(groups - 1, groups), 156]));
  if (cake) {
    add('multiply', '7 个蛋糕上共有多少颗草莓？', '比如问，七个蛋糕上共有多少颗草莓？');
    show('7 个蛋糕上共有多少颗草莓？', '三七二十一，共二十一颗。你也提个问题吧。', product(3, 7) + '（颗）', '答：一共有 21 颗草莓。');
  } else {
    const each = fish ? 7 : 9;
    add('multiply', groups + ' 个 ' + each, count(groups) + '个' + num(each) + '，写成' + num(each) + '乘' + num(groups) + '。');
    show(fact(each, groups), fact(each, groups) + '，一共' + num(each * groups) + '块。', product(each, groups));
  }
  return frames;
}

export function lessonFrames(zone: string, start: number): LessonFrame[] {
  const i = Object.hasOwn(PAGE_STARTS, zone) ? PAGE_STARTS[zone].indexOf(start) : -1;
  if (i < 0) return [];
  switch (zone) {
    case '39-1': return share('apple', start === 4 ? 'pack' : 'round');
    case '39-2': return start === 0 ? berries() : share('dot', 'round');
    case '39-3': return share('brush', start === 4 ? 'round' : 'pack');
    case '74-1.1': {
      const [a, b] = [[7, 4], [4, 7], [5, 7], [7, 5], [7, 6], [6, 7]][i];
      return columns(a, b);
    }
    case '74-1.2': return calendar(start === 3 ? 3 : 2);
    case '74-1.3': return lotus(i);
    case '74-2': return cards();
    case '79-1.1': return petals(Math.max(1, i));
    case '79-1.2': return objects(start === 0 ? 'fish' : 'wall');
    case '79-1.3': return objects('cake');
    case '79-1.4': {
      const [each, groups] = [[9, 7], [3, 7], [7, 8], [6, 6], [5, 8], [8, 9]][i];
      return columns(each, groups, [2, 3, 5].includes(i) ? 'left' : 'right');
    }
    default: return [];
  }
}
