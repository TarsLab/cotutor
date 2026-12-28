/**
 * 数线把相邻两个大刻度间放大成十格。标记时可从任一端数，估计时保留格内的真实位置。
 * 讲解动作、自由拖动和答格复核使用相同的单位，避免把格子数误当作数量。
 */
import type { ExploreTool } from './book-explore-source.ts';
export type AxisTool = Extract<ExploreTool, { kind: 'axis' }>;
export const axisX = (tick: number) => 80 + tick * 64;
export const axisTick = (x: number) => Math.min(10, Math.max(0, (x - 80) / 64));

export function validAxis(t: AxisTool) {
  const span = t.right - t.left, value = t.value;
  if (span <= 0 || span % 10 !== 0) return false;
  if (t.mode === 'unit') return value === undefined;
  if (value === undefined || value < t.left || value > t.right) return false;
  if (t.mode === 'near') return value * 2 !== t.left + t.right;
  return (value - t.left) % (span / 10) === 0;
}
export function axisFacts(t: AxisTool) {
  const span = t.right - t.left, size = span / 10, value = t.value ?? t.left;
  const tick = (value - t.left) / size, start = tick <= 5 ? 0 : 10;
  const close = start ? t.right : t.left, count = Math.abs(tick - start);
  const unit = t.mode === 'unit', near = t.mode === 'near';
  const demo = unit ? '每小格表示' + size
    : near ? value === close ? String(value) : value + ' ≈ ' + close
    : count === 0 ? '刻度 ' + value
    : close + (start ? '－' : '＋') + Math.abs(value - close) + '＝' + value;
  return { size, value, tick, start, close, count, demo, result: unit ? size : near ? close : value };
}
