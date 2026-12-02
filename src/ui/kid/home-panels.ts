/**
 * 孩子首页里每位老师的纸面，按入口身份保留格子和滚动位置。家长预览内联同一份。
 * 图和续页会随轮询变化，只有可用纸幅或件的读序、格型、档变化才交给分格重排。
 */
import { panelSpread, type PanelCell, type PanelFrame, type PanelItem, type PanelLayout } from '../../shared/panels.ts';

export interface HomeEntry extends PanelItem {
  stamp: string;
  make: () => HTMLElement;
}
interface HomeAnchor { id: string; fraction: number }

export class HomePaper {
  page: HTMLElement;
  grid = document.createElement('div');
  empty = document.createElement('p');
  signature = '';
  entries: readonly HomeEntry[] = [];
  placed: readonly HomeEntry[] = [];
  cards = new Map<string, HTMLElement>();
  layout?: PanelLayout<PanelFrame>;
  cells: PanelCell[] = [];
  anchor: HomeAnchor | null = null;

  constructor(page: HTMLElement) {
    this.page = page;
    this.grid.className = 'home-panels';
    this.empty.className = 'home-empty';
    this.empty.textContent = '这一页还没有放书或小课堂。';
    page.append(this.grid, this.empty);
    page.addEventListener('scroll', () => {
      // 转屏时浏览器可能先夹紧旧滚动位置，等新纸幅排好再记。
      if (this.layout?.paper.width === this.grid.clientWidth && this.layout.paper.height === this.visibleHeight()) {
        this.anchor = this.readAnchor();
      }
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
      const number = node.querySelector<HTMLElement>('.home-number')!;
      if (number.textContent !== String(index + 1)) number.textContent = String(index + 1);
      if (this.grid.children[index] !== node) this.grid.insertBefore(node, this.grid.children[index] ?? null);
    });
    this.empty.hidden = entries.length > 0;
  }

  visibleHeight() {
    const style = getComputedStyle(this.page);
    return this.page.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
  }

  arrange() {
    const width = this.grid.clientWidth;
    const height = this.visibleHeight();
    if (!width || height <= 0) return;
    const sameFrame = this.layout?.paper.width === width && this.layout.paper.height === height;
    if (sameFrame && this.placed === this.entries) return;
    const sameEntries = this.placed.length === this.entries.length && this.placed.every((old, i) => {
      const next = this.entries[i];
      return old.id === next.id && old.shape === next.shape && old.tier === next.tier;
    });
    if (sameFrame && sameEntries) {
      this.placed = this.entries;
      return;
    }
    const items = this.entries.map(({ id, tier, shape }) => ({ id, tier, shape, minShort: Math.min(76, width / 2) }));
    const layout = panelSpread(items, { width, height, margin: 0, gap: 18,
      sizes: width < 500 ? [120, 145, 195] : width < 840 ? [120, 190, 275] : [120, 250, 325] });
    this.placed = this.entries;
    const previous = this.cells;
    const anchor = sameFrame ? this.readAnchor() : this.anchor;
    this.layout = layout;
    this.cells = layout.groups.flatMap(group => group.cells);
    this.grid.style.height = layout.height + 'px';
    for (const { item, rect } of this.cells) {
      const node = this.cards.get(item.id)!;
      Object.assign(node.style, { left: rect.x + 'px', top: rect.y + 'px', width: rect.w + 'px', height: rect.h + 'px' });
    }
    if (anchor && !this.cards.has(anchor.id)) {
      const at = previous.findIndex(cell => cell.item.id === anchor.id);
      const next = previous.slice(at + 1).find(cell => this.cards.has(cell.item.id)) ??
        previous.slice(0, at).reverse().find(cell => this.cards.has(cell.item.id));
      this.restoreAnchor(next ? { id: next.item.id, fraction: 0 } : null);
    } else this.restoreAnchor(anchor);
  }

  readAnchor(): HomeAnchor | null {
    const scroll = this.page.scrollTop;
    if (scroll <= 2) return null;
    const top = scroll - this.grid.offsetTop;
    // 并排的高、矮格都可能跨过窗顶，按读序取第一个；窗顶在缝里取下一格。
    const cell = this.cells.find(({ rect }) => rect.y <= top && rect.y + rect.h > top) ??
      this.cells.find(({ rect }) => rect.y > top);
    return cell ? { id: cell.item.id, fraction: (top - cell.rect.y) / cell.rect.h } : null;
  }

  restoreAnchor(anchor: HomeAnchor | null) {
    const cell = anchor && this.cells.find(cell => cell.item.id === anchor.id);
    this.page.scrollTop = cell && anchor ? this.grid.offsetTop + cell.rect.y + cell.rect.h * anchor.fraction : 0;
    this.anchor = this.readAnchor();
  }

  returnTo(id: string) {
    const node = this.cards.get(id);
    if (!node) return;
    const top = this.grid.offsetTop + node.offsetTop, bottom = top + node.offsetHeight;
    if (top < this.page.scrollTop || bottom > this.page.scrollTop + this.page.clientHeight) this.page.scrollTop = Math.max(0, top - 12);
    node.focus({ preventScroll: true });
  }
}
