/**
 * 数线示范只展开两个相邻大刻度间的十小格，手势经过的间隔逐个着色。
 * 自己拖时按一小格吸附，近似数的原点保留在格内，不提前取整。
 */
import type { PlayMode } from './book-explore-material.tsx';
import { useRef, useState } from 'react';
import { axisFacts, axisTick, axisX, type AxisTool } from '../../schema/book-explore-axis.ts';
import { sea, ink, clay, mist, sand, steps, mix, at, progress } from './book-explore-shapes.ts';

function Line({ tool, walked, pin, from }: {
  tool: AxisTool; walked: number; pin?: number; from: number;
}) {
  const { size } = axisFacts(tool);
  const x = pin === undefined ? undefined : axisX(pin);
  return <>
    <path d="M32 169H770M754 159L770 169L754 179" stroke={ink} strokeWidth="4" fill="none"/>
    {steps(11).map(i => <g key={i} transform={at(axisX(i), 169)}>
      <path d={i % 5 === 0 ? 'M0 0V-48' : 'M0 0V-27'} stroke={ink} strokeWidth={i % 5 === 0 ? 4 : 3}/>
      {(i === 0 || i === 10) && <text y="49" fontSize="36" fill={i === from ? sea : ink}>{i ? tool.right : tool.left}</text>}
    </g>)}
    {steps(walked).map(i => <g key={i} transform={at(axisX(from ? 9.5 - i : i + .5), 224)}>
      <rect x="-29" y="7" width="58" height="44" rx="8" fill={i % 2 ? mist : sand}/>
      <text y="39" fontSize="27" fill={ink}>{i + 1}</text>
    </g>)}
    {walked > 0 && <text x="400" y="321" fontSize="32" fill={ink}>
      {walked < 10 ? '数小格' : '一小格表示 ' + size}
    </text>}
    {x !== undefined && pin !== undefined && <>
      <path d={'M' + axisX(from) + ' 169H' + x} stroke={clay} strokeWidth="8" strokeLinecap="round"/>
      <g transform={at(x, 169)}>
        <rect x="-68" y="-149" width="136" height="60" rx="19" fill={sea}/>
        <text y="-106" fontSize="35" fill="white">{(tool.left + pin * size).toFixed(0)}</text>
        <path d="M0-88V-15" stroke={sea} strokeWidth="4"/>
        <circle r="12" stroke="white" strokeWidth="3" fill={clay}/>
      </g>
    </>}
  </>;
}

export function Axis({ tool, step, fraction }: { tool: AxisTool; step: number; fraction: number }) {
  const { start, tick } = axisFacts(tool);
  const walked = step === 1 ? Math.round(Math.max(0, fraction) * 10) : 0;
  const pin = step >= 2 && tool.mode !== 'unit' ? mix(start, tick, progress(step, fraction, 2)) : undefined;
  return <Line tool={tool} from={start} walked={walked} pin={pin}/>;
}

export function AxisPlay({ tool, title, paused, demo, trial }: PlayMode & { tool: AxisTool; paused: boolean }) {
  const { tick, size } = axisFacts(tool);
  const [played, setPlayed] = useState(tool.mode === 'unit' ? 1 : tick);
  const pin = trial ? trial.draft.pin ?? 0 : played;
  const setPin = (at: number) => trial ? trial.change({ pin: at }) : setPlayed(at);
  const finger = useRef<number>();
  const value = Math.round(tool.left + pin * size);
  const move = (e: React.PointerEvent<SVGSVGElement>) => {
    if (paused || finger.current !== e.pointerId) return;
    const m = e.currentTarget.getScreenCTM();
    if (m) setPin(Math.round(axisTick(new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()).x)));
  };
  return <div className={trial ? 'bk-try-play bk-clock-play' : 'bk-page-art bk-clock-play'}>
    {title && <span className="bk-lesson-title">{title}</span>}
    <svg viewBox="0 0 800 340" textAnchor="middle" data-axis-play={value} aria-label="拖动数线上的标记"
      onPointerDown={e => {
        if (paused || finger.current !== undefined) return;
        finger.current = e.pointerId;
        e.currentTarget.setPointerCapture(e.pointerId);
        move(e);
      }}
      onPointerMove={move}
      onPointerUp={e => { move(e); if (finger.current === e.pointerId) finger.current = undefined; }}
      onLostPointerCapture={e => { if (finger.current === e.pointerId) finger.current = undefined; }}>
      <Line tool={tool} walked={0} pin={trial ? undefined : pin} from={trial ? -1 : pin > 5 ? 10 : 0}/>
      {trial ? <>
        {trial.draft.pin !== undefined && <g transform={at(axisX(pin), 169)}>
          <path d="M0-92V0" stroke={sea} strokeWidth="5"/><circle r="12" fill={clay}/>
          <path d="M0-123L48-105L0-87Z" fill={clay}/>
        </g>}
        <text x="400" y="288" fontSize="30" fill={ink}>点一下刻度，把小旗放上去。</text>
      </> : tool.mode === 'near' ? <g data-distances={[value - tool.left, tool.right - value].join(',')}>
        <rect x="26" y="244" width="357" height="70" rx="18" fill={mist}/>
        <rect x="417" y="244" width="357" height="70" rx="18" fill={mist}/>
        <text x="205" y="290" fontSize="28" fill={ink}>离 {tool.left} 差 {value - tool.left}</text>
        <text x="595" y="290" fontSize="28" fill={ink}>离 {tool.right} 差 {tool.right - value}</text>
      </g> : <text x="400" y="291" fontSize="32" fill={ink}>拖一拖，每小格表示 {size}</text>}
    </svg>
    <div className="bk-clock-tools" role="group" aria-label="走一小格">
      <button type="button" disabled={paused || pin <= 0} onClick={() => setPin(Math.ceil(pin) - 1)}>左边刻度</button>
      <button type="button" disabled={paused || pin >= 10} onClick={() => setPin(Math.floor(pin) + 1)}>右边刻度</button>
      <button type="button" disabled={paused} onClick={() => trial ? trial.change({}) : setPin(tool.mode === 'unit' ? 1 : tick)}>还原</button>
    </div>
    {!trial && <span className="bk-lesson-answer" aria-label="老师示范">{pin === (tool.mode === 'unit' ? 1 : tick)
      ? demo.map(line => <span key={line}>{line}</span>) : <span>我标在 {value}</span>}</span>}
  </div>;
}
