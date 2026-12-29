/** 点阵、看图分类和给老师的说明共用顶点判定。比较整数点积和边长平方，斜放的直角和等腰也没有舍入误差。 */
import type {Point} from '../book-lesson-story.ts';
export const triangleTasks=['两种三角形','锐角三角形','直角三角形','钝角三角形','等腰三角形','锐角等腰三角形','等腰直角三角形'] as const;

export function triangleInfo(ps:Point[]){
  if(ps.length!==3)return;
  const [[x,y],[u,v],[w,h]]=ps;
  if((u-x)*(h-y)===(w-x)*(v-y))return;
  const sides=ps.map(([a,b],i)=>{
    const [c,d]=ps[(i+1)%3];
    return (a-c)**2+(b-d)**2;
  });
  const dots=ps.map((_,i)=>sides[i]+sides[(i+2)%3]-sides[(i+1)%3]);
  const min=Math.min(...dots);
  const kind=min===0?'直角三角形':min<0?'钝角三角形':'锐角三角形';
  const count=new Set(sides).size;
  const description=kind+'，'+['','三条边一样长','有两条边一样长','三条边长都不同'][count];
  return {sides,dots,kind,description,isosceles:count<3,equilateral:count===1};
}
