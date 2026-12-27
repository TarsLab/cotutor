/** 没有固定答案的活动在示范结束后打开草稿，保留下面的讲解。换到别的讲解会卸载草稿。 */
import { useRef } from 'react';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import { LessonIllustration } from './book-lesson-picture.tsx';
import { Demo, separateTitle } from './book-lesson-notes.tsx';
import { MapDraft } from './book-math-study-map.tsx';
import { DayPlanner } from './book-math-day-clock.tsx';
import { MonthDesigner } from './book-math-almanac.tsx';
import './book-math-scratch.css';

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

export function ScratchDemo({frame,paused,task}:{
  frame:LessonFrame;paused:boolean;task:NonNullable<ReturnType<typeof scratchTask>>;
}){
  const ref=useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="bk-page-art bk-scratch-open" aria-label={frame.speech} aria-haspopup="dialog"
      disabled={paused} onClick={()=>ref.current?.showModal()}>
      {separateTitle(frame)&&<span className="bk-lesson-title">{frame.title}</span>}
      <svg viewBox="0 0 800 340" aria-hidden="true" textAnchor="middle">
        <LessonIllustration frame={frame} finished preview={null}/>
      </svg>
      <span className="bk-lesson-caption">{task.label}</span>
      <span className="bk-lesson-answer" aria-label="老师示范"><Demo lines={frame.demo!}/></span>
    </button>
    <dialog ref={ref} className="bk-scratch" aria-label={task.label}>
      <header>{task.label}<button type="button" onClick={()=>ref.current?.close()}>回讲解</button></header>
      {task.content}
    </dialog>
  </>;
}
