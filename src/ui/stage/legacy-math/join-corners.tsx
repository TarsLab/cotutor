/** 拼角时只平移、旋转原扇形。孩子可以任意次序取角，留在原图的号码便于找回每一块。 */
import {useState} from 'react';
import {joinWork,type JoinCorners} from '../../../schema/legacy-math/join-corners.ts';
import {along} from '../../../schema/legacy-math/straight.ts';

const palette=['#096b9b','#a54918','#047265','#6853ae'];
const polar=(r:number,a:number)=>[r*Math.cos(a),r*Math.sin(a)];
function Pieces({tool,order,progress,result}:{tool:JoinCorners;order:number[];progress:number;result?:boolean}){
  const {ps,pieces,target,origin,line,quad}=joinWork(tool);
  const [x,y]=target,rad=77;
  return <g strokeLinejoin="round">
    <polygon points={ps.join(' ')} fill="#f2f7fc" stroke="#335b74" strokeWidth="4"/>
    <path d={quad?'M'+x+' '+y+'v-105':'M'+x+' '+y+'h-113'} stroke="#6591a5" strokeWidth="4" strokeDasharray="7 6"/>
    <circle cx={x} cy={y} r="7" fill="#194b67"/>
    {pieces.map(({start,sweep},i)=>{
      const j=order.indexOf(i),k=j<0?0:Math.max(0,Math.min(1,progress-j));
      const angle=origin+order.slice(0,Math.max(0,j)).reduce((a,n)=>a+pieces[n].sweep,0);
      const [cx,cy]=along(ps[i],target,k);
      const rotation=start+k*Math.atan2(Math.sin(angle-start),Math.cos(angle-start));
      const sector='M0 0L'+polar(rad,0)+'A'+rad+' '+rad+' 0 0 1 '+polar(rad,sweep)+'Z';
      const [dx,dy]=polar(51,start+sweep/2), [tx,ty]=polar(51,rotation+sweep/2);
      return <g key={i} fontSize="23" textAnchor="middle" fontWeight="bold">
        <g transform={'translate('+ps[i]+') rotate('+start*180/Math.PI+')'}>
          <path d={sector} fill={palette[i]} fillOpacity=".09" stroke={palette[i]} strokeWidth="2" strokeDasharray="4 4"/>
        </g>
        {k>.4&&<text x={ps[i][0]+dx} y={ps[i][1]+dy+8} fill={palette[i]}>{i+1}</text>}
        <path d={sector} transform={'translate('+cx+' '+cy+') rotate('+rotation*180/Math.PI+')'}
          fill={palette[i]} stroke="white" strokeWidth="2"/>
        <text x={cx+tx} y={cy+ty+8} fill="white">{i+1}</text>
      </g>;
    })}
    {result&&!quad&&<path d={'M'+(x-116)+' '+y+'h232'} stroke="#194b67" strokeWidth="4"/>}
    <text x="400" y="316" fill="#153d5d" fontSize="29" textAnchor="middle">{result?line:tool.shape+'　　把角的顶点对齐'}</text>
  </g>;
}
export function JoinCornersPicture({tool,step,fraction}:{tool:JoinCorners;step:number;fraction:number}){
  const order=joinWork(tool).ps.map((_,i)=>i);
  return <Pieces tool={tool} order={order} progress={step+fraction-1} result={step>order.length+1}/>;
}
export function JoinCornersLab({tool}:{tool:JoinCorners}){
  const [order,set]=useState<number[]>([]);
  return <div className="bk-math-options" data-paper-nav style={{width:'100%',maxWidth:600}}>
    <svg viewBox="0 0 800 340" style={{width:'100%'}} role="img" aria-label={'把'+tool.shape+'的内角拼在一起'}>
      <Pieces tool={tool} order={order} progress={order.length}/>
    </svg>
    {joinWork(tool).ps.map((_,i)=><button type="button" key={i} style={{color:palette[i]}}
      disabled={order.includes(i)} onClick={()=>set([...order,i])}>取角{i+1}</button>)}
    <button type="button" disabled={!order.length} onClick={()=>set(order.slice(0,-1))}>退一步</button>
    <button type="button" disabled={!order.length} onClick={()=>set([])}>还原</button>
  </div>;
}
