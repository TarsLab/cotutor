/** 答卷旁可回放的动手图。进度只是试一试，不写进原笔或交卷截图。 */
import { useState, type ReactNode } from 'react';
import './book-math-paper-cut.css';

export function MathTrial({label,moves,children}:{
  label:string; moves:string[]; children:(step:number,fraction:number)=>ReactNode;
}){
  const [value,set]=useState(0),step=Math.floor(value/100);
  return <div data-paper-nav="" className="bk-cutout bk-trial">
    <svg viewBox="0 0 800 340" role="img" aria-label={label}>{children(step,value/100-step)}</svg>
    <div>
      <button type="button" onClick={()=>set(0)}>重试</button>
      <input type="range" min="0" max={moves.length*100} aria-label={label+'的进度'} value={value} onChange={e=>set(+e.currentTarget.value)}/>
      <button type="button" disabled={step>=moves.length} onClick={()=>set((step+1)*100)}>{moves[step]??'看一看'}</button>
    </div>
  </div>;
}
