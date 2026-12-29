/** 一行可以由不同三角形举例。跟学累积出现过的性质，独立操作只提供可切换的图形，勾选仍由孩子完成。 */
import {useState} from 'react';
import {caseWork,triangleColumns,type TriangleCases} from '../../schema/book-math-triangle-cases.ts';
import {TriangleFigure} from './book-math-triangle-figure.tsx';

export const TriangleCasesPicture = { caseWork, TriangleFigure, triangleColumns };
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
