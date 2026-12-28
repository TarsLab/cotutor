/**
 * 探究题独立答卷。只读题干、题图和空位，既不重放跟学里的数也不带入示范笔迹。
 * 一个竖式的乘积可分十位、个位书写，和原页用同一个格名。
 */
import { Fragment, type ReactNode } from 'react';
import type { ExplorePlan } from '../../schema/book-activity.ts';
import type { ExplorePart } from '../../schema/book-explore-source.ts';
import './book-explore-paper.css';

type Field = (group: number, i: number) => ReactNode;
type Row = { p: ExplorePart; group: number; field: Field };

function Lines({ p, group, field }: Row) {
  if (!p.lines) return <div className="bk-explore-line">{p.slots.map(({ label, as }, i) =>
    <span key={i} data-as={as}>{label}{field(group, i)}</span>)}</div>;
  let next = 0;
  return <>{p.lines.map((line, j) => <div className="bk-explore-line" key={j}>
    {line.split('_').map((piece, k) => <Fragment key={k}>
      {k > 0 && <span data-as={p.slots[next].as}>{field(group, next++)}</span>}{piece && <span>{piece}</span>}
    </Fragment>)}
  </div>)}</>;
}

function FillDivision({ p, field, group }: Row) {
  let next = 0;
  return <div className="bk-explore-divide">
    <div className="bk-explore-column" aria-label="补全除法竖式">
      {p.divisionBlanks!.map((row, i) => <span key={i}>
        {[...row].map((c, j) => c === '_' ? <Fragment key={j}>{field(group, next++)}</Fragment> : <b key={j}>{c}</b>)}
      </span>)}
    </div>
  </div>;
}

function DivisionColumn({ p, field, group }: Row) {
  if (p.tool.kind !== 'divide') return null;
  const byRole = (role: string) => p.slots.map(s => s.role as string | undefined).lastIndexOf(role);
  const q = byRole('quotient'), a = byRole('tens'), b = byRole('ones'), r = byRole('remainder');
  const product = a < 0 && b < 0 ? byRole('product') : -1;
  const leftover = p.slots.map((_, i) => i).filter(i => ![q, a, b, r, product].includes(i));
  return <div className="bk-explore-divide">
    {leftover.length > 0 && <div className="bk-explore-line">{leftover.map(i =>
      <span key={i}>{p.slots[i].label}{field(group, i)}</span>)}</div>}
    <div className="bk-explore-column" aria-label="除法竖式">
      <span>{q >= 0 ? field(group, q) : <b>{p.tool.printedQuotient}</b>}</span>
      <span>{p.tool.by}</span><span>{String(p.tool.total).split('').map((d, i) => <b key={i}>{d}</b>)}</span>
      {product >= 0 ? <span data-product="whole">{field(group, product)}</span> : <span>{field(group, a)}{field(group, b)}</span>}
      {r >= 0 && <span>{field(group, r)}</span>}
    </div>
  </div>;
}

export function ExplorePaper({ plan, field, illustrate }: {
  plan: ExplorePlan; field: Field; illustrate(group: number): ReactNode;
}) {
  return <div className="bk-lesson-stem bk-explore-paper">
    {plan.parts.filter(p => p.slots.length).map((p, group) => {
      const column = p.tool.kind === 'divide' && p.tool.mode === 'column' && !p.lines &&
        (p.tool.printedQuotient || p.slots.some(s => s.role === 'quotient')) && p.slots.some(s => s.role === 'remainder') &&
        (p.slots.some(s => s.role === 'product') || p.slots.some(s => s.role === 'tens') && p.slots.some(s => s.role === 'ones'));
      return <div className="bk-paper-row" key={group} data-group={group}>
        <div className="bk-explore-prompt">{p.prompt}</div>
        {p.crop && illustrate(group)}
        {p.divisionBlanks ? <FillDivision p={p} field={field} group={group}/> : column ? <DivisionColumn p={p} field={field} group={group}/> : <Lines p={p} field={field} group={group}/>}
      </div>;
    })}
  </div>;
}
