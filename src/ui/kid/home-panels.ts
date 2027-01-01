/**
 * 孩子首页里每位老师的一页：上面是景，下面是纸，书和入口立在纸上。家长预览内联同一份。
 * 摆法在 homeSheet，入口按身份保留格子和滚动位置。图和续页会随轮询变化，只有屏的尺寸、老师站哪边或件的读序、格型、档变化才重排。
 */
import { panelSpread, type PanelFrame, type PanelItem, type PanelRect } from '../../shared/panels.ts';

export interface HomeEntry extends PanelItem {
  section?: 'shelf' | 'lecture';
  stamp: string;
  make: () => HTMLElement;
}
interface HomeAnchor { id: string; fraction: number }

/** 一屏的尺寸。kind 是设备档位，side 是老师站哪边，top 是页签下沿，foot 是屏底放圆点和「我的」的那条纸，left、right 是刘海让开的宽 */
export interface HomeFrame { width: number; height: number; kind: 'landscape' | 'portrait' | 'phone'; side: 'left' | 'right'; top: number; foot: number; left: number; right: number }
export interface HomeCell { id: string; rect: PanelRect }
/** edge 是纸的上沿，height 是整页高。edge 以上是景。坐标都从这一页的左上角算 */
export interface HomeSheet { edge: number; height: number; av: number; cells: HomeCell[] }

const HOME_GAP = 18;
const HOME_PEEK = 50;

/**
 * 首页一页怎么摆，数照 2027-01-01 的设计稿：横屏 1180×820、竖屏 820×1180、手机 390×844，别的屏按比例。
 * 第一本大书立在纸边上，探进景里。旁边几件和它同一条底线，剩下的往下排。
 * 一屏放得下就不能滚。只差一点就把纸往上提。还放不下就让下一排露出一截，让孩子看得出下面还有。
 */
