/**
 * 随书分类、测量、路线和卡片的讲稿约定。起手题面单独下发，配音进度只驱动示范副本。
 * 从小问中途进入时不带上一问的操作，教师端和舞台按相同的句内进度还原。
 */
import { z } from 'zod';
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
export const WorkPoseSchema = z.strictObject({
  work: z.enum(['sort', 'ruler', 'route', 'cards']), values: z.array(number).max(384),
});

type Steps = BookExplanation['methods'][number]['steps'];
export function workEntry(steps: Steps, from: number, step: number) {
  for (let i = step; i >= from; i--) {
    const s = steps[i];
    if (!s?.tool) continue;
    if (s.tool.kind === 'work' && step < i + (s.partSteps ?? steps.length)) return { start: i, tool: s.tool.board };
    break;
  }
}

export function workAt(steps: Steps, from: number, step: number, fraction: number) {
  const entry = workEntry(steps, from, step);
  if (!entry) return;
  const { tool, start } = entry;
  let values = workStart(tool), moving = false;
  for (let i = start; i <= step; i++) {
    const moves = steps[i].workMoves ?? [];
    const n = i === step ? Math.floor(moves.length * Math.max(0, Math.min(1, fraction / .88))) : moves.length;
    moving = n < moves.length;
    for (let j = 0; j < n; j++) {
      const next = workMove(tool, values, moves[j]);
      if (!next) return;
      values = next;
    }
  }
  return { tool, values, moving };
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
