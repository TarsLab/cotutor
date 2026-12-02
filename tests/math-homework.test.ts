/** 数学作业本的跨照片白纸条、原图定位和漏读补认。用合成题框与本地替身复现多页手写作业。 */
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Box, PageSource } from '../src/schema/index.ts';
import { homeworkPaper, lessonInit, lessonStep } from '../src/board/lesson.ts';
import { homeworkQuestion } from '../src/board/homework-question.ts';
import { paperBox, paperOffset, photoStripSpace, photoWindow, restorePhotoY } from '../src/board/photo-strip.ts';
import { stripLayout } from '../src/board/strip.ts';
import { startWords, readWords, wordsFile } from '../src/scenes/photo-words/store.ts';
import type { PhotoQuestion, Recognize } from '../src/scenes/photo-words/recognize.ts';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { cropPhotoDetail } from '../src/media/photo-detail.ts';
import { check, done } from './_check.ts';

const page: Extract<PageSource, { kind: 'photo' }> = { kind: 'photo', id: '作业', title: '作业本', pick: false, day: '2026-12-02',
  photos: ['one', 'two', 'three'].map(src => ({ src, w: 768, h: 1024 })) };
const boxes = homeworkPaper(page.photos, page.day!).boxes;
const strip = { key: '第1张', box: boxes[0], items: [] };
const bottom = stripLayout(strip).rect[3], space = photoStripSpace(boxes, strip.box, bottom)!;
const second = paperBox(space, boxes[1]);
check('白纸条只挪开本张以后的位置，页间原有的留白仍在', second[1] > bottom && Math.abs((second[1] - bottom) - (boxes[1][1] - boxes[0][3])) < 0.01
  && paperBox(space, boxes[0]) === boxes[0] && paperOffset(space, boxes[2][1]) === space.height);
check('能放进本张的白纸条不增加页间距离', photoStripSpace(boxes, [0, 250, 1000, 430], 1202) === null);
let lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page } });
lesson = lessonStep(lesson, { t: 'act', act: { k: '看', label: strip.key, box: strip.box } });
lesson = lessonStep(lesson, { t: 'act', act: { k: '写', text: '54+39=', size: '中' } });
const win = photoWindow(space, [0, second[1] + 300, 1000, second[1] + 620]);
const onlyStrip = photoWindow(space, [0, bottom - 250, 1000, bottom - 20]);
check('屏上第二张的窗还原为原照片位置，白纸条的窗没有照片面积', Math.abs(win[1] - (boxes[1][1] + 300)) < 0.01 && onlyStrip[1] === onlyStrip[3]);
check('恢复没有纸条位置的旧窗或收起纸条时，窗中心还在原来那张', restorePhotoY(boxes[1][1] + 100, null, space) === second[1] + 100
  && Math.abs(restorePhotoY(second[1] + 100, space, null) - boxes[1][1] - 100) < .01);
const questions: PhotoQuestion[] = [{ no: '1', box: [50, 80, 950, 220] }, { no: '2', box: [50, 245, 950, 485] }];
const text = { items: [], lines: [], questions };
const words = { one: text, two: text, three: text };
const divided = { two: { ...text, questions: questions.map((q, i) => ({ ...q, no: '4', section: ['C','D'][i] })) } };
check('核对分栏题裁出孩子点名的那栏，不猜同号的另一栏', homeworkQuestion(page, divided, '第二张D部分第四题', win, null)?.box.join() === questions[1].box.join()
  && !homeworkQuestion(page, divided, '第二张第四题', win, null));
check('手动翻到第二张，上一张的「看」不会选错原图', homeworkQuestion(page, words, '第二张，计数器那道，我写的数看清了吗', win, lesson.look)?.label === '第2张第2题');
check('点名张和题可跨窗核对，点名不存在或多道题时不猜', homeworkQuestion(page, words, '看第三张第1题', win, lesson.look)?.src === 'three'
  && !homeworkQuestion(page, words, '第四张第2题', win, lesson.look) && !homeworkQuestion(page, words, '第一题和第二题', win, lesson.look)
  && !homeworkQuestion(page, words, '我写的是几', onlyStrip, lesson.look) && !homeworkQuestion(page, words, '写作几', boxes[1], null));

const dir = await mkdtemp(join(tmpdir(), 'cotutor-math-words-'));
const file = join(dir, 'one.jpg');
await writeFile(file, 'photo');
const title = { text: '每日一练', box: [80, 15, 920, 50] as Box };
const first = { ok: true as const, model: 'test', lesson: null, items: [], full: [title.text], lines: [title], questions, ms: 6 };
const lines = [{ text: '58+1=', box: [100, 110, 350, 146] as Box }, { text: '5角与49分', box: [120, 305, 450, 340] as Box }];
let calls = 0, release!: () => void, started!: () => void;
const gate = new Promise<void>(r => { release = r; }), retrying = new Promise<void>(r => { started = r; });
const mathRetry: Recognize = async () => {
  calls++; started(); await gate;
  return { ...first, full: lines.map(l => l.text), lines, questions: [], ms: 10 };
};
const job = await startWords(file, async () => { calls++; return first; }, { mathRetry });
await retrying;
const during = await readWords(file);
check('补认时保留第一页的题框，并发交图也只起一次', during?.state === 'running' && during.questions?.length === 2 && !await startWords(file, mathRetry, { mathRetry }));
release(); await job?.done;
const got = await readWords(file);
check('首遍只有标题，补出了两题正文，补认没回题框时沿用已有框', calls === 2 && got?.state === 'done' && got.mathReview === 'supplemented' && got.questions?.length === 2 && got.full.includes('5角与49分'));
await writeFile(wordsFile(file), JSON.stringify({ at: new Date(0).toISOString(), state: 'done', ...first }));
const fail: Recognize = async () => { calls++; throw Error('看图超时'); };
await (await startWords(file, fail, { mathRetry: fail }))?.done;
const partial = await readWords(file);
check('旧的漏读结果可补认，失败仍能用题框，之后不会反复发图', calls === 3 && partial?.mathReview === 'partial' && partial.questions?.length === 2 && partial.full[0] === title.text && !await startWords(file, fail, { mathRetry: fail }));
const simple = join(dir, 'drawing.jpg');
await writeFile(simple, 'photo');
await (await startWords(simple, async () => ({ ...first, questions: questions.slice(0, 1) }), { mathRetry: fail }))?.done;
check('只有一道图形题时不启动补认', calls === 3 && !(await readWords(simple))?.mathReview);
const png = new PNG({ width: 100, height: 100 });
png.data.fill(255);
const source = join(dir, 'archive.png'), dest = join(dir, 'question.jpg');
await writeFile(source, PNG.sync.write(png));
const cropped = await cropPhotoDetail({ photo: source, box: [500, 200, 1000, 800], dest });
check('归档的 PNG 原图也能裁成这一轮的 JPEG，框边余量不越过原照片', cropped && jpeg.decode(await readFile(dest)).width === 51);
check('坏照片不挡住交窗图', !await cropPhotoDetail({ photo: file, box: [50, 50, 500, 400], dest }));
done();
