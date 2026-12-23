/**
 * 复习中的方位、分类和养鸡鸭。跟学的指示、配音与画面共用位置和计数。
 * 房间和分类只示范一种安排，回看按当前小问恢复，不能拿示范限制孩子的解法。
 */
import { carRows } from './book-practice.ts';
import { count, drag, num, story, swipe, tap, type Point } from './book-lesson-story.ts';

export const chickHome: Point = [465, 177];
const compass = swipe([732, 110], [732, 55]);
export const animalCard = (i: number): Point => [97, 55 + i * 77];
export const residents = [
  { name: '小兔', side: '上', direction: '北', house: [465, 64] },
  { name: '小羊', side: '下', direction: '南', house: [465, 290] },
  { name: '小猫', side: '左', direction: '西', house: [279, 177] },
  { name: '小狗', side: '右', direction: '东', house: [651, 177] },
] satisfies { name: string; side: string; direction: string; house: Point }[];

function homes(index: number) {
  const i = index - 2;
  const title = i < 0 ? ['先找到小鸡家', '看懂图上的方向'][index] : '给' + residents[i].name + '安家';
  const { frames, add, show } = story(title, { kind: 'practice', task: 'homes', index });
  if (index === 0) {
    add('ready', '找到中间的房子', '四只小动物要搬家。要说清方向，先找到小鸡家。', tap(...chickHome));
    show('说方向先定起点', '四间空房都在小鸡家周围。说方向的时候，都从小鸡家出发。', '从小鸡家往外看。');
  } else if (index === 1) {
    add('ready', '顺着图上的指北针', '右上角的箭头指向北，顺着箭头走。', compass);
    show('这张图上，北在上方', '上面是北，下面是南。面向北，左边是西，右边是东。', '上北，下南，左西，右东。');
  } else {
    const { name, side, direction, house } = residents[i];
    add('move', '把' + name + '送到' + side + '面的房子', (i ? '' : '我们试一种分法。') + '让' + name + '住在' + side + '面。', drag(animalCard(i), house));
    add('swipe', '从小鸡家走到' + name + '家', '从小鸡家向' + side + '走，就到了' + name + '家。', swipe(chickHome, house));
    const sentence = name + '家在小鸡家的' + direction + '面。';
    show(i === 3 ? '换一种住法，方向也要跟着说' : '向' + side + '就是向' + direction, sentence +
      (i === 3 ? '你也可以换一种安排，再从小鸡家说说方向。' : ''), sentence);
  }
  return frames;
}

// 同一辆车在两种分法中留在原位。车顶有牌的只有表头第三种。
export const cars = carRows.flatMap((row, r) => row.map((kind, c) => ({
  kind, row: r, at: [row.length === 3 ? 234 + c * 150 : 64 + 115 * c + (r === 1 ? 28 : 0), 33 + r * 52] as Point,
})));
export const carKinds = ['红色货车', '蓝紫色小车', '有小牌子的车', '青绿色小车', '浅蓝色客车'];
export const hasSign = (kind: number) => kind === 2;
export const carHeadings = ['车顶', '有小牌子', '没有小牌子'];
export const carColumn = (col: number): Point => [156 + 244 * col, 246];
export const carScan = swipe([749, 33], [749, 189]);

