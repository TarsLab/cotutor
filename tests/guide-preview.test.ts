/** 讲稿预览：剧本体检、两版对照与整条试听。用临时课本从逐题稿编译到安装，检查备课只供老师和审稿人核对。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { linkPage } from './_book-prose.ts';
import { startFakeTts } from './_fake-tts.ts';
import { BOOK_INDEX_VERSION, GuideTeachingSchema, teachingProblems, zonesKidPage, zonesReviewPage, type BookExplanation, type GuideTeaching, type ZonePack, type Zone } from '../src/schema/index.ts';
import { zoneBlocks } from '../src/chalk/kit/book.ts';
import { interactionReview } from '../src/chalk/kit/guide-interaction.ts';
import { askedThenAnswered, estimateTimes, methodChecks, pendingSteps, practiceCovers, questionChecks, reviewTeaching, sayDiff, shortLabel, stepWords } from '../src/chalk/kit/guide-script.ts';

// ---- 剧本视图 ----
const steps = [
  { say: '先指一指，哪句话能算出人数？', light: ['题干'] },
  { say: '四乘三等于十二。', write: [{ at: '格1', text: '12' }], hit: '算式' },
  { say: '为什么要除以二？' },
];
assert.deepEqual(askedThenAnswered(steps), [true, false, false], '最后一句以问句收尾不算问了就答');
assert.deepEqual(askedThenAnswered([{ say: '你说呢？我来告诉你。' }]), [true], '同一句问完马上接上');
const clips = [
  { say: '看哪儿？', peekSteps: 1, hintSteps: 2, partSteps: 3 },
  { say: '你能接着数吗？' }, { say: '你来试试。' }, { say: '下一问。' },
];
assert.deepEqual(askedThenAnswered(clips), [false, false, false, false], '观察、提示、小问能单独停');
assert.deepEqual(askedThenAnswered([{ ...clips[0], say: '几格？五格。' }, ...clips.slice(1)]), [true, false, false, false]);
const t = estimateTimes(steps);
assert.equal(t.times[0], 0);
assert.equal(t.times[1], Math.round((14 / 4.5) * 1000));
assert.ok(t.end > t.times[2]);
assert.equal(methodChecks({ id: 'm', name: '讲法', steps }).count, 1);
assert.equal(methodChecks({ id: 'm', name: '讲法', steps: [{ say: '一'.repeat(300) }] }).long, true, '超过 60 秒');
assert.deepEqual(questionChecks({ methods: [{ id: 'm', name: '讲法', steps }] }), []);
assert.deepEqual(questionChecks({ methods: [{ id: 'm', name: '讲法', steps: [{ say: '看。' }] }] }), ['没有「从这里开始」的触点']);
assert.deepEqual(stepWords(steps[0]), ['亮 题干']);
assert.deepEqual(stepWords({ say: 'x', jump: { from: 'a', to: 'b', label: '+2' }, grid: { id: '右图', cut: 'move' } }), ['跳 a → b（+2）', '转动右图切下的一块']);
assert.deepEqual(sayDiff('三格配七格，又是十个。', '第二排有三个，合起来也是十个。').filter((p) => p.op !== '=').length > 0, true);
assert.equal(sayDiff('十个', '十个').length, 1);
assert.deepEqual(
  sayDiff('abc', 'axc').map((p) => p.op + p.text),
  ['=a', '-b', '+x', '=c']
);
assert.equal(shortLabel('例 3'), '例3');
assert.equal(shortLabel('练一练第 2 题'), '2');
assert.equal(shortLabel('数学游戏'), '数学');

// 待复核：改一步只那一步；步数变了整种；题区改了整题
const script = (say: string, more: Partial<BookExplanation> = {}): Zone => ({
  id: '1-1',
  kind: 'problem',
  label: '第 1 题',
  box: [0, 0, 1000, 500],
  explanation: { methods: [{ id: 'a', name: '甲', steps: [{ say: '一。' }, { say }] }, { id: 'b', name: '乙', steps: [{ say: '乙。' }] }], ...more },
});
const was = script('二。');
assert.equal(pendingSteps(was, script('二。')).size, 0);
assert.deepEqual([...pendingSteps(was, script('改了。'))], [['a', [1]]]);
const longer = script('二。');
longer.explanation!.methods[0].steps.push({ say: '三。' });
assert.deepEqual([...pendingSteps(was, longer)], [['a', [0, 1, 2]]]);
assert.deepEqual([...pendingSteps(was, { ...script('二。'), box: [0, 0, 1000, 600] })], [['a', [0, 1]], ['b', [0]]]);
assert.deepEqual([...pendingSteps(undefined, script('二。'))].length, 2, '新题整题待复核');

const prep = { method: 'a', goal: '数排', when: '行列混淆', needs: '会数', hint: '看一排', stop: '指一排就停' };
const withPrep = { ...was, teacher: { prep: [prep], note: '不公开的备注' } };
const nested = { page: 1, zones: [{ ...was, id: 'outer', teacher: { note: '不公开' }, children: [withPrep] }] };
const review = zonesReviewPage(nested);
assert.equal(review.zones[0].teacher, undefined);
assert.deepEqual(review.zones[0].children![0].teacher, { prep: [prep] });
assert.equal(zonesKidPage(nested).zones[0].children![0].teacher, undefined);
assert.equal(zonesKidPage(review).zones[0].children![0].teacher, undefined);
assert.deepEqual(zonesReviewPage({ page: 1, zones: [was] }), zonesKidPage({ page: 1, zones: [was] }));
assert.deepEqual([...pendingSteps(was, withPrep)], [['a', [0, 1]]]);
assert.deepEqual([...pendingSteps(withPrep, was)], [['a', [0, 1]]]);
assert.deepEqual([...pendingSteps(withPrep, { ...was, teacher: { prep: [{ ...prep, stop: '说出排数' }] } })], [['a', [0, 1]]]);
assert.deepEqual([...pendingSteps(was, script('二。', { practiceBottom: 320 }))], [['a', [0, 1]], ['b', [0]]]);
const followUp = script('二。', {
  practiceBottom: 250, practiceRows: { 追问: [646, 693] },
  methods: [
    { id: 'a', name: '甲', steps: [{ say: '原题。', hit: '原题' }, { ...clips[0], hit: '追问' }, ...clips.slice(1, 3)] },
    { id: 'b', name: '乙', startsByHit: true, steps: [{ say: '追问。', hit: '追问' }] },
    { id: 'c', name: '丙', forHit: '追问', steps: [{ say: '另一种讲法。' }] },
  ],
});
followUp.box = [60, 70, 940, 710];
const [main, matched, bound] = followUp.explanation!.methods;

// 普通讲法没有变，跟学、讲评和作答仍各自占一项。讲解放完不能替审稿人核掉这些改动。
const lesson = structuredClone(followUp);
lesson.explanation!.follow = { v: 1, entries: [
  { kind: 'lesson', title: '排一排', hit: '原题', frames: [
    { phase: 'count', speech: '每排两个。', gesture: 'tap', caption: '按排数', counts: ['二', '四'], demo: ['2×2'], ms: 800 },
  ] },
  { kind: 'page', hit: '追问', frames: [{ phase: 'fill', speech: '数一数。', ms: 900 }] },
] };
lesson.teacher = { feedback: { complete: '两排一样多。', retry: '先数一排。' } };
const changedRows = (now: Zone, old?: Zone) => interactionReview(now, old).filter(r => r.changed);
assert.deepEqual(changedRows(lesson, lesson), []);
const revisedLesson = structuredClone(lesson);
const [entry] = revisedLesson.explanation!.follow!.entries;
assert.ok(entry.kind === 'lesson');
entry.frames[0].counts![1] = '四个';
const [changedEntry] = changedRows(revisedLesson, lesson);
assert.equal(changedEntry.title, '跟学 · 原题');
assert.equal(changedEntry.before['计数 1'], '二 → 四');
assert.equal(changedEntry.now['计数 1'], '二 → 四个');
assert.equal(changedEntry.now['示范 1'], '2×2');
assert.equal(changedEntry.now['字幕 1'], '按排数');
assert.match(changedEntry.now.第1步!, /轻点.*800/);
revisedLesson.teacher!.feedback!.retry = '先指一指。';
revisedLesson.explanation!.follow!.entries[1] = { kind: 'grid', hit: '追问', cues: ['一', '二'] };
const changes = changedRows(revisedLesson, lesson);
assert.deepEqual(changes.map(c => c.title), ['交卷讲评', '跟学 · 原题', '跟学 · 追问']);
assert.equal(changes[2].before['讲词 1'], '数一数。');
assert.equal(changes[2].now.第2句, '二');
assert.deepEqual(changedRows(followUp, revisedLesson).map(r => r.now), [{}, {}, {}]);

// 语文的跟学与自己做也逐张板书核对：改一句只动那一张，换图和换答案都看得出来。
const written = linkPage.zones[0], rewritten = structuredClone(written);
assert.deepEqual(changedRows(written, written), []);
assert.equal(interactionReview(written).length, written.prose!.boards.length + 2);
rewritten.prose!.boards[0].steps[0].say = '换一句。';
assert.deepEqual(changedRows(rewritten, written).map(r => [r.title, r.now['讲词 1']]), [['跟学 · 第 1 张板书', '换一句。']]);
rewritten.prose = structuredClone(written.prose!);
rewritten.prose.task.wide.size = [101, 101];
assert.deepEqual(changedRows(rewritten, written).map(r => r.title), ['自己做 · 连线']);

// 逐问备课只引用这一问可播的讲法，允许只有手动策略、没有示范的解法。
const count = { name: '按排数', when: '能指一排', check: '一共几排', hint: '看第一排', stop: '说清有几个七' };
const part = {
  hit: '原题', focus: '乘法的意义', facts: ['三排，每排七个'], needs: '会数数',
  difficulty: '把一排当作一组', misconception: '把排数和每排个数相加', evidence: '能指出三个七',
  approaches: [{ ...count, method: 'a' }],
};
const teaching: GuideTeaching = { intent: '认出相同的组', parts: [part, {
  ...part, hit: '追问', approaches: [{ ...count, method: 'b' }, { ...count, name: '按列数', method: 'c' }, { ...count, name: '逐排相加' }],
}] };
assert.deepEqual(teachingProblems(teaching, followUp.explanation), []);
assert.ok(teachingProblems(teaching).length);
assert.ok(teachingProblems({ ...teaching, parts: [part, part] }, followUp.explanation).length);
const repeatedHit = structuredClone(followUp.explanation!);
repeatedHit.methods[0].steps[2].hit = '原题';
assert.ok(teachingProblems(teaching, repeatedHit).length);
for (const method of ['b', 'c', '不存在']) {
  const wrong = { ...part, approaches: [{ ...count, method }] };
  assert.ok(teachingProblems({ ...teaching, parts: [wrong] }, followUp.explanation).length, '原题不能用' + method);
}
const annotated = { ...followUp, teacher: { prep: [prep], teaching, note: '私有' } };
const reviewed = zonesReviewPage({ page: 1, zones: [annotated] }).zones[0];
assert.deepEqual(reviewed.teacher, { prep: [prep], teaching });
assert.deepEqual(reviewTeaching(reviewed, 'a'), teaching);
assert.deepEqual(reviewTeaching(reviewed, 'b')?.parts.map(p => [p.hit, p.approaches.map(a => a.name)]), [['追问', ['按排数']]]);
const revised = structuredClone(reviewed);
revised.teacher!.teaching!.parts[0].focus = '另一重点';
assert.deepEqual([...pendingSteps(reviewed, revised)], [['a', [0, 1, 2, 3]]], '改原题的备课不牵连追问专用的讲法');
revised.teacher!.teaching!.parts[1].approaches[0].stop = '另一停点';
assert.deepEqual([...pendingSteps(reviewed, revised).keys()], ['a', 'b']);
for (const change of [{ hit: ' 原题' }, { focus: ' ' }, { facts: [] }, { evidence: '两\n行' }, { extra: true }, { approaches: [] }])
  assert.equal(GuideTeachingSchema.safeParse({ ...teaching, parts: [{ ...part, ...change }] }).success, false);

const covers = [[70, 646], [693, 710]];
assert.deepEqual(practiceCovers(followUp, main, { kind: 'hint', from: 0 }), [[250, 710]]);
assert.deepEqual(practiceCovers(followUp, main, { kind: 'hint', from: 1 }), covers);
assert.deepEqual(practiceCovers(followUp, main, { kind: 'peek', from: 1 }), covers);
assert.deepEqual(practiceCovers(followUp, matched, { kind: 'hint', from: 0 }), covers);
assert.deepEqual(practiceCovers(followUp, bound, { kind: 'hint', from: 0 }), covers);
assert.deepEqual(practiceCovers(followUp, main, { kind: 'part', from: 1 }), []);
assert.deepEqual(practiceCovers(followUp, main), []);
const shifted = structuredClone(followUp);
shifted.explanation!.practiceRows!.追问[0]++;
assert.deepEqual([...pendingSteps(followUp, shifted)], [['a', [0, 1, 2, 3]], ['b', [0]], ['c', [0]]], '只改追问题面上沿也要整题重验');
for (const change of [{ forHit: '右图' }, { startsByHit: true }, { name: '另一种数法' }]) {
  const updated = script('二。');
  Object.assign(updated.explanation!.methods[1], change);
  assert.deepEqual([...pendingSteps(was, updated)], [['b', [0]]]);
}
const reduced = script('二。');
reduced.explanation!.methods.pop();
assert.deepEqual([...pendingSteps(was, reduced)], [['a', [0, 1]]]);
const hinted = script('二。');
hinted.explanation!.methods[0].steps[0].hintSteps = 1;
assert.deepEqual([...pendingSteps(was, hinted)], [['a', [0]]]);

// ---- 家长试听：一种讲法整条合成 ----
const home = await mkdtemp(join(tmpdir(), 'guide-preview-'));
process.env.HOME = home;
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { bookIndex, pdfIdentity } = await import('../src/memory/textbook-pdf.ts');
  const { jsonDigest } = await import('../src/memory/textbook-pack.ts');
  const { compileGuideUnit, guideAnchor } = await import('../src/memory/textbook-guide-pack.ts');
  const { bookZones } = await import('../src/memory/textbook-zones.ts');
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  const { root } = await initWorkspace({ slug: 'guide', dir: join(home, 'ws') });
  const ws = loadWorkspace(root),
    ctx = createContext(ws);
  await mkdir(ws.paths.textbooks, { recursive: true });
  const file = '数学二年级上册-试验版.pdf',
    pdf = join(ws.paths.textbooks, file);
  await writeFile(pdf, makePdf([['MAPLE 7x3'], ['BIRCH']]));
  const id = await pdfIdentity(pdf),
    index = (await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file))!;
  const explanation: BookExplanation = { targets: { 原题: [[0, 0, 1000, 1000]] },
    methods: [{ id: 'count', name: '数一数', steps: [{ say: '先看第一排。', hit: '原题' }, { say: '七乘三等于二十一。' }] }] };
  const content: ZonePack['content'] = {
    source: { sha256: id.sha256, bytes: id.bytes, pages: 2 },
    extractor: BOOK_INDEX_VERSION,
    revision: 1,
    layout: 'math',
    toc: [],
    lessons: [{ title: '甲', from: 1, to: 2, pages: [1, 2], unit: null, no: null, kind: 'lesson' }],
    pages: index.pages.map((p) => ({
      page: p.n,
      name: String(p.n),
      kind: '正文',
      printed: p.n,
      base: jsonDigest(p),
      zones: [{ id: p.n + '-1', kind: 'problem', label: '第 1 题', box: [0, 0, 1000, 1000], teacher: { note: '保留底稿' } }],
    })),
  };
  const base = JSON.stringify({ v: 4, sha256: jsonDigest(content), content });
  const first = content.pages[0];
  const source = { page: 1, zone: '1-1', anchor: guideAnchor(first, first.zones[0]), explanation, prep: [{ ...prep, method: 'count' }] };
  const compile = (extra: object) => compileGuideUnit(base, [{ name: '题.json', text: JSON.stringify({ ...source, ...extra }) }]);
  const current = { ...part, approaches: [{ ...count, method: 'count' }, { ...count, name: '逐排相加' }] };
  const notes = { ...teaching, parts: [current] };
  const legacy = compile({});
  const pack = compile({ teaching: notes });
  assert.deepEqual(pack.content.pages[0].zones[0].explanation, legacy.content.pages[0].zones[0].explanation);
  assert.throws(() => compile({ teaching }), /题.json.*须对应唯一/);
  assert.throws(() => compile({ teaching: { ...notes, parts: [{ ...current, approaches: [count, count] }] } }), /名称重复/);
  assert.throws(() => compile({ teaching: { ...notes, parts: [{ ...current, approaches: [
    { ...count, method: 'count' }, { ...count, method: 'count', name: '另一名称' },
  ] }] } }), /示范重复/);
  assert.throws(() => compile({ teaching: notes, explanation: undefined }), /题.json/);
  const stale = structuredClone(pack.content);
  stale.pages[0].zones[0].teacher!.teaching!.parts[0].hit = '别的小问';
  await assert.rejects(installZonePack(ws, JSON.stringify({ v: 4, sha256: jsonDigest(stale), content: stale })), /唯一的主讲法触点/);
  await installZonePack(ws, JSON.stringify(pack));
  const cache = join(root, '.cotutor', 'textbooks');
  const installed = (await bookIndex(ws.paths.textbooks, cache, file))!;
  const active = (await bookZones(ws.paths.textbooks, cache, installed)).vault[1];
  assert.deepEqual(active.zones[0].teacher, { note: '保留底稿', prep: source.prep, teaching: notes });
  const hidden = /行列混淆|认出相同的组|"prep"|"teaching"/;
  assert.doesNotMatch(JSON.stringify(zoneBlocks(index.pages, [active], 'math')), hidden, '常规上下文不带逐问备课');
  for (const summary of ['0', '1']) {
    const lines = await route('GET', '/api/kid/textbook/lines?' + new URLSearchParams({ b: file, p: '1-2', e: '甲@1', summary }), ctx);
    assert.equal(lines.status, 200);
    assert.match(JSON.stringify(lines.json), /数一数/);
    assert.doesNotMatch(JSON.stringify(lines.json), hidden, '孩子的页和摘要不带备课');
  }
  const read = (q: Record<string, string>) => route('GET', '/api/parent/books/guide-read?' + new URLSearchParams({ file, lesson: '甲@1', zone: '1-1', method: 'count', ...q }), ctx);
  const got = await read({});
  assert.equal(got.status, 200, JSON.stringify(got.json));
  const body = got.json as { times: number[]; end: number; audio: string };
  assert.equal(body.times.length, 2, '每一步一个起点');
  assert.ok(body.times[1] > body.times[0] && body.end > body.times[1]);
  assert.equal(fake.requests.length, 1);
  assert.equal(fake.requests[0].sse, true, '带字的时间整条合成');
  assert.equal(fake.requests[0].text, '先看第一排。七乘三等于二十一。');
  const audio = await read({ audio: '1' });
  assert.equal(audio.status, 200);
  assert.equal(audio.contentType, 'audio/mpeg');
  assert.equal(fake.requests.length, 1, '取声音用同一份缓存');
  assert.equal((await read({ method: '没有' })).status, 404);
  assert.equal((await read({ zone: '2-1' })).status, 404);
  const model = await route('GET', '/api/parent/books/guides?' + new URLSearchParams({ file, lesson: '甲@1' }), ctx);
  assert.equal((model.json as { lesson: string }).lesson, '甲@1', '页面靠它取整条配音');
  assert.doesNotMatch(JSON.stringify(model.json), hidden, '家长试听不下发备课');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
console.log('剧本短语、估时、体检、对照、待复核与家长整条试听通过');
