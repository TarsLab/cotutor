/**
 * 合表要保留同一个分类标准，整行或整列平移到对应的组。跟学指尖和文字中心共用一份格位。
 * “看各组”沿同一组读，“看各项”跨组读同一项目。竖表只转置布局，不改数据和落笔顺序。
 */
import { swipe,tap,drag,type Point } from './book-lesson-story.ts';
import type { MathTool } from './book-math-lesson.ts';
import type { LessonLayout } from './book-lesson-layout.ts';
export type StatTable=Extract<MathTool,{kind:'statTable'}>;
export function statSheets(t:StatTable){
  const n=t.items.length,m=t.rows.length,vertical=!!t.vertical;
  const copying=t.from!==undefined;
  const along=(vertical?304:742)/(n+1);
  const across=vertical?(copying?432:722)/(m+1):(copying?178:304)/(m+1);
  const at=(group:number,item:number,source=false):Point=>{
    const a=(vertical?18:29)+(item+1.5)*along;
    const b=(vertical?(copying?(source?20:348):39):(copying?(source?10:150):18))+
      (group+1.5)*(source?(vertical?146:56):across);
    return vertical?[b,a]:[a,b];
  };
  function cell(group:number,item:number,source=false){
    const [x,y]=at(group,item,source),size=source?(vertical?146:56):across;
    return {x,y,w:vertical?size:along,h:vertical?along:size};
  }
  const source=(item:number)=>at(0,item,true);
  const target=(item:number)=>at(t.from??0,item);
  return {at,cell,source,target};
}
export function statTableDrawing(t:StatTable,plan:LessonLayout){
  const {source,target,at}=statSheets(t);
  const n=t.items.length,m=t.rows.length;
  if(t.from!==undefined){
    plan.frames.push(
      {phase:'ready',action:tap(...source(-1)),note:'对准原表的组别'},
      {phase:'group',action:swipe(source(0),source(n-1)),note:'顺着分类项目读数据'},
      {phase:'move',action:drag(source(-1),target(-1)),note:'移到相同的组别下，按顺序检查'},
    );
  }else if(t.byItem){
    t.items.forEach((item,j)=>plan.frames.push({phase:'group',action:swipe(at(-1,j),at(m-1,j)),note:'看各组的'+item}));
  }else{
    t.rows.forEach(({name},i)=>plan.frames.push({phase:'group',action:swipe(at(i,-1),at(i,n-1)),note:'依次读'+name+'的各项'}));
  }
}
