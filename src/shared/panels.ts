/**
 * 分格。孩子端可内联本文件，舞台和服务端可直接调用。所有尺寸都用调用方的纸面坐标。
 * panelSheet(件, 纸) 往下续排，panelFrame(件, 画幅) 还受高度限制。
 * 续排时传上次结果和新件，封住的格组沿用原坐标。panelSpread 为已知全部件的纸选拼法，可滚出首屏。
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
function panelMeasure(items: readonly PanelItem[], paper: Required<PanelPaper>) {
  const { gap, sizes, scaleRange } = paper;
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

  return measure;
}
function panelSearch(items: readonly PanelItem[], paper: Required<PanelPaper>) {
  const { gap } = paper;
  const width = paper.width - 2 * paper.margin;
  const measure = panelMeasure(items, paper);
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

function panelGroup(items: readonly PanelItem[], tree: Tree, x: number, y: number, width: number, gap: number, state: PanelGroup['state']): PanelGroup {
  const cells: PanelCell[] = [];
  panelLeaves(tree, gap, x, y, width, (leaf, x, y, w) => {
    const item = items[leaf.index], s = PANEL_SHAPES[leaf.shape], h = w / s;
    const rect = { x, y, w, h };
    const r = item.ratio ?? s;
    const cw = Math.min(w, h * r), ch = Math.min(h, w / r);
    cells.push({ item, shape: leaf.shape, rect, fill: panelFill(r, s),
      content: { x: x + (w - cw) / 2, y: y + (h - ch) / 2, w: cw, h: ch } });
  });
  return { cells, state, rect: { x, y, w: width, h: panelHeight(tree, width) } };
}

function panelSettings(paper: PanelPaper): Required<PanelPaper> {
  const { width, margin = 16, gap = 8, sizes = [120, 170, 240], bandHeights = [56, 72, 96], scaleRange = [0.7, 1.5] } = paper;
  if (![width, ...sizes, ...bandHeights, ...scaleRange].every(n => Number.isFinite(n) && n > 0)
    || ![margin, gap].every(n => Number.isFinite(n) && n >= 0) || scaleRange[0] > 1 || scaleRange[1] < 1) {
    throw new RangeError('纸宽、档和通栏高度须为正数，页边和格缝须非负，偏差范围须包含 1');
  }
  return { width, margin, gap, sizes, bandHeights, scaleRange };
}

function panelLayout<P extends PanelPaper>(added: readonly PanelItem[], input: P | PanelLayout<P>, frameHeight: number, cuts?: (Tree | null)[]): PanelLayout<P> {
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
  function put(group: PanelGroup, tree: Tree | null) {
    groups.push(group);
    cuts?.push(tree);
    y = group.rect.y + group.rect.h + gap;
    best = panelSearch(items, settings); // 封住后释放这个格组的子树
  }
  function close(fit: Fit) {
    const w = fit.width;
    put(panelGroup(items, fit.tree, margin, y, w, gap, w < width ? 'gap' : 'sealed'), fit.tree);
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
      put({ rect, state: 'sealed', cells: [{ item, shape: '通栏', rect, content: rect, fill: 1 }] }, null);
      start = i + 1;
    } else if (!fit) {
      reason = best(i, i + 1, Infinity) ? 'frame-height' : 'min-short-side';
      break;
    } else if (fit.full) {
      put(panelGroup(items, fit.tree, margin, y, width, gap, 'sealed'), fit.tree);
      open = null;
      start = i + 1;
    } else {
      open = fit;
    }
  }
  if (open) put(panelGroup(items, open.tree, margin, y, open.width, gap, 'open'), open.tree);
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

/** 两块相邻区域的同侧边沿：共线可贯通，明显分开的可以收笔。四分之一窄格为首页样稿的试排尺度。 */
export function panelNearSeam(rects: readonly PanelRect[], gap: number, previous: readonly PanelRect[] = []): boolean {
  // 各格延伸半道缝，切口在同一中心线相遇。一个切口两侧共用端点，取较窄一侧作参照。
  const epsilon = 1e-6;
  const starts: { at: number; cross: number; span: number; current: boolean }[] = [], ends: typeof starts = [];
  const all = [...previous, ...rects];
  function record(list: typeof starts, at: number, cross: number, span: number, current: boolean) {
    const same = list.find(p => Math.abs(p.at - at) < epsilon && Math.abs(p.cross - cross) < epsilon);
    if (same) { same.span = Math.min(same.span, span); same.current ||= current; }
    else list.push({ at, cross, span, current });
  }
  for (const vertical of [true, false]) {
    starts.length = ends.length = 0;
    for (const [i, r] of all.entries()) {
      const at = vertical ? r.x : r.y, span = vertical ? r.w : r.h;
      const cross = vertical ? r.y : r.x, length = vertical ? r.h : r.w;
      for (const edge of [at - gap / 2, at + span + gap / 2]) {
        record(starts, edge, cross - gap / 2, span, i >= previous.length);
        record(ends, edge, cross + length + gap / 2, span, i >= previous.length);
      }
    }
    for (const a of ends) for (const b of starts) {
      if ((!a.current && !b.current) || Math.abs(a.cross - b.cross) > epsilon) continue;
      const offset = Math.abs(a.at - b.at);
      if (offset > epsilon && offset < Math.max(gap, Math.min(a.span, b.span) / 4) - epsilon) return true;
    }
  }
  return false;
}

