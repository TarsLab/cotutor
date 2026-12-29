/** 分类与举例只共享图形。举例题展示边长标记时不应加载分类连线控件。 */
import type {triangleTags} from '../../../schema/legacy-math/triangle-sort.ts';
import {along,between} from '../../../schema/legacy-math/straight.ts';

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
