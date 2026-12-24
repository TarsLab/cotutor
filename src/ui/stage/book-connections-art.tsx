/**
 * 整理复习的板书色彩与手势进度。重现已经讲过的静止画面时 step 已经越过所有动作，
 * 不能用当前拖动的 fraction 重置上一笔。
 */
import type { ConnectionMaterial } from '../../schema/book-study-source.ts';
export type Scene<K extends keyof ConnectionMaterial> = Board & { material: ConnectionMaterial[K] };

export const ink = '#173e4b', green = '#08766d', mint = '#d7f2e8', warm = '#ad490a', honey = '#ffedc9';
export const blue = '#2363a2', ice = '#e1effb', gray = '#769299', red = '#b64140';
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export type Board = { index: number; step: number; fraction: number };

export function progress({ step, fraction }: Board) {
  const t = (n: number) => n < step ? 1 : n === step ? fraction : -1;
  const moved = (n: number) => Math.max(0, t(n));
  const passed = (n: number, count: number) => t(n) < 0 ? 0 : 1 + Math.round(t(n) * (count - 1));
  return { moved, passed };
}

export function Label({ x, y, text, fill = ink, size = 35 }: { x: number; y: number; text: string | number; fill?: string; size?: number }) {
  return <text x={x} y={y + size * .34} fill={fill} fontSize={size} fontWeight="600">{text}</text>;
}
