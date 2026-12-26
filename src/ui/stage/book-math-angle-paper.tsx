/**
 * 在点子图上先定顶点，再定两条边。已给顶点的题只需选边，方向可任意。
 * 三个角的题每张图各自保存作图和孩子给的名称，改动某张图时不影响另外两张。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { angleDots, angleInk, gridCenter, gridColumns, kinds, readAngles, type Angles, type RayPair } from '../../schema/book-math-angle.ts';
import { DotBoard } from './book-math-points.tsx';
import { arc } from './book-math-angle.tsx';

function RayDiagram({dots,vertex}:{dots:number[];vertex?:string}) {
  const [c,a,b]=dots.map(i=>angleDots[i]);
  const degrees=(p:Point)=>Math.atan2(c[1]-p[1],p[0]-c[0])*180/Math.PI;
  const diff=b ? ((degrees(b)-degrees(a)+540)%360)-180:0;
  return <>
    {angleDots.map(([x,y],i)=><circle key={i} cx={x} cy={y} r="4.3" fill="#549182"/>)}
    {dots.slice(1).map(i=>{
      const p=angleDots[i];
      return <path key={i} d={'M'+c.join(' ')+'L'+p.join(' ')} stroke="#1b619a" strokeWidth="6" strokeLinecap="round"/>;
    })}
    {b && diff!==0 && Math.abs(diff)<180 && <path d={arc(c,31,degrees(a),diff)} fill="none" stroke="#1b619a" strokeWidth="4"/>}
    {c && <circle cx={c[0]} cy={c[1]} r="8" fill="#ad5216"/>}
    {vertex && <text x={c[0]-24} y={c[1]+34} fill="#1c4556" fontSize="27" textAnchor="middle" fontStyle="italic">{vertex}</text>}
  </>;
}

export function AnglePaper({field,id,ink,disabled,onChange}:{
  field:Angles;id:string;ink:Point[][];disabled:boolean;onChange(ink:Point[][]):void;
}) {
  const rows=readAngles(field,ink)??readAngles(field,[])!;
  const base=field.vertex?[gridCenter]:[];
  return <div className="bk-angle-pad" data-paper-cell={id}>
    {rows.map((row,i)=>{
      const dots=row.dots.length?row.dots:base;
      const update=(r:RayPair)=>{if (!disabled) onChange(angleInk(rows.map((v,j)=>j===i?r:v)));};
      const draw=(values:number[])=>update({dots:values.length>base.length?values:[]});
      const select=(k:number)=>{
        if(dots.includes(k)) return;
        draw([...dots.slice(0,2),k]);
      };
      const join=(a:number,b:number)=>{
        if(!dots.length) draw([a,b]);
        else if(dots[0]===a) select(b);
        else if(dots[0]===b) select(a);
      };
      const status=['点出顶点','从顶点画第一条边','从同一顶点画另一条边','可以改画第二条边'];
      return <div className="bk-net-paper" key={i}>
        {rows.length>1 && <div>第 {i+1} 个角</div>}
        <DotBoard points={angleDots} label={field.label+'，第'+(i+1)+'个角'} name={j=>
          field.vertex && j===gridCenter ? '顶点'+field.vertex : '第'+(Math.floor(j/gridColumns)+1)+'行第'+(j%gridColumns+1)+'点'}
          width={664} height={512} radius={38} disabled={disabled} select={select} join={join}>
          <RayDiagram dots={dots} vertex={field.vertex}/>
        </DotBoard>
        <div className="bk-math-options" data-paper-nav="">
          <span>{status[dots.length]}</span>
          <button type="button" disabled={disabled||dots.length===base.length} onClick={()=>draw(dots.slice(0,-1))}>退一步</button>
          <button type="button" disabled={disabled||dots.length===base.length} onClick={()=>draw([])}>重画</button>
        </div>
        {field.count===3 && <div className="bk-math-options">
          {kinds.map(name=><button type="button" key={name} aria-pressed={row.name===name} disabled={disabled || dots.length<3}
            onClick={()=>update({dots,name:name===row.name?undefined:name})}>{name}</button>)}
        </div>}
      </div>;
    })}
  </div>;
}
