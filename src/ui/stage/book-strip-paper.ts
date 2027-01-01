/**
 * 现场板书的垫纸、圆片和方向盘。舞台 SVG 与老师收到的窗图共用这些轮廓。
 * 只在原骨架下铺纸，数圆片、圈方向、读笔迹仍用教具给的中心和转轴，不把纸边算进去。
 */
import type { stripLayout, StripSlot } from '../../board/strip.ts';
import { BOOK_W, type ChalkSkeleton } from '../../chalk/index.ts';
import { el, slotSkeletons, skeletonEl, stripType, STRIP_FILL, TEACHER_INK } from './book-annotations.ts';

type Layer = { d: string; fill: string };
const circle = (x: number, y: number, r: number) =>
  `M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const card = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x+r} ${y}h${w-2*r}q${r} 0 ${r} ${r}v${h-2*r}q0 ${r} ${-r} ${r}h${2*r-w}q${-r} 0 ${-r} ${-r}v${2*r-h}q0 ${-r} ${r} ${-r}Z`;

/** 一次写入的英文可能分成多行，整页答题还要对齐两列。只有独立的算式垫纸。 */
function arithmetic(slot: StripSlot): Layer[] {
  if (slot.column || slot.item.kind !== 'write') return [];
  const text = slot.item.text;
  if (!/[0-9０-９]/.test(text) || !/[+−×÷=<>≈≤≥％%－/\-]/.test(text) ||
    /[^0-9０-９.,()（）+−×÷=<>≈≤≥％%－/ □？?\-]/.test(text)) return [];
  const [l, t, r, b] = slot.box;
  const w = Math.min(BOOK_W - 30, (r - l) * 1.16 + 84), x = (l + r - w) / 2;
  return [
    { d: card(x+2,t+3,w,b-t+8,14), fill: '#dce7dd' },
    { d: card(x,t-1,w,b-t+8,14), fill: '#dfc389' },
    { d: card(x,t-5,w,b-t+8,14), fill: '#fff2cd' },
    { d: `M${x+15} ${t+5}h7v${b-t-12}h-7Z`, fill: '#e6a848' },
  ];
}

/** 同一层的圆片合在一条路径里，画满 9 × 12 时也不逐个堆叠节点。 */
function counters(dots: ChalkSkeleton[], [x,y,w,h]: number[]): Layer[] {
  const all = (path: (cx: number, cy: number, r: number) => string) => dots.map(dot => {
    const r = Number(dot.width) / 2;
    return path(dot.x! + r, dot.y! + r, r);
  }).join('');
  return [
    { d: card(x+3,y+5,w-6,h-5,20), fill: '#c2d9ce' },
    { d: card(x+3,y,w-6,h-5,20), fill: '#e3f1e9' },
    { d: card(x+11,y+8,w-22,h-21,14), fill: '#cfe3d8' },
    { d: card(x+11,y+10,w-22,h-23,14), fill: '#f5f9ef' },
    { d: all((x,y,r) => circle(x+1,y+4,r+1)), fill: '#d1dfd0' },
    { d: all((x,y,r) => circle(x,y+2,r)), fill: '#247569' },
    { d: all((x,y,r) => circle(x,y-1,r)), fill: '#58b59d' },
    { d: all((x,y,r) => circle(x,y-2,r-2)), fill: '#84d5b7' },
    { d: all((x,y,r) => `M${x-r+4} ${y-3}q3 -11 15 -11q-11 2 -15 11Z`), fill: '#e7fff3' },
  ];
}

/** 盘上四张牌随方位移动。盘心小人背朝孩子，看向屏幕上方，无小人时只留铆钉。 */
function dial(disc: ChalkSkeleton, letters: ChalkSkeleton[], person: boolean): Layer[] {
  const r = Number(disc.width) / 2, x = disc.x! + r, y = disc.y! + r;
  const ring = (radius: number, fill: string, dy = 0) => ({ d: circle(x,y+dy,radius), fill });
  const tabs = (dy: number) => letters.map(k => circle(k.x! + Number(k.width)/2, k.y! + Number(k.height)/2 + dy, 37)).join('');
  const face = [
    ring(r, '#367469', 5), ring(r, '#558f80'), ring(r-3, '#9fd5be'), ring(r-12, '#609e90'),
    ring(r-15, '#fbf5df'), ring(r-20, '#fffdf4'),
    { d: `M${x} ${y-144}l38 106 106 38 -106 38 -38 106 -38 -106 -106 -38 106 -38Z`, fill: '#e5efdd' },
    { d: `M${x} ${y-144}l38 106 -38 38 -144 0 106 -38 38 38v144l-38 -106 38 -38h144l-106 38 -38 -38Z`, fill: '#c7e1d5' },
    { d: tabs(4), fill: '#bad7ca' }, { d: tabs(0), fill: '#dff2e6' },
    ring(74, '#e1c389'), ring(71, '#fff2c9'),
  ];
  if (!person) return [...face, ring(24, '#d99e4b', 3), ring(24, '#edbb64'), ring(16, '#ffdf89')];
  return [...face,
    { d: `M${x-13} ${y-50}l13 -16 13 16 -13 -5Z`, fill: '#b85d25' },
    { d: `M${x-22} ${y+47}q22 -8 44 0q-3 10 -22 9t-22 -9Z`, fill: '#e7d49e' },
    { d: `M${x-15} ${y+9}h30l4 39h-13l-6 -24 -6 24h-13Z`, fill: '#254c5c' },
    { d: `M${x-16} ${y-18}q16 -7 32 0l13 22 -9 6 -4 -5 1 15h-34l1 -15 -4 5 -9 -6Z`, fill: '#158571' },
    { d: circle(x-24,y+9,5)+circle(x+24,y+9,5), fill: '#f4b478' },
    { d: card(x-13,y-12,26,27,7), fill: '#cc733a' },
    { d: card(x-13,y-15,26,24,7), fill: '#f7ac43' },
    { d: card(x-10,y-4,20,11,4), fill: '#ffda7e' },
    { d: circle(x-19,y-28,5)+circle(x+19,y-28,5)+circle(x,y-28,18), fill: '#eaa979' },
    { d: circle(x,y-33,20), fill: '#374d51' },
    { d: `M${x-16} ${y-36}q4 -16 24 -12q-16 0 -24 12Z`, fill: '#779092' },
  ];
}

