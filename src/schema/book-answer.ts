/**
 * 通用作答 v1，制稿和家庭服务共用。槽归一小问，视图和教师规则分别引用槽名。
 * 第一项能力是上半圆画射线。一槽一格，绝对方向从正右逆时针数，起边决定读内圈还是外圈。
 * 不按题号、程序名或讲解参数推导答案。增加编码、控件或运算要同时提高实际用到它的包的门槛。
 */
import { z } from 'zod';
import type { PackedZone, ZonePack } from './zone-pack.ts';

export const ANSWER_MIN_VERSION = '0.6.18';
const name = z.string().regex(/^[a-z][a-zA-Z0-9_-]{0,31}$/);
const bind = z.tuple([name]);
const start = z.union([z.literal(0), z.literal(180)]);
const label = z.string().trim().min(1).max(40).regex(/^[^\r\n]+$/);
export const rayBlank = z.strictObject({ kind: z.literal('ray'), label, start });
const raySlot = z.strictObject({ name, codec: z.literal('ray@1'), start, label });
const rayView = z.strictObject({ kind: z.literal('ray'), bind, clockwise: z.boolean() });
export const AnswerSchema = z.strictObject({
  version: z.literal(1), slots: z.tuple([raySlot]), views: z.tuple([rayView]),
}).refine(({ slots: [s], views: [v] }) => v.bind[0] === s.name && v.clockwise === (s.start === 180),
  '射线控件须引用本问的格，沿上半圆从给定起边读数');
export type Answer = z.infer<typeof AnswerSchema>;
export type RaySlot = z.infer<typeof raySlot>;
export type RayView = z.infer<typeof rayView>;

export const AnswerCheckSchema = z.strictObject({
  version: z.literal(1),
  rules: z.tuple([z.strictObject({ op: z.literal('rayDirection'), bind, direction: z.int().min(0).max(180) })]),
});
export type AnswerCheck = z.infer<typeof AnswerCheckSchema>;

export function usesAnswerProtocol(pack: ZonePack): boolean {
  const uses = (q: PackedZone): boolean => {
    const a = q.teacher?.activity;
    return !!(a?.layout === 'mathLesson' && a.parts.some(p => p.answer) || q.children?.some(uses));
  };
  return pack.content.pages.some(page => page.zones.some(uses));
}

// scope 由家庭服务按原件、安装代和格义生成。相同 nonce 只可重试同一次编辑。
const nonce = z.string().regex(/^[0-9a-f]{32}$/);
// 两台设备可能同时从第 n 版连续写好几笔。仅比较 n+1 会让输掉的那台误接别人的笔。
const base = z.strictObject({ scope: z.string().regex(/^[0-9a-f]{64}$/), revision: z.int().nonnegative(), parent: nonce.optional() });
export const AnswerBasesSchema = z.record(z.string().min(1).max(128), base);
export type AnswerBases = z.infer<typeof AnswerBasesSchema>;
export const AnswerEditSchema = base.extend({ version: z.literal(1), nonce });
export type AnswerEdit = z.infer<typeof AnswerEditSchema>;
