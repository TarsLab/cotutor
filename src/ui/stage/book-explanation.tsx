/** 课本点题讲解的示范层。原图、答案格和触点共用 PDF 页坐标，回放任一步都从原图及已念到的字幕重建。 */
import { useEffect, useId, useMemo, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { BookExplanation, Box, LessonPage, ZonePage } from '../../schema/index.ts';
import { WorkDemo, workHeight } from './book-work.tsx';
import { workAt, workEntry } from '../../schema/book-work.ts';
import { guideLinks } from '../../schema/book-explanation.ts';
import { arrayAt, arrayBands, groupsAt, markedLightAt, petalsAt, rideAt, shareAt } from '../../schema/book-math.ts';
import type { BookSheet } from '../../chalk/index.ts';
import { bookGuideAreas, type BookGuideArea } from '../../chalk/kit/book-guide.ts';
import type { StageGuide } from './protocol.ts';
import { drawRide, W as rideWidth, H as rideHeight } from './book-ride-draw.ts';

interface PageGuide extends BookGuideArea {
  paper?: HTMLCanvasElement;
  pageRatio: number;
  images: Record<string, string>;
  detail(id: string): Promise<string | undefined>;
}
/** 作业例题只渲染一个题框。取方格纹理时按画布对应的原页千分比范围换回画布像素。 */
export function pageGuides(zones: ZonePage[], sheets: (BookSheet & { h: number })[], canvases: Map<number, HTMLCanvasElement>, doc: PDFDocumentProxy | null, crop: Box = [0, 0, 1000, 1000]): PageGuide[] {
  return zones.flatMap(p => {
    const sh = sheets.find(s => s.n === p.page);
    if (!sh) return [];
    const sy = sh.h * sh.s / 1000;
    return bookGuideAreas(p, sh.top, sy).map(g => {
      const images: Record<string, string> = {};
      const paper = canvases.get(p.page);
      if (paper?.width) for (const [id, grid] of Object.entries(g.script.grids ?? {})) {
        const [l, t, r, b] = grid.box, scale = paper.width / (crop[2] - crop[0]);
        const thumb = document.createElement('canvas');
        thumb.width = Math.max(1, Math.round((r - l) * scale));
        thumb.height = Math.max(1, Math.round((b - t) * sy * scale));
        const ctx = thumb.getContext('2d');
        if (ctx) {
          ctx.drawImage(paper, (l - crop[0]) * scale, (t - crop[1]) * scale * sy, (r - l) * scale, (b - t) * scale * sy, 0, 0, thumb.width, thumb.height);
          images[id] = thumb.toDataURL('image/png');
        }
      }
      // 双击放大时只为正在讲的方格重画高清原件。每幅图整课共用一份，转到下一步不再开 PDF。
      const grids = g.script.grids, details = new Map<string, Promise<string | undefined>>();
      const detail = (id: string) => {
        const cached = details.get(id);
        if (cached) return cached;
        const grid = grids?.[id];
        if (!doc || !grid) return Promise.resolve(undefined);
        const [l, t, r, b] = grid.box, w = r - l, h = (b - t) * sy;
        const density = Math.min(3, 1400 / Math.max(w, h));
        const task = doc.getPage(p.page).then(async pg => {
          const crop = document.createElement('canvas');
          crop.width = Math.max(1, Math.round(w * density)); crop.height = Math.max(1, Math.round(h * density));
          const viewport = pg.getViewport({ scale: sh.s * density });
          await pg.render({ canvas: crop, viewport, transform: [1, 0, 0, 1, -l * density, -t * sy * density], annotationMode: 0 }).promise;
          return crop.toDataURL('image/png');
        }).catch(() => undefined);
        details.set(id, task);
        return task;
      };
      return { ...g, images, detail, pageRatio: sy,
        get paper() { return crop[0] || crop[1] || crop[2] !== 1000 || crop[3] !== 1000 ? undefined : canvases.get(p.page); } };
    });
  });
}
/** 「讲一讲」在编稿时选好的空白处。先按入口才在原字上铺临时选组框，选好立刻撤掉。 */
export function GuideEntry({ guide, picking, choose, play }: {
  guide: PageGuide; picking: boolean; choose(): void; play(method: string): void;
}) {
  const { script, box, sy, top } = guide;
  const [x, y] = script.entry ?? [Math.min(880, box[2]), Math.max(50, box[1] - 26)];
  const choices = script.methods.filter((m, i, all) => all.findIndex(other => other.topic === m.topic) === i);
  const several = choices.length > 1;
  // 选组框和触区同宽高。窄屏相邻两行可能只有二十多像素，扩展触区时各自最多到行间空白的一半。
  const topics = picking ? choices.flatMap(m => {
    const box = m.topic && script.targets?.[m.topic]?.[0];
    return box ? [{ m, box }] : [];
  }) : [];
  return <>
    <button type="button" className="bk-guide-entry" style={{ left: x, top: top + y * sy }}
      aria-label={picking ? '取消选组' : '讲一讲，' + guide.label} aria-expanded={several ? picking : undefined}
      onPointerDown={e => e.stopPropagation()} onClick={() => several ? choose() : play(choices[0].id)}>
      {picking ? '选一组 ×' : '讲一讲'}
    </button>
    {topics.map(({ m, box: b }) => {
      const gap = Math.min(...topics.filter(t => t.m !== m && t.box[0] < b[2] && t.box[2] > b[0])
        .map(({ box: other }) => Math.max(0, b[1] - other[3], other[1] - b[3])));
      const height = (b[3] - b[1]) * sy;
      const minHeight = Number.isFinite(gap) ? `min(var(--topic-size, 0px), ${height + gap * sy}px - 2px * var(--inv, 1))` : undefined;
      return <button type="button" className="bk-guide-topic" key={m.id} aria-label={m.topic}
        style={{ left: (b[0] + b[2]) / 2, top: top + (b[1] + b[3]) / 2 * sy, width: b[2] - b[0], height, minHeight }}
        onPointerDown={e => e.stopPropagation()} onClick={() => play(m.id)} />;
    })}
  </>;
}
type Cue = BookExplanation['methods'][number]['steps'][number];
const lineHeight = 29;
/** 讲解和孩子的换乘图共用画法。只在乘客真正换位时重画，保留图像供暂停和老师提问时定格。 */
function RideDemo({ guide, frame }: { guide: PageGuide; frame: NonNullable<ReturnType<typeof rideAt>> }) {
  const { tool, pose, at } = frame;
  const boarded = pose.cars.reduce((n, car) => n + car.length, 0);
  const src = useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = rideWidth; canvas.height = rideHeight;
    drawRide(canvas.getContext('2d')!, tool, pose, 0, 0, canvas.width);
    return canvas.toDataURL('image/png');
  }, [tool.cabins, tool.each, tool.seats, pose.gathered, boarded]);
  const box = guide.script.targets?.[at]?.[0];
  if (!box) return null;
  const [l, t, r, b] = box, w = r - l, h = (b - t) * guide.sy;
  const scale = Math.min(w / rideWidth, h / rideHeight);
  const width = rideWidth * scale, height = rideHeight * scale;
  return <>
    <rect x={l} y={t * guide.sy} width={w} height={h} fill="white" />
    <image className="bk-guide-ride" href={src} data-boarded={boarded} data-gathered={pose.gathered}
      x={l + (w - width) / 2} y={t * guide.sy + (h - height) / 2} width={width} height={height} />
  </>;
}

