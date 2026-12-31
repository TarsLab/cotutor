/**
 * 语文跟学走一遍家庭接口：取进度、报步骤和笔迹、交卷、取配音、按住老师说话后盖印。
 * 用 tests/_book.ts 那本小书的语文园地一，脑、配音、认图都是本机替身。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { lessonBookOf } from './_book.ts';
import { installProseBook } from './_book-prose.ts';
import { startFakeChat } from './_fake-bailian-chat.ts';
import { startFakeTts } from './_fake-tts.ts';
import { writeKeys } from './_keys.ts';
import { kidSend } from './_kid-send.ts';
import { lessonInit, lessonPage } from '../src/board/lesson.ts';
import { lessonOpen } from '../src/board/lesson-fit.ts';
import { updateLesson } from '../src/runtime/journal/lesson-store.ts';

const home = mkdtempSync(join(tmpdir(), 'cotutor-prose-route-'));
process.env.HOME = home;
const chat = await startFakeChat({ reply: () => ({ text: '你讲得真清楚。' }) });
const tts = await startFakeTts();
process.env.COTUTOR_TTS_ENDPOINT = tts.url;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const tutor = 'chinese-tutor', now = new Date(2026, 11, 24, 10), date = '2026-12-24', file = '语文一年级下册.pdf';
try {
  const { root } = await initWorkspace({ slug: 'prose', grade: 2, dir: join(home, 'ws'), now });
  const config = join(root, 'cotutor.json'), cfg = JSON.parse(readFileSync(config, 'utf8'));
  cfg.runtimes.api = { api: 'bailian', model: 'qwen-test' };
  cfg.tutors[tutor].runtime = 'api';
  cfg.tutors[tutor].book = file;
  cfg.live = { ...cfg.live, voices: { ...cfg.live?.voices, [tutor]: 'Serena' } };
  writeFileSync(config, JSON.stringify(cfg));
  writeKeys(home, { payg: 'local-prose', workspaceId: 'ws-test' });
  const ws = loadWorkspace(root), { pdf, index } = await installProseBook(ws, file);
  let answer = '圆', calls = 0;
  const ctx = createContext(ws, { env: { ...process.env, COTUTOR_BRAIN_ENDPOINT: chat.baseURL }, now: () => now,
    look: async o => { calls++; assert.equal(o.image!.mime, 'image/png'); return { ok: true, text: answer, ms: 1 }; } });
  const wait = async () => { for (let i = 0; i < 200 && ctx.runner.running(tutor); i++) await new Promise(r => setTimeout(r, 10)); };
  const { thread } = await ctx.runner.send(tutor, { from: 'kid', text: '我想看课本', newThread: true, activity: { name: '课本', params: {} } });
  await wait();
  const lesson = await updateLesson(ws, tutor, date, thread, () => lessonOpen(lessonInit(), lessonBookOf(file, index), null, '语文园地一'));
  const page = lessonPage(lesson)!;
  assert.equal(page.kind, 'book');
  if (page.kind !== 'book') throw new Error();

  const { kidBookLines } = await import('../src/memory/textbook-zones.ts');
  const lines = await route('GET', '/api/kid/textbook/lines?' + new URLSearchParams({ b: page.src, p: page.pages[0] + '-' + page.pages.at(-1), e: page.entry ?? '' }), ctx);
  const { revision, zones: sent } = lines.json as ReturnType<typeof kidBookLines>;
  const material = JSON.stringify(sent);
  assert.ok(material.includes('比一比') && !/answers|勋章给你|只给老师|"hear"/.test(material), '孩子端拿到的分块没有答案');

  const base = { tutor, date, thread, base: page.id, revision };
  const call = (method: string, params: object = {}, body?: unknown, voice = false) =>
    route(method, '/api/kid/textbook/prose' + (voice ? '-voice' : '') + '?' + new URLSearchParams({ ...base, ...params } as Record<string, string>), ctx, body);
  // 自制课本即使同名同年级，也不能靠传入一本书的指纹或标题冒领挑战。
  const challenge = (params: Record<string, string>, body: unknown) =>
    route('POST', '/api/kid/textbook/first-unit?' + new URLSearchParams({ ...base, ...params }), ctx, body);
  assert.equal((await challenge({ base: '另一页' }, { op: 'view' })).status, 409);
  assert.equal((await challenge({ tutor: 'math-tutor' }, { op: 'open' })).status, 404);
  assert.equal((await challenge({ entry: '春夏秋冬@7' }, { op: 'open' })).status, 400);
  assert.equal((await challenge({}, { op: 'view', guided: 2 })).status, 400);
  const w = { page: '6', zone: 'w' }, l = { page: '7', zone: 'l' }, o = { page: '8', zone: 'o' };
  const brief = await route('GET', '/api/kid/textbook/lines?' + new URLSearchParams({
    b: page.src, p: page.pages[0] + '-' + page.pages.at(-1), e: page.entry ?? '', summary: '1',
  }), ctx);
  const summary = brief.json as ReturnType<typeof kidBookLines> & { outlines: Record<string, import('../src/schema/book-prose.ts').ProseOutline> };
  assert.equal(summary.revision, revision);
  assert.doesNotMatch(JSON.stringify(summary), /"boards"|"answers"|"coach"|"hear"|"ask"|"prose":/);
  assert.deepEqual(Object.keys(summary.outlines), ['6.w', '7.l', '8.o']);
  for (const target of [w, l, o]) {
    const response = await call('GET', target);
    assert.equal(response.status, 200);
    assert.equal(response.cacheControl, 'no-store');
    const full = sent.find(sheet => sheet.page === Number(target.page))!.zones.find(z => z.id === target.zone)!.prose!;
    assert.deepEqual(response.json, full);
    const { proseOutline } = await import('../src/schema/book-prose.ts');
    assert.deepEqual(summary.outlines[target.page + '.' + target.zone], proseOutline(full));
    assert.equal((await call('GET', { ...target, revision: '0'.repeat(16) })).status, 409);
  }
  assert.equal((await call('GET', { ...w, page: '7' })).status, 404);
  assert.equal((await call('GET', { page: '6' })).status, 404);
  const blank = { cells: {}, links: [], passed: [], done: false };
  const first = await call('GET');
  assert.equal(first.cacheControl, 'no-store');
  assert.deepEqual(first.json, { '6.w': blank, '7.l': blank, '8.o': blank });
  assert.equal((await call('GET', { revision: '0'.repeat(16) })).status, 409);
  assert.equal((await call('GET', { generation: '00000000-0000-4000-8000-000000000000' })).status, 409, '旧代缺失时不能串用当前课');
  assert.equal((await call('GET', { base: '别的书#1' })).status, 409);
  assert.equal((await call('GET', { thread: '../x' })).status, 400);
  assert.equal((await call('GET', { tutor: 'math-tutor' })).status, 404);
  assert.equal((await call('PUT', { page: '7', zone: 'w' }, { step: 'read' })).status, 404, '页和题都要对上');
  assert.equal((await call('PUT', w, { step: '没有' })).status, 400);
  assert.equal((await call('PUT', w, { passed: ['a'] })).status, 400, '孩子端不能自报做对');

  const ink = [[[200, 200], [800, 800]]];
  assert.equal(((await call('PUT', w, { step: 'trace' })).json as any).step, 'trace');
  for (const cell of ['a', 'b']) assert.equal((await call('PUT', w, { cell, strokes: ink })).status, 200);
  // 进门后家长临时配了模型，自学这一回仍只存本地。
  const local = (await call('POST', { ...w, local: '1' })).json as any;
  assert.equal(local.verdict, 'saved');
  assert.equal(local.progress.done, false);
  assert.deepEqual(local.progress.cells, { a: ink, b: ink });
  assert.deepEqual(((await call('GET')).json as any)['6.w'].saved, ['a', 'b']);
  assert.doesNotMatch(JSON.stringify(local), /review|feedback|answers|coach|勋章给你/);
  assert.equal(calls, 0);
  assert.equal((await call('PUT', o, { told: true })).status, 400);
  assert.equal((await call('PUT', o, { sealed: '伪造' })).status, 400);
  assert.deepEqual(((await call('GET')).json as any)['8.o'], blank);
  const parent = async () => {
    const res = await route('GET', '/api/parent/books/practice?' + new URLSearchParams({ file }), ctx);
    assert.equal(res.status, 200);
    return (res.json as any).rows.map(({ page, zone, practiced, checked, pending }: any) => [page, zone, practiced, checked, pending]);
  };
  assert.deepEqual(await parent(), [[6, 'w', 2, 0, 2]]);
  answer = '园\n元';
  const retry = (await call('POST', w)).json as any;
  assert.equal(retry.verdict, 'retry');
  assert.deepEqual(retry.progress.passed, ['a']);
  assert.ok(retry.feedback.voice);
  assert.ok(!('text' in retry) && !JSON.stringify(retry).includes('圆桌'));
  const heard = await route('GET', '/api/kid/textbook/prose-voice?' + new URLSearchParams({ tutor, feedback: retry.feedback.voice }), ctx);
  assert.equal(heard.contentType, 'audio/mpeg');
  assert.equal(tts.requests.at(-1)!.text, retry.feedback.text);
  answer = '圆';
  assert.equal(((await call('POST', w)).json as any).progress.done, true);
  assert.equal(((await call('PUT', l, { links: [['l2', 'r1']] })).json as any).done, false, '交了才算');
  assert.equal(((await call('POST', l)).json as any).verdict, 'correct');
  assert.equal((await call('POST', o)).status, 400);

  // 配音只按编号取，念哪一句由服务端定
  const beforeVoice = tts.requests.length;
  assert.equal((await call('GET', { ...w, line: 'trace', cached: '1' }, undefined, true)).status, 204);
  assert.equal(tts.requests.length, beforeVoice, '即使能合成，探测跟学配音也只查本地');
  assert.equal((await call('GET', { ...w, line: 'trace' }, undefined, true)).status, 200);
  assert.equal((await call('GET', { ...w, line: 'trace', cached: '1' }, undefined, true)).status, 200);
  assert.equal(tts.requests.at(-1)!.text, '上面是口。');
  assert.match(JSON.stringify(tts.requests.at(-1)!.pronunciation), /kou3/);
  for (const [line, say] of [['ask', '按住我，说给我听。'], ['bird', '喜鹊']]) {
    assert.equal((await call('GET', { ...o, line }, undefined, true)).status, 200);
    assert.equal(tts.requests.at(-1)!.text, say);
  }
  // 同一课原声已有缓存，仍须优先使用本课、本步和指定发音都匹配的新录音。
  const { readManifest, writeManifest } = await import('../src/app/cli/shipped.ts');
  const { cardVoice } = await import('../src/schema/index.ts');
  const digest = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex');
  const clip = Buffer.alloc(480);
  clip.set([0xff, 0xf3, 0xe4, 0xc0]);
  const items = [{ scene: 'prose', requestSha256: digest(JSON.stringify([6, 'w', 'trace', '上面是口。', [['口', 'kou3']]])), sha256: digest(clip) }];
  const info = { grade: 2, bookSha256: digest(pdf), voice: cardVoice(ws.config.tutors, tutor)!, revision: 1 };
  const raw = JSON.stringify({ ...info, version: 1, items, reviewedAt: '2026-12-22T11:00:00+08:00' });
  const hash = digest(raw), dir = join(root, '.cotutor', 'grade-audio', hash);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'manifest.json'), raw);
  writeFileSync(join(dir, digest(clip) + '.mp3'), clip);
  const shipped = await readManifest(root);
  await writeManifest(root, { ...shipped, gradeAudio: [{ ...info, name: 'test', hash, count: 1 }] });
  const dubbed = () => call('GET', { ...w, line: 'trace' }, undefined, true);
  assert.deepEqual(readFileSync((await dubbed()).file!), clip);
  writeFileSync(join(dir, digest(clip) + '.mp3'), '坏');
  assert.equal((await dubbed()).status, 204, '已审录音损坏不能回落到未审音频');
  await writeManifest(root, shipped);
  for (const [at, line] of [[w, 'ask'], [w, '没有'], [o, 'complete']] as const) assert.equal((await call('GET', { ...at, line }, undefined, true)).status, 404);
  assert.equal((await call('PUT', { ...w, line: 'trace' }, {}, true)).status, 404);

  // 按住老师说话：说到了题里的内容才盖印
  const say = async (text: string, key: string, prose: object) => {
    const sent = await kidSend(ctx, tutor, { text, thread, practice: { base: page.id, key, revision, prose } });
    assert.equal(sent.status, 202, JSON.stringify(sent));
    await wait();
    return JSON.stringify(chat.requests.at(-1)!.messages.at(-1));
  };
  const stamped = async () => ((await call('GET')).json as any)['8.o'].done;
  const guide = await say('这个字怎么读', '6.w', { zone: 'w', phase: 'guide', step: 'read' });
  assert.match(guide, /公园是一块地方/);
  assert.doesNotMatch(guide, /圆桌的圆填圆/);
  await say('这个故事怎么讲', '8.o', { zone: 'o', phase: 'do' });
  assert.equal(await stamped(), false);
  await say('喜鹊在做窝', '8.o', { zone: 'o', phase: 'do', closed: true });
  assert.equal(await stamped(), false, '收起以后说的不算');
  const told = await say('喜鹊在做窝，寒号鸟在睡觉', '8.o', { zone: 'o', phase: 'do' });
  assert.match(told, /不打分/);
  assert.equal(await stamped(), true);
  assert.deepEqual(await parent(), [[6, 'w', 2, 2, 0], [7, 'l', 1, 1, 0], [8, 'o', 1, 1, 0]]);
  assert.equal(((await call('GET')).json as any)['6.w'].done, true, '几道题的进度一起取回');
  console.log('语文跟学的进度、交卷、配音、答案保护和盖印接口通过');
} finally {
  await chat.close();
  await tts.close();
  rmSync(home, { recursive: true, force: true });
}
process.exit(0);
