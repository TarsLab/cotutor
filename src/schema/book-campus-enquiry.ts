/**
 * 小讲堂和一楼示意图。四种自然线索可换序，观察动作跟着画面走。
 * 房间与走廊按同一套坐标画图和指读，只描述书上这幅图。
 */
import { drag, swipe, tap, type Point, type Action } from './book-lesson-story.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import type { CampusMaterial } from './book-campus-source.ts';

type Study = 'research' | 'clues' | 'floor';
export type Enquiry = { [K in Study]: { view: K; index: number; material: CampusMaterial[K] } }[Study];
export const researchPoints: Point[] = [[144, 161], [400, 161], [656, 161]];

// 下排中间留出通往另一扇门的空位。侧门在右时水平翻转房间和路线，文字保持正向。
export function floorLayout(m: CampusMaterial['floor']) {
  const x = (n: number) => m.arrow === '左' ? n : 800 - n;
  const row = (names: string[], xs: number[], y: number) => names.map((name, i) => {
    const w = xs[i + 1] - xs[i], left = Math.min(x(xs[i]), x(xs[i + 1]));
    return { name, left, y, w, center: Math.round(left + w / 2) };
  });
  const upper = row(m.upper, [117, 198, 283, 366, 432, 507, 588, 683, 766], 47);
  const lower = row([...m.lower.slice(0, 2), '', ...m.lower.slice(2)], [117, 252, 368, 444, 562, 667, 766], 222);
  const rooms = [...upper, ...lower].filter(r => r.name);
  const target = rooms.find(r => r.name === m.room)!;
  const arrows = Array.from({ length: 8 }, (_, i) => x(148 + i * 83));
  const arrow = arrows.reduce((a, b) => Math.abs(a - target.center) <= Math.abs(b - target.center) ? a : b);
  const point = {
    room: [target.center, target.y + 43], north: [730, 29], corridor: [arrow, upper.includes(target) ? 160 : 195],
    exit: [x(89), 162], top: [x(42), 91], bottom: [x(42), 277],
    before: [lower[1].center, 264], after: [lower[3].center, 264], lower: [lower[2].center, 284],
  } satisfies Record<string, Point>;
  return { rooms, target, arrows, point };
}

function research(i: number, turn: number): Action[] {
  const [a, , b] = researchPoints;
  switch (i) {
    case 1: return [swipe([175, 234], [175, 129]), drag([590 + 101 * turn, 170], [590, 69])];
    case 2: return [swipe([89, 130], [335, 130]), swipe([460, 170], [688, 170])];
    case 3: return [tap(...a), swipe(researchPoints[1], b)];
    case 4: return [tap(400, 65), drag([400, 65], [400 + 105 * turn, 170])];
    default: return [swipe(a, b)];
  }
}

function nature(m: CampusMaterial['clues'], i: number): Action[] {
  switch (m.items[i - 1]?.kind) {
    case 'star': return [tap(415, 143)];
    case 'tree': return [swipe([173, 129], [500, 129]), tap(635, 170)];
    case 'snow': return [tap(199, 152), swipe([199, 152], [601, 152])];
    case 'moss': return [tap(254, 147), swipe([254, 147], [618, 147])];
    default: return i ? [tap(198, 165), swipe([198, 165], [597, 165])] : [swipe([100, 162], [700, 162])];
  }
}

function diagram(m: CampusMaterial['floor'], i: number): Action[] {
  const { point: p } = floorLayout(m);
  switch (i) {
    case 0: return [tap(...p.room)];
    case 1: return [tap(...p.north)];
    case 2: return [tap(...p.room), swipe(p.room, p.corridor)];
    case 3: return [swipe(p.corridor, p.exit)];
    case 4: return [swipe(p.top, p.bottom)];
    default: return [swipe(p.before, p.after), swipe([p.lower[0], 204], p.lower)];
  }
}

export function enquiry(p: Enquiry): LessonLayout {
  const moves = p.view === 'research' ? research(p.index, p.material.turn)
    : p.view === 'clues' ? nature(p.material, p.index) : diagram(p.material, p.index);
  const result = layout({ kind: 'campus', ...p });
  for (const action of moves) result.add('ready', action);
  result.show();
  return result;
}
