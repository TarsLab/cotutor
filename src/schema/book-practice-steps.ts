/**
 * 复习练习的跟学。孩子动手数的是行、盘、轮或串，配音也按同一个单位数。
 * 连线的口诀从算式推导，连过的口诀仍可再用。图和手势共用这些落点。
 */
import type { PracticePlan } from './book-activity.ts';
import { matchExpressions, matchRhymes, mixedExpressions, practiceExpressions, symbolPairs, type PracticeTask } from './book-practice.ts';
import { count, drag, multiplicationFact, num, story, swipe, tap, type Point } from './book-lesson-story.ts';
import { lengthSteps } from './book-length-steps.ts';
import { situationSteps } from './book-situation-steps.ts';

export type PracticePicture = { kind: 'practice'; task: PracticeTask; index: number };
const lesson = (task: PracticeTask, index: number, title: string) => story(title, { kind: 'practice', task, index });
const numbers = (n: number) => Array.from({ length: n }, (_, i) => num(i + 1));

export function factAt(expr: string) {
  const [a, b, extra = 0] = expr.split(/[×÷+-]/).map(Number);
  const division = expr.includes('÷'), sign = expr.includes('-') ? '-' : '+';
  const first = division ? a / b : a * b;
  const fact = multiplicationFact(division ? first : a, b);
  const value = first + (sign === '-' ? -extra : extra);
  const text = expr.replace(/[×÷+-]/g, s => ' ' + s + ' ');
  return { a, b, first, division, extra, sign, fact, value, text, answer: text + ' = ' + value };
}
export const rowY = (i: number, rows: number) => 165 + (i - (rows - 1) / 2) * Math.min(82, 313 / rows);
export const dotX = (i: number, size: number) => 362 + (i - (size - 1) / 2) * 55;
export const dishX = (i: number, n: number) => 400 + (i - (n - 1) / 2) * Math.min(146, 742 / n);

function calculate(i: number) {
  if (i === 10) {
    const { frames, add, show } = lesson('factsLife', i, '每盘放 3 个苹果，9 盘一共有几个苹果？');
    add('count', '一盘放 3 个', '用身边的事编一道题。比如每盘放三个苹果。', tap(dishX(0, 9), 160));
    add('group', '把每盘的苹果合起来', '九盘一共有几个苹果？每盘一样多，可以用乘法。', swipe([dishX(0, 9), 160], [dishX(8, 9), 160]));
    show('一种编法，问题和答案都要写清楚', '九个三，三九二十七。一共有二十七个苹果。', '每盘放 3 个苹果，9 盘一共有几个苹果？', '3 × 9 = 27（个）', '答：一共有 27 个苹果。');
    return frames;
  }
  const { a, b, division, first, extra, fact, sign, text, value, answer } = factAt(practiceExpressions[i]);
  const { frames, add, show } = lesson('factsLife', i, text + ' = □');
  if (extra) {
    add('multiply', '先算乘法', '先算' + num(a) + '乘' + num(b) + '。', swipe([194, 90], [364, 90]));
    add('result', fact, fact + '。把乘得的' + num(first) + '放到下一行。', drag([279, 90], [279, 241]));
    const word = sign === '-' ? '减' : '加';
    show('再算' + word + '法', num(first) + word + num(extra) + '等于' + num(value) + '。', answer);
  } else if (division) {
    const share = i === 4, plates = share ? b : first;
    const caption = share ? '平均分到 6 个盘里' : '每盘放 ' + b + ' 个';
    const y = share ? 112 : 160;
    add('group', caption, num(a) + '个点，' + (share ? '先给每个盘放一个。' : '每盘放' + count(b) + '个，数数能放几盘。'),
      swipe([dishX(0, plates), y], [dishX(plates - 1, plates), y]));
    if (share) {
      add('count', '每盘分得一样多', '每一轮都给每盘再放一个。', swipe([dishX(0, plates), 112], [dishX(0, plates), 208]));
      frames[1].counts = ['一个', '两个', '三个'];
    } else frames[0].counts = numbers(plates);
    show(share ? '每盘 3 个' : '正好放 ' + first + ' 盘', fact + '，' + num(a) + '除以' + num(b) + '得' + num(first) + '。', answer);
  } else {
    const top = rowY(0, b);
    if (i === 0) {
      add('count', '先看一行', '一行摆九个点。', swipe([dotX(0, a), top], [dotX(a - 1, a), top]));
      frames[0].counts = numbers(a);
    }
    add('group', '每行 ' + a + ' 个', '每行' + num(a) + '个，数一数有几行。', swipe([362, top], [362, rowY(b - 1, b)]));
    frames.at(-1)!.counts = numbers(b);
    show(b + ' 个 ' + a, count(b) + '个' + num(a) + '，' + fact + '。' + (i === 2 ? '交换两个乘数，积不变。' : ''), answer);
  }
  return frames;
}

