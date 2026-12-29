/** 没有固定答案的活动在示范结束后打开草稿，保留下面的讲解。换到别的讲解会卸载草稿。 */
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { MapDraft } from './book-math-study-map.tsx';
import { DayPlanner } from './book-math-day-clock.tsx';
import { MonthDesigner } from './book-math-almanac.tsx';

export function scratchTask(frame:LessonFrame){
  if(!frame.demo||frame.picture.kind!=='mathLesson')return;
  const {tool}=frame.picture;
  if(tool.kind==='studyMap')
    return {label:'画我的知识图',content:<MapDraft tool={tool}/>};
  if(tool.kind==='dayClock'&&tool.view.mode==='span'&&tool.view.task==='作息')
    return {label:'试排一天的作息',content:<DayPlanner/>};
  if(tool.kind==='almanac'&&tool.view.mode==='arrange'){
    const when=tool.view.tryYear;
    return {label:'排一排'+when+'的月历',content:<MonthDesigner when={when}/>};
  }
}
