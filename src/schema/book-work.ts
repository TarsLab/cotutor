/**
 * 随书分类、测量、路线和卡片的讲稿约定。宿主只核对题面、动作边界和小问归属。
 * 是否能从上一局面走到下一局面，由制稿时和随书例题共用的推演器验证，装订时再核对凭据。
 */
import * as z from 'zod';
import type { BookExplanation } from './book-explanation.ts';
import { SortToolSchema } from './book-sort.ts';
import { RulerToolSchema } from './book-ruler.ts';
import { RouteToolSchema } from './book-route.ts';
import { CardsToolSchema } from './book-cards.ts';

export const WorkToolSchema = z.union([SortToolSchema, RulerToolSchema, RouteToolSchema, CardsToolSchema]);
export type WorkTool = z.infer<typeof WorkToolSchema>;
// 一次动作最多三个整数。最小编码是比较尺的 -3，最大编码是数表上的四位算式。
export const WorkInputSchema = z.array(z.int().min(-3).max(9999)).min(1).max(3);
type Steps = BookExplanation['methods'][number]['steps'];
export function workEntry(steps: Steps, from: number, step: number) {
  for (let i = step; i >= from; i--) {
    const s = steps[i];
    if (!s?.tool) continue;
    if (s.tool.kind === 'work' && step < i + (s.partSteps ?? steps.length)) return { start: i, tool: s.tool.board };
    break;
  }
}

// 只允许指向本题的卡片、格、边、刻度和坐标。过滤出的可见卡、已选刻度等随步骤变化，
// 此处只认题面上可引用的完整集合，不展开任何局面或访问孩子原笔。
function inBounds(tool: WorkTool, input: number[]) {
  const [a, b, c] = input, n = input.length;
  const index = (value: number, count: number) => value >= 0 && value < count;
  if (!input.every(Number.isInteger)) return false;
  switch (tool.mode) {
    case 'sort': {
      const { tokens, rules } = tool;
      if (a === 0) return n === 3 && index(b, tokens.length) && c >= -1 && rules.some(r => c < r.bins.length);
      if (a === 1) return n === 2 && index(b, rules.length);
      if (a === 2) return n === 2 && !!tool.rotate && index(b, tokens.length);
      if (a === 3) return n === 2 && tool.style === 'boxes' && index(b - 1, tokens.length);
      return a === 4 && n === 3 && index(b, rules.length) && c >= -1 && c < rules[b].bins.length;
    }
    case 'route': {
      const m = tool.map;
      switch (m.kind) {
        case 'walk': return n === 1 && index(a, m.points.length);
        case 'edges': return n === 1 && index(a, m.segments.length);
        case 'join': return n === 2 && a !== b && index(a, m.points.length) && index(b, m.points.length);
        case 'split': {
          const { cols, rows } = m.grid;
          return n === 1 ? index(a, cols + rows - 2) : n === 3 && index(a, cols * rows) && index(b, cols) && index(c, rows);
        }
        case 'homes': return n === 2 && index(a, m.places.length) && index(b, m.places.length);
        case 'plan': return n === 1 ? index(a, 9) : n === 2 && index(a, m.places.length) && index(b, 9);
        case 'face': case 'compass': case 'cube':
          return n === 1 ? Math.abs(a) === 1 : n === 2 && a === 0 && index(b, m.kind === 'face' ? 2 : m.kind === 'cube' ? 8 : 4);
      }
    }
    case 'ruler': {
      const s = tool.scene;
      switch (s.kind) {
        case 'scale': return n === 1 ? index(a, s.ticks.length) || a === -2 && s.use !== 'sparse'
          : n === 2 && a === -3 && s.use === 'compare' && (b === 1 || b === 2);
        case 'align': return n === 2 && index(a, 3) && (a === 2 ? index(b, 2) : Math.abs(b) <= 2);
        case 'pencils': return n === 1 ? index(a, 30) : n === 2 && index(a, 30) && index(b, 30);
        case 'flags': return n === 2 && index(a, 3) && index(b, (s.end ?? 12) + 1);
        case 'rope': return n === 1 && index(a, 100 / (s.step ?? 10) + 1);
        case 'wire': return n === 1 && Math.abs(a) === 1;
        case 'estimate': return n === 1 && index(a, 71);
        case 'body': return n === 2 && index(a, 6) && index(b, [3, 25, 251][a % 3]);
      }
    }
    case 'cards': {
      const t = tool.layout;
      switch (t.kind) {
        case 'connect': return n === 3 && index(b, t.left.length) && (a === 0 ? index(c, t.right.length)
          : a === 1 && !!t.fill && c >= -1 && c <= 99);
        case 'dots': return n === 3 && a === 0 && index(b, t.w * t.h) && index(c - 1, t.w * t.h);
        case 'layer': return n === 2 && a === 0 && index(b, 2);
        case 'order': return n === 3 && index(b, t.cards.length) && (a === 0 ? index(c, t.cards.length)
          : a === 1 && c >= -1 && c <= 99);
        case 'factors': return n === 2 && (a === 0 ? index(b, t.deck.length) : a === 1 && index(b, 100));
        case 'table': {
          const count = (t.size ?? 9) ** 2;
          if (!index(b, count)) return false;
          if (a === 1 || a === 2) return n === 2;
          const writable = (i: number) => !t.fixed.some(([id]) => i === id);
          return n === 3 && writable(b) && (a === 0 ? index(c, 10000) : a === 3 && index(c, count) && writable(c));
        }
      }
    }
  }
}

export function workProblem(tool: WorkTool, part: Steps) {
  let afterHint = false;
  for (const [i, s] of part.entries()) {
    if (i && s.tool) break;
    for (const input of s.workMoves ?? []) {
      if (!inBounds(tool, input)) return '第' + (i + 1) + '步的教具动作越界';
      if (i >= (part[0].hintSteps ?? 0)) afterHint = true;
    }
  }
  if (!afterHint) return '动手题在提示之后须有示范动作';
}
