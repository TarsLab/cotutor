/**
 * 复习练习的跟学。孩子动手数的是行、盘、轮或串，配音也按同一个单位数。
 * 连线的口诀从算式推导，连过的口诀仍可再用。图和手势共用这些落点。
 */
import type { PracticePlan } from './book-activity.ts';
import { sachetQuestions } from './book-practice-combinations.ts';
import { factModel, matchPosition, parsePracticeFact } from './book-practice-lines.ts';
import { cardGroups } from './book-practice-tables.ts';
import { practiceSymbol } from './book-practice.ts';
import type { PracticeData, PracticeMaterial } from './book-practice-source.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import { lengthActions } from './book-length-steps.ts';
import { situationActions } from './book-situation-steps.ts';

export type PracticePicture = { kind: 'practice'; index: number } & PracticeData;
type Board = ReturnType<typeof layout>;

export function factAt(expr: string) {
  const item = parsePracticeFact(expr)!;
  const text = expr.replace(/[×÷+-]/g, s => ' ' + s + ' ');
  return { ...item, text, answer: text + ' = ' + item.value };
}
export const rowY = (i: number, rows: number) => 165 + (i - (rows - 1) / 2) * Math.min(82, 313 / rows);
export const dotX = (i: number, size: number) => 362 + (i - (size - 1) / 2) * 55;
export const dishX = (i: number, n: number) => 400 + (i - (n - 1) / 2) * Math.min(146, 742 / n);

function calculate(i: number, { add, show }: Board, material: PracticeMaterial['factsLife']) {
  const { expressions, example } = material;
  const plates = example[1];
  if (i === expressions.length) {
    add('count', tap(dishX(0, plates), 160));
    add('group', swipe([dishX(0, plates), 160], [dishX(plates - 1, plates), 160]));
    show(3);
    return;
  }
  const { a, b, division, first, extra } = factAt(expressions[i]);
  if (extra) {
    add('multiply', swipe([194, 90], [364, 90]));
    add('result', drag([279, 90], [279, 241]));
  } else if (division) {
    const share = factModel(material, i) === 'parts', plates = share ? b : first;
    const y = share ? 112 : 160;
    add('group', swipe([dishX(0, plates), y], [dishX(plates - 1, plates), y]), share ? undefined : plates);
    if (share) add('count', swipe([dishX(0, plates), 112], [dishX(0, plates), 208]), first);
  } else {
    const top = rowY(0, b);
    if (factModel(material, i) === 'countRows') add('count', swipe([dotX(0, a), top], [dotX(a - 1, a), top]), a);
    add('group', swipe([362, top], [362, rowY(b - 1, b)]), b);
  }
  show();
}

export const cardAt = (i: number): Point => [76 + (i % 10) * 72, i < 10 ? 54 : 134];
export function cardBoard(m: PracticeMaterial['classify'], again: boolean) {
  const groups = cardGroups(m)[again ? 'again' : 'first'];
  const width = 744 / groups.length;
  const point = (k: number, j = 0) => {
    const count = again ? groups[k].ids.length : 1;
    const cols = count * 54 <= width ? count : Math.ceil(count / 2);
    const dx = Math.min(70, (width - 16) / cols, cols < count ? 51 : 70);
    const offset = (j % cols - (Math.min(cols, count - Math.floor(j / cols) * cols) - 1) / 2) * dx;
    const at: Point = [400 + width * (k - (groups.length - 1) / 2) + offset,
      cols < count ? 249 + Math.floor(j / cols) * 51 : 267];
    return { at, scale: dx / 70 };
  };
  const ids = groups[0].ids;
  const sweep = ids.length > 1 && ids.every((id, j) => id === ids[0] + j && cardAt(id)[1] === cardAt(ids[0])[1]);
  return { groups, width, point, sweep };
}

function classify(i: number, { add, show }: Board, m: PracticeMaterial['classify']) {
  const { groups, point, sweep } = cardBoard(m, i === 3);
  if (!i || i === 3) {
    // 再分时最后一栏可随上一栏收拢，最后一帧展示分完的整组。
    const n = i === 3 ? Math.max(2, groups.length - 1) : groups.length;
    groups.slice(0, n).forEach(({ ids }, k) => add('group', drag(cardAt(ids[0]), point(k).at)));
  } else if (i === 1) {
    add('fact', swipe([280, 230], [650, 230]));
  } else {
    const first = groups[0].ids;
    if (sweep) add('count', swipe(cardAt(first[0]), cardAt(first.at(-1)!)));
    else for (const j of first) add('count', tap(...cardAt(j)));
    for (const { ids } of groups.slice(1)) add('count', tap(...cardAt(ids[0])));
  }
  show();
}

