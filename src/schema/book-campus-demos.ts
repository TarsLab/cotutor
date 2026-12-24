/**
 * 小导游的制稿核对和家庭端参考值。相对位置、朝向、方向牌和路线都从本题推算。
 * 主讲可换地名牌的顺序，放下的位置和走过的格子必须能在同一张图上找到。
 */
import type { BookExplanation, BookFollow } from './book-explanation.ts';
import {
  bearing, bodyOrder, directionAt, directions, facingTurns, fillCard, floorLabels, hands, needleDirection,
  recordPairs, sideOf, sides, siteAt, sunDirection,
} from './book-campus-material.ts';
import type { CampusData } from './book-campus-source.ts';
import { campusLayoutSteps } from './book-campus-steps.ts';
import { campusLayouts } from './book-campus-tasks.ts';
import { layoutProblem } from './book-lesson-layout.ts';
import { routeMove, routeStart } from './book-route-moves.ts';

const at = (top: number, order: number[]) => order.map(side => directionAt(top, side));

export function campusValues({ task, material: m }: CampusData): string[] {
  switch (task) {
    case 'facing': return [...facingTurns(m).map(t => hands[t.hand]), directions[bearing(m.sites, m.at, m.aim)]];
    case 'sunrise': return [...at(sunDirection(m), bodyOrder), directions[needleDirection(m)]];
    case 'record': return [...at(directions.indexOf(m.facing), bodyOrder.slice(1)), ...recordPairs(m).flat().map(i => directions[i])];
    case 'makeCard': return at(directions.indexOf(m.facing), [0, 1, 2, 3]);
    case 'rotate': {
      const { top, order } = fillCard(m);
      return [...m.tops.map(word => sides[sideOf(directions.indexOf(word), directions.indexOf(m.target))]), ...at(top, order)];
    }
    case 'map': return at(directions.indexOf(m.top), [2, 3, 1]);
    case 'plan': return [...m.places, ...m.routes.flat()];
    case 'floor': return floorLabels(m);
    case 'clues': case 'host': case 'research': return [];
  }
}

function labels({ task, material: m }: CampusData, i: number, values: string[]): string[] {
  switch (task) {
    case 'facing':
      if (!i) return [m.start, m.at, m.aim];
      if (i === 2 || i === 3) return [m.aim, values[i - 2]];
      return i === 5 ? [m.aim, m.at, values[2]] : [];
    case 'sunrise':
      if (!i) return [m.event];
      return i === 1 ? [values[0]] : i === 2 ? values.slice(1, 4) : [m.needle, values[4]];
    case 'record': return !i ? [m.facing] : campusLayouts.record.fields[i].map(j => values[j]);
    case 'makeCard': return !i ? [m.facing] : i === 1 ? values : bodyOrder.map(n => values[n]);
    case 'rotate': {
      const d = directions.indexOf(m.given), other = directions.indexOf(m.target);
      if (!i) return at(d, [0, 2]);
      if (i <= 4) return [m.target, values[i - 1]];
      if (i === 5) return [...at(d, [0, 2]), ...at(other, [0, 2])];
      if (i === 6) return at(d, [0, 1, 2, 3, 0]);
      return fillCard(m).order.flatMap((side, j) => [sides[side], values[j + 4]]);
    }
    case 'map': return !i ? [m.top, values[0]] : i === 1 ? values.slice(1) : [];
    case 'plan': {
      const [start] = m.places, [first, second] = m.routes;
      if (!i) {
        const d = bearing(m.sites, m.sites[4].name, start);
        return d < 0 ? [start] : [start, directions[d]];
      }
      if (i === 2) return [start, ...first.slice(0, 2)];
      if (i === 3) return first.slice(1);
      return i === 4 ? [start, ...second] : [];
    }
    case 'host': {
      const path = m.paths[i];
      if (i === 1) return path.slice(1);
      if (i === 2) return [path[0], path[2]].flatMap(name => [directions[bearing(m.sites, path[1], name)], name]);
      return i === 3 ? [path[1], directions[bearing(m.sites, path[1], path[2])]] : [];
    }
    case 'floor': return [i === 1 ? m.marker + '三角' : i === 2 ? m.arrow : values[i]];
    case 'research': case 'clues': return [];
  }
}

