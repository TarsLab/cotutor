/**
 * node scripts/probe-book-illustrations.mjs <整册.zones.json>
 * 把每一道原图题另编一题，同页共存。只改临时稿和生成的索引，验证新版课页、跟学和批改。
 * 只验题型和作答数据，不把虚拟页拿去裁原书。裁图和手势另用实书探针。
 */
import assert from 'node:assert/strict';
import { cp, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { activityIndexText, withActivityIndex } from './_book-activity-data.ts';
import { activityIndex } from '../src/memory/textbook-activity-index.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { changeDiagram, diagramSamples } from '../tests/_book-illustration-diagrams.ts';
import { walkZones } from '../src/schema/zones.ts';

// 静态渲染不挂载 DOM，只核对答卷内容。指尖落点和换屏由浏览器探针核对。
process.env.NODE_ENV = 'production';
const file = process.argv[2];
if (!file) throw Error('需要第 38 版或以后的整册讲稿包');
const { content } = parseZonePack(await readFile(file, 'utf8'));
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
    if (entry.kind === 'grid') entry.cues = Array.from({ length: [13, 4, 5][j] }, (_, k) => cue(k));
    else for (const [k, f] of entry.frames.entries()) {
      f.speech = cue(k);
      if (f.caption) f.caption = cue(k);
      if (f.demo) f.demo = ['2 × 5 = 10（颗）', '一共有 10 颗草莓。'];
    }
  }
  return { copy, answers };
});

const { rows } = activityIndex(content);
await withActivityIndex(activityIndexText(rows), async (local, root) => {
  const { checkBookActivities } = await local('runtime/journal/book-guide-check');
  const { squareRule } = await local('runtime/journal/book-grade-rules');
  const { followFrames, followPage } = await local('schema/book-follow');
  const { pageCues } = await local('schema/book-grid-voice');
  const { nextGuideStart } = await local('schema/book-guide-roll');
  const { pageParts, dependsOnRow } = await local('schema/book-squares');
  const { illustrationNotes } = await local('schema/book-illustration');
  const checked = checkBookActivities(content);
  assert.deepEqual(checked.rows, rows);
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
  // 舞台也用刚生成的索引打包，和上面的家庭服务共用同一份换题数据。
  const bundle = join(root, 'papers.mjs');
  const entry = join(root, 'scripts/_book-illustration-paper.mjs');
  await cp(new URL('./_book-illustration-paper.mjs', import.meta.url), entry);
  await build({ entryPoints: [entry], outfile: bundle,
    loader: { '.css': 'empty' }, jsx: 'automatic', bundle: true, packages: 'external', platform: 'node', format: 'esm' });
  const { checkPapers } = await import(pathToFileURL(bundle).href);
  checkPapers([...copies, ...varied].map(({ copy }) => copy));
  console.log('另编 ' + copies.length + ' 题并渲染答卷，' + entries + ' 个跟学入口、' + positions + ' 个作答位置，' +
    '另换数 ' + varied.length + ' 题，整册 ' + rows.size + ' 题通过');
});
