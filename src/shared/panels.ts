/**
 * 分格。孩子端可内联本文件，舞台和服务端可直接调用。所有尺寸都用调用方的纸面坐标。
 * panelSheet(件, 纸) 往下续排，panelFrame(件, 画幅) 还受高度限制。
 * 第二个参数传上次结果时，第一个参数只传新件。封住的格组可直接沿用落盘的坐标。
 */
export const PANEL_SHAPES = {
  方: 1, 常横: Math.SQRT2, 常竖: 1 / Math.SQRT2, 长横: 2, 长竖: 0.5,
  条横: 2 * Math.SQRT2, 条竖: 1 / (2 * Math.SQRT2),
} as const;
type PanelShape = keyof typeof PANEL_SHAPES;
type Triple = readonly [number, number, number];
type Range = readonly [number, number];
const PANEL_TIERS = { 小: 0, 中: 1, 大: 2 } as const;
const PANEL_LIMIT = 9;
const PANEL_FULL = 0.92;
const PANEL_GROW = 0.74;

export interface PanelItem {
  id: string;
  tier: keyof typeof PANEL_TIERS;
  shape?: PanelShape | '通栏';
  ratio?: number;  // 天然宽高比，完整放进内容框
  range?: Range;   // 允许的格型宽高比，含两端
  minShort?: number;
}
export interface PanelPaper {
  width: number;
  margin?: number;
  gap?: number;
  sizes?: Triple;       // 小、中、大档的等面积方格边长
  bandHeights?: Triple;
  scaleRange?: Range;   // 实际等面积边长 / 档的边长
}
export interface PanelFrame extends PanelPaper { height: number }
export interface PanelRect { x: number; y: number; w: number; h: number }
export interface PanelCell {
  item: PanelItem;
  shape: PanelShape | '通栏';
  rect: PanelRect;
  content: PanelRect;
  fill: number;
}
export interface PanelGroup {
  state: 'open' | 'sealed' | 'gap';
  rect: PanelRect;
  cells: PanelCell[];
}
export type PanelReason = 'no-shape' | 'min-short-side' | 'paper-width' | 'frame-height';
export interface PanelLayout<P extends PanelPaper = PanelPaper> {
  paper: P;
  groups: PanelGroup[];
  height: number; // 已排部分连同上下页边
  remaining: PanelItem[];
  reason: PanelReason | null; // 第一个排不下的件
}

const panelShapes = Object.keys(PANEL_SHAPES) as PanelShape[];
const panelFill = (r: number, s: number): number => Math.min(r / s, s / r);

function panelShape(item: PanelItem): PanelShape | undefined {
  const [low, high] = item.range ?? [0, Infinity];
  // 只有区间时取靠近区间几何中点的格型。天然比例优先决定填入率。
  const preferred = item.ratio ?? (item.range ? Math.sqrt(low * high) : 1);
  if (!(preferred > 0 && Number.isFinite(preferred))) return undefined;
  let best: PanelShape | undefined;
  let fill = -1;
  for (const shape of panelShapes) {
    const ratio = PANEL_SHAPES[shape];
    if ((item.shape && item.shape !== shape) || ratio < low || ratio > high) continue;
    const f = panelFill(preferred, ratio);
    if (f > fill + 1e-12) { best = shape; fill = f; }
  }
  return best;
}

// C3 的拼法只和件数有关。上下连叠统一向右结合，免得同一种拼法因括号位置不同而重算。
type Form = { axis: 'leaf' } | { axis: 'x' | 'y'; first: Form; rest: Form; split: number };
const panelForms: Form[][] = [[], [{ axis: 'leaf' }]];
function forms(count: number): Form[] {
  if (panelForms[count]) return panelForms[count];
  const out: Form[] = [];
  for (const rest of forms(count - 1)) out.push({ axis: 'x', first: panelForms[1][0], rest, split: 1 });
  for (let split = 1; split < count; split++) {
    for (const first of forms(split)) {
      if (first.axis === 'y') continue;
      for (const rest of forms(count - split)) out.push({ axis: 'y', first, rest, split });
    }
  }
  return panelForms[count] = out;
}

