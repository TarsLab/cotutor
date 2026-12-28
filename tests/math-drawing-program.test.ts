/** 用卡片、线段图验证随书运算、回拖、隔离和切代。只使用随书画法样例，不依赖制稿仓。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import samples from './fixtures/math-drawings.json' with { type: 'json' };
import { validateMathDrawing, type MathDrawings, type MathDrawing } from '../src/schema/math-drawing.ts';
import type { DrawingProgram } from '../src/schema/math-drawing-program.ts';
import { tileX, barY } from '../src/schema/book-math-geometry.ts';
import { paintFrame } from '../src/ui/stage/legacy-math/book-math-program.ts';

const { tiles: cards, bars } = samples as unknown as MathDrawings;
function withLogic(program: DrawingProgram): MathDrawing {
  return { ...cards, program };
}
const tool = { kind: 'tiles' as const, items: ['甲', '乙', '<丙>'] };
function tile(drawing: MathDrawing, fraction: number, step = 0) {
  const frame = { inputs: { tileX }, tool, step, fraction, drawing };
  return renderToStaticMarkup(createElement('svg', null, paintFrame(frame)));
}
const half = tile(cards, .5);
assert.equal(half.match(/<rect /g)?.length, 3);
assert.match(half, /,163\)/);
assert.match(half, /&lt;丙&gt;/);
assert.match(half, /#f5f6f3/);
assert.doesNotMatch(tile(cards, 1, 2), /#f5f6f3/);
assert.equal(tile(cards, .5), half);

// 只改循环内的底色和坐标，模板及上一代的帧不变。
const edited = withLogic(JSON.parse(JSON.stringify(cards.program)
  .replace('#f5f6f3', '#c0ffee').replace('["/",740,', '["/",710,')));
assert.match(tile(edited, .5), /#c0ffee/);
assert.notEqual(tile(edited, .5).match(/width="[^"]+"/)?.[0], half.match(/width="[^"]+"/)?.[0]);
assert.equal(tile(cards, .5), half);
const measure = (fraction: number) => renderToStaticMarkup(createElement('svg', null,
  paintFrame({ tool: { kind: 'bars', rows: [{ name: '米', blocks: [{ label: '甲', width: 200 }, { label: '乙', width: 200 }] }] },
    inputs: { barY }, step: 0, fraction, drawing: bars })));
const start = measure(0);
assert.match(measure(.25), /width="60"/);
assert.notEqual(measure(1), start);
assert.equal(measure(0), start);

function extra(instruction: DrawingProgram) {
  return withLogic(['scope', instruction, ...cards.program.slice(1)]);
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
assert.throws(() => tile(withLogic(JSON.parse(JSON.stringify(cards.program)
  .replace('#f5f6f3', 'url(https://invalid)'))), 0), /教具颜色/);
assert.equal(tile(cards, .5), half);
