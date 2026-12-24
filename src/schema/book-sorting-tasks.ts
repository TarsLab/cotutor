/**
 * 分类与整理的格序。原书表格、附卷操作与讲解共享编号，一步可以只观察。
 * 数树叶和圈交通工具时，原书只留了写数格，另存点涂或圈选的原笔。
 */
import type { AnswerKind } from './book-activity.ts';

const range = (n: number, first = 0) => Array.from({ length: n }, (_, i) => i + first);
function layout(groups: number[], fields: number[][], printed = range(groups.reduce((a, b) => a + b, 0)), names: number[] = []) {
  return { groups, fields, printed, names };
}
export const sortingLayouts = {
  balloons: layout([3], [[], [], [], [], range(3)], []),
  life: layout([], [[], [], []]),
  leaves: layout([2, 2, 2, 2], [[], [0, 1], [2, 3], [4, 5], [6, 7]], [0, 2, 4, 6]),
  vegetables: layout([5], [[], [0], [1], [2], [3], [4], range(5), []], []),
  people: layout([2, 4], [[], [], [0, 1], range(4, 2), []], range(6), [2, 3]),
  clothes: layout([4], [[], [0, 1], [2, 3]], range(4), [0, 1]),
  animals: layout([4], [[], range(4), []], range(4), [0, 1]),
  buttons: layout([18], [[], [], [], range(18)], []),
  pairs: layout([8], [[], [], [5], range(8)], []),
  cards: layout([6], [[], range(6), []], range(6), range(3)),
  vehicles: layout([9], [range(4, 1), [0, ...range(4, 5)]], [0]),
  bag: layout([], [[], []]),
  votes: layout([5], [[], [0], [1], [2], [3], [4], [], []]),
  signs: layout([3, 8], [[], [0], [1], [2], range(3), range(8, 3), []], range(11), range(5, 3)),
  differences: layout([6], [[], [], range(6), []], range(6), range(4)),
  classmates: layout([], [[], []]),
  shapes: layout([6], [[], range(6), [], [], []], range(6), range(4)),
  journal: layout([], [[], []]),
};
export type SortingTask = keyof typeof sortingLayouts;
export const sortingTasks = Object.keys(sortingLayouts) as SortingTask[];
export const sortingOperation = (task: SortingTask) => task === 'buttons' || task === 'pairs';
export const sortingMark = (task: SortingTask, i: number) =>
  sortingOperation(task) || (task === 'leaves' && i % 2 === 1) || (task === 'vehicles' && i > 0);
export function sortingKind(task: SortingTask, i: number): AnswerKind {
  return sortingLayouts[task].names.includes(i) ? 'fact' : 'digits';
}
