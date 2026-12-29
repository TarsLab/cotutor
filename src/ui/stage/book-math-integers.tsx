/** 原圈里的整数单独保存。选数时只加载这一圈，不需要读入两圈合并的预览。 */
import { optionsIn, readRing, toggleInteger, type Integers } from '../../schema/book-math-integer-rings.ts';
import type { Point } from '../../schema/book-lesson-story.ts';
import { Circle } from './book-math-integer-circle.tsx';

export function IntegersPaper({blank,id,ink,disabled,onChange}:{blank:Integers;id:string;ink:Point[][];
  disabled:boolean;onChange(p:Point[][]):void}){
  const ns=readRing(blank,ink)??[];
  return <div className="bk-integer-rings">
    <div className="bk-math-options" role="group" aria-label={blank.label} data-paper-nav="">
      {optionsIn(blank).map(n=><button key={n} type="button" aria-pressed={ns.includes(n)}
        disabled={disabled} onClick={()=>onChange(toggleInteger(blank,ink,n))}>{n}</button>)}
    </div>
    <svg role="img" aria-label={blank.label+'已填'+ns.join('、')} data-paper-cell={id} viewBox="0 40 800 268">
      <Circle ns={ns}/>
    </svg>
    <div className="bk-math-options" data-paper-nav="">
      <button type="button" disabled={disabled||!ink.length} onClick={()=>onChange([])}>清空这一圈</button>
    </div>
  </div>;
}
