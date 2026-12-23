/**
 * 口诀、方阵与两步应用题的跟学。讲词与指尖共用题内起点，讲到第二问时保留第一问的量。
 * 只在跟学出现的算式不写入孩子答卷。换口诀再试和照原题作答的帮助记录分开计算。
 */
import type { ReasoningPlan } from './book-activity.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import { count, drag, multiplicationFact, num, product, story, swipe, tap, type Point } from './book-lesson-story.ts';
import type { PagePart } from './book-squares.ts';

export type ReasoningPicture = { kind: 'reasoning'; task: ReasoningPlan['task']; index: number };
export const relayY = (row: number) => 54 + row * 76;
export const pairFactor = (i: number) => i % 2 ? 9 - Math.floor(i / 2) : 2 + i / 2;
export const pairSlot = (i: number): Point => [109 + Math.floor(i / 2) * 194, 46 + i % 2 * 72];
export const rodX = (n: number, i: number) => 400 + (i - (n - 1) / 2) * 78;
export const treeX = (i: number) => 58 + i * 76;
export const cupX = treeX;
export const cabinX = (i: number) => 176 + i * 224;
export const passengerX = (i: number) => (i - 1.5) * 50;
export const extraTreesX = 657;
export const chess = (n: number, i: number, j: number): Point => {
  const pitch = Math.min(86, 280 / n);
  return [212 + (i - (n - 1) / 2) * pitch, 170 + (j - (n - 1) / 2) * pitch];
};

// 掌心朝自己，从画面最左边的拇指起数。独立作答也用这十个落点。
export function fingerTip(n: number): Point {
  const i = Math.min(n - 1, 10 - n);
  const x = [69, 145, 204, 263, 322][i];
  return [n <= 5 ? x : 800 - x, [142, 79, 49, 69, 106][i]];
}

function relay(index: number) {
  const { frames, add, show } = story('四九……忘了怎么接？', { kind: 'reasoning', task: 'relay', index });
  if (!index) {
    add('count', '从记得的那一句出发', '先找一个九。', swipe([76, relayY(0)], [412, relayY(0)]));
    add('group', '每行 9 个，先看 3 行', '每行有九个。先找三行。', swipe([244, relayY(0)], [244, relayY(2)]));
    show('3 个 9 是 27', '三九二十七。要找四个九，还得添一行。', '三九二十七', product(3, 9));
  } else {
    add('move', '三九二十七，再添一个九', '已经有三个九，把第四行也放进来。', drag([604, relayY(3)], [244, relayY(3)]));
    add('fact', '27 + 9 = □', '四个九，比三个九多九。', tap(611, 174));
    show('27 + 9 = 36', '二十七加九是三十六。接起来就是，四九三十六。', '四九三十六', product(4, 9));
  }
  return frames;
}

function pairs(index: number) {
  const n = pairFactor(index), x = rodX(n, 0), fact = multiplicationFact(n, 9);
  const { frames, add, show } = story('算一算，比较同一列的两个积', { kind: 'reasoning', task: 'pairs', index });
  add('count', n + ' × 9　先看一组', '先看第一条，有九个点。', swipe([x, 184], [x, 312]));
  add('group', '每条 9 个点，数出 ' + n + ' 条', '一条是一个九，把' + count(n) + '条合起来。',
    swipe([x, 248], [rodX(n, n - 1), 248]));
  if (index % 2) {
    const other = pairFactor(index - 1);
    show('同一列，十位和个位正好对调',
      fact + '。这一列，上面是' + num(other * 9) + '，下面是' + num(n * 9) + '，十位和个位正好换了位置。',
      product(other, 9), product(n, 9));
  } else show(fact, fact + '。' + num(n) + '乘九等于' + num(n * 9) + '。', product(n, 9));
  return frames;
}

function fingers(index: number) {
  const n = index + 1, fact = multiplicationFact(n, 9);
  const { frames, add, show } = story('用双手记 9 的乘法口诀', { kind: 'reasoning', task: 'fingers', index });
  add('move', '从左边数，弯下第 ' + n + ' 根', '从最左边数，算' + count(n) + '个九，弯下第' + num(n) + '根。',
    tap(...fingerTip(n)));
  add('count', '左边算十，右边算一',
    (n === 1 ? '左边一根也没有。' : '左边有' + count(index) + '根，表示' + count(index) + '个十。') + '数一数右边。',
    swipe(fingerTip(n + 1), fingerTip(10)));
  if (n === 3) {
    add('move', '三九二十七，试试改弯第 4 根',
      '两个十，七个一，三九二十七。伸开第三根，换成弯第四根。', tap(...fingerTip(4)));
    show('多 1 个十，少 1 个一，合起来多 9',
      '左边多一个十，右边少一个一，合起来正好多九。四九三十六。', product(3, 9), product(4, 9));
  } else show(index + ' 个十和 ' + (10 - n) + ' 个一',
    '右边' + num(10 - n) + '根，表示' + num(10 - n) + '个一。' + fact + '。', fact, product(n, 9));
  return frames;
}