export function campusDemos(p: CampusData, follow: BookFollow) {
  const values = campusValues(p);
  return follow.entries.length === campusLayouts[p.task].fields.length && follow.entries.every((entry, i) => {
    if (entry.kind !== 'lesson' || layoutProblem(campusLayoutSteps(p, i), entry)) return false;
    if (p.task === 'floor' && entry.title !== p.material.items[i].ask ||
        p.task === 'clues' && i > 0 && i <= p.material.items.length && entry.title !== p.material.items[i - 1].ask) return false;
    const demo = entry.frames.at(-1)?.demo?.join('') ?? '';
    let start = 0;
    return labels(p, i, values).every(s => {
      const pos = demo.indexOf(s, start);
      start = pos + s.length;
      return pos >= 0;
    });
  });
}

// 主讲的点按教具自己的顺序编号。按地名找回原图格，横、纵位置都不能颠倒。
function sameGrid(sites: { name: string }[], points: [number, number, string][]) {
  if (points.length !== sites.length) return false;
  const cells = sites.map(site => points.find(p => p[2] === site.name));
  return cells.every((point, j) => point &&
    (j % 3 === 0 || cells[j - 1]![0] < point[0]) && (j < 3 || cells[j - 3]![1] < point[1]));
}

type Steps = BookExplanation['methods'][number]['steps'];
export function campusBoards({ task, material: m }: CampusData, steps: Steps) {
  let part = -1;
  for (const [i, step] of steps.entries()) {
    if (!i || step.hit) part++;
    const tool = step.tool;
    if (tool?.kind !== 'work' || tool.board.mode !== 'route') continue;
    const board = tool.board, map = board.map;
    let state = routeStart(board);
    for (let j = i; j < steps.length && (j === i || !steps[j].tool && !steps[j].hit); j++) {
      for (const move of steps[j].workMoves ?? []) {
        const next = routeMove(board, state, move);
        if (!next) return false;
        state = next;
      }
    }
    if (map.kind === 'walk' && map.view === 'campus') {
      if (!('sites' in m) || !sameGrid(m.sites, map.points)) return false;
      const follows = (path: string[]) => state.length === path.length &&
        state.every((id, j) => map.points[id][2] === path[j]);
      if (task === 'plan' && part >= 2) {
        const [first, second] = m.routes;
        if (!follows([m.places[0], ...(part === 4 ? second : part === 2 ? first.slice(0, 2) : first)])) return false;
      }
      if (task === 'facing' && !follows([m.start, m.at, m.aim])) return false;
      // 第三问主讲走到观察点，跟学再看两侧。最后一问只提示起点。
      if (task === 'host' && (part === 2 ? !state.some(id => map.points[id][2] === m.paths[2][1])
        : !follows(part === 4 ? m.paths[4].slice(0, 1) : m.paths[part]))) return false;
    } else if (map.kind === 'plan') {
      if (task !== 'plan' || map.places.length !== m.places.length || map.places.some(s => !m.places.includes(s)) ||
          state.some((label, j) => label >= 0 && siteAt(m.sites, map.places[label]) !== j)) return false;
    } else if (map.kind === 'face') {
      if (task !== 'facing' || map.places.some((name, d) => bearing(m.sites, m.at, name) !== d)) return false;
      const turn = facingTurns(m)[part - 2];
      if (turn && (turn.face !== state[0] || turn.hand !== state[1])) return false;
    } else if (map.kind === 'compass') {
      if (task !== 'rotate' || (part === 0 || part === 5 || part === 6) && directions[map.top] !== m.given) return false;
      if (part >= 1 && part <= 4 && (directions[map.top] !== m.tops[part - 1] ||
          directionAt(state[0], state[1]) !== m.target || state[1] < 0)) return false;
    } else if (map.kind === 'walk' && map.view === 'floor') {
      if (task !== 'floor') return false;
      const exit = map.points.find(p => p[2] === m.sideExit), room = map.points.find(p => p[2] === m.room);
      if (!exit || !room || (room[1] < exit[1]) !== m.upper.includes(m.room) ||
          (exit[0] < room[0]) !== (m.arrow === '左')) return false;
      const name = map.points[state.at(-1)!]?.[2];
      if (part === 0 && name !== m.room || part === 3 && name !== m.sideExit || part === 5 && name !== m.lowerExit) return false;
    } else return false;
  }
  return true;
}
