/** 两条对角线上的点能表示同一条射线。答卷试点和跟学共用同一套去重规则，三角形则保留三个实际端点。 */
import type {layout} from '../book-lesson-layout.ts';
import {tap,type Point} from '../book-lesson-story.ts';

export const angleTypes=['锐角','钝角','直角'] as const;
export type RectangleCount={kind:'rectangleCount';angle:typeof angleTypes[number]};
export const corners:Point[]=[[86,61],[422,61],[422,271],[86,271],[254,166]];
export const letters='ABCDO';
const outer=[0,1,2,3],all=[...outer,4];
function sign(a:number,b:number,c:number){
  const [x,y]=corners[b],[p,q]=corners[a],[r,s]=corners[c];
  const u=p-x,v=q-y,w=r-x,z=s-y;
  return {cross:u*z-v*w,dot:u*w+v*z};
}
function typeOf(dot:number){return angleTypes[dot>0?0:dot<0?1:2]}

export function figureAt(triangle:boolean,indices:number[]){
  if(indices.length!==3||!indices.every(n=>all.includes(n)))return;
  const [a,b,c]=indices;
  if(!sign(a,b,c).cross)return;
  const ray=(i:number)=>b!==4&&(i+2)%4===b&&i!==4?4:i;
  const pair=[ray(a),ray(c)].sort((x,y)=>x-y);
  const points=triangle?indices.slice().sort((x,y)=>x-y):[pair[0],b,pair[1]];
  const code=points.map(i=>letters[i]).join('');
  const dot=sign(a,b,c).dot;
  const angle=typeOf(triangle?Math.min(dot,sign(b,a,c).dot,sign(a,c,b).dot):dot);
  return {triangle,points,code,angle};
}
export type RectFigure=NonNullable<ReturnType<typeof figureAt>>;

export function rectWork(t:RectangleCount){
  const figures=(triangle:boolean)=>{
    const found=new Map<string,RectFigure>();
    for(const b of all)for(const a of all)for(const c of all){
      const f=figureAt(triangle,[a,b,c]);
      if(f?.angle===t.angle)found.set(f.code,f);
    }
    return [...found.values()];
  };
  const angles=figures(false),triangles=figures(true);
  const demo=[t.angle+' '+angles.length+' 个',t.angle+'三角形 '+triangles.length+' 个'];
  return {angles,triangles,steps:[...angles,...triangles],demo};
}

export function rectangleCountDrawing(t:RectangleCount,plan:ReturnType<typeof layout>){
  plan.add('ready',tap(...corners[4]),undefined,'先找四个角上的点和对角线的交点');
  for(const f of rectWork(t).steps){
    const spot=f.triangle ? f.points.reduce<Point>((p,i)=>[p[0]+corners[i][0]/3,p[1]+corners[i][1]/3],[0,0])
      : corners[f.points[1]];
    plan.add('count',tap(...spot),undefined,(f.triangle?'看三角形':'看中间的顶点，找角')+f.code);
  }
  plan.add('result',tap(627,193),undefined,'角和三角形分开计数，同一个图形只数一次');
}
