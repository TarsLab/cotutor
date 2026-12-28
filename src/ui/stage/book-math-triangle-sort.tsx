/** 图的朝向与题面一致，按条件推断时不画可能引入额外特征的样图。勾选直接在原图和类别之间连线。 */
import type { MathPanel } from './book-math-pen.ts';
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
export function TriangleSortPicture({ pen, tool, step, fraction }: MathPanel<TriangleSort>) {
  const work=triangleTags(tool),{example,answers,choices,at}=work;
  return pen(0, {
    content: example?<TriangleFigure work={work} measure={step>0&&tool.mode!=='按角'}/>:pen(1, { content: String(tool.shape) }),
    content2: choices.map((s,i)=>{
        const y=at(i),n=answers.indexOf(s),f=n<0?0:Math.max(0,Math.min(step+fraction-n-1,1));
        return pen(2, { s, content: f>0&&pen(3, { d: 'M420 170L'+along([420,170],[544,y],f) }), y, active: f===1, s2: s });
      }),
  });
}
export function TriangleSortLab({tool,...props}:TagProps&{tool:TriangleSort}){
  const work=triangleTags(tool);
  return <TagLines {...props}>{work.example?
    <svg viewBox="44 45 372 250" aria-label="题中的三角形"><TriangleFigure work={work}/></svg>:
    <span>{String(tool.shape)}</span>}</TagLines>;
}
