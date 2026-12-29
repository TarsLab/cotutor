/** 一条鱼从公共顶点沿竖线向上，单位是一格。转动时把眼睛和尾巴一起带上，折纸时省去图外的序号。 */
import {useState} from 'react';
import {fishTurn,type SymmetryAxes} from '../../../schema/legacy-math/symmetry-axes.ts';
const ink='#175688',red='#c84656';
type Target=NonNullable<SymmetryAxes['target']>;
export function Fish({focus=false}:{focus?:boolean}){
  return <g stroke={focus?'#863547':ink} strokeWidth=".072" strokeLinejoin="round">
    <path fill={focus?'#ffc249':'#fd99a7'} d="M0 0L-1 -1L0 -2L1 -1Z"/>
    <path fill={focus?'#68c5ad':'#cbecd5'} d="M0 -2L-1 -3H1Z"/>
    <circle cy="-.28" r=".092" fill="white"/>
  </g>;
}
export function FourFish({numbers=false,angle}:{numbers?:boolean;angle?:number}){
  return <>
    {[0,1,2,3].map(i=><g key={i} transform={'rotate('+i*90+')'} opacity={angle===undefined?1:.5}><Fish/></g>)}
    {angle!==undefined&&<g transform={'rotate('+angle+')'}><Fish focus/></g>}
    {numbers&&<>
      {[[0,-1],[1,0],[0,1],[-1,0]].map(([x,y],i)=><text key={i} x={x} y={y+.24}
        textAnchor="middle" fontSize=".63" fill="#163955">{'①②③④'[i]}</text>)}
      <circle r=".08" fill={red}/>
    </>}
  </>;
}
export function FishPicture({target,step,fraction}:{target:Target;step:number;fraction:number}){
  const t=Math.min(1,Math.max(0,step+fraction-2)),{degrees,answer}=fishTurn(target);
  return <g textAnchor="middle" fill={ink} fontSize="29">
    <g transform="translate(396 170) scale(45)"><FourFish numbers angle={t*degrees}/></g>
    <text x="140" y="104">从①到{'①②③④'[target-1]}</text>
    {step+fraction>=1&&<text x="132" y="183">中心不动</text>}
    {step+fraction>=2&&<text x="658" y="109">{t<1?'跟着鱼尾转':answer}</text>}
    <path d="M557 266H732" stroke="#aad8df" strokeWidth="9" strokeLinecap="round"/>
    <circle cx={557+t*175} cy="266" r="13" fill={red}/>
  </g>;
}
export function FishLab({target}:{target:Target}){
  const [angle,turn]=useState(0);
  return <div data-paper-nav style={{width:'min(100%,362px)',margin:'auto',textAlign:'center'}}>
    <svg role="img" aria-label={'把第一条鱼转到第'+target+'条鱼'} viewBox="-3.3 -3.3 6.6 6.6"
      style={{width:'100%',maxHeight:'37dvh',display:'block'}}>
      <FourFish numbers angle={angle}/>
    </svg>
    <div>{angle===0?'转动黄色的鱼':(angle>0?'顺':'逆')+'时针 '+Math.abs(angle)+'°'}</div>
    <input type="range" aria-label="转动第一条鱼" min="-180" max="180" step="15" value={angle}
      onChange={e=>turn(+e.currentTarget.value)} style={{width:'90%',minHeight:40}}/>
    <div className="bk-math-options">
      <button type="button" disabled={angle<=-180} onClick={()=>turn(Math.max(-180,angle-90))}>逆转90°</button>
      <button type="button" onClick={()=>turn(0)}>回原位</button>
      <button type="button" disabled={angle>=180} onClick={()=>turn(Math.min(180,angle+90))}>顺转90°</button>
    </div>
  </div>;
}
