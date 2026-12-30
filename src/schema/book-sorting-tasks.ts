/** 分类题的原书格序与操作笔迹上限。names 标识名称格，printed 标识需要回显的原书位置。 */
export const sortingButtons = 18;
const range = (n: number, first = 0) => Array.from({ length: n }, (_, i) => i + first);
function layout(printed: number[] = [], names: number[] = []) {
  return { printed, names };
}
export const sortingLayouts = {
  balloons: layout(), life: layout(), leaves: layout([0, 2, 4, 6]), vegetables: layout(),
  people: layout(range(6), [2, 3]), clothes: layout(range(4), [0, 1]), animals: layout(range(4), [0, 1]),
  buttons: layout(), pairs: layout(), cards: layout(range(6), range(3)), vehicles: layout([0]), bag: layout(),
  votes: layout(range(5)), signs: layout(range(11), range(5, 3)), differences: layout(range(6), range(4)),
  classmates: layout(), shapes: layout(range(6), range(4)), journal: layout(),
};
export type SortingTask = keyof typeof sortingLayouts;
export const sortingTasks = Object.keys(sortingLayouts) as SortingTask[];
export const sortingOperation = (task: SortingTask) => task === 'buttons' || task === 'pairs';
export const sortingMark = (task: SortingTask, i: number) =>
  sortingOperation(task) || (task === 'leaves' && i % 2 === 1) || (task === 'vehicles' && i > 0);
