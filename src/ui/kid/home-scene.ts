/**
 * 首页每位老师页上那扇纸雕小景，内联进 kid-page。景是三到五层透明图(assets/scenery/，自己画的，重渲见 scripts/scenery/)，
 * 叠在一起按远近错开挪，看着就有深浅。点课景和点书用同一个入口。
 * 只跟手动：左右翻页、往上推纸、老师换边时才挪，手停画面就停。系统开了「减少动态效果」就不错开。
 *
 * 坐标照 1560×660 的画稿。f 是左右翻页时比纸慢多少(1 = 不动，0 = 跟纸一样)，c 是老师从左边站到右边时往左让几个点。
 * base 是画稿里落在纸上沿的那条线，按纸的上沿缩放。cx 是横屏、竖屏、手机各把画稿的哪一处放在正中。
 */
interface SceneLayer { id: string; x: number; y: number; w: number; h: number; f: number; c: number; drop?: true }
interface Scene { framed?: true; sky: string; bar: string; cx: readonly [number, number, number]; layers: readonly SceneLayer[]; turn?: SceneLayer }

const DAY = { sky: 'linear-gradient(#c4e3ea,#fbf1dc 72%)', bar: '#c4e3ea' };
const HILLS: SceneLayer = { id: 'water-far', x: 0, y: 30.7, w: 1560, h: 629.3, f: .6, c: 14 };
const LAWN: SceneLayer = { id: 'math-near', x: 584.7, y: 426.7, w: 975.3, h: 233.3, f: .12, c: 52 };
// 同一画幅内注册的整层纸雕。远景慢，主体居中偏右，近景让开另一边的老师。
// tall 是近处两层在画稿上沿以外多画的高度。手机竖屏让开页签和刘海时整张景往下放，顶上画着整面墙的要靠它盖到屏幕顶。
function paperScene(id: string, bar: string, light: string, story = false, tall = 0): Scene {
  const depth = story ? [[.6, 14], [.36, 40], [.2, 64], [.1, 96]] : [[.6, 14], [.34, 36], [.12, 56]];
  return {
    framed: true, bar, sky: 'linear-gradient(' + bar + ',' + light + ' 72%)', cx: story ? [780, 900, 973] : [780, 880, 985],
    layers: depth.map(([f, c], i) => ({ id: id + '-' + i, x: 0, y: i > 1 ? -tall : 0, w: 1560, h: i > 1 ? 660 + tall : 660, f, c })),
  };
}
export const HOME_SCENES: Readonly<Record<string, Scene>> = {
  water: { ...DAY, cx: [780, 830, 760], layers: [HILLS,
    { id: 'water-mid', x: 0, y: 242.7, w: 1560, h: 417.3, f: .36, c: 40 },
    { id: 'water-kite', x: 475.3, y: 82, w: 320, h: 197.3, f: .2, c: 64, drop: true },
    { id: 'water-near', x: 888.7, y: 0, w: 671.3, h: 660, f: .1, c: 96 }] },
  math: { ...DAY, cx: [780, 880, 1000], layers: [
    { id: 'math-far', x: 0, y: 61.3, w: 1560, h: 598.7, f: .6, c: 14 },
    { id: 'math-mid', x: 0, y: 82.7, w: 1560, h: 577.3, f: .34, c: 36 }, LAWN],
    // 那摞积木另渲了九个角度，翻页时跟着转
    turn: { id: 'math-blocks', x: 818.7, y: 97.3, w: 422.7, h: 385.3, f: .12, c: 52 } },
  sea: { ...DAY, cx: [780, 950, 1110], layers: [
    { id: 'sea-far', x: 0, y: 49.3, w: 1560, h: 610.7, f: .6, c: 14 },
    { id: 'sea-mid', x: 0, y: 72, w: 1560, h: 588, f: .36, c: 40 },
    { id: 'sea-gull', x: 488, y: 112, w: 465.3, h: 96.7, f: .24, c: 60, drop: true },
    { id: 'sea-near', x: 0, y: 402.7, w: 1560, h: 257.3, f: .1, c: 90 }] },
  well: { sky: '#2a3a39', bar: '#2a3a39', cx: [800, 900, 930], layers: [.62, .5, .37, .22, .06].map((f, i) =>
    ({ id: 'well-' + i, x: 0, y: 0, w: 1560, h: 660, f, c: [8, 26, 46, 68, 96][i] })) },
  crow: paperScene('crow', '#bce4ed', '#fff1c4', true),
  pond: paperScene('pond', '#b5e4ec', '#fff6dc', true),
  falls: paperScene('falls', '#cabfe5', '#ffe3bd', true),
  snow: paperScene('snow', '#b2d5e8', '#f5faff', true),
  rain: paperScene('rain', '#97b1c6', '#e2eee2', true),
  // 屏幕顶上是墙，不是天
  moon: { ...paperScene('moon', '#27385d', '#9aacc9', true, 210), bar: '#5d4647' },
  lotus: paperScene('lotus', '#a4dbe0', '#fff1c6', true),
  peaks: paperScene('peaks', '#efb888', '#fff3d0', true),
  elephant: paperScene('elephant', '#f8c9a2', '#fff1c7'),
  deer: paperScene('deer', '#ffdc9a', '#fff7c9'),
  bridge: paperScene('bridge', '#b4def2', '#fff4d5'),
  reef: paperScene('reef', '#91e1e7', '#11678c'),
  digits: paperScene('digits', '#f5d8b5', '#fff3dc'),
  station: paperScene('station', '#bcdfee', '#fff1c9'),
  map: paperScene('map', '#b7e1d8', '#fff4d1'),
  sports: paperScene('sports', '#bddff4', '#fff4cc'),
  letters: paperScene('letters', '#9ad6ef', '#fff3cd'),
  satchel: paperScene('satchel', '#f9d9ae', '#fff2d4'),
  blocks: paperScene('blocks', '#bfe2e9', '#fff3d0'),
  kitchen: paperScene('kitchen', '#f7dcc3', '#fff2de'),
  geometry: paperScene('geometry', '#cce5df', '#f7f1d4'),
  shop: paperScene('shop', '#ffebc6', '#fff4da'),
  campus: paperScene('campus', '#b3e0ec', '#fff5ce'),
  classroom: paperScene('classroom', '#f9e0b4', '#fff1d9'),
  // 别的学科还没有自己的景
  plain: { ...DAY, cx: [780, 830, 1000], layers: [HILLS, LAWN] },
};
const SUBJECT_SCENES: Readonly<Record<string, string>> = { yuwen: 'water', shuxue: 'math', english: 'sea' };
// 目录里有「1.1～5的认识」「2.2、5、3的倍数」。只去掉课号，不能把题名里的数字吃掉。
// 同名复习课由 lessonName 加上单元名。仅有「整理和复习」时不猜是哪一个单元。
const MATH_TOPICS = {
  digits: [
    '5以内数的认识和加、减法', '1～5的认识', '1～5的认识与书写', '比大小', '第几', '分与合', '1～5的加、减法', '加法', '减法', '0的认识和加、减法',
    '6～10的认识和加、减法', '6～9的认识', '6～9的认识与书写', '比大小、第几', '6～9的加、减法', '6和7的加、减法', '8和9的加、减法',
    '10的认识和加、减法', '10的认识', '10的加、减法', '连加、连减', '加减混合', '11～20的认识', '10的再认识', '11～20的读写和顺序', '简单的加、减法',
    '20以内的进位加法', '9加几', '8、7、6加几', '5、4、3、2加几', '用进位加法解决问题', '20以内的退位减法', '十几减9', '十几减8、7、6', '十几减5、4、3、2',
    '100以内数的认识', '数数、数的组成', '数的顺序、比较大小', '摆一摆，想一想', '100以内的口算加、减法', '口算加法', '口算减法', '100以内的笔算加、减法', '笔算加法', '笔算减法', '数量间的加减关系',
    '1～6的表内乘法', '乘法的初步认识', '1～6的乘法口诀', '5的乘法口诀', '1～4的乘法口诀', '乘加、乘减', '6的乘法口诀',
    '1～6的表内除法', '除法的初步认识', '除法', '用1～6的乘法口诀求商', '7～9的表内乘、除法', '7～9的乘法口诀', '用7～9的乘法口诀求商',
    '有余数的除法', '余数的含义和除法竖式', '用有余数的除法解决问题', '数量间的乘除关系', '倍的认识与应用', '元宵灯会中的数学问题',
    '万以内数的认识', '1000以内数的认识', '10000以内数的认识', '万以内的加法和减法', '加、减法各部分间的关系', '数独游戏',
    '混合运算', '用混合运算解决问题', '多位数乘一位数', '口算乘法', '笔算乘法', '乘数中间或末尾有0的乘法', '数字编码',
    '除数是一位数的除法', '口算除法', '笔算除法', '商中间或末尾有0的除法', '用乘除法解决问题', '先求每份数或份数',
    '小数的初步认识', '小数的大小比较', '简单的小数加、减法', '万以上数的认识', '亿以内数的认识', '亿以上数的认识', '数的大小比较', '数的改写和求近似数', '1亿有多大',
    '多位数乘两位数', '因数中有0的乘法与积的变化规律', '估算与解决问题', '加法模型和乘法模型', '四则运算', '加、减法的意义和各部分间的关系', '乘、除法的意义和各部分间的关系', '括号',
    '运算律', '加法运算律', '加减法的简便计算', '乘法运算律', '乘除法的简便计算', '小数的意义和性质', '小数的意义和读写法', '小数的性质和大小比较',
    '小数点移动引起小数大小的变化', '小数与单位换算', '小数的近似数', '小数的加法和减法', '小数加减法', '小数加减混合运算', '整数加法运算律推广到小数',
    '小数乘法', '小数乘整数', '小数乘小数', '积与因数的关系', '用小数乘法解决问题', '小数除法', '除数是整数的小数除法', '一个数除以小数', '用小数除法解决问题',
    '用字母表示数和数量关系', '用字母表示数', '用字母表示数量关系', '探秘百数表', '因数和倍数', '因数和倍数的认识', '2、5、3的倍数', '质数和合数',
    '生活中的负数', '负数', '负数的认识', '在直线上表示数', '数与代数', '数的运算', '式与方程',
  ],
  blocks: [
    '附页1 长方体展开图', '附页2 正方体展开图', '附页 长方体和正方体展开图', '附页 圆柱展开图',
    '认识立体图形', '观察物体', '观察物体（一）', '观察物体（二）', '观察物体（三）', '观察简单组合体',
    '长方体和正方体', '长方体和正方体的认识', '长方体和正方体的表面积', '长方体和正方体的体积', '体积单位间的进率', '容积和容积单位',
    '圆柱与圆锥', '圆柱', '圆柱的表面积', '圆柱的体积', '圆锥', '圆锥的体积', '圆柱与圆锥的整理和复习',
  ],
  kitchen: [
    '平均分', '分数的初步认识', '初步认识分数', '几分之一', '几分之几', '分数的简单计算', '进一步认识分数', '营养午餐',
    '分数的意义和性质', '分数的意义', '分数与除法', '真分数和假分数', '分数的基本性质', '约分与最大公因数', '约分的方法', '通分与最小公倍数', '通分的方法', '分数和小数的互化',
    '分数的加法和减法', '同分母分数加、减法', '异分母分数加、减法', '分数加减混合运算', '分数乘法', '分数乘整数', '一个数乘分数', '分数、小数混合运算及运算律', '用分数乘法解决问题',
    '分数除法', '倒数的认识', '分数除法的计算', '用分数除法解决问题', '百分数', '百分数的意义', '百分数的应用', '增长率', '百分数（二）', '生活与百分数', '成数',
    '比', '比例', '比和比例', '比例的意义和基本性质', '解比例', '正比例和反比例', '反比例', '比例的应用', '用比例解决问题', '比例的整理和复习',
  ],
  geometry: [
    '认识平面图形', '厘米和米', '身体上的尺子', '身体上的长度', '毫米、分米和千米', '千米的认识', '线和角', '线段、射线、直线', '角的认识', '角的度量',
    '生活中的运动现象', '长方形和正方形', '周长', '图形的面积', '长方形和正方形的面积', '面积单位间的进率', '平行四边形和梯形', '平行四边形和梯形的认识',
    '三角形', '三角形的特性', '三角形的分类', '三角形的内角和', '图形的运动', '图形的运动（二）', '图形的运动（三）', '轴对称', '平移', '旋转', '设计图案', '图案的运动',
    '多边形的面积', '平行四边形的面积', '三角形的面积', '梯形的面积', '组合图形的面积', '格点多边形的面积', '有趣的密铺',
    '圆', '圆的面积', '圆的认识', '圆和扇形的认识', '圆的周长', '外方内圆和外圆内方', '利用圆设计图案', '图形的放大与缩小', '图形与几何', '附页1 轴对称图形与脸谱',
  ],
  shop: ['欢乐购物街', '认识人民币', '买卖我做主', '人民币的简单计算', '单价、数量和总价', '租船问题', '连续涨价与降价', '折扣', '促销问题', '税率', '利率'],
  station: ['时间在哪里', '认识时间', '我与时间的故事', '我的时间小书', '年、月、日的秘密', '速度、时间和路程', '自行车里的数学'],
  map: ['校园小导游', '认识东、南、西、北', '寻找宝藏', '确定位置', '用有序数对确定位置', '用方向和距离确定位置', '图形的位置', '北京五日游'],
  sports: [
    '分类与整理', '数据的收集与整理', '分段整理数据', '条形统计图', '复式条形统计图', '平均数与条形统计图', '平均数',
    '可能性', '事件发生的可能性', '掷一掷', '折线统计图', '单式折线统计图', '复式折线统计图', '体育中的数学', '确定达标线', '统计与概率',
  ],
};
const MATH_SCENES = new Map(Object.entries(MATH_TOPICS).flatMap(([name, topics]) => topics.map(title => [title, name] as const)));
const STORIES = new Map(Object.entries({
  坐井观天: 'well', 乌鸦喝水: 'crow', 小蝌蚪找妈妈: 'pond', 望庐山瀑布: 'falls', 雪地里的小画家: 'snow',
  要下雨了: 'rain', 静夜思: 'moon', 小池: 'lotus', 黄山奇石: 'peaks', 曹冲称象: 'elephant', 鹿角和鹿腿: 'deer', 赵州桥: 'bridge', 海底世界: 'reef',
}));

