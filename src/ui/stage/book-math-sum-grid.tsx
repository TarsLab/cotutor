/** 按孩子选择的顺序着色，保存前可反选，保存后可逐圈回看。相邻与否留给老师讨论。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import type {BookInk} from '../../schema/index.ts';
import {gridCenter,gridCode,gridSample,gridSum,gridText,groupInk,readGroups,type SumGrid} from '../../schema/book-math-sum-grid.ts';
import './book-math-sum-grid.css';

export function SumGridPicture({ pen, tool, step, fraction }: MathPanel<SumGrid>) {
  const row=gridSample(tool)??[],part=row.slice(0,step+Number(fraction>=.5));
  return pen(0, {
    content: tool.numbers.map((n,i)=>{
        const [x,y]=gridCenter(i);
        return pen(1, { i, x, y, content: part.includes(i)&&pen(2, { x, y }), n });
      }),
    target: tool.target, length: part.length, content2: gridSum(tool,part),
  });
}
type Ink=BookInk['ink'];
export function SumGridLab({tool,id,ink,disabled,onChange}:{tool:SumGrid;id:string;ink:Ink;disabled:boolean;onChange(ink:Ink):void}){
  const {done,draft}=readGroups(ink)??{done:[],draft:[]};
  const [show,setShow]=useState('');
  const index=done.findIndex(row=>gridCode(row)===show);
  const focus=draft.length?draft:done[index]??done.at(-1)??[];
  const save=()=>{
    const code=gridCode(draft);
    setShow(code);onChange(groupInk(done.some(row=>gridCode(row)===code)?done:[...done,draft]));
  };
  return <div className="bk-sum-grid" data-paper-cell={id}>
    <small data-paper-nav>点四格再圈一组。未圈时再点能移出。相同四格只记一次。</small>
    <div className="bk-sum-square">{tool.numbers.map((n,i)=><button type="button" key={i}
      disabled={disabled||draft.length===4&&!draft.includes(i)} aria-pressed={focus.includes(i)}
      onClick={()=>onChange(groupInk(done,draft.includes(i)?draft.filter(x=>x!==i):[...draft,i]))}>{n}</button>)}</div>
    {draft.length>0&&<div>待圈　{gridText(tool,draft)}</div>}
    <div data-paper-nav className="bk-math-options">
      <button type="button" disabled={disabled||draft.length!==4||done.length>=32} onClick={save}>圈一组</button>
      {draft.length>0?<button type="button" disabled={disabled} onClick={()=>onChange(groupInk(done))}>重选这组</button>:
        !!done.length&&<button type="button" disabled={disabled} onClick={()=>onChange(groupInk(done.filter(row=>row!==focus)))}>撤掉这组</button>}
    </div>
    {done.length>0&&<div className="bk-math-options">{done.map(row=><button type="button" disabled={!!draft.length}
      key={gridCode(row)} aria-pressed={focus===row} onClick={()=>setShow(gridCode(row))}>{gridText(tool,row)}</button>)}</div>}
  </div>;
}
