/**
 * 口诀、方阵与两步应用题共用题内起点。舞台和审稿用同一套手势，旧包按题型、入口补词。
 * 只在跟学出现的算式不写入孩子答卷。换口诀再试和照原题作答的帮助记录分开计算。
 */
import type { ReasoningPlan } from './book-activity.ts';
import { layout, legacyFrames, type LessonLayout } from './book-lesson-layout.ts';
import legacy from './book-reasoning-v36.json' with { type: 'json' };
import { drag, swipe, tap, type Point } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

export type ReasoningPicture = { kind: 'reasoning'; task: ReasoningPlan['task']; index: number };
export const relayY = (row: number) => 54 + row * 76;
export const pairFactor = (i: number) => i % 2 ? 9 - Math.floor(i / 2) : 2 + i / 2;
export const pairSlot = (i: number): Point => [109 + Math.floor(i / 2) * 194, 46 + i % 2 * 72];
export const rodX = (n: number, i: number) => 400 + (i - (n - 1) / 2) * 78;
export const treeX = (i: number) => 58 + i * 76;
export const cupX = treeX;
export const cabinX = (i: number) => 176 + i * 224;
export const passengerX = (i: number) => (i - 1.5) * 50;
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

export function reasoningLayoutSteps({ task }: ReasoningPlan, index: number): LessonLayout {
  const plan = layout({ kind: 'reasoning', task, index });
  const { add, show } = plan;
  switch (task) {
    case 'relay':
      if (!index) {
        add('count', swipe([76, relayY(0)], [412, relayY(0)]));
        add('group', swipe([244, relayY(0)], [244, relayY(2)]));
      } else {
        add('move', drag([604, relayY(3)], [244, relayY(3)]));
        add('fact', tap(611, 174));
      }
      show(2);
      break;
    case 'pairs': {
      const n = pairFactor(index), x = rodX(n, 0);
      add('count', swipe([x, 184], [x, 312]));
      add('group', swipe([x, 248], [rodX(n, n - 1), 248]));
      show(index % 2 ? 2 : 1);
      break;
    }
    case 'fingers': {
      const n = index + 1;
      add('move', tap(...fingerTip(n)));
      add('count', swipe(fingerTip(n + 1), fingerTip(10)));
      if (n === 3) add('move', tap(...fingerTip(4)));
      show(2);
      break;
    }
    case 'intervals':
      add('swipe', swipe([treeX(0), 169], [treeX(1), 169]));
      add('count', swipe([treeX(1.5), 183], [treeX(8.5), 183]), 8);
      add('multiply', tap(400, 286));
      show();
      break;
    case 'pose':
      if (!index) {
        add('count', swipe([52, 62], [436, 62]));
        add('group', swipe([244, 62], [244, 266]));
        add('multiply', tap(626, 180));
      } else {
        add('group', swipe([222, 47], [222, 292]));
        add('count', swipe([72, 47], [372, 47]));
      }
      show(2);
      break;
    case 'compare':
      if (!index) {
        add('count', swipe([94, 95], [94, 311]));
        add('group', swipe([94, 202], [706, 202]));
      } else {
        add('move', drag([407, 92], [407, 222]));
        add('group', tap(extraTreesX, 222));
      }
      show(index ? 3 : 2);
      break;
    case 'price':
      add('group', swipe([cupX(0), 129], [cupX(8), 129]));
      add('count', tap(cupX(9), 129));
      show(2);
      break;
    case 'patterns': {
      const n = index + 2, end = chess(n, 0, n - 1);
      // 先添一列，再添底行。右下角已经在列里数过，底行从旁边那颗开始。
      add('count', swipe(chess(n, n - 1, 0), chess(n, n - 1, n - 1)));
      add('group', n === 2 ? tap(...end) : swipe(chess(n, n - 2, n - 1), end));
      add('multiply', swipe(chess(n, 0, 0), chess(n, n - 1, 0)));
      show(2);
      break;
    }
    case 'transfer':
      if (index === 0) {
        add('count', swipe([cabinX(0) + passengerX(0), 119], [cabinX(0) + passengerX(3), 119]), 4);
        add('group', swipe([cabinX(0), 119], [cabinX(2), 119]));
      } else if (index === 1) {
        add('move', drag([cabinX(0), 119], [cabinX(0), 232]));
        add('group', swipe([cabinX(0), 232], [cabinX(2), 232]));
      } else if (index === 2) {
        add('move', drag([120, 92], [120, 235]));
        add('group', swipe([232, 235], [680, 235]), 5);
      } else {
        add('swipe', swipe([64, 214], [176, 214]));
        add('group', swipe([176, 214], [736, 214]));
      }
      show(index >= 2 ? 3 : 2);
      break;
  }
  return plan;
}

export function reasoningSteps(p: ReasoningPlan, i: number) {
  return legacyFrames(reasoningLayoutSteps(p, i), legacy[p.task][i]);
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
