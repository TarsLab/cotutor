/**
 * 舞台和提交给老师的窗图共用的笔画、白纸条和字框。SVG 和 Canvas 要沿同一条边画。
 */
import { turnedSkeletons, type ChalkSkeleton } from '../../chalk/index.ts';
import { paperBox } from '../../board/photo-strip.ts';
import { STRIP_TEXT_W, type StripSlot } from '../../board/strip.ts';
import type { PhotoSpace, RingOutline } from '../../schema/index.ts';
import type { Box } from './book-geometry.ts';

export const SVG_NS = 'http://www.w3.org/2000/svg';
/** 老师的线:朱橙(红圈在孩子眼里是「错了」;数学的学科色和孩子的蓝笔同色,也不用) */
export const TEACHER_INK = '#e8590c';
export const el = <K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string>): SVGElementTagNameMap[K] => {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  return e;
};
/** 孩子指的框、或圈里的淡底。舞台、窗图和局部图沿同一条边画。 */
export function outlinePaths(outline: RingOutline): string[] {
  if ('poly' in outline) return [pathD(outline.poly) + 'Z'];
  return outline.boxes.map(([l, t, r, b]) => {
    const k = Math.min(6, (r - l) / 2, (b - t) / 2);
    return `M${l+k},${t} H${r-k} Q${r},${t} ${r},${t+k} V${b-k} Q${r},${b} ${r-k},${b} H${l+k} Q${l},${b} ${l},${b-k} V${t+k} Q${l},${t} ${l+k},${t}Z`;
  });
}
/** 白纸条的底色(盖住下面的题;比纸色白一点,孩子看得出这是一条白纸) */
export const STRIP_FILL = '#fffefa';
/** 相同的册内框用于舞台和窗图，两边各留出排字时预留的 4 个单位。 */
export function answerType(space: PhotoSpace | null, box: Box) {
  const [l, t, r, b] = paperBox(space, box);
  return { x: (l + r) / 2, y: (t + b) / 2, width: r - l - 8 };
}
/** 不同设备的字体宽度不同，插入实际的纸面后再量。 */
export function fitTeacherText(layer: Element) {
  for (const line of layer.querySelectorAll<SVGTextElement>(':scope > text[data-width]')) {
    const width = Number(line.dataset.width);
    if (line.getComputedTextLength() > width) {
      line.setAttribute('textLength', String(width));
      line.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    }
  }
}
/** 普通板书居中。整页答案左列题号、右列老师的字，长句续行对齐右列。 */
export function stripType(slot: StripSlot) {
  const [l, t, r, b] = slot.box;
  return { x: slot.column ? l : (l + r) / 2, y: (t + b) / 2, align: slot.column ? 'start' as const : 'center' as const,
    color: slot.column === 'label' ? '#736754' : slot.column ? TEACHER_INK : '#173e4b', width: slot.column ? r - l : STRIP_TEXT_W };
}
/** 白纸条里一样图形的骨架摆到页上(转过的照转到的样子) */
export const slotSkeletons = (slot: StripSlot, deg: number): ChalkSkeleton[] => (slot.scene ? (deg ? turnedSkeletons(slot.scene, { turn: Object.fromEntries(slot.scene.turns.map((t) => [t.id, deg])) }) : slot.scene.skeletons) : []);
const numOf = (v: unknown, d = 0): number => (typeof v === 'number' && Number.isFinite(v) ? v : d);
/** 一样骨架画成 SVG(白纸条里的点阵、方向盘只用到圆、线、字、框;不逐笔画,一下子画好) */
export function skeletonEl(k: ChalkSkeleton): SVGElement | null {
  const x = numOf(k.x), y = numOf(k.y), w = numOf(k.width), h = numOf(k.height);
  const stroke = { stroke: String(k.strokeColor ?? '#1e1e1e'), 'stroke-width': String(numOf(k.strokeWidth, 2)), fill: typeof k.backgroundColor === 'string' && k.backgroundColor !== 'transparent' ? k.backgroundColor : 'none', 'stroke-linecap': 'round' };
  if (k.type === 'ellipse') return el('ellipse', { cx: String(x + w / 2), cy: String(y + h / 2), rx: String(w / 2), ry: String(h / 2), ...stroke });
  if (k.type === 'rectangle') return el('rect', { x: String(x), y: String(y), width: String(w), height: String(h), ...stroke });
  if (k.type === 'line' || k.type === 'arrow') return el('path', { d: pathD((k.points as [number, number][] ?? []).map(([px, py]) => [x + px, y + py] as [number, number])), ...stroke, fill: 'none' });
  if (k.type === 'text') { const t = el('text', { x: String(x + w / 2), y: String(y + h / 2), 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': String(numOf(k.fontSize, 20)), fill: String(k.strokeColor ?? '#1e1e1e'), class: 'bk-strip-text' }); t.textContent = String(k.text ?? ''); return t; }
  return null;
}
/** 同一样骨架画在画布上(交给老师的那张图) */
export function skeletonDraw(ctx: CanvasRenderingContext2D, k: ChalkSkeleton): void {
  const x = numOf(k.x), y = numOf(k.y), w = numOf(k.width), h = numOf(k.height);
  ctx.strokeStyle = String(k.strokeColor ?? '#1e1e1e'); ctx.fillStyle = String(k.strokeColor ?? '#1e1e1e'); ctx.lineWidth = numOf(k.strokeWidth, 2);
  if (k.type === 'ellipse') { ctx.beginPath(); ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2); ctx.stroke(); return; }
  if (k.type === 'rectangle') { ctx.strokeRect(x, y, w, h); return; }
  if (k.type === 'line' || k.type === 'arrow') { ctx.beginPath(); (k.points as [number, number][] ?? []).forEach(([px, py], i) => (i ? ctx.lineTo(x + px, y + py) : ctx.moveTo(x + px, y + py))); ctx.stroke(); return; }
  if (k.type === 'text') { ctx.font = `${numOf(k.fontSize, 20)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(k.text ?? ''), x + w / 2, y + h / 2); }
}

export const pathD = (pts: readonly [number, number][]): string => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');

/** 同一处每次画得一样:照字算一个数 */
export const seedOf = (t: string): number => Array.from(t).reduce((a, c) => (a * 31 + (c.codePointAt(0) ?? 0)) % 997, 7);

/** 手画的圈:贴着字块的超椭圆(方的字块也贴得住,不像椭圆那样切到邻行),起笔收笔错开一点、越画越松一点 */
export function ringPath(box: Box, seed: number): [number, number][] {
  const [x1, y1, x2, y2] = box;
  const h = y2 - y1, pad = Math.max(4, h * 0.16);
  const cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, rx = (x2 - x1) / 2 + pad * 1.3, ry = h / 2 + pad;
  const N = 56, n = 3.4, start = -2.3 + (seed % 5) * 0.21, sweep = Math.PI * 2 + 0.42;
  const out: [number, number][] = [];
  for (let i = 0; i <= N; i++) {
    const t = start + (sweep * i) / N, c = Math.cos(t), s = Math.sin(t);
    const wob = 1 + 0.02 * Math.sin(t * 3 + seed) + (i / N) * 0.04;
    out.push([cx + rx * Math.sign(c) * Math.abs(c) ** (2 / n) * wob, cy + ry * Math.sign(s) * Math.abs(s) ** (2 / n) * wob]);
  }
  return out;
}

/** 作业本一张照片上以前的记号(同 src/runtime/homework.ts 的 HomeworkPast) */
export interface StagePast { marks: { k: string; text: string; box: Box; old?: boolean }[]; ink: [number, number][][] }

/** 划:字下面一道,右头略低一点(手划的) */
export function underPath([l, t, r, b]: Box): [number, number][] {
  const h = b - t, y = b + h * 0.14;
  const lift = Math.min(1.8, h * 0.04, (r - l) * 0.025);
  return Array.from({ length: 13 }, (_, i) => {
    const u = i / 12;
    return [l + (r - l) * u, y + h * 0.03 * u + lift * Math.sin(u * Math.PI * 2)];
  });
}
/** 加点:每个字下面一个点(字按框等分;标点不算) */
export function dotSpots(box: Box, text: string): { cx: number; cy: number; r: number }[] {
  const n = Math.max(1, Array.from(text).filter((c) => !/[\s,，。.!！?？、;；:：「」『』“”"']/.test(c)).length);
  const h = box[3] - box[1], w = (box[2] - box[0]) / n;
  return Array.from({ length: n }, (_, i) => ({ cx: box[0] + w * (i + 0.5), cy: box[3] + h * 0.24, r: Math.max(2, h * 0.065) }));
}
