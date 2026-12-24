/**
 * 人教二上课本的跟做脚本。服务端按 speech 备音、按 summary 告诉提问中的老师孩子做到了哪里。
 * 舞台用同一帧的动作和图示画指尖。step 是本入口里的帧号，换一个小问就从零起。
 * 示范写法只留在跟做里，独立交卷另起白纸，开放题的示范只取一种做法。
 */
import { PAGE_STARTS, type PagePart, type SquareProgress } from './book-squares.ts';
import { DIVISION_INPUTS, DIVISION_MISSING, divisionPlan } from './book-division.ts';
import { count, drag, multiplicationFact, num, product, quotient, story, swipe, tap, type Action, type Point } from './book-lesson-story.ts';
import { arithmeticSteps, type ArithmeticPicture } from './book-arithmetic-steps.ts';
import { wordSteps, wordReveal, type WordPicture } from './book-word-steps.ts';
import { trackSteps, trackReveal, type TrackPicture } from './book-track-steps.ts';
import { hasQuestionPair, connectionPlan, bookPlan, trackPlan, wordPlan, activityPlan, multiplesPlan, reasoningPlan, studyPlan, practicePlan } from './book-activity.ts';
import { distanceSteps, distanceReveal, type DistancePicture } from './book-distance-steps.ts';
import { campusSteps, campusReveal, type CampusPicture } from './book-campus-steps.ts';
import { sortingSteps, sortingReveal, type SortingPicture } from './book-sorting-steps.ts';
import { timesLessonSteps, type TimesLessonPicture } from './book-times-lesson.ts';
import { sharingLessonSteps, type SharingLessonPicture } from './book-sharing-lesson.ts';
import { relationSteps, type RelationPicture } from './book-relation-steps.ts';
import { practiceSteps, type PracticePicture } from './book-practice-steps.ts';
import { studySteps, type StudyPicture } from './book-study-steps.ts';
import { reviewPlan } from './book-review.ts';
import { connectionReveal, connectionSteps, type ConnectionPicture } from './book-connections-steps.ts';
import { reviewSteps, type ReviewPicture } from './book-review-steps.ts';
import { multiplesReveal, multiplesSteps, type MultiplesPicture } from './book-multiples-steps.ts';
import { reasoningReveal, reasoningSteps, type ReasoningPicture } from './book-reasoning-steps.ts';
import { basketReveal, baskets, distribute, type SharingPicture } from './book-sharing-steps.ts';
export { multiplicationFact } from './book-lesson-story.ts';

export type DivisionPicture =
  | { kind: 'array'; rows: number; cols: number; vertical: boolean; turn: boolean; item: 'square' | 'disc' | 'dot';
      lines: { prompt: string; answer: string; reveal: number; pick?: boolean }[] }
  | { kind: 'machine'; total: number; each: number }
  | { kind: 'formula'; a: number; b: number; fact: string; equations: string[] };
export type LessonPicture =
  | ConnectionPicture
  | ReviewPicture
  | StudyPicture
  | DistancePicture
  | CampusPicture
  | SortingPicture
  | TimesLessonPicture
  | SharingLessonPicture
  | RelationPicture
  | PracticePicture
  | ArithmeticPicture
  | TrackPicture
  | WordPicture
  | DivisionPicture
  | SharingPicture
  | MultiplesPicture
  | ReasoningPicture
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
  // 按手指经过的顺序念，和整句配音共用当前小问的声音队列。
  counts?: string[];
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
  add('result', groups + ' 个 ' + each, count(groups) + '个' + num(each) + '，' + multiplicationFact(each, groups) + '。');
  const result = missing === 'left' ? product(groups, each) : product(each, groups);
  show(multiplicationFact(each, groups), missing ? '所以方框里填' + num(groups) + '。'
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
  show(weeks + ' 个 7 天', multiplicationFact(7, weeks) + '。' + count(weeks) + '个星期有' + num(7 * weeks) + '天。',
    product(7, weeks) + '（天）', '答：' + weeks + ' 个星期有 ' + 7 * weeks + ' 天。');
  return frames;
}

