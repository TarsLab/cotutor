/**
 * 随书动手题。装包、课本摘要和老师共用同一套编译规则，按小问从示范取原料。
 * 给孩子的起手图只含题设，添减后的组数、跳到哪里、最后摆几盘都留在讲解里。
 */
import { z } from 'zod';
import type { BookExplanation } from './book-explanation.ts';
import { BookGridToolSchema, practiceGrid } from './book-grid.ts';

const parts = z.int().min(2).max(10), each = z.int().min(1).max(10), position = z.int().min(0).max(100);
const item = z.enum(['cup', 'counter']), total = z.int().min(1).max(36), demo = z.string().min(1).max(80).optional();
export const MathCueSchema = z.union([
  z.strictObject({ kind: z.literal('groups') }),
  z.strictObject({ kind: z.literal('jump'), start: position }),
  z.strictObject({ kind: z.literal('share'), parts, demo }),
  z.strictObject({ kind: z.literal('share'), each, demo }),
]);
export const ShareFrameSchema = z.strictObject({
  item, total, piles: z.array(z.int().min(0).max(36)).min(1).max(10),
}).refine(s => s.piles.reduce((a, b) => a + b, 0) <= s.total, '各盘合计不能多于原物');
const tools = z.union([
  z.strictObject({ mode: z.literal('groups'), each, from: z.int().min(0).max(12) }),
  z.strictObject({ mode: z.literal('jump'), start: position, stride: z.int().min(1).max(100) }),
  z.strictObject({ mode: z.literal('share'), item, total, parts, demo }).refine(t => t.total % t.parts === 0),
  z.strictObject({ mode: z.literal('share'), item, total, each, demo }).refine(t => t.total % t.each === 0 && t.total / t.each <= 10),
]);
export const BookMathToolSchema = z.union([BookGridToolSchema, tools]);
export type BookMathTool = z.infer<typeof BookMathToolSchema>;
type Steps = BookExplanation['methods'][number]['steps'];

/** 讲稿写每步结束的盘面。已有盘轮流添，新盘按顺序装，每一步可独立倒回、定格或交给老师。 */
export function shareAt(steps: Steps, index: number, fraction: number): number[] {
  const s = steps[index], end = s?.share;
  if (!end) return [];
  const before = !s.hit && steps[index - 1]?.share;
  const start = before && before.total === end.total && before.item === end.item ? before.piles : [];
  const piles = end.piles.map((n, i) => Math.min(n, start[i] ?? 0));
  const count = end.piles.reduce((sum, n, i) => sum + n - piles[i], 0);
  let remaining = Math.floor(count * Math.max(0, Math.min(1, fraction / .88)));
  // 提示已摆好一整盘，下一步依样逐盘分。两盘等分的提示则从一开始就摆好两只盘子。
  const batch = start.length && start.length < piles.length;
  while (remaining > 0) {
    for (let i = 0; i < piles.length && remaining; i++) {
      if (piles[i] >= end.piles[i]) continue;
      piles[i]++; remaining--;
      if (batch) break;
    }
  }
  if (batch) while (piles.length > start.length && !piles.at(-1)) piles.pop();
  return piles;
}

function compile(e: BookExplanation, start: number): BookMathTool | string | undefined {
  const main = e.methods[0], step = main.steps[start], cue = step?.tool;
  if (!cue) return practiceGrid(e, start);
  if (step.grid) return '同一问不能同时挂方格和其他教具';
  if (start && !step.hit) return '教具须放在小问起点';
  if (step.hit && main.steps.filter(s => s.hit === step.hit).length !== 1) return '教具的小问触点不能重复';
  const id = cue.kind === 'share' && cue.demo;
  const method = id ? e.methods.find(m => m.id === id) : main;
  if (!method || (id && (start || method === main || method.topic || method.startsByHit || (method.forHit && method.forHit !== step.hit))))
    return '分物备选示范须从本题第一问开始';
  const entry = method.steps[start];
  const end = start + (entry.partSteps ?? method.steps.length - start);
  const part = method.steps.slice(start, end);
  // 花朵数轴可从第二跳单独点入，仍属于第一问。后一个入口必须明示结束在同一处。
  if (end > method.steps.length || part.some((s, i) => i && s.hit && (cue.kind !== 'jump' || !s.partSteps || start + i + s.partSteps !== end)))
    return '教具的示范不能跨到另一问，请核对 partSteps';
  if (cue.kind === 'groups') {
    const g = step.groups;
    if (!g || g.each > 10 || part.some(({ groups: p }) => p && (p.each !== g.each || p.from > 12 || p.to > 12 || Math.abs(p.to - p.from) !== 1)))
      return '分组须从原图开始，每组至多10个，至多12组，每次添减一整组';
    return { mode: 'groups', each: g.each, from: g.from };
  }
  if (cue.kind === 'jump') {
    const jumps = part.flatMap(s => s.jump ?? []);
    const stride = Number(jumps[0]?.label.replace('−', '-'));
    if (!stride || jumps.length > 20 || jumps.some(({ label, from }, i) =>
      !/^[+−-]\d+$/.test(label) || Number(label.replace('−', '-')) !== stride ||
      (i && from !== jumps[i - 1].to) || !position.safeParse(cue.start + (i + 1) * stride).success))
      return '数轴须在0至100内连续同向等距跳，标明每跳的正负和步长';
    return { mode: 'jump', start: cue.start, stride: Math.abs(stride) };
  }
  const first = part[0].share, last = part.at(-1)?.share;
  if (!first || !last) return '分物须演示开始和分完时的盘面';
  const { kind, ...settings } = cue;
  const parsed = tools.safeParse({ mode: kind, total: first.total, item: first.item, ...settings });
  if (!parsed.success) return '实物须能平均分，且不超过10盘';
  const n = 'parts' in cue ? cue.parts : first.total / cue.each;
  if (part.some(({ share: f }, i) => {
    const prev = part[i - 1]?.share;
    return !f || f.item !== first.item || f.total !== first.total || f.piles.length > n ||
      ('parts' in cue && f.piles.length !== n) || prev?.piles.some((p, j) => j >= f.piles.length || p > f.piles[j]);
  })) return '分物示范须用相同的实物逐个分，盘数与题设一致';
  if (entry.hintSteps) {
    const hint = part[entry.hintSteps - 1]?.share;
    if (hint && (hint.piles.reduce((a, b) => a + b, 0) === hint.total || ('each' in cue && hint.piles.length === n)))
      return '分物提示须留给孩子接着分，不能提前摆出全部份数';
  }
  if (last.piles.length !== n || last.piles.some(p => p * n !== first.total)) return '分物示范结束时须分完且每盘一样多';
  return parsed.data;
}

export function mathToolProblem(e: BookExplanation, start: number) {
  const result = compile(e, start);
  if (typeof result === 'string') return result;
}

export function practiceTool(e: BookExplanation | undefined, start: number): BookMathTool | undefined {
  if (!e) return;
  const result = compile(e, start);
  if (typeof result !== 'string') return result;
}
