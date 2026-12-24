/**
 * 每种数学教具共用的跟学步骤。讲词、动作、示范答案和老师看到的小问摘要在同一次添加时确定，
 * 避免做多步动画时，配音表或孩子提问的定格落后一拍。
 */
import type { LessonFrame, LessonPicture } from './book-lesson-steps.ts';

export type Point = [number, number];
export type Action = { gesture: 'tap'; from: Point } | { gesture: 'swipe' | 'drag'; from: Point; to: Point };

export const tap = (x: number, y: number): Action => ({ gesture: 'tap', from: [x, y] });
export const swipe = (from: Point, to: Point): Action => ({ gesture: 'swipe', from, to });
export const drag = (from: Point, to: Point): Action => ({ gesture: 'drag', from, to });
const digits = '零一二三四五六七八九';
export function num(n: number) {
  if (n < 10) return digits[n];
  return (n < 20 ? '' : digits[Math.floor(n / 10)]) + '十' + (n % 10 ? digits[n % 10] : '');
}
export const count = (n: number) => n === 2 ? '两' : num(n);
// 口诀按教材读「二五一十」，单独读得数仍是「十」。
export function multiplicationFact(a: number, b: number) {
  const value = a * b;
  const ending = value === 10 ? '一十' : value < 10 ? '得' + num(value) : num(value);
  return num(Math.min(a, b)) + num(Math.max(a, b)) + ending;
}
export const product = (a: number, b: number) => a + ' × ' + b + ' = ' + a * b;

export function story(title: string, picture: LessonPicture) {
  const frames: LessonFrame[] = [];
  function add(phase: LessonFrame['phase'], caption: string, speech: string, action?: Action, demo?: string[]) {
    const step = frames.length;
    const summary = [title, caption, ...(demo ?? [])].join('，');
    frames.push({ step, phase, title, picture, caption, speech, summary, action, demo,
      ms: action ? 0 : demo ? 1500 : 950 });
  }
  const show = (caption: string, speech: string, ...demo: string[]) => add('fill', caption, speech, undefined, demo);
  return { frames, add, show };
}

export const quotient = (total: number, each: number) => total + ' ÷ ' + each + ' = ' + total / each;