function intervals() {
  const { frames, add, show } = story('从第一棵树到最后一棵树有多远？', { kind: 'reasoning', task: 'intervals', index: 0 });
  add('swipe', '两棵树之间，是一段路', '从第一棵走到第二棵。', swipe([treeX(0), 169], [treeX(1), 169]));
  add('count', '第一段长 5 米，接着数路段', '走了一段，长五米。再往前走，接着数。', swipe([treeX(1.5), 183], [treeX(8.5), 183]));
  frames[1].counts = Array.from({ length: 8 }, (_, i) => num(i + 2));
  add('multiply', '10 棵树之间有 9 段路', '从第一棵走到第十棵，经过九段。每段都是五米。', tap(400, 286));
  show('9 段，每段 5 米', '五九四十五。从第一棵到最后一棵是四十五米。', '5 × 9 = 45（米）');
  return frames;
}

function pose(index: number) {
  const { frames, add, show } = story('贴书法作品，可以怎样提问？', { kind: 'reasoning', task: 'pose', index });
  if (!index) {
    add('count', '每行贴 9 张', '一行贴九张。', swipe([52, 62], [436, 62]));
    add('group', '每行 9 张，贴 4 行', '一共贴四行。知道每行几张、贴几行，可以问总数。', swipe([244, 62], [244, 266]));
    add('multiply', '可以问「一共贴多少张？」', '一共贴多少张，就是求四个九。', tap(626, 180));
    show('一共贴多少张？', '四九三十六。一共贴三十六张。', '9 × 4 = 36（张）', '答：一共贴 36 张。');
  } else {
    add('group', '36 张，贴 6 行', '这次知道总数是三十六张，还知道要贴六行。', swipe([222, 47], [222, 292]));
    add('count', '加上条件，每行贴得同样多', '如果每行同样多，就可以问，平均每行贴几张。看其中一行。', swipe([72, 47], [372, 47]));
    show('平均每行贴几张？', '三十六除以六等于六。平均每行贴六张。', '36 ÷ 6 = 6（张）', '答：平均每行贴 6 张。');
  }
  return frames;
}

function compare(index: number) {
  const { frames, add, show } = story('两个小组给树浇水', { kind: 'reasoning', task: 'compare', index });
  if (!index) {
    add('count', '第一组，每人浇 9 棵', '先看一个同学浇的九棵树。', swipe([94, 95], [94, 311]));
    add('group', '7 名同学，每人浇 9 棵', '七名同学，每人浇九棵。把七个九合起来。', swipe([94, 202], [706, 202]));
    show('7 说的是人数', '七九六十三。第一组浇了六十三棵。', '9 × 7 = 63（棵）', '答：第一组浇了 63 棵。');
  } else {
    add('move', '第二组也有和第一组同样多的部分', '先把第一组浇的六十三棵，移到下面比一比。', drag([407, 92], [407, 222]));
    add('group', '第二组多浇 7 棵，这个 7 是棵数', '第二个七，表示多浇的七棵树，接在六十三棵后面。', tap(extraTreesX, 222));
    show('第一组浇的棵数，加上多浇的棵数', '六十三加七等于七十。第一组浇了六十三棵，第二组浇了七十棵。',
      '9 × 7 = 63（棵）', '63 + 7 = 70（棵）', '答：第一组浇了 63 棵，第二组浇了 70 棵。');
  }
  return frames;
}

function price() {
  const { frames, add, show } = story('买 10 个玻璃杯，每个 9 元', { kind: 'reasoning', task: 'price', index: 0 });
  add('group', '先算 9 个杯子的价钱', '把第十个留在一边，先把九个圈起来。', swipe([cupX(0), 129], [cupX(8), 129]));
  add('count', '9 个要 81 元，还剩 1 个', '九九八十一。第十个也是九元。', tap(cupX(9), 129));
  show('9 个的价钱，再加 1 个的价钱', '八十一再加九，正好九十。十个玻璃杯一共九十元。',
    '9 × 9 + 9 = 90（元）', '答：一共需要 90 元。');
  return frames;
}

function patterns(index: number) {
  const n = index + 2, previous = (n - 1) ** 2, added = n * 2 - 1;
  const { frames, add, show } = story('第 ' + (index + 1) + ' 幅棋图，乘法和加法都能算', { kind: 'reasoning', task: 'patterns', index });
  add('count', '原有 ' + previous + ' 颗，先添右边一列', '原来有' + num(previous) + '颗。先添右边一列，连拐角一起数。',
    swipe(chess(n, n - 1, 0), chess(n, n - 1, n - 1)));
  const end = chess(n, 0, n - 1);
  add('group', '右边添 ' + n + ' 颗，拐角只数一次',
    '右边添了' + count(n) + '颗。最下排的拐角数过了，再添' + count(n - 1) + '颗。',
    n === 2 ? tap(...end) : swipe(chess(n, n - 2, n - 1), end));
  add('multiply', '添了 ' + n + ' + ' + (n - 1) + ' = ' + added + ' 颗，再看整幅图',
    '一共添了' + num(added) + '颗。横着看，每行有' + num(n) + '颗，一共有' + num(n) + '行。',
    swipe(chess(n, 0, 0), chess(n, n - 1, 0)));
  show(n === 8 ? '每次添 3、5、7、9、11、13、15 颗' : '同一幅图，按行算，也能接着加',
    multiplicationFact(n, n) + '。' + num(previous) + '加' + num(added) + '也是' + num(n * n) + '。' +
      (n === 8 ? '每次添的颗数，都比上一次多两颗。' : ''),
    product(n, n), previous + ' + ' + added + ' = ' + n * n);
  return frames;
}

