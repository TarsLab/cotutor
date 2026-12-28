/**
 * 课本上两色圆的自拟条件。孩子选一支颜色笔再逐个涂，选择落在原图的记录区，
 * 允许两种颜色个数不同或暂时只涂一部分，计数只给提问用。
 */
import { useState } from 'react';
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import type { BookInk } from '../../schema/index.ts';
import { decodeOral, encodeOral } from '../../schema/book-squares.ts';
import type { ExplorePart } from '../../schema/book-explore-source.ts';
import { colorRow } from '../../schema/book-explore-work.ts';
import './book-explore-paint.css';

const colors = ['#fff', '#1f83d0', '#ef5148'];
const names = ['留白', '蓝色', '红色'];
type Paint = NonNullable<NonNullable<ExplorePart['work']>['paint']>;
type Ink = BookInk['ink'];

export function Coloring({ count, stored, save }: { count: number; stored: Ink; save(v: Ink): void }) {
  const [brush, choose] = useState(1);
  const row = colorRow(count, decodeOral(stored));
  const change = (i: number) => {
    const next = row.map((n, j) => j === i ? brush : n);
    save(next.some(Boolean) ? encodeOral(next.join('')) : []);
  };
  return <div className="bk-coloring">
    <div className="bk-color-pens">
      {names.map((name, i) => <button key={name} type="button" aria-pressed={brush === i}
        data-color={i} onClick={() => choose(i)}>
        <span style={{ background: colors[i] }}/>{name} {row.filter(n => n === i).length}
      </button>)}
    </div>
    <div className="bk-color-circles">
      {row.map((n, i) => <button type="button" key={i} aria-label={'第' + (i + 1) + '个圆，' + names[n]}
        data-color={n} onClick={() => change(i)}><span style={{ background: colors[n] }}/></button>)}
    </div>
  </div>;
}

export function PrintedColors({ area, paint, ink }: { area: BookGuideArea; paint: Paint; ink?: BookInk['cells'] }) {
  const region = (area.ownRegions ?? area.regions).find(r => r.id === paint.cell);
  if (!region) return null;
  const [first, last, y] = paint.centers;
  const row = colorRow(paint.count, decodeOral(ink?.[area.page + '.' + paint.cell]));
  const width = (last - first) / (row.length - 1);
  return <div aria-hidden="true" className="bk-printed-colors" data-paint={paint.cell}
    style={{ left: first - width / 2, top: area.top + area.sy * y - width / 2, width: row.length * width, height: width }}>
    {row.map((n, i) => <span key={i} data-color={n} style={{ width, color: n ? colors[n] : 'transparent' }}/>)}
  </div>;
}
