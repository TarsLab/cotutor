/**
 * 二上整册的每个跟学入口按随书编排回放，动作、分句和计数要与该问一致。
 * 两代课页同时打开、同一题来回听时不会串用另一代的词。
 */
import assert from 'node:assert/strict';
import { BookFollowSchema } from '../src/schema/book-explanation.ts';
import { followFrames, followPage, followProblems } from '../src/schema/book-follow.ts';
import type { LessonEntry } from '../src/schema/book-stage-play.ts';
import { pageCues } from '../src/schema/book-voice-cues.ts';
import { PAGE_STARTS, lessonFrames } from './_book-current.ts';
import { example } from './_book-follow.ts';

const counts = { lesson: 0, page: 0, grid: 0 };
for (const [id, starts] of Object.entries(PAGE_STARTS)) {
  const script = example(id), follow = script.follow!;
  assert.deepEqual(followProblems(id, script), [], id);
  for (const [i, entry] of follow.entries.entries()) {
    const s = starts[i];
    counts[entry.kind]++;
    assert.ok(entry.stage, id);
    assert.deepEqual(followFrames(id, s), []);
    assert.equal(followPage(id, s), undefined);
    assert.deepEqual(pageCues(id, s), []);
    if (entry.kind === 'lesson') {
      const frames = followFrames(id, s, follow);
      assert.equal(frames.length, entry.frames.length, id);
      for (const [j, frame] of frames.entries()) {
        const line: LessonEntry['frames'][number] = entry.frames[j];
        const beat: NonNullable<LessonEntry['stage']>['beats'][number] = entry.stage.beats[j];
        assert.deepEqual([frame.step, frame.phase, frame.picture, frame.action], [beat.step, line.phase, entry.stage.picture, beat.action], id);
        assert.deepEqual([frame.title, frame.caption, frame.speech, frame.demo, frame.counts, frame.ms],
          [entry.title, line.caption, line.speech, line.demo, line.counts, beat.ms ?? line.ms], id);
        if (!line.gesture) continue;
        const [x, y] = frame.action!.from;
        assert.ok(x >= 0 && x <= 800 && y >= 0 && y <= 340, id + ' 的示范没有落在教具内');
      }
    } else if (entry.kind === 'page') {
      const page = followPage(id, s, follow)!;
      assert.deepEqual(page.frames.flatMap(f => 'speech' in f ? [f.speech] : []), entry.frames.map(f => f.speech), id);
    }
    const cues = entry.kind === 'grid' ? entry.cues : entry.frames.flatMap(line => [line.speech, ...line.counts ?? []]);
    assert.deepEqual(pageCues(id, s, follow), [...new Set(cues)], id);
  }
}
assert.deepEqual(counts, { lesson: 1512, page: 27, grid: 3 });

// 播放器临时改计数或示范不能影响下一次回放。
const baseline = lessonFrames('98-2', 0);
baseline[0].counts!.pop();
baseline.at(-1)!.demo![0] = '只在本次修改';
const restored = lessonFrames('98-2', 0);
assert.equal(restored[0].counts!.length, 6);
assert.notEqual(restored.at(-1)!.demo![0], '只在本次修改');

const original = example('98-2'), modified = structuredClone(original);
const entry = modified.follow!.entries[0];
assert.ok(entry.kind === 'lesson');
const line = entry.frames[0], text = '从左往右看第一排，数一辆记一辆。';
line.speech = text;
line.caption = '一边数，一边记';
assert.deepEqual(followProblems('98-2', modified), []);
assert.equal(pageCues('98-2', 0, modified.follow)[0], text);
assert.match(followFrames('98-2', 0, modified.follow)[0].summary, /一边数，一边记/);
assert.notEqual(pageCues('98-2', 0, original.follow)[0], text);
assert.deepEqual(pageCues('98-2', 2, modified.follow), pageCues('98-2', 2, original.follow));
assert.ok(!BookFollowSchema.safeParse({ ...modified.follow, teacher: {} }).success);
entry.frames.pop();
assert.deepEqual(followFrames('98-2', 0, modified.follow), []);
modified.follow!.entries.reverse();
assert.match(followProblems('98-2', modified).join(), /触点/);

const special = example('76-1.2');
const piano = special.follow!.entries[0];
assert.ok(piano.kind === 'page');
piano.frames[0].caption = '琴键图不接收板书字幕';
assert.equal(followPage('76-1.2', 0, special.follow), undefined);
