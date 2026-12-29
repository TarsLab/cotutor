/**
 * 纯随书数学小问。制稿可单独校验这一段，脚本名称、图形和玩法只归资源包。
 * 观察问只跟学。普通答格可试做，声明式作答按宿主控件写原笔。参考答案和示范由整题另行核对，不传给程序。
 */
import { z } from 'zod';
import { AnswerSchema, linksBlank, rayBlank, type Answer } from './book-answer.ts';
import { TeachingToolRefSchema } from './book-teaching-tool.ts';

export const mathLine = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
const pos = z.number().min(0).max(1000);
const crop = z.tuple([pos, pos, pos, pos]).refine(([l, t, r, b]) => l < r && t < b);
export const mathField = { label: mathLine(40), suffix: mathLine(12).optional() };
export const mathChoiceField = z.strictObject({
  ...mathField, kind: z.literal('choice'), choices: z.array(mathLine(22)).min(2).max(12)
    .refine(options => new Set(options).size === options.length),
  many: z.literal(true).optional(), onPage: z.literal(true).optional(), unmarked: mathLine(22).optional(),
});

const allowed = '普通随书答格只用单选和手写数字，其他格须声明支持的宿主控件';
const blank = z.discriminatedUnion('kind', [
  z.strictObject({ ...mathField, kind: z.literal('digits') }),
  rayBlank, linksBlank,
  mathChoiceField.refine(field => !field.many, allowed),
], { error: allowed });

// 原格仍负责旧笔回读，视图只拿公开槽。点名、位置、分组或顺序任一改变都不能沿用同一格。
export function matchesLinksBlank(answer: Answer, blank: unknown) {
  const slot = answer.slots[0];
  if (slot.codec !== 'links@1') return false;
  const result = linksBlank.safeParse(blank);
  if (!result.success) return false;
  const { label, dots, split } = result.data;
  return label === slot.label && split === slot.split && dots.length === slot.dots.length &&
    dots.every(({ name, x, y }, i) => name === slot.dots[i].name && x === slot.dots[i].x && y === slot.dots[i].y);
}

export const instrumentPart = z.strictObject({
  // 同一序号的解法成组核对。两格分别取自不同解法时不能判为完成。
  coupled: z.literal(true).optional(), calculator: z.never().optional(),
  prompt: mathLine(160), crop: crop.optional(), form: z.never().optional(),
  tool: z.strictObject({ kind: z.literal('instrument'), ref: TeachingToolRefSchema }),
  answer: AnswerSchema.optional(),
  lines: z.int().min(1).max(3), blanks: z.array(blank).max(9),
  // 混排题稿在内存中可保留空属性，写入任何值都属于重复绑定。
  instrument: z.never({ error: '同一小问只能引用一份随书教具' }).optional(),
}).refine(({ answer, tool: { ref }, blanks, coupled }) => {
  if (!answer) return !blanks.some(b => b.kind === 'ray' || b.kind === 'links') && ref.modes.length === (blanks.length ? 2 : 1);
  const [slot] = answer.slots, [b] = blanks;
  if (ref.api !== 2 || coupled || blanks.length !== 1) return false;
  if (slot.codec === 'links@1') return matchesLinksBlank(answer, b);
  return (slot.codec === 'ray@1' || slot.codec === 'ray@2') && ref.modes.length === 1 &&
    b.kind === 'ray' && b.start === slot.start && b.label === slot.label;
}, '普通小问有答格时须有试做模式，通用作答须由宿主独占答格且与声明一致');
