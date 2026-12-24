/**
 * 量长课共用的图尺、实物和线段。刻度坐标随图缩放，只在图内比较。
 * 示范动作和物体端点共用同一个坐标；画尺、挪尺或找斜边时不另猜触点。
 */
import { num, story, type Action, type Point } from './book-lesson-story.ts';
import type { BodyItem } from './book-body-points.ts';
export { tap, swipe, drag, num, type Point } from './book-lesson-story.ts';

export type Article = '纸条' | '橡皮' | '铅笔' | '蜡笔' | '回形针' | '火柴' | '食指' | '便利贴' | '脚印' | '木棍'
  | '课桌' | '黑板' | '课本' | '书厚' | '鞋' | '门' | '小朋友' | '平伸双臂' | '一拃' | '旗杆' | '绳子' | '猫' | '长椅'
  | '篮球场' | '爪印' | '水瓶' | '大象' | '操场' | '灯管' | '教室' | '大树' | '筷子' | '软尺' | '卷尺' | '皮尺' | '测量轮'
  | '小船' | '乌龟' | '小鱼' | '蚂蚁' | '苹果' | '小旗' | '花' | '气球';
export type TickStrip = {
  type: 'ruler'; start: Point; gap: number; end: number; first: number;
  style: 'cm' | 'metre' | 'sparse' | 'blank'; angle: number;
  move?: { step: number; from: Point; angle: number };
};
type Piece = { type: 'piece'; name: Article; x: number; y: number; w: number; h: number; angle: number; color?: string };
type Label = { type: 'label'; x: number; y: number; value: string; size: number };
type Path = { type: 'path'; d: string; color: string; width: number; dashed: boolean };
export type Item = (TickStrip | Piece | Label | Path | BodyItem) & { after?: number; until?: number };
export type DistancePicture = { kind: 'distance'; items: Item[]; traces: (Action | undefined)[] };
export type Move = [hint: string, action: Action, counts?: string[], trace?: boolean];

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const counts = (n: number) => range(n).map(i => num(i + 1));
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

export function explain(title: string, items: Item[], moves: Move[], speech: string, demo: string, caption = '再说说你的发现') {
  const traces = moves.map(([, action, , trace]) => trace === false ? undefined : action);
  const { frames, add, show } = story(title, { kind: 'distance', items, traces });
  for (const [hint, action, words] of moves) {
    add(words ? 'count' : action.gesture === 'tap' ? 'ready' : 'move', hint, hint, action);
    if (words) frames.at(-1)!.counts = words;
  }
  show(caption, speech, demo);
  return frames;
}

// 翻印时原图会缩放，图尺与线段共用端点，不能按屏幕的物理尺寸量。
// 乌龟走的直路约六厘米，蚂蚁的三段约二、三、二厘米。
export const turtle: Point[] = [[155, 228], [155 + Math.sqrt(480 ** 2 - 115 ** 2), 113]];
export const ant: Point[] = [[105, 100], [265, 118], [490, 204], [650, 220]];
export const rectangle = (square: boolean): Point[] => {
  const l = square ? 302 : 253, r = 800 - l;
  return [[l, 58], [r, 58], [r, 254], [l, 254]];
};
export const copyRuler = ruler([100, 195], 75, 8);
export const sampleLine = 48;
export const sail: Point[] = [[336, 42], [463, 143], [336, 244]];
