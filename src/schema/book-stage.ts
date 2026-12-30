/**
 * 随题编排。画法名和参数安装时逐项对照本代公开题面，手势只接受教具坐标。
 * 一问只存一次图。beats 顺序是播放顺序，step 选择绘制进度，允许两个讲解节拍停在同一步。
 */
import { z } from 'zod';
import { BookGridToolSchema } from './book-grid.ts';
import { TeachingToolRefSchema } from './book-teaching-tool.ts';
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
// 图形有数百种联合类型。这里只限容器，compileActivity 在放行前与按原题生成的公开图精确比对。
const picture = z.record(z.string().min(1).max(120), z.json());
export const LessonStageSchema = z.strictObject({
  picture,
  // 其他数学布局只更换跟学画面，不接管原有活动和试做入口。
  instrument: TeachingToolRefSchema.extend({ api: z.literal(2), modes: z.tuple([z.literal('guide')]) }).optional(),
  beats: z.array(z.strictObject({
    step, action: action(point(800, 340)).optional(), ms: ms.optional(),
    note: z.string().max(240).optional(),
    revealed: z.array(z.string().min(1).max(180)).max(512).optional(),
  })).min(1).max(64),
}).refine(s => !!s.instrument === (s.picture.kind !== 'mathLesson'), '跟学图须绑定教具，逐问数学教具只绑定在小问题面上');

export const PageStageSchema = z.strictObject({
  picture,
  beats: z.array(z.union([
    z.strictObject({ phase, step, direction: z.enum(['left', 'right']), cue: z.string().min(1).max(100) }),
    z.strictObject({ phase, step, demo: z.enum(['white', 'black', 'answer']).optional(), ms: ms.optional() }),
  ])).min(1).max(160),
});

const edge = z.number().min(0).max(64);
const area = z.strictObject({ left: edge, right: edge, top: edge, bottom: edge })
  .refine(a => a.left < a.right && a.top < a.bottom);
const measure = z.int().min(0).max(32);
export const GridStageSchema = z.strictObject({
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
