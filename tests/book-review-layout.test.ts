/**
 * 复习课、单元练习、知识关联和整册复习都可在相同画面上换稿。用随书编排核对
 * 所有小问的动作、数词和示范位置，再检查新稿的改词不会带入原稿的老师摘要。
 */
import assert from 'node:assert/strict';
import { activities, guides } from './_book-current.ts';
import { connectionLayoutSteps } from '../src/schema/book-connections-steps.ts';
import { renderLayout } from '../src/schema/book-lesson-layout.ts';
import { stageFrames } from '../src/schema/book-stage-play.ts';
import { practiceLayoutSteps } from '../src/schema/book-practice-steps.ts';
import { reviewLayoutSteps } from '../src/schema/book-review-steps.ts';
import { studyLayoutSteps } from '../src/schema/book-study-steps.ts';

for (const [zone, plan] of Object.entries(activities)) {
  for (const i of plan.starts.keys()) {
    const layout = plan.layout === 'study' ? studyLayoutSteps(plan, i)
      : plan.layout === 'review' ? reviewLayoutSteps(plan, i)
      : plan.layout === 'connections' ? connectionLayoutSteps(plan, i)
      : plan.layout === 'practice' ? practiceLayoutSteps(plan, i) : undefined;
    if (!layout) break;
    const entry = structuredClone(guides[zone].entries[i]);
    assert.ok(entry.kind === 'lesson' && entry.stage);
    const reference = stageFrames(entry);
    assert.ok(reference.length, entry.hit);
    assert.deepEqual(renderLayout(layout, entry), reference, entry.hit);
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
    assert.deepEqual(stageFrames(entry), changed, entry.hit);
    assert.equal(changed.length, reference.length);
    for (const [step, frame] of changed.entries()) {
      assert.deepEqual(frame.action, reference[step].action);
      assert.deepEqual(frame.picture, reference[step].picture);
      assert.deepEqual(frame.counts, entry.frames[step].counts);
      assert.equal(frame.speech, '新讲词。');
      assert.equal(frame.summary, ['换一种讲法', '新字幕', ...entry.frames[step].demo ?? []].join('，') + (layout.frames[step].note ?? ''));
    }
  }
}
