/**
 * 逐题跟学契约。所有入口都用新分句验证，已有旧词的再比较回放，
 * 两代课页同时打开、同一题来回听时不会串用另一代的词。
 */
import assert from 'node:assert/strict';
import { BookFollowSchema, type BookExplanation } from '../src/schema/book-explanation.ts';
import { followFrames, followPage, followProblems, initialFollow } from '../src/schema/book-follow.ts';
import { pageCues } from '../src/schema/book-grid-voice.ts';
import { lessonDrawing, lessonFrames } from '../src/schema/book-lesson-steps.ts';
import { pageGuide } from '../src/schema/book-page-steps.ts';
import { drawingFollow } from './_book-layout.ts';
import { PAGE_STARTS } from '../src/schema/book-squares.ts';

function example(id: string, fresh = false) {
  const starts = PAGE_STARTS[id];
  const steps = Array.from({ length: starts.at(-1)! + 1 }, (_, i) => ({ say: '看看图。', ...(starts.includes(i) && { hit: '位置' + i }) }));
  const script: BookExplanation = { methods: [{ id: '原图', name: '看原图', steps }] };
  script.follow = BookFollowSchema.parse(fresh
    ? drawingFollow(id, starts.map(s => steps[s].hit!)) : initialFollow(id, script));
  return script;
}

for (const [id, starts] of Object.entries(PAGE_STARTS)) {
  const current = example(id, true);
  assert.deepEqual(followProblems(id, current), [], id);
  for (const [i, entry] of current.follow!.entries.entries()) {
    const s = starts[i];
    if (entry.kind === 'lesson') {
      const frames = followFrames(id, s, current.follow);
      for (const [j, f] of lessonDrawing(id, s)!.frames.entries()) {
        if (!f.actionFor) continue;
        const [x, y] = frames[j].action!.from;
        assert.ok(x >= 0 && x <= 800 && y >= 0 && y <= 340, id + ' 的示范没有落在教具内');
      }
      assert.deepEqual(frames.map(f => [f.title, f.caption, f.speech, f.demo, f.counts, f.ms]),
        entry.frames.map(f => [entry.title, f.caption, f.speech, f.demo, f.counts, f.ms]), id);
    } else if (entry.kind === 'page') {
      const page = followPage(id, s, current.follow)!;
      assert.deepEqual(page.frames.flatMap(f => 'speech' in f ? [f.speech] : []), entry.frames.map(f => f.speech), id);
    } else assert.deepEqual(pageCues(id, s, current.follow), entry.cues, id);
  }
  // 新增题号不必补写第 36 版讲词。
  if (current.follow!.entries[0].kind === 'lesson' && !lessonFrames(id, 0).length) continue;
  const script = example(id);
  assert.deepEqual(followProblems(id, script), [], id);
  for (const s of starts) {
    assert.deepEqual(pageCues(id, s, script.follow), pageCues(id, s), id);
    assert.deepEqual(followPage(id, s, script.follow), pageGuide(id, s), id);
    assert.equal(JSON.stringify(followFrames(id, s, script.follow)), JSON.stringify(lessonFrames(id, s)), id);
  }
}

// 老包的分句从同一个快照读取。临时改计数或示范不能改坏下次回看的旧稿。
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
assert.deepEqual(pageCues('98-2', 2, modified.follow), pageCues('98-2', 2));
assert.ok(!BookFollowSchema.safeParse({ ...modified.follow, teacher: {} }).success);
line.counts!.pop();
assert.match(followProblems('98-2', modified).join(), /计数/);
entry.frames.pop();
assert.match(followProblems('98-2', modified).join(), /帧数/);
modified.follow!.entries.reverse();
assert.match(followProblems('98-2', modified).join(), /触点/);

// 新稿损坏时，播放和审稿都停止使用这一入口，防止只替换文字后把动作错配给另一句。
const broken = example('98-2');
const damaged = broken.follow!.entries[0];
assert.ok(damaged.kind === 'lesson');
damaged.frames[0].gesture = 'drag';
assert.match(followProblems('98-2', broken).join(), /动作/);
assert.deepEqual(followFrames('98-2', 0, broken.follow), []);
const special = example('76-1.2');
const piano = special.follow!.entries[0];
assert.ok(piano.kind === 'page');
piano.frames[0].caption = '琴键图不接收板书字幕';
assert.match(followProblems('76-1.2', special).join(), /动作/);
assert.equal(followPage('76-1.2', 0, special.follow), undefined);
const grid = example('76-1.3');
const left = grid.follow!.entries[0];
assert.ok(left.kind === 'grid');
left.cues.pop();
assert.match(followProblems('76-1.3', grid).join(), /分句/);