/** 白纸铺满书宽。先排一张卡里的圆点，再把卡换行，绘图和窗口共用同一份尺寸。 */
function groupLayout(g: NonNullable<Cue['groups']>, left: number) {
  const dots = g.each <= 8 ? Math.min(4, g.each) : Math.ceil(Math.sqrt(g.each));
  const pitch = 13, gap = 9, inset = 10;
  const width = 2 * inset + (dots - 1) * pitch, height = 2 * inset + (Math.ceil(g.each / dots) - 1) * pitch;
  const count = Math.max(g.from, g.to);
  const columns = Math.min(count, Math.floor((1000 - 48 + gap) / (width + gap)));
  const start = Math.min(left + 30, 1000 - 24 - (columns * (width + gap) - gap));
  const rows = Math.ceil(count / columns);
  return { dots, pitch, inset, width, height, columns, start, gap, paperHeight: rows * (height + gap) };
}
const shareHeight = 128;
/** 上面是还没分的实物，下面是盘子。按本步结束的盘宽排，盘子里一件件添，避免每添一个就挪动实物。 */
function ShareDemo({ frame, piles, top }: { frame: NonNullable<Cue['share']>; piles: number[]; top: number }) {
  const rest = frame.total - piles.reduce((a, b) => a + b, 0);
  const cup = frame.item === 'cup', n = frame.piles.length;
  const most = Math.max(1, ...frame.piles), cols = most > 5 ? Math.ceil(most / 2) : most;
  const pitch = Math.min(31, (920 / n - 22) / cols);
  const width = Math.min(920 / n, Math.max(90, cols * pitch + 22));
  function object(x: number, y: number, size: number, key: number) {
    return <g key={key} transform={`translate(${x} ${y}) scale(${size / 28})`}>
      {cup ? <g stroke="#31799b" strokeWidth={1.6} strokeLinejoin="round">
        <path d="M-10,-9 L-7,10 Q0,13 7,10 L10,-9 Z" fill="#baebfb" />
        <path d="M-6,-5 L-4,7" stroke="#fff" strokeWidth={2.5} />
        <ellipse cy={-9} rx={10} ry={2.5} fill="#f1fbff" />
      </g> : <circle r={10} fill="#ffbc45" stroke="#c1741a" strokeWidth={1.5} />}
    </g>;
  }
  const unit = Math.min(29, 890 / frame.total);
  return <g className="bk-guide-share" data-piles={piles.join()} data-rest={rest} transform={`translate(0 ${top})`}>
    <rect width={1000} height={shareHeight} fill="white" />
    <rect x={485 - frame.total * unit / 2} y={5} width={30 + frame.total * unit} height={38} rx={13} fill="#e5f4fc" />
    {Array.from({ length: rest }, (_, i) => object(500 + (i - (frame.total - 1) / 2) * unit, 24, unit, i))}
    {piles.map((count, i) => {
      const x = 500 + (i - (n - 1) / 2) * width;
      return <g key={i}>
        <rect x={x - width / 2 + 5} y={51} width={width - 10} height={70} rx={15} fill="#f8fcfd" stroke="#93b8c6" strokeWidth={2} />
        {Array.from({ length: count }, (_, j) => object(x + (j % cols - (cols - 1) / 2) * pitch,
          86 + (Math.floor(j / cols) - (most > 5 ? .5 : 0)) * pitch, pitch, j))}
      </g>;
    })}
  </g>;
}
const paperWidth = (s: string) => [...s].reduce((w, c) => w + (c.charCodeAt(0) < 128 ? 12 : 23), 0);
export function guideNotes(steps: Cue[], from: number, end: number, left: number) {
  const rows: string[][] = [];
  for (const s of steps.slice(from, end + 1)) {
    if (!s.paper) continue;
    const last = rows.at(-1);
    if (last?.length === 1 && paperWidth(last[0]) < 390 && paperWidth(s.paper) < 390) last.push(s.paper);
    else rows.push([s.paper]);
  }
  const g = steps[end]?.groups, groups = g && groupLayout(g, left);
  // 注音后的试读词仍放在同一张卡的位置，只留下汉字。
  const word = rows.length === 1 && rows[0].length === 1 && [...rows[0][0]].length <= 6 && steps.some(s => s.sounds) ? rows[0][0] : undefined;
  const paperHeight = word ? 48 : rows.length ? rows.length * lineHeight + 1 : 0;
  const work = !!workEntry(steps, from, end);
  const demoHeight = work ? workHeight : steps[end]?.share ? shareHeight : steps[end]?.motion ? 38 : steps[end]?.sounds ? 48 : 0;
  return { rows, groups, word, work, paperHeight, demoHeight, height: (groups?.paperHeight ?? 0) + demoHeight + paperHeight };
}
export function guideFrame(g: PageGuide, paperHeight: number): Box {
  return [g.box[0], g.top + g.box[1] * g.sy, g.box[2], g.top + g.box[3] * g.sy + paperHeight + 1];
}