/** 纸边不是新教具。保留原线、方向文字和位置，其他教具仍按原骨架画。 */
export function stripArt(slot: StripSlot, deg: number): { layers: Layer[]; marks: ChalkSkeleton[] } {
  const marks = slotSkeletons(slot, deg);
  if (slot.item.kind === 'write') return { layers: arithmetic(slot), marks };
  if (slot.item.kind === 'shape' && slot.item.kit === '点阵' && slot.scene?.frame) {
    return {
      layers: counters(marks.filter(k => k.type === 'ellipse'), slot.scene.frame),
      marks: marks.filter(k => k.type !== 'ellipse').map(k => ({ ...k, strokeColor: TEACHER_INK, strokeWidth: 3 })),
    };
  }
  const disc = marks.find(k => k.id === 'disc');
  if (slot.item.kind === 'shape' && slot.item.kit === '方向盘' && disc) {
    return {
      layers: dial(disc, marks.filter(k => k.id.startsWith('dir-')), marks.some(k => k.id === 'me-head')),
      marks: marks.filter(k => k.type !== 'ellipse' && !k.id.startsWith('me-')).map(k =>
        ({ ...k, strokeColor: k.id.startsWith('dir-') ? '#173e4b' : '#386e65' })),
    };
  }
  return { layers: [], marks };
}

const paperPaths = (layers: Layer[]) => layers.map(({ d, fill }) => el('path', { d, fill }));

/** 只在老师请孩子转时画转钮，控件不进入交给老师的窗图。 */
export function stripElements(st: { key: string; lay: ReturnType<typeof stripLayout> },
  turns: Readonly<Record<string, number>>, canTurn: boolean): SVGElement[] {
  const [x1, y1, x2, y2] = st.lay.rect;
  const out: SVGElement[] = [
    el('rect', { x: String(x1), y: String(y1), width: String(x2 - x1), height: String(y2 - y1), fill: STRIP_FILL, class: 'bk-strip-bg' }),
    el('path', { d: `M${x1} ${y1}H${x2}`, stroke: '#b5cfbf', 'stroke-width': '1.5', 'vector-effect': 'non-scaling-stroke', fill: 'none' }),
  ];
  for (const slot of st.lay.slots) {
    const deg = turns[`${st.key}#${slot.n}`] ?? 0;
    const { layers, marks } = stripArt(slot, deg);
    if (slot.item.kind === 'write') {
      out.push(...paperPaths(layers));
      const type = stripType(slot);
      const t = el('text', { x: String(type.x), y: String(type.y), 'text-anchor': type.align === 'center' ? 'middle' : 'start', 'dominant-baseline': 'central', 'font-size': String(slot.font), fill: type.color, class: 'bk-strip-text', 'data-width': String(type.width) });
      t.textContent = slot.item.text;
      out.push(t);
      continue;
    }
    const g = el('g', { transform: `translate(${slot.ox} ${slot.oy}) scale(${slot.scale})`, class: 'bk-shape' });
    g.append(...paperPaths(layers));
    for (const k of marks) { const e = skeletonEl(k); if (e) g.append(e); }
    out.push(g);
    // 方向盘:右边一颗转的钮(请了转才有)
    if (slot.scene?.turns.length && canTurn) {
      const r = 34, cx = Math.min(BOOK_W - r - 8, slot.box[2] + r + 12), cy = slot.box[1] + r + 8;
      const b = el('g', { class: 'bk-turn', 'data-item': `${st.key}#${slot.n}`, 'data-deg': String(deg), 'data-x': String(cx), 'data-y': String(cy), 'data-r': String(r) });
      b.append(...paperPaths([{ d: circle(cx, cy+4, r), fill: '#93441b' }, { d: circle(cx, cy, r), fill: '#d96020' }]));
      b.append(el('path', { d: `M${cx + 14} ${cy - 6}A16 16 0 1 0 ${cx + 6} ${cy + 14}M${cx + 14} ${cy - 6}l2 -12M${cx + 14} ${cy - 6}l-12 -2`, fill: 'none', stroke: '#fffefa', 'stroke-width': '5', 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
      out.push(b);
    }
  }
  return out;
}
