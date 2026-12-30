/**
 * node scripts/probe-book-paper-load.mjs ../cotutor-textbook-guides
 * 逐册编译真实题稿，通过模拟传输把首屏和按题数据交给舞台加载器。统计公开活动的 JSON 字节，
 * 不含底页、讲稿或网络压缩。签名和实际 HTTP 授权另由整册安装探针检查。
 */
import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { buildGuideUnit, combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { lessonActivities } from '../src/memory/textbook-activities.ts';
import { kidActivity, kidPracticeSummary, paperDetail } from '../src/runtime/journal/book-kid-summary.ts';
import { paperLoader } from '../src/ui/stage/book-paper-load.ts';

const files = globSync(join(process.argv[2] ?? '../cotutor-textbook-guides', 'books/小学/数学/人教版/*册/*/book.json'));
assert.ok(files.length);
const total = { questions: 0, sheets: 0, requests: 0, shared: 0, scratch: 0, full: 0, brief: 0 };
const size = value => Buffer.byteLength(JSON.stringify(value));
for (const file of files.sort()) {
  const { units, source, title, revision } = JSON.parse(readFileSync(file));
  const parts = await Promise.all(units.map(unit => buildGuideUnit(join(dirname(file), 'units', unit.id))));
  const { content } = combineGuideUnits(parts, source, parts[0].content.extractor, revision);
  const plans = lessonActivities(content.pages, source);
  const summary = kidPracticeSummary(content.pages, source, true);
  const cold = JSON.parse(JSON.stringify(summary.activities));
  const full = Object.fromEntries(Object.keys(cold).map(id => [id, kidActivity(plans[id])]));
  const bytes = size(full), brief = size(cold);
  // 首屏、完整响应和按题补齐都可能经过同一投影。直接用装订时的原页标记核对。
  for (const [id, plan] of Object.entries(plans)) {
    assert.deepEqual(cold[id].marks, plan.marks, title + id + ' 首屏');
    assert.deepEqual(full[id].marks, plan.marks, title + id + ' 完整课页');
  }
  const requests = new Set(), original = globalThis.fetch;
  const load = paperLoader(source, 'local', cold, () => true);
  const ids = Object.keys(cold);
  assert.ok(ids.length && brief < bytes);
  assert.doesNotMatch(JSON.stringify(cold), /"(?:teacher|grading|hints|judges|keys)":/);
  for (const plan of Object.values(cold)) {
    assert.equal(plan.paper, undefined);
    if (plan.layout === 'mathLesson') for (const part of plan.parts) {
      assert.deepEqual(part.sheet.params, {});
      if (part.sheet.reads?.some(r => r.zone)) total.shared++;
      if (part.sheet.scratch) total.scratch++;
    }
  }
  globalThis.fetch = async path => {
    const url = new URL(path, 'http://localhost');
    const { id, page, b, generation, key } = Object.fromEntries(url.searchParams);
    assert.equal(url.pathname, '/api/kid/textbook/paper');
    assert.equal(b, source);
    assert.equal(generation, 'local');
    assert.equal(cold[id].page, Number(page));
    assert.equal(key, cold[id].paperKey);
    assert.ok(!requests.has(id));
    requests.add(id);
    return Response.json(paperDetail(plans[id]));
  };
  try {
    for (const id of ids) {
      const plan = plans[id];
      const before = new Set(requests);
      const allowed = new Set([id]);
      if (plan.layout === 'mathLesson') for (const part of plan.parts)
        for (const ref of part.sheet.reads ?? []) if (ref.zone) allowed.add(ref.zone);
      await Promise.all([load(id, true), load(id, true)]);
      for (const ref of allowed) if (cold[ref].paperKey) before.add(ref);
      assert.deepEqual(requests, before, id);
      const { paperKey, paperIndex, ...loaded } = cold[id];
      assert.deepEqual(loaded.marks, plan.marks, title + id + ' 补卷后');
      assert.deepEqual(loaded, JSON.parse(JSON.stringify(full[id])), id);
      if (plan.groups.length) total.sheets++;
    }
  } finally { globalThis.fetch = original; }
  total.full += bytes;
  total.brief += brief;
  total.questions += ids.length;
  total.requests += requests.size;
  console.log(title, ids.length, requests.size, bytes, brief);
}
console.log(total);
