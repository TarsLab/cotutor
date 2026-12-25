/** 家长预览用合成课本核对课堂文字、点的位置和试听音色。只读预览后原分块应逐字节一致。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookIndexOf } from './_book.ts';
import { startFakeTts } from './_fake-tts.ts';
import type { ZonePage, Zone } from '../src/schema/index.ts';

const home = await realpath(await mkdtemp(join(tmpdir(), 'parent-book-lesson-')));
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { bookSlateParts, clipNote } = await import('../src/runtime/context/board-pack.ts');
const { vaultZonesDir, writeZonePages } = await import('../src/memory/textbook-zones.ts');
const { previewTap } = await import('../src/app/http/book-preview.ts');
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { root } = await initWorkspace({ slug: 'preview', dir: join(home, 'ws') });
  const ws = loadWorkspace(root),
    ctx = createContext(ws);
  const bytes = Buffer.from('%PDF-1.4 synthetic preview'),
    file = '语文一年级下册.pdf',
    sha = createHash('sha1').update(bytes).digest('hex').slice(0, 16);
  const ix = { ...bookIndexOf(), sha, file };
  const fish = ix.lessons.find((l) => l.title === '小鱼吹泡泡')!;
  fish.parent = '单元导入';
  ix.lessons.push({ ...fish, title: '单元导入', parent: undefined, pages: [1, 3] });
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(join(ws.paths.textbooks, file), bytes);
  const cache = join(root, '.cotutor', 'textbooks');
  await mkdir(cache, { recursive: true });
  await writeFile(join(cache, sha + '.json'), JSON.stringify(ix));
  const title = '小鱼吹泡泡',
    key = title + '@2',
    base = '/api/parent/books/lesson?' + new URLSearchParams({ file, lesson: key, tutor: 'chinese-tutor' });
  const get = (path = base) => route('GET', path, ctx);
  type Preview = {
    which: string;
    version: string;
    guides: boolean;
    lines: { text: string; id?: string }[];
    pages: { n: number; blocks: { id: string; lineId: string }[]; cells: { id: string }[] }[];
  };
  async function preview() {
    const r = await get();
    assert.equal(r.status, 200);
    return r.json as Preview;
  }
  const intro = await get('/api/dev/zones/lesson?' + new URLSearchParams({ b: file, l: '单元导入@1' }));
  assert.equal(intro.status, 200);
  assert.deepEqual(
    (intro.json as Preview).pages.map((p) => p.n),
    [1],
    '从单元导入页进工作台只打开它自己的页'
  );
  const rules = await preview();
  assert.equal(rules.which, 'rules');
  assert.deepEqual(
    rules.pages.map((p) => p.n),
    [2, 3]
  );
  const p = ix.pages.find((p) => p.n === 2)!,
    line = p.lines.find((l) => l.chars.some((c) => c.c === '鱼'))!,
    ch = line.chars.find((c) => c.c === '鱼')!;
  const x = ((ch.x1 + ch.x2) * 500) / p.w,
    y = ((line.y1 + line.y2) * 500) / p.h;
  const outer: Zone = {
    id: '1-1',
    kind: 'column',
    label: '活动',
    box: [0, 0, 1000, 1000],
    say: '外层'.repeat(205),
    children: [
      {
        id: '1-1.1',
        kind: 'sub',
        label: '第一题',
        box: [0, 0, 990, 990],
        say: '里层',
        regions: [{ id: '1-格0', kind: 'write', label: '填空', box: [x - 2, y - 2, x + 2, y + 2] }]
      }
    ]
  };
  const first: ZonePage = { v: 3, page: 2, name: '1', kind: '正文', zones: [outer] };
  const second: ZonePage = {
    v: 3,
    page: 3,
    name: '2',
    kind: '正文',
    zones: [{ id: '2-1', cont: '1-1.1', label: '第一题续', kind: 'sub', box: [0, 0, 1000, 1000] }]
  };
  const dir = vaultZonesDir(ws.paths.textbooks, sha);
  await writeZonePages(dir, ix, [first], 'agent');
  assert.equal((await preview()).which, 'rules', '只存了一页，整课仍用规则');
  await writeZonePages(dir, ix, [second], 'workbench');
  async function snapshot() {
    return Promise.all((await readdir(dir)).sort().map(async (f) => [f, await readFile(join(dir, f), 'utf8')]));
  }
  const before = await snapshot(),
    saved = await preview();
  assert.equal(saved.which, 'vault');
  assert.notEqual(saved.version, rules.version);
  assert.equal(saved.pages[1].blocks[0].lineId, '1-1.1');
  const parts = bookSlateParts(ix, { title, pages: ix.pages.filter((p) => p.n === 2 || p.n === 3) }, [first, second]);
  assert.deepEqual(
    saved.lines.map((l) => l.text),
    clipNote(parts.text)
  );
  assert.ok(saved.lines.some((l) => l.id === '1-1.1'));
  const tap = async (x: number, y: number) => {
    const r = await get(base + '&' + new URLSearchParams({ page: '2', x: String(x), y: String(y) }));
    assert.equal(r.status, 200);
    return r.json as ReturnType<typeof previewTap>;
  };
  const write = await tap(x, y);
  assert.equal(write.kind, 'write');
  assert.match(write.label!, /填空/);
  assert.equal(write.selected, '1-1.1');
  const unfilled = structuredClone(first);
  unfilled.zones[0].children![0].regions![0].cell = 'model';
  const model = previewTap(p, unfilled, x, y, 'prose', true);
  assert.equal(model.kind, 'say', '范字格不开卡,轻点念它所在的块');
  assert.match(model.detail, /按住「鱼」打开点字卡/, '点字要按住');
  assert.equal(previewTap(p, unfilled, x, y, 'math', true).kind, 'say');
  const guided = structuredClone(first);
  guided.zones[0].explanation = { methods: [{ id: 'whole', name: '整题', steps: [{ say: '看整题。' }] }] };
  guided.zones[0].children![0].explanation = {
    targets: { 右图: [[800, 800, 950, 950]] },
    methods: [{ id: 'cut', name: '切拼', steps: [{ say: '看题目。' }, { hit: '右图', say: '转动右图。' }] }],
  };
  const figure = previewTap(p, guided, 900, 900, 'math', true);
  assert.equal(figure.kind, 'guide');
  assert.equal(figure.selected, '1-1.1', '课中小题优先于外层题区');
  assert.deepEqual(figure.guide, { method: 'cut', step: 2 });
  assert.match(figure.detail, /没有跟学，轻点听题/);
  guided.zones[0].children![0].explanation!.follow = { v: 1, entries: [{ kind: 'grid', hit: '右图', cues: ['数一数。'] }] };
  assert.match(previewTap(p, guided, 900, 900, 'math', true).detail, /点题号跟着学/);
  assert.deepEqual(previewTap(p, guided, 10, 10, 'math', false).guide, { method: 'cut', step: 1 }, '从题干可看无声字幕与动作');
  assert.equal(previewTap(p, guided, x, y, 'math', true).kind, 'write', '可写格仍优先打开白板');
  assert.equal(previewTap(p, unfilled, x, y, 'prose', false).kind, 'none', '没有点读声时不声称会念');
  const para: ZonePage = { v: 3, page: 2, name: '1', kind: '正文', zones: [{ id: '1-1', kind: 'para', label: '第 1 段', box: [0, 0, 1000, 1000] }] };
  const read = previewTap(p, para, x, y, 'prose', true);
  assert.equal(read.kind, 'read', '轻点课文读那一截');
  assert.match(read.detail, /读这一截「[^」]*鱼/);
  const garden: ZonePage = { ...para, zones: [{ id: '1-1', kind: 'problem', role: 'exercise', label: '字词句运用第 1 题', box: [0, 0, 1000, 1000] }] };
  const exercise = previewTap(p, garden, x, y, 'prose', true);
  assert.equal(exercise.label, '字词句运用第 1 题');
  assert.match(exercise.detail, /读这一截「[^」]*鱼/, '园地的题照课文点一截读一截');
  const say = await tap(900, 900);
  assert.equal(say.kind, 'say');
  assert.equal(say.reading?.text, '里层');
  assert.equal((await tap(998, 998)).reading?.text, '外层'.repeat(205));
  for (const suffix of ['&x=0', '&page=2&x=NaN&y=1', '&page=2&x=-1&y=2']) assert.equal((await get(base + suffix)).status, 400);
  assert.equal((await get(base + '&page=1&x=2&y=3')).status, 404);
  assert.equal((await get(base.replace(encodeURIComponent(key), 'no-such-lesson'))).status, 404);
  assert.equal((await route('PUT', base, ctx)).status, 405);
  const audio = (tutor: string) => route('POST', '/api/parent/books/say', ctx, { b: file, tutor, text: '里层' });
  const spoken = await audio('chinese-tutor');
  assert.equal(spoken.status, 200);
  assert.ok(spoken.file);
  assert.equal((await audio('chinese-tutor')).file, spoken.file);
  assert.equal(fake.requests.length, 1);
  assert.equal(fake.requests[0].text, '里层');
  const stored = { b: file, lesson: key, tutor: 'chinese-tutor', zone: outer.id, version: saved.version };
  const play = async (body: object) => route('POST', '/api/parent/books/say', ctx, body);
  assert.equal((await play(stored)).status, 200);
  assert.equal(fake.requests[1].text, outer.say);
  assert.equal((await play({ ...stored, version: rules.version })).status, 409);
  assert.equal((await play({ ...stored, zone: '没有这块' })).status, 404);
  assert.equal((await audio('math-tutor')).status, 404);
  assert.deepEqual(await snapshot(), before);
  assert.equal(saved.guides, false, '没有讲解的课不出「试听讲稿」');
  await writeZonePages(dir, ix, [guided], 'workbench');
  assert.equal((await preview()).guides, true, '小题里有讲解也能试听');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
console.log('规则回退、跨页文字、点格/点字/念块顺序、试听缓存及只读校验通过');