export function homeSheet(entries: readonly HomeEntry[], frame: HomeFrame): HomeSheet {
  const { height: H, foot } = frame, W = frame.width - frame.left - frame.right;
  const wide = frame.kind === 'landscape' || W > H, flat = wide && H < 520, phone = frame.kind === 'phone';
  const floor = H - foot;
  const k = wide ? Math.max(.62, Math.min(1.25, W / 1180, H / 820)) : phone ? W / 390 : W / 820;
  const peek = flat ? 30 : HOME_PEEK;
  const [low, high, rise, inset, margin, share] = flat ? [.44, .4, 82, 160, 40, 0] : wide ? [.563, .532, 82, 160, 40, 0] :
    phone ? [.493, .443, 86, Math.max(88, 82 / k), 14, .594] : [.525, .466, 118, 140, 28, .555];
  const gap = phone && !wide ? 12 : HOME_GAP;
  const cw = Math.min(W - (inset + margin) * k, wide ? 1120 * k : Infinity);
  const x0 = frame.side === 'left' ? inset * k + (W - (inset + margin) * k - cw) / 2 : W - inset * k - cw - (W - (inset + margin) * k - cw) / 2;

  const part = (section?: HomeEntry['section']) => entries.filter(e => e.section === section);
  const main = part(), shelf = part('shelf');
  let lectures = part('lecture');
  // 册很少时小课堂接着往下排，别空着大书旁边那块
  if (!shelf.length && main.length < 4) { main.push(...lectures); lectures = []; }
  const tall = (e?: HomeEntry) => e?.shape === '常竖' && e.tier !== '小';
  const spread = (list: readonly HomeEntry[], paper: PanelFrame, least = 76) => list.length ?
    panelSpread(list.map(({ id, tier, shape }) => ({ id, tier, shape, minShort: shape === '常竖' ? Math.min(104 * Math.min(1, k), paper.width / 2) : least })), { margin: 0, gap, ...paper }) : null;

  /** edge 定了以后排一遍。base 是大书和旁边几件的底线 */
  const lay = (edge: number, base: number, scrolls = false, grow = 1.3) => {
    const cells: HomeCell[] = [];
    const put = (layout: ReturnType<typeof spread>, x: number, y: number) => {
      for (const group of layout?.groups ?? []) for (const { item, rect } of group.cells) cells.push({ id: item.id, rect: { ...rect, x: rect.x + x, y: rect.y + y } });
    };
    const rest = [...main], hero = tall(rest[0]) && rest[0].tier === '大' ? rest.shift() : undefined;
    let left = 0;
    let sideTop = edge - 8 * k;
    if (hero) {
      let h = wide ? base - sideTop + rise * k : ((cw - gap) * share) * Math.SQRT2;
      const top = wide ? base - h : edge - rise * k;
      h = Math.min(h, cw * (wide ? .42 : share) * Math.SQRT2, wide ? Infinity : floor - gap - peek - top);
      const w = h / Math.SQRT2;
      if (!wide) base = top + h;
      cells.push({ id: hero.id, rect: { x: x0, y: base - h, w, h } });
      left = w + gap;
      if (!wide) sideTop = base - h * .8;
    } else if (!wide) base = sideTop + (cw - gap) * share * 1.13;
    const room = { width: cw - left, height: base - sideTop };
    // 竖着的屏，大书旁边只立一本；没有竖的就叠几件横的
    let n = hero && !wide && tall(rest[0]) ? 1 : 0;
    let beside: ReturnType<typeof spread> = null;
    if (n === 1 && !wide && tall(rest[0])) {
      const w = Math.min(room.width, room.height / Math.SQRT2);
      cells.push({ id: rest[0].id, rect: { x: x0 + left, y: base - w * Math.SQRT2, w, h: w * Math.SQRT2 } });
    } else {
      const unit = room.height / 306;
      const fit = (count: number, scaleRange: readonly [number, number]) => {
        const one = spread(rest.slice(0, count), { ...room, sizes: [120 * unit, 178 * unit, 257 * unit], scaleRange });
        return one && !one.remaining.length && one.height <= room.height + 1 ? one : null;
      };
      const most = Math.min(rest.length, 9);
      for (n = most; n > 0 && !(beside = fit(n, [.7, 1.3])); n--);
      // 分格拼不满一块时，竖的各占一整格，横的按两行码齐，别让一件落单掉到下一排
      const books = rest.filter(tall), flat = rest.filter(e => e.shape === '常横');
      const bw = room.height / Math.SQRT2, fh = (room.height - gap) / 2, fw = fh * Math.SQRT2;
      const used = books.length * (bw + gap) + Math.ceil(flat.length / 2) * (fw + gap) - gap;
      if (n < most && books.length + flat.length === rest.length && used <= room.width && fh >= 76) {
        n = rest.length;
        books.forEach((e, i) => cells.push({ id: e.id, rect: { x: x0 + left + i * (bw + gap), y: base - room.height, w: bw, h: room.height } }));
        const from = x0 + left + books.length * (bw + gap), columns = Math.ceil(flat.length / 2);
        flat.forEach((e, i) => cells.push({ id: e.id, rect: { x: from + i % columns * (fw + gap), y: base - room.height + Math.floor(i / columns) * (fh + gap), w: fw, h: fh } }));
      } else if (beside) put(beside, x0 + left, base - beside.height);
    }
    let y = cells.length ? base + HOME_GAP : sideTop;
    const [rx, rw] = wide ? [x0, cw] : [(phone ? 14 : 28) * k, W - (phone ? 28 : 56) * k];
    const under = (list: readonly HomeEntry[], most: number) => {
      if (!list.length) return;
      const sizes: PanelFrame['sizes'] = wide ? [120 * k, 200 * k, 257 * k] : phone ? [110 * k, 147 * k, 175 * k] : [110 * k, 160 * k, 230 * k];
      const layout = spread(list, { width: rw, height: scrolls ? H * .6 : Math.max(floor - y, H * .24), sizes, scaleRange: [.6, most] });
      // 手机上一屏正好放下时，几排矮件拉到和屏一样宽
      const used = Math.max(...layout!.groups.map(g => g.rect.x + g.rect.w));
      const pull = !scrolls && phone && !wide && list.every(e => e.shape === '常横') && used > rw * .7 ? rw / used : 1;
      for (const g of layout!.groups) for (const { rect } of g.cells) { rect.x *= pull; rect.w *= pull; }
      put(layout, rx, y);
      y += layout!.height + HOME_GAP;
    };
    under(rest.slice(n), grow);
    under(shelf, 1);
    under(lectures, 1.3);
    return cells;
  };
  const bottom = (cells: HomeCell[]) => Math.max(0, ...cells.map(({ rect }) => rect.y + rect.h));
  const lift = (cells: HomeCell[], by: number) => { for (const { rect } of cells) rect.y -= by; };

  let edge = H * low;
  let cells = lay(edge, floor - 8 * k);
  let over = bottom(cells) - floor;
  const spare = edge - H * high;
  // 下面那几件不放大就放得下，也算一屏
  if (over > spare && !wide) { cells = lay(edge, floor - 8 * k, false, 1); over = bottom(cells) - floor; }
  if (over > 0 && over <= spare) { edge -= over; lift(cells, over); over = 0; }
  if (over > 0) {
    // 小手机的两行页签和大书之间要看得见主角。给下面一排至少留一截。
    const room = phone && !wide ? Math.min(floor - peek - 120, frame.top + .30 * W + rise * k) : 0;
    edge = Math.max(H * high, room);
    cells = lay(edge, floor - HOME_GAP - peek, true);
    const cut = cells.some(({ rect }) => rect.y < floor - 24 && rect.y + rect.h > floor + 10);
    const next = Math.min(...cells.map(({ rect }) => rect.y).filter(y => y >= floor - 24));
    const by = next - (floor - peek);
    if (!cut && by > 0 && by <= edge - frame.top - rise * k) {
      const down = floor + 12 - Math.max(...cells.map(({ rect }) => rect.y + rect.h).filter(y => y <= floor + 10));
      const shift = edge - by < room && down < peek && cells[0].rect.y + cells[0].rect.h + down < floor ? -down : by;
      edge -= shift;
      lift(cells, shift);
    }
  }
  for (const { rect } of cells) rect.x += frame.left;
  const end = bottom(cells);
  return { edge, cells, av: phone ? 74 : wide ? Math.min(132, 124 * k) : 112, height: end > floor + 1 ? end + 12 + foot : H };
}

