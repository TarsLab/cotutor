/**
 * 校园小导游逐问跟学。校园地图的北固定在上方，人物转向时改变的是他的左右。
 * 纸牌转动时，人留在原地。地点移动与方向牌转动都用教具上的真实起落点。
 */
import type { CampusPlan } from './book-activity.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-campus-v36.json' with { type: 'json' };
import { campusMap, places } from './book-campus-material.ts';
import { campusAt, cardAt, center, crossAt } from './book-campus-points.ts';
import { drag, swipe, tap, type Action } from './book-lesson-story.ts';
import { enquiry, type Enquiry } from './book-campus-enquiry.ts';

type Walk = { view: 'walk'; path: number[]; placement: boolean };
type Turn = { view: 'turn'; turns: number[]; hand?: number };
type Body = { view: 'body'; face: number; targets: number[]; sun: boolean };
type Card = { view: 'card'; tops: number[]; known: number[]; targets: number[]; spin?: number; observer?: boolean };
type Tool = { view: 'tool'; compass: boolean };
export type CampusPicture = { kind: 'campus' } & (Walk | Turn | Body | Card | Tool | Enquiry);

function walk(path: number[], placement = false) {
  const result = layout({ kind: 'campus', view: 'walk', path, placement });
  if (placement || path.length === 1) {
    for (const place of path) result.add('move', tap(...campusAt(place)));
  } else {
    for (let j = 1; j < path.length; j++) result.add('move', swipe(campusAt(path[j - 1]), campusAt(path[j])));
  }
  result.show();
  return result;
}

function facing(i: number) {
  if (!i) return walk([gate, yard, school]);
  if (i === 5) return walk([yard, school]);
  const hand = i === 2 ? 0 : i === 3 ? 1 : undefined;
  const turns = hand === undefined ? [0, 1, -1] : [0, hand ? -1 : 1];
  const result = layout({ kind: 'campus', view: 'turn', turns, hand });
  const side = (turn: number) => crossAt((turn + 4) % 4, 75);
  for (let j = 1; j < turns.length; j++) result.add('turn', drag(side(turns[j - 1]), side(turns[j])));
  if (hand !== undefined) result.add('ready', tap(...crossAt(0, 65)));
  result.show();
  return result;
}

function body(face: number, targets: number[], sun = false) {
  const result = layout({ kind: 'campus', view: 'body', face, targets, sun });
  for (const d of targets) result.add('move', swipe(center, crossAt(d, 126)));
  result.show();
  return result;
}

function sunrise(i: number) {
  if (i === 1) return body(1, [1], true);
  if (i === 2) return body(1, [3, 0, 2]);
  const result = layout({ kind: 'campus', view: 'tool', compass: !!i });
  if (i) result.add('swipe', swipe([400, 68], [400, 272]));
  else {
    result.add('ready', tap(203, 126));
    result.add('ready', tap(607, 170));
  }
  result.show();
  return result;
}

function record(i: number) {
  return body(0, [[0], [2], [3], [1], [1, 3], [2, 0], [1, 2, 3, 0]][i]);
}

function card(p: Omit<Card, 'view'>, moves: Action[]) {
  const result = layout({ kind: 'campus', view: 'card', ...p });
  for (const action of moves) result.add('turn', action);
  result.show();
  return result;
}
const edge = (from: number, to: number, n = 1, i = 0) => swipe(cardAt(from, n, i), cardAt(to, n, i));
const sideOf = (top: number, d: number) => (d - top + 4) % 4;

function makeCard(i: number) {
  if (!i) return card({ tops: [1], known: [], targets: [0], observer: true }, [tap(...cardAt(0))]);
  if (i === 1) return card({ tops: [1], known: [0], targets: [2, 1, 3], observer: true }, [edge(0, 2), tap(...cardAt(1)), edge(1, 3)]);
  return card({ tops: [0], known: [0, 1, 2, 3], targets: [], spin: -1, observer: true }, [drag(cardAt(1), cardAt(0))]);
}