/** 听描述时应能同时看到所有候选图。给上下的控制条和字幕留空，只在窄屏放大。 */
export function guideFit(g: PageGuide, method: BookExplanation['methods'][number] | undefined): Box | undefined {
  const b = method?.fit && g.script.targets?.[method.fit]?.[0];
  return b ? [b[0], g.top + b[1] * g.sy, b[2], g.top + b[3] * g.sy] : undefined;
}
export function guideFitScale(frame: Box, w: number, h: number) {
  const narrow = w <= 540, margin = narrow ? 176 : 94;
  return Math.min((narrow ? 2 : 1) * w / 1000, Math.max(1, w - 48) / (frame[2] - frame[0]),
    Math.max(h * .48, h - margin * 2) / (frame[3] - frame[1]));
}
/** 末页也要能把指定的取景框滚到窗中央，给多行字幕和底部安全区留空。窗高与框都用场景坐标。 */
export function guideFitBottom(frame: Box, viewHeight: number) {
  return (frame[1] + frame[3] + viewHeight) / 2;
}

/** 一整道例题比窗口高时，跟到本句正在写的空、接上的白纸或指着的图。 */
export function guideFocus(g: PageGuide, cue: Cue | undefined, paperHeight: number): Box {
  const whole = guideFrame(g, paperHeight);
  if (!cue) return whole;
  if (cue.share || cue.workMoves || cue.tool?.kind === 'work') return [0, g.top + g.box[3] * g.sy, 1000, whole[3]];
  if (cue.paper) return [g.box[0], whole[3] - lineHeight - 12, g.box[2], whole[3]];
  if (cue.groups || cue.sounds || cue.motion) return [0, g.top + g.box[3] * g.sy, 1000, whole[3]];
  const written = new Set(cue.write?.map(w => w.at));
  const boxes = g.regions.filter(r => written.has(r.id)).map(r => r.box);
  if (!boxes.length) {
    const names = [...(cue.light ?? []), ...(cue.outline ? [cue.outline] : []), ...(cue.jump ? [cue.jump.to] : []), ...(cue.tint ?? [])];
    boxes.push(...names.flatMap(k => g.script.targets?.[k] ?? []));
  }
  // 看线段时同屏展示乘客。讲到印在下方的验算，仍跟着验算走。
  const tool = cue.ride && g.script.methods[0].steps[0].tool;
  const scene = tool?.kind === 'ride' && g.script.targets?.[tool.at]?.[0];
  if (scene && boxes.every(b => b[1] < scene[3])) boxes.push(scene);
  // 圈到哪一行都看整幅方格，避免窗口跟着第一行或第一列移动。
  if (g.script.array && arrayBands(g.script, cue))
    boxes.push(...g.script.array.rows.flatMap(name => g.script.targets?.[name] ?? []));
  if (!boxes.length) return whole;
  return [Math.min(...boxes.map(b => b[0])), g.top + Math.min(...boxes.map(b => b[1])) * g.sy,
    Math.max(...boxes.map(b => b[2])), g.top + Math.max(...boxes.map(b => b[3])) * g.sy];
}

