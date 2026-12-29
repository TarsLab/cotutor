/** 净草坪分两次去掉同一花坛，栅栏把外圈凹进去的线段平移成大方框。独立试移不显示算式。 */
import { gardenMeasures,gardenMoves,gardenPlot,type Garden } from '../../../schema/legacy-math/garden.ts';
import { along } from '../../../schema/legacy-math/straight.ts';
import type { Point } from '../../../schema/book-lesson-story.ts';
import { MathTrial } from './trial.tsx';

const line=(ps:Point[])=>'M'+ps.map(p=>p.join(' ')).join('L');
const limit=(t:number)=>Math.max(0,Math.min(1,t));
const ink='#15495a',leaves='#157761',brick='#ab4919',water='#1269ad';
export function GardenPicture({tool:t,step,fraction}:{tool:Garden;step:number;fraction:number}){
  const {width:w,height:h,side:s,flower:f}=t;
  const {length:l,breadth:b}=gardenMeasures(t);
  const {at,left,right,bed,shifted,perimeter,x,y,unit}=gardenPlot(t);
  const phase=step+fraction,fence=t.ask==='栅栏';
  const first=!fence&&phase>=1&&phase<2,second=!fence&&phase>=2&&phase<3;
  function text(u:number,v:number,dx:number,dy:number,value:string,fill=ink,size=23){
    const [cx,cy]=at(u,v);
    return <text x={cx+dx} y={cy+dy} textAnchor="middle" fill={fill} fontSize={size}>{value}</text>;
  }
  const dest=shifted(limit(phase-1),limit(phase-2));
  const move=limit(phase)*8;
  return <>
    <path d={line(left)+'Z'} stroke={leaves} strokeWidth="3" fill={second?'#eef5ee':first?'#89d0af':'#b8e5c8'}/>
    <path d={line(right)+'Z'} stroke={leaves} strokeWidth="3" fill={first?'#eef5ee':second?'#89d0af':'#b8e5c8'}/>
    <path d={line(bed)+'Z'} stroke={brick} strokeWidth="3" fill={fence||phase>=3?'#fff6db':'#ffdfab'}/>
    {text(x+f/2,y+f/2,0,-3,'花坛',brick,Math.min(21,unit*f*.33))}
    {text(x+f/2,y+f/2,0,19,f+'米',brick,Math.min(19,unit*f*.31))}
    {text(w/2,b,0,33,w+'米')}{text(0,y+h/2,-39,8,h+'米')}
    {text(x+s/2,0,0,-16,s+'米')}{text(l,s/2,39,8,s+'米')}
    {(first||second)&&<path fill="none" stroke={water} strokeWidth="5" strokeDasharray="11 5"
      d={line(first?[at(0,y),at(w,y),at(w,b),at(0,b)]:[at(x,0),at(l,0),at(l,s),at(x,s)])+'Z'}/>}
    {!fence&&phase>=3&&<>
      {text(x/2,y+h/2,0,7,'草坪',leaves,22)}
      {text(x+s/2,y/2,0,7,'草坪',leaves,22)}
    </>}
    {fence&&phase>0&&<>
      <path d={line(perimeter)+'Z'} fill="none" stroke={leaves} strokeWidth="2" strokeDasharray="6 5"/>
      {dest.map(([p,q],i)=>{
        const progress=limit(move-(i+1)%8);
        return progress>0&&<path key={i} d={line([p,along(p,q,progress)])}
          fill="none" stroke={i<2&&phase>1||i>=4&&i<6&&phase>2?brick:water} strokeWidth="6" strokeLinecap="round"/>;
      })}
      {phase>=3&&<>
        {text(x/2,0,0,-16,'？米',brick)}
        {text(l,(s+b)/2,39,8,'？米',brick)}
      </>}
    </>}
  </>;
}
export function GardenLab({tool}:{tool:Garden}){
  return <MathTrial label={tool.ask==='草坪'?'分开看两块草地':'平移栅栏'} moves={gardenMoves(tool).map(m=>m[1])}>
    {(step,fraction)=><GardenPicture tool={tool} step={step} fraction={fraction}/>}
  </MathTrial>;
}
