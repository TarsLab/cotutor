/** 讲解沿每支走到一个例子。答卷把已选的卡片挂在分支旁，用文字按钮让窄屏和键盘也能重排。 */
import {useState} from 'react';
import {mathChoice,toggleChoice,type MathBlank} from '../../schema/book-math-options.ts';
import {branchY,type TopicTree} from '../../schema/book-math-topic-tree.ts';
import type {BookInk} from '../../schema/index.ts';
import './book-math-topic-tree.css';

export const TopicTreePicture = { branchY };

type Ink=BookInk['ink'];
export function TopicTreeLab({tool,blanks,ids,disabled,at,change}:{
  tool:TopicTree; blanks:MathBlank[]; ids:string[]; disabled:boolean; at(id:string):Ink; change(id:string,ink:Ink):void
}){
  const [chosen,select]=useState<number>();
  const groups=blanks.map((b,i)=>b.kind==='choice'?mathChoice(at(ids[i]),b.choices):undefined);
  const current=chosen??groups.findIndex(g=>!g);
  function place(k:number){
    const b=blanks[current];
    if(disabled||b?.kind!=='choice')return;
    change(ids[current],k<0?[]:toggleChoice(b,[],k));
    select(undefined);
  }
  function cards(name?:string){
    return blanks.map((b,i)=>groups[i]!==name?null:
      <button key={ids[i]} type="button" disabled={disabled} aria-pressed={current===i} data-paper-cell={ids[i]}
        onClick={()=>select(i)}>{b.label}</button>);
  }
  return <div className="bk-topic-tree">
    <small>点卡片，再点分支名。放好后还可以改放。</small>
    <div className="bk-topic-cards">{cards()}</div>
    <div className="bk-topic-title">{tool.root}</div>
    {tool.branches.map(({name},i)=><div key={name} className="bk-topic-branch">
      <button className="bk-topic-head" type="button" disabled={disabled||current<0} onClick={()=>place(i)}>{name}</button>
      <div className="bk-topic-cards">{cards(name)}</div>
    </div>)}
    {current>=0&&<div data-paper-nav>选中「{blanks[current].label}」
      {groups[current]&&<button type="button" disabled={disabled} onClick={()=>place(-1)}>取回</button>}
    </div>}
  </div>;
}