function vehicles(index: number) {
  const kind = index - 1;
  const title = index === 0 ? '怎样数才不重不漏' : index <= 5 ? '找一找' + carKinds[kind] :
    index === 6 ? '换个顺序再数一遍' : '把这些车分成两类';
  const { frames, add, show } = story(title, { kind: 'practice', task: 'cars', index });
  const marked = cars.filter(c => hasSign(c.kind));
  const n = marked.length, total = cars.length;
  if (index === 0) {
    add('count', '一排一排看，数过就做记号', '先从左往右看看第一排，数过一辆，记一辆。', swipe(cars[0].at, cars[carRows[0].length - 1].at));
    frames[0].counts = carRows[0].map((_, i) => num(i + 1));
    show('接下来，按表头的样子找车', '第一排有六辆。下面把同一款车找出来，分别填进表里。', '每辆车只数一次。');
  } else if (index <= 5) {
    const found = cars.filter(car => car.kind === kind);
    found.forEach(({ at }, j) => {
      const hint = ['红色车头，后面有车厢', '蓝紫色的车，车顶圆圆的', '看准车顶上的小牌子', '青绿色，车顶没有牌子', '浅蓝色，车窗排成一排'][kind];
      add('count', hint, j ? count(j) + '辆。' : hint + '。', tap(...at));
      frames[j].summary += '，已经数了' + j + '辆';
    });
    show(carKinds[kind] + '都找到了', '一共有' + count(found.length) + '辆，记在这种车的下面。', carKinds[kind] + '有 ' + found.length + ' 辆。');
  } else if (index === 6) {
    add('count', '每数完一排，就合起来', '按排数，看看总数和表里合起来的一不一样。', carScan);
    frames[0].counts = carRows.map((_, i) => num(carRows.slice(0, i + 1).flat().length) + '辆');
    show('按排数和按车型数，结果相同', '前三排各六辆，最后三辆，和表里一样，都是二十一辆。',
      carKinds.map((_, i) => cars.filter(car => car.kind === i).length).join(' + ') + ' = ' + total);
  } else if (index === 7) {
    add('ready', '看看这两辆车的车顶', '这辆绿色小车的车顶有小牌子。', tap(...marked[0].at));
    add('ready', '再看旁边这辆车', '这辆车没有。每辆车都能这样分。', tap(...cars[0].at));
    show('只选一个标准', '比如按车顶上有没有小牌子，分成两类。', '有小牌子　没有小牌子');
  } else if (index <= 10) {
    const col = index - 8;
    const label = carHeadings[col];
    add('group', ['先写分类的标准', '给第一类取名字', '给另一类取名字'][col],
      ['我们看车顶，就在左上格记下车顶。', '这辆车有小牌子，记在第一类。', '没有小牌子的车，都归到另一类。'][col],
      col === 0 ? tap(...carColumn(col)) : drag((col === 1 ? marked[0] : cars[0]).at, carColumn(col)));
    show(['看车顶来分', '车顶上有小牌子', '其余的车都在这一类'][col], ['也可以想别的分法。', '车顶上有小牌子，就归到这一列。', '两类正好分完，每辆车只进一列。'][col], label);
  } else if (index === 11) {
    add('count', '数有小牌子的车', '一排排看，只记车顶有小牌子的。', carScan);
    show('三辆、一辆、三辆', '三加一再加三，一共七辆。', '车顶有小牌子的车共 ' + n + ' 辆。');
  } else {
    add('group', '从总数里去掉第一类', '这二十一辆里，去掉有小牌子的七辆，剩下的都没有小牌子。', swipe([400, 303], [644, 303]));
    show('两类合起来还是 ' + total + ' 辆', '二十一减七，剩下十四辆。换个标准，也要把每辆车分进去。', total + ' − ' + n + ' = ' + (total - n) + '（辆）');
  }
  return frames;
}

export const flockAt = (duck: boolean, row: number, col: number): Point => [
  238 + 87 * col, duck ? 63 + 106 * row : 97 + 144 * row,
];
export const pens: [Point, Point] = [[224, 167], [576, 167]];
function poultry(index: number) {
  const title = ['一种鸡有 3 只，另一种有 6 只', '一共养了多少只鸡？', '有 3 种鸭，每种有 6 只', '一共养了多少只鸭？', '再提一个数学问题'][index];
  const { frames, add, show } = story(title, { kind: 'practice', task: 'poultry', index });
  const row = (duck: boolean, r: number, n: number) => swipe(flockAt(duck, r, 0), flockAt(duck, r, n - 1));
  if (index === 0) {
    add('count', '看第一种鸡有几只', '三只鸡，这个三数的是只数。', row(false, 0, 3));
    frames[0].counts = ['一', '二', '三'];
    add('count', '另一种鸡有 6 只', '再看另一种，有六只。', row(false, 1, 6));
    show('两种鸡的只数不一样', '三和六说的都是鸡的只数。', '一种 3 只，另一种 6 只。');
  } else if (index === 1) {
    add('group', '把两种鸡合起来', '两种鸡的只数合起来，用加法。', swipe([102, 97], [102, 241]));
    show('3 只加 6 只', '三加六等于九，一共九只鸡。', '3 + 6 = 9（只）', '答：养了 9 只鸡。');
  } else if (index === 2) {
    add('count', '先看每种有几只', '看一种鸭，有六只。', row(true, 0, 6));
    frames[0].counts = ['一', '二', '三', '四', '五', '六'];
    add('group', '这里的 3 数的是种类', '每排是一种鸭，看看有几排。', swipe([102, 63], [102, 275]));
    frames[1].counts = ['一种', '两种', '三种'];
    show('每种鸭的只数一样', '三种鸭，每种都是六只。', '3 种，每种 6 只。');
  } else if (index === 3) {
    add('group', '每多一种，就多 6 只', '三个六，可以用乘法来算。', swipe([102, 63], [102, 275]));
    frames[0].counts = ['六只', '十二只', '十八只'];
    show('3 个 6 相加', '三六十八，一共十八只鸭。', '3 × 6 = 18（只）', '答：养了 18 只鸭。');
  } else {
    add('ready', '把鸡和鸭放在一起想', '我们知道了鸡有九只，鸭有十八只。', tap(...pens[0]));
    add('group', '可以问一共多少只', '比如，鸡和鸭一共有多少只？把两边的只数合起来。', swipe(...pens));
    show('这是一种问法', '九加十八等于二十七，鸡和鸭一共二十七只。', '鸡和鸭一共有多少只？', '9 + 18 = 27（只）', '答：一共 27 只。');
  }
  return frames;
}

export function situationSteps(task: 'homes' | 'cars' | 'poultry', index: number) {
  return task === 'homes' ? homes(index) : task === 'cars' ? vehicles(index) : poultry(index);
}
