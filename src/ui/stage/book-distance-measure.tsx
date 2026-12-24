/**
 * 在乌龟的路和图形的边上对尺。尺面与题图共用跟学的端点，读数只由孩子手写。
 * 挪动尺子是观察，不改动答案、勋章或讲评位置。
 */
import { useState } from 'react';
import type { DistanceMaterial as M } from '../../schema/book-distance-source.ts';
import { crossingMap, ink, rectangle, ruler, teal, type Point } from '../../schema/book-distance-board.ts';
import { ArticleDrawing, Scale } from './book-distance-lesson.tsx';
import type { DistanceProps } from './book-distance-paper.tsx';

function Along({ a, b, gap, end }: { a: Point; b: Point; gap: number; end: number }) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  return <>
    <Scale rule={ruler(a, gap, end, 'cm', angle)}/>
    <path d={'M' + a + 'L' + b} fill="none" stroke={teal} strokeWidth="6" strokeLinecap="round"/>
  </>;
}

export function Crossing({ m }: { m: M['crossing'] }) {
  const [side, set] = useState(-1);
  const { parts, gap, lengths, icons } = crossingMap(m);
  return <>
    <div>点下方按钮，沿着图里的厘米尺量一量。再点一次收尺。</div>
    <svg viewBox="0 35 800 301" textAnchor="middle" className="bk-distance-map" aria-label={m.labels.join('和') + '的路线'}>
      {icons.map(item => <ArticleDrawing key={item.name} item={item}/>)}
      {parts.map(([a, b], i) => <path key={i} d={'M' + a + 'L' + b} fill="none" stroke={ink} strokeWidth="4"/>)}
      {side >= 0 && <Along a={parts[side][0]} b={parts[side][1]} gap={gap} end={lengths[side]}/>}
    </svg>
    <div className="bk-distance-options" data-paper-nav="">
      {[m.labels[0] + '的路', ...[1, 2, 3].map(n => m.labels[1] + '第' + n + '段')].map((name, i) =>
        <button type="button" key={name} data-measure={i} aria-pressed={side === i}
          onClick={() => set(side === i ? -1 : i)}>{name}</button>)}
    </div>
  </>;
}

function Shape({ field, square, m }: ShapeProps & { square: boolean }) {
  const [side, set] = useState(-1);
  const { points: corners, gap, width, height } = rectangle(m, square);
  const ends = [[0, 1], [3, 2], [0, 3], [1, 2]];
  const name = square ? '正方形' : '长方形';
  return <div className="bk-distance-shape">
    <div>{name}</div>
    <svg viewBox="90 14 640 390" textAnchor="middle" aria-label={name}>
      <path d={'M' + corners.join('L') + 'Z'} stroke={ink} strokeWidth="5" fill="#fcf7e3"/>
      {side >= 0 && <Along a={corners[ends[side][0]]} b={corners[ends[side][1]]} gap={gap} end={(side < 2 ? width : height) + 1}/>}
    </svg>
    {['上边', '下边', '左边', '右边'].map((label, i) => <div key={label} className="bk-distance-fill">
      <button type="button" data-measure={i} aria-pressed={side === i}
        onClick={() => set(side === i ? -1 : i)}>{label}</button>
      {square ? field(2, i) : field(Math.floor(i / 2), i % 2)}厘米
    </div>)}
  </div>;
}

type ShapeProps = Pick<DistanceProps, 'field'> & { m: M['rectangle'] };
export function Rectangles({ field, m }: ShapeProps) {
  return <>
    <div>点一条边的名字，用图里的厘米尺量一量。你发现了什么？</div>
    <div className="bk-distance-shapes">
      <Shape field={field} m={m} square={false}/><Shape field={field} m={m} square/>
    </div>
  </>;
}