// 每棵子树都有 宽 = s × 高 + offset。缝不跟着格子缩放，故还要传递可用的宽度区间。
interface Tree {
  s: number;
  offset: number;
  min: number;       // 同时满足最小短边和档的下限
  max: number;
  hardMin: number;   // 只计最小短边
  part: { axis: 'leaf'; index: number; shape: PanelShape; target: number }
      | { axis: 'x' | 'y'; first: Tree; rest: Tree };
}
const panelHeight = (tree: Tree, w: number): number => (w - tree.offset) / tree.s;
const panelWidth = (tree: Tree, h: number): number => tree.s * h + tree.offset;
// 单件超宽时可缩到整行，仍须满足最小短边。画幅高度不能借这条例外继续缩。
const panelMinWidth = (tree: Tree, width: number): number => tree.part.axis === 'leaf'
  ? Math.max(tree.hardMin, Math.min(width, tree.min)) : tree.min;

function panelBranch(axis: 'x' | 'y', first: Tree, rest: Tree, gap: number): Tree | null {
  const across = axis === 'x';
  const s = across ? first.s + rest.s : 1 / (1 / first.s + 1 / rest.s);
  const offset = across ? first.offset + rest.offset + gap : s * (first.offset / first.s + rest.offset / rest.s - gap);
  const bound = (key: 'min' | 'max' | 'hardMin', pick: typeof Math.min) => across
    ? s * pick(panelHeight(first, first[key]), panelHeight(rest, rest[key])) + offset
    : pick(first[key], rest[key]);
  const min = bound('min', Math.max), max = bound('max', Math.min);
  if (min > max + 1e-9) return null;
  return { s, offset, min, max, hardMin: bound('hardMin', Math.max), part: { axis, first, rest } };
}

// 同一棵树既用来量档，也用来落坐标，避免两处扣缝方式不同。
type Leaf = Extract<Tree['part'], { axis: 'leaf' }>;
function panelLeaves(tree: Tree, gap: number, x: number, y: number, w: number, visit: (leaf: Leaf, x: number, y: number, w: number) => void): void {
  const p = tree.part;
  if (p.axis === 'leaf') { visit(p, x, y, w); return; }
  if (p.axis === 'x') {
    const left = panelWidth(p.first, panelHeight(tree, w));
    panelLeaves(p.first, gap, x, y, left, visit);
    panelLeaves(p.rest, gap, x + left + gap, y, w - left - gap, visit);
  } else {
    panelLeaves(p.first, gap, x, y, w, visit);
    panelLeaves(p.rest, gap, x, y + panelHeight(p.first, w) + gap, w, visit);
  }
}