function lotus(index: number) {
  const factor = LOTUS_FACTORS[index], value = factor * 7;
  const { frames, add, show } = story('连一连', { kind: 'lotus', index });
  add('fact', '7 × ' + factor, '这片荷叶上写着七乘' + num(factor) + '。', tap(lotusX(index), 265));
  add('result', multiplicationFact(7, factor), multiplicationFact(7, factor) + '，连到' + num(value) + '。', drag([lotusX(index), 225], [lotusX(LOTUS_PRODUCTS.indexOf(value)), 102]));
  show(multiplicationFact(7, factor), '七乘' + num(factor) + '等于' + num(value) + '。', product(7, factor));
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
  show(multiplicationFact(9, factor), multiplicationFact(9, factor) + '，这一瓣填' + num(factor * 9) + '。', product(9, factor));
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
    show(multiplicationFact(each, groups), multiplicationFact(each, groups) + '，一共' + num(each * groups) + '块。', product(each, groups));
  }
  return frames;
}

// 方格、圆片和算式都先找一组，再沿垂直方向数有几组。换方向时整幅图留在原位。
type ArrayPicture = Extract<DivisionPicture, { kind: 'array' }>;
export function arrayLayout(rows: number, cols: number) {
  // 只有两列时，滑动只跨一个间距，尽量用足高度让起点和箭尖分开。
  const pitch = Math.min(54, 346 / cols, (cols === 2 ? 280 : 266) / rows);
  const x = (col: number) => 211 + (col - (cols - 1) / 2) * pitch;
  const y = (row: number) => 151 + (row - (rows - 1) / 2) * pitch;
  return { x, y, pitch };
}
const missing = (each: number, total: number) => each + ' × □ = ' + total;
const question = (answer: string, reveal = 2, prompt = answer.replace(/\d+$/, '□')) => ({ prompt, answer, reveal });
const pick = (answer: string, reveal: number) => ({ ...question(answer, reveal), pick: true });
export const arraySlot = (row: number, rows = 3): Point => [690, rows === 1 ? 201 : 167 + (row - (rows - 1) / 2) * 85];

function arrayStory(title: string, picture: ArrayPicture) {
  const { frames, add, show } = story(title, picture);
  const { rows, cols } = picture, { x, y } = arrayLayout(rows, cols);
  function group(vertical: boolean, first: string) {
    const unit = vertical ? '列' : '行', each = vertical ? rows : cols;
    add('count', '先看一' + unit, first, swipe([x(0), y(0)], vertical ? [x(0), y(rows - 1)] : [x(cols - 1), y(0)]));
    const center = vertical ? y((rows - 1) / 2) : x((cols - 1) / 2);
    add('group', '每' + unit + ' ' + each + (picture.item === 'square' ? ' 格' : ' 个'),
      '每' + unit + '一组，数一数有几' + unit + '。', vertical
        ? swipe([x(0), center], [x(cols - 1), center])
        : swipe([center, y(0)], [center, y(rows - 1)]));
  }
  return { frames, add, show, group };
}

function turnArray(rows: number, cols: number, index: number) {
  const total = rows * cols, first = rows > cols, a = Math.max(rows, cols), b = Math.min(rows, cols);
  const multiply = product(b, a), one = quotient(total, a), two = quotient(total, b);
  const turn = index !== 2, vertical = turn ? first : !first;
  const { frames, add, group, show } = arrayStory('同一幅方格图，换个方向分', {
    kind: 'array', rows, cols, vertical, item: 'square', turn,
    lines: [question(multiply, turn ? 2 : 0), question(one, turn ? 2 : 0), question(two, turn ? 5 : 2)],
  });
  if (turn) {
    group(first, '先' + (first ? '竖着看一列。' : '横着看一行。') + '一格一格数。');
    add('result', b + ' 个 ' + a + ' 是 ' + total,
      num(b) + '个' + num(a) + '，' + multiplicationFact(b, a) + '。倒过来，' + num(total) + '除以' + num(a) + '等于' + num(b) + '。');
  }
  group(!first, (turn ? '格子没变，换个方向。' : '') + '每' + num(b) + '格一组，' + (first ? '横着看一行。' : '竖着看一列。'));
  add('result', total + ' 里面有 ' + a + ' 个 ' + b, '一共' + num(a) + '组，' + num(total) + '除以' + num(b) + '等于' + num(a) + '。');
  show(multiplicationFact(b, a), '分法不同，口诀相同。' + multiplicationFact(b, a) + '。', multiply, one, two);
  return frames;
}

