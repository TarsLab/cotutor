/** 一行可以由不同三角形举例。跟学累积出现过的性质，独立操作只提供可切换的图形，勾选仍由孩子完成。 */
import type { MathPanel } from './book-math-pen.ts';
import {useState} from 'react';
import {caseWork,triangleColumns,type TriangleCases} from '../../schema/book-math-triangle-cases.ts';
import {TriangleFigure} from './book-math-triangle-sort.tsx';

export function TriangleCasesPicture({ pen, tool, step, fraction }: MathPanel<TriangleCases>) {
  const {examples}=caseWork(tool),p=step+fraction,seen=Math.max(0,Math.floor(p)-1);
  const index=Math.min(examples.length-1,Math.max(step-1,0)),current=examples[index];
  const last=p>=examples.length+2;
  return pen(0, {
    row: tool.row, content: index+1, length: examples.length,
    content2: <TriangleFigure work={current} measure={step>0}/>, content3: last?'换一个例子，哪些特征还在？':'边上的相同记号表示等长',
    content4: triangleColumns.map((s,j)=>{
        const y=72+54*j,marked=examples.slice(0,seen).some(e=>e.flags[j]);
        const now=!last&&current.flags[j]&&seen>index;
        return pen(1, { s, y, fill: now?'#ffebbc':marked?'#d7f1e9':'#eef4f8', content: marked?'√':'', s2: s });
      }),
  });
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