interface Fit { tree: Tree; width: number; natural: number; cost: number; full: boolean }
function panelSearch(items: readonly PanelItem[], paper: Required<PanelPaper>) {
  const { gap, sizes, scaleRange } = paper;
  const width = paper.width - 2 * paper.margin;
  const memo: Map<Form, Tree | null>[] = [];
  function measure(form: Form, index: number): Tree | null {
    const cache = memo[index] ??= new Map();
    const known = cache.get(form);
    if (known !== undefined) return known;
    let tree: Tree | null = null;
    if (form.axis === 'leaf') {
      const item = items[index], shape = panelShape(item);
      if (shape) {
        const s = PANEL_SHAPES[shape], target = sizes[PANEL_TIERS[item.tier]] * Math.sqrt(s);
        const hardMin = (item.minShort ?? 0) * Math.max(1, s);
        tree = { s, offset: 0, min: Math.max(target * scaleRange[0], hardMin), max: target * scaleRange[1],
          hardMin, part: { axis: 'leaf', index, shape, target } };
      }
    } else {
      const first = measure(form.first, index), rest = measure(form.rest, index + form.split);
      if (first && rest) tree = panelBranch(form.axis, first, rest, gap);
    }
    cache.set(form, tree);
    return tree;
  }

  function best(start: number, end: number, height: number, closing = false): Fit | null {
    const count = end - start;
    let winner: Fit | null = null;
    for (const form of forms(count)) {
      const tree = measure(form, start);
      if (!tree) continue;
      const min = panelMinWidth(tree, width);
      const cap = Math.min(width, panelWidth(tree, height));
      if (cap <= 0 || cap < min - 1e-9 || tree.max < min - 1e-9) continue;
      let sum = 0, squares = 0;
      panelLeaves(tree, gap, 0, 0, width, (leaf, _x, _y, w) => {
        const d = Math.log(w / leaf.target);
        sum += d;
        squares += d * d;
      });
      // 整行试排后，在对数尺度上取各件回到档大小所需的平均缩放。最终的硬边界按扣缝后的真尺寸检查。
      const ideal = tree.part.axis === 'leaf' ? tree.part.target : width * Math.exp(-sum / count);
      const natural = Math.max(tree.hardMin, ideal);
      const canFill = cap >= width && width <= tree.max + 1e-9;
      let w = Math.min(cap, natural);
      if (closing && canFill && natural >= PANEL_GROW * width) w = width;
      if (w < min - 1e-9 || w > tree.max + 1e-9) continue;
      const d = Math.log(w / width);
      const cost = squares + 2 * sum * d + count * d * d + 2 * (1 - w / width);
      if (!winner || cost < winner.cost - 1e-9) {
        winner = { tree, width: w, natural, cost, full: canFill && natural >= PANEL_FULL * width };
      }
    }
    return winner;
  }
  return best;
}

function panelGroup(items: readonly PanelItem[], fit: Fit, x: number, y: number, width: number, gap: number, state: PanelGroup['state']): PanelGroup {
  const cells: PanelCell[] = [];
  panelLeaves(fit.tree, gap, x, y, width, (leaf, x, y, w) => {
    const item = items[leaf.index], s = PANEL_SHAPES[leaf.shape], h = w / s;
    const rect = { x, y, w, h };
    const r = item.ratio ?? s;
    const cw = Math.min(w, h * r), ch = Math.min(h, w / r);
    cells.push({ item, shape: leaf.shape, rect, fill: panelFill(r, s),
      content: { x: x + (w - cw) / 2, y: y + (h - ch) / 2, w: cw, h: ch } });
  });
  return { cells, state, rect: { x, y, w: width, h: panelHeight(fit.tree, width) } };
}

function panelSettings(paper: PanelPaper): Required<PanelPaper> {
  const { width, margin = 16, gap = 8, sizes = [120, 170, 240], bandHeights = [56, 72, 96], scaleRange = [0.7, 1.5] } = paper;
  if (![width, ...sizes, ...bandHeights, ...scaleRange].every(n => Number.isFinite(n) && n > 0)
    || ![margin, gap].every(n => Number.isFinite(n) && n >= 0) || scaleRange[0] > 1 || scaleRange[1] < 1) {
    throw new RangeError('纸宽、档和通栏高度须为正数，页边和格缝须非负，偏差范围须包含 1');
  }
  return { width, margin, gap, sizes, bandHeights, scaleRange };
}

