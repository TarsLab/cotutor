/**
 * 厘米和米、身体上的尺子的格序和作答方式，逐问跟学、书上作答和交卷共用。
 * 实测数据留在原书，notes 只核对记录格数量，不为孩子的物品预设尺寸。
 */
import type { ItemList } from './book-exercise-slots.ts';
export type DistanceMode = 'digits' | 'unit' | 'sign' | 'select' | 'check' | 'tick' | 'line' | 'join' | 'match' | 'observe';

function layout<M extends DistanceMode>(mode: M, groups: number[], fields: number[][], printed = 0, notes = 0, list?: ItemList) {
  return { mode, groups, fields, printed, notes, list };
}
function observe(n: number, notes = 0) {
  return layout('observe', [], Array.from({ length: n }, () => []), 0, notes);
}
function unitItems(revisit = false) {
  return layout('unit', [], [], 0, 0, { key: 'examples', intro: true, revisit });
}
const lengthLayouts = {
  spans: layout('select', [3], [[], [], [], [0], [], [], [1], [2]]),
  centimeter: layout('digits', [1], [[], [], [], [], [], [], [], [0], []], 1),
  pace: observe(2),
  pencil: layout('digits', [1], [[], [], [0]], 1),
  align: layout('select', [3], [[], [0], [1], [2]]),
  fingers: layout('tick', [2], [[], [0], [1]]),
  board: layout('select', [3], [[], [], [0], [1], [2]]),
  meter: layout('digits', [2], [[], [], [], [0], [1]]),
  height: observe(4, 3),
  bench: layout('check', [2, 2, 2], [[], [0, 1], [2, 3], [4, 5]], 6),
  footprints: layout('digits', [2], [[], [0], [], [1]], 2),
  longest: layout('digits', [1], [[], [], [], [0]], 1),
  compare: layout('sign', [], [], 0, 0, { key: 'pairs' }),
  crayon: layout('digits', [2], [[], [0], [], [1]], 2),
  rope: observe(2),
  readings: layout('check', [3], [[], [0], [1], [2]], 3),
  estimate: observe(11, 10),
  cut: layout('digits', [3], [[0], [1], [2]]),
  tools: layout('select', [4], [[], [0], [1], [2], [3]]),
  tilt: layout('select', [3], [[], [], [], [], [0], [1], [2], []]),
  draw: layout('line', [1], [[], [], [0], []]),
  straight: layout('select', [4], [[], [0], [1], [2], [3]]),
  sides: layout('digits', [3], [[], [0], [1], [2]], 3),
  boat: layout('join', [3, 1], [[], [0], [1], [2], [3]]),
  copy: layout('line', [1], [[], [0], []]),
  flag: layout('tick', [3], [[], [0], [1], [2], []]),
  pole: layout('select', [2], [[], [], [0], [], [1], []]),
  units: unitItems(true),
  edges: observe(3, 4),
  blocks: layout('digits', [2], [[], [0], [1], []]),
  objects: unitItems(),
  crossing: layout('digits', [1], [[0], [0], [], [], [], []], 1),
  recall: layout('digits', [2], [[], [0], [], [1], []]),
  organize: observe(6),
  strips: layout('digits', [2], [[], [0], [], [1]], 2),
  clip: layout('digits', [2], [[], [0], [], [1]], 2),
  rectangle: layout('digits', [2, 2, 4], [[], [0, 1], [2, 3], [4, 5, 6, 7]], 8),
  practice: observe(7),
  count: layout('digits', [3], [[], [0], [1], [2]], 3),
  chooseUnit: unitItems(),
  chain: observe(3, 2),
  half: layout('digits', [2], [[], [0], [1]]),
  golomb: layout('line', [6], [[], [0], [1], [2], [3], [4], [5]]),
  reflection: observe(3),
};
export const bodyLayouts = {
  clothing: layout('select', [3], [[], [0], [1], [2]]),
  bodyRecord: observe(8, 9),
  stride: layout('select', [2], [[0], [1], []]),
  bodyUnits: layout('select', [7], [[], [0], [1], [2], [3], [4], [5], [6]]),
  partners: observe(8, 8),
  fit: layout('match', [3], [[], [0], [1], [2]]),
  objectRecord: observe(6, 8),
  heads: layout('digits', [5], [[], [], [0], [1], [2], [3], [4]]),
  ancient: layout('select', [3], [[], [0], [1], [2]]),
};
export const distanceLayouts = { ...lengthLayouts, ...bodyLayouts };
export type DistanceTask = keyof typeof distanceLayouts;
export const distanceTasks = Object.keys(distanceLayouts) as DistanceTask[];

export function distanceOperation(task: DistanceTask) {
  const { mode } = distanceLayouts[task];
  if (mode === 'select' || mode === 'check' || mode === 'tick' || mode === 'line' || mode === 'join' || mode === 'match') return mode;
}
