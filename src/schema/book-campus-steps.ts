/**
 * 小导游的逐问画面。转身时校园图不动，转牌时人不动。
 * 地点和路线用地图上的同一组下标，手势与已经揭示的格子都从本题推算。
 */
import type { CampusPlan } from './book-activity.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import {
  bearing, bodyOrder, directions, facingTurns, fillCard, needleDirection, quarter, recordPairs, sideOf, siteAt, sunDirection,
} from './book-campus-material.ts';
import type { CampusData, CampusMaterial, CampusSite } from './book-campus-source.ts';
import { campusAt, cardAt, center, crossAt } from './book-campus-points.ts';
import { drag, swipe, tap, type Action } from './book-lesson-story.ts';
import { enquiry, type Enquiry } from './book-campus-enquiry.ts';

type Walk = { view: 'walk'; sites: CampusSite[]; path: number[]; placement: boolean };
type Turn = { view: 'turn'; sites: CampusSite[]; turns: number[]; hand?: number };
type Body = { view: 'body'; face: number; targets: number[]; sun: boolean };
type Card = { view: 'card'; tops: number[]; known: number[]; targets: number[]; spin?: number; observer?: string };
type Tool = { view: 'tool'; compass: boolean; event: string; needle: number };
export type CampusPicture = { kind: 'campus' } & (Walk | Turn | Body | Card | Tool | Enquiry);

function walk(sites: CampusSite[], names: string[], placement = false) {
  const path = names.map(name => siteAt(sites, name));
  const result = layout({ kind: 'campus', view: 'walk', sites, path, placement });
  if (placement || path.length === 1) {
    for (const place of path) result.add('move', tap(...campusAt(place)));
  } else {
    for (let j = 1; j < path.length; j++) result.add('move', swipe(campusAt(path[j - 1]), campusAt(path[j])));
  }
  result.show();
  return result;
}

function facing(m: CampusMaterial['facing'], i: number) {
  const { sites, start, at, aim } = m;
  if (!i) return walk(sites, [start, at, aim]);
  if (i === 5) return walk(sites, [at, aim]);
  const leftRight = facingTurns(m), current = leftRight[i - 2];
  const initial = bearing(sites, at, aim);
  const turns = [initial, ...(current ? [current.turn] : leftRight.map(t => t.turn))];
  const result = layout({ kind: 'campus', view: 'turn', sites, turns, hand: current?.hand });
  const side = (turn: number) => crossAt(quarter(turn), 75);
  for (let j = 1; j < turns.length; j++) result.add('turn', drag(side(turns[j - 1]), side(turns[j])));
  if (current) result.add('ready', tap(...crossAt(initial, 65)));
  result.show();
  return result;
}

function body(face: number, targets: number[], sun = false) {
  const result = layout({ kind: 'campus', view: 'body', face, targets, sun });
  for (const d of targets) result.add('move', swipe(center, crossAt(d, 126)));
  result.show();
  return result;
}

function sunrise(m: CampusMaterial['sunrise'], i: number) {
  const face = sunDirection(m), needle = needleDirection(m);
  if (i === 1) return body(face, [face], true);
  if (i === 2) return body(face, bodyOrder.slice(1).map(d => quarter(face + d)));
  const result = layout({ kind: 'campus', view: 'tool', compass: !!i, event: m.event, needle });
  if (i) result.add('swipe', swipe(crossAt(needle, 102), crossAt(quarter(needle + 2), 102)));
  else {
    result.add('ready', tap(203, 126));
    result.add('ready', tap(607, 170));
  }
  result.show();
  return result;
}

function record(m: CampusMaterial['record'], i: number) {
  const face = directions.indexOf(m.facing);
  const sides = bodyOrder.map(d => [quarter(face + d)]);
  return body(face, [...sides, ...recordPairs(m), [1, 2, 3, 0].map(d => quarter(face + d))][i]);
}

function card(p: Omit<Card, 'view'>, moves: Action[]) {
  const result = layout({ kind: 'campus', view: 'card', ...p });
  for (const action of moves) result.add('turn', action);
  result.show();
  return result;
}
const edge = (from: number, to: number, n = 1, i = 0) => swipe(cardAt(from, n, i), cardAt(to, n, i));
const turn = (spin: number) => drag(cardAt(quarter(-spin)), cardAt(0));
const allSides = [0, 1, 2, 3];

