/** 数月、比二月、拳峰和自制月历共用公历。手势的位置从各月天数、星期和石阶位置算出。 */
import { monthCells,monthLength } from './book-math-calendar.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
import { tap } from './book-lesson-story.ts';

export type Almanac=Extract<MathTool,{kind:'almanac'}>;
export function almanacList(n:number){
  const columns=n<=4?n:Math.ceil(n/Math.ceil(n/4)),rows=Math.ceil(n/columns);
  const w=Math.min(310,772/columns),h=Math.min(192,282/rows);
  return Array.from({length:n},(_,i)=>({
    x:400+(i%columns-(columns-1)/2)*w,y:189+(Math.floor(i/columns)-(rows-1)/2)*h,w,h,
  }));
}
export const knuckleSteps=Array.from({length:12},(_,i)=>{
  const peak=monthLength(2023,i+1)===31;
  return {x:49+i*62+(i>6?20:0),y:peak?101:187,peak};
});
export function sheetDays(y:number,m:number){
  return monthCells(y,m).map(c=>({...c,x:400+(c.col-3)*88,y:105+c.row*40}));
}
export function almanacDrawing({view:v}:Almanac,drawing:LessonLayout){
  const point=(p:{x:number;y:number},note:string)=>drawing.frames.push({phase:'group',action:tap(p.x,p.y),note});
  if(v.mode==='year'){
    const cells=almanacList(12);
    point(cells[11],'数月份');point(cells[0],'找出所有三十一天的月份');
    point(cells[3],'找出所有三十天的月份');point(cells[1],'单独看二月');
  }else if(v.mode==='february'){
    const list=almanacList(v.years.length);
    point(list[0],'看第一年二月的最后一天');point(list[1],'对比第二年二月的最后一天');
    if(list.length>2)point(list.at(-1)!,'对照各年二月，把相同天数的归在一起');
  }else if(v.mode==='knuckles'){
    point(knuckleSteps[0],'从高处的一月开始');point(knuckleSteps[6],'一高一低，数到七月');
    point(knuckleSteps[7],'八月回到起头的高处');point(knuckleSteps[11],'数到十二月，别忘二月特殊');
  }else{
    const days=sheetDays(v.year,v.month);
    point(days[0],'先找一号是星期几');point(days[6],'排满七天，星期就回到原来的那一列');
    point(days.at(-1)!,'排到这个月的最后一天');point(days[v.day-1],'圈出选好的日子');
  }
}

// 从孩子指定的星期起排，允许出现和实际月历不同的排法，核对时再翻出真实月历。
export function trialMonth(first:number,n:number){
  return Array.from({length:n},(_,i)=>({day:i+1,col:(first+i)%7,row:Math.floor((first+i)/7)}));
}
