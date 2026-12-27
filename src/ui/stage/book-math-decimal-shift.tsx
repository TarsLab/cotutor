/** 跟学只移动小数点，灰色零为补位。独立试移由孩子选方向，原题每行有自己的起点，不把示范结果预写进答卷。 */
import {useState} from 'react';
import {dotLane,shiftedWork,type DecimalShift} from '../../schema/book-math-decimal-shift.ts';
import {shiftDecimal} from '../../schema/book-math-metric.ts';
const blue='#14577a',green='#096960',orange='#b44a12';
function Lane({before,move,progress}:{before:string;move:number;progress:number}){
  const {digits,start,x,w,extra,last}=dotLane(before,move);
  const pos=x(start+move*progress);
  return <g fontSize={Math.min(w*.87,57)} textAnchor="middle">
    {[...digits].map((s,i)=>{
      const spare=i<extra||i>=last;
      return <g transform={'translate('+x(i+.5)+' 0)'} key={i}>
        <rect x={-w/2+4} y="103" width={w-8} height="98" rx="8" fill={spare?'#edf3f5':'#dbf1f7'}/>
        <text y="170" fill={spare?'#68848c':blue}>{s}</text>
      </g>;
    })}
    {progress>0&&<g fill="none" stroke={orange}>
      <circle cx={x(start)} cy="178" r="8" strokeWidth="2" strokeDasharray="3 3"/>
      <path d={'M'+x(start)+' 191v21H'+pos+'v-20'} strokeWidth="3"/>
    </g>}
    <circle cx={pos} cy="178" r="10" fill={orange}/>
  </g>;
}
export function DecimalShiftPicture({tool:t,step,fraction}:{tool:DecimalShift;step:number;fraction:number}){
  const {rows}=shiftedWork(t),i=Math.max(0,Math.min(rows.length-1,Math.floor((step-1)/2)));
  const row=rows[i],p=step+fraction-2*i-1;
  return <g fill={blue} textAnchor="middle">
    <text x="400" y="66" fontSize="38">{row.before}{p>0?'　向'+row.direction+'移 '+row.count+' 位':''}</text>
    <Lane before={row.before} move={p<0?0:row.move} progress={Math.max(0,Math.min(1,p))}/>
    {p>=2&&<text x="400" y="290" fontSize={Math.min(38,610/row.line.length)} fill={green}>{row.line}</text>}
  </g>;
}
export function DecimalShiftLab({tool:t}:{tool:DecimalShift}){
  const [move,set]=useState(0),[open,toggle]=useState(false);
  const s=shiftDecimal(t.value,move);
  return <div className="bk-math-options" data-paper-nav="" style={{margin:'.45em 0'}}>
    <button type="button" aria-expanded={open} onClick={()=>toggle(!open)}>{open?'收起试移':'试移小数点'}</button>
    {open&&<>
      <svg viewBox="0 0 800 227" style={{width:'100%',maxHeight:180}}>
        <text x="400" y="63" textAnchor="middle" fill={green} fontSize="44">
          {move?(move>0?'右':'左')+'移 '+Math.abs(move)+' 位　'+s:'起点　'+t.value}
        </text>
        <Lane before={t.value} move={move} progress={move?1:0}/>
      </svg>
      <button type="button" disabled={move<=-4} onClick={()=>set(move-1)}>左移一位</button>
      <button type="button" disabled={!move} onClick={()=>set(0)}>回到原数</button>
      <button type="button" disabled={move>=4} onClick={()=>set(move+1)}>右移一位</button>
    </>}
  </div>;
}
