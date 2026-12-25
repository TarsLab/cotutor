/**
 * 量长和选单位的跟学步骤。线段、参考长度和尺的坐标统一按图内厘米计算，
 * 随平板旋转和缩放一起变化。估计时先藏住刻度，让孩子有时间自己想。
 */
import { comparisons } from './book-practice-combinations.ts';
import type { PracticeMaterial } from './book-practice-source.ts';
import { unitParts } from './book-practice.ts';
import { drag, swipe, tap, type Action } from './book-lesson-story.ts';
import type { layout } from './book-lesson-layout.ts';

export const cmX = (n: number) => 100 + n * 66;
export const rulerLine = 129;
export const rulerHome = 246;

// 短段用轻点标出，避免手指盖住两端。
export function unitIllustration(m: PracticeMaterial['lengthUnits'], index: number) {
  const { icon, part, size } = unitParts(m.words)[index];
  let action: Action;
  if (part) action = tap(350, 72);
  else if (size === 2) action = swipe([350, 302], [350, 102]);
  else if (icon === 'step') action = swipe([102, 245], [380, 245]);
  else if (icon === 'pole') action = swipe([354, 303], [354, 30]);
  else if (icon === 'child') action = swipe([350, 302], [350, 42]);
  else action = swipe([133, 210], [319, 210]);
  return { icon, part, size, action };
}

type Board = ReturnType<typeof layout>;

function compareLengths(index: number, { add, show }: Board, m: PracticeMaterial['compareLengths']) {
  const { pencilCm, knifeCm } = m;
  if (comparisons(m)[index].measure) {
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

function lengthUnits(index: number, { add, show }: Board, material: PracticeMaterial['lengthUnits']) {
  add('ready', unitIllustration(material, index).action);
  show();
}

export const lengthActions = { compareLengths, measure, lengthUnits };
