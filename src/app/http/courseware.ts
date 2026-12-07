/**
 * 家长的 /courseware 管理发布和草稿，孩子只有 /upload、/state、/select 和两种逐页图片。
 * 孩子端重新查课件.md，连旧地址也要在出图后再核一次。两端都不提供原件下载。
 */
import type { IncomingMessage } from 'node:http';
import { readFile } from 'node:fs/promises';
import { KID_IMAGE_LIMIT } from '../../schema/index.ts';
import { UsageError } from '../../shared/errors.ts';
import { localDate } from '../../shared/time.ts';
import { courseImage } from '../../memory/course-pages.ts';
import { courseSource, courseWrite, deleteCourse, findCourse, listCourses, readDraft, receiveCourse, saveCourse } from '../../memory/courseware.ts';
import { tutorOrder, usableActivity } from '../../runtime/home/store.ts';
import { courseLesson, publicLesson } from '../../runtime/courseware.ts';
import { tutorColors } from '../../ui/shared/tutor-color.ts';
import { patchConfig } from '../workspace.ts';
import type { AppContext, RouteResult } from './app.ts';

const missing = { status: 404, json: { error: 'not_found' } };
const ok = (json: unknown): RouteResult => ({ status: 200, json });

async function formOf(req: IncomingMessage | undefined, body: unknown, kid: boolean) {
  if (body instanceof FormData) return body;
  if (!req) throw new UsageError('请选择文件');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > (kid ? 60 : 512) * 1024 * 1024) throw new UsageError('文件太大，请缩小后再传');
    chunks.push(chunk);
  }
  const res = new Response(Buffer.concat(chunks), { headers: { 'content-type': req.headers['content-type'] ?? '' } });
  return res.formData().catch(() => { throw new UsageError('没有收到完整的文件'); });
}

export async function coursewareRoute(method: string, url: URL, ctx: AppContext, body: unknown, upload?: IncomingMessage): Promise<RouteResult> {
  const { ws } = ctx;
  const kid = url.pathname.startsWith('/api/kid/');
  const path = url.pathname.split('/').slice(4).join('/');
  const q = url.searchParams;
  const data = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  const id = String(data.id ?? q.get('id') ?? '');
  const tutor = String(data.tutor ?? q.get('tutor') ?? '');
  const draft = !kid && (data.draft === true || q.get('draft') === '1');
  const enabled = async (name: string) => {
    const t = ws.config.tutors[name];
    return !!t?.enabled && !t.hidden && (await usableActivity(ws, name, '看课件'))?.base === 'courseware';
  };
  const album = ws.config.kid.coursewareAlbum !== false;
  if (method === 'GET' && !kid && !path) {
    const tutors = [], colors = tutorColors(ws.config.tutors);
    for (const name of tutorOrder(ws)) {
      const t = ws.config.tutors[name];
      if (await enabled(name)) tutors.push({ name, display: t.display, subject: t.subject, color: colors[name] });
    }
    return ok({ tutors, album, items: (await listCourses(ws)).map(c => c.record) });
  }
  if (method === 'PATCH' && !kid && !path && typeof data.album === 'boolean') {
    await patchConfig(ws, { kid: { coursewareAlbum: data.album } }, { also: ['kid'] });
    return ok({ album: data.album });
  }
  if (path === 'upload' && method === 'POST') {
    const form = await formOf(upload, body, kid);
    const files = form.getAll('files').filter((v): v is File => typeof v !== 'string');
    const owner = String(form.get('tutor') ?? '');
    if (!await enabled(owner)) return missing;
    if (kid && (!album || files.length > KID_IMAGE_LIMIT || files.some(f => !f.type.startsWith('image/')))) return missing;
    if (files.some(f => /\.pptx?$/i.test(f.name))) throw new UsageError('请在 WPS、PowerPoint 或 Keynote 里另存成 PDF 再传');
    return courseWrite(async () => {
      if (!kid) return ok(await receiveCourse(ws, files, owner, 'parent', ctx.now()));
      const key = String(form.get('key') ?? '');
      if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key)) return missing;
      const existing = await findCourse(ws, key);
      if (existing) return existing.record.by === 'kid' && existing.record.tutor === owner ? ok({ id: key }) : missing;
      const rec = await receiveCourse(ws, files, owner, 'kid', ctx.now(), key);
      const item = await readDraft(ws, key);
      if (!item) return missing;
      await saveCourse(ws, item, rec.name, owner, rec.pages, true);
      return ok({ id: key });
    });
  }
  if (!kid && !path && (method === 'PUT' || method === 'DELETE')) {
    return courseWrite(async () => {
      const item = draft ? await readDraft(ws, id) : await findCourse(ws, id);
      if (!item || item.record.id !== id) return missing;
      if (item.record.revision !== data.revision) throw new UsageError('课件已改过，请刷新后再试');
      if (method === 'DELETE') {
        await deleteCourse(ws, item);
        return ok({ ok: true });
      }
      if (typeof data.name !== 'string' || !Array.isArray(data.pages) || !await enabled(tutor)) return missing;
      return ok(await saveCourse(ws, item, data.name, tutor, data.pages, draft));
    });
  }
  if (method === 'GET' && (path === 'thumb' || path === 'page')) {
    const n = Number(q.get('p'));
    if (!Number.isInteger(n) || n < 1 || (kid && !await enabled(tutor))) return missing;
    const render = async (fromDraft: boolean) => {
      const item = fromDraft ? await readDraft(ws, id) : await findCourse(ws, id, kid ? tutor : undefined);
      if (!item || item.record.id !== id || n > item.record.total) return missing;
      if (kid && (!item.record.pages.includes(n) || q.get('v') !== item.record.revision)) return missing;
      const file = await courseImage(await courseSource(ws, item), n, path === 'thumb');
      const body = await readFile(file);
      if (kid && (await findCourse(ws, id, tutor))?.record.revision !== item.record.revision) return missing;
      return { status: 200, contentType: 'image/jpeg', cacheControl: 'no-store', body };
    };
    // 保存草稿和正在出图的请求可能交错，发布完成后从新位置取。
    const result = await render(draft).catch(() => missing);
    return draft && result === missing ? await render(false).catch(() => missing) : result;
  }
  if (kid && ((method === 'GET' && path === 'state') || (method === 'POST' && path === 'select'))) {
    const thread = String(data.thread ?? q.get('thread') ?? '');
    const date = String(data.date ?? q.get('date') ?? '');
    if (date !== localDate(ctx.now()) || !/^\d{4}-\d+$/.test(thread) || !await enabled(tutor)) return missing;
    if (method === 'POST' && (!Array.isArray(data.pages) || typeof data.base !== 'string')) return missing;
    const choice = method === 'POST' ? { base: String(data.base), pages: data.pages as number[] } : undefined;
    const state = await courseLesson(ws, tutor, date, thread, { choice });
    if (!state) return ok({ lesson: null });
    if (!choice && q.get('base') === state.lesson.at) return ok({ same: true });
    return ok({ lesson: publicLesson(state.lesson), pages: state.pages });
  }
  return missing;
}
