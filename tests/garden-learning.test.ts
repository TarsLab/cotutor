/** 语文园地的文字模拟。离线复放孩子点开提示、整段和重听时实收的内容，核对新题、备课、评分隔离。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = mkdtempSync(join(tmpdir(), 'garden-learning-'));
try {
  const script = fileURLToPath(new URL('../scripts/probe-garden-learning.mjs', import.meta.url));
  const pack = fileURLToPath(new URL('../grades/grade-2/textbooks/统编语文二上-语文园地一五六八-四题.zones.json', import.meta.url));
  const source = JSON.parse(readFileSync(pack, 'utf8')).content.source.sha256;
  const check = '核对条件不入题', task = '没给老师看的新题';
  const first = { zone: '63-3.1', original: '把两个词读一读。', first: '银行和飞行，想先猜意思。', check, fresh: [{ task, check }] };
  const trials = [first, { ...first, first: '银行和飞行，想听完整示范。' },
    { ...first, first: '刚才没听清。', fresh: [], played: { method: 'clues', clip: 'hint', closed: false } }];
  const cases = join(dir, 'cases.json'), replies = join(dir, 'replies.json'), out = join(dir, 'out');
  writeFileSync(cases, JSON.stringify({ source, trials }));
  writeFileSync(replies, JSON.stringify(['先试试。[[气泡 给点提示 讲法11]]', '好。[[气泡 听听？ 讲一讲 讲法10]]', '好。[[气泡 再听一遍]]']));
  const args = [script, '--pack', pack, '--cases', cases, '--out', out];
  // 只测参数拒绝，不传可用的额度。
  const limit = spawnSync(process.execPath, [...args, '--live-brain', '--max-calls', '0'], { encoding: 'utf8' });
  assert.match(limit.stderr, /需要 7 次/);
  execFileSync(process.execPath, [...args, '--replay', replies]);
  const read = (name: string) => JSON.parse(readFileSync(join(out, name + '.json'), 'utf8'));
  const material = read('materials'), { results, digest, live } = read('results');
  assert.equal(live, false);
  assert.equal(digest, material.digest);
  assert.ok(!JSON.stringify([material, results]).includes(check));
  assert.ok(!material.trials[0].prompt.includes(task));
  const [hint, part, repeat] = results;
  assert.equal(hint.heard.method, 'clues');
  assert.equal(hint.heard.end, 2);
  assert.equal(hint.heard.paper, undefined);
  assert.equal(repeat.heard.piece, hint.heard.piece);
  assert.equal(repeat.heard.clip, 'hint');
  assert.equal(part.heard.method, 'travel');
  assert.equal(part.heard.paper, '步行');
  assert.ok(!part.heard.piece.includes('步行'));
  for (const { heard, students: [alone, after] } of [hint, part]) {
    assert.ok(!alone.prompt.includes(heard.piece));
    assert.ok(after.prompt.includes(heard.piece) && after.prompt.includes(task));
    assert.doesNotMatch(after.prompt, /备课|讲法\d|提示停在|留给孩子|核对条件/);
  }
  assert.match(part.students[1].prompt, /纸条上写着「步行」/);

  // 已收起的词卡可说明孩子刚看到什么，新题的选法与播放长度独立计算。
  const fourth = fileURLToPath(new URL('../grades/grade-2/textbooks/统编语文二上-第四单元.zones.json', import.meta.url));
  const previous = { zone: '49-4', method: 'water', clip: 'part', closed: true };
  const cross = { zone: '49-6', original: '补全操场上的活动。', first: '第三题，操场上怎么写，给点提示就停。', check, fresh: [], played: previous };
  const rerun = [script, '--pack', fourth, '--cases', cases, '--out', join(dir, 'cross'), '--replay', replies];
  writeFileSync(cases, JSON.stringify({ source, trials: [cross] }));
  writeFileSync(replies, JSON.stringify(['好。[[气泡 给点提示 讲法2]]']));
  execFileSync(process.execPath, rerun);
  const row = JSON.parse(readFileSync(join(dir, 'cross', 'results.json'), 'utf8')).results[0];
  assert.equal(row.heard.method, 'detail');
  assert.equal(row.heard.end, 2);
  assert.equal(row.heard.paper, undefined);
  assert.doesNotMatch(row.heard.piece, /糖分|水分/);
  previous.closed = false;
  writeFileSync(cases, JSON.stringify({ source, trials: [cross] }));
  assert.match(spawnSync(process.execPath, rerun, { encoding: 'utf8' }).stderr, /跨题先收起/);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
