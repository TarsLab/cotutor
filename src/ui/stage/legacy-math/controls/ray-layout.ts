/**
 * 射线答格用半圆尺上的局部角度取点。按弧的端点和极值定画幅，转尺时不裁边，
 * 也不为整圆预留空白，窄屏仍能点中刻度。
 */
import { polar } from '../../../../schema/legacy-math/angle.ts';
import { bearing, onRayScale } from '../../../../schema/legacy-math/protractor.ts';

export const rayCenter: [number, number] = [290, 285];
export const rayLength = 273;

export function rayBox(base: number) {
  if (!base) return [0, 0, 580, 315];
  const bounds = [base, base + 180, ...[0, 90, 180, 270].filter(a => onRayScale(base, a))]
    .map(a => polar(rayCenter, rayLength, a));
  // 零线外有 14 的尺沿，另外留出描边和触摸余量。
  const xs = bounds.map(([x]) => x), ys = bounds.map(([, y]) => y);
  const x = Math.floor(Math.min(...xs)) - 20, y = Math.floor(Math.min(...ys)) - 20;
  return [x, y, Math.ceil(Math.max(...xs)) + 20 - x, Math.ceil(Math.max(...ys)) + 20 - y];
}

// 先把指针转回水平尺，零线下的窄条吸附到两端。顶点和尺外留白不改笔。
export function rayTick(x: number, y: number) {
  const distance = Math.hypot(x, y);
  if (distance >= 50 && distance <= 278 && y <= 15) return bearing([0, 0], [x, Math.min(0, y)]);
}
