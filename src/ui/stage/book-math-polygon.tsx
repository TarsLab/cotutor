/**
 * 点阵、数边、平移对边和标直角。跟学只显示走过的边，卷面保留孩子选的所有顶点，
 * 任何方向都能起笔。回到起点才闭合，误连时允许逐点退回。
 */
import type { Point } from '../../schema/book-lesson-story.ts';
import { boardCols, boardRows, closes, maxDots, polygonPlot, type Polygon, type Outline } from '../../schema/book-math-polygon.ts';
import { along, between } from '../../schema/book-math-straight.ts';
import { DotBoard } from './book-math-points.tsx';

const dots:Point[]=Array.from({length:maxDots},(_,i)=>[i%(boardCols+1),Math.floor(i/(boardCols+1))]);
const ink='#184e6c',fire='#bf461e',blue='#1065ac',teal='#058270',grid='#a5c4d0';
const path=(ps:Point[])=>'M'+ps.map(p=>p.join(' ')).join('L');
function Grid({at,lines}:{at(p:Point):Point;lines:boolean}){
  return <>{dots.map(([u,v],i)=>{
    const [x,y]=at([u,v]);
    return <g key={i}>
      {lines && !u && <path d={path([[x,y],at([boardCols,v])])} fill="none" stroke={grid} strokeWidth="2"/>}
      {lines && !v && <path d={path([[x,y],at([u,boardRows])])} fill="none" stroke={grid} strokeWidth="2"/>}
      <circle cx={x} cy={y} r={lines?3.5:4.5} fill="#628899"/>
    </g>;
  })}</>;
}
function Properties({ps,step,f}:{ps:Point[];step:number;f:number}){
  return <>
    <polygon points={ps.map(p=>p.join()).join(' ')} fill="#f1faf7" stroke={ink} strokeWidth="3"/>
    {[0,1].map(i=>{
      if(step<i)return null;
      const c=i?teal:blue,v=step>i?1:f;
      const a=ps[i],b=ps[i+1],d=ps[(i+3)%4],e=ps[i+2];
      return <g key={i}>
        <path d={path([a,b])} fill="none" stroke={c} strokeWidth="6"/>
        <path d={path([d,e])} fill="none" stroke={c} strokeWidth="6"/>
        {step===i && <path d={path([along(a,d,v),along(b,e,v)])} fill="none" stroke={fire} strokeWidth="7" strokeDasharray="12 6"/>}
      </g>;
    })}
    {step>=2 && ps.map((a,i)=>{
      const leg=(b:Point)=>along(a,b,Math.min(22/between(a,b),.24));
      const p=leg(ps[(i+1)%4]),q=leg(ps[(i+3)%4]);
      return <path key={i} d={path([p,[p[0]+q[0]-a[0],p[1]+q[1]-a[1]],q])} fill="none"
        stroke={fire} strokeWidth="4" opacity={step===2?Math.min(1,Math.max(0,4*f-i)):1}/>;
    })}
  </>;
}
export function PolygonPicture({tool,step,fraction}:{tool:Polygon;step:number;fraction:number}){
  const {at,grid:show,points:ps}=polygonPlot(tool), n=ps.length;
  if(tool.mode==='对边')return <Properties ps={ps} step={step} f={fraction}/>;
  const f=Math.max(0,Math.min(n,step+fraction-1)),k=Math.floor(f);
  const used=ps.slice(0,Math.min(n,k+1));
  const tail=along(ps[k%n],ps[(k+1)%n],f-k);
  return <>
    {show?<Grid at={at} lines={tool.mode==='方格'}/>:<polygon points={ps.map(p=>p.join()).join(' ')} fill="#eef9f8" stroke="#86abb7" strokeWidth="3"/>}
    {tool.given&&<path d={path(ps.slice(0,tool.given))} stroke={ink} strokeWidth="6" strokeLinejoin="round" fill="none"/>}
    {step>0 && <path d={path([...used,tail])} stroke={blue} strokeLinejoin="round" strokeLinecap="round"
      strokeWidth="6" fill={k===n?'#afe2d9':'none'}/>}
    {used.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i?6:9} fill={i?ink:teal}/>)}
    {step>0&&<circle cx={tail[0]} cy={tail[1]} r="7" fill={fire}/>}
    <text x="87" y="163" fill={teal} textAnchor="middle" fontSize="26">{k===n?'一周':'起点'}</text>
    <circle cx="87" cy="198" r="9" fill={teal}/>
    {step>0&&<text x="716" y="179" fill={blue} textAnchor="middle" fontSize="28">{Math.ceil(f)} 条边</text>}
  </>;
}

