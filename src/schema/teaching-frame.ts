/**
 * 随书教具 API 1，制稿回放和舞台逐帧核对。脚本只接收本问公开参数、局面和本次动作。
 * show 返回整拍的绘图模板，连续进度和滑杆由宿主插值。单选、笔迹、录音与教学顺序归宿主。
 */
import { z } from 'zod';
import type { TeachingToolRef } from './book-teaching-tool.ts';

const id = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/);
const coord = z.number().min(-10000).max(10000);
const label = (limit: number) => z.string().trim().min(1).max(limit).regex(/^[^\x00-\x1f\x7f]+$/);
const color = z.string().regex(/^(?:#[a-fA-F0-9]{6}|none)$/);
const width = z.number().positive().max(64).optional();
const paint = { stroke: color.optional(), fill: color.optional(), width };
const point = z.tuple([coord, coord]);
const leaf = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('line'), from: point, to: point, stroke: color, width }),
  z.strictObject({ kind: z.literal('circle'), cx: coord, cy: coord, r: z.number().min(0).max(1600), ...paint }),
  z.strictObject({ kind: z.literal('path'), d: z.string().max(1024).regex(/^[Mm][MmLlHhVvAaQqCcSsTtZz0-9 ,.+-]+$/), ...paint }),
  z.strictObject({ kind: z.literal('text'), x: coord, y: coord, text: label(96), fill: color.optional(),
    size: z.number().min(8).max(96).optional(), anchor: z.enum(['start', 'middle', 'end']).optional() }),
]);
const interpolated = z.union([coord, z.strictObject({ input: id, from: coord, to: coord })]);
const transform = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('translate'), x: interpolated, y: interpolated }),
  z.strictObject({ kind: z.literal('rotate'), cx: coord, cy: coord, angle: interpolated }),
]);
export type TeachingTransform = z.infer<typeof transform>;
export type TeachingShape = z.infer<typeof leaf> | { kind: 'group'; shapes: TeachingShape[]; transform?: TeachingTransform[] };
const shape: z.ZodType<TeachingShape> = z.lazy(() => z.union([leaf, z.strictObject({
  kind: z.literal('group'), transform: z.array(transform).max(8).optional(), shapes: z.array(shape).min(1),
})]));
const base = { id: id.refine(k => k !== 'fraction'), label: label(40) };
const control = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('button'), ...base }),
  z.strictObject({ kind: z.literal('slider'), ...base, min: coord, max: coord, value: coord,
    step: z.number().min(0.00001).max(20000).optional() }),
]).refine(c => c.kind !== 'slider' || (c.min < c.max && c.min <= c.value && c.value <= c.max && (!c.step || c.step <= c.max - c.min)));
const state = z.record(id.refine(k => !['constructor', 'prototype'].includes(k)),
  z.union([z.number().min(-1e6).max(1e6), z.string().max(256), z.boolean()]))
  .refine(s => Object.keys(s).length <= 64 && new TextEncoder().encode(JSON.stringify(s)).length <= 4096);

// 先限深度，再进递归解析。过深的非法帧也不能耗尽宿主调用栈。
function bounded(value: unknown) {
  let groups = 0, count = 0;
  const walk = (nodes: unknown, depth: number): boolean => Array.isArray(nodes) && nodes.every(node => {
    if (++count > 220 || !node || typeof node !== 'object') return false;
    return node.kind !== 'group' || (++groups <= 32 && depth < 8 && walk(node.shapes, depth + 1));
  });
  return walk(value, 0);
}
export const TeachingFrameSchema = z.strictObject({
  state, shapes: z.custom<unknown[]>(bounded).pipe(z.array(shape).min(1)), controls: z.array(control).max(32).default([]),
}).refine(frame => {
  const inputs = new Set(['fraction']);
  for (const c of frame.controls) if (c.kind === 'slider') inputs.add(c.id);
  const valid = (v: z.infer<typeof interpolated>) => typeof v === 'number' || inputs.has(v.input);
  const check = (s: TeachingShape): boolean => s.kind !== 'group' || (s.shapes.every(check) &&
    !s.transform?.some(t => t.kind === 'rotate' ? !valid(t.angle) : !valid(t.x) || !valid(t.y)));
  return new Set(frame.controls.map(c => c.id)).size === frame.controls.length && frame.shapes.every(check);
}, '重复控件或未声明的变换输入');
export type TeachingFrame = z.infer<typeof TeachingFrameSchema>;
export type TeachingAction = { type: 'tap'; target: string } | { type: 'commit'; target: string; value: number };
export type TeachingInput = {
  api: 1; mode: 'guide' | 'paper'; params: TeachingToolRef['params']; state: TeachingFrame['state']; seed: number;
  event: { type: 'show'; beat: number; step: number; fraction: number } | { type: 'open' } | TeachingAction;
};

export function teachingActionAllowed(frame: TeachingFrame, action: TeachingAction) {
  const c = frame.controls.find(c => c.id === action.target);
  if (action.type === 'tap') return c?.kind === 'button';
  if (c?.kind !== 'slider' || !Number.isFinite(action.value) || action.value < c.min || action.value > c.max) return false;
  const steps = (action.value - c.min) / (c.step ?? 1);
  return !c.step || Math.abs(steps - Math.round(steps)) < 1e-7;
}
