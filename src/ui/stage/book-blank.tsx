/**
 * 数学原题里的空只负责选格和回显。整组共用一个落笔位置，孩子点另一空才换格。
 * 两处使用相同的等比视框，给老师的题图只取题面上的那一份。
 */
import type { SceneCell } from '../../chalk/index.ts';
import type { BookInk } from '../../schema/index.ts';
import type { BlankSize } from '../../schema/book-squares.ts';
import { WRITE_INK, WRITE_WIDTH } from './cell-pad.tsx';
import type { usePaperPen } from './paper-pen.ts';
import { blankBox } from './blank-box.ts';

interface Props {
  cell: SceneCell; label: string; size: BlankSize; strokes: BookInk['ink'];
}

function lines({ strokes }: Props, width: number) {
  return strokes.map((line, i) => <path key={i} d={'M' + line.join('L') + (line.length === 1 ? 'l.1 0' : '')}
    fill="none" stroke={WRITE_INK} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>);
}

export function BlankTarget(props: Props & { active: boolean; disabled: boolean; onPick(): void }) {
  const { cell, label, strokes, size, active, disabled, onPick } = props;
  const { viewBox, unit } = blankBox(cell.box, size, strokes);
  return <button type="button" className="bk-blank-target" aria-label={label} aria-pressed={active} disabled={disabled} onClick={onPick}>
    <svg className="bk-page-field" data-cell={cell.id} data-active={active} aria-hidden="true" viewBox={viewBox}>
      {lines(props, unit * WRITE_WIDTH)}
    </svg>
  </button>;
}

export function BlankZoom(props: Props & { input: ReturnType<typeof usePaperPen>; pending: boolean }) {
  const { cell, label, strokes, size, input: { down, move, end, pen, clear } } = props;
  const { frame, viewBox, unit, ratio } = blankBox(cell.box, size, strokes);
  // 移动中的第一笔已经在纸上回显，抬笔后再显示「擦掉」。
  const saved = pen.current?.id === cell.id ? pen.current.original : strokes;
  return <div className="bk-blank-desk">
    <div className="bk-blank-frame" style={{ '--ratio': ratio } as React.CSSProperties}>
      <div className="bk-blank-window"
        onPointerDown={e => down(e, cell.id, frame)} onPointerMove={move}
        onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
        <svg className="bk-blank-zoom" data-cell={cell.id} data-size={size} viewBox={viewBox}
          role="img" aria-label={label + '，放大书写格'}>
          {lines(props, unit * .024)}
        </svg>
        {!strokes.length && <svg className="bk-blank-pencil" viewBox="0 0 32 32" aria-hidden="true">
          <g transform="rotate(39 16 16)" strokeLinejoin="round" strokeWidth="1.3" stroke="#765433">
            <path d="M12 7h8v17l-4 6-4-6Z" fill="#f9c66e"/>
            <path d="M12 24l2-1 2 1 2-1 2 1-4 6Z" fill="#fbe0ba"/>
            <path d="M14.5 27.5h3L16 30Z" fill="#594434"/>
            <rect x="12" y="1" width="8" height="7" rx="2" fill="#ef9781"/>
            <path d="M12 6h8v3h-8Z" fill="#b6d8dc"/>
          </g>
        </svg>}
      </div>
      {saved.length > 0 && <button type="button" className="bk-blank-clear" disabled={props.pending}
        aria-label={'擦掉' + label} onClick={() => clear(cell.id)}>擦掉</button>}
    </div>
  </div>;
}