export const cardAt = (i: number): Point => [76 + (i % 10) * 72, i < 10 ? 54 : 134];
function classify(i: number) {
  const { frames, add, show } = lesson('classify', i, ['试着按位数分两类', '把分类标准写进表里', '数一数，填张数', '一位数的卡片还能怎样分'][i]);
  if (!i) {
    add('group', '看看卡片上的数', '我们试着按位数分。数字一，只占一位。', drag(cardAt(0), [280, 260]));
    add('group', '10 用两个数字写', '十要用两个数字写，放到另一类。', drag(cardAt(9), [560, 260]));
    show('这是一种分法', '按位数分，一位数一类，两位数一类。', '一位数和两位数');
  } else if (i === 1) {
    add('fact', '9 和 10 分开放', '九是一位数，十是两位数。把两类的名字写在第一行。', swipe([320, 230], [600, 230]));
    show('表头写清楚两类的名字', '第一行写类别、一位数、两位数。', '类别　一位数　两位数');
  } else if (i === 2) {
    add('count', '从 1 数到 9', '一到九，一共九张一位数卡片。', swipe(cardAt(0), cardAt(8)));
    add('count', '10 也要算进去', '下排有十张两位数的卡片，别漏掉上排的十。', tap(...cardAt(9)));
    show('合起来正好 20 张', '十到二十，共十一张。九加十一，二十张都在。', '张数　9　11');
  } else {
    add('group', '只看 1 到 9，按形状再分', '把三角形的卡片放到一起。', drag(cardAt(0), [84, 244]));
    add('group', '圆形也放在一起', '五和八都是圆形，剩下的卡片都有四条边。', drag(cardAt(4), [363, 244]));
    show('3 + 2 + 4 = 9', '三张三角形，两张圆形，四张四边形。合起来还是九张。', '三角形 3 张，圆形 2 张，四边形 4 张。');
  }
  return frames;
}

export const sachetAt = (r: number, c: number, rows: boolean): Point =>
  [rows ? 106 + 84 * c : 135 + 106 * c, rows ? 72 + 96 * r : 62 + 68 * r];
function sachets(i: number) {
  const { frames, add, show } = lesson('sachets', i, ['每行 8 个，有 3 行，一共有多少个？', '24 个平均穿成 6 串，每串几个？', '24 个，每 4 个穿一串，可以穿几串？'][i]);
  if (!i) {
    add('count', '一行有 8 个', '从左到右，数一行香包。', swipe(sachetAt(0, 0, true), sachetAt(0, 7, true)));
    frames[0].counts = numbers(8);
    add('group', '一行是一个 8', '每行八个，数一数有几个八。', swipe(sachetAt(0, 3, true), sachetAt(2, 3, true)));
    frames[1].counts = ['一个八', '两个八', '三个八'];
    show('3 个 8', '三八二十四，一共有二十四个香包。', '8 × 3 = 24（个）', '答：一共有 24 个。');
  } else {
    const across = swipe(sachetAt(0, 0, false), sachetAt(0, 5, false));
    const down = swipe(sachetAt(0, 0, false), sachetAt(3, 0, false));
    if (i === 1) {
      add('group', '先穿一轮', '六根绳子，每根先穿一个。', across);
      add('count', '每轮都一样多', '照这样穿下去，看看一共穿了几轮。', down);
      frames[1].counts = ['一轮', '两轮', '三轮', '四轮'];
      show('平均分成 6 串，求每串几个', '穿了四轮。二十四除以六等于四，每串四个。', '24 ÷ 6 = 4（个）', '答：每串 4 个。');
    } else {
      add('group', '先穿一串', '这次每四个穿成一串。', down);
      add('count', '数一数有几串', '每串都有四个，数数穿了几串。', across);
      frames[1].counts = numbers(6);
      show('每 4 个一串，求串数', '二十四里面有六个四。二十四除以四等于六，穿成六串。', '24 ÷ 4 = 6（串）', '答：可以穿 6 串。');
    }
  }
  return frames;
}

export const matchAt = (i: number): Point => [i < 5 ? 194 : 606, 44 + i % 5 * 63];
export function matchRoute(i: number) {
  const item = factAt(matchExpressions[i]);
  const row = matchRhymes.indexOf(item.fact);
  const to: Point = [i < 5 ? 314 : 486, matchAt(row)[1]];
  return { ...item, row, from: matchAt(i), to };
}