export function sachetLayout(m: PracticeMaterial['sachets'], index: number) {
  const total = m.rows * m.cols;
  const q = sachetQuestions(m)[index], strings = q.kind !== 'total';
  const cols = q.kind === 'total' ? m.cols : q.kind === 'each' ? q.parts : total / q.each;
  const rows = total / cols;
  const dx = (strings ? 530 : 588) / (cols - 1), dy = (strings ? 204 : 192) / (rows - 1);
  const point = (r: number, c: number): Point => [(strings ? 135 : 106) + c * dx, (strings ? 62 : 72) + r * dy];
  return { rows, cols, point, strings, across: q.kind !== 'parts', scale: Math.min(1, dx / 72, dy / 60) };
}
function sachets(i: number, { add, show }: Board, m: PracticeMaterial['sachets']) {
  const { rows, cols, point, strings, across } = sachetLayout(m, i);
  const right = swipe(point(0, 0), point(0, cols - 1));
  if (!strings) {
    const mid = Math.floor((cols - 1) / 2);
    add('count', right, cols);
    add('group', swipe(point(0, mid), point(rows - 1, mid)), rows);
  } else {
    const down = swipe(point(0, 0), point(rows - 1, 0));
    add('group', across ? right : down);
    add('count', across ? down : right, across ? rows : cols);
  }
  show(2);
}

// 左列、右列和口诀列各有自己的行距。单侧题面把空白让给两列之间的连线。
export function matchLane(i: number, n: number) {
  const gap = Math.min(63, 315 / n);
  return { y: 170 + (i - (n - 1) / 2) * gap, scale: gap / 63 };
}
export function matchRoute(i: number, m: PracticeMaterial['matchFacts']) {
  const item = factAt(m.expressions[i]), row = m.rhymes.indexOf(item.fact);
  const pos = matchPosition(m, i), { y, scale } = matchLane(pos.row, pos.count);
  const single = m.links.columns.some(col => !col.length);
  const middle = single ? pos.left ? 581 : 219 : 400;
  const x = single ? 308 : 194;
  const from: Point = [pos.left ? x : 800 - x, y];
  const to: Point = [middle + (pos.left ? -86 : 86), matchLane(row, m.rhymes.length).y];
  return { ...item, row, from, to, middle, scale, left: pos.left };
}

// 等号已经印在题里时要补运算。遇到比较式先求积或商，再把大口朝向较大的数。
export function symbolAt(i: number, { pairs, options }: PracticeMaterial['symbols']) {
  const [left, right] = pairs[i], mark = practiceSymbol(pairs[i])!;
  const operation = right.includes('=');
  const signs = operation ? options.operations : options.comparisons;
  const choices = signs.map((symbol, k) => ({ symbol, x: 400 + (k - (signs.length - 1) / 2) * (signs.length === 2 ? 232 : 170) }));
  return { left, right, operation, value: operation ? undefined : factAt(left).value, mark, choices,
    source: choices.find(c => c.symbol === mark)!.x };
}
function symbols(i: number, { add, show }: Board, material: PracticeMaterial['symbols']) {
  const { operation, source } = symbolAt(i, material);
  if (operation) add('ready', tap(589, 122));
  else add('count', swipe([130, 128], [298, 128]));
  add('move', drag([source, 290], [400, 84]));
  show();
}

/** 先动整十，再动个位。退位时把个位的减数拆开，手势经过整十数时停一次。 */
export function mixedAt(i: number, { expressions: mixedExpressions }: PracticeMaterial['mixed']) {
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
function mixed(i: number, { frames, add, show }: Board, material: PracticeMaterial['mixed']) {
  const { first, sign, jumps } = mixedAt(i, material);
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

function match(i: number, { add, show }: Board, material: PracticeMaterial['matchFacts']) {
  const { from, to } = matchRoute(i, material);
  add('move', drag(from, to));
  show();
}

export function practiceLayoutSteps(p: PracticePlan, index: number): LessonLayout {
  const data = { task: p.task, material: p.material } as PracticeData;
  const picture: PracticePicture = { kind: 'practice', index, ...data };
  const board = layout(picture);
  switch (p.task) {
    case 'factsLife': calculate(index, board, p.material); break;
    case 'classify': classify(index, board, p.material); break;
    case 'sachets': sachets(index, board, p.material); break;
    case 'matchFacts': match(index, board, p.material); break;
    case 'symbols': symbols(index, board, p.material); break;
    case 'mixed': mixed(index, board, p.material); break;
    case 'compareLengths': lengthActions.compareLengths(index, board, p.material); break;
    case 'measure': lengthActions.measure(index, board, p.material); break;
    case 'lengthUnits': lengthActions.lengthUnits(index, board, p.material); break;
    case 'homes': situationActions.homes(index, board, p.material); break;
    case 'cars': situationActions.cars(index, board, p.material); break;
    case 'poultry': situationActions.poultry(index, board, p.material); break;
  }
  return board;
}