function counters(index: number) {
  const multiply = index === 0, vertical = index !== 1, each = vertical ? 4 : 8, groups = 32 / each;
  const expression = multiply ? product(4, 8) : quotient(32, each);
  const { frames, group, show } = arrayStory(expression, {
    kind: 'array', item: 'disc', rows: 4, cols: 8, vertical, turn: false,
    lines: [question('每组 ' + each + ' 个', 1, '每组 □ 个'), question('一共 ' + groups + ' 组', 2, '一共 □ 组')],
  });
  group(vertical, multiply ? '四乘八，先看一列的四个圆片。'
    : '三十二个圆片，每' + num(each) + '个分成一组。');
  show(multiply ? '求圆片的总数' : '求能分成几组', multiply ? '八列合起来，四乘八等于三十二。'
    : '分成了' + num(groups) + '组。所以三十二除以' + num(each) + '等于' + num(groups) + '。',
    '每组 ' + each + ' 个，一共 ' + groups + ' 组。', expression);
  return frames;
}

function relatedFacts(a: number, b: number, divisor: number, multiply: boolean, gap: boolean) {
  const total = a * b, groups = total / divisor;
  const productLine = question(product(a, b), 2, gap ? missing(a, total) : undefined);
  const division = question(quotient(total, divisor));
  const title = multiply ? productLine.prompt : division.prompt;
  const { frames, group, show } = arrayStory(title, {
    kind: 'array', rows: a, cols: b, vertical: divisor === a, turn: false, item: 'dot',
    lines: multiply && !gap ? [productLine] : [
      question(product(divisor, groups), 2, missing(divisor, total)), division,
    ],
  });
  group(divisor === a, multiply && !gap ? '一列有' + num(a) + '个点。'
    : num(total) + '个点，每' + num(divisor) + '个一组。');
  const result = multiply ? (gap ? '方框里填' + num(b) : num(a) + '乘' + num(b) + '等于' + num(total))
    : num(total) + '除以' + num(divisor) + '等于' + num(groups);
  show(multiplicationFact(a, b), multiplicationFact(a, b) + '。' + result + '。', multiply ? productLine.answer : division.answer);
  return frames;
}

/** 同一个数在乘法和除法的不同位置出现。跟着点阵求商时，先填口诀里的缺口，再写商。 */
function completeFact([total, each]: [number, number], gap: string, withResult: boolean) {
  const n = total / each, first = gap.startsWith('_'), equation = quotient(total, each);
  const a = first ? n : each, b = first ? each : n, fact = gap.replace('_', num(n));
  const { frames, group, add, show } = arrayStory('想口诀，算一算 ' + total + ' ÷ ' + each, {
    kind: 'array', rows: each, cols: n, vertical: true, item: 'dot', turn: false,
    lines: [question(product(a, b), 2, first ? '□ × ' + each + ' = ' + total : missing(each, total)),
      question(fact, 2, gap.replace('_', '（ ）')), pick(equation, 3)],
  });
  group(true, num(total) + '个点，每' + num(each) + '个圈成一列。');
  add('result', n + ' 个 ' + each + ' 是 ' + total,
    '一共' + count(n) + '列。' + fact + '，口诀' + (first ? '开头' : '中间') + '填' + num(n) + '。', tap(...arraySlot(2)));
  const filled = gap.replace('_', '（' + num(n) + '）');
  show('商是 ' + n, num(total) + '除以' + num(each) + '等于' + num(n) + '。', equation,
    withResult ? '想：' + filled + '，商是（' + n + '）。' : filled);
  return frames;
}

