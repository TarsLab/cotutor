/**
 * 从校园略图摆地点，再在自己的图上点两条路线。摆放沿用格子与地名的互换规则。
 * 每个地名保存它的位置，路线另存途经的格子。改摆不替孩子改走法。
 */
import type { CampusMaterial } from '../../schema/book-campus-source.ts';
import { campusPosition } from '../../schema/book-campus-material.ts';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import type { RouteTool } from '../../schema/book-route.ts';
import { routeMove } from '../../schema/book-route-moves.ts';
import { CampusMap } from './book-campus-map.tsx';
import type { CampusProps } from './book-campus-paper.tsx';

const center = (i: number) => [50 + i % 3 * 100, 50 + Math.floor(i / 3) * 100];

function Arrows({ cells }: { cells: number[] }) {
  return <svg className="bk-campus-arrows" viewBox="0 0 300 300" preserveAspectRatio="none" aria-hidden="true">
    {cells.slice(1).map((cell, i) => {
      const [x, y] = center(cells[i]), [u, v] = center(cell);
      const angle = Math.atan2(v - y, u - x) * 180 / Math.PI;
      const end = Math.hypot(u - x, v - y) - 30;
      return <g key={i} transform={'translate(' + x + ' ' + y + ') rotate(' + angle + ')'} fill="#c46023">
        <path d={'M30 0 H' + end} stroke="#c46023" strokeWidth="4"/>
        <path d={'M' + end + ' 0l-12 -8v16Z'}/>
      </g>;
    })}
  </svg>;
}

export function CampusPlan({ material, active, groups, correction, at, disabled, edit, pencil, save, select }:
  CampusProps & { material: CampusMaterial['plan'] }) {
  const { sites, places } = material, count = sites.length;
  const tool: RouteTool = { mode: 'route', instruction: '先摆地点，再点路线。', map: { kind: 'plan', places } };
  const [labels, ...routes] = groups;
  const selected = labels.indexOf(active);
  const slot = (id: string) => decodeMatch(at(id), count);
  const assigned = labels.map(slot);
  // 共用教具用格子找地名，答卷按地名找格子。只有刚移动和刚被换走的地名会改笔。
  const board = sites.map((_, i) => assigned.indexOf(i));
  const place = (cell: number) => {
    const i = pencil.erasing ? board[cell] : selected;
    if (i < 0) {
      if (!pencil.erasing && board[cell] >= 0) select(labels[board[cell]]);
      return;
    }
    const next = routeMove(tool, board, [i, cell]);
    if (!next) return;
    edit();
    labels.forEach((id, j) => {
      const to = next.indexOf(j);
      if (to !== assigned[j]) save(id, to < 0 ? [] : encodeMatch(to, count));
    });
    const missing = labels.findIndex((_, j) => !next.includes(j));
    select(labels[missing < 0 ? i : missing]);
  };

  const grid = (choose: (i: number) => void, path?: number[]) =>
    <div className="bk-campus-grid">
      {board.map((label, i) => <button key={i} type="button" data-slot={i}
        aria-label={campusPosition(i) + (places[label] ?? '')} disabled={disabled || !!path && assigned.includes(-1)}
        aria-pressed={path ? path.includes(i) : label >= 0 && label === selected}
        onClick={() => choose(i)}>{places[label]}</button>)}
      {path && <Arrows cells={path}/>}
    </div>;

  return <>
    <div>对照校园图，点一个地名，再点右图上的格子。两张图都是上北下南。</div>
    <div className="bk-campus-places">
      {places.map((name, i) => <button type="button" key={name} disabled={disabled}
        data-cell={labels[i]} data-to={assigned[i]} data-focus={labels[i] === correction}
        aria-pressed={i === selected} onClick={() => select(labels[i])}>{name}</button>)}
    </div>
    <div className="bk-campus-boards">
      <svg className="bk-campus-map" viewBox="0 0 800 340" textAnchor="middle" aria-label="校园略图"><CampusMap sites={sites}/></svg>
      {grid(place)}
    </div>
    <div>摆好五个地点后，从{places[0]}出发，按顺序点沿途的格子。</div>
    <div className="bk-campus-routes">
      {routes.map((ids, r) => {
        const route = material.routes[r], cells = ids.map(slot);
        const steps = cells.indexOf(-1) < 0 ? cells : cells.slice(0, cells.indexOf(-1));
        const path = assigned[0] < 0 ? [] : [assigned[0], ...steps];
        const back = () => {
          const id = ids[steps.length - 1];
          if (!id) return;
          edit();
          save(id, []);
          select(id);
        };
        const walk = (i: number) => {
          if (pencil.erasing) return back();
          const id = ids[steps.length];
          if (!id || !routeMove(tool, [...board, ...path], [i])) return;
          edit();
          save(id, encodeMatch(i, count));
          select(id);
        };
        return <div key={ids[0]} className="bk-campus-route" data-route={r}>
          <div>经{route.slice(0, -1).join('和')}去{route.at(-1)}</div>
          {grid(walk, path)}
          <div className="bk-campus-stops">
            <span>{places[0]}</span>
            {ids.map((id, i) => <span key={id} data-cell={id} data-to={cells[i]} data-focus={id === correction}>
              → {cells[i] < 0 ? '　' : places[board[cells[i]]] ?? '空格'}</span>)}
          </div>
          <button className="bk-campus-back" type="button" disabled={disabled || !steps.length} onClick={back}>退一步</button>
        </div>;
      })}
    </div>
  </>;
}
