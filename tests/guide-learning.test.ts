/** 多批次讲稿的模拟材料。离线验真正传给两个模型的内容，避免把核对答案、老师备课和下一小问交给模拟学生。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/probe-guide-learning.mjs', import.meta.url));
const pack = fileURLToPath(new URL('../grades/grade-2/textbooks/人教数学二上-7至9的表内乘除法-73至83页.zones.json', import.meta.url));
const source = JSON.parse(readFileSync(pack, 'utf8')).content.source.sha256;
const check = '不能透露的检查条件';
const example = { zone: '76-1.3', original: '看右图，数一数。', first: '我看不出整齐的排。', check };
const cases = { source, choice: [example], transfer: [
  { ...example, hit: '右图', method: '切拼', fresh: '换一张图，数一数。', expected: 12345 },
] };
const dir = mkdtempSync(join(tmpdir(), 'guide-learning-'));
try {
  const path = join(dir, 'cases.json');
  const run = (data: unknown, target: string) => {
    writeFileSync(path, JSON.stringify(data));
    execFileSync(process.execPath, [script, '--pack', pack, '--cases', path, '--out', join(dir, target)], { stdio: 'pipe' });
  };
  run(cases, 'dry');
  const { trials } = JSON.parse(readFileSync(join(dir, 'dry/materials.json'), 'utf8'));
  const [teacher, alone, hint, full] = trials;
  assert.equal(trials.length, 4);
  assert.match(teacher.prompt, /备课/);
  for (const t of trials) assert.doesNotMatch(t.prompt, /12345|不能透露的检查条件/);
  for (const t of [alone, hint, full]) assert.doesNotMatch(t.prompt, /备课|method|hintSteps/);
  assert.doesNotMatch(alone.prompt, /老师说/);
  assert.match(hint.prompt, /四分之一圈/);
  assert.doesNotMatch(hint.prompt, /二十五/);
  assert.match(full.prompt, /二十五/);
  assert.equal(hint.end - hint.from, 2);
  assert.equal(full.end - full.from, 4);
  assert.throws(() => run({ ...cases, source: '0'.repeat(64) }, 'wrong'), /教材版本不匹配/);
  cases.transfer[0].hit = '其他小问';
  assert.throws(() => run(cases, 'unknown'), /小问未分段/);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
