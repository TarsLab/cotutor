/**
 * 随题小程序的公开资源和单步画面。编稿器、独立预览与舞台共用。
 * 只传有限图形和本题的录音编号，不能传网页、地址、任意属性或笔迹格名。
 */
import * as z from 'zod';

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
// 组是一个可移动的矩形，内部图元使用局部坐标。拖动只会回传事先列出的动作名。
// 同一 id 跨帧移动，face 正反变化时翻面；首次打开没有过渡，不必在局面里保存动画进度。
const action = key.refine(s => s !== 'open' && s !== 'listen');
const group = z.strictObject({
  id: action, x: z.number().min(0), y: z.number().min(0),
  width: z.number().positive(), height: z.number().positive(),
  items: z.array(shape).min(1).max(16), face: z.enum(['front', 'back']).optional(),
  label: short(24).optional(), tap: action.optional(),
  drops: z.array(z.strictObject({ target: action, action })).min(1).max(16).optional(),
}).refine(g => g.x + g.width <= 800 && g.y + g.height <= 390, '图形组超出画布')
  .refine(g => !(g.tap || g.drops) || !!g.label, '可操作的图形组须有名称');
export type ProgramGroup = z.infer<typeof group>;

type Controls = { buttons: { id: string }[]; groups?: ProgramGroup[] };
export function programActions(frame: Controls): string[] {
  const ids = frame.buttons.map(b => b.id);
  for (const g of frame.groups ?? []) {
    if (g.tap) ids.push(g.tap);
    for (const drop of g.drops ?? []) ids.push(drop.action);
  }
  return ids;
}

export const ProgramFrameSchema = z.strictObject({
  state: z.string().regex(/^[A-Za-z0-9._,-]{0,120}$/),
  shapes: z.array(shape).max(100),
  groups: z.array(group).min(1).max(32).refine(distinct).optional(),
  spin: z.strictObject({ ...center, angle: z.number().min(0).lt(360), items: z.array(shape).max(12) }).optional(),
  duration: z.int().min(400).max(1400).optional(),
  message: short(38),
  buttons: z.array(z.strictObject({ id: action, label: short(12) })).min(1).max(3).refine(distinct),
  cue: key, speak: z.boolean().optional(),
}).refine(f => !f.duration || f.spin).refine(f => {
  if (!f.groups) return true;
  const ids = new Set(f.groups.map(g => g.id));
  const actions = programActions(f);
  return new Set(actions).size === actions.length &&
    f.groups.every(g => !g.drops || (new Set(g.drops.map(d => d.target)).size === g.drops.length &&
      g.drops.every(d => d.target !== g.id && ids.has(d.target)))) &&
    f.groups.reduce((n, g) => n + g.items.length, f.shapes.length + (f.spin?.items.length ?? 0)) <= 220;
}, '画面动作重复、落点不符或图元过多');
export type ProgramFrame = z.infer<typeof ProgramFrameSchema>;
export type ProgramInput = { action: string; state: string; random: number };
