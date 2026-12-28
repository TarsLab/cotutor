/** 用卡片、线段图验证随书运算、回拖、隔离和旧课回放。只使用出厂副本，不依赖制稿仓。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import frozen from '../assets/math-v1.json' with { type: 'json' };
import legacy from '../assets/math-program-v2.json' with { type: 'json' };
import { validateMathDrawing, mathDrawingSlots, type MathDrawings, type MathDrawing } from '../src/schema/math-drawing.ts';
import type { DrawingProgram } from '../src/schema/math-drawing-program.ts';
import { tileX, barY } from '../src/schema/book-math-geometry.ts';
import { paintFrame } from '../src/ui/stage/book-math-program.ts';

const old = frozen as unknown as MathDrawings;
const programs: Record<string, DrawingProgram> = legacy;
function withLogic(kind: string, program = programs[kind]): MathDrawing {
  return { v: 2, parts: old[kind].parts, program };
}
assert.deepEqual(Object.keys(old).sort(), Object.keys(programs).sort());
for (const kind of Object.keys(mathDrawingSlots)) validateMathDrawing(kind, withLogic(kind));

const tool = { kind: 'tiles' as const, items: ['甲', '乙', '<丙>'] };
function tile(drawing: MathDrawing, fraction: number, step = 0) {
  const frame = { inputs: { tileX }, tool, step, fraction, drawing,
    program: drawing.v === 2 ? drawing.program : programs.tiles };
  return renderToStaticMarkup(createElement('svg', null, paintFrame(frame)));
}
const cards = withLogic('tiles');
const half = tile(cards, .5);
assert.equal(tile(old.tiles, .5), half);
assert.equal(half.match(/<rect /g)?.length, 3);
assert.match(half, /,163\)/);
assert.match(half, /&lt;丙&gt;/);
assert.match(half, /#f5f6f3/);
assert.doesNotMatch(tile(cards, 1, 2), /#f5f6f3/);
assert.equal(tile(cards, .5), half);

// 只改循环内的底色和坐标，模板及上一代的帧不变。
const edited = withLogic('tiles', JSON.parse(JSON.stringify(programs.tiles)
  .replace('#f5f6f3', '#c0ffee').replace('["/",740,', '["/",710,')));
assert.match(tile(edited, .5), /#c0ffee/);
assert.notEqual(tile(edited, .5).match(/width="[^"]+"/)?.[0], half.match(/width="[^"]+"/)?.[0]);
assert.equal(tile(cards, .5), half);
const bars = withLogic('bars');
const measure = (fraction: number) => renderToStaticMarkup(createElement('svg', null,
  paintFrame({ tool: { kind: 'bars', rows: [{ name: '米', blocks: [{ label: '甲', width: 200 }, { label: '乙', width: 200 }] }] },
    inputs: { barY }, step: 0, fraction, drawing: bars, program: programs.bars })));
const start = measure(0);
assert.match(measure(.25), /width="60"/);
assert.notEqual(measure(1), start);
assert.equal(measure(0), start);

function extra(instruction: DrawingProgram) {
  return withLogic('tiles', ['scope', instruction, ...programs.tiles.slice(1)]);
}
for (const bad of [
  ['run', 'arbitrary'], ['geom', 'solveProduct'], ['view', 'Pieces', {}], ['get', ['input'], '__proto__'],
  ['data', 'constructor'], ['$', 'globalThis'], ['math', 'random', 3], ['let', 'prototype', 0],
  ['svg', 'script', {}], ['svg', 'image', { href: 'x' }], ['svg', 'g', { onClick: 'x' }],
  ['svg', 'text', { dangerouslySetInnerHTML: {} }], ['svg', 'path', { style: {} }],
  ['draw', 0, { extra: 1 }], ['draw', 9999, {}], ['fn', ['constructor'], ['input']],
]) assert.throws(() => validateMathDrawing('tiles', extra(bad)), /绘制程序/);
assert.throws(() => tile(extra(['repeat', 1e8, ['fn', ['i'], 1]]), 0), /范围/);
assert.throws(() => tile(extra(['scope', ['let', 'loop', ['fn', [], ['apply', 'loop']]], ['apply', 'loop']]), .5), /范围/);
assert.throws(() => tile(withLogic('tiles', JSON.parse(JSON.stringify(programs.tiles)
  .replace('#f5f6f3', 'url(https://invalid)'))), 0), /教具颜色/);
assert.equal(tile(cards, .5), half);
