/** 数学讲稿的模拟验收离线检查。只读出厂样包就能查出小问串题、提示夹答案和切拼画面缺失。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PNG } from 'pngjs';

const out = mkdtempSync(join(tmpdir(), 'cotutor-pilot-'));
try {
  const script = fileURLToPath(new URL('../scripts/probe-book-pilot-learning.mjs', import.meta.url));
  execFileSync(process.execPath, [script, '--out', out]);
  const { cases } = JSON.parse(readFileSync(join(out, 'materials.json'), 'utf8'));
  assert.equal(cases.length, 5);
  for (const { task, normal, adapted, full } of cases) {
    assert.notEqual(task.answer, task.next);
    assert.notEqual(normal.method, adapted.method);
    assert.equal(adapted.method, full.method);
    assert.ok(full.text.startsWith(adapted.text) && full.end > adapted.end);
    assert.ok(!adapted.text.includes(task.spoken) && !normal.text.includes(task.spoken));
    assert.ok(full.text.includes(task.spoken), task.id + ' 整段示范要与本题对应');
  }
  const [grid, flowers, cups, groups, cars] = cases;
  assert.match(flowers.adapted.text, /七朵/);
  assert.match(cups.adapted.text, /平均分成两份.*两边先各放一个/);
  assert.doesNotMatch(cups.adapted.text, /五个/);
  assert.match(cups.full.text, /每份有五个/);
  assert.match(groups.adapted.text, /八.*五十六/);
  assert.match(cars.adapted.text, /一只轿厢/);
  assert.equal(grid.views.normal.length, 3);
  assert.equal(grid.views.adapted.length, 1);
  const frames = [...grid.views.normal, ...grid.views.adapted];
  assert.deepEqual(readdirSync(out).sort(), [...frames, 'materials.json'].sort());
  const pixels = frames.map(f => PNG.sync.read(readFileSync(join(out, f))).data);
  for (const [i, data] of pixels.entries()) {
    assert.ok(data.some(v => v < 200), '不能是空白帧');
    for (const before of pixels.slice(0, i)) assert.ok(!data.equals(before), '切线、半转、落位和配十画面应该不同');
  }
} finally { rmSync(out, { recursive: true, force: true }); }
