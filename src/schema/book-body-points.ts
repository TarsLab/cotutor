/**
 * 身体尺在教材图中的端点和头长图的格线。图形随页面缩放，坐标不表示真实身长。
 * 一脚量同一只脚，一步从后脚尖量到前脚尖，不能共用一对起止点。
 */
import type { Point } from './book-lesson-story.ts';

export const unitNames = ['指', '手', '脚', '肘', '拃', '庹', '步'] as const;
export type BodyName = typeof unitNames[number];
export type BodyView = BodyName | '身高' | '肩宽' | '腰围' | '头围' | '手掌宽' | '衣裤' | '头长图'
  | '上衣' | '锥桶' | '弯路' | '树干' | '福字' | '电视' | '古步' | '站姿';
type BodySubject = { view: '头长图'; heights: number[] } | { view: '锥桶'; steps: number }
  | { view: Exclude<BodyView, '头长图' | '锥桶'> };
export type BodyItem = BodySubject & { type: 'body'; x: number; y: number; scale: number; focus?: number };
export const body = <V extends BodyView>(view: V, x = 0, y = 0, scale = 1, focus?: number) =>
  ({ type: 'body' as const, view, x, y, scale, focus });
export const endpoints: Record<BodyName | '身高' | '肩宽' | '手掌宽', [Point, Point]> = {
  指: [[376, 70], [432, 70]],
  手: [[404, 24], [404, 295]],
  脚: [[614, 229], [183, 229]],
  肘: [[130, 135], [631, 135]],
  拃: [[155, 240], [645, 240]],
  庹: [[77, 151], [723, 151]],
  步: [[558, 228], [176, 228]],
  身高: [[550, 308], [550, 25]],
  肩宽: [[334, 112], [466, 112]],
  手掌宽: [[312, 203], [486, 203]],
};

export const headBottom = 301, headGap = 34;
export const headX = (index: number) => 106 + 141 * index;
export const headY = (n: number) => headBottom - n * headGap;
export const loopStart: Point = [423, 165], loopFar: Point = [733, 165];
export const roadStops: Point[] = [[85, 241], [259, 130], [400, 78], [528, 143], [713, 238]];
export const spanX = (i: number, n: number) => 100 + 600 * i / n;
export const ancientX = (i: number) => 140 + 260 * i;
