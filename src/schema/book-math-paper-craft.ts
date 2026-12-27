/**
 * 实物操作课的折痕、三角尺、信封。翻角以对角折痕为轴，轴上的点不动。
 * 两种三角尺都用自己的两条直角边定位，避免把两把不同型号的尺拼到一起。
 */
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';
import { drag,tap,type Point } from './book-lesson-story.ts';
import { along } from './book-math-straight.ts';
export type Craft=Extract<MathTool,{kind:'paperCraft'}>;
export const pinches:Point[]=[[268,38],[532,38],[532,302],[268,302]];
export function tucked(p:Point,t:number):Point {
  const [x,y]=p;
  return along(p,[x+(x<400?70:-70),y+(y<170?70:-70)],(1-Math.cos(t*Math.PI))/2);
}
export function paperOutline(stage:number) {
  return pinches.flatMap((p,i):Point[]=>{
    if(stage<=i)return [p];
    const q=tucked(p,1),a:Point=[p[0],q[1]],b:Point=[q[0],p[1]];
    return i%2?[b,a]:[a,b];
  });
}
export function rulers(t:Craft,progress:number) {
  const h=202,w=t.model==='等腰尺'?h:h*Math.sqrt(3);
  const left=400-w/2,right=400+w/2,d=142*(1-progress);
  const a:Point[]=[[left,69],[left,271],[right,271]];
  const b:Point[]=[[left+d,69],[right+d,69],[right+d,271]];
  return {a,b};
}
export function craftActions(t:Craft){
  switch(t.model){
    case '折角':return pinches.map((p,i)=>({action:drag(p,tucked(p,1)),text:'折第'+(i+1)+'个角'}));
    case '折方形':return [
      {action:drag([220,52],[456,288]),text:'让短边贴住长边'},
      {action:drag([578,200],[334,200]),text:'把余条折到背面'},
      {action:drag([456,288],[220,52]),text:'打开斜折痕'},
    ];
    case '信封':return [
      {action:tap(542,156),text:'看露出来的部分'},
      {action:drag([424,162],[238,162]),text:'先看一种可能'},
      {action:drag([238,162],[424,162]),text:'重新遮住'},
      {action:drag([424,162],[238,162]),text:'再看另一种可能'},
    ];
    default:{
      const {a,b}=rulers(t,0);
      return [
        {action:tap(...a[1]),text:'辨认两把相同的尺'},
        {action:drag(b[1],rulers(t,1).b[1]),text:'把两条斜边对齐'},
        {action:tap(...a[0]),text:'检查外面的四个角'},
      ];
    }
  }
}
export function craftDrawing(t:Craft,plan:LessonLayout){
  for(const {action,text}of craftActions(t))plan.frames.push({phase:action.gesture==='tap'?'ready':'move',action,note:text});
}
