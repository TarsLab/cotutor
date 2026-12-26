/**
 * 随书毫米尺。整厘米是尺上的标数，计算、定位和原笔都用毫米，不用屏幕的物理长度。
 * 读尺题带原物的长度，画线题只给原题里的量。两端刻度都允许移动。
 */
import type { MathTool } from './book-math-lesson.ts';
import type { layout } from './book-lesson-layout.ts';
import { drag, swipe, tap } from './book-lesson-story.ts';

export type RulerTool = Extract<MathTool, { kind: 'ruler' }>;
type Role = RulerTool['asks'][number];
export type Ends = [number, number];
type Ink = [number, number][][];

function millimetres(s: string) {
  const parts = /^(?:([1-9]\d?)分米)?(?:([1-9]\d?)厘米)?(?:([1-9]\d?)毫米)?$/.exec(s);
  return parts && s ? Number(parts[1] ?? 0) * 100 + Number(parts[2] ?? 0) * 10 + Number(parts[3] ?? 0) : NaN;
}

export function rulerMM(size: number | string) {
  if (typeof size === 'number') return size;
  const amounts = size.split('−');
  if (amounts.length > 2) return NaN;
  return millimetres(amounts[0]) - (amounts.length === 2 ? millimetres(amounts[1]) : 0);
}

export function rulerAnswer({ size }: RulerTool, role: Role) {
  const mm = rulerMM(size);
  return String(role === 'dm' ? Math.floor(mm / 100) : role === 'cm' ? Math.floor(mm / 10) :
    role === 'cmRest' ? Math.floor(mm / 10) % 10 : role === 'mmRest' ? mm % 10 : mm);
}

export function rulerDemo(tool: RulerTool) {
  const mm = rulerMM(tool.size);
  if (mm < 10) return mm + '毫米';
  return Math.floor(mm / 10) + '厘米' + (mm % 10 ? mm % 10 + '毫米' : '') + '＝' + mm + '毫米';
}

export function rulerPoint(cm: number, mm: number) {
  return 70 + mm * 66 / cm;
}

export function rulerDrawing(tool: RulerTool, plan: ReturnType<typeof layout>) {
  const draw = typeof tool.size === 'string';
  const left = rulerPoint(tool.limit, tool.start), right = rulerPoint(tool.limit, tool.start + rulerMM(tool.size));
  if (draw) plan.add('ready', tap(left, 135), undefined, '在起始刻度上方点出一端');
  else plan.add('move', drag([400, 253], [400, 174]), undefined, '把尺子贴紧物体，两端都要看刻度');
  plan.add('group', swipe([left, 135], [right, 135]), undefined, draw ? '沿尺边画到终点' : '从起点数到终点，十小格为一厘米');
  plan.add('ready', tap(right, 135), undefined, '看清两端相隔多少个小格');
}

/** 只解码本工具落在刻度上的两个点。空白、越界或一段来自手写格的笔迹都不能当成作图。 */
export function segmentEnds(limit: number, ink: Ink): Ends | undefined {
  if (ink.length !== 1 || ink[0].length !== 2 ||
    ink[0].some(([mm,y]) => y !== 3 || !Number.isInteger(mm) || mm < 0 || mm > limit * 10)) return;
  const [[a], [b]] = ink[0];
  if (a !== b) return [a, b];
}

export function segmentLength(limit: number, ink: Ink) {
  const ends = segmentEnds(limit, ink);
  if (ends) return String(Math.abs(ends[1] - ends[0]));
}

export const segmentInk = ([a,b]: Ends): Ink => [[[a,3],[b,3]]];