function dotFacts(rows: number, cols: number, index: number) {
  const total = rows * cols, fact = multiplicationFact(rows, cols);
  const multiply = product(rows, cols), byEach = quotient(total, rows), byCount = quotient(total, cols);
  const { frames, group, add, show } = arrayStory(['看点图，说口诀', '看点图，写乘法', '看点图，写一道除法'][index], {
    kind: 'array', rows, cols, vertical: true, item: 'dot', turn: false,
    lines: [question(fact, 2, '乘法口诀'), pick(multiply, 3), pick(byEach, 4)],
  });
  group(true, '先竖着看一列，一列有' + num(rows) + '个点。');
  add('result', cols + ' 个 ' + rows + ' 是 ' + total,
    count(cols) + '列，每列' + num(rows) + '个。' + fact + '。', tap(...arraySlot(1)));
  add('result', '每列 ' + rows + ' 个，求有几列',
    '一共有' + num(total) + '个点，每列' + num(rows) + '个，用除法求有几列。', tap(...arraySlot(2)));
  add('result', '一共 ' + cols + ' 列，也能求每列几个',
    num(total) + '除以' + num(rows) + '得' + num(cols) + '列。知道列数，也能求每列几个。');
  show('求每列几个，也可以写 ' + byCount, num(total) + '除以' + num(cols) + '得' + num(rows) + '，每列' + num(rows) + '个。两道除法，选写一道就好。',
    fact, multiply, byEach);
  return frames;
}

