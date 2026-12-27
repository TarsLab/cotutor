/** 同一张纸分别量、剪、转和折。示范和孩子操作共用顶点，辨形时不把横边或较短的边当作底。 */
import {tap,drag,swipe,type Point} from './book-lesson-story.ts';
import type {layout} from './book-lesson-layout.ts';
import type {Quad} from './book-math-quad-source.ts';
import {parallelPairs,rectangleSize} from './book-math-polygon.ts';
import {along,between} from './book-math-straight.ts';
export type {Quad};

export function quadFacts(ps:Point[]) {
  const pairs=parallelPairs(ps);
  const right=ps.filter(([x,y],i)=>{
    const [a,b]=ps[(i+1)%4],[c,d]=ps[(i+3)%4];
    return (a-x)*(c-x)+(b-y)*(d-y)===0;
  }).length;
  const [a,b,c,d]=ps;
  const horizontal=(b[0]-a[0])*(d[1]-c[1])===(b[1]-a[1])*(d[0]-c[0]);
  const equal=horizontal?between(a,d)===between(b,c):between(a,b)===between(c,d);
  const size=rectangleSize(ps);
  const name=pairs===0?'一般四边形':pairs===2?size?(size[0]===size[1]?'正方形':'长方形'):'平行四边形':
    right?'直角梯形':equal?'等腰梯形':'一般梯形';
  const mark=name==='直角梯形'?'○':name==='等腰梯形'?'✓':'不标';
  return {pairs,right,name,mark};
}
export const quadPaths={
  量长边:[[315,138],[575,138],[485,269],[225,269]],
  量斜边:[[315,138],[575,138],[485,269],[225,269]],
  转半圈:[[352,100],[529,100],[448,240],[271,240]],
  拼邻角:[[382,104],[614,104],[482,236],[250,236]],
  撕拼:[[375,74],[607,74],[541,266],[309,266]],
  折腰:[[295,64],[505,64],[621,276],[179,276]],
  拼尺:[[295,61],[505,61],[505,271],[295,271]],
  拼斜图:[[400,62],[587,62],[400,249],[213,249]],
} satisfies Record<string,Point[]>;
export function quadPoints(t:Quad):Point[] {
  return t.mode==='辨形'?t.points!:quadPaths[t.mode];
}
export function quadDrawing(t:Quad,plan:ReturnType<typeof layout>) {
  const p=quadPoints(t),[a,b,c,d]=p;
  const show=(i:number,j:number)=>plan.add('move',swipe(p[i],p[j]),undefined,'沿边从一个顶点看到另一个顶点');
  if(t.mode==='辨形'){
    show(0,1);show(2,3);show(1,2);show(3,0);
    return;
  }
  const mid=(a:Point,b:Point)=>along(a,b,.5);
  if(t.mode==='量长边'||t.mode==='量斜边'){
    const [l,r,u,v]=t.mode==='量长边'?[a,b,d,c]:[a,d,b,c];
    plan.add('ready',tap(...l),undefined,'固定圆规的一脚');
    plan.add('move',swipe(l,r),undefined,'另一脚落在这条边的另一端');
    plan.add('move',drag(mid(l,r),mid(u,v)),undefined,'保持开口平移到对边');
    plan.add('result',tap(...v),undefined,'看另一脚落到哪里');
  }else if(t.mode==='撕拼'||t.mode==='拼邻角'){
    plan.add('ready',swipe(mid(a,b),mid(c,d)),undefined,'从中间撕开');
    plan.add('move',drag(b,a),undefined,'平移右边一块');
    plan.add('result',tap(...d),undefined,'检查下端的两个角');
    plan.add('result',tap(...a),undefined,'检查上端的两个角');
  }else if(t.mode==='折腰'){
    plan.add('ready',swipe(mid(a,b),mid(c,d)),undefined,'找出上下两底的中点');
    plan.add('move',drag(d,c),undefined,'把左半边向右折');
    show(1,2);
    plan.add('result',tap(...c),undefined,'比较同一底上的两个角');
  }else{
    const cut=t.mode==='转半圈';
    plan.add('ready',cut?swipe(d,b):swipe(a,c),undefined,cut?'沿对角线剪开':'先看一把三角尺');
    plan.add('move',drag(cut?a:d,cut?c:b),undefined,cut?'把上面的一块转半圈':'把另一把绕公共边中点转半圈');
    plan.add('result',tap(...(cut?c:a)),undefined,'看看顶点落在哪里');
    plan.add('result',tap(...(cut?b:c)),undefined,'再检查另一端');
  }
}
