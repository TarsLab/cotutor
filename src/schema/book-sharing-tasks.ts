/** 平均分题的原笔位置和勾选格式。题项个数由题面决定的任务，原书显示整组。 */
function layout(printed?: number, operation?: 'check' | 'match') {
  return { printed, operation };
}
export const sharingLayouts = {
  outing: layout(0), candy: layout(0), biscuits: layout(1), fairCandy: layout(4, 'check'),
  leaves: layout(3), packs: layout(5), oranges: layout(0), cucumbers: layout(3, 'check'), corn: layout(2),
  wheels: layout(1), cubes: layout(2), peaches: layout(2), lanterns: layout(2), counters: layout(0),
  shoots: layout(0), dots: layout(11), read: layout(0), plates: layout(0), fish: layout(2),
  terms: layout(0), stools: layout(4), carrots: layout(0), divideDots: layout(2), draw: layout(0),
  sign: layout(0), monkeys: layout(2), balloons: layout(1), recall: layout(0), map: layout(0),
  fruit: layout(0, 'match'), translate: layout(0), operators: layout(), covered: layout(),
  rabbits: layout(0), flowers: layout(0), bones: layout(0, 'match'), stories: layout(0),
  journal: layout(0),
};
export type SharingTask = keyof typeof sharingLayouts;
export const sharingTasks = Object.keys(sharingLayouts) as SharingTask[];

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
