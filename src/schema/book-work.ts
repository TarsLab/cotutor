/**
 * 随书分类、测量、路线和卡片的讲稿约定。逐步校验示范动作，按小问限制操作范围。
 */
import * as z from 'zod';
import type { BookExplanation } from './book-explanation.ts';
import { sameWork, workMove, workStart, workValid } from './book-work-moves.ts';
import { SortToolSchema } from './book-sort.ts';
import { RulerToolSchema } from './book-ruler.ts';
import { RouteToolSchema } from './book-route.ts';
import { CardsToolSchema } from './book-cards.ts';

export const WorkToolSchema = z.union([SortToolSchema, RulerToolSchema, RouteToolSchema, CardsToolSchema]);
export type WorkTool = z.infer<typeof WorkToolSchema>;
const number = z.int().min(-100000).max(100000);
export const WorkInputSchema = z.array(number).min(1).max(8);
type Steps = BookExplanation['methods'][number]['steps'];
export function workEntry(steps: Steps, from: number, step: number) {
  for (let i = step; i >= from; i--) {
    const s = steps[i];
    if (!s?.tool) continue;
    if (s.tool.kind === 'work' && step < i + (s.partSteps ?? steps.length)) return { start: i, tool: s.tool.board };
    break;
  }
}

export function workProblem(tool: WorkTool, part: Steps) {
  let values = workStart(tool), afterHint = false;
  if (!workValid(tool, values)) return '教具的初始摆法不合法';
  for (const [i, s] of part.entries()) {
    if (i && s.tool) break;
    for (const input of s.workMoves ?? []) {
      const next = workMove(tool, values, input);
      if (!next || !workValid(tool, next) || sameWork(next, values)) return '第' + (i + 1) + '步的教具动作越界或没有变化';
      values = next;
      if (i >= (part[0].hintSteps ?? 0)) afterHint = true;
    }
  }
  if (!afterHint) return '动手题在提示之后须有示范动作';
}
