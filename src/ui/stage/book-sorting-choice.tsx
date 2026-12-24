/**
 * 分类题的手指操作。树叶从下向上涂，纽扣既可以拖放也可以依次点起点和格子。
 * 选纽扣和圈车共用整组勾选。车辆总数另存手写原笔，改圈时不清掉它。
 */
import { useRef } from 'react';
import { decodeMatch, encodeMatch } from '../../schema/book-practice.ts';
import { buttons, buttonKinds, buttonBoxes, pairRows, leafNames, vehicles, type SortButton } from '../../schema/book-sorting-material.ts';
import { checkOptions } from './book-sharing-choice.tsx';
import type { SortingProps } from './book-sorting-paper.tsx';
import { ButtonPiece, LeafPiece, VehiclePiece } from './book-sorting-piece.tsx';
import { capturePencil, usePencilCancel } from './pencil.tsx';

export function Leaves({ groups, field, illustrate, correction, at, disabled, edit, save, select, pencil }: SortingProps) {
  const height = 6;
  return <>
    {illustrate(0)}
    <div>按形状分。点每列要涂到的圈，从下面涂起，再填片数。</div>
    <div className="bk-sort-leaves">
      {leafNames.map((name, g) => {
        const id = groups[g][1], last = decodeMatch(at(id), height);
        return <div className="bk-sort-column" key={id} data-cell={id} data-focus={id === correction}>
          {Array.from({ length: height }, (_, i) => {
            const n = height - i - 1;
            return <button type="button" key={n} disabled={disabled} data-level={n + 1}
              aria-pressed={n <= last} aria-label={name + '，从下往上第' + (n + 1) + '个圈'} onClick={() => {
                edit();
                save(id, pencil.erasing || n === last ? [] : encodeMatch(n, height));
                select(id);
              }}>
              <svg viewBox="0 0 32 32" aria-hidden="true">
                <rect x="3" y="3" width="26" height="26" rx="13" stroke="#de7949" strokeWidth="1.5"
                  fill={n <= last ? '#ffad70' : '#fff'}/>
              </svg>
            </button>;
          })}
          <svg viewBox="-32 -30 64 60" aria-label={name}><LeafPiece index={g}/></svg>
          <div>{field(g, 0)}片</div>
        </div>;
      })}
    </div>
  </>;
}

export function Vehicles(props: SortingProps) {
  const { ids, field, correction, disabled } = props, options = ids.slice(1);
  const { choices, change } = checkOptions({ ...props, ids: options });
  return <>
    <div className="bk-sort-vehicles">
      {vehicles.map((name, i) => <button key={name} type="button" disabled={disabled} aria-label={name}
        data-cell={options[i]} data-focus={options[i] === correction} aria-pressed={!!choices[i]} onClick={() => change(i)}>
        <svg viewBox="-39 -30 78 60" aria-hidden="true">
          <VehiclePiece index={i}/>
          {choices[i] && <path d="M6 -25 C-30 -32 -46 1 -25 17 C-6 32 32 24 34 1 Q35 -21 0 -24"
            stroke="#cc563c" strokeWidth="2" fill="none"/>}
        </svg>
      </button>)}
    </div>
    <div className="bk-sort-total">共有{field(0, 0)}辆车。</div>
  </>;
}

const describe = ({ color, shape, holes }: SortButton) => color + '色' + shape + '形' + holes + '孔纽扣';
function Piece({ button }: { button: SortButton }) {
  return <svg viewBox="-30 -30 60 60" aria-hidden="true"><ButtonPiece button={button}/></svg>;
}

