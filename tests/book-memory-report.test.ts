/**
 * 内存探针只在有本地教材的设备上实跑。用合成的时间线检查汇总口径，
 * 避免把加载峰值、退课回收、压力中止和脚本等待时长算进切题增量。
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = mkdtempSync(join(tmpdir(), 'cotutor-memory-report-'));
const script = fileURLToPath(new URL('../scripts/report-book-memory.mjs', import.meta.url));
const unit = 1024 ** 2;
const mem = (ms: number, mb: number) => ({
  ms, type: 'memory', javascript: mb * unit, page: 2 * unit, other: 0, jit: 0, images: 0, layers: 0,
});
try {
  const file = join(root, 'case.jsonl');
  const rounds = Array.from({ length: 16 }, (_, i) => [
    mem((i + 1) * 1000, i + 1),
    { ms: (i + 1) * 1000, type: 'round', index: i + 1, actions: [568], openMs: [40],
      work: { canvases: 11 + i, jobs: i + 4, sourceSends: 4, sharpDraws: 2 * i + 3, sharpFrames: i + 2, sharpResizes: 2 },
      resources: { preview: 3 + i }, sourceBytes: 1900 },
  ]).flat();
  const rows = [{ type: 'start', epoch: 10000, ms: 0 }, mem(1, 999),
    { ms: 10, type: 'ready', work: { canvases: 10, jobs: 3, sourceSends: 3, sharpDraws: 1, sharpFrames: 1, sharpResizes: 2 },
      resources: { preview: 2 } }, ...rounds,
    mem(26000, 5), { ms: 26000, type: 'bookRest', index: 10 }, mem(36000, 1), { ms: 36000, type: 'homeRest', index: 10 }];
  const run = (extra: object[], before: object[] = rows) => {
    writeFileSync(file, [...before, ...extra].map(x => JSON.stringify(x)).join('\n'));
    return JSON.parse(execFileSync(process.execPath, [script, file], { encoding: 'utf8' }));
  };
  writeFileSync(join(root, 'case.phys'), Array.from({ length: 16 }, (_, i) =>
    (11000 + 1000 * i) + ' WebContent 42 0 ' + (2 * i * unit) + ' 0').join('\n'));
  const result = run([{ type: 'end' }]);
  assert.deepEqual(result.total, { peak: 18, median: 10.5, p10: 4.5, first: 4.5, last: 16.5, delta: 12 });
  assert.equal(result.WebContent.delta, 24);
  assert.deepEqual(result.work, { canvases: 16, jobs: 16, sourceSends: 1, sharpDraws: 32, sharpFrames: 16, sharpResizes: 0 });
  assert.equal(result.resources.preview, 16);
  assert.equal(result.sourceBytes, 1900);
  assert.equal(result.bookRest, 7);
  assert.equal(result.homeRest, 3);
  assert.deepEqual(result.rest[0], { phase: 'bookRest', seconds: 10, total: 7, js: 5, page: 2, other: 0 });
  assert.deepEqual(result.openMs, { n: 16, median: 40, p95: 40 });
  assert.equal(run([]).status, '未完成');
  const stopped = run([{ type: 'pressure' }]);
  assert.equal(stopped.status, '压力中止');
  assert.equal(stopped.total, undefined);
  assert.equal(run([{ type: 'end', samples: 1 }]).status, '采样不完整');
  assert.equal(run([{ type: 'end', maxGapMs: 3400 }]).status, '采样不完整');
  const long = run([{ type: 'end' }], [
    { type: 'start', rounds: 40, ms: 0 }, { type: 'ready', ms: 0 },
    ...Array.from({ length: 40 }, (_, i) => [
      { type: 'gc', ms: i * 1000 + 200, kind: i % 10 ? 'partial' : 'full' },
      mem((i + 1) * 1000, i + 1), { type: 'round', ms: (i + 1) * 1000, index: i + 1 },
    ]).flat(),
    { type: 'gc', ms: 41000, kind: 'full' }, mem(42000, 990),
  ].flatMap(r => r.ms === 200 ? [r, { ...r, ms: 300 }] :
    r.ms === 40000 && r.type === 'round' ? [{ type: 'gc', kind: 'full', ms: 40000 }, r] : [r]));
  assert.equal(long.total.delta, 30);
  assert.equal(long.windows.length, 4);
  assert.deepEqual(long.windows[3], { through: 40, p10: 33.9, jsP10: 31.9, pageP10: 2, fullGC: 2 });
  assert.equal(long.fullGC, 6);
  assert.equal(long.afterGC.length, 4);
  assert.deepEqual(long.afterGC.at(-1), { ms: 31000, js: 31, page: 2 });
  const prefix = JSON.parse(execFileSync(process.execPath, [script, '--first', '16', file], { encoding: 'utf8' }));
  assert.equal(prefix.rounds, 16);
  assert.equal(prefix.total.delta, 12);
  assert.equal(prefix.rest, undefined);
} finally {
  rmSync(root, { recursive: true, force: true });
}
