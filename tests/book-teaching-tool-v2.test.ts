/** 逐问教具可以选两种跟学接口，答卷只认随书声明。试做、操作记录和判据须分别绑定。 */
import assert from 'node:assert/strict';
import { toolIndex, toolScripts } from '../src/memory/textbook-guide-tools.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { compile, source, stage, zone } from './_book-teaching-tool.ts';

const q = structuredClone(source), s = structuredClone(stage);
const id = 'first-appearance', rows = s.questions[0].entries;
for (const i of [1, 2]) {
  const tool = q.activity.parts[i].tool;
  Object.assign(tool.ref, { id, api: 2 });
  rows[i].picture.tool = structuredClone(tool);
}
const pack = compile(q, s);
assert.equal(checkGuideRelease(pack), '0.6.32');
assert.throws(() => checkGuideRelease(pack, '0.6.31'), /低估/);
const scripts = toolScripts(pack).map(({ id, api }) => id === 'shape-check'
  ? { ...q.activity.judges[1]!, api } : { id, api, sha256: 'e'.repeat(64), bytes: 100 });
const { bindings } = JSON.parse(toolIndex('synthetic', pack, scripts)!.toString());
assert.deepEqual(bindings.map((r: {slot: string}) => r.slot), ['frame', 'frame', 'answer', 'judge', 'frame']);
for (const [i, start] of [2, 4].entries()) {
  const row = bindings[i === 0 ? 1 : 4];
  assert.deepEqual([row.zone, row.start, row.id, row.api], [zone, start, id, 2]);
  assert.deepEqual(row.modes, i === 0 ? ['guide', 'paper'] : ['guide']);
}
assert.throws(() => toolIndex('synthetic', pack, scripts.map(s => s.id === id ? { ...s, api: 1 } : s)), /缺失/);
for (const field of ['instrument', 'answer']) {
  const bad = structuredClone(q);
  Object.assign(bad.activity.parts[1], { [field]: rows[1].picture.tool.ref });
  assert.throws(() => compile(bad, s));
}
const hidden = structuredClone(q);
Object.assign(hidden.activity, { answerChecks: [null, null, null] });
assert.throws(() => compile(hidden, s));
