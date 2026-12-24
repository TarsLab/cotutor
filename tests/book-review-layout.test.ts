/**
 * 复习课、单元练习、知识关联和整册复习都可在相同画面上换稿。用旧课包的帧核对
 * 所有小问的动作、数词和示范位置，再检查新稿的改词不会带入旧版的老师摘要。
 */
import assert from 'node:assert/strict';
import { activities } from '../src/schema/book-activity-data.ts';
import { connectionLayoutSteps } from '../src/schema/book-connections-steps.ts';
import { renderLayout, type LessonEntry } from '../src/schema/book-lesson-layout.ts';
import { lessonFrames } from '../src/schema/book-lesson-steps.ts';
import { practiceLayoutSteps } from '../src/schema/book-practice-steps.ts';
import { reviewLayoutSteps } from '../src/schema/book-review-steps.ts';
import { studyLayoutSteps } from '../src/schema/book-study-steps.ts';

for (const [zone, plan] of Object.entries(activities)) {
  for (const [i, start] of plan.starts.entries()) {
    const layout = plan.layout === 'study' ? studyLayoutSteps(plan, i)
      : plan.layout === 'review' ? reviewLayoutSteps(plan, i)
      : plan.layout === 'connections' ? connectionLayoutSteps(plan, i)
      : plan.layout === 'practice' ? practiceLayoutSteps(plan, i) : undefined;
    if (!layout) break;
    const old = lessonFrames(zone, start);
    const entry: LessonEntry = {
      kind: 'lesson', hit: zone + '-' + i, title: old[0].title,
      frames: old.map(({ phase, action, caption, speech, counts, demo, ms }) =>
        ({ phase, gesture: action?.gesture, caption, speech, counts, demo, ms })),
    };
    assert.deepEqual(renderLayout(layout, entry), old, entry.hit);
    for (const frame of layout.frames) {
      assert.ok(!('speech' in frame) && !('caption' in frame), entry.hit);
    }

    // 单角小表可用另一组行列解释相同的预印数。单换讲词时保留这组示范。
    if (plan.layout === 'connections' && plan.task === 'products' && i === 13) {
      const other = structuredClone(entry);
      other.frames.at(-1)!.demo = ['48　56', '54　63'];
      const { picture } = renderLayout(layout, other)[0];
      assert.ok(picture.kind === 'connections' && picture.task === 'products');
      assert.deepEqual(picture.corner, [8, 6]);
    }
    entry.title = '换一种讲法';
    for (const frame of entry.frames) {
      frame.caption = '新字幕';
      frame.speech = '新讲词。';
      frame.counts = frame.counts?.map((_, j) => '计数' + j);
      if (!layout.pictureFor) frame.demo = frame.demo?.map((_, j) => '写法' + j);
    }
    const changed = renderLayout(layout, entry);
    assert.equal(changed.length, old.length);
    for (const [step, frame] of changed.entries()) {
      assert.deepEqual(frame.action, old[step].action);
      assert.deepEqual(frame.picture, old[step].picture);
      assert.deepEqual(frame.counts, entry.frames[step].counts);
      assert.equal(frame.speech, '新讲词。');
      assert.equal(frame.summary, ['换一种讲法', '新字幕', ...entry.frames[step].demo ?? []].join('，') + (layout.frames[step].note ?? ''));
    }
  }
}
