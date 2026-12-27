/** 编稿时从两次增加的面积分别反推没有变的那条边，防止长、宽写反或把扩建后的面积写进答案。 */
import { z } from 'zod';
import type { MathBlank } from './book-math-lesson.ts';

const positive = z.int().min(1).max(9999);
export const areaStripTool = z.strictObject({
  kind: z.literal('areaStrip'), add: z.int().min(1).max(9), rightArea: positive, bottomArea: positive,
}).refine(t => t.rightArea < t.bottomArea && t.rightArea % t.add === 0 && t.bottomArea % t.add === 0,
  '分别加长、加宽后应能还原长大于宽的整米数长方形');

export function areaStripProblem(t: z.infer<typeof areaStripTool>, blanks: MathBlank[], demo: string[], keys: string[][]) {
  const { rightArea, bottomArea, add } = t;
  const width = rightArea / add, length = bottomArea / add;
  const values = [width, length, width * length];
  if (blanks.length !== 3 || keys.length !== 3 || blanks.some((b, i) =>
    b.kind !== 'digits' || b.label !== ['原宽', '原长', '原面积'][i] ||
    b.suffix !== (i === 2 ? '平方米' : '米') || keys[i]?.join() !== String(values[i])))
    return '按原宽、原长、原面积的顺序作答，边长用米，面积用平方米';
  const work = [
    '原宽 ' + rightArea + '÷' + add + '＝' + width + '（米）',
    '原长 ' + bottomArea + '÷' + add + '＝' + length + '（米）',
    length + '×' + width + '＝' + values[2] + '（平方米）',
  ];
  if (demo.join('|') !== work.join('|')) return '分别用窄条的面积除以增加的米数，最后只算原地的面积';
}