export function Pairs(props: SortingProps) {
  const { choices, change } = checkOptions(props);
  const { ids, disabled, correction } = props;
  return <>
    <div>要用 2 粒相同的扣子。点选够用的格子，再点一次取消。</div>
    <div className="bk-sort-pairs">
      {pairRows.map((row, i) => <button key={ids[i]} type="button" disabled={disabled} aria-label={describe(buttonKinds[i])}
        aria-pressed={!!choices[i]} data-focus={ids[i] === correction} data-cell={ids[i]} onClick={() => change(i)}>
        <span aria-hidden="true">{choices[i] ? '✓' : ''}</span>
        {row.map(j => <Piece key={j} button={buttons[j]}/>)}
      </button>)}
    </div>
  </>;
}

// 编号沿用四个目标的列序。分类盒本身按原书摆成两行，上红下蓝，左方右圆。
const pockets = buttonBoxes.map(label => label + '扣');
const rows = [0, 5, 11, 14];
export function ButtonBox({ ids, active, correction, at, disabled, edit, save, select, pencil }: SortingProps) {
  const placed = ids.map(id => decodeMatch(at(id), pockets.length));
  const drag = useRef<{ pointer: number; surface: HTMLButtonElement; x: number; y: number }>();
  const release = () => {
    const d = drag.current;
    if (!d) return;
    d.surface.style.removeProperty('transform');
    delete d.surface.dataset.moving;
    drag.current = undefined;
  };
  usePencilCancel(drag, release);
  const assign = (i: number, dest: number) => {
    if (disabled || i < 0 || (pencil.erasing && dest >= 0)) return;
    edit();
    save(ids[i], dest < 0 ? [] : encodeMatch(dest, pockets.length));
    const next = placed.findIndex((n, j) => j !== i && n < 0);
    select(ids[dest >= 0 && next >= 0 ? next : i]);
  };
  const pick = (i: number) => {
    if (placed[i] >= 0) assign(i, -1);
    else if (!pencil.erasing) select(ids[i]);
  };
  const piece = (i: number) => {
    const id = ids[i], dest = placed[i];
    return <button key={id} type="button" disabled={disabled} className="bk-sort-button" data-cell={id}
      data-focus={id === correction} data-to={dest >= 0 ? dest : undefined} aria-pressed={id === active}
      aria-label={describe(buttons[i]) + (dest < 0 ? '' : '，已放入' + pockets[dest])}
      onClick={e => { if (!e.detail) pick(i); }}
      onPointerDown={e => {
        if (drag.current || e.button !== 0) return;
        capturePencil(e);
        drag.current = { surface: e.currentTarget, pointer: e.pointerId, x: e.clientX, y: e.clientY };
      }}
      onPointerMove={e => {
        const d = drag.current;
        if (d?.pointer !== e.pointerId || pencil.erasing) return;
        d.surface.dataset.moving = '';
        d.surface.style.transform = 'translate(' + (e.clientX - d.x) + 'px,' + (e.clientY - d.y) + 'px)';
      }}
      onPointerUp={e => {
        const d = drag.current;
        if (d?.pointer !== e.pointerId) return;
        release();
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.bk-sort-pocket');
        if (target) assign(i, Number(target.dataset.option));
        else if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 12) pick(i);
      }}
      onLostPointerCapture={release} onPointerCancel={release}>
      <Piece button={buttons[i]}/>
    </button>;
  };
  return <>
    <div>把纽扣拖到盒子里，或点一粒再点格子。点上方已放过的纽扣可以拿回。</div>
    <div className="bk-sort-buttons" data-paper-ink="">
      {rows.map((start, i) => <div key={start}>
        {buttons.slice(start, rows[i + 1]).map((_, j) => piece(start + j))}
      </div>)}
    </div>
    <div className="bk-sort-pockets">
      {[0, 2, 1, 3].map(n => <button key={n} type="button" className="bk-sort-pocket" data-option={n}
        disabled={disabled} onClick={() => assign(ids.indexOf(active), n)}>
        {pockets[n]}<span>{placed.map((to, i) => to === n && <Piece key={ids[i]} button={buttons[i]}/>)}</span>
      </button>)}
    </div>
  </>;
}
