/**
 * 孩子课本题名气泡和视频取流共用。合篇和独立打开时题名块序号不同，
 * 只从服务端重建的题名找作品，按原书指纹和目录键取家庭本地成片。互动场景按这版插图定位。
 */
import { createHash } from 'node:crypto';
import { constants, lstat, open } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { bookReadTexts, zoneBlocks } from '../../chalk/index.ts';
import { bookLessonKey, type BookIndex, type BookLesson, type BookPage, type BookScene, type ZonePage } from '../../schema/index.ts';

const LUSHAN_BOOK = '0d1f2132731d53ff3ded1d3c1faee325f527dca1a081b9e18a6256a8d8924b9a';
const LUSHAN_ENTRY = '望庐山瀑布@45';
const CANVAS_LIMIT = 8 * 1024 * 1024;
const png = z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/);
const mp3 = z.string().regex(/^data:audio\/mpeg;base64,[A-Za-z0-9+/]+={0,2}$/);
const canvasPack = z.object({ version: z.literal(1), sheet: png, ink: png, voice: mp3, far: mp3, near: mp3 }).strict();

/** 点开才读包。只允许内嵌图像和声音，绘制代码由孩子页自带。 */
export async function readFilmCanvas(file: string) {
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0)).catch(() => null);
  if (!handle) return null;
  try {
    const st = await handle.stat();
    if (!st.isFile() || !st.size || st.size > CANVAS_LIMIT) return null;
    const data = Buffer.alloc(st.size);
    if ((await handle.read(data)).bytesRead !== st.size) return null;
    return canvasPack.parse(JSON.parse(data.toString('utf8')));
  } catch { return null; }
  finally { await handle.close(); }
}

/** 只在开原页动画时核对素材。全屏影片、配音和备课都不进这个响应。 */
export async function readLandscape(file: string, scene?: BookScene) {
  const pack = await readFilmCanvas(file);
  if (!pack) return null;
  const { version, ink, far, near } = pack;
  if (!scene) return { version, ink, far, near };
  for (const key of ['ink', 'far', 'near'] as const) {
    const digest = createHash('sha256').update(pack[key].split(',')[1], 'base64').digest('hex');
    if (digest !== scene.assets[key]) return null;
  }
  return { version, ink, far, near, design: scene.design };
}

export async function bookFilm(root: string, index: BookIndex, entry: BookLesson, pages: BookPage[], zones: ZonePage[], k: number): Promise<{ video?: string; canvas?: string; scene?: BookScene } | null> {
  const sha = index.sha256;
  if (index.layout !== 'prose' || !sha || !/^[a-f0-9]{64}$/.test(sha)) return null;
  const part = bookReadTexts(pages, zoneBlocks(pages, zones, index.layout), index.layout)[k];
  if (!part || part.no !== 0 || part.label) return null;
  const lesson = index.lessons.find(l => (l === entry || (l.parent === entry.title && l.part)) &&
    l.pages[0] === part.line.n && l.title === part.sents[0]);
  if (!lesson || /[/:\\\0]/.test(lesson.title)) return null;
  let dir = root;
  for (const segment of ['.cotutor', 'book-films', sha]) {
    dir = join(dir, segment);
    if (!(await lstat(dir).catch(() => null))?.isDirectory()) return null;
  }
  const key = bookLessonKey(lesson), video = join(dir, key + '.mp4');
  const st = await lstat(video).catch(() => null);
  const clip = st?.isFile() && st.size ? { video } : null;
  if (sha === LUSHAN_BOOK && key === LUSHAN_ENTRY) {
    const canvas = join(dir, key + '.canvas.json');
    const pack = await lstat(canvas).catch(() => null);
    // 原页动画沿用课本朗读，仅依赖插画和水声，不要求家里另有一部成片。
    if (pack?.isFile() && pack.size > 0 && pack.size <= CANVAS_LIMIT) {
      // 取打开这页时的安装代次。原字过滤和底图只核对过这份原件，不能借给同名的另一版。
      const scene = zones.find(p => p.page === part.line.n)?.scene;
      if (scene && (scene.page !== part.line.n || scene.entry !== key)) return clip;
      return { ...clip, canvas, ...(scene && { scene }) };
    }
  }
  return clip;
}