export class HomePaper {
  page: HTMLElement;
  frame: () => HomeFrame;
  moved: () => void;
  long = document.createElement('div');
  grid = document.createElement('div');
  paper = document.createElement('div');
  empty = document.createElement('p');
  signature = '';
  entries: readonly HomeEntry[] = [];
  placed: readonly HomeEntry[] = [];
  cards = new Map<string, HTMLElement>();
  size?: HomeFrame;
  sheet: HomeSheet = { edge: 0, height: 0, av: 0, cells: [] };
  anchor: HomeAnchor | null = null;

  /** frame 读此刻的屏，moved 在重排和上下推以后叫一次，景和老师跟着摆 */
  constructor(page: HTMLElement, frame: () => HomeFrame, moved: () => void) {
    this.page = page;
    this.frame = frame;
    this.moved = moved;
    this.grid.className = 'home-panels';
    this.paper.className = 'home-paper';
    this.long.className = 'home-long';
    this.empty.className = 'home-empty';
    this.empty.textContent = '这一页还没有放书或小课堂。';
    this.paper.append(this.empty);
    this.long.append(this.paper, this.grid);
    page.append(this.long);
    page.addEventListener('scroll', () => {
      // 转屏时浏览器可能先夹紧旧滚动位置，等新纸幅排好再记。
      if (this.size && this.size.width === page.clientWidth && this.size.height === page.clientHeight) this.anchor = this.readAnchor();
      this.moved();
    }, { passive: true });
  }

