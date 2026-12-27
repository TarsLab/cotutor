/** 比较两个组合体。跟学把右侧模型转向相同的台阶，试做时孩子自己选模型、逐次转九十度。 */
import { useState } from 'react';
import { cubeObjects, cubeRows } from '../../schema/book-math-cube-views.ts';
import { addQuarter, alignCubes, cubeCamera, slant, type Quarter } from '../../schema/book-math-cube-turn.ts';
import { Solids } from './book-math-solids.tsx';

function Pair({ models, index, path, t, large }: { large?: boolean; models: string[]; index: number; path: Quarter[]; t: number }) {
  return <g fill="#174354" textAnchor="middle" fontSize={large ? 46 : 36}>
    {[0, index + 1].map((n, i) => <g key={n}>
      <text x={200 + i * 400} y="47">{i ? '图 ' + 'ABCD'[index] : '原组合体'}</text>
      <svg x={400 * i + 5} y="62" width="390" height={large ? 343 : 230} viewBox={large ? '17 -27 438 388' : '17 11 438 312'}>
        <Solids objects={cubeObjects(cubeRows(models[n]))} view={i ? cubeCamera(path, t) : slant}/>
      </svg>
    </g>)}
  </g>;
}

export function TurnPicture({ models, step, fraction }: {models: string[]; step: number; fraction: number}) {
  const i = step < 4 ? step : models.slice(1).findIndex(m => !alignCubes(models[0], m).same);
  const path = alignCubes(models[0], models[i + 1]).path;
  return <>
    <Pair models={models} index={i} path={path} t={step < 4 ? fraction : 1}/>
    {step < 4 ? <g>
      <path d="M476 308H723" stroke="#b6d6d4" strokeWidth="10" strokeLinecap="round"/>
      <circle cx={476 + 247 * fraction} cy="308" r="14" fill="#18756d"/>
    </g> : <text x="400" y="327" textAnchor="middle" fill="#087363" fontSize="30">对照每一块的位置</text>}
  </>;
}

export function TurnLab({ models }: { models: string[] }) {
  const [index, select] = useState(0), [path, set] = useState<Quarter[]>([]);
  return <div className="bk-cube-views" data-paper-nav>
    <div className="bk-math-options">{['A', 'B', 'C', 'D'].map((letter, i) =>
      <button type="button" key={i} aria-pressed={index === i} onClick={() => { select(i); set([]); }}>看 {letter}</button>)}
    </div>
    <svg viewBox="0 0 800 410" role="img" aria-label="左边固定，右边可以转动">
      <Pair models={models} index={index} path={path} t={1} large/>
    </svg>
    <small>右边的组合体每次转 90°</small>
    <div className="bk-math-options">
      <button type="button" onClick={() => set(p => addQuarter(p, 2))}>向右转</button>
      <button type="button" onClick={() => set(p => addQuarter(p, -1))}>向前翻</button>
      <button type="button" onClick={() => set(p => addQuarter(p, 3))}>侧翻</button>
      <button type="button" onClick={() => set([])}>复位</button>
    </div>
  </div>;
}
