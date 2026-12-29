/** 行列标题、表格和横式由原格序排出。裁图只加表头，不改变原图位置。 */
import type { ReactNode } from 'react';
import type { Row } from './types.ts';
import { binNames } from '../../../schema/book-math-frequency.ts';
import { StatFields, StatSource } from '../book-math-stat-table.tsx';
import { lawIndex, lawForms, type OperationLaw } from '../../../schema/book-math-operation-law.ts';
import { cageColumns, type CageTable } from '../../../schema/book-math-cage.ts';
import { TopicTreeLab } from '../book-math-topic-tree.tsx';
import '../book-math-operation-law.css';

function CageTablePaper({tool:t,field}:{tool:CageTable;field(i:number):ReactNode}){
  return <div className="bk-stat-fields">
    <div>每列都有 {t.heads} 个头</div>
    <div data-items>{cageColumns(t).map(({c,cells},i,cols)=>{
      const start=cols.slice(0,i).reduce((n,col)=>n+col.cells.length,0);
      const rabbit=start+cells.length-2;
      return <div key={i}>
        {cells.length===2?<span>鸡 {c} 只</span>:<><span>鸡（只）</span>{field(start)}</>}
        <span>兔（只）</span>{field(rabbit)}
        <span>脚（只）</span>{field(rabbit+1)}
      </div>;
    })}</div>
  </div>;
}

function LawExamplePaper({tool,field}:{tool:OperationLaw;field(i:number):ReactNode}){
  let n=0;
  return <div className="bk-law-example">{lawForms(tool).map((s,i)=>
    <div key={i}>{i===1?'＝':''}{[...s].map((c,j)=>lawIndex(c)===-1?c:<span key={j}>{field(n++)}</span>)}</div>)}</div>;
}

export function crop({ part: { tool } }: Row, image: ReactNode) {
  return tool.kind === 'statTable' && tool.from !== undefined ? <StatSource tool={tool}>{image}</StatSource> : image;
}

export function fields({ part: { tool, blanks }, field, ids, input: { disabled, at, change } }: Row) {
  switch (tool.kind) {
    case 'frequency': return <StatFields title={tool.ask === '合计' ? '合计人数' : tool.groups[0].name + '人数'}
      items={binNames(tool)} field={field}/>;
    case 'statTable': if (tool.from !== undefined) return <StatFields title={tool.rows[tool.from].name}
      items={tool.items} vertical={tool.vertical} field={field}/>; break;
    case 'operationLaw': return <LawExamplePaper {...{ tool, field }}/>;
    case 'cageTable': return <CageTablePaper {...{ tool, field }}/>;
    case 'topicTree': return <TopicTreeLab {...{ tool, blanks, ids, disabled, at, change }}/>;
  }
}
