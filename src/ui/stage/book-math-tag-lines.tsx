/** 对一幅图连多项。连线跟随整行高度，右侧用文字按钮，窄屏不要求手指点中一段细线。 */
import type {ReactNode} from 'react';
import {mathSelections,toggleChoice,type MathBlank} from '../../schema/book-math-options.ts';
import type {Point} from '../../schema/book-lesson-story.ts';
import './book-math-tag-lines.css';
export type TagProps={blank:Extract<MathBlank,{kind:'choice'}>;disabled:boolean;ink:Point[][];id:string;onChange(ink:Point[][]):void};
export function TagLines({blank,disabled,ink,id,onChange,children}:TagProps&{children:ReactNode}){
  const selected=mathSelections(ink,blank.choices,blank.many);
  return <div className="bk-tag-lines" data-paper-cell={id}>
    <div className="bk-tag-origin">{children}</div>
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {blank.choices.map((s,i)=>selected.includes(s)&&<line key={s} x1={0} y1={50} x2={100} y2={(i+.5)*100/blank.choices.length}
        stroke="#10685f" strokeWidth={3} vectorEffect="non-scaling-stroke"/>)}
    </svg>
    <div className="bk-tag-names">{blank.choices.map((s,i)=><button key={s} type="button"
      disabled={disabled} aria-pressed={selected.includes(s)} onClick={()=>onChange(toggleChoice(blank,ink,i))}>{s}</button>)}</div>
  </div>;
}
