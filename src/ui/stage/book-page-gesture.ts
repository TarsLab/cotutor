/**
 * 原图练习的教具图、指引和起手区共用 SVG 坐标。数轴上可以接着小手从弧顶起跳，
 * 琴键按正在数的一排分区，题干和右侧算式仍留给翻阅。
 */
import type { Action } from '../../schema/book-lesson-story.ts';
import type { PageFrame, PageGuidePlan } from '../../schema/book-page-steps.ts';
import type { GuideArea } from './book-guide-gesture.ts';

export type PageSwipe = Exclude<Action, { gesture: 'tap' }> & { rise?: number };

export function dotColumns(groups: number) {
  const width = Math.max(4, groups + 1) * 54;
  const last = width / 2 + (groups - 1) * 27;
  return { width, first: width - last, last };
}

export function keyboardSize(all: boolean, octaves: number) {
  // 多组时保留相同画幅，答卷的圈画坐标不会跟着组数变化。
  const w = all ? 686 / (7 * octaves) : 68, h = all ? 122 : 210;
  return { w, h, blackHeight: h * .64 };
}

export const jumpRise = 63.5;
export function jumpScale(forward: boolean, length: number) {
  const gaps = length + 2, pitch = 638 / gaps;
  const x = (i: number) => 40 + (forward ? i + 2 : gaps - 2 - i) * pitch;
  return { gaps, x };
}

export function pageGesture(plan: PageGuidePlan, frame: PageFrame): { action: PageSwipe; area: GuideArea } | undefined {
  if (!('direction' in frame)) return;
  if (plan.kind === 'jump') {
    const { x } = jumpScale(plan.delta > 0, plan.length);
    return {
      action: { gesture: 'swipe', from: [x(frame.step), 110], to: [x(frame.step + 1), 110], rise: jumpRise },
      area: { left: 0, top: 0, right: 718, bottom: 204 },
    };
  }
  if (plan.kind === 'keys') {
    const all = frame.step === 2, black = frame.step === 1;
    const { w, h, blackHeight } = keyboardSize(all, plan.octaves);
    const start = all ? 3.5 : black ? 1 : .5, end = all ? 7 * plan.octaves - 3.5 : black ? 6 : 6.5;
    const y = (black ? .32 : .81) * h;
    return {
      action: { gesture: 'swipe', from: [start * w, y], to: [end * w, y] },
      area: { left: 0, top: frame.step === 0 ? blackHeight : 0, right: w * (all ? 7 * plan.octaves : 7), bottom: black ? blackHeight : h },
    };
  }
  // 数点时划过所有列，添减只移动末列。减去一列时，起手的那一列仍在图上。
  const left = frame.direction === 'left';
  const { first, last } = dotColumns(plan.groups + (left ? 1 : 0));
  const middle = 27 + Math.floor((plan.each - 1) / 2) * 36;
  const area = { left: (plan.kind === 'fact' ? first : last - 54) - 27, right: last + 27, top: 0, bottom: plan.each * 36 + 18 };
  if (plan.kind === 'fact') {
    // 只有一列时，仍要留出一段能起手和松手的路程。
    const edge = plan.groups === 1 ? 22 : 0;
    return { action: { gesture: 'swipe', from: [first - edge, middle], to: [last + edge, middle] }, area };
  }
  return { action: { gesture: 'drag', from: [left ? last : last - 54, middle], to: [left ? last - 54 : last, middle] }, area };
}
