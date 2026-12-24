/**
 * 平均分和除法配对的独立答卷。勾选看整题有没有选中项，连线逐行保存。
 * 端点、命中区域和笔迹共用两列的比例，旋转屏幕后仍能在原线位置擦除。
 */
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import type { TimesMaterial } from '../../schema/book-times-source.ts';
import { checkInk, readCheck } from '../../schema/book-sharing-tasks.ts';
import type { SharingData } from '../../schema/book-sharing-source.ts';
import { sharingBoard, type MatchMaterial } from '../../schema/book-sharing-material.ts';
import { SharingFruit, SharingPiece } from './book-sharing-piece.tsx';
import { type LotusLayout, type LotusProps, usePaperPairs } from './lesson-paper-tools.tsx';
import './book-sharing-choice.css';

export type ChoiceProps = Pick<LotusProps, 'ids' | 'pencil' | 'edit' | 'at'> & {
  active: string; correction?: string; disabled: boolean;
  save: LotusProps['onSave']; select(id: string): void;
};

function Piles({ candy, groups }: { candy: boolean; groups: number[] }) {
  const columns = candy ? 3 : 2;
  const rows = candy ? 1 : 2;
  return <svg viewBox={`0 0 ${columns * 128} ${rows * 116}`} aria-hidden="true">
    {groups.map((count, i) => {
      const x = groups.length < columns ? i + .5 : i % columns;
      const y = groups.length <= columns ? (rows - 1) / 2 : Math.floor(i / columns);
      return <g key={i} transform={`translate(${64 + x * 128} ${58 + y * 116})`}>
        <rect x="-59" y="-52" width="118" height="104" rx="34" fill="#fffefa" stroke="#9d87b8" strokeWidth="2"/>
        {Array.from({ length: count }, (_, j) => {
          const dx = count % 2 && j === count - 1 ? 0 : j % 2 ? 26 : -26;
          const dy = count <= 2 ? 0 : j < 2 ? -22 : 22;
          return <g key={j} transform={`translate(${dx} ${dy})`}>
            <SharingPiece item={candy ? '糖' : '黄瓜'} index={j}/>
          </g>;
        })}
      </g>;
    })}
  </svg>;
}

// 一组勾选同进同退。第一次点选后未选项也有记录，取消最后一个时整组回到未作答。
export function checkOptions({ ids, disabled, select, edit, save, at, pencil }: ChoiceProps) {
  const choices = ids.map(id => readCheck(at(id)));
  const change = (index: number) => {
    if (disabled || (pencil.erasing && !choices[index])) return;
    edit();
    const next = choices.map((value, i) => i === index ? !value : !!value);
    const empty = !next.some(Boolean);
    ids.forEach((id, i) => {
      if (choices[i] !== (empty ? undefined : next[i])) save(id, empty ? [] : checkInk(next[i]));
    });
    select(ids[index]);
  };
  return { choices, change };
}

function Checks(props: ChoiceProps & { candy: boolean; options: number[][] }) {
  const { candy, options, ids, active, correction, disabled } = props;
  const { choices, change } = checkOptions(props);
  return <div className="bk-sharing-checks" data-candy={candy}>
    {options.map((groups, i) =>
      <button key={ids[i]} type="button" className="bk-sharing-check" data-option={i} data-cell={ids[i]}
        disabled={disabled} data-focus={ids[i] === correction} aria-current={ids[i] === active}
        aria-label={'第 ' + (i + 1) + ' 种分法，每份分别是 ' + groups.join('、') + (candy ? ' 颗糖' : ' 根黄瓜')}
        aria-pressed={!!choices[i]} onClick={() => change(i)}>
        <Piles candy={candy} groups={groups}/>
        <span aria-hidden="true">(<svg viewBox="0 0 1000 1000">
          {choices[i] && <polyline points={checkInk(true)[0].join(' ')} fill="none" stroke="currentColor"
            strokeWidth="110" strokeLinecap="round" strokeLinejoin="round"/>}
        </svg>)</span>
      </button>)}
  </div>;
}

export function Matches({ material, houses, ids, active, correction, disabled, select, edit, save, at, pencil }: ChoiceProps & (
  { material: MatchMaterial; houses?: never } | { material?: never; houses: TimesMaterial['houses'] }
)) {
  const fruit = material && 'pineapples' in material;
  const { sources, targets } = houses ? { sources: houses.cards, targets: houses.labels } : sharingBoard(material);
  const left = fruit ? 46 : houses ? 42 : 35;
  const right = fruit ? 76 : houses ? 70 : 58;
  const layout: Pick<LotusLayout, 'hit' | 'point'> = {
    hit(x, y) {
      const row = (n: number) => Math.min(n - 1, Math.max(0, Math.floor(y * n)));
      if (x * 100 <= left + 5) return row(ids.length);
      if (x * 100 >= right - 5) return ids.length + row(targets.length);
    },
    point(i) {
      if (i < ids.length) return [left * 10, (i + .5) * 1000 / ids.length];
      return [right * 10, (i - ids.length + .5) * 1000 / targets.length];
    },
  };
  const target = (i: number) => {
    const n = decodeMatch(at(ids[i]), targets.length);
    if (n >= 0) return n;
  };
  const pairs = usePaperPairs({ blocked: disabled, pencil, ids, layout, edit, target,
    save(i, n) {
      save(ids[i], n === undefined ? [] : encodeMatch(n, targets.length));
      select(ids[i]);
    },
  });
  return <>
    {houses && <div>连到合适的乘法算式，没有合适的就选“不连”。</div>}
    {material && 'dogs' in material && <div>有 {material.total} 根骨头，{material.dogs} 只小狗吃了 {material.eaten} 根。</div>}
    <div className="bk-sharing-matches" data-fruit={fruit} data-paper-ink="" {...pairs.handlers}>
      <div style={{ width: left + '%' }}>
        {sources.map((label, i) => {
          const to = target(i);
          return <button type="button" key={ids[i]} className="bk-sharing-source" data-cell={ids[i]}
            data-focus={ids[i] === correction} aria-current={ids[i] === active} disabled={disabled}
            aria-label={label + (to === undefined ? '' : '，已连到' + targets[to])}
            data-option={i} data-to={to} {...pairs.button(i)}>
            {fruit ? <svg viewBox="0 0 344 128" aria-hidden="true"><SharingFruit row={i} material={material}/></svg> : label}
          </button>;
        })}
      </div>
      <div style={{ width: 100 - right + '%' }}>
        {targets.map((label, i) =>
          <button type="button" key={label} className="bk-sharing-target" disabled={disabled}
            data-option={i} {...pairs.button(ids.length + i)}>{label}</button>)}
      </div>
      {pairs.lines}
    </div>
  </>;
}

export function SharingChoice({ plan, ...props }: ChoiceProps & { plan: SharingData }) {
  if (plan.task === 'fairCandy' || plan.task === 'cucumbers')
    return <Checks candy={plan.task === 'fairCandy'} options={plan.material.options} {...props}/>;
  if (plan.task === 'fruit' || plan.task === 'bones')
    return <Matches key={String(props.pencil.erasing)} material={plan.material} {...props}/>;
  return null;
}
