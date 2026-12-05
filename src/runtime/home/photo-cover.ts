/**
 * 首页照片册封面上那张冲印的照片：最近一张裁到认出字的那一片(`coverBox`)，缩成长边 640 的 JPEG，
 * 存 `.cotutor/photo-covers/<指纹>.jpg`，第一次有人要时才做。
 * 原图 800K 上下，首页一打开平板要拉好几张，没下完的只画出上半截(2026-12-05 iPad 截图)；桌边、手指也裁掉。
 * 指纹取照片路径、大小、改动时间和裁的框：认字认完、家长换了照片都换一张。能重新生成，不拷进 sandbox。
 * 认字结果在 captures 里同名那张旁边；那张和册里这张大小不同(两册同名异图)就不裁。
 */
import { createHash } from 'node:crypto';
import { mkdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import type { Box, Workspace } from '../../schema/index.ts';
import { cropPhotoDetail } from '../../media/photo-detail.ts';
import { readWords } from '../../scenes/photo-words/store.ts';
import { coverBox } from '../../shared/photo-box.ts';

/** 封面上那张的长边(像素):iPad 上方砖里的照片宽 250 点上下，两倍屏够用 */
const COVER_LONG = 640;
/** 照片的宽高比夹在这里：再高、再宽的照片放进封面只剩一条 */
const COVER_RATIO = [0.62, 1.6] as const;

async function cropOf(ws: Workspace, size: number, day: string, name: string): Promise<Box | null> {
  const capture = join(ws.paths.captures, day, name);
  if ((await stat(capture).catch(() => null))?.size !== size) return null;
  const words = await readWords(capture);
  if (words?.state !== 'done') return null;
  return coverBox([...(words.lines ?? []), ...(words.questions ?? []), ...words.items.filter((i) => i.box)].map((x) => x.box!));
}

/** 册里一张照片(vault 里的路径)做封面的指纹和裁的框；照片不在 = null */
export async function photoCoverKey(ws: Workspace, file: string, day: string, name: string): Promise<{ key: string; box: Box | null } | null> {
  const st = await stat(file).catch(() => null);
  if (!st?.isFile()) return null;
  const box = await cropOf(ws, st.size, day, name);
  const key = createHash('sha1').update(`${file}|${st.size}|${Math.round(st.mtimeMs)}|${box?.join(',') ?? ''}`).digest('hex').slice(0, 16);
  return { key, box };
}

/** 封面那张的文件，还没做就现做；做不出(解不开、太大)就给原图 */
export async function photoCoverFile(ws: Workspace, file: string, day: string, name: string): Promise<string | null> {
  const got = await photoCoverKey(ws, file, day, name);
  if (!got) return null;
  const dir = join(ws.root, '.cotutor', 'photo-covers'), dest = join(dir, `${got.key}.jpg`);
  if ((await stat(dest).catch(() => null))?.isFile()) return dest;
  await mkdir(dir, { recursive: true });
  const ok = await cropPhotoDetail({ photo: file, box: got.box ?? [0, 0, 1000, 1000], margin: 0, dest, long: COVER_LONG, quality: 82, ratio: COVER_RATIO }).catch(() => false);
  return ok ? dest : file;
}
