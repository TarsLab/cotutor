/**
 * 乘法口诀题的表格、数轴和上下两行预览。作答时只有当前行挂作答格。
 * 合交时共用一幅题图和数轴，只排这次交的行，避免把邻行预览和未交笔迹带给老师。
 */
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import { blankPreview } from './blank-box.ts';
import { WRITE_INK, WRITE_WIDTH } from './cell-pad.tsx';
import { logicalCells, type MultiplesPlan } from '../../schema/book-activity.ts';
import { num } from '../../schema/book-lesson-story.ts';
import './book-multiples-paper.css';

type Field = (index: number) => React.ReactNode;

function Axis({ factor, n, total }: { factor: number; n?: number; total: Field }) {
  const step = 600 / factor;
  return <div className="bk-times-axis">
    <svg viewBox="0 0 640 42" aria-hidden="true">
      <path d="M8 36H632l-8 -4m8 4l-8 4" fill="none" stroke="#355a62" strokeWidth="1.5"/>
      {n === undefined && Array.from({ length: factor + 1 }, (_, i) =>
        <path key={i} d={`M${20 + step * i} 33v7`} stroke="#355a62" strokeWidth="1.5"/>)}
      {Array.from({ length: factor }, (_, i) => {
        const x = 20 + step * i;
        return <path key={i} d={`M${x} 36 Q${x + step / 2} -17 ${x + step} 36l-6 -5m6 5l1 -8`}
          stroke={i + 1 === n ? '#087b7a' : '#8cb9ce'} strokeWidth={i + 1 === n ? 3 : 1.4} fill="none"/>;
      })}
    </svg>
    <div>{Array.from({ length: factor + 1 }, (_, i) =>
      <span key={i} data-current={i === n}>{i < 2 ? i * factor : total(i)}</span>)}</div>
  </div>;
}

export function MultiplesPaper({ plan, group, field, illustration, paperCell, at, onFlip, disabled, printGroups, printField }: {
  paperCell(id: string): SceneCell | undefined; at(id: string): BookInk['ink'];
  plan: MultiplesPlan; group: number; field: Field; illustration(): React.ReactNode;
  onFlip(group: number, cell?: string): void; disabled: boolean;
  printGroups?: number[]; printField?(group: number, index: number): React.ReactNode;
}) {
  const { motif, factor: k } = plan;
  if (motif === 'recall') return <div className="bk-times-recall">
    {plan.gaps!.map((gap, i) => {
      const [before, after] = gap.split('_');
      return <div key={i}>{before}（<span data-suffix={!!before}>{field(i)}</span>）{after}</div>;
    })}
  </div>;
  const puzzle = motif === 'tangram', plum = motif === 'plum';
  const n = group + 2;
  const count = (i: number) => i + (puzzle ? ' 个' : ' 朵');
  const label = (i: number) => count(i) + (puzzle ? '拼图' : plum ? '梅花' : '花');
  function preview(key: string, long: boolean, past = false) {
    const id = plan.page + '.' + key;
    const strokes = at(id);
    const cell = strokes.length && paperCell(id);
    if (!cell) return null;
    const { viewBox, unit } = blankPreview(cell.box, long ? 'long' : 'wide', strokes);
    return <svg className={past ? 'bk-times-past' : undefined} viewBox={viewBox} aria-hidden="true">
      {strokes.map((line, j) => <path key={j} d={'M' + line.join('L') + (line.length === 1 ? 'l.1 0' : '')}
        fill="none" stroke={WRITE_INK} strokeWidth={unit * WRITE_WIDTH} strokeLinecap="round" strokeLinejoin="round"/>)}
    </svg>;
  }
  function total(i: number) {
    // 数轴的第二个数是印好的，点它仍可回到第二行，不能选成作答格。
    const key = puzzle || i > 2 ? plan.groups[i - 2][0] : undefined;
    if (printGroups) {
      if (!key) return i * k;
      return printGroups.includes(i - 2) ? printField!(i - 2, 0) : null;
    }
    if (i === n) return key ? field(0) : i * k;
    const value = key ? preview(key, false, i < n) : i * k;
    return <span className="bk-times-stop" data-paper-nav={i > n ? '' : undefined}>
      {value}
      <button type="button" className="bk-times-jump" data-paper-nav="" data-group={i - 2} data-empty={!value}
        aria-label={label(i) + (puzzle ? '的拼板块数' : '的数轴落点')} disabled={disabled}
        onClick={() => onFlip(i - 2, key && plan.page + '.' + key)}/>
    </span>;
  }
  function row(i: number, fill?: Field) {
    if (i > k) return <div aria-hidden="true"/>;
    if (i === 1) return <div className="bk-times-example">
      <span>{count(1)}</span><span>{k} × 1 = {k}</span><span>1 × {k} = {k}</span><span>一{num(k)}得{num(k)}</span>
    </div>;
    const cells = logicalCells(plan, plan.groups[i - 2]);
    const whole = motif === 'petals' && i > 2;
    const start = puzzle || i > 2 ? 1 : 0;
    const leftResult = start + Number(plum), right = leftResult + 1;
    const fillRight = plum || i > 2;
    const slot = fill ?? ((index: number) =>
      <span className="bk-times-sample">{preview(cells[index], whole || index === cells.length - 1)}</span>);
    const gap = (index: number) => <span className="bk-times-digit">{slot(index)}</span>;
    const parts = <>
      <span className="bk-times-count">{count(i)}</span>
      <div data-line={whole}>{whole ? slot(start) : <>{k} × {plum ? gap(start) : i} = {slot(leftResult)}</>}</div>
      <div data-line={whole}>{i < k && (whole ? slot(start + 1)
        : <>{fillRight ? gap(right) : i} × {k} = {slot(right + Number(fillRight))}</>)}</div>
      <div className="bk-times-word" data-line={whole}>{!whole && num(i) + num(k)}（{slot(cells.length - 1)}）</div>
    </>;
    if (fill) return <div key={i} className="bk-times-row">{parts}</div>;
    return <div className="bk-times-preview" data-paper-nav="" data-before={i < n}>
      {parts}
      <button type="button" className="bk-times-peek" data-group={i - 2}
        aria-label={'翻到' + label(i)} disabled={disabled} onClick={() => onFlip(i - 2)}/>
    </div>;
  }
  return <div className="bk-times">
    <div className="bk-times-source">
      {illustration()}
      {puzzle ? <div className="bk-times-table">
        <span>拼图个数</span>{plan.groups.map((_, i) => <span key={i}>{i + 1}</span>)}<span>{k}</span>
        <span>拼板块数</span><span>{k}</span>{plan.groups.map((_, i) => <span key={i}>{total(i + 2)}</span>)}
      </div> : <div className="bk-times-jumps">
        {plum && !printGroups && <span>染完第 {n} 朵梅花</span>}
        <Axis factor={k} n={printGroups ? undefined : n} total={total}/>
      </div>}
    </div>
    <div className="bk-times-rows">{printGroups
      ? printGroups.map(g => row(g + 2, index => printField!(g, index)))
      : <>{row(n - 1)}{row(n, field)}{row(n + 1)}</>}</div>
  </div>;
}
