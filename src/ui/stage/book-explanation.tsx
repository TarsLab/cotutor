/** 课本点题讲解的示范层。原图、答案格和触点共用 PDF 页坐标，回放任一步都从原图及已念到的字幕重建。 */
import { useEffect, useId, useState } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import { walkZones, type BookExplanation, type Box, type LessonPage, type ZonePage, type ZoneRegion } from '../../schema/index.ts';
import type { BookSheet } from '../../chalk/index.ts';
import type { StageGuide } from './protocol.ts';

interface PageGuide {
  id: string; depth: number; page: number; top: number; sy: number; box: Box;
  script: BookExplanation; regions: ZoneRegion[]; images: Record<string, string>;
  detail(id: string): Promise<string | undefined>;
}
export function pageGuides(zones: ZonePage[], sheets: (BookSheet & { h: number })[], canvases: Map<number, HTMLCanvasElement>, doc: PDFDocumentProxy | null): PageGuide[] {
  return zones.flatMap(p => {
    const sh = sheets.find(s => s.n === p.page);
    const result: PageGuide[] = [];
    if (sh) walkZones(p.zones, (z, depth) => {
      if (!z.explanation) return;
      const sy = sh.h * sh.s / 1000, images: Record<string, string> = {};
      const paper = canvases.get(p.page);
      if (paper?.width) for (const [id, grid] of Object.entries(z.explanation.grids ?? {})) {
        const [l, t, r, b] = grid.box, scale = paper.width / 1000;
        const thumb = document.createElement('canvas');
        thumb.width = Math.max(1, Math.round((r - l) * scale));
        thumb.height = Math.max(1, Math.round((b - t) * sy * scale));
        const ctx = thumb.getContext('2d');
        if (ctx) {
          ctx.drawImage(paper, l * scale, t * scale * sy, (r - l) * scale, (b - t) * scale * sy, 0, 0, thumb.width, thumb.height);
          images[id] = thumb.toDataURL('image/png');
        }
      }
      // 双击放大时只为正在讲的方格重画高清原件。每幅图整课共用一份，转到下一步不再开 PDF。
      const grids = z.explanation.grids, details = new Map<string, Promise<string | undefined>>();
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
      result.push({ id: z.id, depth, page: p.page, top: sh.top, sy, box: z.box, script: z.explanation, regions: z.regions ?? [], images, detail });
    });
    // 内题优先，同层命中较小的题区；相同框沿用编排顺序。
    const area = (g: PageGuide) => (g.box[2] - g.box[0]) * (g.box[3] - g.box[1]);
    return result.sort((a, b) => b.depth - a.depth || area(a) - area(b));
  });
}
const inside = (b: Box, x: number, y: number) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
export function guideHit(guides: PageGuide[], x: number, sceneY: number) {
  for (const g of guides) {
    const y = (sceneY - g.top) / g.sy;
    if (!inside(g.box, x, y)) continue;
    const start = g.script.methods[0].steps.findIndex(s => s.hit && g.script.targets?.[s.hit]?.some(b => inside(b, x, y)));
    return { id: g.id, start: Math.max(start, 0) };
  }
  return null;
}
type Cue = BookExplanation['methods'][number]['steps'][number];
const lineHeight = 29;
/** 白纸铺满书宽。先排一张卡里的圆点，再把卡换行，绘图和窗口共用同一份尺寸。 */
function groupLayout(g: NonNullable<Cue['groups']>, left: number) {
  const dots = g.each <= 8 ? Math.min(4, g.each) : Math.ceil(Math.sqrt(g.each));
  const pitch = 13, gap = 9, inset = 10;
  const width = 2 * inset + (dots - 1) * pitch, height = 2 * inset + (Math.ceil(g.each / dots) - 1) * pitch;
  const count = Math.max(g.from, g.to);
  const columns = Math.min(count, Math.floor((1000 - 48 + gap) / (width + gap)));
  const start = Math.min(left + 30, 1000 - 24 - (columns * (width + gap) - gap));
  const rows = Math.ceil(count / columns);
  return { dots, pitch, inset, width, height, columns, start, gap, count, paperHeight: rows * (height + gap) };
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
  const paperHeight = rows.length ? rows.length * lineHeight + 1 : 0;
  return { rows, groups, paperHeight, height: (groups?.paperHeight ?? 0) + paperHeight };
}
export function guideFrame(g: PageGuide, paperHeight: number): Box {
  return [g.box[0], g.top + g.box[1] * g.sy, g.box[2], g.top + g.box[3] * g.sy + paperHeight + 1];
}

