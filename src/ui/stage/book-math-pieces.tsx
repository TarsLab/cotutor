/** 折纸、圆面和一组物品的等份图。跟学图与答卷共用轮廓，触点只在答卷启用。 */
import { useState } from 'react';
import { shadeMarks, shadeStroke, type Shade } from '../../schema/book-math-fraction.ts';
import type { BookInk } from '../../schema/index.ts';

type Shape = Shade['shape'];
type Ink = BookInk['ink'];
type Point = [number, number];
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
const poly = (...p: Point[]) => 'M' + p.join('L') + 'Z';
const box = (x: number, y: number, w: number, h: number) => 'M' + x + ',' + y + 'h' + w + 'v' + h + 'h' + -w + 'Z';
const round = (x: number, y: number, r: number) => 'M' + (x - r) + ',' + y + 'a' + [r,r,0,1,0,2*r,0] + 'a' + [r,r,0,1,0,-2*r,0] + 'Z';
const angle = (i: number, n: number) => 2 * Math.PI * i / n - Math.PI / 2;
const orbit = (i: number, n: number, w: number): Point => [w / 2 + Math.cos(angle(i,n)) * w / 2, w / 2 + Math.sin(angle(i,n)) * w / 2];

export function pieceSize(shape: Shape, count: number, rows = 1): [number, number] {
  switch (shape) {
    case 'semi': return [114,228];
    case 'wave': return [320,192];
    case 'trapezoid': return [270,216];
    case 'strip': return [440,104];
    case 'cup': return [120,228];
    case 'grid': return [count / rows * 48,rows * 48];
    case 'dots': case 'apples': case 'smiles': case 'sticks': case 'triangles': return [count / rows * 56,rows * 60];
    case 'tiles': case 'mirror': return [count / (2 * rows) * 60,rows * 60];
    default: return [228,228];
  }
}

export function wholePath(shape: Shape, count: number, rows: number) {
  const [w,h] = pieceSize(shape, count, rows);
  if (shape === 'circle' || shape === 'clock') return round(w/2,h/2,w/2);
  if (shape === 'semi') return 'M0 0A114 114 0 0 1 0 228Z';
  if (shape === 'trapezoid') return poly([0,0],[180,0],[270,216],[0,216]);
  if (shape === 'cross') return 'M76 0h76v76h76v76h-76v76H76v-76H0V76h76Z';
  if (shape === 'wave') return 'M32 0h288' + 'a32 32 0 0 0 0 64'.repeat(3) + 'h-288' + 'a32 32 0 0 1 0 -64'.repeat(3) + 'Z';
  if (shape === 'polygon') return poly(...range(count).map(i => orbit(i,count,w)));
  if (shape === 'triangle') return poly([w/2,0],[0,h],[w,h]);
  return box(0,0,w,h);
}

export function piecePath(shape: Shape, count: number, rows: number, i: number) {
  const [w,h] = pieceSize(shape, count, rows), r = w / 2;
  if (shape === 'semi') return i === 0 ? 'M0 114V0A114 114 0 0 1 114 114Z' : 'M0 114H114A114 114 0 0 1 0 228Z';
  if (shape === 'cross') return box([76,76,152,76,0][i],[76,0,76,152,76][i],76,76);
  if (shape === 'wave') return 'M' + [32 + i%3*96,Math.floor(i/3)*64] + 'h96a32 32 0 0 0 0 64h-96a32 32 0 0 1 0 -64Z';
  if (shape === 'trapezoid') {
    const x = Math.floor(i/2)*90;
    return poly([x,0],[x+90,216],i % 2 ? [x+90,0] : [x,216]);
  }
  if (shape === 'circle' || shape === 'clock') {
    const a = orbit(i,count,w), b = orbit(i + 1,count,w);
    return 'M' + [r,r] + 'L' + a + 'A' + [r,r,0,0,1,...b] + 'Z';
  }
  if (shape === 'polygon') return poly([r,r], orbit(i,count,w), orbit(i + 1,count,w));
  if (shape === 'triangle') return poly([r,0], [i * w / count,h], [(i + 1) * w / count,h]);
  if (shape === 'wedge') {
    if (count === 2) return i ? poly([0,0],[w,0],[w,h]) : poly([0,0],[w,h],[0,h]);
    const edges: Point[] = [[0,0],[r,0],[w,0],[w,r],[w,w],[r,w],[0,w],[0,r]];
    const k = 8 / count;
    return poly([r,r],edges[i * k],edges[(i + 1) * k % 8]);
  }
  if (shape === 'tiles' || shape === 'mirror') {
    const k = Math.floor(i / 2), x = k % (count / rows / 2) * 60, y = Math.floor(k / (count / rows / 2)) * 60;
    return (x + y) % 120 === (shape === 'mirror' ? 60 : 0)
      ? poly([x,y],[x+60,y+60],i % 2 ? [x+60,y] : [x,y+60])
      : poly([x+60,y],[x,y+60],i % 2 ? [x+60,y+60] : [x,y]);
  }
  const cols = count / rows, dx = w / cols, dy = h / rows;
  const x = (i % cols) * dx, y = Math.floor(i / cols) * dy;
  if (shape === 'cup') return box(0,h - (i + 1) * h / count,w,h / count);
  if (shape === 'sticks') return box(x+18,y+2,20,56);
  if (shape === 'triangles') return poly([x+28,y+5],[x+4,y+51],[x+52,y+51]);
  if (shape === 'dots' || shape === 'smiles') return round(x+28,y+30,22);
  if (shape === 'apples') return 'M' + [x+28,y+16] + 'c-24,-11 -29,19 -14,33 q6,7 14,3 q8,4 14,-3 c15,-14 10,-44 -14,-33Z';
  return box(x,y,dx,dy);
}

