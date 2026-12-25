/**
 * 复习练习共用的原题和作答位置，供讲稿校验、跟学、答卷和家庭服务使用。
 * 多个单元的连线共用端点编号，能有多条线连到同一句，也能有多余选项。屏幕坐标不进答卷。
 */
import type { PracticeMaterial, PracticeSourceMaterial } from './book-practice-source.ts';
import { parseArithmetic } from './book-arithmetic.ts';

export const practiceTasks = ['factsLife', 'classify', 'sachets', 'matchFacts',
  'symbols', 'mixed', 'compareLengths', 'measure', 'lengthUnits', 'homes', 'cars', 'poultry'] as const;
export type PracticeTask = typeof practiceTasks[number];

const oneAtATime = (n: number) => Array.from({ length: n }, (_, i) => [i]);
type FixedTask = Exclude<PracticeTask, 'classify' | 'homes' | 'cars' | 'matchFacts' | 'symbols' | 'mixed' | 'measure'>;
const practiceGroups: Record<FixedTask, number[]> = {
  factsLife: [4, 3, 3, 2], sachets: [5, 5, 5], compareLengths: [1, 1], lengthUnits: [2, 1, 1, 1],
  poultry: [2, 2, 2],
};
const practiceFields: Record<FixedTask, number[][]> = {
  factsLife: [...oneAtATime(10), [10, 11]],
  sachets: [0, 5, 10].map(i => [i, i + 1, i + 2, i + 3, i + 4]),
  compareLengths: [[0], [1]], lengthUnits: oneAtATime(5),
  poultry: [[], [0, 1], [], [2, 3], [4, 5]],
};

// 原稿可在组内调换存档位置。分组长度和每个起点所需的格数按图中材料复核。
export function practiceMapping(task: PracticeTask, data: PracticeSourceMaterial | undefined, groups: string[][]) {
  const index = (n: number, offset = 0) => Array.from({ length: n }, (_, i) => offset + i);
  if (task === 'matchFacts') {
    const n = data && 'rhymes' in data ? data.expressions.length : groups.length;
    return { sizes: Array<number>(n).fill(2), fields: index(n).map(i => [2 * i, 2 * i + 1]), order: 'pairs' as const };
  }
  if (task === 'measure') {
    const n = data && 'segments' in data ? data.segments.length : groups.length;
    return { sizes: Array<number>(n).fill(1), fields: oneAtATime(n), order: 'slots' as const };
  }
  if (task === 'symbols' || task === 'mixed') {
    const n = task === 'symbols' && data && 'pairs' in data ? data.pairs.length
      : task === 'mixed' && data && 'expressions' in data ? data.expressions.length : groups.flat().length;
    return { sizes: groups.map(row => row.length), fields: oneAtATime(n), order: 'slots' as const };
  }
  if (task === 'classify') {
    const n = data && 'cards' in data && data.words ? data.words.first.bins.length + 1 : (groups[0]?.length ?? 0) / 2;
    return { sizes: [2 * n], fields: [[], index(n), index(n, n), []], order: 'groups' as const };
  }
  if (task === 'homes') {
    const n = data && 'rooms' in data ? data.rooms.length : groups[0]?.length ?? 0;
    return { sizes: [n, n], fields: [[], [], ...index(n).map(i => [i, i + n])], order: 'groups' as const };
  }
  if (task === 'cars') {
    const n = data && 'kinds' in data ? data.kinds.length : groups[0]?.length ?? 0;
    const second = data && 'headings' in data ? 2 * data.headings.length - 1 : groups[1]?.length ?? 0;
    return { sizes: [n, second], fields: [[], ...oneAtATime(n), [], [], ...index(second, n).map(i => [i])], order: 'groups' as const };
  }
  return { sizes: practiceGroups[task], fields: practiceFields[task], order: 'fixed' as const };
}

// 单位只在跟学的本帧示范出现时才画，独立答卷无需读取标准答案。
export const demoUnits = (demo?: string[]) => demo?.[0]?.match(/厘米|米/g) ?? [];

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

export function encodeMatch(index: number, choices: number): [number, number][][] {
  return Number.isInteger(index) && index >= 0 && index < choices ? [[[998, index]]] : [];
}
export function decodeMatch(ink: [number, number][][] | undefined, choices: number): number {
  if (ink?.length !== 1 || ink[0].length !== 1 || ink[0][0][0] !== 998) return -1;
  const index = ink[0][0][1];
  return Number.isInteger(index) && index >= 0 && index < choices ? index : -1;
}
