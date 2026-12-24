/**
 * 复习练习共用的原题和作答位置，供讲稿校验、跟学、答卷和家庭服务使用。
 * 多个单元的连线共用端点编号，能有多条线连到同一句，也能有多余选项。屏幕坐标不进答卷。
 */
import type { PracticeMaterial } from './book-practice-source.ts';
import { parseArithmetic } from './book-arithmetic.ts';

export const practiceTasks = ['factsLife', 'classify', 'sachets', 'matchFacts',
  'symbols', 'mixed', 'compareLengths', 'measure', 'lengthUnits', 'homes', 'cars', 'poultry'] as const;
export type PracticeTask = typeof practiceTasks[number];

const matchRows = 10;
const oneAtATime = (n: number) => Array.from({ length: n }, (_, i) => [i]);
export const practiceGroups: Record<PracticeTask, number[]> = {
  factsLife: [4, 3, 3, 2], classify: [6], sachets: [5, 5, 5], matchFacts: Array(matchRows).fill(2),
  symbols: [4, 4], mixed: [3, 3], compareLengths: [1, 1], measure: [1, 1], lengthUnits: [2, 1, 1, 1],
  homes: [4, 4], cars: [5, 5], poultry: [2, 2, 2],
};
export const practiceFields: Record<PracticeTask, number[][]> = {
  factsLife: [...oneAtATime(10), [10, 11]],
  classify: [[], [0, 1, 2], [3, 4, 5], []],
  sachets: [0, 5, 10].map(i => [i, i + 1, i + 2, i + 3, i + 4]),
  matchFacts: Array.from({ length: matchRows }, (_, i) => [2 * i, 2 * i + 1]),
  symbols: oneAtATime(8), mixed: oneAtATime(6),
  compareLengths: [[0], [1]], measure: oneAtATime(2), lengthUnits: oneAtATime(5),
  homes: [[], [], [0, 4], [1, 5], [2, 6], [3, 7]],
  cars: [[], [0], [1], [2], [3], [4], [], [], [5], [6], [7], [8], [9]],
  poultry: [[], [0, 1], [], [2, 3], [4, 5]],
};

// 一位数卡片按图形再分。编号随物件在图上的顺序，转动不改变形状。
export function cardGroups(cards: { shape: string }[]) {
  const groups: number[][] = [[], [], []];
  cards.slice(0, 9).forEach(({ shape }, i) => groups[shape === '三角形' ? 0 : shape === '圆形' ? 1 : 2].push(i));
  return groups;
}

export function carTotals({ kinds, rows }: { kinds: { sign: boolean }[]; rows: number[][] }) {
  const all = rows.flat(), counts = kinds.map((_, i) => all.filter(k => k === i).length);
  return { counts, total: all.length, signed: all.filter(k => kinds[k].sign).length };
}

// 房号按原图的格序。四间房各在中心的一侧，示范住户不限制孩子的安排。
export function homeRooms<T extends { at: [number, number] }>({ rooms }: { rooms: T[] }) {
  return rooms.map(r => {
    const [x, y] = r.at, vertical = Math.abs(y - 50) > Math.abs(x - 50);
    const side = vertical ? y < 50 ? '上' : '下' : x < 50 ? '左' : '右';
    return { ...r, side, direction: { 上: '北', 下: '南', 左: '西', 右: '东' }[side] };
  });
}

// 单位只在跟学的本帧示范出现时才画，独立答卷无需读取标准答案。
export const demoUnits = (demo?: string[]) => demo?.[0]?.match(/厘米|米/g) ?? [];

// 小兔、兔子、兔的家等写法算同一位住户。
export const animalName = (name: string) => name.replace(/的?家$/, '').replace(/^小(?=.)/, '').replace(/(.)子$/, '$1');

// 等号已印好时补运算符，否则比较两边。制稿、手势和交卷共用唯一解。
export function practiceSymbol([left, right]: [string, string]) {
  if (right.includes('=')) {
    if (!/^[1-9]\d?$/.test(left) || !/^[1-9]=[1-9]\d?$/.test(right)) return;
    const [operand, answer] = right.split('=');
    const ops = (['×', '÷'] as const).filter(op => parseArithmetic(left + op + operand)?.result === Number(answer));
    if (ops.length === 1) return ops[0];
  } else {
    const parsed = parseArithmetic(left);
    if (!parsed || !['×', '÷'].includes(parsed.op) || !/^\d{1,2}$/.test(right)) return;
    return parsed.result === Number(right) ? '=' : parsed.result > Number(right) ? '>' : '<';
  }
}

export function poultryCounts({ chickens: [a, b], duckKinds, each }: {
  chickens: number[]; duckKinds: number; each: number;
}) {
  return { chickens: a + b, ducks: duckKinds * each };
}

export function poultryStem({ owner, chickens: [a, b], duckKinds, each, words }: PracticeMaterial['poultry']) {
  const { animals: [first, second], unit } = words;
  return owner + '家养了两种不同的' + first + '，一种有 ' + a + ' ' + unit + '，另一种有 ' + b + ' ' + unit +
    '。还养了 ' + duckKinds + ' 种不同的' + second + '，每种有 ' + each + ' ' + unit + '。';
}

export function comparisonLabel({ words: { items: [long, short] } }: PracticeMaterial['compareLengths'], i: number) {
  return i ? long + '比' + short + '长' : short + '比' + long + '短';
}

/** 每行依次给出起点和对应项。备选区按所列行号排版，额外的文字项只供辨别，不画线。 */
export function matchBoard(rows: [string, string][], order: (number | string)[]) {
  const sources = rows.map(([source]) => source);
  const targets = order.map(item => typeof item === 'number' ? rows[item]?.[1] : item);
  if (targets.some(item => !item) || new Set(targets).size !== targets.length || rows.some(([, item]) => !targets.includes(item)))
    throw new Error('连线的备选项应完整且不重复');
  return { sources, targets, column: (row: number) => targets.indexOf(rows[row][1]) };
}

export function encodeMatch(index: number, choices = matchRows / 2): [number, number][][] {
  return Number.isInteger(index) && index >= 0 && index < choices ? [[[998, index]]] : [];
}
export function decodeMatch(ink?: [number, number][][], choices = matchRows / 2): number {
  if (ink?.length !== 1 || ink[0].length !== 1 || ink[0][0][0] !== 998) return -1;
  const index = ink[0][0][1];
  return Number.isInteger(index) && index >= 0 && index < choices ? index : -1;
}