interface Props {
  shape: Shape; count: number; rows?: number;
  fill(i: number): string;
  stroke?: string;
  toggle?(i: number): void;
  fixed?: number[];
  pressed?(i: number): boolean;
}
export function Pieces({ shape, count, rows = 1, fill, stroke = '#27627b', toggle, fixed, pressed }: Props) {
  const [width] = pieceSize(shape,count,rows);
  const cells = range(count).map(i => {
    const pos = i % (count / rows) * 56, top = Math.floor(i / (count / rows)) * 60;
    const active = toggle && !fixed?.includes(i);
    return <g key={i}>
      <path d={piecePath(shape,count,rows,i)} fill={fill(i)} stroke={stroke} strokeWidth={1.7}
        role={active ? 'button' : undefined} data-piece-index={active ? i : undefined} tabIndex={active ? 0 : undefined}
        aria-label={active ? '第' + (i+1) + '块' : undefined} aria-pressed={active ? pressed?.(i) : undefined}
        onClick={active ? () => toggle(i) : undefined}
        onKeyDown={active ? e => {
          if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); toggle(i); }
        } : undefined}/>
      {shape === 'apples' && <path d={'M' + [pos+28,top+16] + 'q-2,-10 10,-11 q-2,10 -10,11'} fill="#4c906b" pointerEvents="none"/>}
      {shape === 'smiles' && <g transform={'translate(' + [pos+28,top+30] + ')'} pointerEvents="none">
        <circle cx="-8" cy="-5" r="2.2" fill={stroke}/><circle cx="8" cy="-5" r="2.2" fill={stroke}/>
        <path d="M-10 5 Q0 17 10 5" fill="none" stroke={stroke} strokeWidth="1.7"/>
      </g>}
    </g>;
  });
  return <g>{cells}{shape === 'clock' && range(12).map(i => {
    const [x,y] = orbit(i,12,width);
    return <text key={i} x={x * .82 + width * .09} y={y * .82 + width * .09 + 6} fontSize="17" textAnchor="middle"
      fill="#25495a" pointerEvents="none">{i || 12}</text>;
  })}</g>;
}

export function ShadePaper({ blank, id, ink, disabled, onChange }: {
  blank: Shade; id: string; ink: Ink; disabled: boolean; onChange(ink: Ink): void;
}) {
  const { shape, count, rows, fixed, colors } = blank;
  const [color, setColor] = useState(1);
  const marked = shadeMarks(blank, ink) ?? new Map<number, number>();
  const [w,h] = pieceSize(shape,count,rows);
  function toggle(i: number) {
    if (disabled || fixed?.includes(i)) return;
    if (marked.get(i) === color) marked.delete(i);
    else marked.set(i, color);
    onChange(shadeStroke(marked));
  }
  return <div className="bk-shade-paper">
    {colors && !disabled && <div data-paper-nav className="bk-math-options">
      {[1,2].map(c => <button key={c} type="button" aria-pressed={c === color} onClick={() => setColor(c)}>
        {c === 1 ? '红色' : '蓝色'}</button>)}
    </div>}
    <svg data-paper-cell={id} role="group" aria-label={blank.label} viewBox={[-3,-3,w+6,h+6].join(' ')}
      style={{ width: Math.min(680, Math.max(w, 250), 296 * w / h) }}>
      <Pieces {...{shape,count,rows,fixed}} toggle={disabled ? undefined : toggle} pressed={i => marked.has(i)}
        fill={i => fixed?.includes(i) ? '#b0dfbc' : !marked.has(i) ? '#fff' :
          !colors ? '#63cabb' : marked.get(i) === 1 ? '#ff917e' : '#69b9f3'}/>
    </svg>
    {!disabled && <small data-paper-nav>点一下涂色，再点一下擦掉</small>}
  </div>;
}
