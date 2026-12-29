/** 大单位里的每一行可手动增减。密到百行时用十行一组的明显分隔，保留每米的小格。 */
import {useState} from 'react';
import {tilePlan,type AreaUnits} from '../../../schema/legacy-math/area-units.ts';
const ink='#153d58',teal='#036f62';
function Tiles({tool,filled,step,lab=false}:{tool:AreaUnits;filled:number;step:number;lab?:boolean}){
  const a=tilePlan(tool)!;
  const {w,h,side,large,rows,across,demo}=a;
  const x=64,y=33,s=232,dx=s/across,dy=s/rows;
  return <g fontSize={lab?32:26} fill={ink} textAnchor="middle">
    <rect x={x} y={y} width={s} height={s} fill="#fff6de"/>
    <rect x={x} y={y} width={s} height={dy*filled} fill="#84d6cb"/>
    {step>=1&&<>
      {Array.from({length:rows-1},(_,i)=><path key={i} stroke="#426779" strokeWidth={rows<=10?1.5:(i+1)%10===0?1:.28}
        d={(i+1<across?'M'+(x+dx*(i+1))+','+y+'v'+s:'')+'M'+x+','+(y+dy*(i+1))+'h'+s}/>)}
      <rect x={x} y={y} width={dx} height={dy} stroke="#bd5716" fill="#ffd08c" strokeWidth={across>10?1:3}/>
    </>}
    <rect x={x} y={y} width={s} height={s} fill="none" stroke={ink} strokeWidth="3"/>
    <text x={x+s/2} y="304">{side}米</text>
    <text x={lab?480:548} y="61">1{large}</text>
    {step>=1&&<text x={lab?480:548} y="119" fill="#8f480b">一格 {w}米 × {h}米</text>}
    {step>=2&&<text x={lab?480:548} y="180" fill={teal}>每行 {across} 格</text>}
    {lab?<text x="480" y="241" fill={teal}>涂了 {filled} 行</text>:
      step>=3&&<text x="548" y="233" fill={teal}>{demo[0]}</text>}
    {!lab&&step>=4&&<text x="548" y="288" fill={teal} fontSize={Math.min(26,565/demo.at(-1)!.length)}>{demo.at(-1)}</text>}
  </g>;
}
export function AreaUnitsPicture({tool,step,fraction}:{tool:AreaUnits;step:number;fraction:number}){
  const t=step+fraction;
  return <Tiles tool={tool} filled={t<1?0:t<2?1:Math.round(1+(tilePlan(tool)!.rows-1)*Math.min(1,t-2))} step={t}/>;
}
export function AreaUnitsLab({tool}:{tool:AreaUnits}){
  const [filled,set]=useState(1);
  const rows=tilePlan(tool)!.rows;
  return <div data-paper-nav style={{width:'100%',maxWidth:550,color:ink,textAlign:'center'}}>
    <svg role="img" aria-label="小格在一个大正方形里按行平铺" viewBox="40 6 621 312">
      <Tiles lab tool={tool} filled={filled} step={2}/>
    </svg>
    <label style={{display:'flex',alignItems:'center',gap:12,justifyContent:'center'}}>
      试着铺几行<input type="range" min="1" max={rows} value={filled} style={{width:'52%',accentColor:teal}}
        onChange={e=>set(+e.target.value)}/>
    </label>
    <div className="bk-math-options">
      <button type="button" onClick={()=>set(1)}>只看一行</button>
      <button type="button" onClick={()=>set(rows)}>铺满</button>
    </div>
  </div>;
}
