/**
 * 独立答卷上的原图、分物和连线。只从没有讲解标记的书页取图，分物保存当前摆法，
 * 连线保存叶、花的书上序号。孩子可以改接，也可以把几片叶子连到同一朵花。
 */
import { useLayoutEffect, useRef, useState } from 'react';
import { eraseStrokes, type PencilPoint } from './pencil-stroke.ts';
import { capturePencil, usePencilCancel, type Pencil } from './pencil.tsx';
import type { BookInk } from '../../schema/index.ts';

type Ink = BookInk['ink'];
type Box = [number, number, number, number];
export interface PaperImage { crop?: HTMLCanvasElement; sy: number }

export function PaperCrop({ crop, sy, box: [l, t, r, b], label, exclude }: PaperImage & {
  box: Box; label: string; exclude?: Box;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    delete canvas.dataset.ready;
    if (!crop?.width || !crop.height) return;
    const k = crop.width / 1000;
    canvas.width = Math.round((r - l) * k);
    canvas.height = Math.round((b - t) * k * sy);
    const ctx = canvas.getContext('2d');
    if (!ctx || !canvas.width || !canvas.height) return;
    ctx.drawImage(crop, l * k, t * k * sy, (r - l) * k, (b - t) * k * sy,
      0, 0, canvas.width, canvas.height);
    // 原图的一角可能还印了别题的文字或相邻数轴。交卷图也直接用这幅干净的裁图。
    if (exclude) {
      const [x, y, u, v] = exclude;
      ctx.clearRect((x - l) * k, (y - t) * k * sy, (u - x) * k, (v - y) * k * sy);
    }
    canvas.dataset.ready = '';
  }, [crop, sy, l, t, r, b, exclude]);
  return <canvas ref={ref} aria-label={label} className="bk-lesson-crop" />;
}

