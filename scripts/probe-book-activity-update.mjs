/**
 * node scripts/probe-book-activity-update.mjs <数学二上原件.pdf> <整册.zones.json>
 * 在一个临时家庭合并并安装三代会员讲稿。只模拟清单、识图和配音，不访问会员服务。
 * 核对纯参数更新、同页另加一道琴键、跨代读写和新题交卷。退出时删除临时原件和作答。
 */
import assert from 'node:assert/strict';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { createHash } from 'node:crypto';
import { lessonPage, lessonStep } from '../src/board/lesson.ts';
import { guideObjectsDir } from '../src/memory/textbook-disk.ts';
import { combineGuideUnits } from '../src/memory/textbook-guide-pack.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { jsonDigest, parseZonePack } from '../src/memory/textbook-pack.ts';
import { checkGuideRelease } from '../src/runtime/journal/book-guide-check.ts';
import { updateLesson } from '../src/runtime/journal/lesson-store.ts';
import { normalizedActivity } from '../src/schema/book-illustration-legacy.ts';
import { illustrationInk } from '../src/schema/book-illustration.ts';
import { GuideReleaseSchema } from '../src/schema/textbook-guides.ts';
import { changeDiagram } from '../tests/_book-illustration-diagrams.ts';
import { startFakeTts } from '../tests/_fake-tts.ts';