/** 把按下时的示范叠到窗图。2026-12-10 WebKit 首次将 SVG 当图片绘制时，pattern 内嵌的 PDF 裁图偶尔留白。
 *  2026-12-19 换乘图嵌入 SVG 后也会丢失。将按下时的位图和位置单独取出，夹在前后两层矢量图之间。 */
export async function drawGuideFrame(layer: SVGGElement, canvas: HTMLCanvasElement, box: Box, load: (url: string) => Promise<HTMLImageElement>): Promise<void> {
  const [x, y, r, b] = box, ctx = canvas.getContext('2d')!;
  const grid = layer.querySelector<SVGSVGElement>('.bk-guide-grid');
  const ride = layer.querySelector<SVGImageElement>('.bk-guide-ride, .bk-guide-work');
  const before = layer.cloneNode(false) as SVGGElement, after = layer.cloneNode(false) as SVGGElement;
  let group = before;
  for (const child of layer.children) {
    if (child === ride) { group = after; continue; }
    if (child !== grid) { group.append(child.cloneNode(true)); continue; }
    group = after;
    const line = grid.querySelector('line');
    if (line) { const shell = grid.cloneNode(false); shell.appendChild(line.cloneNode(true)); group.append(shell); }
  }
  const font = getComputedStyle(layer).fontFamily;
  const vector = async (part: SVGGElement) => {
    if (!part.children.length) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', String(canvas.width)); svg.setAttribute('height', String(canvas.height));
    svg.setAttribute('viewBox', [x, y, r - x, b - y].join(' ')); svg.setAttribute('preserveAspectRatio', 'none');
    svg.setAttribute('font-family', font); svg.append(part);
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml;charset=utf-8' }));
    try { return await load(url); } finally { URL.revokeObjectURL(url); }
  };
  const scale = new DOMMatrix().scale(canvas.width / (r - x), canvas.height / (b - y)).translate(-x, -y);
  const fromScreen = scale.multiply(layer.ownerSVGElement!.getScreenCTM()!.inverse());
  const frame = ride && { src: ride.getAttribute('href')!, matrix: fromScreen.multiply(ride.getScreenCTM()!), box: ride.getBBox() };
  const rects = Array.from(grid?.querySelectorAll('rect') ?? [], el => ({
    matrix: fromScreen.multiply(el.getScreenCTM()!), x: el.x.baseVal.value, y: el.y.baseVal.value,
    w: el.width.baseVal.value, h: el.height.baseVal.value, fill: el.getAttribute('fill')!, alpha: Number(el.getAttribute('opacity') ?? 1),
    stroke: el.getAttribute('stroke'), line: Number(el.getAttribute('stroke-width')), strokeAlpha: Number(el.getAttribute('stroke-opacity') ?? 1),
  }));
  const src = grid?.querySelector('pattern image')?.getAttribute('href');
  const cols = grid?.viewBox.baseVal.width ?? 1, rows = grid?.viewBox.baseVal.height ?? 1;
  const [back, texture, front, passengers] = await Promise.all([
    vector(before), src ? load(src) : undefined, vector(after), frame && load(frame.src),
  ]);
  if (back) ctx.drawImage(back, 0, 0);
  ctx.save();
  if (frame && passengers) {
    ctx.setTransform(frame.matrix);
    ctx.drawImage(passengers, frame.box.x, frame.box.y, frame.box.width, frame.box.height);
  }
  for (const tile of rects) {
    ctx.setTransform(tile.matrix); ctx.globalAlpha = tile.alpha;
    if (texture && tile.fill.startsWith('url(')) {
      const sx = texture.naturalWidth / cols, sy = texture.naturalHeight / rows;
      ctx.drawImage(texture, tile.x * sx, tile.y * sy, tile.w * sx, tile.h * sy, tile.x, tile.y, tile.w, tile.h);
    } else { ctx.fillStyle = tile.fill; ctx.fillRect(tile.x, tile.y, tile.w, tile.h); }
    if (tile.stroke) {
      ctx.strokeStyle = tile.stroke; ctx.lineWidth = tile.line; ctx.globalAlpha = tile.strokeAlpha;
      ctx.strokeRect(tile.x, tile.y, tile.w, tile.h);
    }
  }
  ctx.restore();
  if (front) ctx.drawImage(front, 0, 0);
}
type GridCue = NonNullable<BookExplanation['methods'][number]['steps'][number]['grid']>;

