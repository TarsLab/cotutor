/** 两次扩建共用原地的右边和下边。正数向右，负数向下，中间经过原图，防止把两个条件累加。 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { swipe, tap } from './book-lesson-story.ts';

export type AreaStrip = Extract<MathTool, { kind: 'areaStrip' }>;
export const plot = { left: 135, right: 525, top: 76, bottom: 232, strip: 74 };

export function stripProgress(step: number, fraction: number) {
  // 描过同长的边时，先留住完整窄条，再收回。
  const starts = [0, 0, 1, 1, 0, -1, -1, 0];
  const a = starts[step] ?? 0, b = starts[step + 1] ?? 0;
  return a + (b - a) * fraction;
}

export function areaStripDrawing(t: AreaStrip, plan: ReturnType<typeof layout>) {
  const { left, right, top, bottom, strip } = plot;
  plan.add('ready', tap(330, 154), undefined, '两次都从同一个长方形出发');
  plan.add('move', swipe([right, 154], [right + strip, 154]), undefined, '向右加长' + t.add + '米');
  plan.add('group', swipe([right, top], [right, bottom]), undefined, '竖条贴住原来的宽');
  plan.add('move', swipe([right + strip, 154], [right, 154]), undefined, '收回第一条');
  plan.add('move', swipe([330, bottom], [330, bottom + strip]), undefined, '向下加宽' + t.add + '米');
  plan.add('group', swipe([left, bottom], [right, bottom]), undefined, '横条贴住原来的长');
  plan.add('result', swipe([330, bottom + strip], [330, bottom]), undefined, '只求原长方形的面积');
}
