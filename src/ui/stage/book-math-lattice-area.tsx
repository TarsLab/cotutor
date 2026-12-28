/** 画板和回放都从同一组整格坐标绘制。数点可分层查看，自己画的各幅图分别保留，不把跟学图预填到账上。 */
import {useState} from 'react';
import {DotBoard} from './book-math-points.tsx';
import type {Point} from '../../schema/book-lesson-story.ts';
import {latticeBoard,latticeSample,latticeOriginal,latticePara,latticeNotch,latticeABCD,latticeInk,
  latticeCount,readLattice,latticeTasks,latticeWork,type LatticeArea} from '../../schema/book-math-lattice-area.ts';
const ink='#173e65',teal='#047669',orange='#b94e16',pale='#d8eeff';
const at=([x,y]:Point,h:number):Point=>[(x+.8)*60,(h-y+.8)*60];
function lineEnds([a,b]:Point[],w:number,h:number){
  const [x,y]=a,u=b[0]-x,v=b[1]-y;
  if(!u&&!v)return [];
  const limits=(d:number,s:number,m:number)=>s?[(-.4-d)/s,(m+.4-d)/s].sort((a,b)=>a-b):[-Infinity,Infinity];
  const [i,j]=limits(x,u,w),[k,l]=limits(y,v,h);
  return [Math.max(i,k),Math.min(j,l)].map((t):Point=>[x+u*t,y+v*t]);
}
const equal=(p:Point,q:Point)=>p[0]===q[0]&&p[1]===q[1];
function Grid({tool:t,ps,layer=0,step=4}:{tool:LatticeArea;ps:Point[];layer?:number;step?:number}){
  const {w,h,dots,max,spots}=latticeBoard(t),{task}=t;
  const plot=(p:Point)=>at(p,h);
  const dot=(p:Point,color:string,r:number)=><circle cx={plot(p)[0]} cy={plot(p)[1]} fill={color} r={r}/>;
  const line=(a:Point,b:Point,color=ink,dash=false,size=4)=><path d={'M'+plot(a)+'L'+plot(b)} stroke={color}
    strokeWidth={size} strokeDasharray={dash?'11 8':undefined} fill="none"/>;
  const poly=(list:Point[],fill=pale,color=ink,width=4)=><polygon points={list.map(plot).join(' ')}
    fill={fill} stroke={color} strokeWidth={width} strokeLinejoin="round"/>;
  const showing=!latticeTasks.some(k=>k===task);
  const count=task==='数点'||task==='验证',shape=showing?latticeOriginal:ps;
  const data=count&&layer?latticeCount(shape):undefined;
  const ready=task==='验证'?ps.length>=3:ps.length===max;
  const [a,b,c,d]=latticeABCD;
  const i=latticeOriginal,cut=task==='分割',pad=task==='添补';
  return <g strokeLinejoin="round" strokeLinecap="round">
    {task==='平分'&&poly(latticePara)}
    {task==='辅助线'&&poly(latticeNotch)}
    {task==='等高'&&<>
      {line([0,1],[10,1],'#668297',true)}{line([0,5],[10,5],'#668297',true)}
      {poly([b,a,c],'none')}{poly([b,d,c],'none')}
      {latticeABCD.map((p,k)=><text key={k} x={plot(p)[0]} y={plot(p)[1]+(p[1]===1?37:-12)}
        fontSize="34" fontWeight="bold" fill={ink} textAnchor="middle">{'ABCD'[k]}</text>)}
    </>}
    {showing&&poly(i)}
    {!count&&task!=='等高'&&<>
      {Array.from({length:h+1},(_,k)=><g key={k}>{line([0,k],[w,k],'#8dabb8',false,1.5)}</g>)}
      {Array.from({length:w+1},(_,k)=><g key={k}>{line([k,0],[k,h],'#8dabb8',false,1.5)}</g>)}
    </>}
    {cut&&layer>0&&<>
      {poly([i[0],i[1],[3,1]],'#ffdda3')}
      {poly([i[1],i[2],[4,1],[3,1]],'#a0e0cc')}
      {layer>1&&<>{poly([i[0],[4,1],i[5]],'#f7b7ac')}{poly(i.slice(2),'#cdbadb')}</>}
    </>}
    {pad&&layer>0&&<>
      {poly([[1,0],[7,0],[7,4],[1,4]],'none',orange)}
      {layer>1&&<>
        {poly([i[0],[1,4],i[1]],'#ffdda3')}{poly(i.slice(1,4),'#a0e0cc')}
        {poly([i[4],[7,0],i[5]],'#f7b7ac')}{poly([i[0],[1,0],i[5]],'#cdbadb')}
      </>}
    </>}
    {!showing&&ps.length>0&&<>
      {task==='等高'?poly([b,ps[0],c],'#ffc56966',orange,6):
        task==='平分'&&ready?<polyline points={lineEnds(ps,w,h).map(plot).join(' ')} stroke={orange} strokeWidth="6"/>:
        max>=3&&ready?poly(ps,'#69cabc66',teal,6):
        <polyline points={ps.map(plot).join(' ')} stroke={orange} fill="none" strokeWidth="6"/>}
    </>}
    {dots.map(p=>{
      const colored=data&&(layer===1||layer===3)&&data.inside.some(q=>equal(p,q))?teal:
        data&&layer>=2&&data.edge.some(q=>equal(p,q))?orange:'';
      const selected=!showing&&ps.some(q=>equal(q,p));
      const gray=task==='等高'&&p[1]!==5||task==='辅助线'&&!spots.some(q=>equal(q,p));
      return <g key={String(p)}>{dot(p,colored||(selected?orange:gray?'transparent':count?ink:'#41627c'),
        colored?13:selected?10:count?6:4)}</g>;
    })}
    {step<4&&showing&&dot(i[Math.min(5,Math.floor(step*2))],orange,10)}
  </g>;
}
export function LatticeAreaPicture({tool:t,step,fraction}:{tool:LatticeArea;step:number;fraction:number}){
  const {w,h}=latticeBoard(t),u=step+fraction,showing=!latticeTasks.some(k=>k===t.task);
  const model=latticeSample(t),size=238/((h+1.6)*60);
  const n=t.task==='验证'||showing?model.length:u<1?0:u<2?1:u<3?Math.ceil(model.length*.6):model.length;
  const layer=u<1?0:u<2?1:u<3?2:3;
  const result=latticeWork(t).demo;
  const line=u>=4?result.at(-1):u>=3?result[0]:t.task==='验证'||t.task==='数点'?
    ['看看格点','绿色标出内部','橙色标出边界'][layer]:undefined;
  return <g>
    <g transform={'translate('+(400-(w+1.6)*30*size)+' 10) scale('+size+')'}>
      <Grid tool={t} ps={model.slice(0,n)} layer={layer} step={u}/>
    </g>
    <text x="400" y="297" fontSize="30" textAnchor="middle" fill={teal}>{line}</text>
  </g>;
}
export function LatticeAreaLab({tool:t,id,ink:strokes,disabled,onChange}:{
  tool:LatticeArea;id:string;ink:Point[][];disabled:boolean;onChange:(ink:Point[][])=>void;
}){
  const [layer,set]=useState(0);
  const {spots,w,h,max}=latticeBoard(t),width=(w+1.6)*60,height=(h+1.6)*60;
  const showing=!latticeTasks.some(k=>k===t.task);
  const ps=readLattice(t,strokes)??[],points=spots.map(p=>at(p,h));
  const update=(points:Point[])=>{set(0);onChange(latticeInk(points));};
  function add(list:Point[],p:Point){
    if(list.length&&equal(list.at(-1)!,p))return list;
    if(list.length>=3&&equal(list[0],p))return list;
    if(list.length===max)return max<3?[p]:list;
    return [...list,p];
  }
  const count=t.task==='数点'||t.task==='验证';
  const label=t.task==='平分'?'点两处画直线':t.task==='辅助线'?'点边界上的两处连线':
    t.task==='等高'?'在上面的虚线上点一点':t.task==='验证'?'依次点 3 到 12 个顶点，自动闭合':'依次点 '+max+' 个顶点，自动闭合';
  const controls=count?['内部点','边界点','一起看']:t.task==='分割'?['先分两块','继续分']:['补成长方形','看空白'];
  return <div style={{width:'100%',maxWidth:535,color:ink,textAlign:'center'}}>
    {showing?<svg role="img" aria-label="格点多边形" viewBox={'0 0 '+width+' '+height}>
      <Grid tool={t} ps={[]} layer={layer}/></svg>:<>
      <div data-paper-nav>{label}</div>
      <DotBoard id={id} label={label} points={points} disabled={disabled} width={width} height={height} radius={35}
        pressed={i=>ps.some(p=>equal(p,spots[i]))}
        name={i=>'第'+(spots[i][0]+1)+'列第'+(spots[i][1]+1)+'行'}
        select={i=>update(add(ps,spots[i]))}
        join={(i,j)=>update(max===1?[spots[j]]:max===2?[spots[i],spots[j]]:add(add(ps,spots[i]),spots[j]))}>
        <Grid tool={t} ps={ps} layer={layer}/>
      </DotBoard>
    </>}
    <div data-paper-nav className="bk-math-options">
      {!showing&&<>
        <button type="button" disabled={disabled||!ps.length} onClick={()=>update(ps.slice(0,-1))}>撤回一点</button>
        <button type="button" disabled={disabled||!ps.length} onClick={()=>update([])}>重画</button>
      </>}
      {(count||showing)&&controls.map((s,k)=><button key={s} type="button" aria-pressed={layer===k+1}
        disabled={!showing&&ps.length<3} onClick={()=>set(layer===k+1?0:k+1)}>{s}</button>)}
    </div>
    {count&&layer>0&&<div data-paper-nav style={{fontSize:'0.9em'}}>绿色是内部点，橙色是边界点</div>}
  </div>;
}
