/**
 * 从同数连加到六的乘法口诀。各问从原题条件构造组数、加数和乘数，
 * 配音和手势共用这一份图。刚认识乘法时先说每组和几组，学过口诀后再引入口诀。
 */
import type { TimesLessonPlan } from './book-activity.ts';
import { count, multiplicationFact, num, product } from './book-lesson-story.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import { addition, bothWays, dots, fact, groups, multiples, range, repeat, saying, type TimesGroups } from './book-times-groups.ts';
import { chain, chooseSign, reverseFact, rhymeSteps, tableSteps, tags, type TimesCard } from './book-times-cards.ts';
import { frogs, houses, jumps, river, shift, timesSign, triples, type TimesMotion } from './book-times-motion.ts';
import { applyTimes } from './book-times-stories.ts';
import { familyExpressions, mixedExpressions } from './book-times-material.ts';

export type TimesLessonPicture = { kind: 'timesLesson' } & (TimesGroups | TimesCard | TimesMotion);

function park(i: number, review: boolean) {
  if (review && i === 3) return tags('这些加法有什么共同点？', ['3 + 3 + …', '6 + 6 + …', '2 + 2 + …'], ['每次加 3', '每次加 6', '每次加 2'],
    '只看同一道里的加数。', '每道题里加数都相同。换个数试试。', addition(4, 3));
  if (review && i === 4) return tags('怎样说清一长串加法？', ['2 + 2', '…', '+ 2 + 2'], ['加数是 2', '接着写', '共 20 个'],
    '想象写了二十个二。', '每次写二，一共写二十次。', '20 个 2 相加。');
  const k = review ? [1, 0, 2][i] : i;
  const size = [6, 3, 2, 1][k], n = [4, 5, 7, 2][k];
  const unit = ['节', '架', '排', '匹'][k];
  const title = ['小火车', '小飞机', '过山车', '两匹白马'][k] + '上一共坐了多少人？';
  const hint = ['车头没有乘客，只数坐人的车厢。', '每架坐几人？', '每一排都坐了几人？', '看看两匹白马各坐几人。'][k];
  return groups('乘客', repeat(size, n), title, hint, '每' + unit + count(size) + '人，' + saying(n, size) + '相加得' + num(size * n) + '。',
    review ? [n + ' 个 ' + size + ' 相加', addition(size, n)] : addition(size, n) + '（人）');
}

function twenty(i: number) {
  if (!i) return tags('3 + 3 + 3 + 3 + 3', repeat(3, 5).map(String), ['第 1 个', '第 2 个', '第 3 个', '第 4 个', '第 5 个'],
    '只数加数，加号不算。', '每点到一个三，才数一次。', '5 个 3 相加。');
  if (i === 1) return tags('5 个 3 的和', ['3', '×', '5', '=', '15'], ['加数', '乘', '次数', '等于', '和'],
    '加数是几，出现了几次？', '三乘五等于十五。', [addition(3, 5), product(3, 5)]);
  if (i === 2) return tags('乘法算式的各部分叫什么？', ['3', '×', '5', '=', '15'], ['乘数', '乘号', '乘数', '等号', '积'],
    '顺着算式，给每个部分找名字。', '乘号两边的数都叫乘数，得数叫积。', product(3, 5));
  return tags('20 个 2 相加，怎样写得短些？', ['2', '×', '20'], ['每次写 2', '乘号', '写 20 次'],
    '先看加数，再看写几次。', '加数是二，一共写二十次。', '2 × 20');
}

function change(i: number) {
  const n = i ? 4 : 7, size = i ? 2 : 5;
  return groups(i ? '西瓜' : '圆片', repeat(size, n), i ? '2 × 4 − 2，去掉几排？' : '5 × 6 + 5，添了几组？',
    i ? '每排两块，去掉最后一排。' : '看看旁边的五个点够不够一整组。',
    i ? '四排去掉一排，还剩三排。' : '一圈五个，添一圈，六组变成七组。',
    i ? '2 × 4 − 2 = 2 × 3' : '5 × 6 + 5 = 5 × 7',
    { start: n - 2, direction: i ? 'rows' : 'columns', removed: i ? 2 : 0, extra: n - 1 });
}

function repeated(i: number) {
  const [size, n] = [[8, 5], [9, 4], [15, 3], [18, 2]][i];
  return groups('数卡', repeat(size, n), ['8 × 5', '9 × 4', '15 × 3', '2 × 18'][i] + '，改用加法怎么算？',
    ['每加一个八，就数一次。', '两个九先合成一份。', '先算两个十五的和。', '交换乘数，写两个十八相加。'][i],
    ['五个八得四十。', '两个十八相加得三十六。', '三十再加十五得四十五。', '乘数交换，积不变。'][i],
    [addition(size, n), i === 3 ? product(2, 18) : product(size, n)]);
}

