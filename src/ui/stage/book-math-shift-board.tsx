/** 给平移中的物体保留原位置。学生逐格操作、可退回路线中任意一步，起点不计入路程。 */
import type { MathPanel } from './book-math-pen.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import {along} from '../../schema/book-math-straight.ts';
import {readShift,shiftWork,shiftInside,type ShiftBoard} from '../../schema/book-math-shift-board.ts';

const ink='#264964',gold='#a9450a',green='#006b62';
const arrow='M0 -1.5L1.5 .5H.5V1.5H-.5V.5H-1.5Z';
const boat='M-.5 -1.5L.5 -.5L-.5 .5Z M-1.5 .5H1.5L.5 1.5H-.5Z';
function Token({tool,food=false}:{tool:ShiftBoard;food?:boolean}){
  if(food){
    if(tool.item==='熊猫')return <path d="M-.28 -.38L.12 .4M.18 .14Q.03 -.35 .43 -.4Q.4 .01 .18 .14M-.1 .03Q-.22 -.23 -.48 -.18Q-.36 .11 -.1 .03" stroke="#357037" fill="#97c95a" strokeWidth=".07"/>;
    if(tool.item==='松鼠')return <g transform="rotate(-24)"><ellipse rx=".28" ry=".42" fill="#854327"/><path d="M0 -.3V-.48M-.25 -.21L.21 .21M-.25 .07L.04 .36M.23 -.24L-.23 .22M.24 .04L-.05 .35" stroke="#f9c67e" strokeWidth=".06"/></g>;
    return <path transform="rotate(-24)" d="M-.27 -.11C-.33 -.41 -.62 -.15 -.4 0C-.6 .18 -.29 .4 -.27 .1H.27C.33 .41 .62 .15 .4 0C.6 -.18 .29 -.4 .27 -.11Z" stroke="#835126" fill="#ffe6ad" strokeWidth=".055"/>;
  }
  const panda=tool.item==='熊猫',dog=tool.item==='小狗';
  return <g strokeWidth=".04" stroke="#482f28">
    {[-1,1].map(x=><ellipse key={x} cx={x*.31} cy={dog?0:-.26} rx=".15" ry={dog?.28:.16} fill={panda?'#142c38':'#87482d'}/>)}
    <circle r=".36" fill={panda?'white':dog?'#e9bf85':'#da7137'}/>
    {[-1,1].map(x=><circle key={x} cx={x*.15} cy="-.04" r={panda?.096:.048} fill="#142c38"/>)}
    <ellipse cy=".13" rx=".085" ry=".05" fill="#202d35"/>
  </g>;
}
function Surface({tool,position,trail,select}:{tool:ShiftBoard;position:Point;trail:Point[];select?:(v:number)=>void}){
  const {start,goal,width,height,len,boat:sail,food,anchor}=shiftWork(tool);
  const at=([x,y]:Point):Point=>[x+len/2,y+len/2];
  const pos=(p:Point)=>'translate('+at(p).join(' ')+')';
  const shape=sail?boat:arrow;
  return <>
    <g stroke="#90bfd4" strokeWidth=".045">
      {Array.from({length:width+1},(_,i)=><path key={i} d={'M'+i+' 0v'+height}/>)}
      {Array.from({length:height+1},(_,i)=><path key={i} d={'M0 '+i+'h'+width}/>)}
    </g>
    {food?<g transform={pos(goal)}><Token tool={tool} food/></g>:(sail?[0,11,14]:[goal[0]]).map(x=>
      <g key={x} transform={pos([x,goal[1]])}>
        <path d={shape} fill="none" stroke={ink} strokeWidth=".09" strokeDasharray=".18 .13"/>
        {select&&sail&&<rect x="-1.48" y="-1.48" width="2.96" height="2.96" fill="transparent" role="button"
          tabIndex={0} aria-label={'虚线帆船'+([0,11,14].indexOf(x)+1)} onClick={()=>select(x)}
          onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(x);}}}/>}
      </g>)}
    {!food&&<path d={shape} transform={pos(start)} fill="#c0e1f2" fillOpacity=".7" stroke={ink} strokeWidth=".07"/>}
    {trail.length>0&&<polyline points={[start,...trail].map(anchor).join(' ')} stroke={green} fill="none"
      strokeWidth=".1" strokeDasharray=".2 .1" pointerEvents="none"/>}
    <g transform={pos(position)} style={{pointerEvents:'none'}}>
      {food?<Token tool={tool}/>:<path d={shape} stroke={gold} strokeWidth=".07" fill={sail?'#f091a1':'#faab37'}/>}
    </g>
    {!food&&<circle cx={anchor(position)[0]} cy={anchor(position)[1]} r=".15" fill={green} pointerEvents="none"/>}
  </>;
}
export function ShiftBoardPicture({ pen, tool, step, fraction }: MathPanel<ShiftBoard>) {
  const {width,height,scale,steps,goal,start,demo,food}=shiftWork(tool);
  const p=step+fraction;
  const trail=steps.map(({a,b},i)=>along(a,b,Math.min(1,Math.max(0,p-1-i))));
  const position=p<1?start:step>steps.length?goal:trail[Math.max(0,step-1)];
  return <>
    {pen(0, {
      transform: 'translate(400 170) scale('+scale+') translate('+(-width/2)+' '+(-height/2)+')',
      content: <Surface tool={tool} position={position} trail={trail.slice(0,step)}/>,
    })}
    {pen(1, {
      ink, content: food&&pen(2, { item: tool.item, food }),
      content2: demo.map((s,i)=>p>=i+2&&pen(3, { i, active: width===20, y: width===20?300:150+i*48, s })),
    })}
  </>;
}
const dirs:Point[]=[[-1,0],[0,-1],[0,1],[1,0]];
export function ShiftBoardLab({tool,id,ink,disabled,onChange}:{
  tool:ShiftBoard;id:string;ink:Point[][];disabled:boolean;onChange(v:Point[][]):void
}){
  const {width,height,start,boat}=shiftWork(tool),list=readShift(tool,ink)??[],p=list.at(-1)??start;
  const select=(x:number)=>{
    const [a,b]=start;
    onChange([Array.from({length:Math.abs(x-a)},(_,i):Point=>[a+Math.sign(x-a)*(i+1),b])]);
  };
  return <div data-paper-cell={id} style={{width:'100%',maxWidth:boat?716:464}}>
    <svg viewBox={'-.15 -.15 '+(width+.3)+' '+(height+.3)} role="group" aria-label={boat?'点虚线帆船涂色':'平移方格纸'}>
      <Surface tool={tool} position={p} trail={list} select={disabled?undefined:select}/>
    </svg>
    <div className="bk-math-options">
      {dirs.map(([x,y],i)=>{
        const q:Point=[p[0]+x,p[1]+y];
        return boat&&y?null:<button key={i} type="button" aria-label={'向'+'左上下右'[i]+'移一格'}
          disabled={disabled||list.length>=120||!shiftInside(tool,q)} onClick={()=>onChange([[...list,q]])}>{'←↑↓→'[i]}</button>;
      })}
      <button type="button" disabled={disabled||!list.length} onClick={()=>onChange(list.length>1?[list.slice(0,-1)]:[])}>退一格</button>
      <button type="button" disabled={disabled||!list.length} onClick={()=>onChange([])}>回原处</button>
    </div>
  </div>;
}
