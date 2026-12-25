/**
 * 量长每一步怎么变，装包核对和示范动画共用。input 是这一步点的记号，values 只存摆法。
 * scale 用刻度下标，-1 是还未选，-2 是尺边；align 用半格和平转五度为一步。
 * pencils 存圈过的格号，flags 按图案顺序记位置，rope 从左边剪，wire 记有几段等长铁丝。
 * estimate 存每次摆一厘米的左端（十分之一厘米为一步），body 存两次用的单位、次数和一单位的厘米数。
 */
import type { RulerTool } from './book-ruler.ts';

export const flagMarkers = ['花', '树', '气球'] as const;

export function rulerStart(tool: RulerTool): number[] {
  const s = tool.scene;
  switch (s.kind) {
    case 'scale': return [-1, -1, 0];
    case 'align': return [s.offset, s.angle, 0];
    case 'pencils': case 'estimate': return [];
    case 'flags': return [-1, -1, -1];
    case 'rope': return [0];
    case 'wire': return [1];
    case 'body': return [-1, 0, 0, -1, 0, 0];
  }
}

export function rulerValid(tool: RulerTool, values: number[]): boolean {
  if (!values.every(Number.isInteger)) return false;
  const s = tool.scene, [a, b, c] = values;
  switch (s.kind) {
    case 'scale': {
      const tick = (n: number) => (n === -2 && s.use !== 'sparse') || (n >= 0 && n < s.ticks.length);
      return values.length === 3 && (a === -1 || tick(a)) && (b === -1 || (tick(a) && tick(b) && a !== b))
        && (c === 0 || (s.use === 'compare' && (c === 1 || c === 2)));
    }
    case 'align': return values.length === 3 && Math.abs(a) <= 2 && Math.abs(b) <= 2 && (c === 0 || c === 1);
    case 'pencils': return values.length <= 30 && new Set(values).size === values.length && values.every(n => n >= 0 && n < 30);
    case 'flags': return values.length === 3 && values.every(n => n >= -1 && n <= (s.end ?? 12));
    case 'rope': return values.length === 1 && a >= 0 && a <= 100 / (s.step ?? 10);
    case 'wire': return values.length === 1 && [1, 2, 4, 8].includes(a);
    case 'estimate': return values.length <= 12 && values.every(n => n >= 0 && n <= 70);
    case 'body': return values.length === 6 && values.every((n, i) => i % 3 === 0
      ? n >= -1 && n <= 2 : n >= 0 && n <= [0, 24, 250][i % 3] && (n === 0 || values[i - i % 3] !== -1));
  }
}

export function rulerMove(tool: RulerTool, values: number[], input: number[]): number[] | undefined {
  if (!rulerValid(tool, values) || input.length < 1 || input.length > 2 || !input.every(Number.isInteger)) return;
  const s = tool.scene, [a, b] = input;
  let next = values.slice();
  switch (s.kind) {
    case 'scale':
      if (input.length === 2) {
        if (a !== -3 || s.use !== 'compare' || (b !== 1 && b !== 2)) return;
        next[2] = b;
      } else {
        if (a === -1 || a < -2) return;
        if (values[0] === -1 || values[1] !== -1) { next[0] = a; next[1] = -1; }
        else next[1] = a;
      }
      break;
    case 'align':
      if (input.length !== 2 || a < 0 || a > 2) return;
      next[a] = b;
      break;
    case 'pencils': {
      const end = b ?? a;
      if ([a, end].some(i => i < 0 || i >= 30) || Math.floor(a / 10) !== Math.floor(end / 10)) return;
      const erase = values.includes(a);
      for (let i = a; ; i += Math.sign(end - a)) {
        if (erase) next = next.filter(n => n !== i);
        else if (!next.includes(i)) next.push(i);
        if (i === end) break;
      }
      break;
    }
    case 'flags':
      if (input.length !== 2 || a < 0 || a > 2 || b < 0) return;
      next[a] = b;
      break;
    case 'rope':
      if (input.length !== 1) return;
      next[0] = a;
      break;
    case 'wire':
      if (input.length !== 1 || Math.abs(a) !== 1) return;
      next[0] *= a === 1 ? 2 : .5;
      break;
    case 'estimate':
      if (input.length !== 1) return;
      next.push(a);
      break;
    case 'body':
      if (input.length !== 2 || a < 0 || a > 5 || b < 0) return;
      if (a % 3 === 0 && b !== values[a]) { next[a + 1] = 0; next[a + 2] = 0; }
      next[a] = b;
      break;
  }
  return rulerValid(tool, next) && (next.length !== values.length || next.some((v, i) => v !== values[i])) ? next : undefined;
}
