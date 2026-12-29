/** 逐问讲稿、随书答卷和旧稿共用的单行文字与答格。这里不加载任何题型。 */
import { z } from 'zod';

export const mathLine = (max: number) => z.string().trim().min(1).max(max).regex(/^[^\r\n]+$/);
export const mathField = { label: mathLine(40), suffix: mathLine(12).optional() };
export const mathChoiceField = z.strictObject({
  ...mathField, kind: z.literal('choice'), choices: z.array(mathLine(22)).min(2).max(12)
    .refine(options => new Set(options).size === options.length),
  many: z.literal(true).optional(), onPage: z.literal(true).optional(), unmarked: mathLine(22).optional(),
});
