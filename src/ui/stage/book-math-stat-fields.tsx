/** 分组人数与统计表共用的书写格。项目名跟随原格换行，和试做状态无关。 */
import type { ReactNode } from 'react';
import './book-math-stat-table.css';

export function StatFields({title,items,field,vertical}:{
  title:string;items:string[];field(i:number):ReactNode;vertical?:boolean;
}){
  return <div className="bk-stat-fields" data-orientation={vertical?'column':'row'}>
    <div>{title}</div>
    <div data-items={items.length}>{items.map((item,j)=><div key={j}><span>{item}</span>{field(j)}</div>)}</div>
  </div>;
}
