/** 舞台和老师的窗图使用同一个彩铅轨迹。固定起落笔，并检查字下的点和遮盖物不会相互混淆。 */
import { check, done } from './_check.ts';
import { pencilShape } from '../src/ui/stage/book-teacher-pencil.ts';
import { underPath } from '../src/ui/stage/book-annotations.ts';

const box: [number, number, number, number] = [37, 24, 237, 64];
const ring = pencilShape('圈', '一共', box);
check('原页与旧作业的圈可重复绘制', ring && 'path' in ring && ring.path.startsWith('M') &&
  JSON.stringify(ring) === JSON.stringify(pencilShape('圈', '一共', box)));
const line = underPath(box);
check('划线沿字底，运笔起止点留在原字框左右端', line[0][0] === 37 && line.at(-1)![0] === 237 &&
  line.every(([x, y], i) => (!i || x > line[i - 1][0]) && y > box[3] && y < box[3] + 10));
check('短字划线也不反折', underPath([1, 1, 4, 30]).every(([x, y]) => x >= 1 && x <= 4 && y > 30));
const points = pencilShape('加点', '一共，几个？', box);
check('只在字下加点，句读处没有多余的点', points && 'dots' in points && points.dots.length === 4 &&
  points.dots.every(({ cx, cy, r }, i) => cx === 62 + 50 * i && cy - r > box[3]));
check('遮盖仍可单独揭开', !pencilShape('遮', '一共', box) && !pencilShape('盖', '一共', box));
done();
