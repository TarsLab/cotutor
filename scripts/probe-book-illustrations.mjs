/**
 * node scripts/probe-book-illustrations.mjs <整册.zones.json>
 * 把每一道原图题另编一题，同页共存。只改临时题稿，验证同一版舞台、跟学和批改。
 * 只验题型和作答数据，不把虚拟页拿去裁原书。裁图和手势另用实书探针。
 */
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { withBookActivities } from '../src/memory/textbook-activities.ts';
import { checkBookActivities, checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { practiceSummary, squareRule } from '../src/runtime/journal/book-grade-rules.ts';
import { followFrames, followPage } from '../src/schema/book-follow.ts';
import { pageCues } from '../src/schema/book-voice-cues.ts';
import { nextGuideStart } from '../src/schema/book-guide-roll.ts';
import { dependsOnRow } from '../src/schema/book-row-check.ts';
import { seriesTool } from '../src/schema/book-grid-series.ts';
import { TEACHING_TOOL_MIN_VERSION } from '../src/schema/book-teaching-tool.ts';
import { pageParts } from '../src/schema/book-squares.ts';
import { illustrationNotes } from '../src/schema/book-illustration.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { changeDiagram, diagramSamples } from '../tests/_book-illustration-diagrams.ts';
import { walkZones } from '../src/schema/zones.ts';

// 静态渲染不挂载 DOM，只核对答卷内容。指尖落点和换屏由浏览器探针核对。
process.env.NODE_ENV = 'production';
const file = process.argv[2];
if (!file) throw Error('需要绑定教具的二上整册讲稿包');
const pack = parseZonePack(await readFile(file, 'utf8'));
const { content } = pack;
const originals = [];
for (const page of content.pages) walkZones(page.zones, q => {
  if (q.teacher?.activity?.layout === 'illustration') originals.push({ page, q });
});
assert.ok(originals.length, '缺少原图题');
const target = content.pages.find(p => p.printed && !originals.some(({ page }) => page === p));
assert.ok(target, '找不到另一张正文页');
function duplicate({ page, q }, i) {
  const names = new Map(q.teacher.activity.groups.flat().map((id, j) => [id, '练习' + i + '-空' + j]));
  const copy = JSON.parse(JSON.stringify(q), (_, value) => names.get(value) ?? value);
  copy.id = '复用-' + i + '.1';
  copy.teacher.activity.printed = target.printed;
  copy.teacher.activity.badge = String(i + 11);
  copy.teacher.activity.heading = '新练习第' + (i + 1) + '题';
  target.zones.push(copy);
  return { page, q, copy };
}
const copies = originals.map(duplicate);

// 合成三图与换数题使用相同的 3 行 6 列和 4 阶阶梯。配套动作、算式与揭晓值必须随题更新。
function gridSample(entry, mode) {
  const tool = seriesTool(mode, { rows: 3, cols: 6, side: 4 });
  const move = (step, row, lit, gesture, from, to, left, right, top, bottom) =>
    ({ step, row, lit, action: { gesture, from, ...(to && { to }) }, areas: [{ left, right, top, bottom }] });
  const motions = mode === 'rows' ? tool.rows.flatMap(([, cols], n) =>
    Array.from({ length: cols }, (_, i) => move('swipe', n + 1, i, 'swipe', [i * 100 + 20, n * 100 + 50],
      [580, n * 100 + 50], 0, cols, n, n + 1))) : mode === 'slide'
    ? [move('slide', 1, 0, 'drag', [550, 150], [650, 150], 0, 7, 1, 2)]
    : [move('turn', 1, 0, 'tap', [150, 350], null, 0, 3, 3, 4), move('move', 1, 0, 'drag', [150, 250], [550, 150], 0, 3, 2, 3)];
  const review = entry.stage.review.filter(r => r.progress.row !== 4).map(({ progress, ms }, i) => ({
    progress, ms, speech: entry.cues[i], expression: progress.row ? Array(progress.row).fill(6).join(' + ') :
      mode === 'stair' ? '4 × 4 =' : '6 × 3 =',
    ...(['result', 'fill'].includes(progress.phase) && { result: mode === 'stair' ? 16 : 18 }),
  }));
  return { tool, motions, review };
}

// 另加三道不同数量、不同跟学稿的题。和原题共用服务进程，不能从原题借讲词和答案。
const varied = diagramSamples.map((zone, i) => {
  const item = originals.find(({ q }) => q.id === zone);
  assert.ok(item, '缺少换数用的样题 ' + zone);
  const { copy } = duplicate(item, copies.length + i);
  const { activity } = copy.teacher, { explanation } = copy;
  const answers = changeDiagram(activity, explanation);
  for (const step of explanation.methods[0].steps) {
    for (const w of step.write ?? []) w.text = answers[activity.groups[0].indexOf(w.at)];
  }
  for (const [j, entry] of explanation.follow.entries.entries()) {
    const cue = k => '新图第' + (j + 1) + '问第' + (k + 1) + '句';
    if (entry.kind === 'grid') {
      entry.cues = Array.from({ length: [13, 4, 5][j] }, (_, k) => cue(k));
      entry.stage = gridSample(entry, entry.stage.tool.mode);
      continue;
    }
    if (activity.task === 'keys') entry.stage.picture.octaves = 4;
    if (activity.task === 'cake') Object.assign(entry.stage.picture, { groups: 5, berries: 2, slices: 8 });
    for (const [k, f] of entry.frames.entries()) {
      f.speech = cue(k);
      if (f.caption) f.caption = cue(k);
      if (f.demo) f.demo = ['2 × 5 = 10（颗）', '一共有 10 颗草莓。'];
    }
  }
  return { copy, answers };
});

const { rows } = checkBookActivities(content);
assert.equal(checkGuideRelease(pack), TEACHING_TOOL_MIN_VERSION);
assert.throws(() => checkGuideRelease(pack, '0.6.16'), /播放器版本/);
withBookActivities(Object.fromEntries(rows), () => {
  let entries = 0, positions = 0;
  for (const { page, q, copy } of copies) {
    const id = copy.id, source = q.id, script = copy.explanation.follow;
    const rule = squareRule(target, id), before = squareRule(page, source);
    assert.deepEqual([...rule.answers.values()], [...before.answers.values()], id);
    assert.deepEqual([...rule.answers.keys()], copy.teacher.activity.groups.flat().map(cell => target.page + '.' + cell), id);
    positions += rule.answers.size;
    assert.equal(dependsOnRow(id), dependsOnRow(source), id);
    const old = illustrationNotes(source, rows.get(source));
    for (const cell of illustrationNotes(id, rows.get(id))) assert.ok(!old.includes(cell), cell);
    const parts = pageParts(id);
    assert.equal(parts.length, pageParts(source).length);
    for (const { start } of parts) {
      assert.deepEqual(pageCues(id, start), [], id + ' 不应借用旧版讲词');
      for (const fn of [followFrames, followPage, pageCues])
        assert.deepEqual(fn(id, start, script), fn(source, start, q.explanation.follow), id + '/' + start + ' ' + fn.name);
      assert.equal(nextGuideStart(id, start), nextGuideStart(source, start), id);
      entries++;
    }
  }
  for (const { copy, answers } of varied) {
    const id = copy.id;
    assert.deepEqual([...squareRule(target, id).answers.values()], answers, id);
    for (const { start } of pageParts(id)) {
      assert.deepEqual(pageCues(id, start), []);
      const cues = pageCues(id, start, copy.explanation.follow);
      assert.ok(cues.length && cues.every(text => text.startsWith('新图')), id);
    }
  }
  console.log('另编 ' + copies.length + ' 题，' + entries + ' 个跟学入口、' + positions + ' 个作答位置，' +
    '另换数 ' + varied.length + ' 题，整册 ' + rows.size + ' 题通过');
});

// 与真舞台一样不带题面快照，只给渲染器传课页接口能拿到的公开参数。
const root = await mkdtemp(join(tmpdir(), 'cotutor-papers-'));
try {
  const bundle = join(root, 'papers.mjs');
  await symlink(new URL('../node_modules', import.meta.url), join(root, 'node_modules'), 'junction');
  await build({ entryPoints: [fileURLToPath(new URL('./_book-illustration-paper.mjs', import.meta.url))],
    outfile: bundle, define: { __COTUTOR_STAGE__: 'true' }, loader: { '.css': 'empty' },
    jsx: 'automatic', bundle: true, packages: 'external', platform: 'node', format: 'esm' });
  const { checkPapers } = await import(pathToFileURL(bundle).href);
  const questions = [...copies, ...varied].map(({ copy }) => copy);
  const { activities } = practiceSummary([target]);
  checkPapers(questions, JSON.parse(JSON.stringify(activities)));
  console.log('同一版舞台按课页参数渲染 ' + questions.length + ' 道新题通过');
} finally {
  await rm(root, { recursive: true, force: true });
}
