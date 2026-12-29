/** 按对边上的两个端点显出合并后的三角形。试数时可以逐个保留发现的点对，再选同一对不会重复记。 */
import {useState} from 'react';
import {countFan,type CountTriangles} from '../../../schema/legacy-math/count-triangles.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
const colors=['#036586','#9b4612','#157055','#6542a0'];
function Highlight({tool,choice,found,done,lab}:{tool:CountTriangles;choice:number[];found:Point[];done?:boolean;lab?:boolean}){
  const {from,pts,groups,line}=countFan(tool),[a,b]=choice;
  return <g fontSize="28" textAnchor="middle" strokeLinejoin="round">
    <polygon points={[from,pts[0],pts.at(-1)].join(' ')} fill="#eef6ff" stroke="#254a67" strokeWidth="4"/>
    {pts.map(([x,y],i)=><g key={i}>
      <path d={'M'+from+'L'+pts[i]} fill="none" stroke="#254a67" strokeWidth="3"/>
      <circle cx={x} cy={y} r={choice.includes(i)?10:5} fill={choice.includes(i)?'#dc6417':'#254a67'}/>
      <text x={x+24} y={y-4} fill="#244458">{i+1}</text>
    </g>)}
    {b!==undefined&&<polygon points={[from,pts[a],pts[b]].join(' ')} fill={colors[b-a-1]} fillOpacity=".22" stroke={colors[b-a-1]} strokeWidth="7"/>}
    {!lab&&groups.map((_,i)=>{
      const y=62+i*62,seen=found.filter(([p,q])=>q-p===i+1);
      return <g key={i} fill={colors[i]}>
        <text x="556" y={y}>跨{i+1}段</text>
        {seen.map(([p,q],j)=><text key={j} x={622+j*47} y={y} fontSize="22">{p+1}–{q+1}</text>)}
      </g>;
    })}
    {!lab&&<text x="400" y="316" fill="#163c60">{done?line:'选右边的两个点，连到左下角'}</text>}
  </g>;
}
export function CountTrianglesPicture({tool,step,fraction}:{tool:CountTriangles;step:number;fraction:number}){
  const {pairs}=countFan(tool);
  const n=Math.max(0,step-1+(fraction>=1?1:0));
  return <Highlight tool={tool} found={pairs.slice(0,n)} choice={pairs[n-1]??[]} done={n>pairs.length}/>;
}
export function CountTrianglesLab({tool}:{tool:CountTriangles}){
  const [choice,set]=useState<number[]>([]),[found,record]=useState<Point[]>([]);
  function pick(i:number){
    if(choice.length!==1){set([i]);return;}
    if(i===choice[0]){set([]);return;}
    const p:Point=[Math.min(i,choice[0]),Math.max(i,choice[0])];
    if(!found.some(([a,b])=>a===p[0]&&b===p[1]))record([...found,p]);
    set(p);
  }
  return <div className="bk-math-options" data-paper-nav style={{width:'100%',maxWidth:650}}>
    <svg viewBox="40 0 475 290" role="img" aria-label="试着用两条线围成三角形" style={{width:'100%'}}>
      <Highlight tool={tool} found={found} choice={choice} lab/>
    </svg>
    <div style={{width:'100%',textAlign:'center',fontSize:16}}>选右边的两个点，连到左下角</div>
    {countFan(tool).pts.map((_,i)=><button type="button" key={i} aria-pressed={choice.includes(i)}
      onClick={()=>pick(i)}>点{i+1}</button>)}
    <button type="button" onClick={()=>{record([]);set([]);}}>重新数</button>
    <div style={{width:'100%',lineHeight:1.7,fontSize:17}} aria-live="polite">
      {countFan(tool).groups.map((_,i)=>{
        const texts=found.filter(([p,q])=>q-p===i+1).map(([p,q])=>(p+1)+'–'+(q+1));
        return texts.length>0&&<div key={i} style={{color:colors[i]}}>跨{i+1}段　{texts.join('　')}</div>;
      })}
    </div>
  </div>;
}
