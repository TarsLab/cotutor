/**
 * 原图换题探针给这份舞台入口传入公开题面。同步检查每种教具的题签、答句和手写区，
 * 避免服务端接受了新题，孩子端仍显示旧题或把笔迹写回原题。
 */
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup as render } from 'react-dom/server';
import { bindBookActivities, bookPlan } from '../src/schema/book-activity.ts';
import { illustrationInk, illustrationPlan } from '../src/schema/book-illustration.ts';
import { followFrames } from '../src/schema/book-follow.ts';
import { LessonIllustration } from '../src/ui/stage/book-lesson-picture.tsx';
import { pageGrades } from '../src/ui/stage/book-square-grade.ts';
import { LessonPaper } from '../src/ui/stage/book-lesson-paper.tsx';
import { PianoPad } from '../src/ui/stage/piano-paper.tsx';

export function checkPapers(questions, activities) {
  assert.equal(bookPlan('76-1.2'), undefined, '舞台不能内置整册题面');
  const release = bindBookActivities(() => activities);
  try { renderPapers(questions); } finally { release(); }
  assert.equal(bookPlan(questions[0].id), undefined);
}

function renderPapers(questions) {
  const grades = pageGrades('', questions.map(q => ({ zone: q.id })), () => {}).snapshot();
  for (const q of questions) {
    const zone = q.id, plan = illustrationPlan(zone);
    const groups = plan.groups.map(row => row.map(name => plan.page + '.' + name));
    const cells = new Map(groups.flat().map(id => [id, { id, kind: 'blank', box: [20, 50, 70, 80] }]));
    const props = { zone, groups, cells, grade: grades[zone], sy: 1, browse: true, start: groups[0][0] };
    const html = render(createElement(plan.task === 'keys' ? PianoPad : LessonPaper, props));
    assert.ok(html.includes('data-zone="' + zone + '"') && html.includes('data-illustration="' + plan.task + '"'), zone);
    assert.ok(html.includes(render(plan.heading)) && html.includes('>' + plan.badge + '<'), zone);
    assert.doesNotMatch(html, /NaN|undefined/, zone);
    if (plan.task === 'keys') {
      const keyboard = html.match(/<svg class="bk-page-piano".*?<\/svg>/s)?.[0];
      assert.equal(keyboard?.match(/<rect /g)?.length, plan.diagram.octaves * 12, zone);
    }
    if (plan.task === 'grid') {
      const { rows, cols, side } = plan.diagram;
      const figures = html.match(/<svg class="bk-grid-marks".*?<\/svg>/gs) ?? [];
      assert.deepEqual(figures.map(svg => svg.match(/<rect /g)?.length), [rows * cols, rows * cols, side * side], zone);
    }
    if (plan.task === 'cake') {
      const frame = followFrames(zone, plan.starts[0], q.explanation.follow).at(-1);
      const picture = render(createElement(LessonIllustration, { frame, preview: null, finished: true }));
      const { groups, berries, slices } = plan.diagram;
      assert.ok(picture.includes('>' + berries + ' 颗<'), zone);
      assert.equal(picture.match(/class="bk-cake"/g)?.length, groups, zone);
      assert.equal(picture.match(/class="bk-cake-cut"/g)?.length, groups * slices, zone);
      assert.equal(picture.match(/class="bk-cake-berry"/g)?.length, groups * berries, zone);
    }
    if (plan.statements) for (const word of plan.statements.flat()) assert.ok(html.includes(render(word)), zone);
    const { marks, work, question } = illustrationInk(zone);
    const ink = plan.task === 'grid' ? marks : plan.task === 'keys' ? [...marks, work] : plan.task === 'cake' ? [question] : [];
    for (const cell of [...groups.flat(), ...ink]) assert.ok(html.includes('data-cell="' + cell + '"'), cell);
  }
}
