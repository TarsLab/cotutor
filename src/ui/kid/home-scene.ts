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
function paperScene(id: string, bar: string, light: string, story = false): Scene {
  const depth = story ? [[.6, 14], [.36, 40], [.2, 64], [.1, 96]] : [[.6, 14], [.34, 36], [.12, 56]];
  return {
    framed: true, bar, sky: 'linear-gradient(' + bar + ',' + light + ' 72%)', cx: story ? [780, 900, 973] : [780, 880, 985],
    layers: depth.map(([f, c], i) => ({ id: id + '-' + i, x: 0, y: 0, w: 1560, h: 660, f, c })),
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
// 按完整课名匹配，避免把百分数当分数、把圆柱当圆。泛称和英语单元还要认册。
const LESSON_SCENES: Record<string, Record<string, string>> = {
  yuwen: { 坐井观天: 'well', 乌鸦喝水: 'crow', 小蝌蚪找妈妈: 'pond', 望庐山瀑布: 'falls', 雪地里的小画家: 'snow' },
  shuxue: {
    长方体和正方体: 'blocks', 长方体和正方体的认识: 'blocks', 观察简单组合体: 'blocks', '观察物体（三）': 'blocks',
    分数的意义和性质: 'kitchen', 分数的意义: 'kitchen', 分数的初步认识: 'kitchen', 几分之一: 'kitchen', 几分之几: 'kitchen',
    圆: 'geometry', 圆的面积: 'geometry', 圆的认识: 'geometry', 圆的周长: 'geometry',
    欢乐购物街: 'shop', 认识人民币: 'shop', 人民币的简单计算: 'shop',
  },
  english: { 'Unit 1 Hello again!': 'campus', 'Unit 2 Back to school': 'classroom' },
};

export function homeScene(mark: string | null, lesson?: string | null, book = '') {
  const title = (lesson ?? '').replace(/^[\d\s.、*]+/, '').trim();
  const subject = mark ?? '', names = LESSON_SCENES[subject];
  const fallback = Object.hasOwn(SUBJECT_SCENES, subject) ? SUBJECT_SCENES[subject] : 'plain';
  let name = names && Object.hasOwn(names, title) ? names[title] : null;
  if (subject === 'english' && !/Kid['’]s Box 2\.pdf$/i.test(book)) name = null;
  if (subject === 'shuxue' && title === '探索图形' && book.startsWith('数学五年级下册-人教版')) name = 'blocks';
  return { name: name ?? fallback, lesson: name ? title : null, fallback };
}

type BookPlace = { book: string; lesson: string; entry?: string; thread?: string };
/** 只认「接着学」会打开的那本课本。今天停在目录、白纸或照片时，不能越过它取昨天的书签。 */
export function homePlaceOf(book: string | undefined, live?: { lesson?: string; entry?: string; thread: string }, last?: BookPlace): BookPlace | null {
  if (!book) return null;
  if (live) return live.lesson ? { book, lesson: live.lesson, entry: live.entry, thread: live.thread } : null;
  return last?.book === book ? last : null;
}

/** base 线对着纸的上沿。屏太宽时照宽度放大，多出来的裁天空。右边多留 100，近景往左让的时候不露边 */
export function sceneFit(scene: Scene, width: number, edge: number, view: 0 | 1 | 2, top = 0) {
  // 新画的整张纸，主角都在画稿中上部。手机横放时别把脸裁掉，竖放时让开两行页签。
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
