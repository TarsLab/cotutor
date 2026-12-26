/** 逐问教具共用的纸面配色、位移和进度。重放从当前帧起算，已经做完的动作始终显示终态。 */
export const sea = '#087e74', ink = '#184c60', clay = '#ac4d1d', mist = '#e1f5ef', sand = '#fff0d6';
export const steps = (n: number) => Array.from({ length: n }, (_, i) => i);
export const mix = (a: number, b: number, f: number) => a + (b - a) * f;
export const at = (x: number, y: number) => 'translate(' + x + ' ' + y + ')';
export function progress(step: number, fraction: number, active: number) {
  return step > active ? 1 : step < active ? 0 : Math.max(0, fraction);
}