function panelRegap(tree: Tree, gap: number): Tree | null {
  const p = tree.part;
  if (p.axis === 'leaf') return tree;
  const first = panelRegap(p.first, gap), rest = panelRegap(p.rest, gap);
  return first && rest ? panelBranch(p.axis, first, rest, gap) : null;
}

// 已知全页时还可把两列各自上下切。件按上沿读，有时左右列要交错取件；落框后再核对真实读序。
function spreadTrees(start: number, count: number, measure: ReturnType<typeof panelMeasure>, gap: number): Tree[] {
  const trees = forms(count).map(form => measure(form, start)).filter(t => t !== null);
  const leaf = panelForms[1][0];
  for (let mask = 0; mask < (count >= 4 ? 2 ** (count - 2) : 0); mask++) {
    const cols = [[start], [start + 1]];
    for (let i = 2; i < count; i++) cols[(mask >> (i - 2)) & 1].push(start + i);
    if (cols.some(c => c.length < 2)) continue;
    const [left, right] = cols.map(col => {
      let stack = measure(leaf, col[0]);
      for (const i of col.slice(1)) {
        const next = measure(leaf, i);
        stack = stack && next && panelBranch('y', stack, next, gap);
      }
      return stack;
    });
    const tree = left && right && panelBranch('x', left, right, gap);
    if (tree) trees.push(tree);
  }
  return trees;
}

interface SpreadFit { groups: PanelGroup[]; count: number; coverage: number; usedWidth: number; deviation: number }
function spreadBetter(a: SpreadFit, b: SpreadFit | undefined) {
  if (!b || a.count !== b.count) return !b || a.count > b.count;
  if (Math.abs(a.coverage - b.coverage) > 1e-5) return a.coverage > b.coverage;
  if (Math.abs(a.usedWidth - b.usedWidth) > 1e-6) return a.usedWidth > b.usedWidth;
  return a.deviation < b.deviation - 1e-9;
}

