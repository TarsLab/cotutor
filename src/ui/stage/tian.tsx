/**
 * 舞台上的田字格。样子取自 shared/tian.ts。
 * 谁用：书上写字时浮出来的白板（./cell-desk.tsx）、语文答卷的白板（./book-prose-paper.tsx）。
 */
import { useEffect, useId, useState } from 'react';
import { CELL_UNIT, type BookInk } from '../../schema/index.ts';
import { TIAN } from '../../shared/tian.ts';
import { HanziInCell, hanziTransform, outline, useGlyphs } from './hanzi.tsx';
import './tian.css';

/** 十字虚线。外框由盛它的那一块画 */
export const TianCross = () => <path className="bk-tian-cross" d={`M0 ${CELL_UNIT / 2}H${CELL_UNIT}M${CELL_UNIT / 2} 0V${CELL_UNIT}`} stroke={TIAN.line}/>;

/** 一笔接一笔，隔多久起一笔（毫秒）。每一笔写多久在 tian.css */
const STROKE_MS = 650;
const EDGE = CELL_UNIT * (1 - TIAN.body) / 2;

/** 范字格：上面是拼音，右下角是几画。点一下照笔顺写一遍，play 换了值就自己写一遍 */
export function HanziLook({ ch, py, play }: { ch: string; py?: string; play?: string }) {
  const data = useGlyphs(ch).get(ch), id = useId().replace(/\W/g, '');
  const [turn, setTurn] = useState(0);
  useEffect(() => { if (play) setTurn(n => n + 1); }, [play]);
  return <button type="button" className="bk-look" aria-label={'看「' + ch + '」的笔顺'} disabled={!data} data-turn={turn} onClick={() => setTurn(n => n + 1)}>
    <span className="bk-look-py" style={{ color: TIAN.pinyin }}>{py}</span>
    <svg viewBox={`0 0 ${CELL_UNIT} ${CELL_UNIT}`} aria-hidden="true" style={{ borderColor: TIAN.line }}>
      <TianCross/>
      {!turn || !data ? <HanziInCell ch={ch} data={data} side={CELL_UNIT} fill={TIAN.ink}/> : <g key={turn} transform={hanziTransform(EDGE, EDGE, CELL_UNIT * TIAN.body)}>
        <defs>{data.strokes.map((d, i) => <clipPath key={i} id={`${id}${turn}-${i}`}><path d={d}/></clipPath>)}</defs>
        <path d={outline(data)} fill={TIAN.ghost}/>
        {data.medians.map((m, i) => <path key={i} className="bk-look-run" d={'M' + m.map(p => p.join(' ')).join('L')} pathLength={1}
          clipPath={`url(#${id}${turn}-${i})`} stroke={TIAN.ink} style={{ animationDelay: i * STROKE_MS + 'ms' }}/>)}
      </g>}
    </svg>
    {data && <span className="bk-look-count">{data.strokes.length} 画</span>}
  </button>;
}

export const inkPath = (st: readonly (readonly [number, number])[]) => st.length === 1 ? `M${st[0][0]} ${st[0][1]}l.1 0` : 'M' + st.map(p => p.join(' ')).join('L');
/** 孩子写在格里的字。缺省的粗细给见方的格 */
export const KidInk = ({ strokes, width = CELL_UNIT * TIAN.pen }: { strokes: BookInk['ink']; width?: number }) =>
  <>{strokes.map((st, i) => <path key={i} d={inkPath(st)} fill="none" stroke={TIAN.kid} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>)}</>;