function makeCard({ facing: observer, spin }: CampusMaterial['makeCard'], i: number) {
  const top = directions.indexOf(observer);
  if (!i) return card({ tops: [top], known: [], targets: [0], observer }, [tap(...cardAt(0))]);
  if (i === 1) return card({ tops: [top], known: [0], targets: [2, 1, 3], observer }, [edge(0, 2), tap(...cardAt(1)), edge(1, 3)]);
  return card({ tops: [quarter(top + spin)], known: allSides, targets: [], spin, observer }, [turn(spin)]);
}

function rotated(m: CampusMaterial['rotate'], i: number) {
  const tops = m.tops.map(word => directions.indexOf(word)), given = directions.indexOf(m.given), target = directions.indexOf(m.target);
  if (!i) {
    const opposite = quarter(given + 2);
    return card({ tops, known: [given], targets: [opposite] }, tops.slice(0, 2).map((top, j) =>
      edge(sideOf(top, given), sideOf(top, opposite), 4, j)));
  }
  if (i <= 4) {
    const top = tops[i - 1], from = sideOf(top, given), to = sideOf(top, target);
    return card({ tops: [top], known: [from], targets: [to] }, [edge(from, to)]);
  }
  if (i === 5) return card({ tops: [given, target], known: [given, target], targets: [quarter(given + 2), quarter(target + 2)] },
    [edge(0, 2, 2), edge(0, 2, 2, 1)]);
  if (i === 6) return card({ tops: [given], known: allSides, targets: [1, 2, 3, 0], spin: m.spin },
    [edge(0, 1), edge(1, 2), edge(2, 3), edge(3, 0), turn(m.spin)]);
  const { known, top, order: [opposite, left, right] } = fillCard(m);
  return card({ tops: [top], known: [known], targets: [opposite, right, left] },
    [edge(known, opposite), edge(known, right), edge(right, left)]);
}

function northMap(m: CampusMaterial['map'], i: number) {
  const top = directions.indexOf(m.top);
  if (!i) return card({ tops: [top], known: [0], targets: [2] }, [edge(0, 2)]);
  if (i === 1) return card({ tops: [top], known: [0, 2], targets: [3, 1] }, [tap(...cardAt(3)), edge(3, 1)]);
  return card({ tops: [quarter(top + m.spin)], known: allSides, targets: [], spin: m.spin }, [turn(m.spin)]);
}

function plan({ sites, places, routes: [first, second] }: CampusMaterial['plan'], i: number) {
  if (!i) return walk(sites, [places[0]], true);
  if (i === 1) return walk(sites, places.slice(1), true);
  if (i === 2) return walk(sites, [places[0], ...first.slice(0, 2)]);
  if (i === 3) return walk(sites, first.slice(1));
  return walk(sites, [places[0], ...second]);
}

export function campusLayoutSteps(data: CampusData, i: number): LessonLayout {
  const { task, material: m } = data;
  switch (task) {
    case 'facing': return facing(m, i);
    case 'sunrise': return sunrise(m, i);
    case 'record': return record(m, i);
    case 'makeCard': return makeCard(m, i);
    case 'rotate': return rotated(m, i);
    case 'map': return northMap(m, i);
    case 'plan': return plan(m, i);
    case 'host': return walk(m.sites, m.paths[i]);
    case 'research': return enquiry({ view: task, material: m, index: i });
    case 'clues': return enquiry({ view: task, material: m, index: i });
    case 'floor': return enquiry({ view: task, material: m, index: i });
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
  if (plan.task === 'rotate') {
    const { tops, given, target, spin } = plan.material;
    const index = (top: number) => tops.findIndex(word => directions.indexOf(word) === quarter(top));
    const first = tops.indexOf(given);
    if (i === 5) visible = [first, tops.indexOf(target)];
    if (i === 6) visible = frame.demo ? [first, index(directions.indexOf(given) - spin)] : [first];
    if (i === 7) {
      const { known, top, order } = fillCard(plan.material);
      const shown = [4, 6, 5].slice(0, step), side = sideOf(top, directions.indexOf(target));
      visible = known === side || shown.includes(4 + order.indexOf(side)) ? [index(top), ...shown] : shown;
    }
  }
  if (task === 'map' && i === 1) visible = [0, ...fields[i].slice(0, step)];
  if (task === 'map' && i === 2 && frame.demo) visible = [0, 1, 2];
  const ids = plan.groups.flat();
  return visible.map(id => page + '.' + ids[id]);
}
