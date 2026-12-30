/** 跟学动作的命中区域。随书与内置画面共用，计算接管位置无需加载跳格画笔。 */
import type { Action } from '../../schema/book-lesson-story.ts';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { weekY } from '../../schema/book-lesson-geometry.ts';
import { landing } from '../../schema/book-track-steps.ts';

export const trackRise = 34;

// 横滑以两行基线的中点分界，包括动物名、数字和弧顶。上下对齐时只接管指引线附近。
function trackArea(action: Action) {
  if (action.gesture === 'tap') return;
  const [x, y] = action.from;
  const half = (landing(1, 0, 1)[1] - landing(0, 0, 1)[1]) / 2;
  if (action.gesture === 'drag') {
    return { left: x - half, right: x + half, top: Math.min(y, action.to[1]) - half,
      bottom: Math.min(340, Math.max(y, action.to[1]) + half) };
  }
  return { left: 0, top: Math.max(0, y - half), right: 800, bottom: Math.min(340, y + half) };
}

// 数轴和日历有清晰的行界，整行都能接手。其他图形按当前箭头自动生成区域。
export function lessonArea({ picture, action, phase }: LessonFrame) {
  if (!action || action.gesture === 'tap') return;
  if (picture.kind === 'tracks') return trackArea(action);
  const y = action.from[1];
  if (picture.kind === 'multiples' && phase === 'jump') {
    return { left: 0, right: 800, top: y - trackRise - 24, bottom: y + 67 };
  }
  if (picture.kind === 'week') {
    const half = (weekY(1) - weekY(0)) / 2;
    return { left: action.from[0] - 38, right: action.to[0] + 38, top: y - half, bottom: y + half };
  }
}