// 一问可能连续写出好几格。按图上的实际揭晓顺序记下帮助，不能把还没出现的答案记为已看过。
export function revealedAnswers(part: PagePart, step: number): string[] | undefined {
  const relation = bookPlan(part.zone);
  if (relation?.layout === 'lengthLesson') return distanceReveal(relation, relation.starts.indexOf(part.start), step);
  if (relation?.layout === 'campus') return campusReveal(relation, relation.starts.indexOf(part.start), step);
  if (relation?.layout === 'sorting') return sortingReveal(relation, relation.starts.indexOf(part.start), step);
  if (relation?.layout === 'timesLesson') {
    const i = relation.starts.indexOf(part.start);
    // 自选算式和购物问题只举例，孩子可以选另一组条件。
    if (relation.task === 'rides' && i === 3 || relation.task === 'split20' && i === 2 ||
        part.cells.length && hasQuestionPair(part.zone, part.cells[0])) return [];
    const frame = lessonFrames(part.zone, part.start)[step];
    const shown = frame?.demo ? part.cells : [];
    // 第二问直接用了上一问的得数，只记提到的数，不能顺带把第一问的算式也记作看过。
    if (i === 1 && frame && relation.task === 'cars') return [...shown, relation.page + '.' + relation.groups[0][1]];
    if (i === 1 && frame?.demo && relation.task === 'cats') return [...shown, relation.page + '.' + relation.groups[0][3]];
    // 香蕉的乘法算式同时念出了下一问要填的口诀。
    if (i === 1 && frame?.demo && relation.task === 'bananas') return [...shown, relation.page + '.' + relation.groups[1][0]];
    return shown;
  }
  if (relation?.layout === 'sharingLesson') {
    // 自选口诀和自由分点的示范只举一种可能，答卷仍由孩子自己决定。
    if (relation.task === 'stories' || relation.task === 'divideDots') return [];
    if (!lessonFrames(part.zone, part.start)[step]?.demo) return [];
    // 数凳子的总数、分气球的每人份都在前一个演示里给出，只算下一问的第一格。
    if (part.start === relation.starts[0] && (relation.task === 'stools' || relation.task === 'balloons'))
      return [relation.page + '.' + relation.groups[0][0]];
    return part.cells;
  }
  if (relation?.layout === 'relations') {
    const i = relation.starts.indexOf(part.start);
    if (!lessonFrames(part.zone, part.start)[step]?.demo) return [];
    const m = relation.model;
    if (m.kind === 'compare' && m.buy) {
      if (!i) return [];
      if (i === m.packs.length) return relation.groups.flat().map(id => relation.page + '.' + id);
    }
    // 补问题先辨认数量，再示范问句。自拟和仿写展示的是另一道例子。
    if (m.kind === 'ask' && i !== 3 && i !== 5 ||
        (m.kind === 'rules' || m.kind === 'shop') && i === relation.starts.length - 1) return [];
    return part.cells;
  }
  const connection = connectionPlan(part.zone);
  if (connection) return connectionReveal(connection, part, step);
  const practice = practicePlan(part.zone);
  if (practice) {
    if (!lessonFrames(part.zone, part.start)[step]?.demo) return [];
    // 自编题、分类标准和住户都可以另选。方向和第一张车型统计表才有固定答案。
    if (practice.task === 'classify' || part.cells.length && hasQuestionPair(part.zone, part.cells[0])) return [];
    if (practice.task === 'homes') return part.cells.slice(1);
    if (practice.task === 'cars') {
      const counts = practice.groups[0].map(id => practice.page + '.' + id);
      // 核对总数时，算式列出了第一张表的每个数。
      if (part.start === practice.starts[counts.length + 1]) return counts;
      return part.cells.filter(id => counts.includes(id));
    }
    return part.cells;
  }
  if (reviewPlan(part.zone)) return lessonFrames(part.zone, part.start)[step]?.demo ? part.cells : [];
  const study = studyPlan(part.zone);
  if (study) {
    if (!lessonFrames(part.zone, part.start)[step]?.demo) return [];
    // 观察整表时才补出其余算式，十字的四个邻格留给后面横看和竖看的两问。
    if (study.task === 'divisionTable' && study.starts.indexOf(part.start) === 72) {
      const later = new Set(study.fields.slice(73).flat());
      return study.groups.flat().flatMap((id, i) => later.has(i) ? [] : [study.page + '.' + id]);
    }
    return part.cells;
  }
  const track = trackPlan(part.zone);
  if (track) return trackReveal(track, part, step);
  const word = wordPlan(part.zone);
  if (word) return wordReveal(word, part, step);
  const reasoning = reasoningPlan(part.zone);
  if (reasoning) return reasoningReveal(reasoning, part, step);
  const multiples = multiplesPlan(part.zone);
  if (multiples) return multiplesReveal(multiples, part, step);
  const plan = activityPlan(part.zone);
  if (!plan || plan.layout === 'share') return;
  if (plan.layout === 'baskets') return part.cells.filter((_, i) => step >= basketReveal(part.cells.length > 1, i === 1));
  const picture = lessonFrames(part.zone, part.start)[step]?.picture;
  if (picture?.kind !== 'array') return [];
  if (plan.layout === 'dotFacts') {
    return plan.groups[0].flatMap((id, i) => step >= picture.lines[i].reveal ? [plan.page + '.' + id] : []);
  }
  // 求商的同一个数出现在两处，口诀先揭晓，商稍后填入。
  return part.cells.filter((_, i) => step >= picture.lines[i === 1 ? 1 : 2].reveal);
}

export const gateX = (i: number, groups: number) => 400 + (i - (groups - 1) / 2) * 63;
function machine(index: number) {
  const total = DIVISION_INPUTS[index], each = index < 4 ? 8 : 9, groups = total / each;
  const { frames, add, show } = story('看箭头，算一算', { kind: 'machine', total, each });
  add('move', '从 ' + total + ' 出发', '从' + num(total) + '出发，沿箭头走。', drag([105, 165], [400, 165]));
  add('group', total + ' ÷ ' + each + ' = □', '除以' + num(each) + '，每' + num(each) + '个一组。',
    swipe([gateX(0, groups), 165], [gateX(groups - 1, groups), 165]));
  show(multiplicationFact(each, groups), multiplicationFact(each, groups) + '。' + num(total) + '除以' + num(each) + '等于' + num(groups) + '。', quotient(total, each));
  return frames;
}

