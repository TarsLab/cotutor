/**
 * 检查作业定稿时，只给本批照片准备排字函数。把孩子在屏上新画的笔也印到临时缩图里，原件留在册里不改。
 * 一张一张解码，某张取不到或尺寸变了，只有那张的答案改走白纸条。
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { homeworkPaper, lessonPage, photoDay } from '../board/lesson.ts';
import { photoAnswerPlacer } from '../board/photo-answer-place.ts';
import type { Lesson, Workspace } from '../schema/index.ts';
import { imageSize } from '../shared/jpeg.ts';

export async function answerPlacers(ws: Workspace, lesson: Lesson, photos: readonly string[]): Promise<Map<string, ReturnType<typeof photoAnswerPlacer>>> {
  const result = new Map<string, ReturnType<typeof photoAnswerPlacer>>();
  const page = lessonPage(lesson);
  if (page?.kind !== 'photo' || !page.day || !photos.length) return result;
  const canvas = await import('@napi-rs/canvas').catch(() => null);
  if (!canvas) return result;
  const { boxes } = homeworkPaper(page.photos, page.day, page.origin, page.cardRuns);
  const batch = new Set(photos);
  for (const [i, ph] of page.photos.entries()) {
    if (!batch.has(ph.src) || photoDay(ph, page.day) !== page.day) continue;
    try {
      const bytes = await readFile(join(ws.root, ph.src));
      const size = imageSize(bytes);
      if (!size || size.w !== ph.w || size.h !== ph.h || size.w * size.h > 16_000_000) continue;
      const scale = Math.min(1, 960 / Math.max(ph.w, ph.h));
      const width = Math.round(ph.w * scale), height = Math.round(ph.h * scale);
      if (!width || !height) continue;
      const image = await canvas.loadImage(bytes);
      if (image.width !== ph.w || image.height !== ph.h) continue;
      const ctx = canvas.createCanvas(width, height).getContext('2d');
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(image, 0, 0, width, height);

      // 纸条展开时的空隙不进原笔坐标。照片顶端要算进日期、字卡和翻出旧照片留下的偏移。
      const [, top, , bottom] = boxes[i];
      ctx.scale(width / 1000, height / (bottom - top));
      ctx.lineWidth = 5;
      ctx.lineCap = ctx.lineJoin = 'round';
      for (const line of page.kid.ink) {
        if (line.every(([, y]) => y < top - 3) || line.every(([, y]) => y > bottom + 3)) continue;
        ctx.beginPath();
        ctx.moveTo(line[0][0], line[0][1] - top);
        if (line.length === 1) ctx.lineTo(line[0][0] + 0.1, line[0][1] - top);
        for (let j = 1; j < line.length; j++) ctx.lineTo(line[j][0], line[j][1] - top);
        ctx.stroke();
      }
      result.set(ph.src, photoAnswerPlacer(width, height, ctx.getImageData(0, 0, width, height).data));
    } catch {
      // 某张原件刚被挪走或无法解码，继续处理同批其余照片。
    }
  }
  return result;
}
