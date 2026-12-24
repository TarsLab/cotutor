/**
 * 小讲堂和一层示意图。树、雪和青苔只作观察线索，分清能看到的现象与待核对的猜想。
 * 读图时只描述图上的位置与符号，路线箭头和标北三角是两种记号。
 */
import { drag, swipe, tap, type Point, type Action } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';

export type Enquiry = { view: 'research' | 'clues' | 'floor'; index: number };
export const researchPoints: Point[] = [[144, 161], [400, 161], [656, 161]];
export const floorPoint = {
  room: [637, 91], north: [730, 29], corridor: [637, 162], west: [95, 162],
  top: [42, 91], bottom: [42, 277], print: [306, 264], water: [508, 264], south: [406, 284],
} satisfies Record<string, Point>;

function research(i: number): Action[] {
  const [a, , b] = researchPoints;
  switch (i) {
    case 1: return [swipe([175, 234], [175, 129]), drag([691, 170], [590, 69])];
    case 2: return [swipe([89, 130], [335, 130]), swipe([460, 170], [688, 170])];
    case 3: return [tap(...a), swipe(researchPoints[1], b)];
    case 4: return [tap(400, 65), drag([400, 65], [505, 170])];
    default: return [swipe(a, b)];
  }
}

function nature(i: number): Action[] {
  switch (i) {
    case 1: return [tap(415, 143)];
    case 2: return [swipe([173, 129], [500, 129]), tap(635, 170)];
    case 3: return [tap(199, 152), swipe([199, 152], [601, 152])];
    case 4: return [tap(254, 147), swipe([254, 147], [618, 147])];
    case 5: return [tap(198, 165), swipe([198, 165], [597, 165])];
    default: return [swipe([100, 162], [700, 162])];
  }
}

function diagram(i: number): Action[] {
  const p = floorPoint;
  switch (i) {
    case 0: return [tap(...p.room)];
    case 1: return [tap(...p.north)];
    case 2: return [tap(...p.room), swipe(p.room, p.corridor)];
    case 3: return [swipe(p.corridor, p.west)];
    case 4: return [swipe(p.top, p.bottom)];
    default: return [swipe(p.print, p.water), swipe([406, 204], p.south)];
  }
}

export function enquiry(view: Enquiry['view'], index: number) {
  const moves = (view === 'research' ? research : view === 'clues' ? nature : diagram)(index);
  const result = layout({ kind: 'campus', view, index });
  for (const action of moves) result.add('ready', action);
  result.show();
  return result;
}