const [, , pdf, file] = process.argv;
if (!pdf || !file) throw Error('需要人教数学二上原件和整册讲稿');
const { content } = parseZonePack(await readFile(file, 'utf8'));
const sheet = content.pages.find(p => p.printed === 76);
const group = sheet.zones.find(q => q.children?.some(c => c.teacher?.activity?.task === 'keys'));
const keys = group.children.find(q => q.teacher?.activity?.task === 'keys');
const { sha256: source } = content.source, { extractor } = content;
const page = sheet.page, b = basename(pdf), zone = '补充题.琴键';
const tutor = 'math-tutor', date = '2026-01-10', thread = '0930-1', base = b + '#' + page;
const home = await mkdtemp(join(tmpdir(), 'cotutor-math-update-'));
process.env.HOME = process.env.USERPROFILE = home;
const fake = await startFakeTts();
try {
  process.env.COTUTOR_TTS_ENDPOINT = fake.url;
  const { initWorkspace } = await import('../src/app/cli/init.ts');
  const { loadWorkspace } = await import('../src/app/workspace.ts');
  const { createContext, route } = await import('../src/app/http/app.ts');
  const { writeKeys } = await import('../tests/_keys.ts');
  writeKeys(home, { payg: 'local-probe', workspaceId: 'local-probe' });
  const { root } = await initWorkspace({ slug: 'probe', dir: join(home, 'ws') });
  const ws = loadWorkspace(root);
  const text = JSON.stringify({ work: ['7×4=28（个）', '5×4=20（个）'], answers: ['28', '20'] });
  const ctx = createContext(ws, { look: async () => ({ ok: true, text, ms: 1 }) });
  await mkdir(ws.paths.textbooks, { recursive: true });
  await copyFile(pdf, join(ws.paths.textbooks, b));
  const dir = guideObjectsDir(root, source);
  await mkdir(dir, { recursive: true });
  const get = (path, args) => route('GET', '/api/kid/textbook/' + path + '?' + new URLSearchParams(args), ctx);
  const lines = async (pin = {}) => {
    const res = await get('lines', { b, p: String(page), summary: '1', ...pin });
    assert.equal(res.status, 200);
    assert.doesNotMatch(JSON.stringify(res.json), /"teacher":|"teaching":|"feedback":|"answers":|"prep":|"follow":/);
    return res.json;
  };
  const install = async minimum => {
    const unit = JSON.stringify({ v: 4, content, sha256: jsonDigest(content) });
    const sha256 = createHash('sha256').update(unit).digest('hex');
    const release = GuideReleaseSchema.parse({
      v: 1, title: '数学二上', source, extractor, revision: content.revision,
      commit: sha256.slice(0, 40), review: 1, minCotutor: minimum,
      units: [{ id: 'math', title: '整册', sha256, bytes: Buffer.byteLength(unit), url: 'https://example.invalid/unit' }],
    });
    await writeFile(join(dir, sha256 + '.zones.json'), unit);
    const combined = combineGuideUnits([parseZonePack(unit)], source, extractor, release.revision);
    assert.equal(checkGuideRelease(combined, release.minCotutor), minimum);
    await installZonePack(ws, JSON.stringify(combined), undefined, release);
    const material = await lines();
    assert.ok(material.generation && material.practiceZones.includes(keys.id));
    return material;
  };
  const grade = (revision, question = { zone }, body) => route(body ? 'POST' : 'GET',
    '/api/kid/textbook/grid-grade?' + new URLSearchParams({ tutor, date, thread, base, revision, ...question }), ctx, body);
  const update = ev => updateLesson(ws, tutor, date, thread, l => lessonStep(l, ev));
  const old = await install(checkGuideRelease({ content }));
  const lesson = await update({ t: 'act', act: { k: '翻', page: {
    kind: 'book', id: base, src: b, title: '临时课', layout: 'math', pages: [page],
    cut: 0, pick: false, notebook: { source, tops: [0] },
  } } });
  assert.equal(lessonPage(lesson)?.id, base);
  assert.equal((await grade(old.revision, { zone: keys.id })).status, 200);

  // 兼容从旧包开始演练。跨到新版本时，逐题补齐旧书原有的条件。
  function upgrade(q) {
    if (q.teacher?.activity) q.teacher.activity = normalizedActivity(q.id, q.teacher.activity);
    q.children?.forEach(upgrade);
  }
  content.pages.forEach(page => page.zones.forEach(upgrade));
  content.revision++;
  keys.teacher.activity.heading = '分别数一数白键和黑键。';
  await assert.rejects(install('0.6.3'), /低估了所需的播放器版本/);
  assert.equal((await lines()).generation, old.generation);
  const edited = await install('0.6.4');
  assert.deepEqual(edited.zones, old.zones);
  assert.notEqual(edited.revision, old.revision);
  assert.equal(edited.activities[keys.id].heading, keys.teacher.activity.heading);
  assert.equal((await grade(old.revision, { zone: keys.id })).status, 409);

  const names = new Map(keys.teacher.activity.groups[0].map((cell, i) => [cell, '新琴键' + i]));
  const copy = JSON.parse(JSON.stringify(keys), (_, v) => names.get(v) ?? v);
  copy.id = zone;
  const { activity } = copy.teacher;
  activity.heading = activity.headings[0] = '四组琴键一共有多少个白键、多少个黑键？';
  activity.badge = '6';
  const answers = changeDiagram(activity, copy.explanation);
  const cells = activity.groups[0];
  for (const step of copy.explanation.methods[0].steps) {
    for (const w of step.write ?? []) w.text = answers[cells.indexOf(w.at)];
  }
  const first = copy.explanation.follow.entries[0].frames[0];
  first.speech = '这回只看四组琴键。';
  group.children.push(copy);
  content.revision++;
  const fresh = await install('0.6.4');
  const current = fresh.activities[zone];
  assert.equal(current.diagram.octaves, 4);
  assert.equal(fresh.activities[keys.id].diagram.octaves, 7);
  assert.ok(fresh.followZones.includes(zone));
  const [prior, latest] = await Promise.all([lines({ generation: old.generation }), lines()]);
  assert.deepEqual(prior.activities, old.activities);
  assert.deepEqual(latest.activities, fresh.activities);
  assert.equal(prior.revision, old.revision);
  const voice = generation => get('grid-voice', { b, generation, zone, start: '0', cue: '0', tutor });
  assert.equal((await voice(old.generation)).status, 404);
  assert.equal((await voice(fresh.generation)).status, 200);
  assert.equal(fake.requests.at(-1).text, first.speech);

  const pen = [[[100, 80], [220, 80], [100, 260]]];
  const work = illustrationInk(zone, current).work;
  const submissions = cells.map(cell => ({ cell: page + '.' + cell, strokes: pen }));
  for (const id of [work, ...submissions.map(s => s.cell)]) await update({ t: 'cell', id, strokes: pen });
  const body = { submissions, work: pen };
  assert.equal((await grade(edited.revision, { zone }, body)).status, 409);
  const result = await grade(fresh.revision, { zone }, body);
  assert.equal(result.status, 200);
  assert.equal(result.json.medal, true, JSON.stringify(result.json));
  const all = async () => (await grade(fresh.revision, { all: '1' })).json;
  const grades = await all();
  assert.equal(grades[zone].medal, true);
  assert.equal(grades[keys.id].medal, false);
  await update({ t: 'cell', id: work, strokes: [] });
  await update({ t: 'cell', id: work, strokes: pen });
  assert.deepEqual((await all())[zone].passed, [], '擦掉再写回原算式，不能复活旧凭据');
  console.log('三代会员讲稿同进程切换通过，核对了题面更新、旧课回看、新题配音、过期交卷、独立批改和撤回');
} finally {
  await fake.close();
  await rm(home, { recursive: true, force: true });
}
