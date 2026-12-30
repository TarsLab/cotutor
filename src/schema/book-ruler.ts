/**
 * 随书量长教具。题稿只给纸上看得见的刻度、物体轮廓和摆法。
 * 物体位置按教具宽度的千分比记录，不能拿屏幕距离当作实测厘米。
 */
import * as z from 'zod';
import { flagMarkers } from './book-ruler-moves.ts';

export const MarkerList = z.array(z.enum(flagMarkers)).length(3).refine(v => new Set(v).size === 3);
export const MetreStep = z.literal([5, 10, 20, 25, 50]);

const rulerEdge = z.int().min(0).max(1000);
const rulerSpan = z.tuple([rulerEdge, rulerEdge]).refine(([a, b]) => a < b);
const rulerScene = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('scale'),
    ticks: z.array(z.int().min(0).max(12)).min(2).max(13)
      .refine(a => a.every((n, i) => !i || a[i - 1] < n)),
    // 尺边是独立的可选位置，便于区分「从尺边量」和「从零刻度量」。
    object: z.strictObject({
      name: z.enum(['纸条', '便利贴', '铅笔', '橡皮', '蜡笔']),
      span: rulerSpan,
    }).optional(),
    use: z.enum(['read', 'draw', 'compare', 'sparse']),
  }).refine(s => (!s.object || s.use === 'read' || s.use === 'compare') &&
    (s.use !== 'compare' || !!s.object) && (s.use !== 'draw' || s.ticks[0] === 0)),
  z.strictObject({ kind: z.literal('align'), offset: z.int().min(-2).max(2), angle: z.int().min(-2).max(2) }),
  z.strictObject({ kind: z.literal('pencils'), spans: z.tuple([rulerSpan, rulerSpan, rulerSpan]) }),
  z.strictObject({ kind: z.literal('flags'), markers: MarkerList.optional(), end: z.int().min(3).max(12).optional() }),
  z.strictObject({ kind: z.literal('rope'), step: MetreStep.optional() }),
  z.strictObject({ kind: z.literal('wire'), name: z.string().min(1).max(4).optional(), piece: z.int().min(1).max(99) }),
  z.strictObject({ kind: z.literal('estimate'), name: z.enum(['回形针', '火柴']), span: rulerSpan }),
  z.strictObject({ kind: z.literal('body') }),
]);

export const RulerToolSchema = z.strictObject({
  mode: z.literal('ruler'), instruction: z.string().min(1).max(55), scene: rulerScene,
});
export type RulerTool = z.infer<typeof RulerToolSchema>;
