/**
 * 通用作答 v1，制稿和家庭服务共用。槽归一小问，视图和教师规则分别引用槽名。
 * 一槽一格。ray@1 从正右或正左起，沿上半圆作图。ray@2 可旋转半圆尺，起边与读数方向共同确定尺面。
 * 两者原笔和 rayDirection 都是从正右逆时针数的绝对方向。声明不含目标角，核对表单独交给家庭服务。
 * 不按题号、程序名或讲解参数推导答案。增加编码、控件或运算要同时提高实际用到它的包的门槛。
 */
import { z } from 'zod';
import type { PackedZone, ZonePack } from './zone-pack.ts';

export const ANSWER_MIN_VERSION = '0.6.18';
export const ROTATED_RAY_MIN_VERSION = '0.6.19';
const name = z.string().regex(/^[a-z][a-zA-Z0-9_-]{0,31}$/);
const bind = z.tuple([name]);
const direction = z.int().min(0).max(359);
const label = z.string().trim().min(1).max(40).regex(/^[^\r\n]+$/);
export const rayBlank = z.strictObject({ kind: z.literal('ray'), label, start: direction });
const raySlot = z.strictObject({ name, codec: z.enum(['ray@1', 'ray@2']), start: direction, label });
const rayView = z.strictObject({ kind: z.literal('ray'), bind, clockwise: z.boolean() });
export const AnswerSchema = z.strictObject({
  version: z.literal(1), slots: z.tuple([raySlot]), views: z.tuple([rayView]),
}).refine(({ slots: [s], views: [v] }) => v.bind[0] === s.name &&
  (s.codec === 'ray@2' || s.start === (v.clockwise ? 180 : 0)),
  '射线控件须引用本问的格，水平尺须从对应的零刻度起读');
export type Answer = z.infer<typeof AnswerSchema>;
export type RaySlot = z.infer<typeof raySlot>;
export type RayView = z.infer<typeof rayView>;

export const AnswerCheckSchema = z.strictObject({
  version: z.literal(1),
  rules: z.tuple([z.strictObject({ op: z.literal('rayDirection'), bind, direction })]),
});
export type AnswerCheck = z.infer<typeof AnswerCheckSchema>;

export function answerMinimum(answer: Answer) {
  return answer.slots[0].codec === 'ray@2' ? ROTATED_RAY_MIN_VERSION : ANSWER_MIN_VERSION;
}

// 单元制包、整册重建和家庭安装共用。旧题可以和新版同册，不能只看遇到的第一格。
export function packAnswerMinimum(packs: readonly ZonePack[]) {
  let minimum: ReturnType<typeof answerMinimum> | undefined;
  function visit(q: PackedZone) {
    const a = q.teacher?.activity;
    if (a?.layout === 'mathLesson') for (const part of a.parts) {
      if (part.answer && minimum !== ROTATED_RAY_MIN_VERSION) minimum = answerMinimum(part.answer);
    }
    q.children?.forEach(visit);
  }
  for (const pack of packs) for (const page of pack.content.pages) page.zones.forEach(visit);
  return minimum;
}

// 旧制稿提交重建时仍从这里判断是否使用第一批通用格。
export function usesAnswerProtocol(pack: ZonePack): boolean {
  return packAnswerMinimum([pack]) !== undefined;
}

// scope 由家庭服务按原件、安装代和格义生成。相同 nonce 只可重试同一次编辑。
const nonce = z.string().regex(/^[0-9a-f]{32}$/);
// 两台设备可能同时从第 n 版连续写好几笔。仅比较 n+1 会让输掉的那台误接别人的笔。
const base = z.strictObject({ scope: z.string().regex(/^[0-9a-f]{64}$/), revision: z.int().nonnegative(), parent: nonce.optional() });
export const AnswerBasesSchema = z.record(z.string().min(1).max(128), base);
export type AnswerBases = z.infer<typeof AnswerBasesSchema>;
export const AnswerEditSchema = base.extend({ version: z.literal(1), nonce });
export type AnswerEdit = z.infer<typeof AnswerEditSchema>;
