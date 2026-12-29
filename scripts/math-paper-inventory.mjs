/**
 * 数学迁移验收。node scripts/math-paper-inventory.mjs [--json] [制稿仓根目录]
 * 按册清单重建逐问数学题，逐行核对舞台的兼容判断与实际需要补齐的控件，不读原件、原笔或家庭配置。
 * 一张答卷可同时用多种能力。逐能力计数会重叠，按能力组合计数时每卷、每行各算一次。
 * 通用答卷也可以使用声明式控件。单列视图覆盖，不把它们混入需要从旧题面推断的控件。
 */
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { buildGuideUnit } from '../src/memory/textbook-guide-pack.ts';
import { mathRows } from '../src/schema/book-lesson-fields.ts';
import { GuideBookSchema } from '../src/schema/textbook-guides.ts';
import { walkZones } from '../src/schema/zones.ts';
import { ordinaryFields, needsLegacy } from '../src/ui/stage/legacy-math/paper-selection.ts';
import { answerViews } from '../src/ui/stage/legacy-math/features.ts';
import { instrumentPaper, instrumentRow, paperCapabilities } from '../src/ui/stage/legacy-math/paper-mode.ts';

const { positionals, values } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' } } });
assert.ok(positionals.length <= 1, '用法 node scripts/math-paper-inventory.mjs [--json] [制稿仓根目录]');
const root = resolve(positionals[0] ?? fileURLToPath(new URL('../../cotutor-textbook-guides/', import.meta.url)));
const books = join(root, 'books/小学/数学/人教版');
const unique = items => [...new Set(items)].sort();

function inspect(name, unit, { id, teacher }) {
  const plan = teacher?.activity;
  if (plan?.layout !== 'mathLesson' || !plan.groups.length) return;
  const rows = mathRows(plan.parts).map(part => {
    const ref = part.instrument ?? part.tool.ref;
    if (part.sheet) {
      assert.ok(part.sheet.id && !part.answer, name + id + ' 随书答卷不能依赖旧控件');
      const index = plan.parts.indexOf(part);
      assert.ok(plan.judges?.[index], name + id + ' 缺少教师判据');
      return {
        part: index + 1, tool: ref.id, fields: part.blanks.map(b => b.kind),
        sheet: part.sheet.id, answerViews: [part.sheet.id], capabilities: [], ordinary: true,
        ...(ref.modes.includes('paper') && { trial: ref.id, api: ref.api }),
      };
    }
    const capabilities = paperCapabilities(part).sort();
    assert.ok(!capabilities.length || needsLegacy(part), name + id + ' 旧控件未触发兼容判断');
    assert.equal(instrumentRow(part), !capabilities.length, name + id + ' 小问能力与入口不符');
    return {
      part: plan.parts.indexOf(part) + 1, tool: part.tool.kind, fields: part.blanks.map(b => b.kind),
      ordinary: ordinaryFields(part), capabilities, answerViews: answerViews(part),
      ...(ref?.modes.includes('paper') && { trial: ref.id, api: ref.api }),
    };
  });
  assert.equal(rows.length, plan.groups.length, name + id + ' 卷面行数与原格分组不符');
  assert.deepEqual(rows.map(r => r.fields.length), plan.groups.map(g => g.length), name + id + ' 卷面格数与原格分组不符');
  const older = plan.parts.filter(p => p.blanks.length && !p.sheet);
  const generic = !older.length || instrumentPaper(older);
  const mode = !older.length ? 'sheet' : !generic ? 'custom' : older.some(needsLegacy) ? 'legacy' : 'basic';
  const capabilities = unique(rows.flatMap(r => r.capabilities));
  assert.equal(generic, !capabilities.length, name + id + ' 整卷能力与入口不符');
  return { book: name, unit, zone: id, mode, capabilities, answerViews: unique(rows.flatMap(r => r.answerViews)), rows };
}

const papers = [], volumes = [];
for (const file of globSync('*/*/book.json', { cwd: books }).sort()) {
  const dir = dirname(join(books, file));
  const book = GuideBookSchema.parse(JSON.parse(readFileSync(join(books, file), 'utf8')));
  const seen = new Set(), here = [];
  for (const unit of book.units) {
    const { content } = await buildGuideUnit(join(dir, 'units', unit.id));
    assert.equal(content.source.sha256, book.source);
    for (const page of content.pages) walkZones(page.zones, q => {
      const paper = inspect(book.title, unit.id, q);
      if (!paper) return;
      assert.ok(!seen.has(q.id), book.title + ' 重复题号 ' + q.id);
      seen.add(q.id);
      here.push(paper);
    });
  }
  papers.push(...here);
  volumes.push({ book: book.title, revision: book.revision, ...summary(here) });
}
assert.ok(papers.length, '未找到数学逐问答卷，请核对制稿仓目录');

function summary(items) {
  const rows = items.flatMap(p => p.rows);
  const special = items.filter(p => p.capabilities.length);
  return {
    papers: items.length, generic: items.length - special.length, special: special.length,
    mixed: special.filter(p => p.rows.some(r => !r.capabilities.length)).length,
    sheet: items.filter(p => p.mode === 'sheet').length,
    sheetRows: rows.filter(r => r.sheet).length,
    basic: items.filter(p => p.mode === 'basic').length,
    legacy: items.filter(p => p.mode === 'legacy').length,
    custom: items.filter(p => p.mode === 'custom').length,
    rows: rows.length, genericRows: rows.filter(r => !r.capabilities.length).length,
    fields: rows.reduce((sum, r) => sum + r.fields.length, 0),
    answerPapers: items.filter(p => p.answerViews.length).length,
    answerRows: rows.filter(r => r.answerViews.length).length,
    specialFields: rows.filter(r => !r.ordinary).length,
    trialRows: rows.filter(r => r.trial).length, trials: unique(rows.flatMap(r => r.trial ? [r.trial] : [])).length,
  };
}

const rows = papers.flatMap(p => p.rows);
function coverage(keys) {
  const result = new Map();
  for (const [column, items] of [['papers', papers], ['rows', rows]]) {
    for (const item of items) for (const name of keys(item)) {
      if (!result.has(name)) result.set(name, { name, papers: 0, rows: 0 });
      result.get(name)[column]++;
    }
  }
  return [...result.values()].sort((a, b) => b.papers - a.papers || b.rows - a.rows || a.name.localeCompare(b.name));
}
const total = summary(papers);
const capabilities = coverage(item => item.capabilities);
const views = coverage(item => item.answerViews);
const combinations = coverage(item => [item.capabilities.join('+') || '通用']);
assert.equal(combinations.reduce((sum, x) => sum + x.papers, 0), total.papers);
assert.equal(combinations.reduce((sum, x) => sum + x.rows, 0), total.rows);

if (values.json) console.log(JSON.stringify({ total, volumes, capabilities, views, combinations, papers }, null, 2));
else {
  console.log('逐问数学答卷。sheet 只统计整卷使用随书脚本的题，sheetRows 按实际行计。');
  console.table([...volumes, { book: '合计', ...total }]);
  console.log('随书程序与旧声明式控件覆盖');
  console.table(views);
  console.log('需要从旧题面补齐的控件，可重叠');
  console.table(capabilities);
  console.log('整卷和单行各自的完整能力组合');
  console.table(combinations);
}
