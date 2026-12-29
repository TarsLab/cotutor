/** 分组和合计使用同一组区间。试做可重新分组，但不在答格里预填人数。 */
import type { ReactNode } from 'react';
import { binNames, type Frequency } from '../../schema/book-math-frequency.ts';
import { StatFields } from './book-math-stat-fields.tsx';

export function FrequencyRow({ tool, field }: { tool: Frequency; field(i: number): ReactNode }) {
  return <StatFields title={tool.ask === '合计' ? '合计人数' : tool.groups[0].name + '人数'}
    items={binNames(tool)} field={field}/>;
}