function mathScene(title: string, book: string) {
  if (title === '探索图形' && book.startsWith('数学五年级下册-人教版')) return 'blocks';
  if (title === '练习十八' && book.startsWith('数学四年级上册-人教版')) return 'sports';
  if (title === '整理和复习' && book.startsWith('数学四年级下册-人教版')) return 'digits';
  return MATH_SCENES.get(title.replace(/ (整理和复习|分与合)$/, ''));
}

function englishScene(title: string, book: string, sheet: number) {
  if (!/Kid['’]s Box 2\.pdf$/i.test(book)) return;
  // Unit 1 印刷页 4～6 是字母、拼写和发音。Unit 2 第 10 页找文具，第 12 页练发音，第 13 页整理书包。
  if (title === 'Unit 1 Hello again!') return [3, 4, 5].includes(sheet) ? 'letters' : 'campus';
  if (title === 'Unit 2 Back to school') return sheet === 5 ? 'letters' : [3, 6].includes(sheet) ? 'satchel' : 'classroom';
}

export function homeScene(mark: string | null, lesson?: string | null, book = '', sheet = 1) {
  const raw = (lesson ?? '').trim();
  const title = mark === 'yuwen' ? raw.replace(/^[\d\s.、*]+/, '') : raw.replace(/^\d+[.．\s]\s*/, '');
  const subject = mark ?? '';
  const fallback = Object.hasOwn(SUBJECT_SCENES, subject) ? SUBJECT_SCENES[subject] : 'plain';
  const name = subject === 'yuwen' ? STORIES.get(title) : subject === 'shuxue' ? mathScene(title, book)
    : subject === 'english' ? englishScene(title, book, sheet) : undefined;
  return { name: name ?? fallback, lesson: name ? title : null, fallback };
}

type BookPlace = { book: string; lesson: string; entry?: string; sheet?: number; thread?: string };
/** 只认「接着学」会打开的那本课本。今天停在目录、白纸或照片时，不能越过它取昨天的书签。 */
export function homePlaceOf(book: string | undefined, live?: { lesson?: string; entry?: string; sheet?: number; thread: string }, last?: BookPlace): BookPlace | null {
  if (!book) return null;
  if (live) return live.lesson ? { book, lesson: live.lesson, entry: live.entry, sheet: live.sheet, thread: live.thread } : null;
  return last?.book === book ? last : null;
}

/** base 线对着纸的上沿。屏太宽时照宽度放大，多出来的裁天空。右边多留 100，近景往左让的时候不露边 */
export function sceneFit(scene: Scene, width: number, edge: number, view: 0 | 1 | 2, top = 0) {
  // 手机横放只剩一条景窗，按宽铺满会把主角挡在书架下。收在纸标和页签之间，两边淡入同色的天空。
  if (scene.framed && edge < width * .26) {
    const s = edge / 450;
    return { s, x: width / 2 - 975 * s, y: 0, compact: true };
  }
  // 竖放时让开页签。
  if (scene.framed && view === 2 && edge > width * .55) {
    const cx = Math.min(scene.cx[2], 840 + Math.max(0, edge - top) * .54);
    const s = Math.max((edge - top * .72) / 565, width / 2 / (1460 - cx));
    return { s, x: width / 2 - cx * s, y: Math.max(edge - 565 * s, top - 100 * s) };
  }
  if (scene.framed && edge < width * .4) {
    const s = Math.max(edge / 462, width / 1360);
    return { s, x: width / 2 - 780 * s, y: Math.max(edge - 462 * s, top - 132 * s) };
  }
  const base = [462, 539, 520][view], cx = scene.cx[view];
  const s = Math.max(edge / base, width / 2 / Math.min(cx, 1560 - cx - 100));
  return { s, x: width / 2 - cx * s, y: edge - base * s };
}

export class HomeScene {
  el = document.createElement('div');
  name = '';
  private failed = '';
  layers: { spec: SceneLayer; node: HTMLElement; strip?: HTMLElement }[] = [];
  scale = 1;
  width = 0;

  constructor() {
    this.el.className = 'home-scene';
    this.el.setAttribute('aria-hidden', 'true');
  }

  /** 几层都解出来再一起露，免得山先出来、桥后出来 */
  set(name: string, fallback: string, refresh: () => void) {
    if (name === this.failed) name = fallback;
    if (name === this.name) return;
    this.name = name;
    const scene = HOME_SCENES[name];
    this.el.style.background = scene.sky;
    const loads: Promise<unknown>[] = [];
    const image = (id: string) => {
      const img = document.createElement('img');
      img.alt = '';
      img.draggable = false;
      img.src = '/kid/scenery/' + id + '.webp';
      loads.push(img.decode());
      return img;
    };
    this.layers = scene.layers.map(spec => ({ spec, node: image(spec.id) }));
    if (scene.turn) {
      const node = document.createElement('div'), strip = image(scene.turn.id);
      node.append(strip);
      this.layers.push({ spec: scene.turn, node, strip });
    }
    this.el.classList.remove('ready');
    this.el.replaceChildren(...this.layers.map(l => l.node));
    const layers = this.layers;
    void Promise.all(loads).then(() => {
      if (this.layers === layers) this.el.classList.add('ready');
    }, () => {
      if (this.layers !== layers) return;
      if (name === fallback) { this.el.classList.add('ready'); return; }
      this.failed = name;
      this.set(fallback, fallback, refresh);
      refresh();
    });
  }

  size(width: number, height: number, edge: number, view: 0 | 1 | 2, drop = 0, top = 0) {
    const fit = sceneFit(HOME_SCENES[this.name], width, edge, view, top);
    this.el.classList.toggle('compact', !!fit.compact);
    this.scale = fit.s;
    this.width = width;
    this.el.style.height = height + 'px';
    for (const { spec, node } of this.layers) Object.assign(node.style, {
      left: fit.x + spec.x * fit.s + 'px', top: fit.y + spec.y * fit.s + (spec.drop ? drop : 0) + 'px',
      width: spec.w * fit.s + 'px', height: spec.h * fit.s + 'px',
    });
  }

  /** away = 这一页离正中几页(右边是正)，up = 纸往上推了多少，cam = 老师站哪边 0 左 1 右 */
  move(away: number, up: number, cam: number, still: boolean) {
    for (const { spec, node, strip } of this.layers) {
      const x = (still ? 0 : -away * this.width * spec.f) - cam * spec.c * this.scale;
      const y = still ? 0 : -up * Math.max(0, .66 - spec.f) * .7;
      node.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0)`;
      if (strip) strip.style.transform = `translate3d(${-Math.round(Math.max(0, Math.min(8, 3 + (still ? 0 : away * 7) + cam * 3))) * 100 / 9}%,0,0)`;
    }
  }
}