  set(entries: readonly HomeEntry[]) {
    const old = new Map(this.entries.map(entry => [entry.id, entry]));
    this.entries = entries;
    const ids = new Set(entries.map(entry => entry.id));
    for (const [id, node] of this.cards) if (!ids.has(id)) {
      node.remove();
      this.cards.delete(id);
    }
    entries.forEach((entry, index) => {
      let node = this.cards.get(entry.id);
      if (!node || old.get(entry.id)?.stamp !== entry.stamp) {
        const next = entry.make();
        next.dataset.entry = entry.id;
        if (node) next.style.cssText = node.style.cssText;
        const focused = node === document.activeElement;
        node?.replaceWith(next);
        if (focused) next.focus({ preventScroll: true });
        this.cards.set(entry.id, next);
        node = next;
      }
      if (this.grid.children[index] !== node) this.grid.insertBefore(node, this.grid.children[index] ?? null);
    });
    this.empty.hidden = entries.length > 0;
  }

  arrange() {
    const frame = this.frame();
    if (!frame.width || !frame.height) return;
    const sameFrame = !!this.size && (Object.keys(frame) as (keyof HomeFrame)[]).every(k => this.size![k] === frame[k]);
    if (sameFrame && this.placed === this.entries) return;
    const sameEntries = this.placed.length === this.entries.length && this.placed.every((old, i) => {
      const next = this.entries[i];
      return old.id === next.id && old.shape === next.shape && old.tier === next.tier && old.section === next.section;
    });
    if (sameFrame && sameEntries) {
      this.placed = this.entries;
      return;
    }
    const previous = this.sheet.cells;
    const anchor = sameFrame ? this.readAnchor() : this.anchor;
    this.placed = this.entries;
    this.size = frame;
    this.sheet = homeSheet(this.entries, frame);
    this.long.style.height = this.sheet.height + 'px';
    this.paper.style.top = this.sheet.edge + 'px';
    this.paper.style.height = this.sheet.height - this.sheet.edge + 'px';
    for (const { id, rect } of this.sheet.cells) Object.assign(this.cards.get(id)!.style, {
      left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px',
    });
    if (anchor && !this.cards.has(anchor.id)) {
      const at = previous.findIndex(cell => cell.id === anchor.id);
      const next = previous.slice(at + 1).find(cell => this.cards.has(cell.id)) ??
        previous.slice(0, at).reverse().find(cell => this.cards.has(cell.id));
      this.restoreAnchor(next ? { id: next.id, fraction: 0 } : null);
    } else this.restoreAnchor(anchor);
    this.moved();
  }

  readAnchor(): HomeAnchor | null {
    const top = this.page.scrollTop;
    if (top <= 2) return null;
    // 并排的高、矮格都可能跨过窗顶，按读序取第一个；窗顶在缝里取下一格。
    const cell = this.sheet.cells.find(({ rect }) => rect.y <= top && rect.y + rect.h > top) ??
      this.sheet.cells.find(({ rect }) => rect.y > top);
    return cell ? { id: cell.id, fraction: (top - cell.rect.y) / cell.rect.h } : null;
  }

  restoreAnchor(anchor: HomeAnchor | null) {
    const cell = anchor && this.sheet.cells.find(cell => cell.id === anchor.id);
    this.page.scrollTop = cell && anchor ? cell.rect.y + cell.rect.h * anchor.fraction : 0;
    this.anchor = this.readAnchor();
  }

  /** 从课里回来，把刚才点的那件露在页签和底下那条纸之间 */
  returnTo(id: string) {
    const node = this.cards.get(id), cell = this.sheet.cells.find(cell => cell.id === id);
    if (!node || !cell || !this.size) return;
    const { rect } = cell, { top, foot, height } = this.size, at = this.page.scrollTop;
    if (rect.y < at + (at ? top : 0) || rect.y + rect.h > at + height - foot + 8) this.page.scrollTop = Math.max(0, rect.y - top - 12);
    node.focus({ preventScroll: true });
  }
}
