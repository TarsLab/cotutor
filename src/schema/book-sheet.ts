/**
 * 随书答卷 sheet@1。制包、安装和家庭服务只认格序、公开数据和程序身份，不认各科题型。
 * 一个小问至多一个作答入口。试做仍走原来的教具绑定。判据只保存在教师稿，
 * 摘要与本版签名清单复核后才允许在家庭服务使用。旁观小问没有作答与核对入口。
 */
import { z } from 'zod';
import { teachingToolId, TeachingToolRefSchema } from './book-teaching-tool.ts';
import { mathChoiceField, mathField, mathLine } from './book-lesson-field-source.ts';

// 题稿的每组答格、逐问映射、记录编码共用同一上限。
export const FIELD_LIMIT = 18;

const privateFields = new Set(['__proto__', 'prototype', 'constructor', 'teacher', 'keys', 'answers', 'answer',
  'answerChecks', 'prep', 'solution', 'solutions', 'grading', 'hints', 'judge', 'judges', 'criteria', 'rules', 'checks', 'correct',
  'methods', 'teaching', 'explanation', 'feedback', 'demo', 'speech', 'expected']);

// 不递归解析未知结构。先限层数和总量，也防止过深对象使校验器本身栈溢出。
export function publicData(data: unknown) { return safeData(data, true); }
function safeData(data: unknown, visible: boolean) {
  let count = 0;
  function valid(x: unknown, depth: number): boolean {
    if (++count > 4096 || depth > 14) return false;
    if (x === null || typeof x === 'boolean') return true;
    if (typeof x === 'string') return x.length <= 2048;
    if (typeof x === 'number') return Number.isFinite(x) && Math.abs(x) <= Number.MAX_SAFE_INTEGER;
    if (Array.isArray(x)) return x.length <= 512 && x.every(v => valid(v, depth + 1));
    if (!x || typeof x !== 'object' || Object.getPrototypeOf(x) !== Object.prototype) return false;
    const fields = Object.keys(x);
    return fields.length <= 128 && fields.every(k => k.length > 0 && k.length <= 64 && (visible ? !privateFields.has(k) : !['__proto__', 'prototype', 'constructor'].includes(k)) &&
      valid((x as Record<string, unknown>)[k], depth + 1));
  }
  return !!data && typeof data === 'object' && !Array.isArray(data) && valid(data, 0) && JSON.stringify(data).length <= 32768;
}
const params = z.custom<Record<string, unknown>>(publicData, '随书答卷只接收有界的公开题面');
const index = z.int().min(0).lt(FIELD_LIMIT);
const indices = z.array(index).max(FIELD_LIMIT).refine(list => new Set(list).size === list.length);
const count = z.int().positive().max(128);
const pos = z.int().min(0).max(1000);
const edge = z.number().min(0).max(1000);
const palette = z.array(mathLine(40)).min(1).max(128);

// 原页不加载答卷程序。须在原页回填文字或逐格同步的操作记录，用有界点列声明编码。
export const recordCodec = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('keys'), y: pos, symbols: palette, limit: count }),
  z.strictObject({ type: z.literal('sequence'), base: pos, symbols: palette, limit: count,
    ordered: z.literal(true).optional(), gap: pos.optional() }),
  z.strictObject({ type: z.literal('columns'), values: z.array(palette).min(1).max(FIELD_LIMIT) }),
  z.strictObject({ type: z.literal('ranges'), min: pos, max: pos, y: pos }).refine(c => c.max >= c.min),
  z.strictObject({ type: z.literal('point'), from: pos, span: pos, period: z.int().positive().max(1000),
    pending: pos, done: pos }).refine(c => c.from < c.period && c.span < c.period && c.pending !== c.done),
  z.strictObject({ type: z.literal('pairs'), count, y: pos }),
]);
const record = z.strictObject({
  ...mathField, kind: z.literal('record'), codec: recordCodec.optional(),
  sync: z.literal(true).optional(), append: mathLine(12).optional(),
}).refine(b => (!b.sync && !b.append) || !!b.codec);
export type SheetRecord = z.infer<typeof record>;
export const sheetJudge = z.strictObject({
  criteria: z.custom<Record<string, unknown>>(value => safeData(value, false), '判据参数超出限制').optional(),
  id: teachingToolId, sha256: z.string().regex(/^[a-f0-9]{64}$/), bytes: z.int().positive().max(131072),
});
export type SheetJudge = z.infer<typeof sheetJudge>;

export const sheetPart = z.strictObject({
  prompt: mathLine(160), lines: z.int().min(1).max(3),
  crop: z.tuple([edge, edge, edge, edge]).refine(([l, t, r, b]) => l < r && t < b).optional(),
  tool: z.strictObject({ kind: z.literal('instrument'), ref: TeachingToolRefSchema }),
  blanks: z.array(z.discriminatedUnion('kind', [
    z.strictObject({ ...mathField, kind: z.enum(['digits', 'expression', 'text', 'fraction']) }),
    mathChoiceField, record,
  ])).max(FIELD_LIMIT),
  sheet: z.strictObject({
    v: z.literal(1), id: teachingToolId.optional(), params,
    // 示范后的独立草稿没有格序、原笔或核对入口，按按钮才申请程序。
    scratch: z.strictObject({ id: teachingToolId, label: mathLine(40) }).optional(),
    // 图面与答卷数据分开。讲解只拿图面和本步允许揭晓的格号。
    share: indices.optional(),
    reads: z.array(z.strictObject({ zone: mathLine(64).optional(), row: z.int().min(0).max(63) })).min(1).max(8).optional(),
    scene: z.string().regex(/^[a-f0-9]{64}$/).optional(), reveal: z.array(indices).max(128).optional(),
    joint: z.literal(true).optional(), side: z.literal(true).optional(), draft: z.literal(true).optional(),
    note: z.literal(true).optional(), listen: z.literal(true).optional(), digit: indices.optional(),
  }),
}).refine(({ sheet, blanks, tool: { ref } }) => {
  if (!!blanks.length !== !!sheet.id || sheet.id === ref.id || ['answer', 'judge', 'scratch'].includes(ref.slot)) return false;
  if (sheet.scratch && (blanks.length || sheet.scratch.id === ref.id || sheet.reads || sheet.share || sheet.listen)) return false;
  if (sheet.joint && blanks.length < 2 || sheet.digit?.some(i => blanks[i]?.kind !== 'digits')) return false;
  if (sheet.share?.some(i => !['choice', 'record'].includes(blanks[i]?.kind))) return false;
  if (sheet.reveal?.some(row => row.some(i => i >= blanks.length))) return false;
  return blanks.length > 0 || ref.modes.length === 1 && !sheet.note && !sheet.draft;
}, '随书答卷入口或格位与小问不符');

export type SheetPart = z.infer<typeof sheetPart>;
