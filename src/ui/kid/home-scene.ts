/**
 * 首页每位老师页上那扇纸雕小景，内联进 kid-page。景是三到五层透明图(assets/scenery/，自己画的，重渲见 scripts/scenery/)，
 * 叠在一起按远近错开挪，看着就有深浅。远处是风景，近处的书才能点。
 * 只跟手动：左右翻页、往上推纸、老师换边时才挪，手停画面就停。系统开了「减少动态效果」就不错开。
 *
 * 坐标照 1560×660 的画稿。f 是左右翻页时比纸慢多少(1 = 不动，0 = 跟纸一样)，c 是老师从左边站到右边时往左让几个点。
 * base 是画稿里落在纸上沿的那条线，按纸的上沿缩放。cx 是横屏、竖屏、手机各把画稿的哪一处放在正中。
 */
interface SceneLayer { id: string; x: number; y: number; w: number; h: number; f: number; c: number; drop?: true }
interface Scene { sky: string; bar: string; cx: readonly [number, number, number]; layers: readonly SceneLayer[]; turn?: SceneLayer }

const DAY = { sky: 'linear-gradient(#c4e3ea,#fbf1dc 72%)', bar: '#c4e3ea' };
const HILLS: SceneLayer = { id: 'water-far', x: 0, y: 30.7, w: 1560, h: 629.3, f: .6, c: 14 };
const LAWN: SceneLayer = { id: 'math-near', x: 584.7, y: 426.7, w: 975.3, h: 233.3, f: .12, c: 52 };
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
  // 别的学科还没有自己的景
  plain: { ...DAY, cx: [780, 830, 1000], layers: [HILLS, LAWN] },
};
const SUBJECT_SCENES: Readonly<Record<string, string>> = { yuwen: 'water', shuxue: 'math', english: 'sea' };
/** 单独画过的课。课名照课本，序号不算 */
const LESSON_SCENES: Readonly<Record<string, string>> = { 坐井观天: 'well' };

/** 正学着的那一课画过就用它的景，不然用学科的。lesson = 这张景是哪一课的，学科的景没有 */
export function homeScene(mark: string | null, lesson?: string | null): { name: string; lesson: string | null } {
  const title = (lesson ?? '').replace(/^[\d\s.、*]+/, '').trim();
  const own = mark === 'yuwen' ? LESSON_SCENES[title] : undefined;
  return own ? { name: own, lesson: title } : { name: SUBJECT_SCENES[mark ?? ''] ?? 'plain', lesson: null };
}

/** base 线对着纸的上沿。屏太宽时照宽度放大，多出来的裁天空。右边多留 100，近景往左让的时候不露边 */
export function sceneFit(scene: Scene, width: number, edge: number, view: 0 | 1 | 2) {
  const base = [462, 539, 520][view], cx = scene.cx[view];
  const s = Math.max(edge / base, width / 2 / Math.min(cx, 1560 - cx - 100));
  return { s, x: width / 2 - cx * s, y: edge - base * s };
}

export class HomeScene {
  el = document.createElement('div');
  name = '';
  layers: { spec: SceneLayer; node: HTMLElement; strip?: HTMLElement }[] = [];
  scale = 1;
  width = 0;

  constructor() {
    this.el.className = 'home-scene';
    this.el.setAttribute('aria-hidden', 'true');
  }

  /** 几层都解出来再一起露，免得山先出来、桥后出来 */
  set(name: string) {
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
      loads.push(img.decode().catch(() => {}));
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
    void Promise.all(loads).then(() => { if (this.name === name) this.el.classList.add('ready'); });
  }

  size(width: number, height: number, edge: number, view: 0 | 1 | 2, drop = 0) {
    const fit = sceneFit(HOME_SCENES[this.name], width, edge, view);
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
