/** 从课本的四个方向读节气，拨动时保持表的高度不变。图上只作比较，观察表留给孩子实测。 */
import { useState } from 'react';
import { noonShade,seasonStops,solarNames,termPoint,type SolarTerms } from '../../schema/book-math-solar-terms.ts';
import './book-math-solar-terms.css';
const colors=['#0b7357','#ac4822','#985b0a','#1d6391'],ink='#183e58';
function YearRing({index,task}:{index:number;task:SolarTerms['mode']}){
  const [x,y]=termPoint(index),group=Math.floor(index/6);
  return <g textAnchor="middle">
    <circle cx="175" cy="170" r="111" fill="#fffdf8" stroke="#cfdfdd" strokeWidth="3"/>
    {solarNames.map((term,i)=>{
      const [cx,cy]=termPoint(i);
      return <circle key={term} cx={cx} cy={cy} r={i===index?13:i%6===3?10:7} fill={colors[Math.floor(i/6)]}
        stroke={i===index?ink:'none'} strokeWidth="3"/>;
    })}
    {[3,9,15,21].map(i=>{
      const [x,y]=termPoint(i,i%12===3?145:151);
      return <text x={x} y={y+9} key={i} fontSize="24" fill={colors[Math.floor(i/6)]}>{solarNames[i]}</text>;
    })}
    <path d={'M175 170L'+x+' '+y} stroke={colors[group]} strokeWidth="6"/>
    <circle cx="175" cy="170" r="68" fill="#eef5ef"/>
    <text x="175" y="166" fill={colors[group]} fontSize="40">{solarNames[index]}</text>
    <text x="175" y="204" fill={ink} fontSize="25">{task==='测影'?'正午':'第'+(index+1)+'个'}</text>
  </g>;
}
function Gnomon({index}:{index:number}){
  const {rod,base,top,end,sunX,sunY}=noonShade(index);
  return <g textAnchor="middle">
    <text x="564" y="33" fontSize="26" fill={ink}>北纬40° 正午示意</text>
    <path d={'M'+sunX+' '+sunY+'L'+end+' '+base} stroke="#e9a134" strokeWidth="4" strokeDasharray="8 5"/>
    <circle cx={sunX} cy={sunY} r="16" fill="#f9ad33"/>
    <rect x="430" y={base} rx="4" width="339" height="20" fill="#e7d1a6"/>
    {Array.from({length:19},(_,i)=><path key={i} d={'M'+(rod+i*13)+' '+base+'v'+(i%3?8:15)} stroke="#886746" strokeWidth="2"/>)}
    <path d={'M'+rod+' '+top+'V'+base} stroke={ink} strokeWidth="9"/>
    <path d={'M'+rod+' '+base+'H'+end} stroke="#315967" strokeWidth="9" strokeLinecap="round"/>
    <circle cx={end} cy={base} r="8" fill="#b3492e"/>
    <text x="611" y="161" fill={ink} fontSize="27">竖直的表</text>
    <path d={'M552 155L'+(rod+6)+' 184'} stroke={ink} strokeWidth="2"/>
    <text x="601" y="324" fill={ink} fontSize="28">水平的圭</text>
    <path d={'M'+(end+5)+' '+(base-9)+'l16 -15'} stroke="#94391d" strokeWidth="2"/>
    <text x={end+46} y={base-20} fontSize="24" fill="#94391d">影端</text>
  </g>;
}
function Season({index}:{index:number}){
  const season=Math.floor(index/6);
  return <g textAnchor="middle">
    <text x="560" y="46" fill={colors[season]} fontSize="34">{'春夏秋冬'[season]}季</text>
    {solarNames.slice(season*6,season*6+6).map((name,j)=>{
      const x=461+195*(j%2),y=104+82*Math.floor(j/2),show=season*6+j===index;
      return <g key={name}>
        <rect x={x-85} y={y-33} width="170" height="66" rx="15" fill={show?colors[season]:'#edf3f3'}/>
        <text x={x} y={y+11} fontSize="34" fill={show?'white':ink}>{name}</text>
      </g>;
    })}
  </g>;
}
function TermScene({tool:t,index}:{tool:SolarTerms;index:number}){
  return <>
    <YearRing index={index} task={t.mode}/>
    {t.mode==='测影'?<Gnomon index={index}/>:<Season index={index}/>}
  </>;
}
export function SolarTermsPicture({tool:t,step,fraction}:{tool:SolarTerms;step:number;fraction:number}){
  const stops=seasonStops(t);
  const at=Math.min(stops.length-1,Math.max(0,step-1+Number(fraction>=.5)));
  return <TermScene tool={t} index={stops[at]}/>;
}
export function SolarTermsLab({tool:t}:{tool:SolarTerms}){
  const [i,set]=useState(0);
  return <div className="bk-solar-terms" data-paper-nav="">
    <svg role="img" aria-label={solarNames[i]+'节气示意'} viewBox="0 0 800 340"><TermScene tool={t} index={i}/></svg>
    <div>
      <button type="button" aria-label="上一个节气" onClick={()=>set((i+23)%24)}>‹</button>
      <input aria-label="拨节气轮" aria-valuetext={solarNames[i]} type="range" min="0" max="23"
        value={i} onChange={e=>set(+e.currentTarget.value)}/>
      <button type="button" aria-label="下一个节气" onClick={()=>set((i+1)%24)}>›</button>
    </div>
    <span aria-live="polite">{solarNames[i]}{t.mode==='测影'?' · 正午日影示意':' · '+'春夏秋冬'[Math.floor(i/6)]+'季'}</span>
  </div>;
}
