/**
 * 逐问教具的公开帧与按需取件。只用合成脚本，另用 probe-book-tool-player 在浏览器内核对实际 Worker 和控件。
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { TeachingFrameSchema, teachingActionAllowed } from '../src/schema/teaching-frame.ts';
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
