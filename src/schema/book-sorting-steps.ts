/**
 * 分类与整理逐问跟学。先挑一个标准，再把同类移到一起，或给每件物品涂一个圈。
 * 二次分类始终带着第一次选出的那一批。自选标准只举例，不代填孩子的表格。
 */
import type { SortingPlan } from './book-activity.ts';
import type { LessonFrame } from './book-lesson-steps.ts';
import {
  animals, bagItems, balloons, buttonBoxes, buttons, cards, clothes, differences, leafNames, leaves, people, shapes, signs, vegetables, vegetableNames, votes, withWater,
} from './book-sorting-material.ts';
import { chart, look, pairs, partition, range, road, sort, voteSet } from './book-sorting-scenes.ts';
export type { SortingPicture } from './book-sorting-scenes.ts';

const balloonShapes = partition('balloons', ['花形', '心形', '椭圆形'], balloons.map(b => b.shape));
const colors = partition('balloons', ['红色', '黄色', '蓝色'], balloons.map(b => b.color + '色'));
const leafSet = partition('leaves', leafNames, leaves);
const food = partition('vegetables', vegetableNames, vegetables);
const byAge = partition('people', ['大人', '孩子'], people.map(p => p.adult ? '大人' : '孩子'));
const wardrobe = partition('clothes', ['上衣', '裤子'], clothes.map(s => s === '上衣' ? s : '裤子'));
const wings = partition('animals', ['有翅膀', '没翅膀'], animals.map(s =>
  ['猫头鹰', '鸽子', '蝴蝶', '喜鹊', '鹰'].includes(s) ? '有翅膀' : '没翅膀'));
const outlines = ['三角形', '正方形', '圆形'];
const buttonShapes = partition('buttons', ['方扣', '圆扣'], buttons.map(b => b.shape + '扣'));
const buttonColors = partition('buttons', buttonBoxes.map(name => name + '扣'), buttons.map(b => b.color + b.shape + '扣'));
const water = partition('classmates', ['带了', '没带'], withWater.map(has => has ? '带了' : '没带'));
const cardSet = partition('cards', outlines, cards.map(c => c.shape));
const roadSigns = partition('signs', ['长方形', '三角形', '圆形'], signs.map(s => s.shape));
const subtraction = partition('differences', ['一位数', '两位数'], differences.map(([, b]) => b < 10 ? '一位数' : '两位数'));
const flat = ['正方形', '长方形', '三角形', '圆'];
const figures = partition('shapes', ['平面', '立体'], shapes.map(s => flat.includes(s) ? '平面' : '立体'));

function balloonSteps(i: number) {
  if (!i) return sort(balloonShapes, '按形状分气球', ['花形都放一起。', '不同颜色的心形也放一起。', '剩下的是什么形状？'],
    '只看形状，不同颜色也能放在一起。', '花形　心形　椭圆形');
  if (i === 1) return sort(balloonShapes, '每种形状各有几只？', ['先找花形。', '再找心形。', '最后数椭圆形。'],
    '花形三个，心形四个，椭圆形五个。', '花形 3　心形 4　椭圆形 5');
  if (i === 2) return chart(balloonShapes, range(3), '一个圈代表一只气球', '每种形状各画一列。',
    '换一种形状，换一列，从底线往上画。', '3 + 4 + 5 = 12（只）');
  if (i === 3) return chart(balloonShapes, [0, 2], '哪种最多，哪种最少？', '从同一条底线往上比。',
    '椭圆形这一列最高，花形这一列最低。', '椭圆形最多，花形最少。', true);
  return chart(colors, range(3), '这次按颜色记，和刚才一样吗？', '一个圈记一只气球。',
    '红色四个，黄色五个，蓝色三个。', '红色 4　黄色 5　蓝色 3');
}

function vegetableSteps(i: number) {
  if (!i) return look('vegetables', [0, 7, 2], ['番茄', '红椒', '青椒'], '只看颜色能认出同一种菜吗？',
    '看看两样红色的菜，哪样和青椒更像？', '红椒和青椒都属于甜椒。', '按种类分。');
  if (i === 6) return chart(food, range(5), '怎么检查有没有重复或遗漏？', '每样蔬菜只记一次。',
    '五种菜合起来，正好十四个。', '5 + 4 + 2 + 2 + 1 = 14');
  if (i === 7) return chart(food, [0, 4], '哪种菜最多，哪种最少？', '找最高和最低的两列。',
    '甜椒最多，胡萝卜最少。', '甜椒最多，胡萝卜最少。', true);
  const hint = ['红色和绿色的都找到了吗？', '别漏了靠边的那一个。', '深绿和浅绿都要数。', '换了方向，还是同一种。', '从上到下检查一遍。'][i - 1];
  const name = vegetableNames[i - 1], unit = i === 3 || i === 5 ? '根' : '个';
  return chart(food, [i - 1], name + '有几' + unit + '？', hint, '找到一个就涂一个圈。', name + ' ' + food.bins[i - 1].length + ' ' + unit);
}

