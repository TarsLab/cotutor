/** 数学独立作答只排原题、题图和空格。跟学用过的路线、图中结果和老师的示范都不搬到答卷。 */
import { ProductPaper } from './book-math-product-paper.tsx';
import { lessonExtras } from '../../schema/book-squares.ts';
import { mathRows, mathChoice } from '../../schema/book-math-lesson.ts';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import type { BookInk } from '../../schema/index.ts';
import { PaperCrop, type PaperImage } from './lesson-paper-tools.tsx';
import './book-math-lesson.css';

type Ink = BookInk['ink'];
interface Props extends PaperImage {
  plan: MathLessonPlan; zone: string;
  groups: string[][];
  field(group: number, index: number): React.ReactNode;
  disabled: boolean;
  at(id: string): Ink;
  change(id: string, ink: Ink): void;
  note(id: string, ink: Ink): void;
}

/** 保留原书行间的等号、括号等印刷内容，数字格、运算符和末行的单位分别存笔。 */
function Working({ rows, field }: { rows: string[]; field(index: number): React.ReactNode }) {
  let index = 0;
  return <div className="bk-math-form">{rows.map((row, i) => <div key={i}>
    {row.split('□').map((label, j) => <span key={j}>{j > 0 && field(index++)}{label}</span>)}
  </div>)}</div>;
}

export function MathLessonPaper({ zone, plan, groups, field, disabled, at, change, note, crop, sy }: Props) {
  const rows = mathRows(plan.parts);
  return <div className="bk-lesson-stem bk-math-paper">
    {rows.map((part, group) => <section key={group} data-group={group} className="bk-paper-row">
      <div className="bk-math-prompt">
        {rows.length > 1 && <span className="bk-math-index">{group + 1}</span>}
        <span>{part.prompt}</span>
      </div>
      {part.crop && <PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/>}
      {part.tool.kind === 'product' && part.tool.paper ? <ProductPaper tool={part.tool} count={part.blanks.length}
        field={i => field(group, i)} setup={groups[group][0]} carries={lessonExtras(zone, group)[2]}
        {...{ disabled, at, change, note }}/> : part.form ? <Working rows={part.form} field={i => field(group, i)}/> :
      <div className="bk-math-fields">{part.blanks.map((blank, index) => {
        const id = groups[group][index];
        const selected = blank.kind === 'choice' && mathChoice(at(id), blank.choices);
        return <div key={id} className="bk-math-field">
          <span>{blank.label}</span>
          {blank.kind === 'choice'
            ? <div className="bk-math-options" data-paper-cell={id} role="group" aria-label={blank.label}>
              {blank.choices.map((label, i) => <button key={i} type="button" aria-pressed={label === selected}
                disabled={disabled} onClick={() => change(id, label === selected ? [] : [[[i + 1, 0]]])}>{label}</button>)}
            </div>
            : field(group, index)}
          {blank.suffix && <span>{blank.suffix}</span>}
        </div>;
      })}</div>}
    </section>)}
  </div>;
}
