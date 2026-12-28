/** 先点两张带符号的数卡。独立作答显示已选的运算，不提前算出小计，选择另一对可直接改。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import {groupWork,termX,type Regroup} from '../../schema/book-math-regroup.ts';
import {mathChoice,toggleChoice,type MathBlank} from '../../schema/book-math-options.ts';
import type {Point} from '../../schema/book-lesson-story.ts';

export function RegroupPicture({ pen, tool, step, fraction }: MathPanel<Regroup>) {
  const {terms,best}=groupWork(tool.expression)!,w=706/terms.length;
  const n=step+Number(fraction>=.55);
  const pair=best.line+'＝'+(n>=3?best.value:'？');
  return pen(0, {
    content: terms.map((s,i)=>{
        const lit=i===best.a&&n>=1||i===best.b&&n>=2,x=termX(i,terms.length);
        return pen(1, { i, x: x-w/2+5, width: w-10, lit, fontSize: Math.min(44,(w-22)/(.66*s.length)), x2: x, s });
      }),
    content2: n>=2&&pen(2, { fontSize: Math.min(44,940/pair.length), pair }),
    content3: n>=4&&pen(3, { fontSize: Math.min(43,896/best.rest.length), rest: best.rest }),
  });
}
export function PairCards({tool,field,ink,onChange,disabled,id}:{
  tool:Regroup;field:Extract<MathBlank,{kind:'choice'}>;ink:Point[][];onChange(ink:Point[][]):void;disabled:boolean;id:string
}){
  const {terms,pairs}=groupWork(tool.expression)!;
  const [first,set]=useState<number>();
  const line=mathChoice(ink,field.choices);
  const current=pairs.find(p=>p.line===line);
  function press(i:number){
    if(first===undefined||first===i){set(first===i?undefined:i);return;}
    const next=pairs.find(p=>p.a===Math.min(first!,i)&&p.b===Math.max(first!,i));
    if(!next){set(i);return;}
    if(next.line!==line)onChange(toggleChoice(field,ink,field.choices.indexOf(next.line)));
    set(undefined);
  }
  return <div data-paper-cell={id} style={{textAlign:'center',maxWidth:'100%'}}>
    <div className="bk-math-options" data-paper-nav>
      {terms.map((s,i)=><button key={i} type="button" disabled={disabled}
        aria-pressed={first!==undefined?first===i:i===current?.a||i===current?.b} onClick={()=>press(i)}>{s}</button>)}
    </div>
    {first!==undefined&&<small data-paper-nav>再点一项，或点原来的取消</small>}
    <div>{current?'先算 '+current.line:'选两项放在一起算'}</div>
    {current?.a!==0&&current?.sign==='−'&&<div>一起减去这一步的数</div>}
    {current?.a!==0&&current?.sign==='÷'&&<div>用这一步的数作除数</div>}
  </div>;
}
