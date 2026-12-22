/**
 * 用口诀求商的独立答卷。保留原书的行列关系、已印的算式和口诀缺口。
 * 题面只给孩子看原有条件，圈画层与答案格分开，附给老师时也保留两者的位置。
 */
import { DIVISION_INPUTS, DIVISION_MISSING, type DivisionPlan } from '../../schema/book-division.ts';
import { multiplicationFact } from '../../schema/book-lesson-steps.ts';
import './book-division-paper.css';

type Field = (i: number) => React.ReactNode;
const copy = (text: string) => <span data-copy="">{text}</span>;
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
    case 'array':
      return <div className="bk-division-model">
        {illustration()}
        {plan.rows === 8 ? <div className="bk-division-rows">
          <div>{copy('7 × 8 = 56')}{copy('口诀')}{full(0)}</div>
          <div>{copy('56 ÷ 8 = 7')}{copy('想')}{gap(1)}{copy('八五十六')}</div>
          <div>{copy('56 ÷ 7 =')}{field(2)}{copy('想　七')}{gap(3)}{copy('五十六')}</div>
        </div> : <div className="bk-division-rows">
          <div>{copy('54 ÷ 9 = 6')}{copy('口诀　（六）九五十四')}</div>
          <div>{copy('54 ÷ 6 =')}{field(0)}{copy('口诀')}{full(1)}</div>
        </div>}
      </div>;
    case 'meaning':
      return <div className="bk-division-model">
        {illustration()}
        <div className="bk-division-rows">
          <div>{copy('4 × 8 = 32')}{copy('每列')}{field(0)}{copy('个，有')}{field(1)}{copy('列。')}</div>
          {[8, 4].map((n, j) => <div key={n}>
            {copy('32 ÷ ' + n + ' = ' + 32 / n)}{copy('每')}{field(2 + 2 * j)}{copy('个一组，有')}{field(3 + 2 * j)}{copy('组。')}
          </div>)}
        </div>
      </div>;
    case 'family':
      return <div className="bk-division-families">
        {plan.facts.map((v, i) => <Family key={i} values={v} index={i} field={field}/>)}
      </div>;
    case 'missing':
      return <div className="bk-lesson-facts bk-division-missing">
        {DIVISION_MISSING.map(([total, factor, missing], i) => <div key={i}>
          {missing ? <>{copy(factor + ' ×')}{field(i)}{copy('= ' + total)}</> : <>{copy(total + ' ÷ ' + factor + ' =')}{field(i)}</>}
        </div>)}
      </div>;
    case 'machine':
      return <div className="bk-division-machines">
        {[8, 9].map((d, i) => <div key={d}>
          {copy('÷ ' + d)}
          {DIVISION_INPUTS.slice(4 * i, 4 * i + 4).map((v, j) => <div key={v}>
            {copy(String(v))}{copy('⟶')}{field(4 * i + j)}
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
