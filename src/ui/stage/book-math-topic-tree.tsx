/** 讲解沿每支走到一个例子。答卷把已选的卡片挂在分支旁，用文字按钮让窄屏和键盘也能重排。 */
import {useState} from 'react';
import {mathChoice,toggleChoice,type MathBlank} from '../../schema/book-math-options.ts';
import {branchY,type TopicTree} from '../../schema/book-math-topic-tree.ts';
import type {BookInk} from '../../schema/index.ts';
import './book-math-topic-tree.css';

function node(s:string,x:number,y:number,w:number,on=false){
  const size=Math.min(33,(w-16)/s.length);
  return <g>
    <rect x={x-w/2} y={y-34} rx="12" width={w} height="68" stroke={on?'#ab5818':'#278879'}
      strokeWidth="3" fill={on?'#fff0c5':'#e0f5e9'}/>
    <text x={x} y={y+size*.34} textAnchor="middle" fontSize={size} fill="#174c48" fontWeight="600">{s}</text>
  </g>;
}
export function TopicTreePicture({tool,step,fraction}:{tool:TopicTree;step:number;fraction:number}){
  const n=tool.branches.length;
  return <g>
    {node(tool.root,139,170,170,step===0)}
    {tool.branches.map(({name,example},i)=>{
      const y=branchY(n,i),on=step===i+1,show=step>i+1||on&&fraction>=.75;
      return <g key={name}>
        <path d={'M224 170H243V'+y+'H265'} stroke="#338278" strokeWidth="3" fill="none"/>
        {node(name,370,y,210,on)}
        {step>i&&<path d={'M475 '+y+'h'+(on?34*fraction:34)} stroke="#338278" strokeWidth="3"/>}
        {show&&node(example,632,y,246,on)}
      </g>;
    })}
  </g>;
}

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
