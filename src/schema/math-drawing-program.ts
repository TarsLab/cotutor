/**
 * 逐问画法第二版。制稿、安装、浏览器都按同一语法检查。数据只能来自本问、局部名字、
 * 指定题型的公开几何函数与共用图形。访问器、原型、事件、脚本及任意组件都不在协议中。
 * draw 的段号与参数沿用第一版契约，便于旧课用相同的执行器回放。
 */
import bindings from './math-drawing-bindings.json' with { type: 'json' };

export type DrawingExpr = string | number | boolean | null | DrawingExpr[] | { [key: string]: DrawingExpr };
export type DrawingProgram = DrawingExpr[];
const allowed: Record<string, string> = bindings;
const binary = new Set('=== !== > < >= <= || && ?? in + - * / % ** get mix x map array repeat filter flatMap find some every findIndex indexOf includes at split endsWith has add'.split(' '));
const unary = new Set('! neg num type String Number flat trim reverse memo spread'.split(' '));
const math = new Set('min max floor ceil sign round sin abs atan2 cos hypot'.split(' '));
const tags = new Set('g path text rect circle polygon clipPath'.split(' '));
const attributes = new Set(('x y cx cy r rx width height key fill fillOpacity stroke strokeWidth strokeDasharray ' +
  'strokeLinecap strokeLinejoin textAnchor fontSize fontWeight fontFamily transform opacity d points fillRule').split(' '));
export function paintKey(name: unknown): name is string {
  return typeof name === 'string' && name.length <= 72 && !['constructor', '__proto__', 'prototype'].includes(name);
}
function object(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}

export function validateDrawingProgram(kind: string, input: unknown, slots: readonly string[]): asserts input is DrawingProgram {
  function check(ok: unknown): asserts ok {
    if (!ok) throw Error('数学绘制程序不符 ' + kind);
  }
  check(Object.hasOwn(allowed, kind) && Array.isArray(input) && input[0] === 'scope');
  const api = new Set(allowed[kind].split(' '));
  let budget = 5500;
  const seen = new Set<number>();
  function pattern(item: unknown, scope: Set<string>, depth: number) {
    check(depth < 60 && --budget >= 0);
    if (typeof item === 'string') {
      check(paintKey(item));
      scope.add(item);
    } else if (Array.isArray(item)) {
      if (item[0] === '=' || item[0] === '...') {
        check(item.length === (item[0] === '=' ? 3 : 2));
        if (item.length === 3) expr(item[2], scope, depth + 1);
        pattern(item[1], scope, depth + 1);
      } else for (const x of item) if (x !== null) pattern(x, scope, depth + 1);
    } else {
      check(object(item));
      for (const [key, child] of Object.entries(item)) {
        check(paintKey(key));
        pattern(child, scope, depth + 1);
      }
    }
  }
  function expr(node: unknown, scope: Set<string>, depth: number): void {
    check(depth <= 60 && --budget >= 0);
    if (node === null || typeof node === 'boolean') return;
    if (typeof node === 'number') return check(Number.isFinite(node) && Math.abs(node) <= 1e9);
    if (typeof node === 'string') return check(node.length <= 1024);
    const next = (x: unknown) => expr(x, scope, depth + 1);
    if (!Array.isArray(node)) {
      check(object(node));
      for (const [key, value] of Object.entries(node)) {
        check(paintKey(key));
        next(value);
      }
      return;
    }
    const [op, a, b] = node, count = node.length - 1;
    check(typeof op === 'string' && count <= 128);
    switch (op) {
      case 'scope': {
        const group = new Set(scope);
        // 局部函数可以引用本段稍后声明的辅助函数，执行时仍按原顺序绑定。
        for (const line of node.slice(1)) if (Array.isArray(line) && line[0] === 'let' && paintKey(line[1])) group.add(line[1]);
        for (const line of node.slice(1)) expr(line, group, depth + 1);
        return;
      }
      case 'let':
        check(count === 2);
        pattern(a, scope, depth + 1);
        return next(b);
      case 'fn': case 'each': {
        const inner = new Set(scope);
        if (op === 'fn') {
          check(count === 2 && Array.isArray(a) && a.length <= 16);
          for (const param of a) pattern(param, inner, depth + 1);
        } else {
          check(count === 3 && paintKey(a));
          inner.add(a);
          next(b);
        }
        return expr(node.at(-1), inner, depth + 1);
      }
      case '$': case 'apply': case 'store': case 'change': case 'move':
        check(paintKey(a) && scope.has(a));
        check(op === 'apply' ? count >= 1 : count === (op === '$' ? 1 : op === 'move' ? 3 : 2));
        return node.slice(2).forEach(next);
      case 'data': case 'geom': case 'view':
        check(paintKey(a) && api.has(op + '.' + a));
        if (op === 'data') return check(count === 1);
        if (op === 'view') check(count === 2 && object(b) && Object.keys(b).every(k => api.has('prop.' + a + '.' + k)));
        return node.slice(2).forEach(next);
      case 'draw': {
        check(count === 2 && Number.isInteger(a) && a >= 0 && a < slots.length && object(b));
        const keys = slots[a].split(' ').filter(Boolean).map(slot => slot.split(':')[0]);
        check(keys.length === Object.keys(b).length && keys.every(k => Object.hasOwn(b, k)));
        seen.add(a);
        return next(b);
      }
      case 'svg':
        check(count >= 2 && tags.has(a) && object(b));
        for (const key of Object.keys(b)) check(attributes.has(key) ||
          key === 'className' && kind === 'longProduct' || key === 'clipPath' && a === 'g' || key === 'id' && a === 'clipPath');
        return node.slice(2).forEach(next);
      case 'math':
        check(count >= 2 && math.has(a));
        return node.slice(2).forEach(next);
      case 'get':
        if (typeof b === 'string') check(paintKey(b));
        check(count === 2);
        break;
      case 'id': check(['fraction', 'symmetryAxes'].includes(kind) && count === 0); break;
      case 'Map': case 'input': case 'void': check(count === 0); break;
      case 'if': case 'set': case 'reduce': case 'replace': case 'padEnd': check(count === 3); break;
      case 'when': check(count === 2 || count === 3); break;
      case 'slice': check(count >= 1 && count <= 3); break;
      case 'join': check(count === 1 || count === 2); break;
      case 'Set': check(count === 0 || count === 1); break;
      case 'return': check(count === 1); break;
      case 'list': case 'text': case 'group': break;
      default: check(binary.has(op) && count === 2 || unary.has(op) && count === 1);
    }
    node.slice(1).forEach(next);
  }
  expr(input, new Set(['Boolean']), 0);
  check(seen.size === slots.length && JSON.stringify(input).length <= 24576);
}
