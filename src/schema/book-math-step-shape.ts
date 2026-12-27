/**
 * 比较缺角、凹口、凸台与原长方形。供算周长和求剩余面积两处使用。
 * 平移的是边的副本，只在周长里多算两段竖边，面积始终按剪拼前后的面计算。
 */
import type { MathTool } from './book-math-lesson.ts';
import { drag, tap, swipe, type Point } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

export type StepShape = Extract<MathTool,{kind:'stepShape'}>;
export const stepRoles = ['周长','面积','比较','另答'] as const;
export function stepResults(t: StepShape) {
  const {width:w, height:h, span:s, depth:d, shape} = t;
  const extra = shape === '缺角' ? 0 : 2*d;
  return { 周长:2*(w+h)+extra, 面积:w*h+(shape==='凸台'?1:-1)*s*d,
    比较:extra?'右图长':'一样长', 另答:undefined };
}

export function stepPlot(t: StepShape) {
  const {width:w, height:h, span:s, depth:d, shape, mode} = t;
  const corner = shape==='缺角', rise=shape==='凸台', pair=mode==='比一比';
  const a=corner?0:(w-s)/2, b=a+s, y=rise?-d:d;
  const m=Math.min((pair?302:542)/w,225/(h+(rise?d:0)));
  const at=(x:number,v:number):Point=>[(pair?590:400)+(t.right?-1:1)*(x-w/2)*m,164+(v-(h+(rise?y:0))/2)*m];
  const base=[at(0,0),at(w,0),at(w,h),at(0,h)];
  const points=[...corner?[]:[at(0,0),at(a,0)],at(a,y),at(b,y),at(b,0),at(w,0),at(w,h),at(0,h)];
  const cut=[at(a,0),at(b,0),at(b,y),at(a,y)];
  return {at,a,b,y,corner,rise,pair,base,points,cut,m};
}
export function stepActions(t:StepShape) {
  const {at,a,b,y,corner,pair}=stepPlot(t);
  const {width:w,height:h,mode}=t,x=(a+b)/2;
  const moves = [];
  if(mode==='剪去一块'||mode==='补成整块'){
    moves.push({action:tap(...at(w*.6,h*.9)),note:'先看完整的长方形'});
    moves.push({action:tap(...at(x,y/2)),note:'找出缺掉的部分'});
    moves.push({action:tap(...at(w*.6,h*.9)),note:'去掉小块，保留剩下的面'});
    if(mode==='补成整块')return moves;
  }else if(mode==='分成两块')return [
    {action:swipe(at(b,y),at(b,h)),note:'沿竖边向下延长分成两个长方形'},
    {action:tap(...at((w+b)/2,h/2)),note:'看高一些的长方形'},
    {action:tap(...at(x,(h+y)/2)),note:'再看低一些的长方形'},
  ];
  if(mode!=='剪去一块'){
    const start=at(w/2,h);
    moves.push({action:tap(start[0]-(pair?380:0),start[1]),note:'对准相同的一条边'});
  }
  moves.push({action:drag(at(x,y),at(x,0)),note:'平移横边，补齐一条边'});
  moves.push(corner?
    {action:drag(at(b,y/2),at(0,y/2)),note:'平移竖边，补齐另一条边'}:
    {action:tap(...at(b,y/2)),note:'检查多出的两段竖边'});
  return moves;
}
export function stepShapeDrawing(t:StepShape,plan:LessonLayout){
  stepActions(t).forEach(({action,note},i)=>plan.frames.push({phase:i===0?'ready':action.gesture==='tap'?'group':'move',action,note}));
}
