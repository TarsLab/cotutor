/**
 * 编稿器和播放器只接受本帧内能定位、无歧义的图形操作。
 * 这里核对协议边界，实际命中和动画中的输入由 scripts/probe-program-groups.mjs 复核。
 */
import assert from 'node:assert/strict';
import { ProgramFrameSchema, programActions } from '../src/schema/book-program.ts';

const item = { kind: 'rect', x: 0, y: 0, width: 65, height: 80, fill: '#ffbe32' };
const frame = {
  state: '', message: '摆一摆', cue: 'start', buttons: [{ id: 'reset', label: '重摆' }],
  shapes: [{ kind: 'text', x: 200, y: 45, size: 36, text: '起点', fill: '#111111' }],
};
const slot = { id: 'slot', x: 735, y: 310, width: 65, height: 80, items: [item] };
const card = {
  ...slot, id: 'card', x: 0, y: 0, face: 'back', label: '翻面', tap: 'flip',
  drops: [{ target: 'slot', action: 'move' }],
};
const accept = (groups: unknown[]) => ProgramFrameSchema.parse({ ...frame, groups });
const result = accept([card, slot]);
assert.deepEqual(result, { ...frame, groups: [card, slot] });
assert.deepEqual(programActions(result).sort(), ['flip', 'move', 'reset']);
assert.deepEqual(programActions(ProgramFrameSchema.parse(frame)), ['reset']);
assert.deepEqual(programActions(accept([slot, { ...card, tap: undefined }])).sort(), ['move', 'reset']);

function reject(groups: unknown[]) {
  assert.equal(ProgramFrameSchema.safeParse({ ...frame, groups }).success, false, JSON.stringify(groups).slice(0, 400));
}

for (const change of [
  { x: -1 }, { y: -1 }, { x: 736 }, { y: 311 }, { height: 0 }, { width: 0 },
  { face: 'side' }, { id: 'slot' }, { id: 'listen' }, { id: 'open' },
  { label: undefined }, { label: ' ' }, { label: '翻'.repeat(25) },
  { tap: undefined, label: undefined }, { tap: 'open' }, { tap: 'listen' }, { tap: 'reset' }, { tap: 'move' },
  { drops: [{ target: 'bad', action: 'go' }] }, { drops: [{ target: 'card', action: 'go' }] },
  { drops: [{ target: 'slot', action: 'open' }] }, { drops: [{ target: 'slot', action: 'listen' }] },
  { drops: [{ target: 'slot', action: 'reset' }] }, { drops: [...card.drops, { target: 'slot', action: 'swap' }] },
  { drops: [{ ...card.drops[0], x: 1 }] }, { onclick: 'move' }, { items: [{ ...item, style: 'display:none' }] },
  { items: [] }, { items: Array(17).fill(item) },
]) reject([{ ...card, ...change }, slot]);

for (const tap of ['flip', 'move']) reject([card, { ...slot, label: '另一面', tap }]);
reject([card, { ...slot, label: '反向移动', drops: [{ target: 'card', action: 'move' }] }]);
const groups = Array.from({ length: 33 }, (_, i) => ({ ...slot, id: 'cell' + i }));
accept(groups.slice(0, 32));
reject(groups);
const drops = groups.slice(0, 17).map(({ id }, i) => ({ target: id, action: 'move' + i }));
accept([{ ...card, drops: drops.slice(0, 16) }, ...groups.slice(0, 17)]);
reject([{ ...card, drops }, ...groups.slice(0, 17)]);

// 14 组每组都在限额内，加上静态文字后也得合计限制图元数。
const dense = groups.slice(0, 13).map(g => ({ ...g, items: Array(16).fill(item) }));
accept([...dense, { ...slot, items: Array(11).fill(item) }]);
reject([...dense, { ...slot, items: Array(12).fill(item) }]);
