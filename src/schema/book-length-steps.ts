/**
 * 量长和选单位的跟学步骤。线段、参考长度和尺的坐标统一按图内厘米计算，
 * 随平板旋转和缩放一起变化。估计时先藏住刻度，让孩子有时间自己想。
 */
import { knifeCm, lengthScenes, pencilCm, segmentCm } from './book-practice.ts';
import { drag, num, story, swipe, tap, type Action } from './book-lesson-story.ts';

export const cmX = (n: number) => 100 + n * 66;
export const rulerLine = 129;
export const rulerHome = 246;

function compare(i: number) {
  const { frames, add, show } = story(i ? '铅笔比小刀长几厘米？' : '小刀比铅笔短几厘米？',
    { kind: 'practice', task: 'compareLengths', index: i });
  const gap = pencilCm - knifeCm;
  if (!i) {
    add('count', '从零刻度看铅笔', '把铅笔的左端和零刻度对齐，看到笔尖。', swipe([cmX(0), 49], [cmX(pencilCm), 49]));
    add('count', '小刀也从零开始', '铅笔长七厘米。再看小刀的右端对着几。', swipe([cmX(0), 130], [cmX(knifeCm), 130]));
  }
  add('swipe', i ? '看铅笔多出来的一段' : '看小刀少的这一段', i
    ? '换过来问，铅笔比小刀长多少？还是看两个右端之间的距离。'
    : '小刀长五厘米。从五到七，数一数相差几大格。', swipe([cmX(knifeCm), 183], [cmX(pencilCm), 183]));
  frames.at(-1)!.counts = ['一厘米', '两厘米'];
  const answer = (i ? '铅笔比小刀长 ' : '小刀比铅笔短 ') + gap + ' 厘米。';
  show('长和短说的是同一段差', i ? '铅笔比小刀长两厘米，差没有变。' : '七减五等于二，小刀比铅笔短两厘米。',
    pencilCm + ' − ' + knifeCm + ' = ' + gap + '（厘米）', answer);
  return frames;
}

function measure(i: number) {
  const { frames, add, show } = story(i ? '估一估，再量下面的线段' : '估一估，再量上面的线段',
    { kind: 'practice', task: 'measure', index: i });
  const n = segmentCm[i], trace = swipe([cmX(0), rulerLine], [cmX(n), rulerLine]);
  add('ready', i ? '拿刚量过的线段作比较' : '先想想能放几个 1 厘米', i
    ? '上面量过的线段长四厘米。对照它，先估一估这条有多长。'
    : '用图里的一厘米作参照，先估一估这条线段的长度。', trace);
  add('move', '把尺的零刻度对准左端', '用图里的尺来量。让零刻度和左端对齐。',
    drag([cmX(0), rulerHome], [cmX(0), rulerLine]));
  add('count', '从零开始，一大格是 1 厘米', '沿着尺，数一数到右端有几大格。', trace);
  frames[2].counts = Array.from({ length: n }, (_, j) => num(j + 1));
  show('和自己的估计比一比', '右端对着' + num(n) + '，线段长' + num(n) + '厘米。',
    (i ? '下面' : '上面') + '的线段长 ' + n + ' 厘米。');
  return frames;
}

// 30 厘米只是身高剩下的一段。短段用轻点标出，避免手指盖住两端。
export const unitPaths: Action[] = [
  swipe([350, 302], [350, 102]), tap(350, 72), swipe([133, 210], [319, 210]),
  swipe([102, 245], [380, 245]), swipe([354, 303], [354, 30]),
];
const unitExamples = [
  ['先看满一米的这段', '一米大约到亮亮的胸口，量身高先看有几米。', '亮亮身高超过一米，第一空填米。'],
  ['再看头顶多出的那一段', '一米以上这小段，换成小单位来量。', '多出三十厘米。亮亮身高一米三十厘米。'],
  ['从手掌一边量到另一边', '手掌比一米短多了，量这样的短距离，用厘米。', '亮亮的手掌宽七厘米。'],
  ['从一个脚跟量到另一个脚跟', '亮亮迈一步还不到一米，用厘米表示。', '他一步大约长三十五厘米。'],
  ['旗杆比人高得多', '看，旗杆有好几个大人那么高，可以用米量。', '旗杆高十三米，十三厘米还不到一支新铅笔长。'],
];
function units(i: number) {
  const [scene, value] = lengthScenes[i], unit = i === 0 || i === 4 ? '米' : '厘米';
  const title = ['亮亮' + scene, '亮亮身高 1 米', '手掌宽', '一步大约长', '学校的旗杆高'][i] + ' ' + value;
  const { frames, add, show } = story(title + '（　）',
    { kind: 'practice', task: 'lengthUnits', index: i });
  const [caption, hint, speech] = unitExamples[i];
  add('ready', caption, hint, unitPaths[i]);
  show('填“' + unit + '”', speech, title + ' ' + unit);
  return frames;
}

export function lengthSteps(task: 'compareLengths' | 'measure' | 'lengthUnits', index: number) {
  return task === 'measure' ? measure(index) : task === 'compareLengths' ? compare(index) : units(index);
}