function ease(fraction: number) {
  const t = Math.min(1, Math.max(0, fraction));
  return t * t * (3 - 2 * t);
}

/** 作业例题跟父页的语音走，暂停、重播都由同一帧还原。上句已有的保留，新框按讲稿顺序画。 */
function reveal<T>(items: T[], previous: T[], fraction?: number) {
  if (fraction === undefined) return (_item: T) => 1;
  const old = new Set(previous), added = items.filter(item => !old.has(item));
  const progress = fraction * added.length / .72;
  return (item: T) => old.has(item) ? 1 : ease(progress - added.indexOf(item));
}

function ExampleJump({ x, to, y, label, fraction, beside }: { x: number; to: number; y: number; label: string; fraction: number; beside: boolean }) {
  const t = ease((fraction - .14) / .72);
  const mid = (x + to) / 2, base = y - 16, rise = 32;
  const cx = x + (to - x) * t, cy = base - 4 * rise * t * (1 - t);
  const width = Math.max(52, [...label].length * 17 + 14);
  // 梅花紧挨数轴时，标在落点旁，留出第二朵的全部花瓣。
  const labelX = beside ? to + Math.sign(to - x) * (width / 2 + 14) : mid;
  return <g className="bk-guide-jump">
    <path d={`M${x},${base} Q${mid},${base - 2 * rise} ${to},${base}`} fill="none" stroke="#dc681a" strokeWidth={3} strokeDasharray="4 4" />
    <path d={`M${x},${base} Q${(x + cx) / 2},${base - 2 * rise * t} ${cx},${cy}`} fill="none" stroke="#e96710" strokeLinecap="round" strokeWidth={4} />
    <circle cx={cx} cy={cy} r={11} fill="#f9750b" stroke="#fff" strokeWidth={2.5} />
    <g transform={`translate(${labelX} ${base - rise - (beside ? 0 : 31)})`}>
      <rect x={-width / 2} y={-17} width={width} height={34} rx={12} fill="#fff" stroke="#e96710" strokeWidth={2} />
      <text y={9} fontSize={25} fontWeight={700} fill="#a4400a" textAnchor="middle">{label}</text>
    </g>
  </g>;
}