// 等号已经印在题里时要补运算。遇到比较式先求积或商，再把大口朝向较大的数。
export function symbolAt(i: number) {
  const [left, right] = symbolPairs[i];
  if (right.includes('=')) {
    const [b, result] = right.split('=').map(Number), a = Number(left);
    const times = a * b === result;
    return { left, right, operation: true, mark: times ? '×' : '÷', source: times ? 284 : 516,
      caption: multiplicationFact(times ? a : result, b),
      speech: num(a) + (times ? '乘' : '除以') + num(b) + '等于' + num(result) + '。' };
  }
  const { value, fact, division } = factAt(left);
  const sign = Math.sign(value - Number(right));
  return { left, right, operation: false, value, mark: sign === 0 ? '=' : sign > 0 ? '>' : '<',
    source: 400 - sign * 170, caption: fact + '，左边得 ' + value,
    speech: fact + '，' + (division ? '商' : '积') + '是' + num(value) + '。' };
}
function symbols(i: number) {
  const { left, right, operation, value, mark, source, caption, speech } = symbolAt(i);
  const { frames, add, show } = lesson('symbols', i, '第 ' + (i + 1) + ' 个圆圈');
  if (operation) add('ready', '找一找等号', '已经有了等号，圆圈里要填运算符号。', tap(589, 122));
  else add('count', '先算圆圈左边', '先算出左边的数，再和右边比大小。', swipe([130, 128], [298, 128]));
  add('move', caption, speech, drag([source, 290], [400, 84]));
  const relation = mark === '=' ? '等于' : mark === '>' ? '大于' : '小于';
  const note = mark === '=' ? '两边一样大' : mark === '>' ? '大口朝左' : '大口朝右';
  show(operation ? '填' + (mark === '×' ? '乘号' : '除号') : note,
    operation ? (mark === '×' ? '六个六，正好三十六，填乘号。' : '三十里有五个六，填除号。')
      : num(value!) + relation + num(Number(right)) + '，' + note + '。',
    left + ' ' + mark + ' ' + right);
  return frames;
}

/** 先动整十，再动个位。退位时把个位的减数拆开，手势经过整十数时停一次。 */
export function mixedAt(i: number) {
  const item = factAt(mixedExpressions[i]), { first, extra, sign } = item;
  const tens = extra - extra % 10, ones = extra % 10;
  const delta = sign === '-' ? -1 : 1;
  const steps = [tens, ...(delta < 0 && first % 10 < ones ? [first % 10, ones - first % 10] : [ones])].filter(Boolean);
  let n = first;
  const jumps = steps.map((d, j) => {
    const old = n;
    n += d * delta;
    const x = (k: number) => 400 + delta * (k - steps.length / 2) * (steps.length === 1 ? 340 : 202);
    return { old, d, n, from: x(j), to: x(j + 1) };
  });
  return { ...item, jumps };
}
function mixed(i: number) {
  const { a, b, fact, text, first, extra, sign, value, answer, jumps } = mixedAt(i);
  const { frames, add, show } = lesson('mixed', i, text + ' = □');
  add('multiply', '先算乘法', '先算' + num(a) + '乘' + num(b) + '。', swipe([145, 115], [355, 115]));
  const word = sign === '-' ? '减' : '加';
  // 备课还提供凑整补回的办法。孩子指着画面问时，老师要知道已经走过哪些箭头。
  let path = String(first);
  for (const [j, { old, d, n, from, to }] of jumps.entries()) {
    const bridge = j < jumps.length - 1 && n % 10 === 0;
    const part = d === extra ? '再' : j ? '还要' : '先';
    const hint = bridge ? '先减到 ' + n : d % 10 === 0 ? word + ' ' + d / 10 + ' 个十' : part + word + d;
    const speech = (j === 0 ? fact + '。' : '') + '从' + num(old) + '出发，' + part + word + num(d) + (bridge ? '到' + num(n) : '') + '。';
    const dir = Math.sign(to - from);
    add('count', hint, speech, swipe([from + dir * 48, 244], [to - dir * 48, 244]));
    frames.at(-1)!.summary += '，图上从' + path + '，这一步' + word + d;
    path += (j ? '，再' : '') + word + d + '到' + n;
  }
  show(first + ' ' + sign + ' ' + extra + ' = ' + value, num(first) + word + num(extra) + '等于' + num(value) + '。', answer);
  frames.at(-1)!.summary += '，图上从' + path;
  return frames;
}
function match(i: number) {
  const { from, to, a, b, division, fact, text, answer, value } = matchRoute(i);
  const { frames, add, show } = lesson('matchFacts', i, text + ' = □');
  add('move', division ? '用乘法口诀求商' : '用乘法口诀求积', division
    ? '找一句有' + num(b) + '、得' + num(a) + '的口诀。'
    : '找一句有' + num(a) + '和' + num(b) + '的口诀。', drag(from, to));
  show(fact, fact + '，' + num(a) + (division ? '除以' : '乘') + num(b) + '得' + num(value) + '。' +
    (i === 3 ? '用过的口诀，还可以再连。' : i === 7 ? '这一句连着一道乘法和两道除法。' : ''), answer);
  return frames;
}

export function practiceSteps(plan: PracticePlan, index: number) {
  switch (plan.task) {
    case 'factsLife': return calculate(index);
    case 'classify': return classify(index);
    case 'sachets': return sachets(index);
    case 'matchFacts': return match(index);
    case 'symbols': return symbols(index);
    case 'mixed': return mixed(index);
    case 'compareLengths': case 'measure': case 'lengthUnits': return lengthSteps(plan.task, index);
    case 'homes': case 'cars': case 'poultry': return situationSteps(plan.task, index);
  }
}
