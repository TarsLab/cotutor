/**
 * 在乌龟的路和图形的边上对尺。尺面与题图共用跟学的端点，读数只由孩子手写。
 * 挪动尺子是观察，不改动答案、勋章或讲评位置。
 */
import { useState } from 'react';
import { ant, ink, piece, rectangle, ruler, teal, turtle, type Point } from '../../schema/book-distance-board.ts';
import { ArticleDrawing, Scale } from './book-distance-lesson.tsx';
import type { DistanceProps } from './book-distance-paper.tsx';

function Along({ a, b, gap, end }: { a: Point; b: Point; gap: number; end: number }) {
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI;
  return <>
    <Scale rule={ruler(a, gap, end, 'cm', angle)}/>
    <path d={'M' + a + 'L' + b} fill="none" stroke={teal} strokeWidth="6" strokeLinecap="round"/>
  </>;
}

export function Crossing() {
  const [side, set] = useState(-1);
  const parts = [turtle, ...ant.slice(1).map((b, i) => [ant[i], b])];
  return <>
    <div>点下方按钮，沿着图里的厘米尺量一量。再点一次收尺。</div>
    <svg viewBox="0 35 800 301" textAnchor="middle" className="bk-distance-map" aria-label="乌龟和蚂蚁的路线">
      <ArticleDrawing item={piece('乌龟', 29, 204, 122, 100)}/>
      <ArticleDrawing item={piece('小鱼', 630, 47, 110, 90)}/>
      <ArticleDrawing item={piece('蚂蚁', 20, 63, 75, 52)}/>
      <ArticleDrawing item={piece('苹果', 669, 172, 93, 99)}/>
      {parts.map(([a, b], i) => <path key={i} d={'M' + a + 'L' + b} fill="none" stroke={ink} strokeWidth="4"/>)}
      {side >= 0 && <Along a={parts[side][0]} b={parts[side][1]} gap={80} end={side ? 3 : 7}/>}
    </svg>
    <div className="bk-distance-options" data-paper-nav="">
      {['乌龟的路', '蚂蚁第1段', '蚂蚁第2段', '蚂蚁第3段'].map((name, i) =>
        <button type="button" key={name} data-measure={i} aria-pressed={side === i}
          onClick={() => set(side === i ? -1 : i)}>{name}</button>)}
    </div>
  </>;
}

function Shape({ field, square }: Pick<DistanceProps, 'field'> & { square: boolean }) {
  const [side, set] = useState(-1);
  const corners = rectangle(square);
  const ends = [[0, 1], [3, 2], [0, 3], [1, 2]];
  const name = square ? '正方形' : '长方形';
  return <div className="bk-distance-shape">
    <div>{name}</div>
    <svg viewBox="90 14 640 390" textAnchor="middle" aria-label={name}>
      <path d={'M' + corners.join('L') + 'Z'} stroke={ink} strokeWidth="5" fill="#fcf7e3"/>
      {side >= 0 && <Along a={corners[ends[side][0]]} b={corners[ends[side][1]]} gap={98} end={side < 2 ? 4 : 3}/>}
    </svg>
    {['上边', '下边', '左边', '右边'].map((label, i) => <div key={label} className="bk-distance-fill">
      <button type="button" data-measure={i} aria-pressed={side === i}
        onClick={() => set(side === i ? -1 : i)}>{label}</button>
      {square ? field(2, i) : field(Math.floor(i / 2), i % 2)}厘米
    </div>)}
  </div>;
}

export function Rectangles({ field }: Pick<DistanceProps, 'field'>) {
  return <>
    <div>点一条边的名字，用图里的厘米尺量一量。你发现了什么？</div>
    <div className="bk-distance-shapes">
      <Shape field={field} square={false}/><Shape field={field} square/>
    </div>
  </>;
}
