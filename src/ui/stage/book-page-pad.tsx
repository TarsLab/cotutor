/**
 * 二上第 76 页按原题呈现一排口算、一栏等式、一行数列或三幅方格。
 * 题图按讲解前的排法绘制，图上的自由圈画和括号里的手写答案分开保存。
 */
import type { PageGuidePlan } from '../../schema/book-page-steps.ts';
import type { BookInk } from '../../schema/index.ts';
import { legacyGrid } from '../../schema/book-grid-legacy.ts';
import { PAGE_FACTS, SQUARES_MARKS } from '../../schema/book-squares.ts';
import type { usePaperPen } from './paper-pen.ts';
import './book-page-pad.css';

type Field = (i: number) => React.ReactNode;
const figures = (['rows', 'slide', 'stair'] as const).map(mode => legacyGrid(mode).rows);
const labels = ['左图', '中图', '右图'];

export function GridFigures({ input: { down, move, end }, at, field }: {
  input: ReturnType<typeof usePaperPen>; at(id: string): BookInk['ink']; field: Field;
}) {
  return <div className="bk-grid-columns">
    {figures.map((rows, i) => {
      const id = SQUARES_MARKS[i];
      const cols = Math.max(...rows.map(([x, count]) => x + count));
      return <div key={id}>
        <svg className="bk-grid-marks" data-cell={id} viewBox={'0 0 ' + cols * 100 + ' ' + rows.length * 100}
          style={{ width: 'min(' + cols * 9.5 + '%, ' + cols * 4.2 + 'vh)' }}
          role="img" aria-label={'在' + labels[i] + '上做记号'} onPointerDown={e => down(e, id)} onPointerMove={move}
          onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
          {rows.map(([x, count], row) => Array.from({ length: count }, (_, col) => <rect key={row + '-' + col}
            x={(x + col) * 100} y={row * 100} width={100} height={100} fill="#ade8f1" stroke="#324f54" strokeWidth={5}/>))}
          {at(id).map((line, n) => <path key={n} d={'M' + line.join('L')} fill="none"
            stroke="#b74c1e" strokeWidth={12} strokeLinecap="round" strokeLinejoin="round"/>)}
        </svg>
        <div className="bk-grid-answers">（{field(i)}）个</div>
      </div>;
    })}
  </div>;
}

export function PageExercises({ kind, group, ids, field }: {
  kind: Exclude<PageGuidePlan['kind'], 'keys'>; group: number; ids: string[]; field: Field;
}) {
  const n = group + 6;
  if (kind === 'fact') return <div className="bk-lesson-facts">
    {ids.map((id, i) => <div key={id}>{PAGE_FACTS[group * 4 + i].join(' × ')} ={field(i)}</div>)}
  </div>;
  if (kind === 'group') return <div className="bk-page-equations">
    <div>{n} × {group === 2 ? field(0) : group === 1 ? 4 : 2} + {n}</div>
    <div>{n} × {group === 1 ? field(0) : group === 2 ? 8 : 4} − {n}</div>
    <div>{n} × {field(ids.length - 1)}</div>
  </div>;
  return <div className="bk-page-numbers"><span>{group ? '80，72，64，' : '7，14，21，'}</span>
    {ids.map((id, i) => <div key={id}>{field(i)}{i === ids.length - 1 ? '。' : '，'}</div>)}
  </div>;
}
