/** 先点两张带符号的数卡。独立作答显示已选的运算，不提前算出小计，选择另一对可直接改。 */
import {useState} from 'react';
import {groupWork,termX,type Regroup} from '../../schema/book-math-regroup.ts';
import {mathChoice,toggleChoice,type MathBlank} from '../../schema/book-math-options.ts';
import type {Point} from '../../schema/book-lesson-story.ts';

export function RegroupPicture({tool,step,fraction}:{tool:Regroup;step:number;fraction:number}){
  const {terms,best}=groupWork(tool.expression)!,w=706/terms.length;
  const n=step+Number(fraction>=.55);
  const pair=best.line+'＝'+(n>=3?best.value:'？');
  return <g textAnchor="middle" fill="#1d4154">
    {terms.map((s,i)=>{
      const lit=i===best.a&&n>=1||i===best.b&&n>=2,x=termX(i,terms.length);
      return <g key={i}>
        <rect x={x-w/2+5} y="32" width={w-10} height="82" rx="16" fill={lit?'#d4f1e6':'#ecf3f7'} stroke={lit?'#087667':'#bbced6'} strokeWidth="3"/>
        <text fontSize={Math.min(44,(w-22)/(.66*s.length))} x={x} y="87">{s}</text>
      </g>;
    })}
    {n>=2&&<text x="400" y="184" fontSize={Math.min(44,940/pair.length)} fill="#0b7466">{pair}</text>}
    {n>=4&&<text x="400" y="284" fontSize={Math.min(43,896/best.rest.length)}>{best.rest}</text>}
  </g>;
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
