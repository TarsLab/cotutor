/** 随书教具每一步怎么变。装包核对和例题动画逐步执行讲稿里的同一份示范，摆法由前一步推算。 */
import type { WorkTool } from './book-work.ts';
import { sortMove, sortStart, sortValid } from './book-sort-moves.ts';
import { rulerMove, rulerStart, rulerValid } from './book-ruler-moves.ts';
import { routeMove, routeStart, routeValid } from './book-route-moves.ts';
import { cardsMove, cardsStart, cardsValid } from './book-cards-moves.ts';

function workInts(a: number[], max: number) {
  return Array.isArray(a) && a.length <= max && a.every(n => Number.isInteger(n) && Math.abs(n) <= 100000);
}

export function sameWork(a: number[], b: number[]) {
  return a.length === b.length && a.every((n, i) => n === b[i]);
}

export function workStart(tool: WorkTool): number[] {
  switch (tool.mode) {
    case 'sort': return sortStart(tool);
    case 'ruler': return rulerStart(tool);
    case 'route': return routeStart(tool);
    case 'cards': return cardsStart(tool);
  }
}

export function workValid(tool: WorkTool, values: number[]): boolean {
  if (!workInts(values, 384)) return false;
  switch (tool.mode) {
    case 'sort': return sortValid(tool, values);
    case 'ruler': return rulerValid(tool, values);
    case 'route': return routeValid(tool, values);
    case 'cards': return cardsValid(tool, values);
  }
}

export function workMove(tool: WorkTool, values: number[], input: number[]): number[] | undefined {
  if (!workInts(input, 8) || !input.length || !workValid(tool, values)) return;
  switch (tool.mode) {
    case 'sort': return sortMove(tool, values, input);
    case 'ruler': return rulerMove(tool, values, input);
    case 'route': return routeMove(tool, values, input);
    case 'cards': return cardsMove(tool, values, input);
  }
}
