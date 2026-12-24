/**
 * 把一道新口算放在有专用教具的第 76 页。从题稿编译、生成公开索引，一直走到家庭批改。
 * 在临时目录加载生成物，避免覆盖工作区索引，或把新题注册进另一册已经打开的课页。
 */
import assert from 'node:assert/strict';
import { cp, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { activityIndexText } from '../scripts/_book-activity-data.ts';
import { lessonInit, lessonPage, lessonStep } from '../src/board/lesson.ts';
import { activityIndex, checkedActivityIndex } from '../src/memory/textbook-activity-index.ts';
import { compileGuideUnit, guideAnchor } from '../src/memory/textbook-guide-pack.ts';
import { jsonDigest } from '../src/memory/textbook-pack.ts';
import { updateSheet } from '../src/runtime/journal/book-ink.ts';
import { bookPlan } from '../src/schema/book-activity.ts';
import { SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { BookPracticePositionSchema, type PackedPage, type ZonePage } from '../src/schema/index.ts';

const id = '76-1.6', method = '看符号', cell = '76-口算', hit = '38+7';
const sheet: PackedPage = {
  page: 81, printed: 76, kind: '正文', name: '76', base: 'b'.repeat(64),
  zones: [{ id, kind: 'problem', label: '算一算', box: [100, 200, 600, 400],
    regions: [{ id: cell, kind: 'write', label: '得数', box: [450, 260, 550, 340], cell: 'blank' }] }],
};
const content = { source: { sha256: SQUARES_SOURCE, bytes: 100, pages: 107 }, extractor: 1, revision: 37,
  layout: 'math', toc: [], lessons: [], pages: [sheet] };
const base = JSON.stringify({ v: 4, content, sha256: jsonDigest(content) });
const source = {
  page: sheet.page, zone: id, anchor: guideAnchor(sheet, sheet.zones[0]),
  activity: { layout: 'arithmetic', expressions: [hit], groups: [[cell]], fields: [[0]], sequence: [0],
    heading: '算一算', badge: '6' },
  feedback: { complete: '两步合起来算出来了。', retry: '再看看凑十后还要加几。' },
  prep: [{ method, goal: '凑十', when: '跨十困难', needs: '会分数', hint: '看个位', stop: '让孩子接着算' }],
  teaching: { intent: '会跨十相加', parts: [{ hit, focus: '把七分成二和五', facts: ['三十八再加二就是四十'],
    needs: '会凑十', difficulty: '记住剩下的五', misconception: '重复加二', evidence: '说出剩下的数',
    approaches: [{ name: '凑十', method, when: '卡住', check: '知道差几到四十', hint: '先加几', stop: '让孩子算' }] }] },
  explanation: {
    targets: { [hit]: [[120, 260, 430, 340]] },
    methods: [{ id: method, name: method, steps: [{ hit, hintSteps: 1, partSteps: 2, say: '先凑十。' }, { say: '再加五。', write: [{ at: cell, text: '45' }] }] }],
    follow: { v: 1, entries: [{ kind: 'lesson', hit, title: '三十八加七', frames: [
      { phase: 'ready', gesture: 'tap', caption: '看加号', speech: '哪一个是加号？', ms: 0 },
      { phase: 'count', gesture: 'swipe', caption: '先到四十', speech: '先从七里借出二。', ms: 340 },
      { phase: 'fill', caption: '再加五', speech: '四十再加五。', demo: ['38 + 7 = 45'], ms: 1660 },
    ] }] },
  },
};
const compile = (q: typeof source) => compileGuideUnit(base, [{ name: id + '.json', text: JSON.stringify(q) }]).content;
const bad = structuredClone(source);
bad.explanation.follow.entries[0].frames[1].gesture = 'tap';
assert.throws(() => compile(bad), /76-1.6.*第 2 帧/);
const built = compile(source);
assert.equal(bookPlan(id), undefined);
assert.throws(() => checkedActivityIndex(built, false), /互动配置与播放器不符/);
const text = activityIndexText(activityIndex(built, false).rows);
assert.doesNotMatch(text, /先到四十|重复加二|38 \+ 7 = 45|teacher|follow/);

const root = await mkdtemp(join(tmpdir(), 'cotutor-new-activity-'));
try {
  await cp(new URL('../src', import.meta.url), join(root, 'src'), { recursive: true });
  await symlink(new URL('../node_modules', import.meta.url), join(root, 'node_modules'), 'junction');
  await writeFile(join(root, 'src/schema/book-activity-data.ts'), text);
  const local = (path: string) => import(pathToFileURL(join(root, 'src', path + '.ts')).href);
  const { checkedActivityIndex: check }: typeof import('../src/memory/textbook-activity-index.ts') = await local('memory/textbook-activity-index');
  const { pageParts }: typeof import('../src/schema/book-squares.ts') = await local('schema/book-squares');
  const { followFrames }: typeof import('../src/schema/book-follow.ts') = await local('schema/book-follow');
  const { pageCues }: typeof import('../src/schema/book-grid-voice.ts') = await local('schema/book-grid-voice');
  const { squareContext }: typeof import('../src/runtime/context/book-teaching.ts') = await local('runtime/context/book-teaching');
  const { squareRule, gradeSquares }: typeof import('../src/runtime/journal/book-grid-grade.ts') = await local('runtime/journal/book-grid-grade');
  assert.equal(check(built, false).rows.size, 1);
  const [part] = pageParts(id), [key] = part.cells;
  assert.equal(key, '81.' + cell);
  const zones = built.pages as ZonePage[], script = zones[0].zones[0].explanation!.follow!;
  assert.deepEqual(followFrames(id, 0), []);
  const frames = followFrames(id, 0, script);
  assert.equal(frames[1].ms, 340);
  assert.ok(frames[1].picture.kind === 'arithmetic');
  assert.equal(frames[1].picture.clue, '38 + 2 = 40，40 + 5 = □');
  assert.deepEqual(pageCues(id, 0, script), source.explanation.follow.entries[0].frames.map(f => f.speech));
  const pos = BookPracticePositionSchema.parse({ base: '数学', revision: 'a'.repeat(16), key: part.key,
    square: { cell: key, phase: 'count', step: 1 } });
  const context = squareContext(pos, zones)!;
  assert.match(context.where, /先到四十.*先从七里借出二/);
  assert.match(context.teacher.join(''), /把七分成二和五/);
  const rule = squareRule(zones[0], id);
  assert.ok(rule);
  assert.equal(rule.answers.get(key), '45');
  assert.deepEqual(rule.feedback, source.feedback);
  const wrong = structuredClone(zones[0]);
  wrong.zones[0].explanation!.methods[0].steps[1].write![0].text = '47';
  assert.equal(squareRule(wrong, id), undefined, '题稿写错得数时不能拿示范作批改依据');
  const page = lessonPage(lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'book', id: '数学.pdf#81', src: '数学.pdf', title: '口算', layout: 'math', pages: [81],
    cut: 0, pick: false, notebook: { source: SQUARES_SOURCE, tops: [0] },
  } } }));
  assert.ok(page?.kind === 'book');
  const item = { cell: key, strokes: [[[10, 10], [50, 80]]] as [number, number][][] };
  await updateSheet(root, SQUARES_SOURCE, 81, s => { s.cells[key] = item.strokes; return true; });
  const result = await gradeSquares(root, page, '模拟', async () => ({ ok: true, text: '45', ms: 1 }), item, rule);
  assert.equal(result.medal, true);
  assert.equal(bookPlan(id), undefined);
} finally {
  await rm(root, { recursive: true, force: true });
}