/** 一整道例题比窗口高时，跟到本句正在写的空、接上的白纸或指着的图。 */
export function guideFocus(g: PageGuide, cue: Cue | undefined, paperHeight: number): Box {
  const whole = guideFrame(g, paperHeight);
  if (!cue) return whole;
  if (cue.paper) return [g.box[0], whole[3] - lineHeight - 12, g.box[2], whole[3]];
  if (cue.groups) return [0, g.top + g.box[3] * g.sy, 1000, whole[3]];
  const written = new Set(cue.write?.map(w => w.at));
  const boxes = g.regions.filter(r => written.has(r.id)).map(r => r.box);
  if (!boxes.length) {
    const names = [...(cue.light ?? []), ...(cue.jump ? [cue.jump.to] : []), ...(cue.tint ?? [])];
    boxes.push(...names.flatMap(k => g.script.targets?.[k] ?? []));
  }
  if (!boxes.length) return whole;
  return [Math.min(...boxes.map(b => b[0])), g.top + Math.min(...boxes.map(b => b[1])) * g.sy,
    Math.max(...boxes.map(b => b[2])), g.top + Math.max(...boxes.map(b => b[3])) * g.sy];
}

/** 把按下时的示范叠到窗图。2026-12-10 WebKit 首次将 SVG 当图片绘制时，pattern 内嵌的 PDF 裁图偶尔留白。
 *  方格直接从同一张 PDF 裁图取像素。各格位置、亮色、切线和前后顺序都从已经显示的这一帧取。 */
