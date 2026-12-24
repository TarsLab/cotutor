/**
 * node scripts/probe-book-illustrations.mjs <整册.zones.json>
 * 把每一道原图题另编一题，同页共存。只改临时稿和生成的索引，验证新版课页、跟学和批改。
 * 只验题型和作答数据，不把虚拟页拿去裁原书。裁图和手势另用实书探针。
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { activityIndexText, withActivityIndex } from './_book-activity-data.ts';
import { activityIndex } from '../src/memory/textbook-activity-index.ts';
import { parseZonePack } from '../src/memory/textbook-pack.ts';
import { walkZones } from '../src/schema/zones.ts';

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
const copies = originals.map(({ page, q }, i) => {
  const names = new Map(q.teacher.activity.groups.flat().map((id, j) => [id, '练习' + i + '-空' + j]));
  const copy = JSON.parse(JSON.stringify(q), (_, value) => names.get(value) ?? value);
  copy.id = '复用-' + i + '.1';
  copy.teacher.activity.printed = target.printed;
  copy.teacher.activity.badge = String(i + 11);
  target.zones.push(copy);
  return { page, q, copy };
});

const { rows } = activityIndex(content);
await withActivityIndex(activityIndexText(rows), async local => {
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
  console.log('另编 ' + copies.length + ' 题，' + entries + ' 个跟学入口、' + positions + ' 个作答位置，整册 ' + rows.size + ' 题通过');
});
