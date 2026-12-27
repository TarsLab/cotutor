/** 图的朝向与题面一致，按条件推断时不画可能引入额外特征的样图。勾选直接在原图和类别之间连线。 */
import {triangleTags,type TriangleSort} from '../../schema/book-math-triangle-sort.ts';
import {along,between} from '../../schema/book-math-straight.ts';
import {TagLines,type TagProps} from './book-math-tag-lines.tsx';

type Work=ReturnType<typeof triangleTags>;
export function TriangleFigure({work,measure}:{work:Work;measure?:boolean}){
  const {points:ps,info,equal}=work;
  const right=info.dots.indexOf(0);
  return <>
    <polygon points={ps.join(' ')} fill="#eaf6fc" stroke="#1c6aac" strokeWidth="5" strokeLinejoin="round"/>
    {right>=0&&[right].map(i=>{
      const a=ps[i],b=ps[(i+1)%3],c=ps[(i+2)%3];
      const u=along(a,b,18/between(a,b)),v=along(a,c,18/between(a,c));
      return <path key={i} d={'M'+u+'l'+(v[0]-a[0])+' '+(v[1]-a[1])+'L'+v} stroke="#a04412" strokeWidth="4" fill="none"/>;
    })}
    {measure&&ps.map((p,i)=>{
      if(!equal&&!info.sides.some((s,j)=>j!==i&&s===info.sides[i]))return;
      const q=ps[(i+1)%3],[x,y]=along(p,q,.5),u=11*(q[1]-p[1])/between(p,q),v=11*(p[0]-q[0])/between(p,q);
      return <line key={i} x1={x-u} y1={y-v} x2={x+u} y2={y+v} stroke="#006753" strokeWidth="5"/>;
    })}
  </>;
}
export function TriangleSortPicture({tool,step,fraction}:{tool:TriangleSort;step:number;fraction:number}){
  const work=triangleTags(tool),{example,answers,choices,at}=work;
  return <g fill="#244d68" textAnchor="middle">
    {example?<TriangleFigure work={work} measure={step>0&&tool.mode!=='按角'}/>:<text x="232" y="180" fontSize="30">{String(tool.shape)}</text>}
    {choices.map((s,i)=>{
      const y=at(i),n=answers.indexOf(s),f=n<0?0:Math.max(0,Math.min(step+fraction-n-1,1));
      return <g key={s}>
        {f>0&&<path d={'M420 170L'+along([420,170],[544,y],f)} stroke="#057465" strokeWidth="5" fill="none"/>}
        <rect x="544" y={y-25} width="211" height="50" rx="10" fill={f===1?'#cdeee7':'#e9f2fb'}/>
        <text x="650" y={y+10} fontSize="30">{s}</text>
      </g>;
    })}
  </g>;
}
export function TriangleSortLab({tool,...props}:TagProps&{tool:TriangleSort}){
  const work=triangleTags(tool);
  return <TagLines {...props}>{work.example?
    <svg viewBox="44 45 372 250" aria-label="题中的三角形"><TriangleFigure work={work}/></svg>:
    <span>{String(tool.shape)}</span>}</TagLines>;
}
