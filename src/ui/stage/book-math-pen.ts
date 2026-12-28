/**
 * 跟学用的 SVG 画笔。把本题模板一次连到公开参数上，手势逐帧只填值。
 * 缓存按本代题稿对象区分，切换课本或更新模板不会复用同名旧图。
 */
import { createElement, type ReactElement, type ReactNode } from 'react';
import { validateMathDrawing, type MathDrawing, type PaintNode, type PaintValue } from '../../schema/math-drawing.ts';

type Inputs = Record<string, unknown>;
export type MathPen = (part: number, inputs?: Inputs) => ReactElement;
export type MathPanel<T> = { tool: T; step: number; fraction: number; pen: MathPen };
type Read<T> = (inputs: Inputs, progress: number) => T;

function value(spec: PaintValue): Read<unknown> {
  if (!Array.isArray(spec)) return () => spec;
  switch (spec[0]) {
    case '$': return args => args[spec[1]];
    case 'offset': return args => Number(args[spec[1]]) + spec[2];
    case 'mix': return (_, t) => spec[1] + (spec[2] - spec[1]) * t;
    case 'if': {
      const yes = value(spec[2]), no = value(spec[3]);
      return (args, t) => (args[spec[1]] ? yes : no)(args, t);
    }
    case 'translate': {
      const x = value(spec[1]), y = value(spec[2]);
      return (args, t) => `translate(${x(args, t)},${y(args, t)})`;
    }
  }
}

function element([tag, attributes, ...items]: PaintNode): Read<ReactElement> {
  const attrs = Object.entries(attributes).map(([key, spec]) => [key, value(spec)] as const);
  const children: Read<ReactNode>[] = items.map(child => {
    if (!Array.isArray(child)) return () => child;
    if (child[0] === '$') return args => args[child[1] as string] as ReactNode;
    return element(child as PaintNode);
  });
  return (args, t) => {
    const props: Inputs = {};
    for (const [key, get] of attrs) props[key] = get(args, t);
    return createElement(tag, props, ...children.map(child => child(args, t)));
  };
}

const compiled = new WeakMap<MathDrawing, { kind: string; parts: Read<ReactElement>[] }>();
export function mathPen(kind: string, drawing: MathDrawing | undefined, progress: number): MathPen {
  if (!drawing) return () => { throw Error('缺少教具画法 ' + kind); };
  let ready = compiled.get(drawing);
  if (!ready || ready.kind !== kind) {
    validateMathDrawing(kind, drawing);
    ready = { kind, parts: drawing.parts.map(element) };
    compiled.set(drawing, ready);
  }
  const { parts } = ready, t = Math.min(1, Math.max(0, progress));
  return (part, inputs = {}) => parts[part](inputs, t);
}