const project=([x,y]:Point):Point=>[35+70*x,35+70*y];
export function OutlinePaper({blank,id,ink:strokes,disabled,onChange}:{blank:Outline;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void}){
  const count=blank.task==='不同图形'||blank.task==='两种平行四边形'?2:1;
  const seed=blank.given??[],size=seed.length;
  const row=strokes.at(-1), done=row&&closes(row), full=done&&strokes.length>=count;
  const point=(i:number,j?:number)=>{
    if(full)return;
    const open=row&&!done?row.slice():seed.slice();
    const last=open.at(-1);
    const a=dots[i],b=j===undefined?undefined:dots[j];
    if(!row&&size&&a.join()===open[0].join()){
      if(!b)return;
      open.reverse();
    }else if(last&&b&&last.join()!==a.join())return;
    if(open.at(-1)?.join()!==a.join())open.push(a);
    if(b)open.push(b);
    if(open.length>maxDots+1||open.length<=size)return;
    onChange([...(row&&!done?strokes.slice(0,-1):strokes),open]);
  };
  const undo=()=>{
    if(row)onChange([...strokes.slice(0,-1),...(row.length>size+1?[row.slice(0,-1)]:[])]);
  };
  return <div className="bk-overlap-pad" style={{width:'100%',maxWidth:610}}>
    <p data-paper-nav>{size?'从橙点接着画，最后点回绿点。也可以从另一端拖出第一笔。':'依次点顶点，回到起点闭合。'}
      {count===2?'再选一个起点画第二幅。':!size&&blank.task==='长宽'?'每小格边长 1 厘米。':''}</p>
    <DotBoard id={id} label={blank.label} points={dots.map(project)} width={630} height={420} radius={41}
      name={i=>'第'+(dots[i][1]+1)+'行第'+(dots[i][0]+1)+'列'} disabled={disabled||!!full}
      select={i=>point(i)} join={point}>
      <Grid at={project} lines={count===1}/>
      {size>0&&<g>
        <path d={path(seed.map(project))} fill="none" stroke="#184e6c" strokeWidth="8" strokeLinejoin="round"/>
        {!row&&seed.map((p,i)=>{
          const [x,y]=project(p);
          return <circle key={i} cx={x} cy={y} r={i===0||i===size-1?13:7} fill={i===0?teal:i===size-1?fire:ink}/>;
        })}
      </g>}
      {strokes.map((s,i)=>{
        const ps=s.map(project),color=i?teal:blue;
        return <g key={i}>
          {ps.length>1&&<path d={path(ps)} fill={closes(s)?(i?'#06988024':'#4084ce29'):'none'} stroke={color} strokeWidth="6" strokeLinejoin="round"/>}
          {ps.map(([x,y],j)=><circle key={j} cx={x} cy={y} r={size&&j===s.length-1?12:j?7:11}
            fill={size&&!closes(s)?j===0?teal:j===s.length-1?fire:color:j||closes(s)?color:fire}/>)}
        </g>;
      })}
    </DotBoard>
    <div data-paper-nav className="bk-math-options">
      <button type="button" disabled={!row||disabled} onClick={undo}>退一个点</button>
      <button type="button" disabled={!row||disabled} onClick={()=>onChange([])}>重新画</button>
    </div>
  </div>;
}
