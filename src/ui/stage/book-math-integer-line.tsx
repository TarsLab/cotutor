/**
 * 先在两个已知刻度之间数间隔，再用指针从任一已知点出发。
 * 练习只显示走的格数，跟学按先上后下的顺序显示刚读出的数。
 */
import './book-math-paper-cut.css';
import { useState } from 'react';
import { arrowIndices, lineBase, lineEnd, lineX, numberOnLine, type IntegerLine } from '../../schema/book-math-integer-line.ts';

const ink='#194960',green='#0f7266',orange='#ac541d';
function Scale({t,step=0,fraction=0,cursor,base}:{t:IntegerLine;step?:number;fraction?:number;cursor?:number;base?:number}){
  const x=(i:number)=>lineX(t,i),indices=arrowIndices(t),end=lineEnd(t);
  const i=Math.min(step,indices.length),dest=i?indices[i-1]:t.known[1][0];
  const from=base??(i?lineBase(t,dest):0),to=cursor??Math.round(from+(dest-from)*fraction);
  const places=Math.abs(to-from);
  return <g textAnchor="middle" fill={ink} fontWeight="600">
    <path d="M28 154H765l-20 -8v16l20 -8" stroke={ink} fill={ink} strokeWidth="3"/>
    <path d={'M'+x(from)+' 154H'+x(to)} stroke={green} strokeWidth="13" strokeLinecap="round"/>
    {Array.from({length:end+1},(_,p)=><line key={p} x1={x(p)} y1="133" x2={x(p)} y2="166" stroke={ink} strokeWidth="3"/>)}
    {t.known.map(([p,value])=><g key={p} fill={ink}>
      <path d={'M'+x(p)+' 214v-39m-8 12l8 -12 8 12'} stroke={ink} strokeWidth="3" fill="none"/>
      <text x={x(p)} y="246" fontSize="25">{value}</text>
    </g>)}
    {indices.map((p,j)=>{
      const up=j<t.above.length,shown=cursor===undefined && (step>j+1 || step===j+1&&fraction>.91);
      const y=up?72:246,shade=shown?green:orange;
      return <g key={p} fill={shade}>
        <path d={'M'+x(p)+(up?' 83v38m-8 -12l8 12 8 -12':' 214v-39m-8 12l8 -12 8 12')} stroke={shade} strokeWidth="3" fill="none"/>
        <text x={x(p)} y={y} fontSize={shown?25:33}>{shown?numberOnLine(t,p):'①②③④⑤⑥⑦⑧'[j]}</text>
      </g>;
    })}
    <circle cx={x(to)} cy="154" r="11" stroke="white" strokeWidth="3" fill={orange}/>
    {cursor===undefined&&<text x="400" y="312" fontSize="29">从 {numberOnLine(t,from)} {to<from?'向左':'向右'} {places} 格</text>}
  </g>;
}
export function IntegerLinePicture({tool,step,fraction}:{tool:IntegerLine;step:number;fraction:number}){
  return <Scale t={tool} step={step} fraction={fraction}/>;
}
export function IntegerLineLab({tool:t}:{tool:IntegerLine}){
  const [[base,cursor],set]=useState([0,0]);
  const end=lineEnd(t),index=arrowIndices(t).indexOf(cursor);
  const label=index<0?'':(index<t.above.length?'上排':'下排')+'①②③④⑤⑥⑦⑧'[index];
  return <div className="bk-cutout bk-line-lab" data-paper-nav="">
    <svg viewBox="0 0 800 340" aria-label="大数数线和移动指针"><Scale t={t} base={base} cursor={cursor}/></svg>
    <div className="bk-math-options">
      {t.known.map(([i,n])=><button key={i} type="button" aria-pressed={i===base}
        onClick={()=>set([i,i])}>从 {n} 起</button>)}
    </div>
    <div aria-live="polite" style={{display:'block',textAlign:'center',fontSize:'max(.8em,16px)'}}>
      从 {numberOnLine(t,base)} {cursor<base?'向左':'向右'} {Math.abs(cursor-base)} 格
      {label&&<strong> · {label}</strong>}
    </div>
    <input type="range" style={{width:'94%'}} aria-label="数线指针" min="0" max={end} value={cursor} onChange={e=>set([base,+e.currentTarget.value])}/>
    <div className="bk-math-options">
      <button type="button" disabled={!cursor} onClick={()=>set([base,cursor-1])}>左移一格</button>
      <button type="button" disabled={cursor===end} onClick={()=>set([base,cursor+1])}>右移一格</button>
    </div>
  </div>;
}
