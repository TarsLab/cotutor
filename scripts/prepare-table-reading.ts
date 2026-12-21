/**
 * 给指定家庭教材预制语文三表，只为缺少的整组和无法可靠拆开的项调用配音。
 * node scripts/prepare-table-reading.ts <教材文件名> <语文老师> [按原声编号校对的 JSON]
 * 校对文件可选。每段对应几个印刷项，例如 [1,2,1] 表示四个字里中间两字连读。用途见 docs/dev/课本.md。
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MPEGDecoder } from 'mpg123-decoder';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookLesson, lentPages } from '../src/board/lesson-fit.ts';
import { bookReadTexts, zoneBlocks } from '../src/chalk/index.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { bookZones } from '../src/memory/textbook-zones.ts';
import { bookPartPage, cardVoice, pickBookZones } from '../src/schema/index.ts';
import { prepareTable } from './table-audio.ts';

const [name, tutor, reviewFile] = process.argv.slice(2);
if (!name || !tutor || process.argv.length > 5 || /[/\\]/.test(name))
  throw Error('用法：node scripts/prepare-table-reading.ts <教材文件名> <语文老师> [校对文件]');
const ws = loadWorkspace(), voice = cardVoice(ws.config.tutors, tutor);
if (!voice || ws.config.tutors[tutor]?.subject !== '语文') throw Error('找不到语文老师的点读声音');
const reviews = reviewFile ? JSON.parse(await readFile(reviewFile, 'utf8')) : {};
const cache = join(ws.root, '.cotutor', 'textbooks');
const index = await bookIndex(ws.paths.textbooks, cache, name, false);
if (index?.layout !== 'prose') throw Error('不是语文教材');
const zones = await bookZones(ws.paths.textbooks, cache, index);
const decoder = new MPEGDecoder({ enableGapless: false });
await decoder.ready;
try {
  for (const list of ['识字表', '写字表', '词语表']) {
    const lesson = bookLesson(index, list);
    if (!lesson) throw Error('找不到' + list);
    const { entry } = lesson;
    const selected = pickBookZones(index, zones, lesson.pages.map(p => p.n), entry).pages;
    const pages = lentPages({ index, zones }, lesson.pages.map(p => bookPartPage(p, entry)), selected, entry);
    const parts = bookReadTexts(pages, zoneBlocks(pages, selected, index.layout), index.layout);
    if (!parts.length || parts.some(p => p.list !== list)) throw Error(list + '分组不完整');
    let total = 0, reused = 0, repaired = 0;
    for (const part of parts) {
      const result = await prepareTable(part, voice, { cacheDir: ws.dirs.tts }, decoder, reviews);
      total += part.sents.length;
      if (result.reused) reused++;
      if (result.repaired.length) {
        repaired += result.repaired.length;
        console.log(list, part.label, '独立配音', result.repaired.map(i => part.sents[i]).join('、'));
      }
    }
    console.log(list, parts.length, '组', total, '项，沿用已校准', reused, '组，本次独立配音', repaired, '项');
  }
} finally {
  decoder.free();
}