function panelLayout<P extends PanelPaper>(added: readonly PanelItem[], input: P | PanelLayout<P>, frameHeight: number): PanelLayout<P> {
  const prev = 'groups' in input ? input : undefined;
  const paper = 'groups' in input ? input.paper : input;
  if (prev && !added.length) return prev;
  if (prev?.reason) return { ...prev, remaining: [...prev.remaining, ...added] };
  const settings = panelSettings(paper);
  const { margin, gap, bandHeights } = settings;
  const width = paper.width - margin * 2;
  const groups = prev?.groups.slice() ?? [];
  const tail = groups.at(-1)?.state === 'open' ? groups.pop() : undefined;
  const items = tail ? [...tail.cells.map(c => c.item), ...added] : added;
  const last = groups.at(-1);
  let y = last ? last.rect.y + last.rect.h + gap : margin;
  let best = panelSearch(items, settings);
  let open: Fit | null = null, start = 0;
  let reason: PanelReason | null = null;
  function put(group: PanelGroup) {
    groups.push(group);
    y = group.rect.y + group.rect.h + gap;
    best = panelSearch(items, settings); // 封住后释放这个格组的子树
  }
  function close(fit: Fit) {
    const w = fit.width;
    put(panelGroup(items, fit, margin, y, w, gap, w < width ? 'gap' : 'sealed'));
  }
  let i = 0;
  for (; i < items.length; i++) {
    const item = items[i];
    if (width <= 0) { reason = 'paper-width'; break; }
    const band = item.shape === '通栏';
    if (!band && !panelShape(item)) { reason = 'no-shape'; break; }
    if (!Number.isFinite(item.minShort ?? 0) || (item.minShort ?? 0) < 0) { reason = 'min-short-side'; break; }
    const height = frameHeight - margin - y;
    const count = i - start + 1;
    let fit = !band && count <= PANEL_LIMIT ? best(start, i + 1, height) : null;
    if (open && (!fit || fit.natural > width)) {
      let sealed = best(start, i, height, true) ?? open;
      let split = !fit || fit.cost / count >= sealed.cost / (count - 1);
      if (split && Number.isFinite(height)) {
        // 画幅有底。先给新件留出能读的最小高度，另起一行无处可放时沿用仍装得下它的拼法。
        const next = band ? null : best(i, i + 1, Infinity)?.tree;
        const minHeight = next ? panelHeight(next, panelMinWidth(next, width)) : bandHeights[PANEL_TIERS[item.tier]];
        const room = height - gap - minHeight;
        if (panelHeight(sealed.tree, sealed.width) > room) {
          const shorter = best(start, i, room, true);
          if (shorter) sealed = shorter;
          else if (fit) split = false;
        }
      }
      if (split) {
        close(sealed);
        start = i;
        open = null;
        fit = band ? null : best(i, i + 1, frameHeight - margin - y);
      }
    }
    if (band) {
      const h = bandHeights[PANEL_TIERS[item.tier]];
      if (Math.min(width, h) < (item.minShort ?? 0)) { reason = 'min-short-side'; break; }
      if (y + h > frameHeight - margin) { reason = 'frame-height'; break; }
      const rect = { x: margin, y, w: width, h };
      put({ rect, state: 'sealed', cells: [{ item, shape: '通栏', rect, content: rect, fill: 1 }] });
      start = i + 1;
    } else if (!fit) {
      reason = best(i, i + 1, Infinity) ? 'frame-height' : 'min-short-side';
      break;
    } else if (fit.full) {
      put(panelGroup(items, fit, margin, y, width, gap, 'sealed'));
      open = null;
      start = i + 1;
    } else {
      open = fit;
    }
  }
  if (open) put(panelGroup(items, open, margin, y, open.width, gap, 'open'));
  return { paper, groups, height: groups.length ? y - gap + margin : 2 * margin, remaining: items.slice(i), reason };
}

/** 一张往下滚的纸。换纸宽或改已有件时，用完整的列表和新纸面参数重排。 */
export function panelSheet(items: readonly PanelItem[], paper: PanelPaper | PanelLayout): PanelLayout {
  return panelLayout(items, paper, Infinity);
}

/** 一幅固定宽高的纸。remaining 从首件放不下的件起，保持原顺序。 */
export function panelFrame(items: readonly PanelItem[], frame: PanelFrame | PanelLayout<PanelFrame>): PanelLayout<PanelFrame> {
  const { height } = 'groups' in frame ? frame.paper : frame;
  if (!Number.isFinite(height) || height <= 0) throw new RangeError('画幅高度须为正数');
  return panelLayout(items, frame, height);
}
