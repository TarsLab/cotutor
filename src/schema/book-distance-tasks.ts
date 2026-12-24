/**
 * 厘米和米的格序和作答方式，逐问跟学、书上作答和交卷共用。
 * 实测数据留在原书，notes 只核对记录格数量，不为孩子的物品预设尺寸。
 */
export type DistanceMode = 'digits' | 'unit' | 'sign' | 'select' | 'check' | 'tick' | 'line' | 'join' | 'observe';

function layout<M extends DistanceMode>(mode: M, groups: number[], fields: number[][], printed = 0, notes = 0) {
  return { mode, groups, fields, printed, notes };
}
function observe(n: number, notes = 0) {
  return layout('observe', [], Array.from({ length: n }, () => []), 0, notes);
}
export const distanceLayouts = {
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
  compare: layout('sign', [3], [[0], [1], [2]], 3),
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
  units: layout('unit', [3], [[], [0], [1], [2], []], 3),
  edges: observe(3, 4),
  blocks: layout('digits', [2], [[], [0], [1], []]),
  objects: layout('unit', [4], [[], [0], [1], [2], [3]], 4),
  crossing: layout('digits', [1], [[0], [0], [], [], [], []], 1),
  recall: layout('digits', [2], [[], [0], [], [1], []]),
  organize: observe(6),
  strips: layout('digits', [2], [[], [0], [], [1]], 2),
  clip: layout('digits', [2], [[], [0], [], [1]], 2),
  rectangle: layout('digits', [2, 2, 4], [[], [0, 1], [2, 3], [4, 5, 6, 7]], 8),
  practice: observe(7),
  count: layout('digits', [3], [[], [0], [1], [2]], 3),
  chooseUnit: layout('unit', [6], [[], [0], [1], [2], [3], [4], [5]], 6),
  chain: observe(3, 2),
  half: layout('digits', [2], [[], [0], [1]]),
  golomb: layout('line', [6], [[], [0], [1], [2], [3], [4], [5]]),
  reflection: observe(3),
};
export type DistanceTask = keyof typeof distanceLayouts;
export const distanceTasks = Object.keys(distanceLayouts) as DistanceTask[];

export function distanceOperation(task: DistanceTask) {
  const { mode } = distanceLayouts[task];
  if (mode === 'select' || mode === 'check' || mode === 'tick' || mode === 'line' || mode === 'join') return mode;
}