function peopleSteps(i: number) {
  if (!i) return look('people', [0, 1], ['大人', '孩子'], '分两组做游戏', '试试看，每个人都能只进一组吗？',
    '比如按大人和孩子分。', '每人只进一组。');
  if (i === 2) return sort(partition('people', ['男', '女'], people.map(p => p.male ? '男' : '女')),
    '按右边表头分组', ['先看男的一组。', '再看看女的一组。'], '男的七人，女的七人，共十四人。', '男 7 人　女 7 人');
  if (i === 3) return sort(partition('people', ['抱球', '没抱球'], people.map(p => p.ball ? '抱球' : '没抱球')),
    '还能怎样分成两组？', ['谁手里有足球？', '其余的人放哪里？'], '一人抱球，十三人没抱球。', '抱球 1 人　没抱球 13 人');
  return sort(byAge, i === 1 ? '按大人和孩子分' : '分法变了，总人数会变吗？', ['先数大人。', '再数孩子。'],
    i === 1 ? '八个大人，六个孩子，一共十四人。' : '不重复，不遗漏，总数就不变。', '8 + 6 = 14（人）');
}

function buttonSteps(i: number) {
  if (!i) return look('buttons', [5, 2], ['方形，四孔', '圆形，两孔'], '这两粒红纽扣哪里不同？',
    '先看外面，再看里面。', '形状和孔数都不同。', '选一个特点来分。');
  if (i === 1) return sort(buttonShapes, '第一次按形状分', ['先放方扣。', '再放圆扣。'],
    '形状相同就放在一起，颜色和孔数可以不同。', '方扣　圆扣');
  if (i === 2) return sort(partition('buttons', ['红方扣', '蓝方扣'], buttons.map(b => b.color + '方扣'), buttonShapes.bins[0]),
    '只在方扣里继续分', ['哪些是红色的？', '蓝色的放另一格。'], '原来这一组，还可以按颜色再分。', '红方扣　蓝方扣');
  return sort(buttonColors, '先分形状，再分颜色', ['红方扣仍在方扣这一边。', '再找蓝方扣。', '红圆扣要跟红方扣放在一起吗？', '蓝圆扣在哪一格？'],
    '每边分成红蓝两类，合起来四类。', '方扣 2 类　圆扣 2 类');
}

function signSteps(i: number) {
  if (!i) return look('signs', [0, 8], ['长方形', '圆形'], '都有箭头，外形相同吗？',
    '先沿着最外边看。', '这次只看外框，不看里面的图。', '按形状分。');
  if (i <= 3) return chart(roadSigns, [i - 1], '找出' + roadSigns.names[i - 1] + '标志',
    ['箭头和车会改变外形吗？', '数数外框有几条边。', '蓝底的牌子里有圆形吗？'][i - 1],
    '每找到一块就记一次。', roadSigns.names[i - 1] + ' ' + roadSigns.bins[i - 1].length + ' 个');
  if (i === 4) return chart(roadSigns, range(3), '填完怎样检查？', '按表头的顺序记。', '三类合起来正好九个。', '4 + 2 + 3 = 9（个）');
  if (i === 5) return sort(partition('signs', ['蓝底', '黄底', '红圈'], signs.map(s => s.color)), '除了形状还能怎么分？',
    ['找蓝底的，别漏了圆牌。', '哪些是黄底的？', '最后找白底带红圈的。'], '按颜色分，蓝底五个，黄底两个，红圈两个。', ['蓝底 5　黄底 2　红圈 2']);
  return chart(roadSigns, [0, 2], '能提一个比多少的问题吗？', '找两列，从同一条线比起。',
    '比如长方形比圆形多几个？', '长方形多 1 个。', true);
}

