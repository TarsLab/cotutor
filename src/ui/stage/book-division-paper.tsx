/**
 * 用口诀求商的独立答卷。保留原书的行列关系、已印的算式和口诀缺口。
 * 题面只给孩子看原有条件，圈画层与答案格分开，附给老师时也保留两者的位置。
 */
import { machineColumns, missingTerm, type DivisionPlan } from '../../schema/book-division.ts';
import { multiplicationFact, product, quotient } from '../../schema/book-lesson-story.ts';
import './book-division-paper.css';

type Field = (i: number) => React.ReactNode;
const copy = (text: string) => <span>{text}</span>;
function Family({ values: [a, b, first], index, field }: { values: number[]; index: number; field: Field }) {
  const total = a * b;
  return <div className="bk-division-family">
    {[a + ' × ' + b, total + ' ÷ ' + first, total + ' ÷ ' + total / first].map((expr, i) =>
      <div key={expr}>{copy(expr + ' =')}{field(index * 3 + i)}</div>)}
  </div>;
}

export function DivisionPaper({ plan, field, illustration }: {
  plan: DivisionPlan; field: Field; illustration(): React.ReactNode;
}) {
  const gap = (i: number) => <span className="bk-division-gap">（{field(i)}）</span>;
  const full = (i: number) => <span className="bk-division-line">{field(i)}</span>;
  switch (plan.layout) {
    case 'array': {
      const a = Math.min(plan.rows, plan.cols), b = Math.max(plan.rows, plan.cols);
      const fact = multiplicationFact(a, b), first = quotient(a * b, b), second = a * b + ' ÷ ' + a + ' =';
      return <div className="bk-division-model">
        {illustration()}
        {plan.groups[0].length === 4 ? <div className="bk-division-rows">
          <div>{copy(product(a, b))}{copy('口诀')}{full(0)}</div>
          <div>{copy(first)}{copy('想')}{gap(1)}{copy(fact.slice(1))}</div>
          <div>{copy(second)}{field(2)}{copy('想　' + fact[0])}{gap(3)}{copy(fact.slice(2))}</div>
        </div> : <div className="bk-division-rows">
          <div>{copy(first)}{copy('口诀　（' + fact[0] + '）' + fact.slice(1))}</div>
          <div>{copy(second)}{field(0)}{copy('口诀')}{full(1)}</div>
        </div>}
      </div>;
    }
    case 'meaning':
      return <div className="bk-division-model" data-discs>
        {illustration()}
        <div className="bk-division-rows">
          <div>{copy(product(plan.rows, plan.cols))}{copy('每列')}{field(0)}{copy('个，有')}{field(1)}{copy('列。')}</div>
          {[plan.cols, plan.rows].map((n, j) => <div key={j}>
            {copy(quotient(plan.rows * plan.cols, n))}{copy('每')}{field(2 + 2 * j)}{copy('个一组，有')}{field(3 + 2 * j)}{copy('组。')}
          </div>)}
        </div>
      </div>;
    case 'family':
      return <div className="bk-division-families" data-cols={plan.facts.length} data-common={plan.facts[0].slice(0, 2).some(n =>
        plan.facts.every(([a, b]) => n === a || n === b)) || undefined}>
        {plan.facts.map((v, i) => <Family key={i} values={v} index={i} field={field}/>)}
      </div>;
    case 'missing':
      return <div className="bk-lesson-facts bk-division-missing" data-cols={plan.equations.length}>
        {plan.equations.map(missingTerm).map(({ total, each, gap: missing }, i) => <div key={i}>
          {missing ? <>{copy(each + ' ×')}{field(i)}{copy('= ' + total)}</> : <>{copy(total + ' ÷ ' + each + ' =')}{field(i)}</>}
        </div>)}
      </div>;
    case 'machine':
      return <div className="bk-division-machines">
        {machineColumns(plan).map(({ divisor, terms }, i) => <div key={i}>
          {copy('÷ ' + divisor)}
          {terms.map(({ total, index }) => <div key={index}>
            {copy(String(total))}{copy('⟶')}{field(index)}
          </div>)}
        </div>)}
      </div>;
    case 'game':
      return <div className="bk-division-game">
        {copy(multiplicationFact(...plan.card))}
        <div>{[0, 1, 2, 3].map(i => <div key={i}>{full(i)}</div>)}</div>
      </div>;
  }
}
