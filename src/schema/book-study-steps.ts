/**
 * 单元复习的跟学。比较色带、给口诀排队、从交叉点找除法，都用板书的行列定位手势。
 * 除法表的主线只讲整理和观察，单格求助也走同一套坐标、配音和末帧示范。
 */
import type { StudyPlan } from './book-activity.ts';
import { bandSizes, divisionPositions, triangleCells, type StudyTask } from './book-study.ts';
import { count, drag, multiplicationFact, num, product, quotient, story, swipe, tap, type Point } from './book-lesson-story.ts';

export type StudyPicture = { kind: 'study'; task: StudyTask; index: number };
const lesson = (task: StudyTask, index: number, title: string) => story(title, { kind: 'study', task, index });
export const bandY = (row: number) => 50 + row * 79;
export const bandX = (size: number, segment: number) => 18 + 24 * size * (segment + .5);
export const triangleAt = (row: number, col: number): Point => [56 + 86 * (col - 1), 24 + 36 * (row - 1)];
export const tableAt = (row: number, col: number): Point => [43 + 79 * col, 20 + 33 * row];
// 贴着得数起手，落到另一张卡的空格。三个例子里的数字长短不同。
export const cardMove = (division: boolean, check: boolean) => drag(
  [division ? 454 : check ? 467 : 436, 76], [division ? 226 : check ? 330 : 486, 233]);
const blanks = divisionPositions();
export const divisionTarget = (index: number) => blanks[index - 2];

function bands(i: number) {
  const row = Math.floor(i / 2), size = bandSizes[row], pieces = 16 / size, y = bandY(row);
  const { frames, add, show } = lesson('bands', i, i % 2 ? '平均分成几份' : '每段是 ' + size + '，一共有几段');
  if (i % 2) {
    add('move', '把段数填到除号后面', '把十六平均分，分的份数就是色带的段数。', drag([510, y], [696, y]));
    show('平均分成 ' + pieces + ' 份，每份是 ' + size,
      pieces === 1 ? '十六除以一还是十六。总数相同，分的份数越少，每份就越多。'
        : '十六除以' + num(pieces) + '等于' + num(size) + '，每份是' + num(size) + '。', quotient(16, pieces));
  } else {
    if (pieces === 1) add('group', '整条也是一份', '粉色带子中间没有分隔线，整条算一份。', tap(bandX(size, 0), y));
    else {
      add('swipe', '从左往右数一数', '每段是' + num(size) + '，数数一共有几段。', swipe([bandX(size, 0), y], [bandX(size, pieces - 1), y]));
      frames.at(-1)!.counts = Array.from({ length: pieces }, (_, n) => num(n + 1));
    }
    show(pieces + ' 个 ' + size + ' 合起来是 16',
      count(pieces) + '个' + num(size) + '，' + num(size) + '乘' + num(pieces) + '等于十六。', product(size, pieces));
  }
  return frames;
}

function symbols(i: number) {
  const { frames, add, show } = lesson('symbols', i, i < 2 ? '左边一组，先看乘法' : '右边一组，重新找三角形的数');
  switch (i) {
    case 0:
      add('fact', '找出和 6 相乘得 48 的数', '看三角形，它和六相乘得四十八。', tap(79, 100));
      show('左边的三角形都代表 8', '六八四十八，左边的三角形都代表八。', product(8, 6));
      break;
    case 1:
      add('move', '把上面的 8 带到下面', '同一组里，两个三角形是同一个数。', drag([79, 100], [79, 236]));
      show('左边的方框代表 7', '七八五十六，八乘七等于五十六，方框代表七。', product(8, 7));
      break;
    case 2:
      add('group', '两个相同的数合起来是 18', '换到右边这组，把十八平均分成两份。', swipe([471, 100], [599, 100]));
      show('右边的三角形都代表 9', '每份是九。九加九等于十八，三角形代表九。', '9 + 9 = 18');
      break;
    case 3:
      add('move', '从 27 里去掉一个 9', '把九放到下面的三角形里，再从二十七里去掉九。', drag([471, 100], [471, 236]));
      show('右边的方框代表 18', '二十七减九得十八。看，九加十八正好是二十七。', '9 + 18 = 27');
  }
  return frames;
}

function history(i: number) {
  const { frames, add, show } = lesson('history', i, ['古人把字写在哪儿', '小小简牍记口诀', '古人从大数背起', '后来从小数背起'][i]);
  const [caption, speech, note] = [
    ['沿一片简牍，从上往下读', '古人把字写在竹片、木片上。沿着一列读一读。', '这些竹片、木片叫简牍。'],
    ['两千多年前', '两千多年前，我国就有了乘法口诀。', '古人把口诀刻在简牍上。'],
    ['古人背的第一句', '看看古人从哪一句开始背。', '九九八十一'],
    ['七百多年前，顺序变了', '七百多年前，第一句换成了一一得一。', '一一得一'],
  ][i];
  add(i ? 'fact' : 'swipe', caption, speech, i ? tap(570, i * 94 - 18) : swipe([249, 68], [249, 272]));
  show(caption, i === 2 ? '九九八十一，是当时口诀的第一句。'
    : i === 3 ? '顺序变了，九乘九还是八十一。' : note, note);
  return frames;
}

