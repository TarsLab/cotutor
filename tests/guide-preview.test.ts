/** 讲稿预览：剧本视图的短语、估时、体检、两版对照和待复核；家长试听整种讲法合成一条、回每一步的起点，再取同一份缓存。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { makePdf } from './_text-pdf.ts';
import { startFakeTts } from './_fake-tts.ts';
import { BOOK_INDEX_VERSION, zonesKidPage, zonesReviewPage, type BookExplanation, type ZonePack, type Zone } from '../src/schema/index.ts';
import { askedThenAnswered, estimateTimes, methodChecks, pendingSteps, practiceCovers, questionChecks, sayDiff, shortLabel, stepWords } from '../src/chalk/kit/guide-script.ts';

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
  const explanation: BookExplanation = { methods: [{ id: 'count', name: '数一数', steps: [{ say: '先看第一排。' }, { say: '七乘三等于二十一。' }] }] };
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
      zones: [{ id: p.n + '-1', kind: 'problem', label: '第 1 题', box: [0, 0, 1000, 1000], ...(p.n === 1 ? { explanation, teacher: { prep: [{ ...prep, method: 'count' }] } } : {}) }],
    })),
  };
  await installZonePack(ws, JSON.stringify({ v: 4, sha256: jsonDigest(content), content }));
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
  assert.doesNotMatch(JSON.stringify(model.json), /行列混淆|"prep"/, '家长试听不下发备课');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
console.log('剧本短语、估时、体检、对照、待复核与家长整条试听通过');