export async function drawGuideFrame(layer: SVGGElement, canvas: HTMLCanvasElement, box: Box, load: (url: string) => Promise<HTMLImageElement>): Promise<void> {
  const [x, y, r, b] = box, ctx = canvas.getContext('2d')!;
  const grid = layer.querySelector<SVGSVGElement>('.bk-guide-grid');
  const before = layer.cloneNode(false) as SVGGElement, after = layer.cloneNode(false) as SVGGElement;
  let group = before;
  for (const child of layer.children) {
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
  const rects = Array.from(grid?.querySelectorAll('rect') ?? [], el => ({
    matrix: fromScreen.multiply(el.getScreenCTM()!), x: el.x.baseVal.value, y: el.y.baseVal.value,
    w: el.width.baseVal.value, h: el.height.baseVal.value, fill: el.getAttribute('fill')!, alpha: Number(el.getAttribute('opacity') ?? 1),
    stroke: el.getAttribute('stroke'), line: Number(el.getAttribute('stroke-width')), strokeAlpha: Number(el.getAttribute('stroke-opacity') ?? 1),
  }));
  const src = grid?.querySelector('pattern image')?.getAttribute('href');
  const cols = grid?.viewBox.baseVal.width ?? 1, rows = grid?.viewBox.baseVal.height ?? 1;
  const [back, texture, front] = await Promise.all([vector(before), src ? load(src) : undefined, vector(after)]);
  if (back) ctx.drawImage(back, 0, 0);
  ctx.save();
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

function Grid({ guide, pose, previous, fraction }: { guide: PageGuide; pose: GridCue; previous?: GridCue; fraction: number }) {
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
  const draw = (i: number) => {
    const [x, y] = tiles[i], [ax, ay] = before.get(i) ?? [0, 0], [bx, by] = after.get(i) ?? [0, 0];
    return <g key={i} data-tile={i} transform={`translate(${ax + (bx - ax) * t} ${ay + (by - ay) * t})`}>
      <rect x={x} y={y} width={1} height={1} fill={image ? `url(#${texture})` : '#b6e7ed'} stroke="#41616b" strokeOpacity={image ? .6 : 1} strokeWidth={image ? .035 : .045} />
      {pose.lit?.includes(i) && <rect x={x} y={y} width={1} height={1} fill="#ffc04d" opacity=".45" />}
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

export function BookExplanationLayer({ guide, play, step, notes, cells }: {
  guide: PageGuide; play: StageGuide; step: number; notes: ReturnType<typeof guideNotes>; cells: LessonPage['kid']['cells'];
}) {
  const method = guide.script.methods.find(m => m.id === play.method);
  const cue = method?.steps[step];
  if (!method || !cue) return null;
  const shown = method.steps.slice(play.from, step + 1), writes = new Map<string, string>();
  for (const s of shown) for (const w of s.write ?? []) writes.set(w.at, w.text);
  const bottom = guide.box[3] * guide.sy + 1, groups = notes.groups;
  const paperTop = bottom + (groups?.paperHeight ?? 0);
  return <g className="bk-guide" transform={`translate(0 ${guide.top})`} pointerEvents="none" data-zone={guide.id} data-method={method.id} data-step={step} data-from={play.from} data-fraction={play.fraction}>
    {cue.tint?.flatMap(k => guide.script.targets?.[k] ?? []).map(([l, t, r, b], i) =>
      <ellipse className="bk-guide-tint" key={i} cx={(l + r) / 2} cy={(t + b) / 2 * guide.sy}
        rx={(r - l) / 2} ry={(b - t) / 2 * guide.sy} fill="#c82d40" fillOpacity=".68" />)}
    {cue.links?.map(([from, to]) => {
      const a = guide.script.targets![from][0], b = guide.script.targets![to][0];
      const start = [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2], end = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
      const dx = end[0] - start[0], dy = end[1] - start[1];
      // 两端停在框边，字和算式保持清楚。
      const edge = (box: Box) => 1 / Math.max(1, 2 * Math.abs(dx) / (box[2] - box[0]), 2 * Math.abs(dy) / (box[3] - box[1]));
      const sa = edge(a), sb = edge(b);
      return <line className="bk-guide-link" key={from + '.' + to} x1={start[0] + dx * sa} y1={(start[1] + dy * sa) * guide.sy}
        x2={end[0] - dx * sb} y2={(end[1] - dy * sb) * guide.sy} stroke="#a44a23" strokeWidth="2.8" strokeLinecap="round" />;
    })}
    {cue.light?.flatMap(k => guide.script.targets?.[k] ?? []).map((b, i) =>
      <rect className="bk-guide-light" key={i} x={b[0]} y={b[1] * guide.sy} width={b[2] - b[0]} height={(b[3] - b[1]) * guide.sy}
        fill="#ffc04d" fillOpacity=".24" stroke="#c56a22" strokeWidth="2" rx="2" />)}
    {cue.jump && (() => {
      const a = guide.script.targets![cue.jump.from][0], b = guide.script.targets![cue.jump.to][0];
      const x = (a[0] + a[2]) / 2, to = (b[0] + b[2]) / 2, y = Math.min(a[1], b[1]) * guide.sy - 1;
      return <g className="bk-guide-jump" fill="#a44a23">
        <path d={`M${x},${y} Q${(x + to) / 2},${y - 22} ${to},${y} l-5,-1 m5,1 l-2,-5`} fill="none" stroke="#a44a23" strokeWidth={2} />
        <text x={(x + to) / 2} y={y - 12} fontSize={15} textAnchor="middle">{cue.jump.label}</text>
      </g>;
    })()}
    {groups && cue.groups && <g className="bk-guide-groups">
      <rect x={0} y={bottom} width={1000} height={groups.paperHeight} fill="white" />
      {Array.from({ length: groups.count }, (_, i) => {
        const g = cue.groups!, removed = i >= g.to, added = i >= g.from;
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
    {cue.grid && <Grid key={guide.id + '.' + cue.grid.id} guide={guide} pose={cue.grid} previous={step > play.from ? method.steps[step - 1]?.grid : undefined} fraction={play.fraction} />}
    {[...writes].map(([at, text]) => {
      const region = guide.regions.find(r => r.id === at);
      if (!region) return null;
      const b = region.box, h = (b[3] - b[1]) * guide.sy;
      const occupied = Boolean(cells?.[guide.page + '.' + at]?.length);
      const size = Math.min(h * (occupied ? .64 : .86), (b[2] - b[0]) * 1.4 / [...text].length);
      return <text key={at} data-region={at} x={(b[0] + b[2]) / 2} y={occupied ? b[1] * guide.sy - 2 : b[1] * guide.sy + h * .78}
        fill="#a44a23" fontSize={size} textAnchor="middle">{text}</text>;
    })}
    {notes.rows.length > 0 && <g className="bk-guide-paper">
      <rect x={0} y={paperTop} width={1000} height={notes.paperHeight} fill="white" />
      {notes.rows.flatMap((row, i) => row.map((text, j) => <text key={i + '-' + j} x={Math.max(24, Math.min(guide.box[0] + 32, 976 - (row.length - 1) * 405 - paperWidth(row.at(-1)!))) + j * 405} y={paperTop + 22 + i * lineHeight}
        fill="#8c4020" fontSize={23}>{text}</text>))}
    </g>}
  </g>;
}
