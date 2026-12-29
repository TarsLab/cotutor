/** 抄表时只显示来源行。窄屏会用这行的原始数据代替难以细读的裁图。 */
import type { ReactNode } from 'react';
import type { StatTable } from '../../schema/book-math-stat-table.ts';
import { StatFields } from './book-math-stat-fields.tsx';

export function StatSource({tool:t,children}:{tool:StatTable;children:ReactNode}){
  const row=t.rows[t.from!];
  return <div className="bk-stat-source">
    {children}
    <div><div>{row.name}的原始数据</div>
      {t.items.map((item,i)=><span key={i}>{item} {row.values[i]}</span>)}
    </div>
  </div>;
}

export function TableRow({ tool, field }: { tool: StatTable; field(i: number): ReactNode }) {
  return <StatFields title={tool.rows[tool.from!].name} items={tool.items} vertical={tool.vertical} field={field}/>;
}
