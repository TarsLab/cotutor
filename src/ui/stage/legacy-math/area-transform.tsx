/** 按同一比例展示整个运动区，原来的轮廓可留作虚线。拖慢或倒放时，每个片块都保持形状。 */
import {useMemo,useState} from 'react';
import type {Point} from '../../../schema/book-lesson-story.ts';
import {transformed,type AreaTransform} from '../../../schema/legacy-math/area-transform.ts';
const ink='#204763',teal='#087960',red='#ad412b';
type Task=AreaTransform['task'];
function bounds(task:Task){
  const ps=Array.from({length:51},(_,i)=>transformed(task,i/50).tiles.flatMap(s=>s.shape)).flat();
  const xs=ps.map(p=>p[0]),ys=ps.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys);
  const scale=Math.min(624/(x1-x0),241/(y1-y0));
  const at=([x,y]:Point):Point=>[400+(x-(x0+x1)/2)*scale,165-(y-(y0+y1)/2)*scale];
  return {at,x0,x1,y0,y1};
}
function Puzzle({task,t,ghost,guide=true,plain=false}:{
  task:Task;t:number;ghost:boolean;guide?:boolean;plain?:boolean;
}){
  const {at,x0,x1,y0,y1}=useMemo(()=>bounds(task),[task]);
  const initial=transformed(task,0),{tiles,height,grid}=transformed(task,t);
  const [top,foot]=height?.map(at)??[],double=!!tiles[1]?.copy;
  const shape=(points:Point[])=>points.map(at).join(' ');
  const l=Math.ceil(x0-1e-8),r=Math.floor(x1+1e-8),u=Math.floor(y1+1e-8),b=Math.ceil(y0-1e-8);
  const rows=Array.from({length:u-b+1},(_,i)=>i+b);
  const cols=Array.from({length:r-l+1},(_,i)=>i+l);
  return <g strokeLinejoin="round" textAnchor="middle">
    {ghost&&<g stroke="#698ba1" strokeWidth="3" strokeDasharray="8 6" fill="none">
      {initial.tiles.map((s,i)=>!s.copy&&<polygon key={i} points={shape(s.shape)}/>)}
    </g>}
    {tiles.map(({shape:ps,copy,moving},i)=>(!copy||!plain)&&<polygon key={i} points={shape(ps)}
      stroke={copy?'#aa6623':ink} fill={plain?'#acddf4':moving?i===2?'#91dacc':'#ffc976':'#acddf4'}
      fillOpacity={copy&&t<1 ? 0.52:1} strokeWidth="4"/>)}
    {grid&&guide&&<g stroke="#2c6b78" opacity=".45" strokeWidth="1.35">
      {rows.map(y=><path key={y} d={'M'+at([l,y])+'L'+at([r,y])}/>)}
      {cols.map(x=><path key={x} d={'M'+at([x,b])+'L'+at([x,u])}/>)}
    </g>}
    {top&&foot&&guide&&<g fill="none" stroke={red} strokeWidth="3.5">
      <path strokeDasharray="8 5" d={'M'+top+'L'+foot}/>
      <path d={'M'+foot+'h13v-13h-13'}/>
    </g>}
    {task==='拉框'&&tiles[0].shape.map((p,i)=>{const [x,y]=at(p);return <circle key={i} cx={x} cy={y} r="7" fill={ink}/>;})}
    {!plain&&<text x="400" y="32" fontSize="26" fill={teal}>
      {double?'用了两块一样的纸':task==='拉框'?'四边保持原长':task==='滑动顶点'?'沿平行线移动':task==='改变上底'?'下底和高保持不变':'只用原来的一块'}
    </text>}
  </g>;
}
export function AreaTransformPicture({tool,step,fraction}:{tool:AreaTransform;step:number;fraction:number}){
  const p=step+fraction;
  return <Puzzle task={tool.task} t={Math.min(1,Math.max(0,p-2))} ghost={p>2&&p<4} guide={p>=1} plain={p<1.8}/>;
}
export function AreaTransformLab({tool:{task}}:{tool:AreaTransform}){
  const [amount,move]=useState(task==='改变上底'?48:0),[guide,show]=useState(true),[ghost,trace]=useState(true);
  const hasGuide=!!transformed(task,0).height||!!transformed(task,0).grid;
  return <div style={{width:'100%',maxWidth:646}} data-paper-nav>
    <svg viewBox="36 0 728 316" role="img" aria-label="逐步移动图形">
      <Puzzle task={task} guide={guide} t={amount/100} ghost={ghost}/>
    </svg>
    <input aria-label="慢慢移动" type="range" min="0" max="100" value={amount} style={{display:'block',width:'86%',margin:'12px auto',accentColor:teal}}
      onChange={e=>move(+e.target.value)}/>
    <div className="bk-math-options">
      <button type="button" onClick={()=>move(0)}>回到开头</button>
      <button type="button" onClick={()=>move(100)}>移到末尾</button>
      <button type="button" aria-pressed={ghost} onClick={()=>trace(!ghost)}>原来位置</button>
      {hasGuide&&<button type="button" aria-pressed={guide} onClick={()=>show(!guide)}>辅助线</button>}
    </div>
  </div>;
}
