/**
 * 逐问教具的公开帧与按需取件。只用合成脚本，另用 probe-book-tool-player 在浏览器内核对实际 Worker 和控件。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { TeachingFrameSchema, teachingActionAllowed } from '../src/schema/teaching-frame.ts';
import { validateTeachingTree, teachingTreeAllows, type TeachingTreeFrame } from '../src/schema/teaching-tree.ts';
import type { MathPart } from '../src/schema/book-math-part.ts';
import { paperMode } from '../src/ui/stage/book-paper-mode.ts';
import { instrumentPaper } from '../src/ui/stage/legacy-math/paper-mode.ts';
import { loadTool, type ToolFile, type ToolPreview } from '../src/ui/stage/book-tool-source.ts';

const slider = { kind: 'slider', id: 'move', label: '滑动', min: -1, max: 1, step: .1, value: .2 };
const line = { kind: 'line', from: [0, 1], to: [1, 0], stroke: '#173620' };
const group = { kind: 'group', shapes: [line], transform: [{ kind: 'rotate', cx: 0, cy: 1, angle: { input: 'move', from: -30, to: 30 } }] };
const source = { state: { x: .2 }, shapes: [group], controls: [slider, { kind: 'button', id: 'swap', label: '换一换' }] };
const frame = TeachingFrameSchema.parse(source);
assert.ok(teachingActionAllowed(frame, { type: 'tap', target: 'swap' }));
assert.ok(!teachingActionAllowed(frame, { type: 'tap', target: 'move' }));
assert.ok(!teachingActionAllowed(frame, { type: 'tap', target: 'open' }));
assert.ok(teachingActionAllowed(frame, { type: 'commit', target: 'move', value: -.3 }));
for (const value of [Infinity, NaN, -.51, 1.1]) assert.ok(!teachingActionAllowed(frame, { type: 'commit', target: 'move', value }));
assert.ok(!teachingActionAllowed(frame, { type: 'commit', target: 'swap', value: 0 }));
let deep: unknown = line;
for (let i = 0; i < 10000; i++) deep = { kind: 'group', shapes: [deep] };
for (const change of [
  { answers: [] }, { controls: [] }, { controls: [slider, slider] }, { controls: [{ ...slider, value: 2 }] },
  { shapes: [{ ...line, stroke: 'url(https://example.test)' }] }, { shapes: [{ ...line, onClick: 'run()' }] },
  { shapes: [{ kind: 'path', d: 'M0 0<script>' }] }, { shapes: [{ kind: 'image', src: 'file:' }] },
  { shapes: [deep] }, { shapes: Array(33).fill(group) }, { shapes: Array(221).fill(line) },
  { shapes: [{ ...group, transform: [{ kind: 'scale', x: 1 }] }] },
  { state: Object.fromEntries(Array.from({ length: 16 }, (_, k) => ['v' + k, '字'.repeat(90)])) },
]) assert.equal(TeachingFrameSchema.safeParse({ ...source, ...change }).success, false);

const item = { id: 'sample', slot: 'main', mode: 'guide' as const, start: 3 };
const signal = new AbortController().signal;
const file = (source: string) => ({
  source, sha256: createHash('sha256').update(source).digest('hex'), bytes: Buffer.byteLength(source),
});
const a = file('() => "试一试"'), b = file('() => "再试一次"');
const received: Parameters<ToolPreview>[0][] = [];
const preview: ToolPreview = async request => {
  received.push(request);
  return { ...a, source: request.known ? undefined : a.source, programTicket: 'preview' };
};
const [first, second] = await Promise.all([loadTool({ preview }, item, signal),
  loadTool({ preview }, { ...item, mode: 'paper', start: 8 }, signal)]);
assert.deepEqual(first, { source: a.source, ticket: undefined });
assert.deepEqual(second, first);
assert.deepEqual(received.map(r => [r.mode, r.start, r.known]), [['guide', 3, undefined], ['paper', 8, a.sha256]]);
const get = (value: ToolFile) => loadTool({ preview: async () => value }, item, signal);
for (const wrong of [{ ...b, source: undefined }, { ...b, source: a.source }, { ...a, bytes: 1 },
  { ...a, source: undefined, bytes: 1 }, { ...b, sha256: '0'.repeat(64) }]) await assert.rejects(get(wrong));
await assert.rejects(loadTool({ preview: async () => { throw Error('停用'); } }, item, signal));
assert.equal((await get(b)).source, b.source);
const cancelled = new AbortController();
cancelled.abort();
await assert.rejects(loadTool({ preview }, item, cancelled.signal));
assert.equal(received.length, 2);

const drawing: TeachingTreeFrame = { state: {}, tree: ['g', { transform: 'rotate(-30) scale(1.5)' },
  ['clipPath', { id: 'mask' }, ['rect', { x: 0, y: 1, width: 40, height: 50 }]],
  ['text', { clipPath: 'url(#mask)', letterSpacing: 5 }, '转过一个角']] };
validateTeachingTree(drawing, 'guide');
const paper: TeachingTreeFrame = { state: { n: 0 }, tree: [
  ['div', { style: { width: 'min(90%, 450px)' } },
    ['button', { onClick: 'a' }, '换一下'], ['button', { onClick: 'b', disabled: true }, '请稍等'],
    ['input', { type: 'range', onChange: 'c', min: 0, max: 10, value: 1 }],
    ['svg', { viewBox: '0 0 30 30', onPointerDown: 'd' }, ['circle', { r: 6 }]]],
] };
validateTeachingTree(paper, 'paper');
assert.throws(() => validateTeachingTree(paper, 'guide'));
assert.ok(teachingTreeAllows(paper, { type: 'click', target: 'a' }));
assert.ok(!teachingTreeAllows(paper, { type: 'click', target: 'b' }));
assert.ok(!teachingTreeAllows(paper, { type: 'change', target: 'a', value: '3' }));
assert.ok(teachingTreeAllows(paper, { type: 'change', target: 'c', value: '8' }));
assert.ok(!teachingTreeAllows(paper, { type: 'change', target: 'c', value: '20' }));
assert.ok(!teachingTreeAllows(paper, { type: 'pointerdown', target: 'd', x: Infinity, y: 0, width: 30, height: 30 }));
assert.ok(teachingTreeAllows(paper, { type: 'pointerdown', target: 'd', x: 1, y: 2, width: 30, height: 30 }));
let tooDeep: unknown = 'x';
for (let i = 0; i < 10000; i++) tooDeep = ['g', {}, tooDeep];
for (const tree of [
  ['script', {}, 'x=3'], ['input', { type: 'file' }], ['input', { type: 'range', name: 'x' }],
  ['svg', {}, ['foreignObject', {}]], ['svg', {}, ['path', { fill: 'url(https://example.test)' }]],
  ['svg', {}, ['g', { clipPath: 'url(#outside) url(https://example.test)' }]],
  ['div', { dangerouslySetInnerHTML: { __html: '<a>' } }], ['div', { style: { background: 'url(abc)' } }],
  ['button', { onClick: 'alert(1)' }], ['span', { style: { position: 'fixed' } }],
  ['span', { 'data-paper-cell': 'another' }], ['span', { className: 'external-class' }],
  ['svg', {}, tooDeep], Array(4097).fill(['br', {}]),
]) assert.throws(() => validateTeachingTree({ state: {}, tree }, 'paper'));
assert.throws(() => validateTeachingTree({ state: { x: '字'.repeat(5500) }, tree: ['g', {}] }, 'guide'));
assert.throws(() => validateTeachingTree({ state: {}, tree: ['g', { onClick: 'test' }] }, 'guide'));

validateTeachingTree({ state: {}, tree: ['g', { style: { transition: 'transform .6s ease-in-out' } }] }, 'guide');
for (const transition of ['all 1s ease-in-out', 'transform 10s ease-in-out', 'transform .6s ease-in-out, top .3s'])
  assert.throws(() => validateTeachingTree({ state: {}, tree: ['g', { style: { transition } }] }, 'guide'));

// 旧题面仍可在一卷里混排只跟学的题和随书试做。观察问不产生答格，专用记录绝不能拆成普通手写。
const spec = { id: 'trial', slot: 'frame', modes: ['guide', 'paper'], api: 2, params: {}, stateVersion: 1 } as const;
const question = (tool: string, kinds: string[], paper: boolean) => ({
  tool: { kind: tool }, instrument: { ...spec, modes: paper ? ['guide','paper'] : ['guide'] },
  prompt: '合成题', lines: 1, blanks: kinds.map(kind => ({ kind, label: '试一试', choices: ['左', '右'] })),
}) as MathPart;
const pure = { ...question('tiles', ['choice'], true), instrument: undefined,
  tool: { kind: 'instrument', ref: { ...spec, modes: ['guide','paper'] } } } as MathPart;
assert.equal(paperMode([pure]), 'basic');
const draw = question('stickTriangle', ['choice'], true);
const read = question('tiles', ['choice'], false);
const mixed = [question('protractor', [], false), pure, draw, read, question('decimalShift', ['decimalKeys'], true)];
assert.equal(paperMode(mixed), 'legacy');
assert.ok(instrumentPaper(mixed));
for (const difficult of [
  question('stickTriangle', ['choice'], false), question('protractor', ['ray'], true),
  question('barChart', ['barHeights'], false), question('longDivision', ['digits'], true),
  question('fraction', ['digits','digits'], false), question('regroup', ['choice'], true),
  question('decimalProduct', ['choice'], false), question('placeValue', ['digits'], true),
  { ...read, instrument: undefined }, { ...draw, calculator: '计算' as const },
]) assert.ok(!instrumentPaper([draw, difficult]));
assert.equal(paperMode([{ ...pure, blanks: question('protractor', ['ray'], true).blanks }]), 'custom');
