/**
 * 平均分和求商的作答安排。跟学、页面与批改共用这里的格序，题型不依赖页码。
 * 同一格能从多个讲解入口回看，原页留白和附卷的位置按孩子填写的顺序编号。
 */
import type { ItemList } from './book-exercise-slots.ts';
import type { AnswerKind } from './book-activity.ts';

type Layout = {
  list?: ItemList;
  groups: number[]; fields: number[][]; printed: number;
  operation?: 'check' | 'match';
};

function written(groups: number[], fields?: number[][], printed?: number, operation?: Layout['operation']): Layout {
  const total = groups.reduce((a, b) => a + b, 0);
  return { groups, fields: fields ?? Array.from({ length: total }, (_, i) => [i]), printed: printed ?? total, operation };
}
const items = (list: ItemList): Layout => ({ ...written([]), list });
const listen = (n: number) => written([], Array.from({ length: n }, () => []));
const attached = (groups: number[], fields?: number[][]) => written(groups, fields, 0);

export const sharingLayouts = {
  outing: listen(3), candy: listen(5), biscuits: written([1, 1], [[], [], [0], [0], [1]], 1),
  fairCandy: written([4], undefined, 4, 'check'), leaves: written([3], [[1], [2], [0]]),
  packs: written([2, 3]), oranges: listen(5), cucumbers: written([3], undefined, 3, 'check'),
  corn: written([2]), wheels: written([1], [[], [0]]), cubes: written([1, 1], [[], [0], [1]]),
  peaches: written([1, 1], [[0], [1], []]), lanterns: written([1, 1], [[], [0], [1]]), counters: listen(3),
  shoots: listen(5), dots: written([3, 4, 4], [[], [0, 1, 2], [3, 4, 5, 6], [7, 8, 9, 10]]),
  read: listen(4), plates: listen(6), fish: written([2]), terms: listen(4),
  stools: written([4], [[], [0, 1, 2, 3]]), carrots: attached([1, 2]), divideDots: written([1, 1]),
  draw: listen(2), sign: listen(2), monkeys: written([1, 1], [[0], [0], [0], [1]]),
  balloons: written([1], [[], [0]]), recall: listen(5), map: listen(5),
  fruit: written([1, 1], [[0], [1], [0], [1], [], []], 0, 'match'),
  translate: attached([1, 1, 1]), operators: items({ key: 'rows' }), covered: items({ key: 'expressions', extra: true }),
  rabbits: attached([2], [[1], [0, 1]]), flowers: attached([2, 2, 2], [[0, 1], [2, 3], [4, 5]]),
  bones: written([1, 1, 1], [[0], [1], [2], [2], [0], [1]], 0, 'match'),
  stories: attached([2]), journal: listen(2),
};
export type SharingTask = keyof typeof sharingLayouts;
export const sharingTasks = Object.keys(sharingLayouts) as SharingTask[];

export function sharingKind(task: SharingTask, i: number): AnswerKind {
  if (task === 'operators' || task === 'stools' && i === 1) return 'character';
  if (task === 'divideDots' || task === 'carrots' || task === 'translate' || task === 'stories' ||
      (task === 'rabbits' || task === 'flowers') && i % 2 === 0) return 'equation';
  return 'digits';
}

// 勾选题用一整组选择作答。孩子选过后留下的空括号要能与尚未作答区分开来。
// 画钩保留实际字形，空括号用单点占位，回显原书时不画该点。
type Ink = [number, number][][];
export function checkInk(checked: boolean): Ink {
  return checked ? [[[92, 496], [350, 780], [904, 158]]] : [[[0, 0]]];
}
export function readCheck(ink?: Ink): boolean | undefined {
  if (ink?.length !== 1) return;
  for (const checked of [true, false]) {
    const path = checkInk(checked)[0];
    if (ink[0].length === path.length && path.every(([x, y], i) => ink[0][i][0] === x && ink[0][i][1] === y)) return checked;
  }
}
