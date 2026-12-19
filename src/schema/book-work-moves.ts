/**
 * 随书教具的纯操作。课状态与孩子端内联脚本共用，装包也逐步执行同一份示范。
 * 输入只描述这一步，摆法由先前的状态推算，不能把孩子报来的数组直接当作最后的图。
 */
import type { WorkTool } from './book-work.ts';
import type { BookMathTool } from './book-math.ts';
import { sortMove, sortStart, sortValid, sortWords, sortTrial } from './book-sort-moves.ts';
import { rulerMove, rulerStart, rulerValid, rulerWords, rulerTrial } from './book-ruler-moves.ts';
import { routeMove, routeStart, routeValid, routeWords, routeTrial } from './book-route-moves.ts';
import { cardsMove, cardsStart, cardsValid, cardsWords, cardsTrial } from './book-cards-moves.ts';

export function isWork(tool: BookMathTool): tool is WorkTool {
  return tool.mode === 'sort' || tool.mode === 'ruler' || tool.mode === 'route' || tool.mode === 'cards';
}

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

export function workWords(tool: WorkTool, values: number[], input?: number[]): string {
  switch (tool.mode) {
    case 'sort': return sortWords(tool, values, input);
    case 'ruler': return rulerWords(tool, values, input);
    case 'route': return routeWords(tool, values, input);
    case 'cards': return cardsWords(tool, values, input);
  }
}

export function workTrial(tool: WorkTool): number[] {
  switch (tool.mode) {
    case 'sort': return sortTrial(tool);
    case 'ruler': return rulerTrial(tool);
    case 'route': return routeTrial(tool);
    case 'cards': return cardsTrial(tool);
  }
}
