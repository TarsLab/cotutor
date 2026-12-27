/**
 * 放假从第一天数到最后一天，两端都算。只给了生产日期与天数时，先约定哪天算第一天。
 * 月历上的日期、手势和两个约定的演示都从开头、结尾的题设推算。
 */
import { calendarDate,daySerial,monthCells,type CivilDate } from './book-math-calendar.ts';
import { tap } from './book-lesson-story.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import type { MathTool } from './book-math-lesson.ts';
export type DateSpan=Extract<MathTool,{kind:'dateSpan'}>;
export function spanRange(t:{start:CivilDate;days?:number;stop?:CivilDate}){
  const first=daySerial(t.start),last=t.stop?daySerial(t.stop):first+t.days!;
  const [y,m]=calendarDate(last);
  return {first,last,months:12*(y-t.start[0])+m-t.start[1]+1};
}
export function spanSheets(t:DateSpan){
  const {first,last,months}=spanRange(t);
  const width=Math.min(444,744/months),stride=width/7;
  return Array.from({length:months},(_,i)=>{
    const index=t.start[1]-1+i,year=t.start[0]+Math.floor(index/12),month=index%12+1;
    const center=400+(i-(months-1)/2)*(width+15);
    const cells=monthCells(year,month).map(c=>({...c,x:center+(c.col-3)*stride,y:112+c.row*38}));
    return {year,month,width,stride,center,cells,selected:cells.filter(c=>c.serial>=first&&c.serial<=last)};
  });
}
export function dateSpanDrawing(t:DateSpan,plan:LessonLayout){
  const sheets=spanSheets(t),a=sheets[0].selected[0];
  plan.frames.push({phase:'ready',action:tap(a.x,a.y),note:'找题目给的第一天'});
  if(t.days){
    const b=sheets.flatMap(m=>m.selected)[1];
    plan.frames.push({phase:'group',action:tap(a.x,a.y),note:'把当天当作第一天，逐日数'},
      {phase:'group',action:tap(b.x,b.y),note:'把次日当作第一天，再数相同的天数'});
  }else{
    for(const {selected,month} of sheets){
      const end=selected.at(-1)!;
      plan.frames.push({phase:'group',action:tap(end.x,end.y),note:'数出'+month+'月在范围内的天数'});
    }
  }
}