function Grid({ guide, pose, previous, fraction, example }: { guide: PageGuide; pose: GridCue; previous?: GridCue; fraction: number; example: boolean }) {
  const texture = 'bk-square-' + useId().replace(/:/g, '');
  const grid = guide.script.grids?.[pose.id];
  const [detail, setDetail] = useState<string>();
  useEffect(() => {
    let on = true;
    guide.detail(pose.id).then(src => { if (on && src) setDetail(src); });
    return () => { on = false; };
  }, [guide, pose.id]);
  if (!grid) return null;
  const b = grid.box, rows = grid.rows.length, cols = Math.max(...grid.rows.map(([x, n]) => x + n));
  const tiles = grid.rows.flatMap(([start, n], row) => Array.from({ length: n }, (_, col) => [start + col, row]));
  const before = new Map((previous?.id === pose.id ? previous.moves ?? [] : []).map(([i, x, y]) => [i, [x, y]]));
  const after = new Map((pose.moves ?? []).map(([i, x, y]) => [i, [x, y]]));
  const t = fraction * fraction * (3 - 2 * fraction), image = detail ?? guide.images[pose.id];
  const lit = reveal(pose.lit ?? [], previous?.id === pose.id ? previous.lit ?? [] : [], example ? fraction : undefined);
  const draw = (i: number) => {
    const [x, y] = tiles[i], [ax, ay] = before.get(i) ?? [0, 0], [bx, by] = after.get(i) ?? [0, 0];
    return <g key={i} data-tile={i} transform={`translate(${ax + (bx - ax) * t} ${ay + (by - ay) * t})`}>
      <rect x={x} y={y} width={1} height={1} fill={image ? `url(#${texture})` : '#b6e7ed'} stroke="#41616b" strokeOpacity={image ? .6 : 1} strokeWidth={image ? .035 : .045} />
      {pose.lit?.includes(i) && <rect x={x} y={y} width={1} height={1} fill="#ffc04d" opacity={.45 * lit(i)} />}
    </g>;
  };
  const cut = pose.cut ? grid.cut : undefined;
  const moving = new Set(cut?.cells ?? []);
  const travel = pose.cut === 'joined' ? 1 : pose.cut === 'move' ? t : 0;
  return <svg className="bk-guide-grid" data-grid={pose.id} x={b[0]} y={b[1] * guide.sy} width={b[2] - b[0]} height={(b[3] - b[1]) * guide.sy}
    viewBox={`0 0 ${cols} ${rows}`} preserveAspectRatio="none" overflow="visible">
    {image && <defs><pattern id={texture} x={0} y={0} width={cols} height={rows} patternUnits="userSpaceOnUse">
      <image href={image} width={cols} height={rows} preserveAspectRatio="none" />
    </pattern></defs>}
    <rect x={-.13} y={-.13} width={cols + .26} height={rows + .26} fill="white" />
    {tiles.map((_, i) => !moving.has(i) && draw(i))}
    {cut && <g data-cut-piece={cut.cells.length} transform={`translate(${cut.pivot[0] + (cut.to[0] - cut.pivot[0]) * travel} ${cut.pivot[1] + (cut.to[1] - cut.pivot[1]) * travel - Math.sin(Math.PI * travel) * .7}) rotate(${cut.quarters * 90 * travel}) translate(${-cut.pivot[0]} ${-cut.pivot[1]})`}>
      {cut.cells.map(draw)}
    </g>}
    {pose.cut === 'line' && cut && <line className="bk-guide-cut" x1={cut.line[0][0]} y1={cut.line[0][1]} x2={cut.line[1][0]} y2={cut.line[1][1]} stroke="#b55520" strokeWidth=".12" strokeDasharray=".25 .13" />}
  </svg>;
}

