/**
 * 口诀题的图、累计数和每行算式共用一张答卷。一个原书格只排一次，
 * 选中状态只改变颜色，翻看前后各行和截取整题给老师都不换掉原笔。
 */
import { logicalCells, type MultiplesPlan } from '../../schema/book-activity.ts';
import { num } from '../../schema/book-lesson-story.ts';
import './book-multiples-paper.css';

type Field = (group: number, index: number) => React.ReactNode;

function Axis({ factor, group, field }: { factor: number; group: number; field: Field }) {
  const step = 600 / factor;
  return <div className="bk-times-axis">
    <svg viewBox="0 0 640 42" aria-hidden="true">
      <path d="M8 36H632l-8 -4m8 4l-8 4" fill="none" stroke="#355a62" strokeWidth="1.5"/>
      {Array.from({ length: factor + 1 }, (_, i) =>
        <path key={i} d={`M${20 + step * i} 33v7`} stroke="#355a62" strokeWidth="1.5"/>)}
      {Array.from({ length: factor }, (_, i) => {
        const x = 20 + step * i;
        return <path key={i} d={`M${x} 36 Q${x + step / 2} -17 ${x + step} 36l-6 -5m6 5l1 -8`}
          data-current={group >= 0 && i === group + 1} stroke="#8cb9ce" strokeWidth="1.4" fill="none"/>;
      })}
    </svg>
    {/* 0 和前两跳的落点已印好。第三跳对应第二行作答。 */}
    <div>{Array.from({ length: factor + 1 }, (_, i) =>
      <span key={i}>{i < 3 ? i * factor : field(i - 2, 0)}</span>)}</div>
  </div>;
}

export function MultiplesPaper({ plan, group, field, illustration }: {
  plan: MultiplesPlan; group: number; field: Field; illustration(): React.ReactNode;
}) {
  const { motif, factor: k } = plan;
  if (motif === 'recall') return <div className="bk-times-recall">
    {plan.gaps!.map((gap, i) => {
      const [before, after] = gap.split('_');
      return <div key={i}>{before}（<span data-suffix={!!before}>{field(0, i)}</span>）{after}</div>;
    })}
  </div>;

  const puzzle = motif === 'tangram', plum = motif === 'plum';
  const count = (i: number) => i + ' ' + plan.material!.unit;
  return <div className="bk-times">
    <div className="bk-times-source">
      {illustration()}
      {puzzle ? <div className="bk-times-table" style={{ gridTemplateColumns: 'auto repeat(' + k + ',minmax(0,1fr))' }}>
        <span data-label>{plan.material!.table![0]}</span>{plan.groups.map((_, g) => <span key={g}>{g + 1}</span>)}<span>{k}</span>
        <span data-label>{plan.material!.table![1]}</span><span>{k}</span>{plan.groups.map((_, g) => <span key={g}>{field(g, 0)}</span>)}
      </div> : <Axis factor={k} group={group} field={field}/>}
    </div>
    <div className="bk-times-rows">
      <div className="bk-times-example">
        <span>{count(1)}</span><span>{k} × 1 = {k}</span><span>1 × {k} = {k}</span><span>一{num(k)}得{num(k)}</span>
      </div>
      {plan.groups.map((cells, g) => {
        const i = g + 2;
        // 表格或数轴占用本行的第一个格。花瓣题从三朵开始，整道算式占一格。
        const start = puzzle || g > 0 ? 1 : 0;
        const whole = motif === 'petals' && g > 0;
        const leftResult = start + Number(plum), right = leftResult + 1;
        const fillRight = plum || g > 0;
        const slot = (index: number) => field(g, index);
        const digit = (index: number) => <span className="bk-times-digit">{slot(index)}</span>;
        return <div key={g} className="bk-times-row" data-group={g} data-current={g === group}>
          <span className="bk-times-count">{count(i)}</span>
          <div data-line={whole}>{whole ? slot(start) : <>{k} × {plum ? digit(start) : i} = {slot(leftResult)}</>}</div>
          <div data-line={whole}>{i < k && (whole ? slot(right)
            : <>{fillRight ? digit(right) : i} × {k} = {slot(right + Number(fillRight))}</>)}</div>
          <div className="bk-times-word" data-line={whole}>
            {!whole && num(i) + num(k)}（{slot(logicalCells(plan, cells).length - 1)}）
          </div>
        </div>;
      })}
    </div>
  </div>;
}