export const triangle: [Point, Point, Point] = [[221, 72], [95, 249], [347, 249]];
function formulaCard(a: number, b: number) {
  const total = a * b, text = multiplicationFact(a, b);
  const equations = [product(a, b), product(b, a), quotient(total, a), quotient(total, b)];
  const { frames, add, show } = story('一句口诀，四道算式', { kind: 'formula', a, b, fact: text, equations });
  const [top, left, right] = triangle;
  add('fact', '翻开一张口诀卡', '翻开这张卡。', tap(221, 165));
  add('multiply', text, text + '。两个乘数交换位置，积不变。', drag(left, right));
  add('group', '从积出发，找另一个乘数', '从积出发，用' + num(total) + '除以' + num(a) + '。', drag(top, right));
  add('group', '换一个数作除数', num(total) + '除以' + num(a) + '等于' + num(b) + '。再用' + num(total) + '除以' + num(b) + '。', drag(top, left));
  show(text, num(total) + '除以' + num(b) + '等于' + num(a) + '。四道算式，都用' + text + '。', ...equations);
  return frames;
}

export function lessonFrames(zone: string, start: number): LessonFrame[] {
  const i = Object.hasOwn(PAGE_STARTS, zone) ? PAGE_STARTS[zone].indexOf(start) : -1;
  if (i < 0) return [];
  const p = bookPlan(zone);
  if (p?.layout === 'lengthLesson') return distanceSteps(p, i);
  if (p?.layout === 'campus') return campusSteps(p, i);
  if (p?.layout === 'sorting') return sortingSteps(p, i);
  if (p?.layout === 'timesLesson') return timesLessonSteps(p, i);
  if (p?.layout === 'sharingLesson') return sharingLessonSteps(p, i);
  if (p?.layout === 'relations') return relationSteps(p, i);
  if (p?.layout === 'practice') return practiceSteps(p, i);
  if (p?.layout === 'review') return reviewSteps(p, i);
  if (p?.layout === 'connections') return connectionSteps(p, i);
  if (p?.layout === 'study') return studySteps(p, i);
  if (p?.layout === 'arithmetic') return arithmeticSteps(p.expressions[i], i);
  if (p?.layout === 'tracks' || p?.layout === 'lotus') return trackSteps(p, i);
  if (p?.layout === 'word') return wordSteps(p, i);
  const reasoning = reasoningPlan(zone);
  if (reasoning) return reasoningSteps(reasoning, i);
  const multiples = multiplesPlan(zone);
  if (multiples) return multiplesSteps(multiples, i);
  const activity = activityPlan(zone);
  switch (activity?.layout) {
    case 'share': return distribute(activity.item, activity.total, activity.parts[activity.fields[i][0]], i === 0);
    case 'baskets': return baskets(activity.rows, activity.cols, i);
    case 'quotient': return completeFact(activity.facts[i], activity.gaps[i], activity.withResult);
    case 'dotFacts': return dotFacts(activity.rows, activity.cols, i);
  }
  const plan = divisionPlan(zone);
  switch (plan?.layout) {
    case 'array': return turnArray(plan.rows, plan.cols, i);
    case 'meaning': return counters(i);
    case 'family': {
      const [a, b, divisor] = plan.facts[Math.floor(i / 3)];
      return relatedFacts(a, b, i % 3 === 0 ? a : i % 3 === 1 ? divisor : a * b / divisor, i % 3 === 0, false);
    }
    case 'missing': {
      const [total, each, gap] = DIVISION_MISSING[i];
      return relatedFacts(each, total / each, each, gap, gap);
    }
    case 'machine': return machine(i);
    case 'game': return formulaCard(i === 0 ? 7 : 3, 9);
  }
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
