/**
 * 一次写原书的一行。配图和已经印好的第一行用于定位，数轴上的空不显示老师的示范。
 * 书上印了乘数的照原样补空，留给孩子列式的一整行共用一块放大格。
 */
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import { blankBox } from './blank-box.ts';
import { WRITE_INK, WRITE_WIDTH } from './cell-pad.tsx';
import { logicalCells, type MultiplesPlan } from '../../schema/book-activity.ts';
import { num } from '../../schema/book-lesson-story.ts';
import './book-multiples-paper.css';

type Field = (index: number) => React.ReactNode;

function Axis({ factor, n, total }: { factor: number; n: number; total: Field }) {
  const step = 600 / factor;
  return <div className="bk-times-axis">
    <svg viewBox="0 0 640 42" aria-hidden="true">
      <path d="M8 36H632l-8 -4m8 4l-8 4" fill="none" stroke="#355a62" strokeWidth="1.5"/>
      {Array.from({ length: factor }, (_, i) => {
        const x = 20 + step * i;
        return <path key={i} d={`M${x} 36 Q${x + step / 2} -17 ${x + step} 36l-6 -5m6 5l1 -8`}
          stroke={i === n - 1 ? '#087b7a' : '#8cb9ce'} strokeWidth={i === n - 1 ? 3 : 1.4} fill="none"/>;
      })}
    </svg>
    <div>{Array.from({ length: factor + 1 }, (_, i) =>
      <span key={i} data-current={i === n}>{i < 3 ? i * factor : total(i)}</span>)}</div>
  </div>;
}

export function MultiplesPaper({ plan, group, field, illustration, paperCell, at }: {
  paperCell(id: string): SceneCell | undefined; at(id: string): BookInk['ink'];
  plan: MultiplesPlan; group: number; field: Field; illustration(): React.ReactNode;
}) {
  const { motif, factor: k } = plan;
  if (motif === 'recall') return <div className="bk-times-recall">
    {plan.gaps!.map((gap, i) => {
      const [before, after] = gap.split('_');
      return <div key={i}>{before}（<span data-suffix={!!before}>{field(i)}</span>）{after}</div>;
    })}
  </div>;
  const puzzle = motif === 'tangram', plum = motif === 'plum';
  const n = group + 2, whole = motif === 'petals' && n > 2;
  // 不把示范或其他行当成待交的答案。前面写过的数只展示原笔，不挂 data-cell。
  function total(i: number) {
    if (i === n) return field(0);
    if (i > n) return null;
    const id = plan.page + '.' + plan.groups[i - 2][0];
    const strokes = at(id);
    const cell = strokes.length && paperCell(id);
    if (!cell) return null;
    const { viewBox, unit } = blankBox(cell.box, 'wide', strokes);
    return <svg className="bk-times-past" viewBox={viewBox} aria-label="之前写的数">
      {strokes.map((line, j) => <path key={j} d={'M' + line.join('L') + (line.length === 1 ? 'l.1 0' : '')}
        fill="none" stroke={WRITE_INK} strokeWidth={unit * WRITE_WIDTH} strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>;
  }
  const start = puzzle || n > 2 ? 1 : 0;
  const last = logicalCells(plan, plan.groups[group]).length - 1;
  const leftResult = start + Number(plum);
  const right = leftResult + 1;
  const fillRight = plum || n > 2;
  const gap = (i: number) => <span className="bk-times-digit">{field(i)}</span>;
  return <div className="bk-times">
    <div className="bk-times-source">
      {illustration()}
      {puzzle ? <div className="bk-times-table">
        <span>拼图个数</span>{plan.groups.map((_, i) => <span key={i}>{i + 1}</span>)}<span>{k}</span>
        <span>拼板块数</span><span>{k}</span>{plan.groups.map((_, i) => <span key={i}>{total(i + 2)}</span>)}
      </div> : <div className="bk-times-jumps">
        <span>{plum ? '染完第 ' + n + ' 朵梅花' : n + ' 朵花'}</span>
        <Axis factor={k} n={n} total={total}/>
      </div>}
    </div>
    <div className="bk-times-row">
      <div><small>{k} × 1 = {k}</small>
        <div data-line={whole}>{whole ? field(start) : <>{k} × {plum ? gap(start) : n} = {field(leftResult)}</>}</div>
      </div>
      {n < k && <div><small>1 × {k} = {k}</small>
        <div data-line={whole}>{whole ? field(start + 1) : <>{fillRight ? gap(right) : n} × {k} = {field(right + Number(fillRight))}</>}</div>
      </div>}
      <div><small>一{num(k)}得{num(k)}</small>
        <div>{!whole && num(n) + num(k)}（{field(last)}）</div>
      </div>
    </div>
  </div>;
}
