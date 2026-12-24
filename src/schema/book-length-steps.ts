/**
 * 量长和选单位的跟学步骤。线段、参考长度和尺的坐标统一按图内厘米计算，
 * 随平板旋转和缩放一起变化。估计时先藏住刻度，让孩子有时间自己想。
 */
import type { PracticeMaterial } from './book-practice-source.ts';
import { drag, swipe, tap, type Action } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';

export const cmX = (n: number) => 100 + n * 66;
export const rulerLine = 129;
export const rulerHome = 246;

// 短段用轻点标出，避免手指盖住两端。
export const unitPaths: Action[] = [
  swipe([350, 302], [350, 102]), tap(350, 72), swipe([133, 210], [319, 210]),
  swipe([102, 245], [380, 245]), swipe([354, 303], [354, 30]),
];

type Board = ReturnType<typeof layout>;

function compareLengths(index: number, { add, show }: Board, { pencilCm, knifeCm }: PracticeMaterial['compareLengths']) {
  if (!index) {
    add('count', swipe([cmX(0), 49], [cmX(pencilCm), 49]));
    add('count', swipe([cmX(0), 130], [cmX(knifeCm), 130]));
  }
  add('swipe', swipe([cmX(knifeCm), 183], [cmX(pencilCm), 183]), pencilCm - knifeCm);
  show(2);
}

function measure(index: number, { add, show }: Board, { segments: segmentCm }: PracticeMaterial['measure']) {
  const n = segmentCm[index], trace = swipe([cmX(0), rulerLine], [cmX(n), rulerLine]);
  add('ready', trace);
  add('move', drag([cmX(0), rulerHome], [cmX(0), rulerLine]));
  add('count', trace, n);
  show();
}

function lengthUnits(index: number, { add, show }: Board) {
  add('ready', unitPaths[index]);
  show();
}

export const lengthActions = { compareLengths, measure, lengthUnits };