function recall(i: number) {
  const { frames, add, show } = lesson('recall', i, ['一句口诀，两种用法', '用乘法检查商', '从七个 6 想到八个 6', '从九个 6 想到八个 6'][i]);
  if (i === 0) {
    add('fact', '把口诀中的得数放在除号前面', '六九五十四，会算乘法，还能用它算除法。', cardMove(false, false));
    show('用六九五十四', '六乘九得五十四，五十四除以九就得六。', product(6, 9), quotient(54, 9));
  } else if (i === 1) {
    add('move', '用商乘除数', '把商六和除数九相乘，就能检查这道除法。', cardMove(false, true));
    show('又算回了 54', '六九五十四，所以五十四除以九等于六。', product(6, 9));
  } else {
    const more = i === 2;
    add('move', more ? '添一组 6' : '去掉一组 6',
      more ? '六七四十二，再添一组六。' : '六九五十四，去掉一组六。', more ? drag([728, 173], [604, 173]) : drag([676, 173], [757, 173]));
    show('六八四十八', (more ? '四十二加六' : '五十四减六') + '得四十八。八个六，六八四十八。', more ? '42 + 6 = 48' : '54 − 6 = 48');
  }
  return frames;
}

function triangle(i: number) {
  const { frames, add, show } = lesson('triangle', i, i < 5 ? '找左边的口诀帮忙' :
    ['把两行凑成十句', '横着读白格', '拐弯再往下读', '从小九九到大九九'][i - 5]);
  if (i === 0) {
    add('swipe', '沿着七这一行看', '从一七得七读到三七二十一。', swipe(triangleAt(7, 1), triangleAt(7, 3)));
    show('往右走，前面的数多 1', '往右一格，前面的数多一，后面的七不变。', '一七得七　二七十四　三七二十一');
  } else if (i <= triangleCells.length) {
    const [r, c] = triangleCells[i - 1], prev = (c - 1) * r, fact = multiplicationFact(c, r);
    add('swipe', multiplicationFact(c - 1, r) + '，再添一个 ' + r,
      multiplicationFact(c - 1, r) + '，往右一格，多一个' + num(r) + '。', swipe(triangleAt(r, c - 1), triangleAt(r, c)));
    show(prev + ' + ' + r + ' = ' + c * r, num(prev) + '加' + num(r) + '得' + num(c * r) + '。' + fact + '。', fact);
  } else if (i === 5) {
    add('move', '第一行和最后一行凑成 10 句', '第一行一句，最后一行九句，正好凑成十句。', drag(triangleAt(1, 1), triangleAt(9, 1)));
    add('group', '还有三对，也能凑成 10 句', '二和八，三和七，四和六，也都能凑成十。再看中间。', tap(...triangleAt(5, 3)));
    show('四个十，再加中间的五句', '四个十再加五，一共有四十五句口诀。', '4 × 10 + 5 = 45');
  } else if (i === 6) {
    add('swipe', '从一六得六，读到六六三十六', '沿着白格往右读。', swipe(triangleAt(6, 1), triangleAt(6, 6)));
    frames[0].counts = Array.from({ length: 6 }, (_, n) => multiplicationFact(n + 1, 6));
    show('往右，每次多一个 6', '从一到六，得数每次都多一个六。', '6、12、18、24、30、36');
  } else if (i === 7) {
    add('swipe', '从六六三十六，读到六九五十四', '在六六三十六这里拐个弯，往下读。', swipe(triangleAt(6, 6), triangleAt(9, 6)));
    frames[0].counts = Array.from({ length: 4 }, (_, n) => multiplicationFact(6, n + 6));
    show('往下，每次也多一个 6', '这回六在前面，每次还是多一个六。', '36、42、48、54');
  } else {
    add('move', '把二和三换个位置', '把二三得六里的二和三换个位置，填到第二行第三格。', drag(triangleAt(3, 2), triangleAt(2, 3)));
    add('fact', '三二得六，积不变', '这样补出另一半。六六交换位置还是六六，只写一次。', tap(...triangleAt(6, 6)));
    show('每行 9 句，共 9 行', '每行九句，一共九行。大九九有八十一句。', product(9, 9));
  }
  return frames;
}