function expandedOriginal(items: readonly PanelItem[], frame: PanelFrame, referenceGap: number): PanelLayout<PanelFrame> {
  const { margin, gap } = panelSettings(frame);
  const width = frame.width - 2 * margin, height = frame.height - 2 * margin;
  const groups: PanelGroup[] = [];
  let start = 0, y = margin, reason: PanelReason | null = null;
  function put(group: PanelGroup) {
    groups.push(group);
    y = group.rect.y + group.rect.h + gap;
    start += group.cells.length;
  }
  const cuts: (Tree | null)[] = [];
  const reference = panelLayout(items, { ...frame, gap: referenceGap }, Infinity, cuts);
  // 基准只取分割树。白缝单独占地，改变缝宽时用同一棵树重新解宽高。
  const rebuilt = cuts.map(t => t && panelRegap(t, gap));
  const sum = reference.groups.reduce((n, g, i) => n + (cuts[i] ? g.rect.h : 0), 0);
  const fixed = reference.groups.reduce((n, g, i) => n + (cuts[i] ? 0 : g.rect.h), 0) + gap * Math.max(0, cuts.length - 1);
  let zoom = sum ? Math.max(0, (height - fixed) / sum) : 1;
  for (const [i, t] of rebuilt.entries()) {
    if (t) zoom = Math.min(zoom, panelHeight(t, Math.min(width, t.max)) / reference.groups[i].rect.h);
  }
  for (const [i, g] of reference.groups.entries()) {
    const t = rebuilt[i];
    if (t && t.min <= Math.min(width, t.max) + 1e-6) {
      const w = Math.max(t.min, Math.min(width, t.max, panelWidth(t, g.rect.h * zoom)));
      put(panelGroup(items, t, margin, y, w, gap, w < width - 1e-6 ? 'gap' : 'sealed'));
    } else {
      // 换缝后若原树与硬尺寸不再兼容，这一段交回同一纸宽的续排器。
      const part = panelSheet(g.cells.map(c => c.item), { ...frame, gap, margin: 0, width });
      for (const row of part.groups) put(shiftGroup(row, margin, y - row.rect.y));
      if (part.reason) { reason = part.reason; break; }
    }
  }
  reason ??= reference.reason;
  return { paper: frame, groups, height: groups.length ? y - gap + margin : 2 * margin, reason, remaining: items.slice(start) };
}

/**
 * 一张已知完整件列的纸。height 给首屏净空间（传四边页边时含页边），后续入口仍向下滚。
 * original 固定旧拼法再放大，compose 同时试换分组。referenceGap 可固定对照样张的原拼法。
 * 此入口一次重排全部件。逐张来的字卡仍用 panelSheet。
 */
