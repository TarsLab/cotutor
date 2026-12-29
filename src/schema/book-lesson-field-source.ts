/** 逐问讲稿、随书答卷和旧稿共用的单行文字与答格。这里不加载任何题型。 */
import { z } from 'zod';

export const mathLine = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
export const mathField = { label: mathLine(40), suffix: mathLine(12).optional() };
export const mathChoiceField = z.strictObject({
  ...mathField, kind: z.literal('choice'), choices: z.array(mathLine(22)).min(2).max(12)
    .refine(options => new Set(options).size === options.length),
  many: z.literal(true).optional(), onPage: z.literal(true).optional(), unmarked: mathLine(22).optional(),
});

/** 公开选项按原字面和声明顺序比较。写法是否等价由各自的判据决定。 */
export function choiceProblem(b: z.infer<typeof mathChoiceField>, values: string[], printed: boolean) {
  if (printed !== !!b.onPage) return '选项与原格不符';
  if (b.unmarked && (!b.onPage || b.many || !b.choices.includes(b.unmarked))) return '留空选项只用于原格单选';
  if (b.many && b.choices.some(v => v.includes('、'))) return '多选项内不能再用顿号';
  for (const value of values) {
    const selected = b.many ? value.split('、') : [value];
    if (b.choices.filter(v => selected.includes(v)).join('、') !== value) return '选项或作答依据不符，请按题面顺序填写';
  }
}
