/**
 * 逐问数学跟学的随书绘制器。每帧只看本问公开参数、当前步和手势进度。图元调用已有画笔，
 * 几何与答卷共用的图形从该题型的登记表取得。模板不能执行 JS、获取页面或改变原题。
 * 局部函数、循环次数、图元与中间值有单帧上限。重画从空的局部环境开始，回拖不受上一帧影响。
 */
import { createElement, Fragment, useId, type ComponentType, type ReactNode } from 'react';
import type { MathPicture } from '../../schema/book-math-lesson.ts';
import { mathDrawingSlots, type MathDrawing } from '../../schema/math-drawing.ts';
import { paintKey, validateDrawingProgram, type DrawingProgram } from '../../schema/math-drawing-program.ts';
import { mathPen, checkPaint } from './book-math-pen.ts';

export type DrawingInputs = Readonly<Record<string, unknown>>;
type Frame = Pick<MathPicture, 'tool' | 'piece'> & {
  inputs: DrawingInputs; drawing: MathDrawing; program: DrawingProgram; step: number; fraction: number;
};
// 表达式可返回公开题面、数字、字串、点列及 React 子图。动态值只在这个受限解释器内流转。
type Value = any;
type Scope = Record<string, Value>;
const returned = Symbol('返回图形');
const checked = new WeakMap<DrawingProgram, string>();
const memoized = new WeakMap<object, WeakMap<object, unknown>>();
const MAX_ITEMS = 2048;

function requireValue(test: unknown): asserts test {
  if (!test) throw Error('教具画法的值或计算量超出范围');
}
function owner(scope: Scope, name: string): Scope {
  while (scope && !Object.hasOwn(scope, name)) scope = Object.getPrototypeOf(scope);
  requireValue(scope);
  return scope;
}
function sequence(data: Value): Value[] {
  requireValue(Array.isArray(data) || typeof data === 'string' || data instanceof Map || data instanceof Set);
  const list = Array.isArray(data) ? data : Array.from(data);
  requireValue(list.length <= MAX_ITEMS);
  return list;
}
function read(data: Value, key: Value) {
  if (data == null || key == null) return undefined;
  requireValue(typeof key === 'number' || paintKey(key));
  if ((data instanceof Set || data instanceof Map) && key === 'size') return data.size;
  return Object.hasOwn(data, key) ? data[key] : undefined;
}
function count(n: Value) {
  requireValue(Number.isFinite(n) && n >= 0 && n <= MAX_ITEMS);
  return n;
}
function safeText(text: string) {
  requireValue(text.length <= 16384);
  return text;
}

// 两种画法用裁剪，标识符由 React 当前实例分配。其他画法不占用本页的标识符序列。
function Clipped(frame: Frame) {
  const id = useId();
  return paintFrame(frame, id);
}
export function ProgramPicture(frame: Frame) {
  return frame.tool.kind === 'fraction' || frame.tool.kind === 'symmetryAxes'
    ? createElement(Clipped, frame) : paintFrame(frame);
}

