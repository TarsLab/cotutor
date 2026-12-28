/** 随题教具画法的槽位、切代与插值。使用随书图和合成题，避免依赖本机的制稿仓。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import samples from './fixtures/math-drawings.json' with { type: 'json' };
import { unitStage } from '../src/memory/textbook-stage.ts';
import type { BookFollow } from '../src/schema/book-explanation.ts';
import { stageFrames } from '../src/schema/book-stage-play.ts';
import { mathDrawingSlots, validateMathDrawing, type MathDrawings } from '../src/schema/math-drawing.ts';
import { mathPen } from '../src/ui/stage/legacy-math/book-math-pen.ts';

const drawings = samples as unknown as MathDrawings;
assert.equal(Object.keys(mathDrawingSlots).length, 120);
for (const [kind, data] of Object.entries(drawings)) validateMathDrawing(kind, data);
assert.throws(() => validateMathDrawing('tiles', { v: 1, parts: drawings.tiles.parts }), /画法/);
const bad = (part: unknown) => {
  const data = { ...drawings.protractor, parts: [drawings.protractor.parts[0], part] };
  assert.throws(() => validateMathDrawing('protractor', data), /画法/);
};
const props = drawings.protractor.parts[1][1];
for (const tag of ['image', 'script', 'foreignObject', 'use', 'animate', 'a']) bad([tag, props]);
for (const change of [
  { href: 'https://invalid' }, { stroke: 'url(#bad)' }, { style: {} }, { onClick: 'call()' },
  { dangerouslySetInnerHTML: {} }, { ref: 'x' }, { cy: ['$', 'cx'] }, { x: ['$', 'text'] },
  { r: ['eval', 'x'] }, { opacity: ['mix', 0, 1e10] }, { transform: 'scale(1) url(bad)' },
]) bad(['circle', { ...props, ...change }]);
bad(['circle', props, ['$', 'green']]);
bad(['circle', props, 'x'.repeat(257)]);
assert.throws(() => validateMathDrawing('constructor', drawings.tiles));
assert.throws(() => validateMathDrawing('tiles', drawings.bars));
assert.throws(() => validateMathDrawing('tiles', { ...drawings.tiles, extra: 1 }));
const source = 'test', anchor = 'a';
const row = (kind: string) => ({ zone: kind, anchor, entries: [
  { kind: 'lesson', hit: 'one', picture: { kind: 'mathLesson', tool: { kind } }, beats: [{ step: 0 }] },
] });
const follow: BookFollow = { v: 1, entries: [{ kind: 'lesson', hit: 'one', title: '图',
  frames: [{ phase: 'ready', speech: '看一看', caption: '看图', ms: 20 }] }] };
const unit = (drawings?: MathDrawings) => unitStage(source, JSON.stringify({
  v: 1, source, drawings, questions: [row('tiles'), row('bars')],
}));
const { tiles, bars } = drawings;
const next = unit({ tiles, bars });
const script = next.bind('tiles', anchor, follow);
assert.deepEqual(script.drawings, { tiles });
assert.deepEqual(next.bind('bars', anchor, follow).drawings, { bars });
next.finish();
const entry = script.entries[0];
assert.ok(entry.kind === 'lesson');
assert.equal(stageFrames(entry, script.drawings)[0].drawing, script.drawings?.tiles);
assert.throws(() => unit().bind('tiles', anchor, follow), /缺少教具画法/);
assert.throws(() => unit({ bars }).bind('tiles', anchor, follow), /缺少教具画法/);
assert.throws(() => unit({ tiles: bars }), /画法/);
const extra = unit({ tiles, bars, protractor: drawings.protractor });
extra.bind('tiles', anchor, follow);
extra.bind('bars', anchor, follow);
assert.throws(() => extra.finish(), /未使用/);

function tile(drawing: typeof tiles, t: number) {
  const pen = mathPen('tiles', drawing, t);
  return renderToStaticMarkup(pen(1, { x: 400, active: true, content: '<题>' }));
}
const original = tile(tiles, .5);
assert.match(original, /translate\(400,163\)/);
assert.match(original, /&lt;题&gt;/);
assert.match(tile(tiles, -1), /translate\(400,167\)/);
assert.match(tile(tiles, 2), /translate\(400,159\)/);
const edited = structuredClone(tiles);
edited.parts[1][1].opacity = ['mix', 0, 1];
assert.match(tile(edited, .5), /opacity="0.5"/);
assert.equal(tile(tiles, .5), original);
assert.match(renderToStaticMarkup(mathPen('bars', bars, .2)(2, { y: 70 })), /y="41"/);
