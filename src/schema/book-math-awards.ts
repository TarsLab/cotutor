/** 同一人可以在两份名单上，表格里的序号只在本项比赛内使用。先按班筛选，再按姓名去重。 */
import { tap,swipe,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';

export type Awards=Extract<MathTool,{kind:'awards'}>;
export function awardGroups(t:Awards,room:number){
  const groups=t.events.map(e=>e.names.filter(p=>p.room===room).map(p=>p.name));
  const common=groups.length===2?groups[0].filter(n=>groups[1].includes(n)):[];
  return {groups,common,total:new Set(groups.flat()).size};
}
export function awardPoint(index:number,row:number):Point{
  return [86+125*(index%6),98+row*161+Math.floor(index/6)*49];
}
export function awardsDrawing(t:Awards,plan:LessonLayout){
  t.events.forEach(({event},i)=>{
    plan.frames.push({phase:'ready',action:tap(400,28+161*i),note:'先核对'+event+'这张表'});
    plan.frames.push({phase:'group',action:swipe(awardPoint(0,i),awardPoint(5,i)),note:'读左边六人，筛选班级'});
    plan.frames.push({phase:'group',action:swipe(awardPoint(6,i),awardPoint(11,i)),note:'接着读右边六人，继续筛选班级'});
  });
  if(t.room)plan.frames.push({phase:'group',action:tap(400,184),note:'逐一核对两项比赛的获奖姓名'});
}
