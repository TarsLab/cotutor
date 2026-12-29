/** 选择年份和上下段时都保持直条在原来的高度，用淡化区分目标，避免上段忽然落到底线。 */
import {useState} from 'react';
import {stackWork,type StackedBars} from '../../../schema/legacy-math/stacked-bars.ts';
type Props={tool:StackedBars;index:number;segment:number;done?:boolean};
const labels=['货物出口额','货物进口额'],ink='#164665',colors=['#97d8e3','#eef7fc'];
function Graph({tool,index,segment,done}:Props){
  const {x,y,total}=stackWork(tool);
  return <g fill={ink} fontSize="19" textAnchor="middle">
    <text x="80" y="28">金额/亿元</text>
    {labels.map((s,i)=><g key={s} opacity={segment===1-i?.34:1}>
      <rect x={192+172*i} y="11" width="26" height="18" fill={colors[i]} stroke={ink}/>
      <text x={280+172*i} y="27">{s}</text>
    </g>)}
    {Array.from({length:9},(_,i)=><g key={i}>
      <text x="99" y={y(tool.step*i)+6} textAnchor="end">{tool.step*i}</text>
      <path d={'M108 '+y(i*tool.step)+'H766'} stroke="#bed5e5" strokeWidth="1.5"/>
    </g>)}
    {tool.rows.map(([year,a,b],i)=><g key={year} opacity={i===index?1:.56}>
      {[a,b].map((v,k)=>{
        const base=k?a:0,top=y(base+v),h=y(base)-top;
        return <g key={k} opacity={segment===1-k?.26:1}>
          <rect x={x(i)-49} y={top} width="98" height={h} stroke={ink} strokeWidth={index===i?2:1} fill={colors[k]}/>
          <text x={x(i)} y={top+h/2+7} fontWeight="600">{v}</text>
        </g>;
      })}
      <text x={x(i)} y="316" fontSize="22" fill={i===index?'#a64808':ink}>{year}</text>
    </g>)}
    {done&&<text x="662" y="29" fill="#006956" fontSize="21">共 {total} 亿元</text>}
  </g>;
}
export function StackedBarsPicture({tool,step,fraction}:{tool:StackedBars;step:number;fraction:number}){
  return <Graph tool={tool} index={tool.column} segment={step===1?0:step===2?1:2} done={step+fraction>=4}/>;
}
export function StackedBarsLab({tool}:{tool:StackedBars}){
  const [index,choose]=useState(tool.column),[segment,show]=useState(2);
  const [year,a,b]=tool.rows[index];
  return <div data-paper-nav style={{width:'100%',maxWidth:724}}>
    <svg viewBox="0 0 800 340" role="img" aria-label="货物进出口总额统计图"><Graph tool={tool} index={index} segment={segment}/></svg>
    <div className="bk-math-options">
      {tool.rows.map(([y],i)=><button key={y} type="button" aria-pressed={i===index} onClick={()=>choose(i)}>{y}年</button>)}
    </div>
    <div className="bk-math-options">
      {[...labels,'两段一起看'].map((s,i)=><button key={s} type="button" aria-pressed={segment===i} onClick={()=>show(i)}>{s}</button>)}
    </div>
    <p aria-live="polite">{year}年　{segment!==1&&'出口 '+a+' 亿元　'}{segment!==0&&'进口 '+b+' 亿元'}</p>
  </div>;
}
