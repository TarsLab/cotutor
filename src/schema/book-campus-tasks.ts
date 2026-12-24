/**
 * 校园小导游的作答顺序与讲稿入口。记录单前两行核对方向，最后一行记录自己的校园，
 * 保留原书笔迹，不进答卷。方向牌、读图和路线都按孩子选择的图上位置保存。
 */
import type { CampusData } from './book-campus-source.ts';
import { directions, hands, sides } from './book-campus-material.ts';

function layout(groups: number[], fields: number[][], printed = 0) {
  return { groups, fields, printed };
}
export const campusLayouts = {
  facing: layout([3], [[], [], [0], [1], [], [2]]),
  sunrise: layout([4, 1], [[], [0], [1, 2, 3], [4]]),
  record: layout([3, 4], [[], [0], [1], [2], [3, 4], [5, 6], []], 7),
  makeCard: layout([4], [[0], [1, 2, 3], []]),
  rotate: layout([4, 3], [[], [0], [1], [2], [3], [], [], [4, 5, 6]]),
  map: layout([3], [[0], [1, 2], []]),
  plan: layout([5, 3, 2], [[0], [1, 2, 3, 4], [5, 6], [7], [8, 9]]),
  host: layout([], [[], [], [], [], []]),
  research: layout([], [[], [], [], [], [], []]),
  clues: layout([1, 1, 1, 1], [[], [0], [1], [2], [3], []]),
  floor: layout([6], [[0], [1], [2], [3], [4], [5]]),
};
export type CampusTask = keyof typeof campusLayouts;
export const campusTasks = Object.keys(campusLayouts) as CampusTask[];
export function campusOptions({ task, material: m }: CampusData, index: number) {
  switch (task) {
    case 'facing': return index < 2 ? hands : directions;
    case 'rotate': return index < 4 ? sides : directions;
    case 'plan': return m.sites.map(site => site.name);
    case 'clues': case 'floor': return m.items[index]?.options ?? [];
    case 'sunrise': case 'makeCard': case 'map': return directions;
    default: return [];
  }
}
