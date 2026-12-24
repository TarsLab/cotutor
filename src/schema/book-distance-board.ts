/**
 * 量长课共用的图尺、实物和线段。刻度坐标随图缩放，只在图内比较。
 * 示范动作和物体端点共用同一个坐标；画尺、挪尺或找斜边时不另猜触点。
 */
import type { Action, Point } from './book-lesson-story.ts';
import { layout } from './book-lesson-layout.ts';
import type { DistanceMaterial } from './book-distance-source.ts';
import type { BodyItem } from './book-body-points.ts';
export { tap, swipe, drag, type Point } from './book-lesson-story.ts';

export type Article = '纸条' | '橡皮' | '铅笔' | '蜡笔' | '回形针' | '火柴' | '食指' | '便利贴' | '脚印' | '木棍'
  | '课桌' | '黑板' | '课本' | '书厚' | '鞋' | '门' | '小朋友' | '平伸双臂' | '一拃' | '旗杆' | '绳子' | '猫' | '长椅'
  | '篮球场' | '爪印' | '水瓶' | '大象' | '操场' | '灯管' | '教室' | '大树' | '筷子' | '软尺' | '卷尺' | '皮尺' | '测量轮'
  | '小船' | '乌龟' | '小鱼' | '蚂蚁' | '苹果' | '小旗' | '花' | '气球';
export type TickStrip = {
  type: 'ruler'; start: Point; gap: number; end: number; first: number;
  style: 'cm' | 'metre' | 'sparse' | 'blank'; angle: number;
  marks?: number[];
  move?: { step: number; from: Point; angle: number };
};
type Piece = { type: 'piece'; name: Article; x: number; y: number; w: number; h: number; angle: number; color?: string };
type Label = { type: 'label'; x: number; y: number; value: string; size: number };
type Path = { type: 'path'; d: string; color: string; width: number; dashed: boolean };
export type Item = (TickStrip | Piece | Label | Path | BodyItem) & { after?: number; until?: number };
export type DistancePicture = { kind: 'distance'; items: Item[]; traces: (Action | undefined)[] };
export type Move = [action: Action, counts?: number, trace?: boolean];

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const ink = '#284864', teal = '#08766d', red = '#bc4e20';
export const label = (x: number, y: number, value: string, size = 34): Label => ({ type: 'label', x, y, value, size });
export const piece = (name: Article, x: number, y: number, w: number, h: number, angle = 0, color?: string): Piece =>
  ({ type: 'piece', name, x, y, w, h, angle, color });
export const path = (d: string, color = ink, width = 5, dashed = false): Path => ({ type: 'path', d, color, width, dashed });
export const line = (a: Point, b: Point, color = ink, width = 5, dashed = false) =>
  path('M' + a.join(' ') + 'L' + b.join(' '), color, width, dashed);
export const after = (step: number, item: Item): Item => ({ ...item, after: step });
export const ruler = (start: Point, gap: number, end: number, style: TickStrip['style'] = 'cm', angle = 0, first = 0): TickStrip =>
  ({ type: 'ruler', start, gap, end, first, style, angle });
export function tick({ start: [x, y], angle, gap, first }: TickStrip, n: number): Point {
  const rad = angle * Math.PI / 180;
  return [x + (n - first) * gap * Math.cos(rad), y + (n - first) * gap * Math.sin(rad)];
}

export function measure(items: Item[], moves: Move[]) {
  const traces = moves.map(([action, , trace]) => trace === false ? undefined : action);
  const result = layout({ kind: 'distance', items, traces });
  for (const [action, counts] of moves) {
    result.add(counts ? 'count' : action.gesture === 'tap' ? 'ready' : 'move', action, counts);
  }
  result.show();
  return result;
}

// 斜线在两幅图里共用同一把尺。直路决定格距，折线路程分段读到最接近的整厘米。
export function crossingMap({ straight, turns, labels, foods }: DistanceMaterial['crossing']) {
  const start: Point = [155, 228], end: Point = [155 + Math.sqrt(480 ** 2 - 115 ** 2), 113];
  const parts = [[start, end], ...turns.slice(1).map((b, i) => [turns[i], b])];
  const gap = 480 / straight;
  const lengths = parts.map(([a, b]) => Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / gap));
  const [x, y] = turns[0], [u, v] = turns[3];
  const icons = [piece(labels[0], 29, 204, 122, 100), piece(foods[0], 630, 47, 110, 90),
    piece(labels[1], x - 85, y - 37, 75, 52), piece(foods[1], u + 19, v - 48, 93, 99)];
  return { parts, gap, lengths, icons };
}
export function rectangle(m: DistanceMaterial['rectangle'], square: boolean) {
  const gap = Math.min(98, 500 / m.width, 196 / Math.max(m.height, m.side));
  const width = (square ? m.side : m.width), height = (square ? m.side : m.height);
  const l = 400 - width * gap / 2, r = 800 - l, b = 58 + height * gap;
  const points: Point[] = [[l, 58], [r, 58], [r, b], [l, b]];
  return { points, gap, width, height };
}
export const sampleLine = 48;
