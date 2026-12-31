/**
 * 没有老师通话的家庭也能在课本原页写字。走孩子端接口，使用合成索引和原件指纹，
 * 确认只进门的话题清掉后，笔迹仍按原页找回。两台设备可以从不同课写同一张纸。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Lesson } from '../src/schema/index.ts';
import { bookIndexOf } from './_book.ts';
import { lessonPage } from '../src/board/lesson.ts';

const home = await mkdtemp(join(tmpdir(), 'cotutor-book-ink-route-'));
process.env.HOME = process.env.USERPROFILE = home;
delete process.env.COTUTOR_WORKSPACE;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const { rememberBook } = await import('../src/runtime/journal/book-last.ts');
const { lessonFile } = await import('../src/runtime/journal/lesson-store.ts');
const { readIndex } = await import('../src/runtime/journal/store.ts');
const now = new Date(2026, 11, 31, 10), date = '2026-12-31';
const zh = '语文二年级上册.pdf', en = '英语二年级上册.pdf';
const tablet = 'a'.repeat(12), phone = 'b'.repeat(12);
try {
  const { root } = await initWorkspace({ slug: 'book', grade: 2, dir: join(home, 'ws'), now });
  const start = () => createContext(loadWorkspace(root), { now: () => now });
  let ctx = start();
  assert.equal(ctx.bailian.status().ready, false);
  const cache = join(root, '.cotutor', 'textbooks');
  await mkdir(ctx.ws.paths.textbooks, { recursive: true });
  await mkdir(cache, { recursive: true });
  async function install(file: string, revision = '') {
    const pdf = Buffer.from('%PDF-' + file + revision);
    const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
    const index = { ...bookIndexOf(), file, sha, layout: file === zh ? 'prose' : 'english' };
    await writeFile(join(ctx.ws.paths.textbooks, file), pdf);
    await writeFile(join(cache, sha + '.json'), JSON.stringify(index));
    await rememberBook(ctx.ws, file, '古诗两首', now);
    return createHash('sha256').update(pdf).digest('hex');
  }
  const source = await install(zh);
  const foreign = await install(en);
  async function enter(device: string, file = zh) {
    const tutor = file === zh ? 'chinese-tutor' : 'english-tutor';
    const via = { button: file === zh ? 'textbook' : 'englishTextbook', book: file };
    const r = await route('POST', '/api/kid/enter?tutor=' + tutor, ctx, { via }, 'anon', { device });
    assert.equal(r.status, 200, JSON.stringify(r.json));
    const { thread } = r.json as { thread: string };
    const query = new URLSearchParams({ tutor, date, thread });
    const page = async () => {
      const response = await route('GET', '/api/kid/lesson?' + query, ctx);
      const { lesson } = response.json as { lesson: Lesson };
      assert.ok(!('lastBookSave' in lesson), '孩子端不取保存回执');
      const p = lessonPage(lesson);
      assert.ok(p?.kind === 'book' && p.notebook && p.kid.noted, '进门即从原件恢复笔迹');
      return p;
    };
    const board = async (base: string, args: object) => {
      const result = await route('POST', '/api/kid/textbook/board?' + query, ctx, { base, thread, ...args });
      assert.deepEqual(result.json, { saved: true });
    };
    const leave = async () => {
      const result = await route('POST', '/api/kid/leave?tutor=' + tutor, ctx, { thread });
      assert.deepEqual(result.json, { gone: true });
    };
    return { page, board, leave, thread };
  }

  const first = await enter(tablet);
  const p = await first.page();
  assert.equal(p.notebook!.source, source);
  assert.deepEqual(p.pages, [4, 5]);
  const y = p.notebook!.tops[1];
  const cell = { k: 'cell', id: '5.1', strokes: [[[10, 12]]] };
  await first.board(p.id, cell);
  await first.board(p.id, { k: 'stroke', pts: [[12, y + 20], [16, y + 30]] });
  await first.leave();
  assert.deepEqual((await readIndex(ctx.ws, 'chinese-tutor', date)).messages, []);
  assert.deepEqual(JSON.parse(await readFile(join(root, 'book-ink', source, '5.json'), 'utf8')), {
    ink: [[[12, 20], [16, 30]]], cells: { '5.1': cell.strokes },
  });

  ctx = start();
  const a = await enter(tablet), b = await enter(phone);
  assert.notEqual(a.thread, b.thread);
  assert.deepEqual((await a.page()).kid.ink, [[[12, y + 20], [16, y + 30]]]);
  await b.board(p.id, { k: 'open', title: '春晓' });
  const single = await b.page();
  assert.deepEqual(single.pages, [5]);
  assert.equal(single.notebook!.unitStart, undefined);
  assert.deepEqual(single.kid.ink, [[[12, 20], [16, 30]]]);
  assert.deepEqual(single.kid.cells, { '5.1': cell.strokes });
  await Promise.all([
    a.board(p.id, { k: 'stroke', pts: [[99, y + 4]] }),
    b.board(single.id, { k: 'editInk', op: 'clear', target: '5' }),
  ]);
  await a.leave();
  const reopened = await enter(tablet);
  assert.notEqual(reopened.thread, b.thread, '同一分钟删掉前一个话题再进门，不占用仍在另一台设备打开的话题号');
  const last = await reopened.page();
  assert.deepEqual(last.kid.ink, [[[99, 4]]], '另一台设备清空时只擦掉自己看过的笔');
  await b.board(single.id, { k: 'editInk', op: 'restore', target: '5' });
  await b.leave();
  await reopened.leave();
  const query = new URLSearchParams({ b: zh, e: single.entry!, p: '5-5', source });
  const ink = () => route('GET', '/api/kid/textbook/ink?' + query, ctx);
  assert.deepEqual((await ink()).json, { ink: [[[99, 4]], [[12, 20], [16, 30]]], cells: { '5.1': cell.strokes } });

  const replacement = await install(zh, '修订');
  assert.equal((await ink()).status, 404);
  const fresh = await enter(tablet);
  const newPage = await fresh.page();
  assert.equal(newPage.notebook!.source, replacement);
  assert.deepEqual(newPage.kid.ink, []);
  assert.deepEqual(newPage.kid.cells, {});
  await fresh.leave();

  const english = await enter(tablet, en);
  const englishPage = await english.page();
  assert.equal(englishPage.notebook!.source, foreign);
  const dir = join(root, 'book-ink', foreign);
  await writeFile(dir, '模拟写不进笔迹目录');
  const url = '/api/kid/textbook/board?tutor=english-tutor&date=' + date + '&save=' + 'a'.repeat(32);
  const mark = (x = 25) => route('POST', url, ctx, { base: englishPage.id, thread: english.thread, k: 'stroke', pts: [[x, 91]] });
  await assert.rejects(mark(), /课本笔迹未能保存/);
  await rm(dir);
  // 原页先落盘，课状态后落盘。只挡后一次写入，服务重启再补课状态也不能把这一笔画两次。
  const tmp = lessonFile(ctx.ws, 'english-tutor', date, english.thread) + '.tmp';
  await mkdir(tmp);
  await assert.rejects(english.board(englishPage.id, { k: 'open', title: '春晓' }), /课本翻页未能保存/);
  await assert.rejects(mark(), /课本笔迹未能保存/);
  assert.deepEqual(JSON.parse(await readFile(join(dir, '4.json'), 'utf8')).ink, [[[25, 91]]]);
  await rm(tmp, { recursive: true });
  ctx = start();
  const pending = await Promise.all([mark(), mark()]);
  for (const r of [...pending, await mark()]) assert.deepEqual(r.json, { saved: true });
  ctx = start();
  assert.equal((await mark(26)).status, 409, '同一个回执编号不能改成另一笔');
  assert.deepEqual((await mark()).json, { saved: true });
  assert.deepEqual((await english.page()).kid.ink, [[[25, 91]]]);
  await english.leave();
  const next = await enter(phone, en);
  assert.deepEqual((await next.page()).kid.ink, [[[25, 91]]]);
  // 上一台没来得及发离开，空闲超过续课时限后，下次进门可以清掉。
  now.setHours(now.getHours() + 3);
  const end = await enter(tablet, en);
  await end.leave();
  assert.deepEqual((await readIndex(ctx.ws, 'english-tutor', date)).messages, []);
  console.log('语文、英语原页无通话落笔、重启、换册、双设备和写入失败通过');
} finally {
  await rm(home, { recursive: true, force: true });
}
