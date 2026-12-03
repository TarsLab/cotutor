/** 视频课后翻练习的 HTTP 测试与浏览器探针共用。在临时 workspace 复用已有的平均分测试视频，现画一页分饼干的题。 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Workbook } from '../src/schema/index.ts';
import { encodePng } from '../src/ui/shared/png.ts';

export const PRACTICE_VIDEO = 'pingjunfen-practice';
export const PRACTICE_BOOK = '分饼干';

export function writePracticeLecture(lectures: string): void {
  const source = new URL('./fixtures/lectures/2026-10-06-pingjunfen/', import.meta.url);
  const dir = join(lectures, PRACTICE_VIDEO);
  mkdirSync(dir, { recursive: true });
  copyFileSync(new URL('video.mp4', source), join(dir, 'video.mp4'));
  const doc = readFileSync(new URL('lecture.md', source), 'utf8');
  writeFileSync(join(dir, 'lecture.md'), doc.replace('subject: 数学', `subject: 数学\nactivity: 做练习册\nworkbook: ${PRACTICE_BOOK}`));
}

export function writePracticeWorkbook(books: string): void {
  const dir = join(books, PRACTICE_BOOK);
  mkdirSync(dir, { recursive: true });
  const width = 120, height = 90;
  const pixels = Buffer.alloc(width * height * 3, 255);
  for (const y of [14, 39, 64]) {
    for (const x of [19, 43, 67, 91]) {
      for (let row = y; row < y + 12; row++) pixels.fill(104, (row * width + x) * 3, (row * width + x + 12) * 3);
    }
  }
  const png = encodePng(width, pixels, 3, height);
  const question = '圈出分给一个小朋友的饼干。';
  const workbook: Workbook = {
    version: 2, id: PRACTICE_BOOK, title: PRACTICE_BOOK, subject: '数学', grade: 2, term: '上',
    source: { edition: '测试', unit: '平均分', printed: [1, 1] },
    pages: [{
      image: { file: '01.png', w: width, h: height, sha256: createHash('sha256').update(png).digest('hex') },
      lines: [{ text: question, box: [80, 20, 920, 110] }], terms: [],
      zones: [{ id: 'q1', kind: 'problem', label: '第 1 题', box: [0, 0, 1000, 1000], say: question,
        regions: [{ id: 'cookies', kind: 'circle', label: '饼干', box: [80, 80, 920, 920] }],
        teacher: { goal: '看懂每人分得一样多', hint: '需要时回看小课堂 0:05–0:11，放完回到第 1 题。', answers: [{ at: ['cookies'], note: '圈出一排四块' }] },
      }],
    }],
  };
  writeFileSync(join(dir, '01.png'), png);
  writeFileSync(join(dir, 'workbook.json'), JSON.stringify(workbook));
}
