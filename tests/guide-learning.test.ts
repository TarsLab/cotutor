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
  assert.equal(clean.counts.handsOn, 2);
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

  // 同一句话交两张不同的图。复放只检查老师收到的事实和听到的问题，不能拿预写的回答证明模型问得好。
  const mark = (...indices: number[]) => ({ op: 'mark', indices });
  const trees = {
    zone: '80-1.1', hit: '第一段五米', original: '10棵树排成一行，相邻两棵间隔5米。第一棵到最后一棵有多远？',
    first: '我是这样数的。', moves: [mark(9, 10, 11, 12, 13, 14, 15, 16, 17, 18)], fresh: [], check,
  };
  const roads = { ...trees, moves: [mark(0, 1, 2, 3, 4, 5, 6, 7, 8)] };
  const back = { ...roads, moves: [...roads.moves, mark(9), { op: 'undo' }, { op: 'close' }] };
  const questions = ['从你圈的第一棵走到第二棵，走了几段路？', '你圈的最后一段从哪棵走到哪棵？', '你刚才撤掉了哪个圈？'];
  heardAgain([trees, roads, back], 'compare', questions);
  const compare = JSON.parse(readFileSync(join(dir, 'compare/materials.json'), 'utf8'));
  const [tree, road, undo] = compare.trials;
  assert.match(tree.prompt, /动手对照.*10棵树、0段路/);
  assert.match(road.prompt, /动手对照.*0棵树、9段路/);
  assert.match(undo.prompt, /圈图已收起.*退一步.*动手对照.*退一步后.*0棵树、9段路/s);
  for (const row of compare.trials) assert.doesNotMatch(row.prompt, /不能透露|走了几段路/);
  const answers = JSON.parse(readFileSync(join(dir, 'compare/results.json'), 'utf8')).results;
  for (const [i, { heard, students }] of answers.entries()) {
    assert.equal(heard.speech, questions[i]);
    assert.equal(heard.action, undefined);
    assert.deepEqual(students, []);
  }
  const paused = { method: '数间隔', clip: 'hint', pausedAt: 1 };
  heardAgain([
    { ...trees, first: '我想自己试试。' }, { ...trees, first: '给点提示。' },
    { ...trees, played: { ...paused, closed: false } }, { ...trees, played: { ...paused, closed: true } },
    { ...trees, first: '换口头题，三排书从上到下有2、8、7本。' },
    { ...trees, zone: '74-1.3', hit: '七乘三', original: '把荷叶和莲花连起来。', moves: [{ op: 'link', leaf: 1, flower: 0 }] },
  ], 'focus');
  const [wait, help, playing, returned, oral, linked] = JSON.parse(readFileSync(join(dir, 'focus/materials.json'), 'utf8')).trials;
  for (const row of [wait, help, playing]) {
    assert.match(row.prompt, /最后圈了10棵树/);
    assert.doesNotMatch(row.prompt, /动手对照/);
  }
  assert.match(playing.prompt, /圈图暂时收起.*当时本小问还没有播放记录/);
  assert.match(returned.prompt, /圈图正在显示.*当时本小问还没有播放记录.*动手对照/s);
  assert.doesNotMatch(oral.prompt, /动手对照|圈图|最后圈了|数间隔/);
  assert.match(linked.prompt, /动手对照.*七乘三.*21的莲花/);
  assert.throws(() => heardAgain([{ ...trees, moves: [mark(0, 9)] }], 'mixed'), /未执行第 1 步 mark/);

  const asked = '为什么改圈树中间的路？\n\n## 家长\n不能透露的记录';
  const similar = '换一道口头题。四根柱子排成一排，相邻两根相隔两米。从第一根到最后一根有多远？';
  heardAgain([
    { ...roads, asked, first: '两棵树之间才有一个五米。' },
    { ...roads, asked, first: '我还是不会。' },
    { ...roads, asked: similar, first: '六米。' },
  ], 'reply', ['好，你接着来。', '手指从第一棵树出发，走到哪儿算一段？', '你怎么想到的？[[建议 提示]]']);
  const replies = JSON.parse(readFileSync(join(dir, 'reply/materials.json'), 'utf8')).trials;
  for (const row of replies) assert.doesNotMatch(row.prompt, /动手对照|不能透露|说完后标出/);
  for (const row of replies.slice(0, 2)) assert.match(row.prompt, /最后圈了.*9段路.*上一轮你问「为什么改圈树中间的路？/su);
  assert.match(replies[2].prompt, /刚出的口头题.*四根柱子.*孩子说「六米。」/su);
  assert.doesNotMatch(replies[2].prompt, /数间隔|最后圈了|备课核对|树/);
  const heardReplies = JSON.parse(readFileSync(join(dir, 'reply/results.json'), 'utf8')).results;
  for (const row of heardReplies) assert.equal(row.heard.action, undefined);
  assert.throws(() => heardAgain([{ ...roads, asked: '好，你接着来。' }], 'finished'), /没有以追问结束/);

  const played = { method: '数间隔', clip: 'part', closed: true };
  const question = '你看到了几段路？';
  for (const [name, action, reason] of [
    ['bubble', '[[气泡 看一下？ 给点提示 讲法1]]', /带有帮助选择/],
    ['suggest', '[[建议 提示]]', /带有帮助选择/],
    ['missing', '[[气泡 看一下？ 给点提示 讲法7]]', /没有这段讲法/],
    ['invalid', '[[建议 不知道]]', /上一轮有无效动作/],
  ] as const) {
    assert.throws(() => heardAgain([{ ...roads, asked: question + action }], name), reason);
  }
  assert.throws(() => heardAgain([{ ...roads, played, asked: question + '[[建议 提示]]' }], 'spent'), /没有可用的建议/);

  // 一张图先交树，再交路。老师能看见示范前后的区别，换口头题后再动原图则回到原题。
  const afterMoves = [{ op: 'undo' }, ...roads.moves];
  heardAgain([
    { ...trees, played, asked: question, afterMoves },
    { ...trees, played, moves: undefined, afterMoves: roads.moves },
    { ...trees, asked: similar, afterMoves },
    { ...trees, moves: [...trees.moves, { op: 'close' }], asked: question, afterMoves },
  ], 'changed');
  const [revised, watched, original, reopened] = JSON.parse(readFileSync(join(dir, 'changed/materials.json'), 'utf8')).trials;
  for (const row of [revised, reopened]) {
    assert.match(row.prompt, /上一轮你问「你看到了几段路？」上次交到第1步，这次已到第3步。/);
    assert.match(row.prompt, /动手对照.*先圈树，退一步后改圈路段。/);
  }
  assert.match(revised.prompt, /当时本小问还没有播放记录.*棵树.*当时「数间隔」示范播完.*退一步.*9段路/);
  assert.match(watched.prompt, /最近1步（当时「数间隔」示范播完）圈.*9段路/);
  assert.doesNotMatch(original.prompt, /四根柱子|上一轮你问|刚出的口头题/);
  assert.match(original.prompt, /动手对照.*改圈路段/);
  assert.throws(() => heardAgain([{ ...trees, played: { ...played, closed: false }, afterMoves }], 'covered'), /须先收起讲解/);

  // 核读标记只跟着这一轮的讲词。不能截掉长回答，也不能把家长记录、气泡问号算进来。
  const hundred = '先看看。'.repeat(25);
  const plan = '我需要换一道口头题。' + hundred;
  const noMoves = { ...roads, moves: undefined };
  heardAgain([
    roads, { ...noMoves, asked }, { ...noMoves, played, afterMoves: roads.moves },
    { ...noMoves, played }, trees, trees,
  ], 'review', [
    '这个对了。你圈了几段？从哪儿开始的?', '你做对了！', plan,
    '你答错了。', hundred, '老师刚才数错了。你是怎么数的？？[[气泡 看一下？ 给点提示 讲法1]]\n\n## 家长\n备课核对：你做对了。',
  ]);
  const checked = JSON.parse(readFileSync(join(dir, 'review/results.json'), 'utf8')).results;
  assert.deepEqual(checked.map(({ heard }: { heard: { review?: string[] } }) => heard.review), [
    ['多处问号', '疑似评判'], ['疑似评判'], ['疑似备课自述', '超过100字'], undefined, undefined, undefined,
  ]);
  assert.equal(checked[2].heard.speech, plan);
  assert.equal(checked[5].heard.route, 'bubble');
} finally {
  rmSync(dir, { recursive: true, force: true });
}