interface Gesture {
  blocked: boolean;
  onSave(id: string, strokes: Ink): void;
}
type Pointer = React.PointerEvent<HTMLDivElement>;
const local = (e: Pointer) => {
  const rect = e.currentTarget.getBoundingClientRect();
  return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
};
type Point = [number, number];
// 端点编号先放全部荷叶，后放莲花。题图裁框用课本坐标，连线用答卷归一坐标。
export interface LotusLayout {
  flowers: number;
  hit(x: number, y: number): number | undefined;
  box(i: number): Box;
  point(i: number, other?: number): Point;
}
type LotusBoxes = { leafBoxes: Box[]; flowerBoxes: Box[] };
function singleRow({ leafBoxes, flowerBoxes }: LotusBoxes): LotusLayout {
  const n = leafBoxes.length;
  return {
    flowers: flowerBoxes.length,
    hit(x, y) {
      if (y > .39 && y < .61) return;
      return Math.max(0, Math.min(n - 1, Math.floor(x * n))) + (y > .5 ? 0 : n);
    },
    box: i => i < n ? leafBoxes[i] : flowerBoxes[i - n],
    point: i => [(i % n + .5) * 1000 / n, i < n ? 845 : 287],
  };
}
export interface LotusProps extends Gesture {
  image: PaperImage; pencil: Pencil; ids: string[]; at(id: string): Ink; edit(): void;
}
/** 答卷上统一用端点编号连线。每条起点只能连一处，终点可重复。预览线不算作答案。 */
export function usePaperPairs({ blocked, pencil, ids, edit, layout, target, save }: Pick<LotusProps, 'blocked' | 'pencil' | 'ids' | 'edit'> & {
  layout: Pick<LotusLayout, 'hit' | 'point'>;
  target(i: number): number | undefined;
  save(i: number, destination?: number): void;
}) {
  const { erasing } = pencil;
  const [from, setFrom] = useState<number>();
  const [tip, setTip] = useState<{ x: number; y: number }>();
  const drag = useRef<{ surface: HTMLDivElement; pointer: number; start: number; previous?: number }>();
  const rub = useRef<{ surface: HTMLDivElement; pointer: number; leaf: number; previous?: PencilPoint }>();
  const cancel = () => { rub.current = undefined; pencil.lift(); };
  usePencilCancel(rub, cancel);
  usePencilCancel(drag, () => { drag.current = undefined; setFrom(undefined); setTip(undefined); });
  const offset = ids.length;
  const hit = ({ x, y }: ReturnType<typeof local>) => {
    if (x < -.04 || x > 1.04 || y < -.12 || y > 1.12) return;
    return layout.hit(x, y);
  };
  const line = (i: number, f: number) => [layout.point(i, offset + f), layout.point(offset + f, i)];
  const connect = (a: number, b: number) => {
    const leaf = Math.min(a, b), end = Math.max(a, b) - offset;
    if (target(leaf) !== end) save(leaf, end);
  };
  // 从线外起笔也能擦。交叉位置只选一条，避免顺带删去相邻的答案。
  const sweep = (e: Pointer) => {
    const r = rub.current;
    if (!r || e.pointerId !== r.pointer) return;
    pencil.point(e);
    if (r.leaf >= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const point = { x: e.clientX - rect.left, y: e.clientY - rect.top, sx: 1, sy: 1 };
    for (let i = 0; i < ids.length; i++) {
      const f = target(i);
      if (f === undefined) continue;
      const lines: Ink = [line(i, f).map(([x, y]) => [x * rect.width / 1000, y * rect.height / 1000])];
      if (!eraseStrokes(lines, point, r.previous).length) { r.leaf = i; break; }
    }
    r.previous = point;
  };
  const start = (e: Pointer) => {
    if (blocked || drag.current || rub.current || e.button !== 0 || (e.target as Element).closest('.bk-blank-target')) return;
    const point = local(e), a = hit(point);
    if (erasing) {
      setFrom(undefined);
      capturePencil(e);
      // 同一朵花连着多片叶子时，擦花心无法知道想擦哪一条，等笔尖划到线上。
      const matches = ids.flatMap((_, i) => {
        const f = target(i);
        return f !== undefined && (a === i || a === offset + f) ? [i] : [];
      });
      const leaf = matches.length === 1 ? matches[0] : -1;
      rub.current = { surface: e.currentTarget, pointer: e.pointerId, leaf };
      sweep(e);
      return;
    }
    if (a === undefined) return;
    capturePencil(e);
    drag.current = { surface: e.currentTarget, pointer: e.pointerId, start: a, previous: from };
    setFrom(a);
  };
  const finish = (e: Pointer) => {
    if (rub.current?.pointer === e.pointerId) {
      if (e.type === 'pointerup') sweep(e);
      const { leaf } = rub.current;
      cancel();
      if (!blocked && e.type === 'pointerup' && leaf >= 0) save(leaf);
      return;
    }
    const d = drag.current;
    if (!d || d.pointer !== e.pointerId) return;
    drag.current = undefined;
    setTip(undefined);
    if (blocked || e.type !== 'pointerup') { setFrom(undefined); return; }
    const b = hit(local(e));
    // 先取抬笔位置再收白板，末行才不会在手指下挪开。
    edit();
    const a = b === d.start ? d.previous : d.start;
    if (b !== undefined && a !== undefined && (a < offset) !== (b < offset)) {
      connect(a, b);
      setFrom(undefined);
    } else if (b !== d.start || d.previous === b) setFrom(undefined);
  };
  const handlers: React.HTMLAttributes<HTMLDivElement> = {
    onPointerDown: start,
    onPointerMove(e) {
      sweep(e);
      if (drag.current?.pointer === e.pointerId) setTip(local(e));
    },
    onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish,
  };
  const button = (a: number) => ({
    'data-selected': !erasing && from === a,
    onClick(e: React.MouseEvent) {
      if (e.detail || blocked) return;
      edit();
      if (erasing) { if (a < offset) save(a); return; }
      if (from !== undefined && (from < offset) !== (a < offset)) { connect(a, from); setFrom(undefined); }
      else setFrom(a === from ? undefined : a);
    },
  });
  const lines =
    <svg viewBox="0 0 1000 1000" preserveAspectRatio="none">
      {ids.map((id, i) => {
        const f = target(i);
        return f === undefined ? null : <path key={id} d={`M${line(i, f).join('L')}`} fill="none"
          stroke="#165975" strokeLinecap="round" strokeWidth="5" />;
      })}
      {tip && from !== undefined && <path d={`M${layout.point(from)}L${tip.x * 1000} ${tip.y * 1000}`}
        stroke="#0e9388" strokeWidth="6" fill="none" strokeDasharray="11 9" />}
    </svg>;
  return { handlers, button, lines };
}

export function LotusLinks(props: LotusProps & ({ layout: LotusLayout } | { boxes: LotusBoxes })) {
  const { image, blocked, pencil, ids, at, onSave, edit } = props;
  const single = 'boxes' in props;
  const layout = single ? singleRow(props.boxes) : props.layout;
  const offset = ids.length;
  const flower = (i: number) => {
    const end = at(ids[i])[0]?.[0];
    return end && end[0] === i && Number.isInteger(end[1]) && end[1] >= 0 && end[1] < layout.flowers ? end[1] : undefined;
  };
  const pairs = usePaperPairs({ blocked, pencil, ids, edit, layout, target: flower,
    save: (i, end) => onSave(ids[i], end === undefined ? [] : [[[i, end]]]),
  });
  return <div className="bk-lesson-links" data-rows={single ? 1 : 2} role="group" aria-label="把荷叶和莲花连起来" {...pairs.handlers}>
    {Array.from({ length: offset + layout.flowers }, (_, a) => {
      const bud = a >= offset, i = bud ? a - offset : a;
      const label = (bud ? '莲花' : '荷叶') + (i + 1);
      const [x, y] = layout.point(a);
      return <button key={a} type="button" disabled={blocked} aria-label={label} data-cell={bud ? undefined : ids[i]}
        style={single ? undefined : { left: x / 10 + '%', top: y / 10 + '%' }}
        data-leaf={bud ? undefined : i} data-flower={bud ? i : undefined} {...pairs.button(a)}>
        <PaperCrop {...image} box={layout.box(a)} label={label} />
      </button>;
    })}
    {pairs.lines}
  </div>;
}

const objects = {
  yogurt: ['酸奶', [166, 138, 230, 189]],
  honey: ['蜂蜜', [282, 372, 331, 406]],
  banana: ['香蕉', [155, 679, 204, 719]],
} satisfies Record<string, [string, Box]>;
type Item = keyof typeof objects | 'apple' | 'counter';

// 两只熊和少量苹果可以从中间往两边分。摆不下时把原物放在上排，盘子等宽排在下面。
const sideTrays = (item: Item, parts: number, total: number) => item === 'apple' && parts === 2 && total <= 6;
function shareSlot(item: Item, parts: number, total: number, k: number, j: number, used: number) {
  if (sideTrays(item, parts, total)) {
    const cols = total / parts, column = j % cols - (cols - 1) / 2, row = Math.floor(j / cols);
    return k < 0 ? { x: .5 + column * .11, y: .3 + row * .37 }
      : { x: .16 + .68 * k + column * .094, y: .64 + row * .245 };
  }
  if (item === 'apple' || item === 'counter') {
    const size = item === 'apple' ? .09 : .06;
    const cols = Math.ceil(total / parts), pitch = Math.min(.1, .93 / total);
    if (k < 0) return { x: .5 + (j - (total - 1) / 2) * pitch, y: .14, w: Math.min(size, pitch * .9) };
    const rows = Math.max(Math.ceil(used / cols), 2);
    const height = item === 'apple' ? .5 : .58;
    return { x: (k + .5 + (j % cols - (cols - 1) / 2) * .82 / cols) / parts,
      y: 1 - height + (Math.floor(j / cols) + .5) * height / rows,
      w: Math.min(size, .78 / cols / parts, height / rows / 2.7) };
  }
  if (k < 0) {
    const rows = item === 'yogurt' ? 1 : 2, cols = Math.ceil(total / rows);
    return { x: (j % cols + .5) / cols, y: .44 * (Math.floor(j / cols) + .5) / rows, w: .93 / cols, h: .43 / rows };
  }
  const sticks = item === 'banana';
  // 盘子中间留出点按的位置，连续点同一个地方不会把刚分好的物品收回来。
  const rows = Math.ceil(used / (sticks ? 10 : 6)), cols = 2 * Math.ceil(used / rows / 2);
  const h = (item === 'honey' ? .28 : .4) / rows;
  const dx = .06 + .78 * (Math.floor(j % cols / 2) + .5) / cols;
  return { x: (k + .5 + (j % 2 ? dx : -dx)) / parts, y: .965 - h * (Math.floor(j / cols) + .5),
    w: Math.min(sticks ? .017 : .1, .76 / cols / parts), h: (sticks ? .72 : .94) * h };
}

/** 实物与圆片共用落点和保存方式。可拖动单个物件，也可点一份，分一个过去。 */
export function ShareObjects({ item, sprites, total, parts, id, image, marks, blocked, onSave }: Gesture &
  ({ item: 'apple'; sprites: { apple: Box; bears: Box[] } } | { item: Exclude<Item, 'apple'>; sprites?: never }) & {
  total: number; parts: number; id: string; image: PaperImage; marks: Ink;
}) {
  const sides = sideTrays(item, parts, total), bears = item === 'apple', stock = !bears && item !== 'counter';
  const source = item === 'counter' ? null : item === 'apple'
    ? ['苹果', sprites.apple] as const : objects[item];
  const drag = useRef<{ surface: HTMLDivElement; pointer: number; i: number }>();
  const [tip, setTip] = useState<{ x: number; y: number }>();
  const cancel = () => { drag.current = undefined; setTip(undefined); };
  usePencilCancel(drag, cancel);
  const targets = Array.from({ length: parts }, (_, i) => i);
  const assigned = new Array<number>(total).fill(-1);
  for (const [i, k] of marks[0] ?? []) if (i < total && k < parts) assigned[i] = k;
  const counts = targets.map(() => 0);
  const positions = assigned.map((k, i) => k < 0 ? i : counts[k]++);
  const place = (i: number, slot: number) => {
    if (i < 0 || assigned[i] === slot) return;
    assigned[i] = slot;
    const next = assigned.flatMap((n, j): [number, number][] => n < 0 ? [] : [[j, n]]);
    onSave(id, next.length ? [next] : []);
  };
  const group = ({ x, y }: ReturnType<typeof local>) => {
    if (sides) return x < .33 ? 0 : x > .67 ? 1 : -1;
    return y > (stock ? .46 : .41) ? Math.max(0, Math.min(parts - 1, Math.floor(x * parts))) : -1;
  };
  const end = (e: Pointer) => {
    const held = drag.current;
    if (!held || held.pointer !== e.pointerId) return;
    cancel();
    if (blocked || e.type !== 'pointerup') return;
    const p = local(e), k = group(p);
    if (p.x < -.05 || p.x > 1.05 || p.y < -.1 || p.y > 1.1) return;
    place(held.i, k === assigned[held.i] ? -1 : k);
  };
  return <div className={stock ? 'bk-share-board' : 'bk-lesson-share'} data-bears={bears} data-sides={sides} data-item={item} data-cell={id}
    onPointerDown={e => {
      if (blocked || drag.current || e.button !== 0) return;
      const p = local(e), piece = (e.target as HTMLElement).closest<HTMLElement>('[data-piece]');
      capturePencil(e);
      // 连续点盘时，正在飞过笔尖的物件不接管下一次按下。
      if (!piece || piece.getAnimations().length) {
        const slot = group(p);
        if (slot >= 0) place(assigned.indexOf(-1), slot);
      } else {
        drag.current = { surface: e.currentTarget, i: Number(piece.dataset.piece), pointer: e.pointerId };
        setTip(p);
      }
    }}
    onPointerMove={e => { if (drag.current?.pointer === e.pointerId) setTip(local(e)); }}
    onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
    {targets.map(i => <div key={i} data-tray={i}
      style={sides ? undefined : { left: (i + .025) * 100 / parts + '%', width: 95 / parts + '%' }}>
      {bears && <PaperCrop {...image} box={sprites.bears[i]} label="小熊" />}
      {item === 'honey' && <PaperCrop {...image} box={i < 2 ? [161, 356, 236, 423] : [767, 356, 842, 423]} label="小熊" />}
    </div>)}
    {assigned.map((k, i) => {
      const slot = shareSlot(item, parts, total, k, positions[i], counts[k]);
      const move = drag.current?.i === i;
      const { x, y } = move && tip ? tip : slot;
      const stick = item === 'banana' && k >= 0;
      return <div key={i} data-piece={i} data-slot={k} data-held={move}
        style={{ left: x * 100 + '%', top: y * 100 + '%',
          ...(slot.w && { width: slot.w * 100 + '%' }), ...(slot.h && { height: slot.h * 100 + '%' }) }}>
        {source && !stick && <PaperCrop {...image} box={source[1]} label={source[0]} />}
      </div>;
    })}
  </div>;
}
