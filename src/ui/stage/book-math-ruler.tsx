/**
 * 读数和作图共用厘米尺。投影和原笔以毫米为单位。拖动时只更新预览，松手后才交出一整段线，
 * 小屏上可点两侧按钮逐格调整，换方向后按同一对刻度恢复。
 */
import { useRef, useState, type PointerEvent } from 'react';
import { capturePencil } from './pencil.tsx';
import { piece, ruler } from '../../schema/book-distance-board.ts';
import { rulerMM, rulerPoint, segmentEnds, segmentInk, type Ends, type RulerTool } from '../../schema/book-math-ruler.ts';
import type { BookInk } from '../../schema/index.ts';
import { ArticleDrawing, Scale } from './book-distance-lesson.tsx';

const ink = '#23485e', teal = '#027664', orange = '#c35c13';

function ObjectLine({ tool }: { tool: RulerTool }) {
  const { article, limit, start, size } = tool;
  const x = rulerPoint(limit, start), w = rulerPoint(limit, rulerMM(size)) - 70;
  if (article === '线段') return <path d={'M' + x + ' 135h' + w} stroke={ink} strokeWidth="4"/>;
  if (article === '钉子') return <path transform={'translate(' + x + ' 107) scale(' + w/400 + ' 1)'}
    d="M0 0v52l21-14h345l34-12-34-12H21Z"
    fill="#a5b0b8" stroke={ink} strokeWidth="2"/>;
  const h = article === '书厚' ? 72 : article === '橡皮' ? 83 : 43;
  return <ArticleDrawing item={piece(article, x, 146 - h, w, h)}/>;
}

function Strip({ limit, y }: { limit: number; y: number }) {
  return <g textAnchor="middle">
    <Scale rule={ruler([70,y],660/limit,limit)}/>
    <text x="701" y={y-11} fill={ink} fontSize="20">厘米</text>
  </g>;
}

function End({ x, color }: { x: number; color: string }) {
  return <g fill={color}>
    <path d={'M' + x + ' 95V174'} stroke={color} strokeWidth="2.5" strokeDasharray="5 3"/>
    <path d={'M' + x + ' 110l-11-17h22Z'} fill={color}/>
    <circle cx={x} cy="135" r="6.5"/>
  </g>;
}

export function RulerPicture({ tool, step, fraction }: { tool: RulerTool; step: number; fraction: number }) {
  const { limit, start, size } = tool, draw = typeof size === 'string';
  const x = rulerPoint(limit,start), end = rulerPoint(limit,start+rulerMM(size));
  const t = step > 1 ? 1 : step === 1 ? fraction : 0;
  const y = draw || step ? 174 : 253 - fraction * 79;
  const q = Math.round(rulerMM(size) * t), tail = rulerPoint(limit,start+q);
  return <g fill={ink}>
    {step > 0 && <text x="400" y="44" fontSize="31">
      {step > 2 ? '相隔 ' + rulerMM(size) + ' 个小格' : start ? '想想两端相差几个小格' : '每个小格长 1 毫米'}
    </text>}
    {!draw && <ObjectLine tool={tool}/>}
    <Strip limit={limit} y={y}/>
    {step > 0 && <End x={x} color={teal}/>}
    {step > 0 && <path d={'M'+x+' 135H'+tail} stroke={teal} strokeWidth="5"/>}
    {step > 0 && <path d={'M'+x+' 174H'+tail} stroke={orange} strokeWidth="5"/>}
    {step > 1 && <End x={end} color={orange}/>}
    {step > 2 && <text x="400" y="309" fill={teal} fontSize="31">
      {start ? (start+rulerMM(size)) + ' − ' + start + ' ＝ ' : ''}{rulerMM(size)} 毫米
    </text>}
  </g>;
}

