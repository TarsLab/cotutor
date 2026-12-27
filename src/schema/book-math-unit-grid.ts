/**
 * 比面积时让纸片、方格、手势共用同一个比例。换单位时右图行列同时加倍，纸片自身的大小保持不变。
 * 重叠时统一按左上角对齐，保留两片没被盖住的部分供孩子比较。
 */
import { drag,swipe,tap,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type UnitGrid=Extract<MathTool,{kind:'unitGrid'}>;
export function surfacePair(t:UnitGrid){
  const change=t.mode==='换单位', [a,b]=t.left, [c,d]=t.right;
  const unit=Math.min(315/Math.max(a,change?a:c),234/Math.max(b,change?b:d));
  const top=195-Math.max(b,change?b:d)*unit/2;
  function paper(n:number,m:number,x:number,scale:number){
    const size=unit/scale,w=n*size,h=m*size;
    const start=x-w/2;
    const corner:Point=[start+size/2,top+size/2];
    const last:Point=[start+w-size/2,top+h-size/2];
    const center:Point=[x,top+h/2];
    return {x:start,y:top,n,m,size,w,h,corner,last,center};
  }
  const left=paper(a,b,215,1),right=paper(c,d,585,change?2:1);
  const joint=400-Math.max(left.w,right.w)/2;
  return {left,right,joint,unit,top};
}

export function unitGridActions(t:UnitGrid){
  const {left:l,right:r,joint:x,unit:s,top:y}=surfacePair(t);
  if(t.mode==='重叠')return [
    [drag(r.center,[x+r.w/2,r.center[1]]),'重叠'],
    [tap(x+(l.w+r.w)/2,l.center[1]),'看右边'],
    [tap(x+r.w/2,y+(l.h+r.h)/2),'看下面'],
  ] as const;
  const change=t.mode==='换单位';
  return [
    [swipe(l.corner,l.last),change?'铺大格':'铺第一张'],
    [swipe(r.corner,r.last),change?'铺小格':'铺第二张'],
    [change?drag(l.corner,[r.x+s/2,y+s/2]):tap(...r.last),change?'比一格':'对照'],
  ] as const;
}
export function unitGridDrawing(t:UnitGrid,plan:LessonLayout){
  for(const [action,note] of unitGridActions(t))
    plan.frames.push({phase:action.gesture==='drag'?'move':'group',action,note});
}
