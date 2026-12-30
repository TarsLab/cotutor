/**
 * node scripts/audit-book-page-marks.mjs ../cotutor-textbook-guides
 * 只读盘点。用装订成品作基准，避免首屏与补卷同时少一列却相互印证。
 * 在内存里仅补回原页标记作对照。先完成全册统计，再检查投影和渲染差异。
 */
import assert from 'node:assert/strict';
import { globSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { isDeepStrictEqual as same } from 'node:util';
import { build } from 'esbuild';
import { bookCellsOf, bookSheets } from '../src/chalk/kit/book.ts';
import { bookGuideAreas } from '../src/chalk/kit/book-guide.ts';
import { checkedActivityIndex } from '../src/memory/textbook-activity-index.ts';
import { buildGuideUnit, combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { kidPracticeSummary } from '../src/runtime/journal/book-kid-summary.ts';
import { zonesKidPage } from '../src/schema/zones.ts';

// 舞台单独打包，使用自己的题目绑定，不改变家庭服务的异步请求上下文。
async function renderer() {
  const dir = mkdtempSync(join(tmpdir(), 'cotutor-page-audit-'));
  const outfile = join(dir, 'stage.cjs');
  try {
    await build({
      stdin: { resolveDir: import.meta.dirname, contents: `
        export { bindBookActivities } from '../src/schema/book-activity.ts';
        export { practicePage } from '../src/ui/stage/book-practice-questions.ts';
        export { PageMarks, joinEquations } from '../src/ui/stage/book-practice-page.tsx';
        export { createElement } from 'react';
        export { renderToStaticMarkup } from 'react-dom/server';
      ` },
      bundle: true, outfile, platform: 'node', jsx: 'automatic', loader: { '.css': 'empty' },
    });
    return createRequire(import.meta.url)(outfile);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const { bindBookActivities, practicePage, PageMarks, joinEquations, createElement, renderToStaticMarkup } = await renderer();
function inspect(plan, area, cells, marks) {
  const zone = area.id;
  const unbind = bindBookActivities(() => ({ [zone]: plan }));
  try {
    const questions = practicePage([area]);
    assert.equal(questions.length, 1, zone);
    // 原页有笔时才回显。连线选最后一个候选点，分割取竖直中线，无需标准答案。
    const ids = questions[0].groups.flat(), ink = {};
    for (const link of marks.links ?? []) ink[ids[link.index]] = [[[link.source, link.to.length - 1]]];
    if (marks.grid) for (const id of ids) ink[id] = [[[500, 0], [500, 1000]]];
    const props = { questions, ink, written: () => true, earned: () => false, mark: () => {} };
    return { html: renderToStaticMarkup(createElement(PageMarks, props)), cells: joinEquations(cells, [zone]) };
  } finally { unbind(); }
}

const files = globSync(join(process.argv[2] ?? '../cotutor-textbook-guides', 'books/小学/数学/人教版/*册/*/book.json'));
assert.ok(files.length, '没有找到数学题稿');
const wire = value => JSON.parse(JSON.stringify(value));
const rows = [];
for (const file of files.sort()) {
  const { units, source, title, revision } = JSON.parse(readFileSync(file));
  const packs = await Promise.all(units.map(u => buildGuideUnit(join(dirname(file), 'units', u.id))));
  const { content } = combineGuideUnits(packs, source, packs[0].content.extractor, revision);
  const { rows: plans } = checkedActivityIndex(content);
  const cold = wire(kidPracticeSummary(content.pages, source, true).activities);
  const full = wire(kidPracticeSummary(content.pages, source, false).activities);
  const row = { title, questions: plans.size, marked: 0, coldDiff: 0, fullDiff: 0,
    htmlDiff: 0, cellDiff: 0, either: 0, afterControl: 0 };
  for (const page of content.pages) {
    const visible = zonesKidPage(page);
    const size = [{ n: page.page, w: 1000, h: 1400 }];
    const cells = bookCellsOf(size, bookSheets(size), [visible]);
    for (const area of bookGuideAreas(visible, 0, 1.4)) {
      const id = area.id, plan = plans.get(id);
      assert.ok(plan && cold[id] && full[id], title + ' ' + id);
      const { marks } = plan;
      if (!marks) continue;
      row.marked++;
      if (!same(marks, cold[id].marks)) row.coldDiff++;
      if (!same(marks, full[id].marks)) row.fullDiff++;
      const expected = inspect(plan, area, cells, marks);
      const actual = inspect(cold[id], area, cells, marks);
      const control = inspect({ ...cold[id], marks }, area, cells, marks);
      if (expected.html !== actual.html) row.htmlDiff++;
      if (!same(expected.cells, actual.cells)) row.cellDiff++;
      if (!same(expected, actual)) row.either++;
      if (!same(expected, control)) row.afterControl++;
    }
  }
  assert.equal(row.marked, [...plans.values()].filter(plan => plan.marks).length, title);
  rows.push(row);
}
const total = Object.fromEntries(Object.keys(rows[0]).slice(1).map(k => [k, rows.reduce((n, r) => n + r[k], 0)]));
console.table([...rows, { title: '合计', ...total }]);
for (const row of rows) for (const key of ['coldDiff', 'fullDiff', 'either', 'afterControl'])
  assert.equal(row[key], 0, row.title + ' 原页存在差异 ' + key);