function table(i: number) {
  const [r, c] = divisionTarget(i) ?? [6, 5];
  const { frames, add, show } = lesson('divisionTable', i, i === 0 ? '用一句口诀写除法卡片' : i === 1 ? '给卡片排队' :
    i < 72 ? '商是 ' + r + '，除数是 ' + c : ['往右和往下', '看黄色十字的中心', '横着看三格', '竖着看三格'][i - 72]);
  if (i === 0) {
    add('move', '用 6 作被除数', '二三得六，把六放到除号前面。', cardMove(true, false));
    add('fact', '换另一个数作除数', '六除以二得三。换成除以三，也能写一张卡片。', tap(540, 233));
    show('同一句口诀，写了两张卡片', '六除以三得二。两张卡片都用二三得六。', quotient(6, 2), quotient(6, 3));
  } else if (i === 1) {
    add('swipe', '横着看第一行', '一除以一，二除以二，商都是一。', swipe(tableAt(1, 1), tableAt(1, 4)));
    add('swipe', '竖着看第一列', '再看第一列，这些算式的除数都是一。', swipe(tableAt(1, 1), tableAt(4, 1)));
    show('一格放一张卡片', '商相同的排在一行，除数相同的排在一列。', '同行的商相同，同列的除数相同。');
  } else if (i < 72) {
    add('swipe', '沿着商是 ' + r + ' 的这一行', '商是' + num(r) + '，从左边的' + num(r) + '往右找。', swipe(tableAt(r, 0), tableAt(r, c)));
    // 第一行紧挨表头，手指会挡住整个箭头，直接点交叉点。
    if (r === 1) add('fact', '除数 ' + c + ' 的正下方', '第一行就在表头下面，找到除数' + num(c) + '正下方的格子。', tap(...tableAt(r, c)));
    else add('swipe', '从除数 ' + c + ' 找到交叉的格子', '再从上面的除数' + num(c) + '往下找。', swipe(tableAt(0, c), tableAt(r, c)));
    show(multiplicationFact(r, c), multiplicationFact(r, c) + '。填' + num(r * c) + '除以' + num(c) + '，商是' + num(r) + '。', quotient(r * c, c));
  } else if (i === 72) {
    add('swipe', '从 4 ÷ 2 往右看', '这一行的商都是二，除数一个比一个多一。', swipe(tableAt(2, 2), tableAt(2, 7)));
    add('swipe', '再从 4 ÷ 2 往下看', '这一列都除以二，商一个比一个多一。', swipe(tableAt(2, 2), tableAt(7, 2)));
    show('每次走一格', '往右，除数多一。往下，商多一。', '往右商不变，往下除数不变。');
  } else if (i === 73) {
    add('fact', '从 30 ÷ 5 想到一句口诀', '找到黄色十字中间的三十除以五。', tap(...tableAt(6, 5)));
    show('五六三十', '五六三十，三十除以五得六。', quotient(30, 5));
  } else if (i === 74) {
    add('swipe', '左右两格的商也都是 6', '左边除以四，右边除以六，都要得到六。', swipe(tableAt(6, 4), tableAt(6, 6)));
    show('三个商都是 6', '四六二十四，六六三十六。横着三格的商都是六。', quotient(24, 4), quotient(36, 6));
  } else {
    add('swipe', '这一列都除以 5', '中间的商是六，上面比六少一，下面比六多一。', swipe(tableAt(5, 5), tableAt(7, 5)));
    show('从上到下，商是 5、6、7', '五五二十五，五七三十五。往下走一格，商就多一。', quotient(25, 5), quotient(35, 5));
  }
  return frames;
}

function hideCell(i: number) {
  const { frames, add, show } = lesson('hideCell', i, i ? '用行和列找出藏起来的算式' : '和同伴玩猜算式');
  if (i === 0) {
    add('group', '先选一格盖起来', '选一格盖住，请同伴来猜。', tap(...tableAt(4, 3)));
    show('被盖住的一格', '沿着这一行找商，再沿着这一列找除数。', '看行找商，看列找除数。');
  } else {
    add('swipe', '往左找商', '从盖住的格子向左看，找到商。', swipe(tableAt(4, 3), tableAt(4, 0)));
    add('swipe', '往上找除数', '商是四。再往上看，找到除数。', swipe(tableAt(4, 3), tableAt(0, 3)));
    add('fact', '商是 4，除数是 3', '三四十二，猜它是十二除以三。揭开看一看。', tap(...tableAt(4, 3)));
    show('换你选一格，点一下盖住，再点一下揭开', '十二除以三得四。轮到你了，点一格盖住，再点一下揭开。', quotient(12, 3));
  }
  return frames;
}

export function studySteps(plan: StudyPlan, index: number) {
  switch (plan.task) {
    case 'bands': return bands(index);
    case 'symbols': return symbols(index);
    case 'history': return history(index);
    case 'recall': return recall(index);
    case 'triangle': return triangle(index);
    case 'divisionTable': return table(index);
    case 'hideCell': return hideCell(index);
  }
}
