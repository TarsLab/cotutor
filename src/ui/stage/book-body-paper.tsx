/**
 * 身体尺答卷。三张原书照片和图名都是连线端点。头长图借用跟学里没有批注的人物，
 * 不把原书图下的五个数印在答卷上。手写格始终在对应人物的正下方。
 */
import { headX } from '../../schema/book-body-points.ts';
import type { DistanceMaterial } from '../../schema/book-distance-source.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import { HeadChart } from './book-body-picture.tsx';
import type { DistanceProps } from './book-distance-paper.tsx';
import { type LotusLayout, usePaperPairs } from './lesson-paper-tools.tsx';
import './book-body-paper.css';

const columns = 3;
const layout: Pick<LotusLayout, 'hit' | 'point'> = {
  hit(x, y) {
    if (y > .58 && y < .77) return;
    const col = Math.max(0, Math.min(columns - 1, Math.floor(x * columns)));
    return y < .6 ? col : columns + col;
  },
  point(i) {
    return [(i % columns + .5) * 1000 / columns, i < columns ? 530 : 820];
  },
};

export function BodyMatches({ ids, active, correction, pencil, edit, disabled, select, at, save, illustrate,
  m: { sources: fitObjects, targets: fitTargets } }: DistanceProps & { m: DistanceMaterial['fit'] }) {
  const target = (i: number) => {
    const n = decodeMatch(at(ids[i]), fitTargets.length);
    if (n >= 0) return n;
  };
  const pairs = usePaperPairs({ blocked: disabled, pencil, ids, edit, layout, target,
    save(i, n) {
      save(ids[i], n === undefined ? [] : encodeMatch(n, fitTargets.length));
      select(ids[i]);
    },
  });
  return <div className="bk-body-matches" data-paper-ink="" {...pairs.handlers}>
    {illustrate(0)}
    {fitObjects.map((name, i) => {
      const to = target(i), [x, y] = layout.point(i);
      return <button key={ids[i]} type="button" className="bk-body-source" data-cell={ids[i]}
        data-option={i} data-to={to} data-focus={ids[i] === correction} aria-current={ids[i] === active}
        aria-label={name + (to === undefined ? '' : '，已连到' + fitTargets[to])}
        disabled={disabled} style={{ left: x / 10 + '%', height: y / 10 + '%' }} {...pairs.button(i)}>
        {name}
      </button>;
    })}
    {fitTargets.map((name, i) => {
      const n = columns + i, [x, y] = layout.point(n);
      return <button key={name} type="button" className="bk-body-target" data-option={i} disabled={disabled}
        style={{ left: x / 10 + '%', top: y / 10 + '%' }} {...pairs.button(n)}>{name}</button>;
    })}
    {pairs.lines}
  </div>;
}

export function HeadLengths({ field, ids, heights }: Pick<DistanceProps, 'field' | 'ids'> & DistanceMaterial['heads']) {
  return <>
    <div>图中一格是一个头长。从左往右数一数，在每个人物下面写出头长的个数。</div>
    <div className="bk-body-heads">
      <svg viewBox="0 0 800 320" role="img" aria-label="五个人物的脚底都在同一条横线上"><HeadChart heights={heights}/></svg>
      {ids.map((id, i) => <div key={id} style={{ left: headX(i) / 8 + '%' }}>{field(0, i)}</div>)}
    </div>
  </>;
}