function families(i: number) {
  if (i === 9) return tags('读同一栏的三道题', ['6×3+6', '6×5−6', '6×4'], ['添一组', '去一组', '四组'],
    '都说成几个六。', '三个六添一组，五个六去一组，都是四个六。', '6 × 3 + 6 = 6 × 5 − 6 = 6 × 4');
  const n = [4, 5, 3][i % 3], minus = i >= 3 && i < 6, direct = i >= 6;
  return groups('圆片', repeat(6, n + Number(minus)), familyExpressions[i] + ' = □',
    direct ? '每组有六个，想口诀。' : minus ? '减六就是拿走几组？' : '加六正好添几组？',
    saying(n, 6) + '，' + multiplicationFact(6, n) + '。', familyExpressions[i] + ' = ' + 6 * n,
    { direction: 'columns', removed: minus ? 6 : 0, extra: direct ? undefined : minus ? n : n - 1 });
}

export function timesLessonSteps({ task }: TimesLessonPlan, i: number): LessonFrame[] {
  switch (task) {
    case 'park': case 'rides': return park(i, task === 'rides');
    case 'twenty': return twenty(i);
    case 'rods': case 'circles': {
      const circle = task === 'circles';
      const [size, n] = (circle ? [[2, 3], [4, 5]] : [[2, 4], [4, 3], [3, 5]])[i];
      return groups(circle ? '空心圆' : '小棒', repeat(size, n), n + ' 个 ' + size + '，' + (circle ? '画圆' : '摆小棒'),
        '每一组都写一个加数。', '加数是' + num(size) + '，写了' + num(n) + '次。', [addition(size, n), product(size, n)]);
    }
    case 'cherries':
      if (!i) return groups('樱桃', [1, 1, 1], '看第一串樱桃', '顺着果柄数一数。', '前后的樱桃都要数。', '每串 3 颗。');
      return groups('樱桃', repeat(3, 8), i === 1 ? '一串一串数，有几串？' : '8 串樱桃，一共几颗？',
        i === 1 ? '每一下代表几颗？' : '先数前四串，再数后四串。', i === 1 ? '有八串，每串三颗。' : '左右各十二颗，合起来二十四颗。',
        i === 1 ? '8 个 3 相加。' : product(3, 8), i === 1 ? { labels: range(8).map(j => num(j + 1)) } : {});
    case 'array': case 'purple': case 'review': {
      const purple = task === 'purple', review = task === 'review';
      if (review && i === 2) return fact(6, 3, '蓝点每列几个？', '先找一列，再数有几列。');
      const across = purple || review ? !i : i === 0 || i === 2;
      const n = purple ? 3 : 4;
      const [size, groupsCount] = across ? [6, n] : [n, 6];
      const turn = task === 'array' && i === 3;
      return groups(purple ? '紫点' : '红点', repeat(size, groupsCount), '同一片圆，' + (across ? '横着' : '竖着') + '看',
        across ? '每行几个？一共有几行？' : '先看最左一列，再数有几列。',
        turn ? '只换了乘数的位置，圆的总数没变。' : saying(groupsCount, size) + '相加。',
        purple ? size + ' × ' + groupsCount : turn ? bothWays(size, groupsCount) : [addition(size, groupsCount), product(size, groupsCount)],
        { direction: across ? 'rows' : 'columns', turn });
    }
    case 'cake': return groups('蛋糕', repeat(4, 3), '一共有多少块蛋糕？', i ? '按排数，每排写一个加数。' : '看第一排有几块。',
      i ? '三行，每行四块。' : '下面还有两排一样多的。', i ? [addition(4, 3), product(4, 3)] : '第一排 4 块。',
      { direction: 'rows', end: i ? 3 : 1 });
    case 'houses': return houses(i);
    case 'sumProduct': return dots(8, 3, i ? '乘数是 8 和 3，积是多少？' : '3 个 8 相加，和是多少？',
      '先合两个八。', '十六再加八得二十四。', i ? product(8, 3) : addition(8, 3), { direction: 'rows' });
    case 'opinions': return i ? dots(4, 3, '3 个 4 和 4 个 3 一样多吗？', '横着看三个四。', '竖着是四个三，总数都是十二。',
      bothWays(4, 3), { direction: 'rows', turn: true }) : dots(6, 2, '2 个 6 的和能写成 6 × 6 吗？',
      '先摆两个六。', '六乘六要摆六组，这里只有两组。', '6 + 6 = 6 × 2');
    case 'split20': {
      const size = [5, 4, 10][i], n = 20 / size;
      return groups('数卡', repeat(size, n), '把 20 拆成几个' + size + '？', '每多一个加数，数一次。',
        '数了' + num(n) + '个' + num(size) + '，正好是二十。', [product(size, n), addition(size, n)]);
    }
    case 'triangles': return shift(i);
    case 'repeated': return repeated(i);
    case 'change': return change(i);
    case 'sign': return timesSign(!!i);
    case 'fives': return multiples(5, i);
    case 'fours': return multiples(4, i);
    case 'threes': return multiples(3, i);
    case 'twos': return multiples(2, i);
    case 'relay': return tags('接口诀', i ? ['？', '十五'] : ['三五', '？'], ['三五', '十五'], i ? '十五是几个五？' : '听三五，接后半句。',
      '三个五合起来是十五。', '三五十五', [i ? 0 : 1]);
    case 'bananas': return !i ? groups('香蕉', repeat(1, 5), '一把有几根香蕉？', '从尖头开始，一根一根数。', '连在一起的有五根。', '一把 5 根。')
      : groups('香蕉', repeat(5, 4), '一把 5 根，一共 4 把', i === 1 ? '每把只数一次。' : '把两个乘数从小到大说。',
        '四个五，四五二十。', i === 1 ? product(5, 4) : '四五二十');
    case 'one': return groups('小棒', [1], i ? '一一得几？' : '1 × 1 是多少？', '只摆一组，每组一根。', '一个一还是一。', i ? '一一得一' : product(1, 1));
    case 'facts': return dots(4, i ? 2 : 3, i ? '4 × 2 用哪句口诀？' : '3 × 4 用哪句口诀？', i ? '小的乘数先念。' : '从两个四再添一组。',
      i ? '两个四，二四得八。' : '三个四，三四十二。', i ? [product(4, 2), '二四得八'] : [product(3, 4), '三四十二']);
    case 'objects': return groups(i ? '灯' : '盒子', repeat(i ? 3 : 2, 3), i ? '每根杆挂几盏灯？' : '一袋里有几盒？',
      i ? '先数灯，再数横杆。' : '每一袋算一组。', i ? '一个三数灯，一个三数杆。' : '三袋，每袋两盒。', product(i ? 3 : 2, 3));
    case 'apples': return groups('苹果', repeat(i + 1, i + 1), '第 ' + (i + 1) + ' 组苹果有几个？', i === 4 ? '行数和每行个数都加一。' : '先数一行，再数几行。',
      '每行' + count(i + 1) + '个，有' + count(i + 1) + '行。', [product(i + 1, i + 1), multiplicationFact(i + 1, i + 1)], { direction: 'rows' });
    case 'jumps': return jumps(i);
    case 'reverse': return reverseFact(i);
    case 'pencils': return groups('铅笔', repeat(5, 2 + i), '有多少支铅笔？', '每种颜色算一组。', i ? '蓝、红、绿各五支。' : '蓝、红各五支。',
      product(5, i + 2) + '（支）', { direction: 'rows' });
    case 'river': return river(i);
    case 'triples': return triples(i);
    case 'shapes': return i === 2 ? groups('三角形', repeat(2, 4), '一个圆能换几个三角形？', '四个方框，每框换两个三角形。',
      '四个二，正好八个。', '○ = 8 个 △') : dots(2, 3, i ? '△ × □ = 6' : '△ + △ + △ = 6',
      i ? '几个二合起来得六？' : '把六点分成一样多的三堆。', '每堆两个，三堆是六个。', i ? '□ = 3' : '△ = 2');
    case 'sixes': return multiples(6, i);
    case 'sixFacts':
      if (i === 3) return dots(6, 3, '三六这句口诀，怎样想起来？', '两个六再添一个六。', '也可以三个五，每组添一个。',
        ['12 + 6', '15 + 3'], { labels: ['一组', '两组', '三组'] });
      return fact(i === 1 ? 5 : 6, [3, 6, 4][i], ['三六', '五六', '四六'][i] + '，接下去怎么说？',
        ['三个六，每组六个。', '六个五，比五个五多一个五。', '四个六，分成两边。'][i]);
    case 'ants': return groups('蚂蚁', repeat(6, i ? 6 : 3), '每只蚂蚁六条腿', i ? '分两群，每群三只。' : '三只蚂蚁，几个六？',
      i ? '两群各十八条，合起来三十六条。' : '三六十八。', product(6, i ? 6 : 3) + '（条）');
    case 'mixed': {
      if (i >= 9) return chain(task, i);
      const [a, b] = mixedExpressions[i].split('×').map(Number);
      return dots(b, a, mixedExpressions[i] + ' = □', '想想' + saying(a, b) + '。', multiplicationFact(a, b) + '。', product(a, b));
    }
    case 'families': return families(i);
    case 'compare': return groups('地砖', repeat(i ? 6 : 5, i ? 4 : 5), (i ? '右' : '左') + '图的浅黄色方格有几个？', '先数整块，再看白格。',
      i ? '两图都去掉两格，左边多一格。' : '二十五格里有两格是白的。', i ? '6 × 4 − 2 = 22（个）' : '5 × 5 − 2 = 23（个）',
      { direction: 'rows', removed: 2 });
    case 'table': return tableSteps(i);
    case 'signs': return chooseSign(i);
    case 'frogs': return frogs(i);
    case 'rhymes': return rhymeSteps(i);
    case 'chains': return chain(task, i);
    default: return applyTimes(task, i);
  }
}
