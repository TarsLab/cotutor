/**
 * 原图换题探针的浏览器入口。只接收公开课页和按摘要读取的随书程序。
 * 换题重开答卷时只保留写回的原笔，不能借用上一题的程序状态。
 */
import { createElement as h } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { bindBookActivities, bookPlan } from '../src/schema/book-activity.ts';
import { paperFieldIds } from '../src/schema/book-operations.ts';
import { pageGroups } from '../src/schema/book-squares.ts';
import { pageGrades } from '../src/ui/stage/book-square-grade.ts';
import { capturePaper } from '../src/ui/stage/book-hand-in.ts';
import { BookResources } from '../src/ui/stage/book-resources.tsx';
import { LessonPaper } from '../src/ui/stage/book-lesson-paper.tsx';
import { preloadMathPaper } from '../src/ui/stage/book-lesson-modules.ts';
import '../src/ui/stage/book-paper.css';

const mount = document.getElementById('book'), root = createRoot(mount);
const sy = Math.SQRT2;
const crop = document.createElement('canvas');
crop.width = 1000; crop.height = Math.round(crop.width * sy);
const written = window.written = {};
let grades, files, counter = 0;
window.install = async ({ activities, scripts }) => {
  if (bookPlan('76-1.2')) throw Error('舞台不能内置整册题面');
  await preloadMathPaper();
  files = scripts;
  const release = bindBookActivities(() => activities);
  grades = pageGrades('', Object.keys(activities).map(zone => ({ zone })), () => {}).snapshot();
  window.release = () => {
    root.unmount();
    release();
    if (bookPlan(Object.keys(activities)[0])) throw Error('课页仍绑定题面');
  };
};

window.showPaper = async zone => {
  const plan = bookPlan(zone);
  const groups = pageGroups(zone).map(row => row.map(name => plan.page + '.' + name));
  const cells = new Map(groups.flat().map(id => [id, { id, kind: 'blank', box: [20, 50, 70, 80] }]));
  const preview = async ({ id, known, mode, slot, start }) => {
    if (mode !== 'answer' || slot !== 'answer' || plan.paper.rows[start]?.sheet.id !== id) throw Error('未授权的脚本 ' + id);
    const file = files[id];
    return known === file.sha256 ? { bytes: file.bytes, sha256: known } : file;
  };
  const save = (id, strokes) => { written[id] = strokes; };
  window.sent = undefined;
  const grade = { ...grades[zone], async submitGroup(items, paper, work, oral) {
    window.sent = { items, fields: paper?.fields, work, oral };
    return { passed: [], medal: false, verdict: 'unavailable' };
  } };
  const view = h(LessonPaper, { zone, groups, cells, grade, crop, sy, browse: true, start: groups[0][0],
    written: { ...written }, save, onWrite() {}, onSubmit() {} });
  flushSync(() => root.render(h(BookResources, { key: ++counter, preview }, view)));
  const until = performance.now() + 5000;
  while (mount.querySelectorAll('[data-sheet-ready]').length !== plan.paper.rows.length) {
    if (performance.now() > until) throw Error(zone + ' 随书答卷未打开');
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  const panel = mount.querySelector('.bk-lesson-paper');
  const fields = capturePaper(panel, paperFieldIds(zone, groups)).fields;
  return {
    zone: panel.dataset.zone, title: panel.querySelector('.bk-lesson-heading span').textContent,
    badge: panel.querySelector('.bk-paper-number').textContent, text: panel.innerText,
    ids: fields.map(f => f.cell), keys: panel.querySelectorAll('[data-keyboard] rect').length,
    figures: [...panel.querySelectorAll('.bk-grid-marks')].map(svg => svg.querySelectorAll('rect').length),
    berries: [...panel.querySelectorAll('[data-plate]')].map(g => g.querySelectorAll('[data-berry]').length),
  };
};
