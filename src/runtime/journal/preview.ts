/**
 * 话题的预览图:课本把窗中央的 PDF 页码记在一节课里；其他页由舞台导一张小图交上来,存成 <date>.<话题>.preview.jpg,只留最新一张;
 * 首页续着的册用它。还没有预览图就拿孩子发的最后一张照片。
 */
import { mkdir, rename, stat, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { conversationFiles, threads, type Workspace } from '../../schema/index.ts';
import { jpegFromDataUrl } from '../../shared/jpeg.ts';
import { lessonPage } from '../../board/lesson.ts';
import { updateLesson } from './lesson-store.ts';
import { readIndex } from './store.ts';

/** 预览图的 base64 最多多长(舞台导的长边 480,几十 KB;放宽到一张清楚的大图) */
export const PREVIEW_B64_MAX = 400_000;

/** 只给当天已有的话题存预览。课本页码必须属于现在铺的这一课，其他页只收 JPEG。 */
export async function writePreview(ws: Workspace, tutor: string, date: string, thread: string, preview: { page?: unknown; pdfPage?: unknown; image?: unknown }): Promise<boolean> {
  if (!thread) return false;
  const index = await readIndex(ws, tutor, date).catch(() => null);
  if (!index || !threads(index.messages).includes(thread)) return false;
  if (index.messages[threads(index.messages).indexOf(thread)]?.base === 'courseware') return false;
  if ('pdfPage' in preview) {
    const { pdfPage: n, page } = preview;
    if (typeof n !== 'number' || !Number.isInteger(n) || typeof page !== 'string') return false;
    const saved = await updateLesson(ws, tutor, date, thread, (l) => {
      const p = lessonPage(l);
      return p?.kind === 'book' && p.id === page && p.pages.includes(n) && l.pdfPage !== n ? { ...l, pdfPage: n } : l;
    });
    return saved.at === page && saved.pdfPage === n;
  }
  const buf = jpegFromDataUrl(preview.image, PREVIEW_B64_MAX);
  if (!buf) return false;
  const file = conversationFiles(ws.dirs.conversations, tutor, date).preview(thread);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(`${file}.tmp`, buf);
  await rename(`${file}.tmp`, file);
  return true;
}

/** 这个话题的预览图在哪、什么时候存的(毫秒,孩子端拿它破缓存);没有 → null */
export async function previewOf(ws: Workspace, tutor: string, date: string, thread: string): Promise<{ file: string; mtime: number } | null> {
  const file = conversationFiles(ws.dirs.conversations, tutor, date).preview(thread);
  const st = await stat(file).catch(() => null);
  return st?.isFile() ? { file, mtime: Math.round(st.mtimeMs) } : null;
}