function rotated(i: number) {
  if (!i) return card({ tops: [1, 2, 3, 0], known: [1], targets: [3] }, [edge(0, 2, 4), edge(3, 1, 4, 1)]);
  if (i <= 4) {
    const top = i % 4, east = sideOf(top, 1), south = sideOf(top, 2);
    return card({ tops: [top], known: [east], targets: [south] }, [edge(east, south)]);
  }
  if (i === 5) return card({ tops: [1, 2], known: [1, 2], targets: [3, 0] }, [edge(0, 2, 2), edge(0, 2, 2, 1)]);
  if (i === 6) return card({ tops: [1], known: [0, 1, 2, 3], targets: [1, 2, 3, 0], spin: -1 },
    [edge(0, 1), edge(1, 2), edge(2, 3), edge(3, 0), drag(cardAt(1), cardAt(0))]);
  return card({ tops: [3], known: [1], targets: [3, 2, 0] }, [edge(1, 3), edge(1, 2), edge(2, 0)]);
}

function northMap(i: number) {
  if (!i) return card({ tops: [0], known: [0], targets: [2] }, [edge(0, 2)]);
  if (i === 1) return card({ tops: [0], known: [0, 2], targets: [3, 1] }, [tap(...cardAt(3)), edge(3, 1)]);
  return card({ tops: [3], known: [0, 1, 2, 3], targets: [], spin: -1 }, [drag(cardAt(1), cardAt(0))]);
}

const [gate, yard, school, hall, library] = places.map(place => campusMap.indexOf(place));
function plan(i: number) {
  if (!i) return walk([gate], true);
  if (i === 1) return walk([yard, school, hall, library], true);
  if (i === 2) return walk([gate, yard, school]);
  if (i === 3) return walk([school, hall]);
  return walk([gate, yard, library]);
}

function host(i: number) {
  if (!i) return walk([gate]);
  if (i === 1) return walk([gate, yard]);
  if (i === 2) return walk([3, yard, library]);
  if (i === 3) return walk([yard, school, hall]);
  return walk([gate, yard, library]);
}

export function campusSteps(plan: CampusPlan, i: number) {
  return legacyFrames(campusLayoutSteps(plan, i), legacy[plan.task][i]);
}

export function campusLayoutSteps({ task }: CampusPlan, i: number): LessonLayout {
  switch (task) {
    case 'facing': return facing(i);
    case 'sunrise': return sunrise(i);
    case 'record': return record(i);
    case 'makeCard': return makeCard(i);
    case 'rotate': return rotated(i);
    case 'map': return northMap(i);
    case 'plan': return plan(i);
    case 'host': return host(i);
    default: return enquiry(task, i);
  }
}

// 每步只记已经读出或摆好的位置。换一张牌复习时，示范中再次出现的字也计入帮助。
export function campusReveal(plan: CampusPlan, i: number, step: number) {
  const { task, fields, page } = plan;
  if (!fields[i]) return [];
  const frame = campusLayoutSteps(plan, i).frames[step];
  if (!frame) return [];
  let visible = frame.demo ? fields[i] : [];
  if (task === 'facing' && i === 4 && frame.demo) visible = [0, 1];
  if (task === 'sunrise' && i === 2) visible = [0, ...fields[i].slice(0, step)];
  if (task === 'record' && (i === 4 || i === 5) || task === 'plan') visible = fields[i].slice(0, step);
  if (task === 'makeCard' && i === 1) visible = [0, ...[2, 1, 3].slice(0, step)];
  if (task === 'makeCard' && i === 2 && frame.demo) visible = [0, 1, 2, 3];
  if (task === 'rotate' && i === 5) visible = [0, 1];
  if (task === 'rotate' && i === 6) visible = frame.demo ? [0, 1] : [0];
  if (task === 'rotate' && i === 7 && step) visible = [2, ...[4, 6, 5].slice(0, step)];
  if (task === 'map' && i === 1) visible = [0, ...fields[i].slice(0, step)];
  if (task === 'map' && i === 2 && frame.demo) visible = [0, 1, 2];
  const ids = plan.groups.flat();
  return visible.map(id => page + '.' + ids[id]);
}
