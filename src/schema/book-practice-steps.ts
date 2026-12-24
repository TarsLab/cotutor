/**
 * 复习练习的跟学。孩子动手数的是行、盘、轮或串，配音也按同一个单位数。
 * 连线的口诀从算式推导，连过的口诀仍可再用。图和手势共用这些落点。
 */
import type { PracticePlan } from './book-activity.ts';
import { matchExpressions, matchRhymes, mixedExpressions, practiceExpressions, symbolPairs, type PracticeTask } from './book-practice.ts';
import { drag, multiplicationFact, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import { lengthActions } from './book-length-steps.ts';
import { situationActions } from './book-situation-steps.ts';
import practice from './book-practice-v36.json' with { type: 'json' };
import situation from './book-situation-v36.json' with { type: 'json' };

export type PracticePicture = { kind: 'practice'; task: PracticeTask; index: number };
type Board = ReturnType<typeof layout>;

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

function calculate(i: number, { add, show }: Board) {
  if (i === practiceExpressions.length) {
    add('count', tap(dishX(0, 9), 160));
    add('group', swipe([dishX(0, 9), 160], [dishX(8, 9), 160]));
    show(3);
    return;
  }
  const { a, b, division, first, extra } = factAt(practiceExpressions[i]);
  if (extra) {
    add('multiply', swipe([194, 90], [364, 90]));
    add('result', drag([279, 90], [279, 241]));
  } else if (division) {
    const share = i === 4, plates = share ? b : first;
    const y = share ? 112 : 160;
    add('group', swipe([dishX(0, plates), y], [dishX(plates - 1, plates), y]), share ? undefined : plates);
    if (share) add('count', swipe([dishX(0, plates), 112], [dishX(0, plates), 208]), first);
  } else {
    const top = rowY(0, b);
    if (i === 0) add('count', swipe([dotX(0, a), top], [dotX(a - 1, a), top]), a);
    add('group', swipe([362, top], [362, rowY(b - 1, b)]), b);
  }
  show();
}

export const cardAt = (i: number): Point => [76 + (i % 10) * 72, i < 10 ? 54 : 134];
function classify(i: number, { add, show }: Board) {
  if (!i) {
    add('group', drag(cardAt(0), [280, 260]));
    add('group', drag(cardAt(9), [560, 260]));
  } else if (i === 1) {
    add('fact', swipe([320, 230], [600, 230]));
  } else if (i === 2) {
    add('count', swipe(cardAt(0), cardAt(8)));
    add('count', tap(...cardAt(9)));
  } else {
    add('group', drag(cardAt(0), [84, 244]));
    add('group', drag(cardAt(4), [363, 244]));
  }
  show();
}

export const sachetAt = (r: number, c: number, rows: boolean): Point =>
  [rows ? 106 + 84 * c : 135 + 106 * c, rows ? 72 + 96 * r : 62 + 68 * r];
function sachets(i: number, { add, show }: Board) {
  if (!i) {
    add('count', swipe(sachetAt(0, 0, true), sachetAt(0, 7, true)), 8);
    add('group', swipe(sachetAt(0, 3, true), sachetAt(2, 3, true)), 3);
  } else {
    const across = swipe(sachetAt(0, 0, false), sachetAt(0, 5, false));
    const down = swipe(sachetAt(0, 0, false), sachetAt(3, 0, false));
    add('group', i === 1 ? across : down);
    add('count', i === 1 ? down : across, i === 1 ? 4 : 6);
  }
  show(2);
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
    return { left, right, operation: true, mark: times ? '×' : '÷', source: times ? 284 : 516 };
  }
  const { value } = factAt(left);
  const sign = Math.sign(value - Number(right));
  return { left, right, operation: false, value, mark: sign === 0 ? '=' : sign > 0 ? '>' : '<',
    source: 400 - sign * 170 };
}
function symbols(i: number, { add, show }: Board) {
  const { operation, source } = symbolAt(i);
  if (operation) add('ready', tap(589, 122));
  else add('count', swipe([130, 128], [298, 128]));
  add('move', drag([source, 290], [400, 84]));
  show();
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
function mixed(i: number, { frames, add, show }: Board) {
  const { first, sign, jumps } = mixedAt(i);
  add('multiply', swipe([145, 115], [355, 115]));
  const word = sign === '-' ? '减' : '加';
  // 备课还提供凑整补回的办法。孩子指着画面问时，老师要知道已经走过哪些箭头。
  let path = String(first);
  for (const [j, { d, n, from, to }] of jumps.entries()) {
    const dir = Math.sign(to - from);
    add('count', swipe([from + dir * 48, 244], [to - dir * 48, 244]), undefined, '，图上从' + path + '，这一步' + word + d);
    path += (j ? '，再' : '') + word + d + '到' + n;
  }
  show();
  frames.at(-1)!.note = '，图上从' + path;
}

function match(i: number, { add, show }: Board) {
  const { from, to } = matchRoute(i);
  add('move', drag(from, to));
  show();
}

const actions = {
  factsLife: calculate, classify, sachets, matchFacts: match, symbols, mixed, ...lengthActions, ...situationActions,
};

export function practiceLayoutSteps({ task }: PracticePlan, index: number): LessonLayout {
  const board = layout({ kind: 'practice', task, index });
  actions[task](index, board);
  return board;
}

// 兼容没有逐问讲词的旧课包。新题稿只需配合同一套画面提供跟学帧。
const legacy = { ...practice, ...situation };
export function practiceSteps(plan: PracticePlan, index: number) {
  return legacyFrames(practiceLayoutSteps(plan, index), legacy[plan.task][index]);
}