export function panelSpread(items: readonly PanelItem[], frame: PanelFrame,
  mode: 'compose' | 'original' = 'compose', referenceGap = frame.gap ?? 8): PanelLayout<PanelFrame> {
  if (!Number.isFinite(frame.height) || frame.height <= 0) throw new RangeError('首屏高度须为正数');
  if (mode === 'original') return expandedOriginal(items, frame, referenceGap);
  const settings = panelSettings(frame);
  const { gap, margin, sizes } = settings;
  const width = frame.width - 2 * margin, height = Math.max(0, frame.height - 2 * margin);
  const groups: PanelGroup[] = [];
  let y = margin, start = 0, reason: PanelReason | null = null;
  function put(group: PanelGroup) {
    groups.push(group);
    y = group.rect.y + group.rect.h + gap;
    start += group.cells.length;
  }
  function render(tree: Tree, w: number, top: number, x = margin) {
    const group = panelGroup(items, tree, x, top, w, gap, w < width - 1e-6 ? 'gap' : 'sealed');
    group.cells.sort((a, b) => Math.abs(a.rect.y - b.rect.y) < 1e-6 ? a.rect.x - b.rect.x : a.rect.y - b.rect.y);
    return group;
  }

  const measure = panelMeasure(items, settings);
  while (start < items.length) {
    const item = items[start];
    const isValid = (i: PanelItem) => i.shape !== '通栏' && Number.isFinite(i.minShort ?? 0) && (i.minShort ?? 0) >= 0;
    let count = 0;
    // 六件内一并比较两个横排及各自的分列。长纸重复取下一段，避免整页组合数随入口数指数增长。
    while (count < 6 && start + count < items.length && isValid(items[start + count])) count++;
    const room = Math.max(0, frame.height - margin - y);
    let winner: SpreadFit | undefined, closest: SpreadFit | undefined;
    const last = groups.at(-1);
    const above = last?.cells.filter(c => Math.abs(c.rect.y + c.rect.h - (y - gap)) < 1e-6) ?? [];
    const cache = new Map<string, Tree[]>();
    function candidates(from: number, length: number) {
      const key = from + '/' + length;
      if (!cache.has(key)) cache.set(key, spreadTrees(from, length, measure, gap)
        .filter(t => t.min <= Math.min(t.max, width) + 1e-6));
      return cache.get(key)!;
    }
    function take(rows: PanelGroup[], innerBlank = 0) {
      const cells = rows.flatMap(g => g.cells);
      if (!cells.every((c, i) => c.item === items[start + i])) return;
      const area = cells.reduce((n, c) => n + c.rect.w * c.rect.h, 0);
      const near = panelNearSeam(cells.map(c => c.rect), gap, above.map(c => c.rect));
      const deviation = cells.reduce((n, c) => n + Math.log(Math.sqrt(c.rect.w * c.rect.h) / sizes[PANEL_TIERS[c.item.tier]]) ** 2, 0);
      const usedWidth = Math.max(...rows.map(g => g.rect.w));
      // 画面增大有收益。两排占宽不同留下的凹口（常在末行）按实际空白面积扣回。
      const notch = rows.reduce((n, g) => n + (usedWidth - g.rect.w) * g.rect.h, innerBlank);
      const last = rows[rows.length - 1].rect;
      const coverage = (area - notch) / (last.y + last.h - y);
      const fit = { groups: rows, count: cells.length, usedWidth, coverage, deviation };
      if (near) {
        if (spreadBetter(fit, closest)) closest = fit;
      } else if (spreadBetter(fit, winner)) winner = fit;
    }
    // 左侧一排贯通上下，右侧两格沿同一条竖线叠放。右边可以有台阶，台阶的空白也计入评分。
    function tryRightColumn(length: number, available: number) {
      if (length < 3) return;
      const left = measure(forms(length - 2)[0], start); // 第一种拼法始终是等高横排
      const upper = measure(panelForms[1][0], start + length - 2);
      const lower = measure(panelForms[1][0], start + length - 1);
      if (!left || !upper || !lower || [left, upper, lower].some(t => t.min > t.max)) return;
      const uMin = panelHeight(upper, upper.min), uMax = panelHeight(upper, upper.max);
      const lMin = panelHeight(lower, lower.min), lMax = panelHeight(lower, lower.max);
      const hMin = Math.max(panelHeight(left, left.min), uMin + gap + lMin);
      const hMax = Math.min(available, panelHeight(left, left.max), uMax + gap + lMax);
      if (hMax < hMin - 1e-6) return;
      // H 为整栏高，U 为右上格高。上下格的档与剩余纸宽都给出 U = aH + b 的界线。
      // 只试边界的交点及两格等宽处，每个候选都按原格型落框。
      type Line = readonly [number, number];
      const free = width - gap - left.offset;
      const lows: Line[] = [[0, uMin], [1, -gap - lMax], [1 + left.s / lower.s, -gap - free / lower.s]];
      const highs: Line[] = [[0, uMax], [1, -gap - lMin], [-left.s / upper.s, free / upper.s]];
      const share = lower.s / (upper.s + lower.s);
      const lines: Line[] = [...lows, ...highs, [share, -gap * share]];
      const heights = new Set([hMin, hMax]);
      for (const [i, a] of lines.entries()) for (const b of lines.slice(i + 1)) {
        if (Math.abs(a[0] - b[0]) < 1e-9) continue;
        const h = (b[1] - a[1]) / (a[0] - b[0]);
        if (h > hMin && h < hMax) heights.add(h);
      }
      for (const h of heights) {
        const at = ([a, b]: Line) => a * h + b;
        const lo = Math.max(...lows.map(at)), hi = Math.min(...highs.map(at));
        if (lo > hi + 1e-6) continue;
        const w = panelWidth(left, h), x = margin + w + gap;
        for (const u of new Set([lo, hi, Math.max(lo, Math.min(hi, share * (h - gap)))])) {
          const v = h - gap - u, uw = panelWidth(upper, u), vw = panelWidth(lower, v);
          const right = Math.max(uw, vw), used = w + gap + right;
          const cells = [...render(left, w, y).cells, ...render(upper, uw, y, x).cells, ...render(lower, vw, y + u + gap, x).cells];
          take([{ cells, rect: { x: margin, y, w: used, h }, state: used < width - 1e-6 ? 'gap' : 'sealed' }],
            (right - uw) * u + (right - vw) * v);
        }
      }
    }
    function tryCount(length: number, available: number) {
      tryRightColumn(length, available);
      // 同一批件、同一纸幅，原格组同比放大也是候选。与换分组共用读序、格线和空白的检查。
      if (length > 1 && Number.isFinite(available) && available > 0 && width > 0) {
        const original = expandedOriginal(items.slice(start, start + length),
          { ...frame, width, height: available, margin: 0 }, referenceGap);
        if (!original.reason && original.height <= available + 1e-6) {
          take(original.groups.map(g => shiftGroup(g, margin, y)));
        }
      }
      for (const t of candidates(start, length)) {
        const w = Math.min(t.max, width, panelWidth(t, available));
        if (w < t.min - 1e-6) continue;
        take([render(t, w, y)]);
        if (above.length && t.part.axis === 'leaf') {
          for (const edge of [t.min, ...above.flatMap(({ rect: r }) => [r.x - margin - gap, r.x + r.w - margin])]) {
            if (edge >= t.min - 1e-6 && edge < w - 1e-6) take([render(t, edge, y)]);
          }
        }
      }
      for (let split = 1; split < length; split++) {
        for (const top of candidates(start, split)) for (const bottom of candidates(start + split, length - split)) {
          const low = panelHeight(top, top.min), high = panelHeight(top, Math.min(width, top.max));
          const low2 = panelHeight(bottom, bottom.min), high2 = panelHeight(bottom, Math.min(width, bottom.max));
          const space = available - gap;
          if (low + low2 > space + 1e-6) continue;
          // 两排的宽度随高度线性增长；可用总高度一定时，填入面积的最大值在两个端点之一。
          for (const h of new Set([Math.min(high, space - low2), Math.max(low, Math.min(high, space - high2))])) {
            const t = render(top, panelWidth(top, h), y);
            const bottomY = y + h + gap;
            const w = panelWidth(bottom, Math.min(high2, space - h));
            take([t, render(bottom, w, bottomY)]);
            // 末排若只有一格，可以收在上排已有的列线上。候选精确取格边，优先保住比例和档。
            if (bottom.part.axis === 'leaf') for (const cell of t.cells) {
              const r = cell.rect;
              if (Math.abs(r.y + r.h - y - h) > 1e-6) continue;
              for (const edge of [r.x - margin - gap, r.x + r.w - margin]) {
                if (edge >= bottom.min && edge < w - 1e-6) take([t, render(bottom, edge, bottomY)]);
              }
            }
          }
        }
      }
    }
    // 首屏剩余足够先放几个就先放几个。溢出首屏之后以一屏为单位取候选，格组在纸上连续。
    const available = (start === 0 || room > 1e-6) ? room : height;
    for (let n = count; n > 0 && !winner; n--) tryCount(n, available);
    if (!winner && available < height) for (let n = count; n > 0 && !winner; n--) tryCount(n, height);
    if (!winner && count) tryCount(1, Infinity);
    // 固定档等硬约束可能只容许相近的两条边。所有分组都试过后才用这个候选。
    winner ??= closest;
    if (winner) { for (const g of winner.groups) put(g); continue; }
    const single = panelSheet([item], { ...frame, width: frame.width, gap });
    if (!single.groups.length) { reason = single.reason; break; }
    put(shiftGroup(single.groups[0], 0, y - single.groups[0].rect.y));
  }
  return { paper: frame, groups, height: groups.length ? y - gap + margin : 2 * margin, reason, remaining: items.slice(start) };
}

function shiftGroup(group: PanelGroup, dx: number, dy: number): PanelGroup {
  const shift = (r: PanelRect) => ({ ...r, x: r.x + dx, y: r.y + dy });
  return { ...group, rect: shift(group.rect), cells: group.cells.map(c => ({ ...c, rect: shift(c.rect), content: shift(c.content) })) };
}
