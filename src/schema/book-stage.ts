/**
 * 随题编排。画面由制稿端生成，安装时核对随题凭据与公开字段，手势只接受教具坐标。
 * 一问只存一次图。beats 顺序是播放顺序，step 选择绘制进度，允许两个讲解节拍停在同一步。
 */
import * as z from 'zod';
import { BookGridToolSchema } from './book-grid.ts';
import { PageMarksSchema } from './book-page-marks.ts';
import { PresentationSchema } from './book-presentation.ts';
import { teachingToolId, TeachingToolRefSchema } from './book-teaching-tool.ts';
import { SQUARE_PHASES } from './book-squares.ts';
import type { Action } from './book-lesson-story.ts';

export const STAGE_MIN_VERSION = '0.6.13';
const step = z.int().min(0).max(63);
const ms = z.int().min(0).max(15000);
const phase = z.enum(SQUARE_PHASES);
const point = (width: number, height: number) => z.tuple([z.number().min(0).max(width), z.number().min(0).max(height)]);
function action(p: ReturnType<typeof point>): z.ZodType<Action> {
  return z.discriminatedUnion('gesture', [
    z.strictObject({ gesture: z.literal('tap'), from: p }),
    z.strictObject({ gesture: z.enum(['swipe', 'drag']), from: p, to: p }),
  ]).refine(a => a.gesture === 'tap' || Math.hypot(a.from[0] - a.to[0], a.from[1] - a.to[1]) >= 1);
}
// 图形有数百种联合类型。这里只限容器，checkStage 再检查公开字段、大小和绑定摘要。
const picture = z.record(z.string().min(1).max(120), z.json());
// 每个额外位置独立授权。只传脚本标识，源码随当前代资源按需取。
const views = z.strictObject({
  page: teachingToolId.optional(), trial: teachingToolId.optional(), demo: teachingToolId.optional(),
  board: teachingToolId.optional(), overview: teachingToolId.optional(), notes: teachingToolId.optional(),
  example: teachingToolId.optional(),
}).optional();
// 主讲例题的留白和镜头范围在出书时确定，打开原图前即可计算窗口大小。
const panels = z.array(z.array(z.strictObject({
  height: z.int().min(0).max(2400),
  focus: z.array(z.string().min(1).max(80)).max(64).optional(),
}).nullable()).max(160)).max(32).optional();
export type StagePanels = z.infer<typeof panels>;
export type StageViews = z.infer<typeof views>;
export const LessonStageSchema = z.strictObject({
  marks: PageMarksSchema.optional(), views, panels, presentation: PresentationSchema.optional(),
  picture,
  // 其他数学布局只更换跟学画面，不接管原有活动和试做入口。
  instrument: TeachingToolRefSchema.extend({ api: z.literal(2), modes: z.tuple([z.literal('guide')]) }).optional(),
  beats: z.array(z.strictObject({
    step, action: action(point(800, 340)).optional(), ms: ms.optional(),
    note: z.string().max(240).optional(),
    revealed: z.array(z.string().min(1).max(180)).max(512).optional(),
  })).min(1).max(64),
}).refine(s => !!s.instrument === (s.picture.kind !== 'mathLesson'), '跟学图须绑定教具，逐问数学教具只绑定在小问题面上');

// 原图的布局参数只给随书程序。显示顺序由题稿决定，提问时使用同一拍的公开进度描述。
const beat = { phase, step, summary: z.string().min(1).max(240) };
export const PageStageSchema = z.strictObject({
  marks: PageMarksSchema.optional(), views, panels, picture,
  beats: z.array(z.union([
    z.strictObject({ ...beat, direction: z.enum(['left', 'right']), cue: z.string().min(1).max(100) }),
    z.strictObject({ ...beat, demo: z.string().regex(/^[a-z0-9-]{1,64}$/).optional(), ms: ms.optional() }),
  ])).min(1).max(160),
});

const edge = z.number().min(0).max(64);
const area = z.strictObject({ left: edge, right: edge, top: edge, bottom: edge })
  .refine(a => a.left < a.right && a.top < a.bottom);
const measure = z.int().min(0).max(32);
export const GridStageSchema = z.strictObject({
  marks: PageMarksSchema.optional(), views, panels,
  tool: BookGridToolSchema,
  motions: z.array(z.strictObject({
    step: z.enum(['swipe', 'turn', 'move', 'slide']), row: measure, lit: measure,
    action: action(point(6400, 3200)), areas: z.array(area).min(1).max(96),
  })).min(1).max(1024),
  review: z.array(z.strictObject({
    progress: z.strictObject({ phase: z.enum(['count', 'multiply', 'result', 'fill']), row: measure.optional() }),
    speech: z.string().min(1).max(180), ms, expression: z.string().min(1).max(240), result: z.int().optional(),
  })).min(3).max(35),
});
