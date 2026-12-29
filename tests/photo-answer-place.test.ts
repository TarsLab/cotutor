/** 检查作业的照片排字。用教材例子图核对空括号和已经写过的答案，再用可控的像素检查浅笔画、边界和排重。 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { lessonInit, lessonStep, photoSheetBox } from '../src/board/lesson.ts';
import { photoAnswerPlacer, placePhotoAnswer } from '../src/board/photo-answer-place.ts';
import type { PhotoText } from '../src/chalk/index.ts';
import { answerPlacers } from '../src/runtime/photo-answers.ts';
import type { Box, Workspace } from '../src/schema/index.ts';
import { check, done } from './_check.ts';

async function example(name: string, w: number) {
  const file = new URL(`../grades/grade-2/agents/math-tutor/activities/例子图/${name}.jpg`, import.meta.url);
  const image = await loadImage(readFileSync(file));
  const h = Math.round(image.height * w / image.width);
  const ctx = createCanvas(w, h).getContext('2d');
  ctx.drawImage(image, 0, 0, w, h);
  return photoAnswerPlacer(w, h, ctx.getImageData(0, 0, w, h).data);
}

for (const w of [360, 1000]) {
  const milk = await example('牛奶', w);
  const a = milk('3', [132, 175]), b = milk('4', [402, 175]);
  check(`宽 ${w} 的横图上两个数字都落在各自的括号里，纵坐标按照片比例换算`,
    a && b && a.box[0] > 108 && a.box[2] < 155 && b.box[0] > 379 && b.box[2] < 428 &&
    [a, b].every(p => Math.abs((p.box[1] + p.box[3]) / 2 - 100) < 2), JSON.stringify([a, b]));
  const map = await example('疏散图-填错', w);
  check(`宽 ${w} 的图上不在孩子填过的位置重写`, !map('卫生保健室', [423, 665]) && !map('楼梯', [580, 665]));
}

// 宽 500、高 750 的照片，对应的课页高 1500。中间有一条灰铅笔线、一块蓝色图案和透明区。
const rgba = new Uint8Array(500 * 750 * 4).fill(255);
for (let y = 0; y < 750; y++) {
  const paper = 165 + Math.floor(y / 10);
  for (let x = 0; x < 500; x++) {
    const j = (y * 500 + x) * 4;
    const v = x === 250 ? paper - 32 : paper;
    rgba[j] = rgba[j + 1] = rgba[j + 2] = v;
    if (x < 100) rgba[j + 2] = 255;
    if (x >= 400) rgba[j + 3] = 0;
  }
}
const place = photoAnswerPlacer(500, 750, rgba);
const first = place('20', [500, 500]), second = place('20', [500, 500]);
check('避开渐变纸面上的浅铅笔线，同一张照片上两条答案互不挡住', first && second &&
  [first, second].every(p => (p.box[2] <= 500 || p.box[0] >= 502) && p.box[1] < 750 && p.box[3] > 750) &&
  (first.box[2] <= second.box[0] || second.box[2] <= first.box[0]), JSON.stringify([first, second]));
check('附近已经没有空白就退回白纸条，不写到邻行或更远处', place('20', [500, 500]) === null);
check('不在浅色图案或透明区域上写', !place('3', [80, 200]) && !place('3', [900, 500]));
const area: Box = [300, 585, 382, 615];
const small = place('学校', [341, 600], area);
check('只在给定题框内缩小字号，缩小后仍可读', small && small.font === 30 &&
  small.box[0] >= area[0] && small.box[2] <= area[2] && small.box[1] >= area[1] * 1.5 && small.box[3] <= area[3] * 1.5, JSON.stringify(small));
check('题框放不下，附近纸面再大也不越界', place('9×7=63', [350, 200], [300, 160, 400, 240]) === null);
const dark = new Uint8Array(rgba.length).fill(100);
for (let i = 3; i < dark.length; i += 4) dark[i] = 255;
check('深色底、尺寸与像素不符时不写', !photoAnswerPlacer(500, 750, dark)('7', [550, 300]) &&
  !photoAnswerPlacer(501, 750, rgba)('7', [500, 500]));
check('拒绝空白、多行、越界和无效位置', !place('  ', [500, 500]) && !place('9\n6', [300, 300]) &&
  !place('7', [400, 1001]) && !place('7', [NaN, 400]) && !place('7', [350, 400], [100, 500, 600, 300]));

const plain = photoAnswerPlacer(500, 750, new Uint8ClampedArray(rgba.length).fill(255));
const word = plain('Mother', [400, 250]), math = plain('6×4=24', [400, 500]);
check('英语单词和算式在空白处按正常字号居中', word && math && [word, math].every(p =>
  p.font === 40 && p.box[0] + p.box[2] === 800 && p.box[2] - p.box[0] > 4 * p.font));
check('即使整页空白，也不把太长的答案挤成小字', !plain('There are five thousand teachers and students in this school.', [500, 750]));

{
  const words: PhotoText = {
    items: [], questions: [
      { no: '4', section: 'C', box: [10, 20, 440, 130] },
      { no: '4', section: 'D', box: [460, 20, 910, 130] },
      { no: '2', box: [10, 600, 950, 820] },
    ],
    lines: [{ text: '6×7=', box: [490, 50, 620, 110] }],
    cells: [{ py: 'kāi xīn', wrote: '', box: [500, 700, 640, 780] }],
  };
  const result = placePhotoAnswer(plain, words, { question: 'D4', text: '42' });
  check('已认出的单行算式可以在等号后补写，重号或栏目不对不串题', result && result.box[0] > 620 &&
    !placePhotoAnswer(plain, words, { question: '4', text: '42' }) &&
    !placePhotoAnswer(plain, words, { question: 'C4', at: [480, 70], text: '5' }) &&
    !placePhotoAnswer(plain, words, { question: 'B4', at: [630, 80], text: '5' }));
  const word = { question: '2', text: '开心' };
  const cell = placePhotoAnswer(plain, words, word);
  check('能确定是唯一的空格才按认字补写，写过、重号、认字未完、坐标写错都不猜位置',
    cell && cell.box[0] >= 500 && cell.box[2] <= 640 && cell.box[1] >= 1050 && cell.box[3] <= 1170 &&
    !placePhotoAnswer(plain, { ...words, questionsPending: true }, word) &&
    !placePhotoAnswer(plain, words, { ...word, at: null }) &&
    !placePhotoAnswer(plain, { ...words, cells: [{ py: 'kāi xīn', wrote: '开', box: [240, 700, 380, 780] }] },
      { ...word, question: '2-1', at: [310, 740] }));
}

{
  const root = fileURLToPath(new URL('../grades/grade-2/agents/math-tutor/activities/例子图/', import.meta.url));
  const ws = { root } as Workspace;
  const day = '2026-12-29', origin = -380;
  const photos = [
    { src: '疏散图-全对.jpg', w: 1400, h: 1050 }, // 同页旧图
    { src: '疏散图-填错.jpg', w: 1400, h: 1040 }, // 尺寸与原件不同
    { src: '缺图.jpg', w: 1400, h: 800 },
    { src: '牛奶.jpg', w: 1400, h: 800 },
  ];
  const lesson = lessonStep(lessonInit(), { t: 'act', act: { k: '翻', page: {
    kind: 'photo', id: '作业', title: '作业本', pick: false, directAnswers: true, day, photos, origin,
  } } });
  const batch = photos.slice(1).map(p => p.src);
  const blank: Box = [108, 116, 155, 234];
  const before = await answerPlacers(ws, lesson, batch);
  check('只取本批当前页尺寸相符的照片，坏图不影响后面一张', before.size === 1 && before.get('牛奶.jpg')?.('3', [132, 175], blank));
  const top = photoSheetBox(photos, 3, day, origin)[1];
  const marked = lessonStep(lesson, { t: 'stroke', pts: [[132, top + 80], [132, top + 120]] });
  const after = (await answerPlacers(ws, marked, batch)).get('牛奶.jpg');
  check('按册内位置避开屏幕上刚写的一笔，另一处括号仍能写', after && !after('3', [132, 175], blank) && after('4', [402, 175]));
  check('离开照片页不再给旧照片排字', !(await answerPlacers(ws, lessonInit(), batch)).size);
}
done();
