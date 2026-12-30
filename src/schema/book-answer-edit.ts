/**
 * 课状态、作答请求和保存队列共享编辑版本。审稿和孩子端首屏只读这组字段，
 * 无需加载完整的制稿校验、控件布局或教师核对表。
 */
import * as z from 'zod';

// scope 由家庭服务按原件、安装代和格义生成。相同 nonce 只可重试同一次编辑。
const nonce = z.string().regex(/^[0-9a-f]{32}$/);
// 两台设备可能同时从第 n 版连续写好几笔。仅比较 n+1 会让输掉的那台误接别人的笔。
const base = z.strictObject({ scope: z.string().regex(/^[0-9a-f]{64}$/), revision: z.int().nonnegative(), parent: nonce.optional() });
export const AnswerBasesSchema = z.record(z.string().min(1).max(128), base);
export type AnswerBases = z.infer<typeof AnswerBasesSchema>;
export const AnswerEditSchema = base.extend({ version: z.literal(1), nonce });
export type AnswerEdit = z.infer<typeof AnswerEditSchema>;
