/** 路线上的两次点选与下方路长选项共用记录。窄屏也能点长度按钮画线，不依赖手指沿细弧描准。 */
import {rideStops,routeCurve,routeWork,type RideRoutes} from '../../../schema/legacy-math/ride-routes.ts';
import {mathChoice,toggleChoice} from '../../../schema/legacy-math/options.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
type Select=(side:number,i:number)=>void;
function MapLines({tool:t,selected,pick,summary}:{tool:RideRoutes;selected:number[];pick?:Select;summary?:string}){
  return <g textAnchor="middle" fontSize="28" fill="#214a63">
    {[t.first,t.second].map((items,side)=><g key={side}>
      {items.map((s,i)=>{
        const {mid,y,path}=routeCurve(side,i),active=selected[side]===i;
        const color=active?'#aa3f10':'#25608b';
        return <g key={i}>
          <path d={path} stroke={color} strokeWidth={active?9:3} fill="none"/>
          <rect x={mid-57} width={114} y={y-21} height={42} rx="8" fill={active?'#ffedcd':'white'}/>
          <text x={mid} y={y+10} fontWeight={active?700:400} fill={color}>{s}</text>
          {pick&&<path d={path} fill="none" stroke="transparent" strokeWidth="59" style={{pointerEvents:'stroke',cursor:'pointer'}}
             onClick={e=>{e.stopPropagation();pick(side,i);}}/>}
        </g>;
      })}
    </g>)}
    {rideStops.map(([x,y],i)=><g key={i}>
      <circle cx={x} cy={y} r="9" fill="#214a63"/>
      <text x={i===0?x-22:i===1?x:x+16} y={y+51}>{['家','学校','公园'][i]}</text>
    </g>)}
    <text x="400" y="32" fontSize="25">路长（千米）</text>
    <text x="400" y="325" fill="#8a4213">{summary??'选两段路，在学校接起来'}</text>
  </g>;
}
export function RideRoutesPicture({tool,step,fraction}:{tool:RideRoutes;step:number;fraction:number}){
  const {sample,demo}=routeWork(tool),n=Math.floor(step+fraction);
  return <MapLines tool={tool} selected={[sample.i,sample.j].slice(0,n)} summary={n>=3?demo[0]:undefined}/>;
}
export function RideRoutesLab({tool,ids,at,change,disabled}:{
  tool:RideRoutes;ids:string[];at(id:string):Point[][];change(id:string,ink:Point[][]):void;disabled:boolean;
}){
  const rows=[tool.first,tool.second];
  const selected=rows.map((v,i)=>v.indexOf(mathChoice(at(ids[i]),v)??''));
  const pick:Select=(side,i)=>{
    const id=ids[side],choices=rows[side];
    change(id,toggleChoice({kind:'choice',choices,label:'路长'},at(id),i));
  };
  return <svg role="img" aria-label="点选家到学校、学校到公园的路线" viewBox="0 0 800 340"
    style={{width:'100%',maxWidth:655,display:'block',margin:'auto'}}>
    <MapLines tool={tool} selected={selected} pick={disabled?undefined:pick}/>
  </svg>;
}
