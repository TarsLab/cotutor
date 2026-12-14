/** 园地讲稿用真实分块校正选组和停点。另造一页在本机走家长与孩子的取稿、读音和追问，不依赖教材原件。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { BOOK_INDEX_VERSION, explanationProblems, movingSteps, type ZonePack, type ZonePage, type BookPage } from '../src/schema/index.ts';
import { checkCoverage, jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { bookGuideAreas, guideHit, guidePronunciation } from '../src/chalk/kit/book-guide.ts';
import { scriptCheckCount, stepWords } from '../src/chalk/kit/guide-script.ts';
import { bookGuideContext } from '../src/runtime/context/book-explanation.ts';
import { makePdf } from './_text-pdf.ts';
import { startFakeTts } from './_fake-tts.ts';

const path = new URL('../grades/grade-2/textbooks/统编语文二上-语文园地一五六八-四题.zones.json', import.meta.url);
const { content } = parseZonePack(await readFile(path, 'utf8'));
checkCoverage(content);
const questions = content.pages.flatMap((pg) => pg.zones.flatMap((z) => z.children ?? []).filter((z) => z.explanation));
assert.deepEqual(
  questions.map((z) => z.id),
  ['11-3.1', '63-3.1', '78-2.1', '106-1.1']
);
const scripts = questions.map((z) => z.explanation!);
assert.deepEqual(
  scripts.map((g) => new Set(g.methods.map((m) => m.topic)).size),
  [3, 10, 3, 1]
);
for (const [i, g] of scripts.entries()) {
  assert.deepEqual(explanationProblems(g, questions[i].regions ?? []), []);
  assert.equal(scriptCheckCount(g), 0);
  assert.ok(g.entry && questions[i].teacher?.hint);
  const page = { page: 1, zones: [{ id: '题', kind: 'problem' as const, label: '题', box: questions[i].box, explanation: g }] };
  for (const m of g.methods) {
    if (!m.topic) continue;
    const [x, y, r, b] = g.targets![m.topic][0];
    const hit = guideHit(bookGuideAreas(page), (x + r) / 2, (y + b) / 2);
    assert.equal(hit?.method, g.methods.find((t) => t.topic === m.topic)?.id);
    assert.equal(hit?.start, 0);
  }
}
const [actions, words, characters, story] = scripts;
assert.deepEqual(movingSteps(actions.methods[0]), [0, 1, 2, 3]);
assert.deepEqual(
  actions.methods[0].steps.filter((s) => s.motion).map((s) => s.motion!.map((p) => Math.sign(p.to - p.from))),
  [
    [0, -1],
    [1, -1],
    [0, 1],
    [1, 1],
  ]
);
assert.ok(!actions.methods[0].steps.at(-1)?.motion);
const travel = words.methods.find((m) => m.id === 'travel')!;
assert.deepEqual(guidePronunciation([travel]), { 银行: 'yin2 hang2', 飞行: 'fei1 xing2' });
assert.equal(Object.keys(guidePronunciation(words.methods)).length, 20);
for (const m of words.methods) {
  const last = m.steps.at(-1)!;
  assert.ok(last.paper && !last.say.includes(last.paper) && !last.sounds && !last.light);
  assert.ok(m.steps.slice(0, -1).every((s) => !s.paper));
}
const bad = structuredClone(words);
bad.methods[0].topic = '缺的词组';
bad.methods[1].steps[0].sounds = [['当作', 'dàng']];
assert.match(explanationProblems(bad, []).join(''), /选组框.*逐字对应.*不同读音/);
assert.deepEqual(characters.methods[0].steps.at(-1)?.light, ['蜜和旁边的空']);
assert.equal(
  characters.methods.flatMap((m) => m.steps).some((s) => s.write || s.links),
  false
);
assert.deepEqual(stepWords(story.methods[0].steps.at(-1)!), ['描框 第六幅']);
assert.ok(story.methods[1].steps.every((s) => !stepWords(s).length));

const home = await mkdtemp(join(tmpdir(), 'cotutor-garden-'));
process.env.HOME = home;
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { previewTap } = await import('../src/app/http/book-preview.ts');
  const { bookIndex, pdfIdentity } = await import('../src/memory/textbook-pdf.ts');
  const { installZonePack } = await import('../src/memory/textbook-install.ts');
  const { root } = await initWorkspace({ slug: 'garden', dir: join(home, 'ws') });
  const ws = loadWorkspace(root),
    ctx = createContext(ws);
  await mkdir(ws.paths.textbooks, { recursive: true });
  const file = '语文二年级上册-园地.pdf',
    pdf = join(ws.paths.textbooks, file);
  await writeFile(pdf, makePdf([['TWO WORDS']]));
  const identity = await pdfIdentity(pdf);
  const index = (await bookIndex(ws.paths.textbooks, join(root, '.cotutor', 'textbooks'), file))!;
  const row = (text: string, y: number) => ({
    text,
    x1: 162,
    y1: y,
    x2: 176,
    y2: y + 5,
    f: 'test',
    z: 5,
    chars: [
      { x1: 162, x2: 169 },
      { x1: 169, x2: 176, dot: true as const },
    ],
  });
  const exercise = questions[1];
  const lesson = '语文园地五@1';
  const unit: ZonePack['content'] = {
    source: { sha256: identity.sha256, bytes: identity.bytes, pages: 1 },
    layout: 'prose',
    toc: [],
    extractor: BOOK_INDEX_VERSION,
    revision: 1,
    lessons: [{ title: '语文园地五', unit: null, no: null, kind: 'garden', pages: [1, 1], from: 63, to: 63 }],
    pages: [
      {
        page: 1,
        printed: 63,
        name: '63',
        kind: '正文',
        base: jsonDigest(index.pages[0]),
        lines: [row('银行', 167), row('飞行', 175)],
        zones: [
          {
            id: exercise.id,
            kind: 'problem',
            role: 'exercise',
            label: '字词句运用第 1 题',
            box: exercise.box,
            rows: [],
            children: [
              {
                id: '材料',
                kind: 'group',
                label: '词组',
                box: [810, 835, 880, 900],
                rows: [
                  [810, 835, 880, 860],
                  [810, 875, 880, 900],
                ],
              },
            ],
            teacher: exercise.teacher,
            explanation: words,
          },
        ],
      },
    ],
  };
  await installZonePack(ws, JSON.stringify({ v: 4, sha256: jsonDigest(unit), content: unit }));
  const get = (path: string, q: Record<string, string>) => route('GET', '/api/' + path + '?' + new URLSearchParams(q), ctx);
  const book = { b: file, tutor: 'chinese-tutor', e: lesson, p: '1-1' };
  const material = await get('kid/textbook/lines', book);
  assert.equal(material.status, 200);
  const { pages, zones, generation, revision } = material.json as { pages: BookPage[]; zones: ZonePage[]; generation: string; revision: string };
  assert.ok(generation && !JSON.stringify(zones).includes('teacher'));
  const summary = (await get('kid/textbook/lines', { ...book, summary: '1' })).json as { zones: ZonePage[] };
  const menu = summary.zones[0].zones[0].explanation!;
  assert.deepEqual(menu.entry, words.entry);
  assert.deepEqual(
    menu.methods.map((m) => m.topic),
    words.methods.map((m) => m.topic)
  );
  assert.ok(menu.targets!['银行和飞行'] && !menu.targets!['银和飞'] && !JSON.stringify(menu).includes('sounds'));
  const hit = previewTap(pages[0], zones[0], 850, 886, 'prose', true);
  assert.equal(hit.kind, 'read');
  assert.deepEqual('guide' in hit && hit.guide, { zone: exercise.id, method: 'travel', step: 1 });
  const guide = { ...book, guide: exercise.id, method: 'travel', generation, revision };
  const read = (q: Record<string, string>) => get('kid/textbook/read', { ...q, unit: '0' });
  assert.equal((await read(book)).status, 200);
  assert.equal(fake.requests[0].text, '银行、飞行。');
  const child = await read(guide);
  assert.equal(child.status, 200);
  assert.equal(fake.requests[1].text, travel.steps.map((s) => s.say).join(''));
  assert.deepEqual(Object.assign({}, ...fake.requests[1].pronunciation!), { 银行: 'yin2 hang2', 飞行: 'fei1 xing2' });
  const parent = await get('parent/books/guide-read', { file, lesson, zone: exercise.id, method: 'travel', tutor: book.tutor });
  assert.equal(parent.status, 200);
  assert.equal((parent.json as { audio: string }).audio, (child.json as { audio: string }).audio);
  assert.equal(fake.requests.length, 2);
  assert.equal((await read({ ...guide, method: 'meet' })).status, 404);
  assert.equal((await read({ ...guide, revision: '旧稿' })).status, 409);
  const base = file + '#语文园地五';
  const ctxAt = (step: number) =>
    bookGuideContext(
      { base, revision, method: 'travel', id: exercise.id, page: 1, from: 0, step, fraction: 0.5, audio: true, done: false },
      base,
      index.sha,
      pages,
      zones
    );
  assert.match(ctxAt(1)!.progress.join(''), /飞行（fēi xíng）/);
  assert.doesNotMatch(ctxAt(1)!.progress.join(''), /步行/);
  assert.match(ctxAt(3)!.progress.join(''), /步行/);
  assert.doesNotMatch(ctxAt(3)!.note.text.join(''), /先看开头/);
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
console.log('语文园地四题、选组停点、轻点读原文、整词读音、两端共用配音和追问进度通过');
