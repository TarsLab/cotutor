/**
 * 数学跟学的随题画法。制稿、安装和播放器共用同一份插槽约定。每种题型的第 n 段
 * 只接收该段公开的值。@ 是文字或已画好的子图，? 是条件，其他值只供同名 SVG 属性使用。
 * 支持静态图元、取值、条件、偏移、插值和平移，不解释脚本、样式或外部引用。
 */
import { validateDrawingProgram, type DrawingProgram } from './math-drawing-program.ts';
import slots from './math-drawing-slots.json' with { type: 'json' };

export const DRAWING_PROGRAM_MIN_VERSION = '0.6.15';
export const DRAWING_MIN_VERSION = '0.6.14';
export type DrawingKind = keyof typeof slots;
export const mathDrawingSlots: Readonly<Record<string, readonly string[]>> = slots;
type Slot = ['$', string];
export type PaintValue = string | number | Slot | ['offset', string, number] | ['mix', number, number]
  | ['if', string, PaintValue, PaintValue] | ['translate', PaintValue, PaintValue];
export type PaintNode = [string, Record<string, PaintValue>, ...(PaintNode | Slot | string | number)[]];
export type MathDrawing = { parts: PaintNode[] } & ({ v: 1 } | { v: 2; program: DrawingProgram });
export type MathDrawings = Record<string, MathDrawing>;

const tags = new Set('svg g path rect circle ellipse polygon polyline text tspan'.split(' '));
const numeric = new Set('x y cx cy rx ry r width height opacity fillOpacity strokeWidth fontSize pathLength strokeDashoffset'.split(' '));
const literals = new Map<string, RegExp>([
  ...['fill', 'stroke', 'color'].map(key => [key, /^(?:#[a-f\d]{3,8}|none|white|black|currentColor)$/i] as const),
  ['d', /^[0-9. ,+MmZzLlHhVvCcSsQqTtAaEe-]+$/],
  ['transform', /^(?:(?:translate|rotate|scale|skewX|skewY|matrix)\([0-9. ,+-]+\) *)*$/],
  ['points', /^[0-9. ,+-]+$/], ['viewBox', /^[0-9. ,+-]+$/], ['strokeDasharray', /^[0-9. ,]+$/],
  ['textAnchor', /^(start|middle|end)$/], ['strokeLinecap', /^(round|butt|square)$/],
  ['strokeLinejoin', /^(round|miter|bevel)$/], ['dominantBaseline', /^(central|middle|alphabetic)$/],
  ['fontStyle', /^(italic|normal)$/], ['fontWeight', /^(normal|bold|[1-9]\d{2})$/], ['fontFamily', /^[a-z ,_-]+$/i],
]);
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function finite(n: unknown): n is number {
  return typeof n === 'number' && Math.abs(n) <= 1e6;
}
export function validateMathDrawing(kind: string, data: unknown): asserts data is MathDrawing {
  function check(ok: unknown): asserts ok {
    if (!ok) throw Error('数学教具画法或插槽不符 ' + kind);
  }
  check(Object.hasOwn(mathDrawingSlots, kind) && record(data) &&
    (data.v === 1 && Object.keys(data).length === 2 || data.v === 2 && Object.keys(data).length === 3));
  const contract = mathDrawingSlots[kind];
  if (data.v === 2) validateDrawingProgram(kind, data.program, contract);
  check(Array.isArray(data.parts) && data.parts.length === contract.length);
  let budget = 1024;
  data.parts.forEach((root, index) => {
    const required = new Set(contract[index].split(' ').filter(Boolean)), seen = new Set<string>();
    function read(name: unknown, role: string) {
      check(typeof name === 'string');
      const key = name + ':' + role;
      check(required.has(key) && (role !== '@' || !seen.has(key)));
      seen.add(key);
    }
    function value(v: unknown, role: string, depth: number): void {
      check(--budget >= 0 && depth < 16);
      if (!Array.isArray(v)) {
        check(typeof v === 'string' && v.length <= 1024 || finite(v));
        check(numeric.has(role) ? finite(v) || typeof v === 'string' && /^-?\d*\.?\d+$/.test(v) && finite(+v)
          : literals.get(role)?.test(String(v)));
        return;
      }
      const [op, a, b, c] = v;
      if (op === '$' && v.length === 2) return read(a, role);
      if (op === 'if' && v.length === 4) {
        read(a, '?');
        value(b, role, depth + 1);
        return value(c, role, depth + 1);
      }
      check(v.length === 3);
      if (op === 'translate' && role === 'transform') {
        value(a, 'x', depth + 1);
        return value(b, 'y', depth + 1);
      }
      check(numeric.has(role) && finite(b));
      if (op === 'offset') return read(a, role);
      check(op === 'mix' && finite(a));
    }
    function node(n: unknown, depth: number): void {
      check(--budget >= 0 && depth < 16 && Array.isArray(n) && tags.has(n[0]) && record(n[1]));
      for (const [key, attr] of Object.entries(n[1])) {
        check(numeric.has(key) || literals.has(key) || key === 'key');
        value(attr, key, depth + 1);
      }
      for (const child of n.slice(2)) {
        if (Array.isArray(child) && child[0] === '$' && child.length === 2) read(child[1], '@');
        else if (Array.isArray(child)) node(child, depth + 1);
        else check(typeof child === 'string' && child.length <= 256 || finite(child));
      }
    }
    node(root, 0);
    check(required.size === seen.size);
  });
  check(JSON.stringify(data.parts).length <= 16384);
}