export function BookExplanationLayer({ guide, play, step, notes, cells, example = false }: {
  guide: PageGuide; play: StageGuide; step: number; notes: ReturnType<typeof guideNotes>; cells: LessonPage['kid']['cells'];
  example?: boolean;
}) {
  const method = guide.script.methods.find(m => m.id === play.method);
  const cue = method?.steps[step];
  if (!method || !cue) return null;
  const shown = method.steps.slice(play.from, step + 1), writes = new Map<string, string>();
  const marked = markedLightAt(method, play.from, step, play.fraction);
  // 一句话里先沿原图数完，再把这一问的式子写到书上。之前写过的格子始终保留。
  const count = cue.groups && groupsAt(cue.groups, play.fraction);
  const work = notes.work && workAt(method.steps, play.from, step, play.fraction);
  const counting = (work && work.moving) || count !== cue.groups?.to || (marked && marked.length < (cue.light?.length ?? 0));
  for (const s of shown) {
    if (s === cue && counting) continue;
    for (const w of s.write ?? []) writes.set(w.at, w.text);
  }
  const bottom = guide.box[3] * guide.sy + 1, groups = notes.groups;
  const paperTop = bottom + (groups?.paperHeight ?? 0) + notes.demoHeight;
  // 词卡在原题加点下方。取景框只留了一行窄空白时，注音和试读都用同样的高度，避开下一题。
  const fit = guideFit(guide, method);
  const room = fit ? fit[3] - guide.top - bottom : 48;
  const card = room >= 38 ? Math.min(48, room) : 48;
  const previous = shown.at(-2), fraction = example ? play.fraction : undefined;
  const ride = cue.ride && rideAt(guide.script, method, step, play.fraction);
  const array = guide.script.array, circles = array && arrayAt(guide.script, method, play.from, step, play.fraction);
  const names = circles && array && (circles.axis === 'row' ? array.rows : array.columns);
  const boxes = (keys?: string[]) => keys?.flatMap(k => guide.script.targets?.[k] ?? []) ?? [];
  const ordinary = (keys?: string[]) => boxes(names ? keys?.filter(k => !names.includes(k)) : keys);
  const petals = petalsAt(guide.script, method, play.from, step, play.fraction);
  const tints = petals ? (cue.tint ?? []).flatMap((key, f) => f < petals.printed ? [] :
    boxes([key]).filter((_, i) => (petals.paint[f] & (1 << i)) !== 0))
    : boxes(cue.tint);
  const lights = ordinary(marked ?? cue.light);
  const tint = reveal(tints, boxes(previous?.tint), petals ? undefined : fraction), light = reveal(lights, ordinary(previous?.light), marked ? undefined : fraction);
  return <g className="bk-guide" transform={`translate(0 ${guide.top})`} pointerEvents="none" data-zone={guide.id} data-method={method.id} data-step={step} data-from={play.from} data-fraction={play.fraction}>
    {petals && cue.tint && cue.tint.length <= petals.printed && cue.tint.map(key => {
      const flower = boxes([key]);
      const l = Math.min(...flower.map(b => b[0])), r = Math.max(...flower.map(b => b[2]));
      const t = Math.min(...flower.map(b => b[1])), b = Math.max(...flower.map(b => b[3]));
      return <ellipse key={key} className="bk-guide-printed" cx={(l + r) / 2} cy={(t + b) / 2 * guide.sy}
        rx={(r - l) / 2 + 5} ry={(b - t) / 2 * guide.sy + 5} fill="none" stroke="#c56a22" strokeWidth="2" />;
    })}
    {tints.map(([l, t, r, b], i) =>
      <ellipse className="bk-guide-tint" key={i} cx={(l + r) / 2} cy={(t + b) / 2 * guide.sy}
        rx={(r - l) / 2} ry={(b - t) / 2 * guide.sy} fill="#c82d40" fillOpacity={.68 * tint(tints[i])} />)}
    {guideLinks(method.steps, play.from, step, play.clip)?.map(([from, to]) => {
      const a = guide.script.targets![from][0], b = guide.script.targets![to][0];
      const start = [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2], end = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      const dx = end[0] - start[0], dy = end[1] - start[1];
      // 两端停在框边，字和算式保持清楚。
      const edge = (box: Box) => 1 / Math.max(1, 2 * Math.abs(dx) / (box[2] - box[0]), 2 * Math.abs(dy) / (box[3] - box[1]));
      const sa = edge(a), sb = edge(b);
      return <line className="bk-guide-link" key={from + '.' + to} x1={start[0] + dx * sa} y1={(start[1] + dy * sa) * guide.sy}
        x2={end[0] - dx * sb} y2={(end[1] - dy * sb) * guide.sy} stroke="#a44a23" strokeWidth="2.8" strokeLinecap="round" />;
    })}
    {circles && names && <g className="bk-guide-array" data-axis={circles.axis} data-bands={circles.bands.join(',')}>
      {circles.bands.map(i => {
        const [l, t, r, b] = guide.script.targets![names[i]][0];
        const w = r - l, h = (b - t) * guide.sy, pad = Math.min(2.4, w / 10, h / 10);
        return <rect key={i} x={l + pad} y={t * guide.sy + pad} width={w - 2 * pad} height={h - 2 * pad}
          rx={Math.min(w, h) * .36} fill="#ffbd47" fillOpacity={.26} stroke="#b5521a" strokeWidth={pad} />;
      })}
    </g>}
    {lights.map((b, i) => {
      const width = b[2] - b[0], height = (b[3] - b[1]) * guide.sy, length = 2 * (width + height), t = light(b);
      return <rect className="bk-guide-light" key={i} x={b[0]} y={b[1] * guide.sy} width={width} height={height}
        fill="#ffc04d" fillOpacity={.24 * t} stroke="#c56a22" strokeWidth="2" rx="2"
        strokeDasharray={t < 1 ? `${length * t} ${length}` : undefined} />;
    })}
    {cue.outline && guide.script.targets?.[cue.outline]?.map(([l, t, r, b], i) =>
      <rect className="bk-guide-outline" key={i} x={l - 3} y={t * guide.sy - 3} width={r - l + 6} height={(b - t) * guide.sy + 6}
        fill="none" stroke="#c56a22" strokeWidth="4" rx="4" />)}
    {work && <WorkDemo tool={work.tool} values={work.values} paper={guide.paper} pageRatio={guide.pageRatio} top={bottom} />}
    {ride && <RideDemo guide={guide} frame={ride} />}
    {cue.share && <ShareDemo frame={cue.share} piles={shareAt(method.steps, step, play.fraction)} top={bottom} />}
    {cue.motion && <g className="bk-guide-motion" transform={`translate(0 ${bottom + notes.demoHeight / 2})`}>
      {cue.motion.map(({ label, from, to }, i) => {
        const t = play.fraction * play.fraction * (3 - 2 * play.fraction);
        const start = 160 + from * 6.4, end = 160 + to * 6.4, x = start + (end - start) * t;
        const color = i ? '#a14423' : '#146b67', sign = Math.sign(to - from);
        return <g key={i} fill={color}>
          {sign !== 0 && <path d={`M${start},0 H${end} m${-10 * sign},-7 L${end},0 l${-10 * sign},7`}
            fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />}
          <g transform={`translate(${x} 0)`}>
            <rect x={-33} y={-17} width={66} height={34} rx={17} />
            <text y={8} fill="white" fontSize={label.length > 2 ? 19 : 23} textAnchor="middle">{label}</text>
          </g>
        </g>;
      })}
    </g>}
    {(cue.sounds || notes.word) && <g className={cue.sounds ? 'bk-guide-sounds' : 'bk-guide-paper'}>
      {(cue.sounds ?? [[notes.word!, '']]).map(([word, py], i, all) => {
        const x = 500 + (i - (all.length - 1) / 2) * 350;
        const size = Math.min(36, card - 8, 288 / ([...word].length + py.length * .58));
        const y = (py ? bottom : paperTop) + card / 2;
        return <g key={word} transform={`translate(${x} ${y})`}>
          <rect x={-164} y={2 - card / 2} width={328} height={card - 4} rx={12} fill="#ecf6f3" />
          <text y={size * .34} textAnchor="middle" fontSize={size} fill="#203834">{word}{py && <tspan dx={18} fill="#116b63">{py}</tspan>}</text>
        </g>;
      })}
    </g>}
    {cue.jump && (() => {
      const a = guide.script.targets![cue.jump.from][0], b = guide.script.targets![cue.jump.to][0];
      const x = (a[0] + a[2]) / 2, to = (b[0] + b[2]) / 2, y = Math.min(a[1], b[1]) * guide.sy - 1;
      if (example) {
        const beside = [...lights, ...tints].some(b => b[3] * guide.sy > y - 100 && b[0] < Math.max(x, to) && b[2] > Math.min(x, to));
        return <ExampleJump x={x} to={to} y={y} label={cue.jump.label} fraction={play.fraction} beside={beside} />;
      }
      return <g className="bk-guide-jump" fill="#a44a23">
        <path d={`M${x},${y} Q${(x + to) / 2},${y - 22} ${to},${y} l-5,-1 m5,1 l-2,-5`} fill="none" stroke="#a44a23" strokeWidth={2} />
        <text x={(x + to) / 2} y={y - 12} fontSize={15} textAnchor="middle">{cue.jump.label}</text>
      </g>;
    })()}
    {groups && cue.groups && count !== undefined && <g className="bk-guide-groups" data-groups={count}>
      <rect x={0} y={bottom} width={1000} height={groups.paperHeight} fill="white" />
      {Array.from({ length: Math.max(cue.groups.from, count) }, (_, i) => {
        const g = cue.groups!, removed = i >= count, added = i >= g.from;
        const x = groups.start + (i % groups.columns) * (groups.width + groups.gap);
        const y = bottom + 4 + Math.floor(i / groups.columns) * (groups.height + groups.gap);
        return <g key={i} opacity={removed ? .46 : 1}>
          <rect x={x} y={y} width={groups.width} height={groups.height} rx={6} stroke={added || removed ? '#b85822' : '#8b9a9f'} fill={added ? '#ffe6ab' : '#f5f8f8'} />
          {Array.from({ length: g.each }, (_, j) => <circle key={j} cx={x + groups.inset + j % groups.dots * groups.pitch}
            cy={y + groups.inset + Math.floor(j / groups.dots) * groups.pitch} r={4} fill="#436570" />)}
          {removed && <line x1={x + 4} y1={y + groups.height - 4} x2={x + groups.width - 4} y2={y + 4} stroke="#a44a23" strokeWidth={3} />}
        </g>;
      })}
    </g>}
    {cue.grid && <Grid key={guide.id + '.' + cue.grid.id} guide={guide} pose={cue.grid} previous={previous?.grid} fraction={play.fraction} example={example} />}
    {[...writes].map(([at, text]) => {
      const region = guide.regions.find(r => r.id === at);
      if (!region) return null;
      const b = region.box, h = (b[3] - b[1]) * guide.sy;
      const occupied = Boolean(cells?.[guide.page + '.' + at]?.length);
      const size = Math.min(h * (occupied ? .64 : .86), (b[2] - b[0]) * 1.4 / [...text].length);
      return <text key={at} data-region={at} x={(b[0] + b[2]) / 2} y={occupied ? b[1] * guide.sy - 2 : b[1] * guide.sy + h * .78}
        fill="#a44a23" fontSize={size} textAnchor="middle">{text}</text>;
    })}
    {!notes.word && notes.rows.length > 0 && <g className="bk-guide-paper">
      <rect x={0} y={paperTop} width={1000} height={notes.paperHeight} fill="white" />
      {notes.rows.flatMap((row, i) => row.map((text, j) => <text key={i + '-' + j} x={Math.max(24, Math.min(guide.box[0] + 32, 976 - (row.length - 1) * 405 - paperWidth(row.at(-1)!))) + j * 405} y={paperTop + 22 + i * lineHeight}
        fill="#8c4020" fontSize={23}>{text}</text>))}
    </g>}
  </g>;
}
