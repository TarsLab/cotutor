/**
 * 原图练习和图示口诀的公开条件。原件里的框和主讲教具已经给出的组数不用重抄。
 * 可画成多种实物时允许改用点阵。题面不能夹带正确连线、排列或解答。
 */
import { z } from 'zod';
import { box } from './book-exercise-material.ts';

const n = z.int().min(2).max(9);
const name = z.string().regex(/^\p{Script=Han}{1,6}$/u);
const unit = name.max(3);
const units = z.array(unit).min(1).max(5).refine(a => new Set(a).size === a.length);
const object = z.strictObject({ each: n, unit, icon: z.enum(['fish', 'wall', 'dots']) })
  .refine(o => o.icon === 'dots' || o.each === (o.icon === 'fish' ? 7 : 9));
const split = z.strictObject({ parts: n, each: n });
const offset = z.literal([0, 1, -1]);
export const figureMaterial = {
  apples: split.extend({ apple: box, bears: z.array(box).min(2).max(6) }).refine(a => a.bears.length === a.parts),
  links: z.strictObject({ leafBoxes: z.array(box).length(5), flowerBoxes: z.array(box).length(5) }),
  circles: split.extend({ each: n.max(6) }),
  brushes: split,
  calendar: z.strictObject({ columns: z.array(name.max(1)).min(3).max(9), days: z.int().min(3).max(45), unit }),
  keys: z.strictObject({ white: n.min(3), black: z.array(z.int().min(1).max(8)).min(2).max(8) })
    .refine(({ white, black }) => black.every((k, i) => k < white && (!i || k > black[i - 1]))),
  // 0 只留末式。另两种先示范一种变换，再为逆向变换和末式各留一空。
  group: z.strictObject({ first: z.tuple([offset, offset, offset]) }),
  petals: z.strictObject({ factors: z.array(z.int().min(1).max(9)).min(3).max(9).refine(a => new Set(a).size === a.length) }),
  objects: z.strictObject({ sets: z.tuple([object, object]) }),
  cake: z.strictObject({ food: name, fruit: name, fruitUnits: units, pieceUnits: units, icon: z.enum(['berry', 'dot']) })
    .refine(m => m.food !== m.fruit && !m.fruitUnits.some(u => m.pieceUnits.includes(u))),
};
export type Keyboard = z.infer<typeof figureMaterial.keys>;
export type CakeMaterial = z.infer<typeof figureMaterial.cake>;

// 拼图逐幅给中心、缩放比例和各片轮廓。坐标只能是点列，不能把任意 SVG 写入书稿。
const coord = z.number().min(0).max(1000);
const polygon = z.string().max(160).regex(/^\d{1,3}(?:\.\d+)?[,]\d{1,3}(?:\.\d+)?(?: \d{1,3}(?:\.\d+)?[,]\d{1,3}(?:\.\d+)?){2,11}$/);
const puzzle = z.tuple([coord, coord, z.number().min(.1).max(5), z.array(polygon).min(3).max(9)]);
export const multipleMaterial = z.strictObject({
  item: name, unit, table: z.tuple([name, name]).optional(), puzzles: z.array(puzzle).min(3).max(9).optional(),
  // 九的口诀另有一步观察个位、十位，再试用几个十减几。只给示例的组数。
  pattern: n.optional(),
});
export type MultipleMaterial = z.infer<typeof multipleMaterial>;
