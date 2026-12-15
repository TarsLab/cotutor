/** 多批次讲稿的模拟材料。离线验真正传给两个模型的内容，避免把核对答案、老师备课和下一小问交给模拟学生。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';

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
  // 数列的后续空格都能反查示范，但轻点时先开写字卡。移除末格触点应找出这一个漏项。
  const entries = fileURLToPath(new URL('../scripts/probe-guide-entries.mjs', import.meta.url));
  const book = parseZonePack(readFileSync(pack, 'utf8'));
  const page = book.content.pages.find(p => p.printed === 76)!;
  const sequence = page.zones[0].children!.find(z => z.id === '76-1.5')!;
  page.zones = [sequence];
  book.content.pages = [page];
  const audit = (status: number) => {
    const file = join(dir, 'sequence.json');
    writeFileSync(file, JSON.stringify({ ...book, sha256: jsonDigest(book.content) }));
    const run = spawnSync(process.execPath, [entries, '--pack', file], { encoding: 'utf8' });
    assert.equal(run.status, status, run.stderr);
    return JSON.parse(run.stdout);
  };
  const clean = audit(0);
  assert.equal(clean.counts.cells, 11);
  assert.deepEqual(clean.errors, []);
  assert.ok(clean.covered.some(([, hit]: string[]) => hit === '下9'));
  const targets = sequence.explanation!.targets!;
  targets['下9'] = targets['下8'];
  assert.deepEqual(audit(1).errors, [['76-1.5', '76-数列下7', '格心没有对应示范']]);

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

  // 先由正式动作解析器确定实际片段。离线复放只生成学生输入，不把预写话术当模型结果。
  const transfer = fileURLToPath(new URL('../scripts/probe-guide-transfer.mjs', import.meta.url));
  const fresh = [{ task: '第一道新题', check }, { task: '第二道新题', check }];
  const examples = ['想看怎么配。', '只看切线。', '给点提示', '我想自己试试。', '我数完了。', '想看示范。']
    .map(first => ({ ...example, first, hit: '右图', fresh }));
  writeFileSync(path, JSON.stringify({ source, trials: examples }));
  const replay = join(dir, 'answers.json');
  writeFileSync(replay, JSON.stringify([
    '看看两头。[[气泡 先看哪里？ 给点提示 讲法2]]', '只看一刀。[[气泡 看看切线？ 给点提示 观察1]]',
    '看看小楼梯。', '你来。[[气泡 一起看？ 给点提示 讲法2]]', '说一说。[[气泡 看看？ 给点提示 讲法7]]',
    '看原图。[[气泡 看看怎么配？ 讲一讲 讲法2]]',
  ]));
  const args = [transfer, '--pack', pack, '--cases', path, '--out', join(dir, 'heard')];
  const call = (...extra: string[]) => execFileSync(process.execPath, [...args, ...extra], { stdio: 'pipe' });
  assert.throws(() => call('--live-brain', '--max-calls', '29'), /需要 30 次/);
  assert.throws(() => call('--replay', replay, '--live-brain'), /不能同时/);
  call('--replay', replay);
  const material = JSON.parse(readFileSync(join(dir, 'heard/materials.json'), 'utf8'));
  for (const row of material.trials) assert.doesNotMatch(row.prompt, /新题|不能透露/);
  const { results, live } = JSON.parse(readFileSync(join(dir, 'heard/results.json'), 'utf8'));
  assert.equal(live, false);
  const [pair, peek, auto, solo, bad, demo] = results;
  assert.equal(pair.heard.method, '配十');
  assert.equal(peek.heard.clip, 'peek');
  assert.doesNotMatch(peek.heard.piece, /四分之一圈/);
  assert.equal(auto.heard.route, 'automatic');
  assert.equal(auto.heard.method, '切拼');
  assert.equal(solo.heard.action, undefined);
  assert.equal(bad.heard.action, undefined);
  assert.ok(bad.heard.why.length);
  assert.match(demo.heard.piece, /二十五/);
  assert.equal(pair.students.length, 4);
  assert.doesNotMatch(pair.students[0].prompt, /老师说|点开后|第二道/);
  assert.match(pair.students[1].prompt, /看看两头。/);
  assert.match(pair.students[1].prompt, /最后一排/);
  assert.doesNotMatch(pair.students[1].prompt, /二十五|第二道/);
  for (const row of results) for (const s of row.students) {
    assert.doesNotMatch(s.prompt, /备课|讲法|气泡|不能透露|hintSteps/);
    assert.equal(s.speech, undefined);
  }

  // 复用上一轮无帮助组时，材料里的对照题仍可逐字比对。播放后追问只测老师。
  const heardAgain = (trials: unknown[], folder: string, answers?: string[]) => {
    writeFileSync(path, JSON.stringify({ source, trials }));
    const out = join(dir, folder);
    const cmd = [transfer, '--pack', pack, '--cases', path, '--out', out, '--after-only'];
    if (answers) {
      writeFileSync(replay, JSON.stringify(answers));
      cmd.push('--replay', replay);
    }
    return execFileSync(process.execPath, cmd, { encoding: 'utf8', stdio: 'pipe' });
  };
  const follow = (first: string, method: string, closed: boolean, pausedAt?: number) => ({
    ...example, hit: '右图', first, fresh: [], played: { method, clip: 'hint', closed, pausedAt },
  });
  const partial = follow('只看到切线，想继续看提示。', '切拼', true, 1);
  const post = [
    examples[0], follow('接着讲一讲', '配十', true), follow('想再听一遍。', '切拼', false),
    follow('换个讲法，只看配十开头。', '切拼', false), partial, follow('换个讲法。', '配十', false),
  ];
  assert.match(heardAgain(post, 'post', [
    '看这里。[[气泡 看一下？ 给点提示 讲法2]]', '接着看。[[气泡 接着看？ 讲一讲 讲法2]]',
    '再看。[[气泡 再听吗？ 再听一遍]]', '换一个。[[气泡 先看看？ 给点提示 讲法2]]',
    '看提示。[[气泡 接着看？ 给点提示 讲法1]]', '换一个。[[气泡 换个办法？ 换个讲法]]',
  ]), /计划 8 次/);
  const next = JSON.parse(readFileSync(join(dir, 'post/materials.json'), 'utf8'));
  assert.deepEqual(next.trials[0].fresh, material.trials[0].fresh);
  assert.match(next.trials[1].prompt, /最近播完的片段停在.*最近一次用的是讲法2/s);
  assert.match(next.trials[4].prompt, /未确认播完/);
  assert.doesNotMatch(next.trials[4].prompt, /最近播完的片段停在/);
  const [after, ...playbacks] = JSON.parse(readFileSync(join(dir, 'post/results.json'), 'utf8')).results;
  assert.deepEqual(after.students.map((s: { group: string }) => s.group), ['after', 'after']);
  assert.deepEqual(playbacks.map(({ heard }: { heard: { method: string; clip: string } }) => [heard.method, heard.clip]), [
    ['配十', 'part'], ['切拼', 'hint'], ['配十', 'hint'], ['切拼', 'hint'], ['切拼', 'part'],
  ]);
  assert.throws(() => heardAgain([{ ...partial, fresh }], 'mix'), /只测老师/);
  assert.throws(() => heardAgain([follow('再听。', '切拼', false, 3)], 'past'), /播放位置越界/);
  heardAgain([true, false].map(closed => follow('换口头题，三排书从上到下有2、8、7本。', '配十', closed)), 'spoken');
  for (const { prompt } of JSON.parse(readFileSync(join(dir, 'spoken/materials.json'), 'utf8')).trials) {
    assert.match(prompt, /第3排（最后）有7/);
    assert.doesNotMatch(prompt, /片段停在|配十|看右图|字幕/);
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