type Ink = BookInk['ink'];
type PaperProps = { id: string; tool: RulerTool | {kind:'empty';limit:number}; ink: Ink; disabled: boolean; onChange(ink: Ink): void };
type Pointer = PointerEvent<SVGSVGElement>;
export function RulerPaper({ tool, id, ink, disabled, onChange }: PaperProps) {
  const { limit } = tool, draw = tool.kind==='empty'||typeof tool.size === 'string', max = limit * 10;
  const point = (k: number) => rulerPoint(limit,k);
  const saved = segmentEnds(limit,ink);
  const [line, preview] = useState<Ends>();
  const [reading, guide] = useState<number>();
  const [active, select] = useState<0|1>(1);
  const finger = useRef<{ id: number; from: number; moved: boolean } | undefined>(undefined);
  const cancelledTap = useRef<number | undefined>(undefined);
  const clamp = (k: number) => Math.max(0, Math.min(max,k));
  const index = (e: Pick<Pointer,'currentTarget'|'clientX'|'clientY'>) => {
    const m = e.currentTarget.getScreenCTM()!;
    const x = new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()).x;
    return clamp(Math.round((x-70)*max/660));
  };
  const ends: Ends = line ?? saved ?? [0,0];
  const adjust = (k: number): Ends => active ? [ends[0],k] : [k,ends[1]];
  const save = (pair: Ends) => {
    if (pair[0] !== pair[1]) onChange(segmentInk(pair));
  };
  function move(e: Pointer, finish: boolean) {
    const p = finger.current;
    if (p?.id !== e.pointerId || disabled) return;
    const k = index(e);
    if (finish) finger.current = undefined;
    if (!draw) { guide(k); return; }
    if (k !== p.from) p.moved = true;
    const value: Ends = p.moved ? [p.from,k] : adjust(k);
    if (!finish) preview(value);
    else {
      preview(undefined);
      if (p.moved) select(1);
      save(value);
    }
  }
  function cancel() { finger.current = undefined; preview(undefined); }
  // 2026-12-27 WebKit 触屏模拟的短点会先取消指针，再送出 click。只接同一格的短点，不提交被中断的拖动。
  function interrupt(e: Pointer) {
    const p = finger.current;
    if (p?.id !== e.pointerId) return;
    if (!p.moved && e.pointerType === 'touch') cancelledTap.current = p.from;
    cancel();
  }
  const left = point(ends[0]), right = point(ends[1]);
  const at = draw ? ends[active] : reading ?? 0;
  const nudge = (amount: number) => draw ? save(adjust(clamp(at+amount))) : guide(clamp(at+amount));
  return <div className="bk-ruler-paper">
    <svg viewBox="0 52 800 214" data-paper-cell={draw ? id : undefined}
      aria-label={draw ? '在图尺上画一条线段' : '点尺子，移动辅助线'} role="img"
      onPointerDown={e => {
        if (disabled || finger.current || e.button !== 0) return;
        e.stopPropagation(); cancelledTap.current = undefined; capturePencil(e);
        finger.current = { id:e.pointerId, from:index(e), moved:false };
        move(e,false);
      }} onPointerMove={e => move(e,false)} onPointerUp={e => move(e,true)}
      onPointerCancel={interrupt} onLostPointerCapture={interrupt}
      onClick={e => {
        const k = cancelledTap.current;
        cancelledTap.current = undefined;
        if (disabled || k === undefined || index(e) !== k) return;
        if (draw) save(adjust(k)); else guide(k);
      }}>
      <Strip limit={limit} y={174}/>
      {draw ? <>
        <path d={'M'+left+' 135H'+right} stroke="#175ca0" strokeWidth="5"/>
        <End x={left} color={teal}/>
        {ends[0] !== ends[1] && <End x={right} color={orange}/>}
      </> : <>
        <ObjectLine tool={tool}/>
        {reading != null && <End x={point(reading)} color={orange}/>}
      </>}
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      {draw ? <>
        <span>沿尺拖画，或点刻度</span>
        <button type="button" disabled={disabled} aria-pressed={active === 0} onClick={() => select(0)}>起点</button>
        <button type="button" disabled={disabled} aria-pressed={active === 1} onClick={() => select(1)}>终点</button>
      </> : <span>点尺子移辅助线</span>}
      <button type="button" disabled={disabled || at === 0} onClick={() => nudge(-1)}>左一格</button>
      <button type="button" disabled={disabled || at === max} onClick={() => nudge(1)}>右一格</button>
      <button type="button" disabled={disabled} onClick={() => { cancel(); select(1); if (draw) onChange([]); else guide(undefined); }}>重来</button>
    </div>
  </div>;
}
