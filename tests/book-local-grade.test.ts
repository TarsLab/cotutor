/**
 * 用临时家庭同一张数学答卷上的选择和手写，验证未配百炼、进门后才配好、下次手动核对。
 * 判据取自合成题稿，走真实课页、原笔接口和服务端核对，不下发参考答案。
 */
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { installMathPractice, judge, zone } from './_book-teaching-tool.ts';
import { testSheet } from './_book-answer-sheet.ts';
import { lessonPage } from '../src/board/lesson.ts';
import { withBookActivities, lessonActivities } from '../src/memory/textbook-activities.ts';
import { readSheet } from '../src/runtime/journal/book-ink.ts';
import { mathPractice, squareRule } from '../src/runtime/journal/book-grid-grade.ts';
import { withSheetPreview } from '../src/runtime/journal/book-sheet-grade.ts';
import type { Lesson, SquareSubmission, ZonePage } from '../src/schema/index.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-local-grade-'));
process.env.HOME = process.env.USERPROFILE = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const tutor = 'math-tutor', now = new Date(2026, 11, 31, 9), date = '2026-12-31', file = '数学二年级上册.pdf';
try {
  const { root } = await initWorkspace({ slug: 'local-grade', grade: 2, dir: join(home, 'ws'), now });
  const ws = loadWorkspace(root);
  ws.config.tutors[tutor].book = file;
  const opts = { env: { HOME: home }, now: () => now };
  let ctx = createContext(ws, opts);
  assert.equal(ctx.runner.canLook(), false);
  const { sheets, source } = await installMathPractice(ws, file, now);
  const via = { button: 'textbook', book: file };
  const entered = await route('POST', '/api/kid/enter?tutor=' + tutor, ctx, { via });
  assert.equal(entered.status, 200, JSON.stringify(entered.json));
  const { thread } = entered.json as { thread: string };
  const query = new URLSearchParams({ tutor, date, thread });
  const lesson = await route('GET', '/api/kid/lesson?' + query, ctx);
  const p = lessonPage((lesson.json as { lesson: Lesson }).lesson);
  assert.ok(p?.kind === 'book' && p.notebook?.source === source);
  assert.deepEqual(p.pages, [7]);
  const lines = await route('GET', '/api/kid/textbook/lines?' + new URLSearchParams({ b: file, p: '7-7', e: p.entry! }), ctx);
  const { revision } = lines.json as { revision: string };
  assert.doesNotMatch(JSON.stringify(lines.json), /"teacher"|"keys"|"judges"|shape-check|说说你的发现/);
  const target = '/api/kid/textbook/grid-grade?' + new URLSearchParams({ tutor, date, thread, base: p.id, revision });
  const items: SquareSubmission[] = [
    { cell: '7.选项', strokes: [[[2, 0]]] },
    { cell: '7.边数', strokes: [[[80, 15], [80, 200]]] },
  ];
  const save = async (item: SquareSubmission) => {
    const response = await route('POST', '/api/kid/textbook/board?' + query, ctx, {
      base: p.id, thread, k: 'cell', id: item.cell, strokes: item.strokes,
    });
    assert.deepEqual(response.json, { saved: true });
  };
  const plans = lessonActivities(sheets, source);
  const paper = withBookActivities(plans, () => testSheet(squareRule(sheets[0], zone)!, items), source);
  const body = { submissions: items, paper: { fields: paper.fields, image: 'data:image/jpeg;base64,' + paper.image.data.toString('base64') } };
  const check = async (local = false) => {
    const result = await withSheetPreview(root, () => judge, () => route('POST', target + '&zone=' + zone + (local ? '&local=1' : ''), ctx, body));
    assert.equal(result.status, 200, JSON.stringify(result.json));
    return result.json;
  };
  const progress = async (checked: number, pending: number) => {
    const parent = await route('GET', '/api/parent/books/practice?' + new URLSearchParams({ file }), ctx);
    assert.equal(parent.status, 200);
    assert.equal(parent.cacheControl, 'no-store');
    const { rows } = parent.json as { rows: { page: number; zone: string; practiced: number; checked: number; pending: number }[] };
    assert.deepEqual(rows.map(r => [r.page, r.zone, r.practiced, r.checked, r.pending]), [[7, zone, 2, checked, pending]]);
    assert.doesNotMatch(JSON.stringify(rows), /"keys"|judges|shape-check|proof|accepted|cells|teacher|乙|边长不变/);
    const stored = await readSheet(root, source, 7);
    const read = (sheet: ZonePage) => withBookActivities(plans, () => mathPractice(sheet, stored), source);
    assert.deepEqual(read(sheets[0]), [{ zone, practiced: 2, checked, pending }]);
    const changed = structuredClone(sheets[0]), activity = changed.zones[0].teacher!.activity!;
    assert.equal(activity.layout, 'mathLesson');
    if (activity.layout === 'mathLesson') activity.judges![1]!.sha256 = 'b'.repeat(64);
    assert.deepEqual(read(changed), [{ zone, practiced: 2, checked: 0, pending: 0 }], '判据换版仅保留练过');
  };
  await save(items[0]);
  assert.deepEqual(await check(), { passed: [], medal: false, verdict: 'pending' }, '未保存的格不能报已存');
  await save(items[1]);
  await progress(0, 0);
  const saved = { passed: ['7.选项'], saved: ['7.边数'], medal: false };
  assert.deepEqual(await check(), { ...saved, verdict: 'saved' });
  await progress(1, 1);
  ctx = createContext(ws, opts);
  assert.deepEqual((await route('GET', target + '&all=1', ctx)).json, { [zone]: saved }, '重启后只恢复已核对和留存位置');
  const ink = await route('GET', '/api/kid/textbook/ink?' + new URLSearchParams({ b: file, e: p.entry!, p: '7-7', source }), ctx);
  assert.doesNotMatch(JSON.stringify(ink.json), /"review"|"proof"|"accepted"|"keys"/);
  let calls = 0;
  ctx = createContext(ws, { ...opts, look: async () => { calls++; return { ok: true, text: '4', ms: 1 }; } });
  assert.deepEqual(await check(true), { ...saved, verdict: 'saved' });
  assert.equal(calls, 0);
  assert.deepEqual((await route('GET', target + '&all=1', ctx)).json, { [zone]: { passed: saved.passed, medal: false } });
  const full = await check() as { medal: boolean };
  assert.equal(full.medal, true);
  assert.equal(calls, 1);
  await progress(2, 0);
  items[0].strokes = [[[1, 0]]];
  await save(items[0]);
  await progress(1, 0);
  const wrong = await check(true) as { verdict: string; medal: boolean };
  assert.equal(wrong.verdict, 'retry');
  assert.equal(wrong.medal, false);
  assert.deepEqual((await route('GET', target + '&all=1&local=1', ctx)).json,
    { [zone]: { passed: ['7.边数'], saved: ['7.选项'], medal: false } }, '重进后改了再交，已核对与已通过分别统计');
  await progress(2, 0);
  assert.equal(calls, 1);
} finally {
  await rm(home, { recursive: true, force: true });
}
