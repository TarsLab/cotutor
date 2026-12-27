/** 一行可以由不同三角形举例。跟学累积出现过的性质，独立操作只提供可切换的图形，勾选仍由孩子完成。 */
import {useState} from 'react';
import {caseWork,triangleColumns,type TriangleCases} from '../../schema/book-math-triangle-cases.ts';
import {TriangleFigure} from './book-math-triangle-sort.tsx';

export function TriangleCasesPicture({tool,step,fraction}:{tool:TriangleCases;step:number;fraction:number}){
  const {examples}=caseWork(tool),p=step+fraction,seen=Math.max(0,Math.floor(p)-1);
  const index=Math.min(examples.length-1,Math.max(step-1,0)),current=examples[index];
  const last=p>=examples.length+2;
  return <g textAnchor="middle" fontSize="24" fill="#194969">
    <text x="227" y="38">{tool.row}　例 {index+1} / {examples.length}</text>
    <TriangleFigure work={current} measure={step>0}/>
    <text x="227" y="316" fontSize="22">{last?'换一个例子，哪些特征还在？':'边上的相同记号表示等长'}</text>
    <text x="590" y="33" fontSize="21">各例图出现过的特征</text>
    {triangleColumns.map((s,j)=>{
      const y=72+54*j,marked=examples.slice(0,seen).some(e=>e.flags[j]);
      const now=!last&&current.flags[j]&&seen>index;
      return <g key={s}>
        <rect x="437" y={y-25} width="300" height="49" rx="9" fill={now?'#ffebbc':marked?'#d7f1e9':'#eef4f8'}/>
        <text x="476" y={y+8} fill="#10695b">{marked?'√':''}</text>
        <text x="608" y={y+8}>{s}</text>
      </g>;
    })}
  </g>;
}
export function TriangleCasesLab({tool}:{tool:TriangleCases}){
  const {examples}=caseWork(tool),[i,set]=useState(0),sample=examples[i]??examples[0];
  return <div data-paper-nav style={{maxWidth:400,width:'100%',textAlign:'center'}}>
    <svg viewBox="42 46 376 248" aria-label={tool.row+'例图'+(i+1)} style={{width:'100%',maxHeight:244}}>
      <TriangleFigure work={sample} measure/>
    </svg>
    {examples.length>1&&<div className="bk-math-options">
      {examples.map((_,j)=><button key={j} type="button" aria-label={tool.row+'图'+(j+1)}
        aria-pressed={j===i} onClick={()=>set(j)}>图{j+1}</button>)}
    </div>}
    <p style={{fontSize:'max(16px,.85em)'}}>相同短线表示边长相等。找出能举出例子的各项。</p>
  </div>;
}
