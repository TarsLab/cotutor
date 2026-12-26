/**
 * 随题小程序的公开资源和单步画面。编稿器、独立预览与舞台共用。
 * 只传有限图形和本题的录音编号，不能传网页、地址、任意属性或笔迹格名。
 */
import { z } from 'zod';

const key = z.string().regex(/^[a-z][a-z0-9-]{0,23}$/);
const short = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
const clip = z.strictObject({
  id: key, text: short(240),
  mp3: z.string().min(128).max(384_000).refine(s => {
    if (s.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return false;
    const head = atob(s.slice(0, 4));
    return head === 'ID3' || head.charCodeAt(0) === 255 && (head.charCodeAt(1) & 230) === 226;
  }, '录音须为 MP3'),
});
const distinct = (items: { id: string }[]) => new Set(items.map(i => i.id)).size === items.length;
export const ProgramBundleSchema = z.strictObject({
  source: z.string().trim().min(1).max(32_768),
  clips: z.array(clip).min(1).max(12).refine(distinct, '录音编号重复'),
});
// 首屏只带版本、程序摘要前缀和入口名。点题后才加载本代的 JS 和录音。
export const BookProgramSchema = z.strictObject({
  v: z.literal(1), id: z.string().regex(/^[a-f0-9]{16}$/), label: short(12),
  bundle: ProgramBundleSchema.optional(),
});
export type BookProgram = z.infer<typeof BookProgramSchema>;
export type ProgramBundle = z.infer<typeof ProgramBundleSchema>;

const coord = z.number().min(-1600).max(1600);
const length = z.number().min(0).max(1600);
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const style = { fill: color, stroke: color.optional(), strokeWidth: z.number().min(0).max(20).optional() };
const xy = { x: coord, y: coord };
const center = { cx: coord, cy: coord };
const shape = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('circle'), ...center, r: length, ...style }),
  z.strictObject({ kind: z.literal('rect'), ...xy, width: length, height: length, rx: length.optional(), ...style }),
  z.strictObject({ kind: z.literal('text'), ...xy, text: short(64), size: z.number().min(10).max(80), ...style }),
  z.strictObject({ kind: z.literal('path'), d: z.string().max(512).regex(/^[Mm][MmLlHhVvAaQqCcZz0-9 ,.+-]+$/), ...style }),
]);
export const ProgramFrameSchema = z.strictObject({
  state: z.string().regex(/^[A-Za-z0-9._,-]{0,120}$/),
  shapes: z.array(shape).max(100),
  spin: z.strictObject({ ...center, angle: z.number().min(0).lt(360), items: z.array(shape).max(12) }).optional(),
  duration: z.int().min(400).max(1400).optional(),
  message: short(38),
  buttons: z.array(z.strictObject({ id: key.refine(s => s !== 'open' && s !== 'listen'), label: short(12) })).min(1).max(3).refine(distinct),
  cue: key, speak: z.boolean().optional(),
}).refine(f => !f.duration || f.spin);
export type ProgramFrame = z.infer<typeof ProgramFrameSchema>;
export type ProgramInput = { action: string; state: string; random: number };