export function paintFrame({ inputs, drawing, program, tool, step, fraction, piece }: Frame, id = ''): ReactNode {
  const kind = tool.kind;
  const pen = mathPen(kind, drawing, fraction);
  if (checked.get(program) !== kind) {
    if (drawing.v !== 2 || drawing.program !== program) validateDrawingProgram(kind, program, mathDrawingSlots[kind]);
    checked.set(program, kind);
  }
  const input = { tool, step, fraction, piece };
  const locals = new WeakSet<Function>(), copies = new WeakSet<object>();
  let fuel = 150000, depth = 0, nodes = 4096;
  function bind(pattern: Value, value: Value, env: Scope) {
    if (typeof pattern === 'string') env[pattern] = value;
    else if (Array.isArray(pattern)) {
      if (pattern[0] === '=') bind(pattern[1], value === undefined ? run(pattern[2], env) : value, env);
      else pattern.forEach((part, i) => { if (part !== null) bind(part, read(value, i), env); });
    } else for (const [k, part] of Object.entries(pattern)) bind(part, read(value, k), env);
  }
  function params(items: Value[], env: Scope) {
    const args: Value[] = [];
    for (const item of items) {
      if (Array.isArray(item) && item[0] === 'spread') args.push(...sequence(run(item[1], env)));
      else args.push(run(item, env));
      requireValue(args.length <= MAX_ITEMS);
    }
    return args;
  }
  function run(node: Value, env: Scope): Value {
    requireValue(--fuel >= 0);
    if (!node || typeof node !== 'object') return node;
    if (!Array.isArray(node)) {
      const obj: Scope = {};
      for (const key of Object.keys(node)) {
        const x = run(node[key], env);
        if (key === '...') {
          for (const k of Object.keys(x)) if (paintKey(k)) obj[k] = x[k];
        } else obj[key] = x;
      }
      return obj;
    }
    const [op, a, b, c] = node;
    const get = (x: Value) => run(x, env);
    switch (op) {
      case 'void': return undefined;
      case 'id': return id;
      case 'input': return input;
      case '$': return env[a];
      case 'data': return inputs[a];
      case 'let': bind(a, get(b), env); return;
      case 'store': owner(env, a)[a] = get(b); return;
      case 'change': owner(env, a)[a] += get(b); return;
      case 'move': {
        const array = env[a], i = get(b);
        requireValue(copies.has(array) && Number.isInteger(i) && i >= 0 && i < array.length);
        array[i] += get(c);
        return;
      }
      case 'fn': {
        const fn = (...args: Value[]) => {
          requireValue(++depth < 48);
          const inner = Object.create(env);
          a.forEach((name: Value, i: number) => {
            if (Array.isArray(name) && name[0] === '...') bind(name[1], args.slice(i), inner);
            else bind(name, args[i], inner);
          });
          const value = run(b, inner);
          depth--;
          return value?.[returned] ? value.result : value;
        };
        locals.add(fn);
        return fn;
      }
      case 'apply': {
        const fn = env[a];
        requireValue(locals.has(fn));
        return fn(...params(node.slice(2), env));
      }
      case 'memo': {
        let saved = memoized.get(tool);
        if (!saved) memoized.set(tool, saved = new WeakMap());
        if (!saved.has(node)) saved.set(node, get(a));
        return saved.get(node);
      }
      case 'scope': {
        const inner = Object.create(env);
        for (let i = 1; i < node.length; i++) {
          const result = run(node[i], inner);
          if (result?.[returned]) return result;
        }
        return;
      }
      case 'each':
        for (const item of sequence(get(b))) {
          const inner = Object.create(env);
          inner[a] = item;
          const result = run(c, inner);
          if (result?.[returned]) return result;
        }
        return;
      case 'return': return { [returned]: true, result: get(a) };
      case 'when': case 'if': return get(a) ? get(b) : get(c);
      case '&&': return get(a) && get(b);
      case '||': return get(a) || get(b);
      case '??': return get(a) ?? get(b);
      case 'get': return read(get(a), get(b));
      case 'in': return Object.hasOwn(get(b), get(a));
      case 'list': return params(node.slice(1), env);
      case 'text': return safeText(node.slice(1).map(get).join(''));
      case 'mix': {
        const from = get(a);
        return from + (get(b) - from) * fraction;
      }
      case 'math': return (Math[a as keyof Math] as (...args: number[]) => number)(...params(node.slice(2), env));
      case 'geom': {
        const fn = inputs[a];
        requireValue(typeof fn === 'function');
        const answer = fn(...params(node.slice(2), env));
        // 公用几何有时返回以格号算位置的函数。只允许调用这些结果及本帧声明的局部函数。
        if (answer && typeof answer === 'object') {
          const records = a === 'codeBands' ? answer : [answer];
          for (const row of records) for (const f of Object.values(row)) if (typeof f === 'function') locals.add(f);
        }
        return answer;
      }
      case 'group': return createElement(Fragment, null, ...node.slice(1).map(get));
      case 'draw': requireValue(--nodes >= 0); return pen(a, get(b));
      case 'view':
        requireValue(--nodes >= 0);
        return createElement(inputs[a] as ComponentType, get(b));
      case 'svg': {
        requireValue(--nodes >= 0);
        const attrs = get(b);
        if (attrs.id != null) requireValue(id && String(attrs.id).startsWith(id));
        if (attrs.clipPath != null) requireValue(id && [id, id + '1', id + '-1'].some(s => attrs.clipPath === 'url(#' + s + ')'));
        if (attrs.className != null) requireValue(attrs.className === 'bk-column-product');
        for (const name of ['fill', 'stroke']) checkPaint(name, attrs[name]);
        return createElement(a, attrs, ...node.slice(3).map(get));
      }
      case 'Map': return new Map();
      case 'Set': return new Set(a === undefined ? [] : sequence(get(a)));
    }
    const x = get(a), y = get(b);
    switch (op) {
      case '===': return x === y;
      case '!==': return x !== y;
      case '<=': return x <= y;
      case '>=': return x >= y;
      case '<': return x < y;
      case '>': return x > y;
      case '!': return !x;
      case 'neg': return -x;
      case 'num': case 'Number': return Number(x);
      case 'String': return safeText(String(x));
      case 'type': return typeof x;
      case '+': {
        const value = x + y;
        return typeof value === 'string' ? safeText(value) : value;
      }
      case '-': return x - y;
      case '*': return x * y;
      case '/': return x / y;
      case '%': return x % y;
      case '**': return x ** y;
      case 'x': requireValue(locals.has(x.x)); return x.x(y);
      case 'has': requireValue(x instanceof Set); return x.has(y);
      case 'add': requireValue(x instanceof Set); x.add(y); return;
      case 'set': requireValue(x instanceof Map); x.set(y, get(c)); return;
      case 'at': return typeof x === 'string' ? x.at(y) : sequence(x).at(y);
      case 'slice': {
        if (typeof x === 'string') return x.slice(y, get(c));
        const part = sequence(x).slice(y, get(c));
        copies.add(part);
        return part;
      }
      case 'reverse': return sequence(x).slice().reverse();
      case 'flat': return sequence(sequence(x).flat());
      case 'join': return safeText(sequence(x).join(y));
      case 'includes': return x == null ? undefined : typeof x === 'string' ? x.includes(y) : sequence(x).includes(y);
      case 'indexOf': return typeof x === 'string' ? x.indexOf(y) : sequence(x).indexOf(y);
      case 'trim': return String(x).trim();
      case 'split': return sequence(String(x).split(String(y)));
      case 'endsWith': return String(x).endsWith(String(y));
      case 'padEnd': return String(x).padEnd(count(y), get(c));
      case 'replace': return safeText(String(x).replace(String(y), String(get(c))));
      case 'repeat':
        if (typeof x === 'string') return safeText(x.repeat(count(y)));
        requireValue(locals.has(y));
        return Array.from({ length: count(x) }, y);
    }
    requireValue(locals.has(y) || y === Boolean || y === inputs.onTrack || y === inputs.amountPlaces);
    const list = sequence(x);
    switch (op) {
      case 'map': case 'array': return list.map(y);
      case 'some': return list.some(y);
      case 'every': return list.every(y);
      case 'reduce': return list.reduce(y, get(c));
      case 'filter': return list.filter(y);
      case 'flatMap': return sequence(list.flatMap(y));
      case 'find': return list.find(y);
      case 'findIndex': return list.findIndex(y);
      default: throw Error('未知画法 ' + op);
    }
  }
  return run(program, Object.assign(Object.create(null), { Boolean })).result;
}