function shapeSteps(i: number) {
  if (!i) return look('shapes', [1, 0], ['平面图形', '立体图形'], '哪个图形能看见好几个面？',
    '比比三角形和正方体。', '可以按平面图形和立体图形分。', '选一个标准。');
  if (i === 1) return sort(figures, '分成两类，填表记录', ['哪些是平面图形？', '再找立体图形。'],
    '平面图形十五个，立体图形十三个。', ['平面 15　立体 13', '15 + 13 = 28']);
  if (i === 3) return sort(partition('shapes', flat, shapes, figures.bins[0]), '只看平面图形，还能怎么分？',
    ['斜放的正方形也要算。', '再找其余的长方形。', '三条边的放一起。', '最后数圆。'], '三个正方形，五个长方形，三个三角形，四个圆。', '3 + 5 + 3 + 4 = 15');
  const solid = partition('shapes', ['正方体', '长方体', '圆柱'], shapes, figures.bins[1]);
  if (i === 2) return sort(solid, '只看立体图形，还能怎么分？', ['先单独挑出正方体。', '再找其余的长方体。', '剩下的是什么？'],
    '三个正方体，六个长方体，四个圆柱。', '3 + 6 + 4 = 13');
  return chart(solid, [1, 2], '用第二次的分类结果提问', '挑两列比较。', '单独分出正方体以后，长方体比圆柱多几个？', '6 − 4 = 2（个）', true);
}

