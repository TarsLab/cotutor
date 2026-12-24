/**
 * 乘法的三种操作答卷。连线共用除法题的触控端点，石头和圈点按格保存选择。
 * 过河只记每只动物踩了哪些石头，换个顺序仍是同一条路。
 */
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import type { TimesLessonPlan } from '../../schema/book-activity.ts';
import type { TimesMaterial } from '../../schema/book-times-source.ts';
import { Matches, type ChoiceProps } from './book-sharing-choice.tsx';
import './book-times-choice.css';

function River({ material, ids, active, correction, select, at, edit, pencil, save, disabled }: ChoiceProps & {
  material: TimesMaterial['river'];
}) {
  const { animals: riverAnimals, totals: riverTotals, stones: riverStones } = material;
  const steps = ids.length / riverAnimals.length;
  const selected = Math.max(0, Math.floor(ids.indexOf(active) / steps));
  const stones = ids.map(id => decodeMatch(at(id), riverStones.length));
  const step = (stone: number) => {
    const old = stones.indexOf(stone);
    if (old >= 0) {
      edit();
      save(ids[old], []);
    } else if (!pencil.erasing) {
      const slot = stones.findIndex((s, i) => s < 0 && Math.floor(i / steps) === selected);
      if (slot < 0) return;
      edit();
      save(ids[slot], encodeMatch(stone, riverStones.length));
    }
  };
  return <div className="bk-river">
    <div>选一只小动物，帮它找到三块石头。再点一下可以拿掉。</div>
    <div className="bk-river-bank">{riverAnimals.map((name, i) =>
      <button className="bk-river-animal" type="button" key={name} disabled={disabled}
        aria-pressed={selected === i} data-focus={ids.slice(i * steps, i * steps + steps).includes(correction ?? '')}
        onClick={() => select(ids[i * steps])}>{name} · {riverTotals[i]}
        <span>{ids.slice(i * steps, i * steps + steps).map((id, j) =>
          <span key={id} data-cell={id}>{stones[i * steps + j] < 0 ? '○' : '●'}</span>)}</span>
      </button>)}</div>
    <div className="bk-river-stream">{riverStones.map((label, i) => {
      const owner = Math.floor(stones.indexOf(i) / steps);
      return <button type="button" key={label} className="bk-river-stone" disabled={disabled}
        aria-pressed={owner >= 0} data-owner={owner} onClick={() => step(i)}>
        {label}<span>{riverAnimals[owner]}</span></button>;
    })}</div>
  </div>;
}

function Triples({ material, ids, correction, select, at, edit, pencil, save, disabled }: ChoiceProps & {
  material: TimesMaterial['triples'];
}) {
  const { each, dots: total } = material;
  return <>
    <div>从左边数，点每行要圈的最后一个点。</div>
    {ids.map((id, i) => {
      const end = decodeMatch(at(id), total);
      return <div key={id} className="bk-triple-row" style={{ gridTemplateColumns: `3.3em repeat(${total},minmax(0,1fr))` }} data-cell={id} data-focus={id === correction}>
        <span>{each} × {i + 1}</span>
        {Array.from({ length: total }, (_, j) => <button type="button" key={j} disabled={disabled}
          aria-label={'第' + (i + 1) + '行第' + (j + 1) + '个点'} aria-pressed={j <= end}
          data-last={j === end} onClick={() => {
            edit();
            select(id);
            save(id, pencil.erasing || end === j ? [] : encodeMatch(j, total));
          }}/>)}
      </div>;
    })}
  </>;
}

export function TimesChoice({ plan, ...props }: ChoiceProps & { plan: TimesLessonPlan }) {
  if (plan.task === 'houses') return <Matches key={String(props.pencil.erasing)} task="houses" houses={plan.material} {...props}/>;
  if (plan.task === 'river') return <River material={plan.material} {...props}/>;
  if (plan.task === 'triples') return <Triples material={plan.material} {...props}/>;
  return null;
}
