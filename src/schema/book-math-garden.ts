/**
 * 两块矩形地在角上相叠。重叠处改成花坛后，两片草地各少一份。
 * 外围栅栏只围最外面，缺掉的两对边平移到外框后仍和原来等长。
 */
import { tap,drag,swipe,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type Garden=Extract<MathTool,{kind:'garden'}>;
export function gardenMeasures(t:Garden){
  const {width:w,height:h,side:s,flower:f}=t;
  const length=w+s-f,breadth=h+s-f,bed=f*f,left=w*h-bed,right=s*s-bed;
  return {length,breadth,bed,left,right,grass:left+right,fence:2*(length+breadth)};
}
export function gardenPlot(t:Garden){
  const {length,breadth}=gardenMeasures(t);
  const {width:w,side:s,flower:f}=t,x=w-f,y=s-f;
  const unit=Math.min(472/length,232/breadth);
  const at=(a:number,b:number):Point=>[400+(a-length/2)*unit,168+(b-breadth/2)*unit];
  const a=at(0,y),b=at(x,y),c=at(x,0),d=at(length,0),e=at(length,s),j=at(w,s),k=at(w,breadth),l=at(0,breadth);
  const perimeter=[a,b,c,d,e,j,k,l,a];
  const left=[a,b,at(x,s),j,k,l],right=[b,c,d,e,j,at(w,y)];
  const bed=[b,at(w,y),j,at(x,s)];
  const shifted=(u:number,v:number)=>[
    [at(0,y*(1-u)),at(x,y*(1-u))],[at(x*(1-u),y),at(x*(1-u),0)],
    [c,d],[d,e],[at(length,s+(breadth-s)*v),at(w,s+(breadth-s)*v)],
    [at(w+(length-w)*v,s),at(w+(length-w)*v,breadth)],[k,l],[l,a],
  ];
  return {at,unit,x,y,perimeter,left,right,bed,shifted};
}
export function gardenMoves(t:Garden){
  const {x,y,at}=gardenPlot(t),{length:l,breadth:h}=gardenMeasures(t);
  const {width:w,side:s}=t;
  return t.ask==='草坪'?[
    [tap(...at((x+w)/2,(y+s)/2)),'找花坛'],
    [tap(...at(x/2,(y+h)/2)),'看左下的草地'],
    [tap(...at((w+l)/2,s/2)),'看右上的草地'],
    [tap(...at((x+w)/2,(y+s)/2)),'留下两片绿地'],
  ] as const:[
    [tap(...at(0,h)),'绕外边走'],
    [drag(at(x/2,y),at(x/2,0)),'移左上两段'],
    [drag(at(w,(s+h)/2),at(l,(s+h)/2)),'移右下两段'],
    [swipe(at(0,h),at(l,h)),'看外框长宽'],
  ] as const;
}
export function gardenDrawing(t:Garden,plan:LessonLayout){
  for(const [action,note] of gardenMoves(t))plan.frames.push({phase:action.gesture==='tap'?'group':'move',action,note});
}