export function sortingSteps({ task }: SortingPlan, i: number): LessonFrame[] {
  switch (task) {
    case 'balloons': return balloonSteps(i);
    case 'life':
      if (!i) return sort(partition('life', ['铅笔', '橡皮'], ['铅笔', '橡皮', '铅笔', '铅笔', '橡皮', '铅笔']),
        '整理文具盒', ['哪些能写字？', '哪些能擦掉铅笔字？'], '分开放，再找就方便了。', '铅笔一格，橡皮一格。');
      return sort(partition('life', ['蓝铅笔', '红铅笔'], ['蓝铅笔', '', '红铅笔', '蓝铅笔', '', '蓝铅笔'], [0, 2, 3, 5]),
        i === 1 ? '想找一支蓝铅笔' : '还剩几支蓝铅笔？', ['在铅笔里看颜色。', '把另一种颜色也收好。'],
        i === 1 ? '先看铅笔，再找蓝色。' : '只数蓝色这一组，共三支。', i === 1 ? '同色放一起。' : '这里有 3 支蓝铅笔。');
    case 'leaves':
      if (!i) return look('leaves', [2, 0], ['宽叶', '细长叶'], '都是绿叶，涂在同一列吗？',
        '看看叶子的宽窄。', '形状不同，分开记录。', '每片叶子涂一个圈。');
      return chart(leafSet, [i - 1], '找出所有的' + leafNames[i - 1],
        ['右边斜着的也看看。', '形状相同，大小可以不同。', '换个方向，还像小扇子吗？', '横着、竖着、斜着的都要找。'][i - 1],
        '每片叶子涂一个圈，从下往上数。', leafNames[i - 1] + ' ' + leafSet.bins[i - 1].length + ' 片');
    case 'vegetables': return vegetableSteps(i);
    case 'people': return peopleSteps(i);
    case 'clothes':
      if (i === 1) return look('clothes', [0, 1, 6], ['上衣', '裤子', '裤子'], '上排写什么？', '看穿在什么位置。', '长裤和短裤都属于裤子。', '上衣　裤子');
      return sort(wardrobe, i ? '每个衣架只数一次' : '衣柜里的衣服怎样分两类？', ['先找上衣。', '长裤和短裤都放这边。'],
        i ? '五件上衣，四条裤子，正好九个衣架。' : '按穿在身上的位置分。', i ? '上衣 5 件　裤子 4 条' : '上衣　裤子');
    case 'animals':
      if (!i) return look('animals', [3, 2, 7], ['有翅膀', '有翅膀', '没翅膀'], '蝴蝶能和鸟分在一起吗？', '试试按有没有翅膀分。',
        '蝴蝶也有翅膀。', '每只动物只进一组。');
      if (i === 2) return chart(wings, [0, 1], '看记录，提个问题', '比较两列的高低。', '比如有翅膀的比没翅膀的多几只？', '5 − 4 = 1（只）', true);
      return sort(wings, '每只动物都只记一次', ['找有翅膀的。', '再找没翅膀的。'], '有翅膀的五只，没翅膀的四只。', '有翅膀 5　没翅膀 4');
    case 'buttons': return buttonSteps(i);
    case 'pairs': return pairs(i);
    case 'cards':
      if (!i) return look('cards', [0, 2], ['三角形', '正方形'], '都有桃，外框一样吗？', '只看外面的边。', '斜着放，正方形还是正方形。', '按外框分。');
      if (i === 1) return sort(cardSet, '按形状整理卡片', ['先找三角形。', '再看正方形。', '圆形还有几张？'],
        '三角形四张，正方形五张，圆形六张。', ['三角形 4　正方形 5　圆形 6', '4 + 5 + 6 = 15']);
      return sort(partition('cards', ['梨', '桃', '苹果'], cards.map(c => c.fruit), cardSet.bins[0]), '三角形卡片还能再分吗？',
        ['先挑里面画梨的。', '哪张画的是桃？', '还剩什么水果？'], '三角形里有两张梨，一张桃，一张苹果。', '梨 2 张　桃和苹果各 1 张');
    case 'vehicles': return road(i);
    case 'bag':
      if (i) return look('bag', [0, 1, 2], ['放书', '放本子', '放笔'], '要交作业，到哪一层找？', '先想它和什么放在一起。', '从放本子的那一层找。', '同类物品放一起。');
      return sort(partition('bag', ['书', '本子', '笔'], bagItems), '整理自己的书包',
        ['书放在哪一层？', '本子一起放。', '笔收到笔袋里。'], '常常一起用的东西放在一起。', '书、本子、笔各有位置。');
    case 'votes':
      if (!i) return look('dots', [1, 0], ['一名同学', '不计入'], '哪种圈代表一名同学？', '涂色的和没涂色的有什么不同？', '只数涂了色的圈。', '一个实心圈代表 1 人。');
      if (i < 6) return chart(voteSet, [i - 1], '最喜欢' + votes[i - 1][0] + '的有几人？', '从最下面数起，遇到空圈就停。', '一人对应一个涂色圈。', votes[i - 1][1] + ' 人');
      return chart(voteSet, i === 6 ? range(5) : [1, 2], i === 6 ? '哪种动物最受欢迎？' : '哪两种动物的人数一样多？',
        '从同一条底线往上比。', i === 6 ? '大熊猫这一列涂得最高，人数最多。' : '猴和猫两列涂色一样高。', i === 6 ? '最喜欢大熊猫的人最多。' : '猴和猫的人数一样。', true);
    case 'signs': return signSteps(i);
    case 'differences':
      if (i <= 1) return look('differences', i ? [1, 9, 10] : [0, 3], i ? ['一位数', '两位数', '两位数'] : ['一位数', '两位数'],
        i ? '怎样给这两类起名字？' : '减号后面的数有什么不同？', '只看减号后面的数。', '减号后面的数叫减数。', '减数是一位数或两位数。');
      return i === 2 ? sort(subtraction, '按减数的位数分', ['先找减去一位数的。', '再找减去两位数的。'],
        '减去一位数的七道，减去两位数的四道。', '一位数 7 道　两位数 4 道')
        : sort(partition('differences', ['不退位', '退位'], differences.map(([a, b]) => a % 10 < b % 10 ? '退位' : '不退位'), subtraction.bins[0]),
          '减去一位数的还能怎么分？', ['个位够减的放一起。', '哪些需要退位？'], '三道不用退位，四道要退位。', '3 + 4 = 7（道）');
    case 'classmates':
      if (!i) return sort(water,
        '今天带水杯了吗？', ['先找带水杯的同学。', '没带的同学也要记。'], '带了两个水杯也只算一个人。', '按人分成两组。');
      return chart(water, [0, 1],
        '怎样记录自己的调查？', '一人一个圈。', '把两栏相加，和全班人数核对。', '换成你们班的人数。');
    case 'shapes': return shapeSteps(i);
    case 'journal': return i ? chart(balloonShapes, range(3), '怎样让同伴看懂你的记录？', '给每列写上名字。', '认准列名，数圈就知道有多少。', '一个圈代表一样物品。')
      : sort(buttonShapes, '说说你是怎样分类的', ['说出第一次分的标准。', '看看能不能再分。'], '先按形状分，再在每组里按颜色分。', '形状 → 颜色');
  }
}

// 一列读完才记该列，拖放后只记已经移动的那一批。开放题的示例不占用孩子的作答格。
export function sortingReveal(plan: SortingPlan, i: number, step: number): string[] {
  const { task, fields, page } = plan;
  if (i < 0 || !fields[i] || ['animals', 'clothes', 'differences', 'shapes'].includes(task) ||
    task === 'people' && i === 3 || task === 'signs' && i === 5) return [];
  const frame = sortingSteps(plan, i)[step];
  if (!frame || frame.picture.kind !== 'sorting') return [];
  const p = frame.picture;
  let indices = frame.demo ? fields[i] : [];
  if (p.view === 'chart' && fields[i].length > 1 && !frame.demo && task !== 'leaves') indices = p.columns.slice(0, step);
  if (p.view === 'sort' && task === 'buttons' && i >= 2) indices = p.set.bins.slice(0, step).flat();
  if (p.view === 'pairs' && i === 3 && step === 1) indices = [4];
  if (p.view === 'road' && i === 1 && frame.demo) indices = fields[0].concat(indices);
  const ids = plan.groups.flat();
  return indices.map(index => page + '.' + ids[index]);
}
