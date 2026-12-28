/** 先看整块，再逐份涂。每组沿用同一大小，窄屏把两块上下排，整行工具只改变选择粒度。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import {paintScale,paintDemo,filled,fillInk,type DecimalPaint} from '../../schema/book-math-decimal-paint.ts';
import type {BookInk} from '../../schema/index.ts';
import {Pieces} from './book-math-pieces.tsx';
import './book-math-decimal-paint.css';

type Board={tool:DecimalPaint;second?:boolean;has(i:number):boolean;toggle?(i:number):void};
function Sheet({tool:t,second,has,toggle}:Board){
  const {double,square,grid,cm}=paintScale(t.view);
  const base=second?(double?10:1):0;
  const whole=square&&!second,n=whole?1:grid?100:10;
  const fill=(i:number)=>has(i+base)?'#56c6af':'#fffef9';
  if(cm)return <svg viewBox="-18 -18 476 184">
    <Pieces shape="strip" count={10} fill={fill} pressed={has} toggle={toggle}/>
    {Array.from({length:11},(_,i)=><g key={i} fill="#175e7e" fontSize="24" textAnchor="middle">
      <path d={'M'+(i*44)+' 104v18'} stroke="#175e7e" strokeWidth="3"/>
      <text x={i*44} y="151">{i}</text>
    </g>)}
  </svg>;
  if(double)return <svg viewBox="-3 -3 234 234">
    <Pieces shape="square" count={10} rows={10} fill={fill} pressed={i=>has(i+base)}
      toggle={toggle?i=>toggle(i+base):undefined}/>
  </svg>;
  const scale=grid&&!whole?480:228;
  return <svg viewBox={[-3,-3,scale+6,scale+6].join(' ')}>
    <Pieces shape={t.view==='圆'?'circle':grid&&!whole?'grid':'square'} count={n} rows={grid&&!whole?10:1}
      fill={fill} toggle={toggle?i=>toggle(i+base):undefined} pressed={i=>has(i+base)}/>
  </svg>;
}
export function DecimalPaintPicture({ pen, tool: t, step, fraction }: MathPanel<DecimalPaint>) {
  const {double,square,cm}=paintScale(t.view),two=double||square;
  const {total,line}=paintDemo(t),p=step+fraction;
  const base=two?(square?1:10):0,rest=total-(square?100:base);
  const count=Math.round(base*Math.max(0,Math.min(1,p-1)))+
    Math.round(rest*Math.max(0,Math.min(1,p-1-Number(two))));
  const has=(i:number)=>i<count;
  return pen(0, {
    x: two?90:cm?80:282, cm, content: <Sheet tool={t} has={has}/>,
    content2: two&&pen(1, { content: <Sheet tool={t} has={has} second/> }),
    content3: p>=3+Number(two)?line:t.value+(cm?' 米':''),
  });
}

type Ink=BookInk['ink'];
export function DecimalPaintLab({tool:t,id,ink,onChange,disabled}:{tool:DecimalPaint;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}){
  const {double,square,grid,cm}=paintScale(t.view);
  const [row,wholeRow]=useState(false);
  const cells=filled(t.view,ink)?.cells??new Set<number>();
  const toggle=(index:number)=>{
    const base=Number(square);
    if(cm){
      const length=cells.size===index+1?0:index+1;
      onChange(fillInk(Array.from({length},(_,i)=>i)));return;
    }
    const all=row&&grid&&index>=base;
    const from=all?base+Math.floor((index-base)/10)*10:index;
    const targets=Array.from({length:all?10:1},(_,i)=>from+i);
    const erase=targets.every(i=>cells.has(i));
    for(const n of targets)if(erase)cells.delete(n);else cells.add(n);
    onChange(fillInk([...cells]));
  };
  const props={tool:t,has:(i:number)=>cells.has(i),toggle:disabled?undefined:toggle};
  return <div className="bk-decimal-paint" data-paper-cell={id}>
    {!disabled&&grid&&<div className="bk-math-options" data-paper-nav>
      <button type="button" aria-pressed={!row} onClick={()=>wholeRow(false)}>涂一格</button>
      <button type="button" aria-pressed={row} onClick={()=>wholeRow(true)}>涂一行</button>
    </div>}
    {!disabled&&<small data-paper-nav>{cm?'每格 1 厘米，点一格涂到它的右端。再点末格擦掉。':
      row&&grid?'点一格涂满这一行，再点一次擦掉这一行。':'点一下涂色，再点一下擦掉。'}</small>}
    <div className="bk-tint-sheets" data-ruler={cm||undefined} data-bars={double||undefined}>
      <Sheet {...props}/>{(double||square)&&<Sheet {...props} second/>}
    </div>
  </div>;
}
