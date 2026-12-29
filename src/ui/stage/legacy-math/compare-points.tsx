/** 两侧各走一遍，再翻折查整个轮廓。滑块只办翻折或平推，数格留给孩子。 */
import {useId,useState} from 'react';
import {comparison,type ComparePoints} from '../../../schema/legacy-math/compare-points.ts';
import type {Point} from '../../../schema/book-lesson-story.ts';
const navy='#164c72',teal='#007365',gold='#b7480b';
const ramp=(x:number)=>Math.min(1,Math.max(0,x));
function Plot({tool,progress=0,move}:{tool:ComparePoints;progress?:number;move:number}){
  const {place,scale,contour,w,h,a,b,axis,names,gap}=comparison(tool);
  const id=useId(),[x,y]=place([0,0]),[u,v]=place([w,h]),ax=place([axis??0,0])[0];
  const points=contour.map(place).join(' '),piece=<polygon points={points} fill="#6acbb4" fillOpacity=".5" stroke={teal} strokeWidth="3" strokeLinejoin="round"/>;
  const measure=(p:Point,end:number,i:number)=>{
    const [l,d]=place(p),to=place([end,p[1]])[0],amount=ramp(progress-i-1);
    const side=Math.sign(to-l);
    return <g key={i} stroke={i?teal:gold} strokeWidth="4" fill="none">
      <path d={'M'+l+' '+d+'H'+(l+amount*(to-l))}/>
      {Array.from({length:Math.round(amount*Math.abs(p[0]-end))},(_,j)=>
        <path key={j} d={'M'+(l+side*(j+1)*scale)+' '+(d-6)+'v12'}/>)}
    </g>;
  };
  return <>
    <g stroke="#b6cad8" strokeWidth="1.3">
      {Array.from({length:w+1},(_,i)=><path key={i} d={'M'+place([i,0])[0]+' '+y+'V'+v}/>)}
      {Array.from({length:h+1},(_,i)=><path key={i} d={'M'+x+' '+place([0,i])[1]+'H'+u}/>)}
    </g>
    <polygon points={points} fill="#92c2e6" fillOpacity=".32" stroke={navy} strokeWidth="3" strokeLinejoin="round"/>
    {axis?<><clipPath id={id}><rect x={x} y={y} width={ax-x} height={v-y}/></clipPath>
      {move>0&&<g transform={'translate('+ax+' 0) scale('+Math.cos(Math.PI*move)+' 1) translate('+(-ax)+' 0)'}>
        <g clipPath={'url(#'+id+')'}>{piece}</g>
      </g>}
      <path d={'M'+ax+' '+(y-14)+'V'+(v+14)} stroke="#bb4062" strokeWidth="3" strokeDasharray="9 5"/>
    </>:<>
      <polygon points={points} transform={'translate('+gap*scale+' 0)'} fill="none" stroke={teal} strokeWidth="3" strokeDasharray="6 5"/>
      {move>0&&<g transform={'translate('+gap*scale*move+' 0)'}>{piece}</g>}
    </>}
    {measure(a,axis??b[0],0)}
    {axis?measure(b,axis,1):measure(contour[2],contour[2][0]+gap,1)}
    {[a,b].map((p,i)=>{
      const [l,d]=place(p);
      return <g key={i}><circle cx={l} cy={d} r="6" fill={i?teal:gold}/>
        <text x={l+(axis?i?20:-20:0)} y={d-9} fontSize="26" textAnchor="middle" fill={navy}>{names[i]}</text></g>;
    })}
  </>;
}
export function ComparePointsPicture({tool,step,fraction}:{tool:ComparePoints;step:number;fraction:number}){
  const p=step+fraction;
  return <Plot tool={tool} progress={p} move={ramp(p-3)}/>;
}
export function ComparePointsLab({tool}:{tool:ComparePoints}){
  const [value,set]=useState(0);
  const {w,axis}=comparison(tool),width=axis?w*28+44:570;
  const label=axis?'沿虚线对折':'向右推一推';
  return <div data-paper-nav style={{width:'100%',maxWidth:640}}>
    <svg viewBox={[(800-width)/2,0,width,340].join(" ")} style={{maxHeight:300}} role="img" aria-label={tool.scene+'的两个点'}><Plot tool={tool} move={value/100}/></svg>
    <label style={{display:'flex',gap:10,alignItems:'center',justifyContent:'center'}}>{label}
      <input type="range" min="0" max="100" aria-label={label} value={value} style={{width:'56%',minHeight:44,touchAction:'none'}}
        onChange={e=>set(+e.target.value)}/>
    </label>
  </div>;
}
