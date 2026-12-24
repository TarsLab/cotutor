/**
 * 口诀、方阵与两步应用题共用题内起点。舞台和审稿用同一套手势。
 * 只在跟学出现的算式不写入孩子答卷。换口诀再试和照原题作答的帮助记录分开计算。
 */
import type { Fingers, Poster, Relay } from './book-reasoning.ts';
import type { Material, TaskMaterial } from './book-exercise-material.ts';
import type { ReasoningPlan } from './book-activity.ts';
import { layout, type LessonLayout } from './book-lesson-layout.ts';
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

export type ReasoningPicture = { kind: 'reasoning'; index: number } & (
  | { task: 'relay'; relay: Relay }
  | { task: 'fingers'; fingers: Fingers }
  | { task: 'pose'; poster: Poster }
  | TaskMaterial<Exclude<ReasoningPlan['task'], 'relay' | 'fingers' | 'pose'>>
);

export function relayLayout({ factor, rows }: Relay) {
  const pitch = Math.min(76, 266 / (rows - 1));
  const x = (i: number, width = 42) => 244 + (i - (factor - 1) / 2) * width;
  const y = (i: number) => 168 + (i - (rows - 1) / 2) * pitch;
  return { x, y, pitch };
}

export function posterLayout(p: Poster, index: number) {
  const rows = index ? p.newRows : p.rows, total = p.rows * p.cols, cols = total / rows;
  const dx = Math.min(60, 384 / (cols - 1)), dy = Math.min(68, 245 / (rows - 1));
  const cx = index ? 222 : 244, cy = index ? 169.5 : 164;
  const x = (i: number) => cx + (i - (cols - 1) / 2) * dx;
  const y = (i: number) => cy + (i - (rows - 1) / 2) * dy;
  return { rows, cols, total, x, y, cx, dy };
}
export const pairSlot = (i: number): Point => [109 + Math.floor(i / 2) * 194, 46 + i % 2 * 72];
export const rodX = (n: number, i: number) => 400 + (i - (n - 1) / 2) * 78;
export const treeX = (i: number, trees: number) => 58 + i * 684 / (trees - 1);
export const cupX = treeX;
export function transferLayout({ seats, cabins, perCar }: Material['transfer']) {
  const total = seats * cabins, cars = total / perCar;
  const width = 672 / cabins, span = 672 / cars;
  const cabinX = (i: number) => 64 + (i + .5) * width;
  const passengerX = (i: number) => (i - (seats - 1) / 2) * Math.min(50, (width - 16) / seats);
  const carX = (i: number) => 64 + (i + .5) * span;
  return { total, cars, width, span, cabinX, passengerX, carX };
}
export const extraTreesX = 657;
export const chess = (n: number, i: number, j: number): Point => {
  const pitch = Math.min(86, 280 / n);
  return [212 + (i - (n - 1) / 2) * pitch, 170 + (j - (n - 1) / 2) * pitch];
};

// 掌心朝自己，从画面最左边的拇指起数。独立作答也用这十个落点。
export function fingerTip(n: number): Point {
  const i = Math.min(n - 1, 10 - n);
  const x = [69, 145, 204, 263, 322][i];
  return [n <= 5 ? x : 800 - x, [142, 79, 49, 69, 106][i]];
}

