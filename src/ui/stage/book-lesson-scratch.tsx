/**
 * 示范后按需开的草稿。第一次按下才加载对应入口，收起弹层保留这一讲的草稿，
 * 切题时连同局面一起销毁。独立草稿拿不到答格、原笔和教师依据。
 */
import { useRef, useState } from 'react';
import type { LessonFrame } from '../../schema/book-lesson-steps.ts';
import type { MathPart } from '../../schema/book-lesson-part.ts';
import { Demo, separateTitle } from './book-lesson-notes.tsx';
import { moduleLoader } from './book-module.ts';
import './book-lesson-scratch.css';

const useSheet = moduleLoader(() => import('./book-sheet-row.tsx'));
export function ScratchContent({ part, start }: { part: MathPart; start: number }) {
  const sheet = useSheet();
  return sheet && <sheet.SheetScratch part={part} start={start}/>;
}

export function ScratchDemo({frame,paused,task,art}:{
  frame:LessonFrame;paused:boolean;art:React.ReactNode;task:{ label: string; content: React.ReactNode };
}){
  const [opened, open] = useState(false);
  const ref=useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="bk-page-art bk-scratch-open" aria-label={frame.speech} aria-haspopup="dialog"
      disabled={paused} onClick={() => { open(true); ref.current?.showModal(); }}>
      {separateTitle(frame)&&<span className="bk-lesson-title">{frame.title}</span>}
      <svg viewBox="0 0 800 340" aria-hidden="true" textAnchor="middle">
        {art}
      </svg>
      <span className="bk-lesson-caption">{task.label}</span>
      <span className="bk-lesson-answer" aria-label="老师示范"><Demo lines={frame.demo!}/></span>
    </button>
    <dialog ref={ref} className="bk-scratch" aria-label={task.label}>
      <header>{task.label}<button type="button" onClick={()=>ref.current?.close()}>回讲解</button></header>
      {opened && task.content}
    </dialog>
  </>;
}
