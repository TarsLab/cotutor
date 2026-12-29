/**
 * 制稿、安装和舞台共用的随书教具引用。第一版一问一个位置，题面只描述公开参数；
 * 对象摘要和原件绑定由本代签名索引决定。新增程序沿用同一接口，不按名字选择代码。
 */
import { z } from 'zod';

export const TEACHING_TOOL_MIN_VERSION = '0.6.16';
export const TEACHING_TOOL_V2_MIN_VERSION = '0.6.17';
export const teachingToolApi = z.union([z.literal(1), z.literal(2)]);
export const teachingToolId = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/);
const scalar = z.union([z.string().max(256), z.number().min(-1e6).max(1e6), z.boolean()]);
const key = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,47}$/)
  .refine(k => !['constructor', 'prototype', 'teacher', 'keys', 'answers', 'answerChecks', 'prep', 'solution'].includes(k));
export const TeachingToolRefSchema = z.strictObject({
  id: teachingToolId, api: teachingToolApi, slot: teachingToolId,
  modes: z.union([z.tuple([z.literal('guide')]), z.tuple([z.literal('guide'), z.literal('paper')])]),
  params: z.record(key, z.union([scalar, z.array(scalar).max(128)]))
    .refine(p => Object.keys(p).length <= 64 && JSON.stringify(p).length <= 8192, '随书教具参数太多'),
  stateVersion: z.int().positive().max(65535),
});
export type TeachingToolRef = z.infer<typeof TeachingToolRefSchema>;