export function reasoningLayoutSteps(p: ReasoningPlan, index: number): LessonLayout {
  const { task } = p;
  const data = task === 'relay' ? { task, relay: p.relay }
    : task === 'pose' ? { task, poster: p.poster }
    : task === 'fingers' ? { task, fingers: p.fingers } : { task, material: p.material } as TaskMaterial<typeof task>;
  const plan = layout({ kind: 'reasoning', index, ...data });
  const { add, show } = plan;
  switch (task) {
    case 'relay': {
      const { x, y } = relayLayout(p.relay);
      const last = p.relay.rows - 1;
      if (!index) {
        add('count', swipe([x(0), y(0)], [x(p.relay.factor - 1), y(0)]));
        add('group', swipe([244, y(0)], [244, y(last - 1)]));
      } else {
        add('move', drag([604, y(last)], [244, y(last)]));
        add('fact', tap(611, 174));
      }
      show(2);
      break;
    }
    case 'pairs': {
      const n = p.material.factors[index], x = rodX(n, 0);
      add('count', swipe([x, 184], [x, 312]));
      add('group', swipe([x, 248], [rodX(n, n - 1), 248]));
      show(index % 2 ? 2 : 1);
      break;
    }
    case 'fingers': {
      const n = p.fingers.examples[index];
      add('move', tap(...fingerTip(n)));
      add('count', swipe(fingerTip(n + 1), fingerTip(10)));
      if (index === 2) add('move', tap(...fingerTip(p.fingers.examples[3])));
      show(2);
      break;
    }
    case 'intervals': {
      const { trees } = p.material;
      add('swipe', swipe([treeX(0, trees), 169], [treeX(1, trees), 169]));
      add('count', swipe([treeX(1.5, trees), 183], [treeX(trees - 1.5, trees), 183]), trees - 2);
      add('multiply', tap(400, 286));
      show();
      break;
    }
    case 'pose': {
      const { x, y, cx, cols, rows } = posterLayout(p.poster, index);
      if (!index) {
        add('count', swipe([x(0), y(0)], [x(cols - 1), y(0)]));
        add('group', swipe([cx, y(0)], [cx, y(rows - 1)]));
        add('multiply', tap(626, 180));
      } else {
        add('group', swipe([cx, y(0)], [cx, y(rows - 1)]));
        add('count', swipe([x(0), y(0)], [x(cols - 1), y(0)]));
      }
      show(2);
      break;
    }
    case 'compare':
      if (!index) {
        add('count', swipe([94, 95], [94, 95 + (p.material.each - 1) * 27]));
        add('group', swipe([94, 202], [706, 202]));
      } else {
        add('move', drag([407, 92], [407, 222]));
        add('group', tap(extraTreesX, 222));
      }
      show(index ? 3 : 2);
      break;
    case 'price': {
      const { cups } = p.material;
      add('group', swipe([cupX(0, cups), 129], [cupX(cups - 2, cups), 129]));
      add('count', tap(cupX(cups - 1, cups), 129));
      show(2);
      break;
    }
    case 'patterns': {
      const n = p.material.sides[index], end = chess(n, 0, n - 1);
      // 先添一列，再添底行。右下角已经在列里数过，底行从旁边那颗开始。
      add('count', swipe(chess(n, n - 1, 0), chess(n, n - 1, n - 1)));
      add('group', n === 2 ? tap(...end) : swipe(chess(n, n - 2, n - 1), end));
      add('multiply', swipe(chess(n, 0, 0), chess(n, n - 1, 0)));
      show(2);
      break;
    }
    case 'transfer': {
      const { seats, cabins } = p.material;
      const { cabinX, passengerX, carX, cars, span } = transferLayout(p.material);
      if (index === 0) {
        add('count', swipe([cabinX(0) + passengerX(0), 119], [cabinX(0) + passengerX(seats - 1), 119]), seats);
        add('group', swipe([cabinX(0), 119], [cabinX(cabins - 1), 119]));
      } else if (index === 1) {
        add('move', drag([cabinX(0), 119], [cabinX(0), 232]));
        add('group', swipe([cabinX(0), 232], [cabinX(cabins - 1), 232]));
      } else if (index === 2) {
        add('move', drag([carX(0), 92], [carX(0), 235]));
        add('group', swipe([carX(1), 235], [carX(cars - 1), 235]), cars - 1);
      } else {
        add('swipe', swipe([64, 214], [64 + span, 214]));
        add('group', swipe([64 + span, 214], [736, 214]));
      }
      show(index >= 2 ? 3 : 2);
      break;
    }
  }
  return plan;
}

// 跟着老师接三九、四九，不代表看过独立练习的五九、七九或第六根手指。
// 读第二问时，沿用上一问的总数。直到看见完整示范才把两道算式一起记为已讲。
export function reasoningReveal(p: ReasoningPlan, part: PagePart, step: number) {
  if (p.task === 'relay' || p.task === 'fingers') return [];
  const i = p.starts.indexOf(part.start);
  const last = reasoningLayoutSteps(p, i).frames.length - 1;
  const demo = step >= last;
  const ids = p.groups.flat().map(id => p.page + '.' + id);
  if (p.task === 'pairs') return ids.slice(0, i + Number(demo));
  if ((p.task === 'compare' && i === 1) || (p.task === 'transfer' && i >= 2)) return demo ? ids : [ids[2]];
  // 贴作品的两种问法都先亮出问题，再示范算式和答句。
  if (p.task === 'pose' && step === last - 1) return [part.cells[0]];
  return demo ? part.cells : [];
}