function transfer(index: number) {
  const { frames, add, show } = story('从摩天轮换到碰碰车', { kind: 'reasoning', task: 'transfer', index });
  const people = '4 × 3 = 12（人）', cars = '12 ÷ 2 = 6（辆）';
  if (index === 0) {
    add('count', '先看一个轿厢', '先数一数，一个轿厢坐了几人。',
      swipe([cabinX(0) + passengerX(0), 119], [cabinX(0) + passengerX(3), 119]));
    frames[0].counts = ['一', '二', '三', '四'];
    add('group', '每个轿厢 4 人，坐满 3 个轿厢', '每个轿厢坐四人。三个轿厢，一共三个四。', swipe([cabinX(0), 119], [cabinX(2), 119]));
    show('先算总人数', '四乘三等于十二。这群学生一共十二人。', people, '答：一共有 12 人。');
  } else if (index === 1) {
    add('move', '用一段表示一个轿厢的 4 人', '把一个轿厢里的四人，用一段表示。', drag([cabinX(0), 119], [cabinX(0), 232]));
    add('group', '同样长的 3 段，合起来是总人数', '三个轿厢坐得一样多，连着画三段。', swipe([cabinX(0), 232], [cabinX(2), 232]));
    show('把这 12 人送到碰碰车那边', '三段合起来是十二人。换车时，还是这十二人。', people, '答：一共有 12 人。');
  } else if (index === 2) {
    add('move', '12 人，每辆坐 2 人', '让排在最前面的两人坐上第一辆车。', drag([120, 92], [120, 235]));
    add('group', '每两人一辆，数一数有几辆', '接着每两人坐一辆，数数还要几辆。', swipe([232, 235], [680, 235]));
    frames[1].counts = ['两辆', '三辆', '四辆', '五辆', '六辆'];
  } else {
    add('swipe', '同样长的线段，表示同一批人', '上面一段四人。下面每段只坐两人，先分出一辆。', swipe([64, 214], [176, 214]));
    add('group', '每段 2 人，接着分完', '把剩下的也按每两人一段分完。', swipe([176, 214], [736, 214]));
  }
  if (index >= 2) show(index === 2 ? '第一问的 12 人，就是第二问要分的人数' : '验算　2 × 6 = 12（人）',
    index === 2 ? '十二除以二等于六，要坐六辆。第一问算出的十二人，就是第二问要分的人数。'
      : '六辆车，每辆坐两人，二乘六等于十二。人数和刚才一样，正好坐满。',
    people, cars, '答：一共有 12 人，要坐 6 辆碰碰车。');
  return frames;
}

// 终帧仍然停在原图上。只将指尖落在下一行、下一幅图，或下一问需要用到的那个量。
function nextTarget(task: ReasoningPlan['task'], i: number): Point | undefined {
  switch (task) {
    case 'pairs': return pairSlot(i + 1);
    case 'fingers': return fingerTip(i + 2);
    case 'relay': return [244, relayY(3)];
    case 'patterns': return [625, 228];
    case 'pose': return [626, 277];
    case 'compare': return [706, 40];
    case 'transfer': return i === 0 ? [cabinX(0), 232] : i === 1 ? [120, 232] : [120, 235];
  }
}

export function reasoningSteps(p: ReasoningPlan, i: number): LessonFrame[] {
  const frames = { relay, pairs, fingers, intervals, pose, compare, price, patterns, transfer }[p.task](i);
  if (p.starts[i + 1] !== undefined) {
    const target = nextTarget(p.task, i);
    if (target) frames.at(-1)!.next = { start: p.starts[i + 1], action: tap(...target) };
  }
  return frames;
}

// 跟着老师接三九、四九，不代表看过独立练习的五九、七九或第六根手指。
// 读第二问时，沿用上一问的总数。直到看见完整示范才把两道算式一起记为已讲。
export function reasoningReveal(p: ReasoningPlan, part: PagePart, step: number) {
  if (p.task === 'relay' || p.task === 'fingers') return [];
  const i = p.starts.indexOf(part.start);
  const demo = step >= reasoningSteps(p, i).length - 1;
  const ids = p.groups.flat().map(id => p.page + '.' + id);
  if (p.task === 'pairs') return ids.slice(0, i + Number(demo));
  if ((p.task === 'compare' && i === 1) || (p.task === 'transfer' && i >= 2)) return demo ? ids : [ids[2]];
  if (p.task === 'pose' && step === 2 - i) return [part.cells[0]];
  return demo ? part.cells : [];
}
