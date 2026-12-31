/**
 * 孩子端 POST /api/kid/textbook/board?tutor&date[&save]。同一笔在收到回执前只用一个 save。
 * 连接中途断开时，重发可能早于上一次写完，也可能晚于写完。内存保留近期回执，重启后由课页和笔迹文件认领最后一次写入，
 * 不缓存原笔、照片或答案。旧客户端和有独立版本号的答卷仍可不带 save。
 */
import { createHash } from 'node:crypto';
import { lessonPage } from '../../board/lesson.ts';
import { readBookInk } from '../../runtime/journal/book-ink.ts';
import { readLesson } from '../../runtime/journal/lesson-store.ts';
import type { AppContext, RouteResult } from './app.ts';

type Receipt = { digest: string; result: Promise<boolean>; done?: boolean };
const receipts = new WeakMap<AppContext, Map<string, Receipt>>();

export async function bookBoard(ctx: AppContext, tutor: string, date: string, body: Record<string, unknown> & { thread: string },
  save: string | null): Promise<RouteResult> {
  const lesson = await readLesson(ctx.ws, tutor, date, body.thread);
  const page = lessonPage(lesson);
  if (page?.kind !== 'book' || page.id !== body.base) return { status: 409, json: { error: 'page_changed' } };
  const write = async (stamp?: { id: string; digest: string }) => Boolean(await ctx.runner.boardEvent(tutor, date, body, stamp));
  if (save !== null) {
    if (!/^[0-9a-f]{32}$/.test(save) || !['stroke', 'editInk', 'wipe'].includes(String(body.k)))
      return { status: 400, json: { error: 'bad_request' } };
    const recent = receipts.get(ctx) ?? new Map<string, Receipt>();
    receipts.set(ctx, recent);
    const digest = createHash('sha256').update(JSON.stringify([tutor, date, body])).digest('hex');
    if (lesson.lastBookSave?.id === save) return lesson.lastBookSave.digest === digest
      ? { status: 200, json: { saved: true } } : { status: 409, json: { error: 'save_conflict' } };
    const prior = recent.get(save);
    if (prior && prior.digest !== digest) return { status: 409, json: { error: 'save_conflict' } };
    if (prior) return { status: 200, json: { saved: await prior.result } };
    const receipt: Receipt = { digest, result: write({ id: save, digest }) };
    recent.set(save, receipt);
    // 写盘失败仍允许重试。只回收已经完成的请求，避免慢写时同一笔再次进队。
    try {
      const saved = await receipt.result;
      receipt.done = true;
      for (const [id, item] of recent) {
        if (recent.size <= 512) break;
        if (item.done) recent.delete(id);
      }
      return { status: 200, json: { saved } };
    } catch (e) {
      recent.delete(save);
      throw e;
    }
  }
  const saved = await write();
  const edit = body.edit;
  if (!saved && body.k === 'cell' && edit && typeof edit === 'object' && 'scope' in edit && typeof body.id === 'string' &&
      page.kid.answerBases?.[body.id]?.scope === edit.scope) {
    const ink = await readBookInk(ctx.ws.root, page);
    const base = ink.answerBases?.[body.id];
    if (base && base.scope === edit.scope)
      return { status: 200, json: { saved, current: { base, strokes: ink.cells[body.id] ?? [] } } };
  }
  return { status: 200, json: { saved } };
}
