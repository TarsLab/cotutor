/** 数学独立作答只排原题、题图和空格。跟学用过的路线、图中结果和老师的示范都不搬到答卷。 */
import { mathRows, mathChoice } from '../../schema/book-math-lesson.ts';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import type { BookInk } from '../../schema/index.ts';
import { PaperCrop, type PaperImage } from './lesson-paper-tools.tsx';
import './book-math-lesson.css';

type Ink = BookInk['ink'];
interface Props extends PaperImage {
  plan: MathLessonPlan;
  groups: string[][];
  field(group: number, index: number): React.ReactNode;
  disabled: boolean;
  at(id: string): Ink;
  change(id: string, ink: Ink): void;
}

export function MathLessonPaper({ plan, groups, field, disabled, at, change, crop, sy }: Props) {
  const rows = mathRows(plan.parts);
  return <div className="bk-lesson-stem bk-math-paper">
    {rows.map((part, group) => <section key={group} data-group={group} className="bk-paper-row">
      <div className="bk-math-prompt">
        {rows.length > 1 && <span className="bk-math-index">{group + 1}</span>}
        <span>{part.prompt}</span>
      </div>
      {part.crop && <PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/>}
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
      })}</div>
    </section>)}
  </div>;
}
