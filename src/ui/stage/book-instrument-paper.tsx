/**
 * 只含随书教具的数学答卷走这个入口。混排时同样使用这里的行组件和选项控件。
 * 答卷只给程序公开参数。起点取完整小问表中的位置，不能按去掉观察问的答卷行号取。
 */
import type { BookInk } from '../../schema/index.ts';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import { localMathBlank, mathRows, mathSelections, toggleChoice, type MathPart, type MathBlank } from '../../schema/book-math-options.ts';
import type { GridVoice } from './book-grid-voice.ts';
import { PaperCrop, type PaperImage } from './lesson-paper-tools.tsx';
import { InstrumentHost } from './book-instrument.tsx';
import './book-math-lesson.css';

type Ink = BookInk['ink'];
export interface Props extends PaperImage {
  plan: MathLessonPlan; zone: string; voice?: GridVoice;
  groups: string[][];
  field(group: number, index: number): React.ReactNode;
  draft(group: number): React.ReactNode;
  disabled: boolean;
  at(id: string): Ink;
  change(id: string, ink: Ink): void;
  note(id: string, ink: Ink): void;
}

/** 用原书的上下排法显示分数。线和字都是卷面图元，老师看到的交卷图也有分数线。 */
export function Formula({ text }: { text: string }) {
  return <>{text.split(/(\d+\/[1-9]\d*)/).map((token, i) => {
    if (i % 2 === 0) return token;
    const [a, b] = token.split('/'), w = Math.max(a.length, b.length) * 14 + 8;
    return <svg key={i} className="bk-math-ratio" role="img" aria-label={b + '分之' + a}
      viewBox={'0 0 ' + w + ' 54'} textAnchor="middle" fill="#193f50" fontSize="22">
      <text x={w/2} y="21">{a}</text>
      <path d={'M0 27H' + w} stroke="#193f50" strokeWidth="1.6"/>
      <text x={w/2} y="50">{b}</text>
    </svg>;
  })}</>;
}

export function paperFields(plan: MathLessonPlan, groups: string[][]) {
  const actions = new Set(mathRows(plan.parts).flatMap((p, g) =>
    p.blanks.flatMap((b, i) => localMathBlank(b) ? [groups[g][i]] : [])));
  return { actions, draft: () => false, digit: () => false };
}

export function Choice({ input, blank, id, selected }: {
  input: Props; blank: Extract<MathBlank, { kind: 'choice' }>; id: string; selected: string[];
}) {
  return <div className="bk-math-options" data-paper-cell={id} role="group" aria-label={blank.label}>
    {blank.choices.map((label, i) => <button key={i} type="button" aria-pressed={selected.includes(label)}
      disabled={input.disabled} onClick={() => input.change(id, toggleChoice(blank, input.at(id), i))}>{label}</button>)}
  </div>;
}

export function InstrumentRow({ input, part, group, count }: { input: Props; part: MathPart; group: number; count: number }) {
  const { plan, disabled, voice, groups, at, field, crop, sy } = input;
  if (part.tool.kind !== 'instrument') return null;
  return <section data-group={group} className="bk-paper-row">
    <div className="bk-math-prompt">
      {count > 1 && <span className="bk-math-index">{group + 1}</span>}
      <span><Formula text={part.prompt}/></span>
    </div>
    {part.crop && <PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/>}
    <InstrumentHost spec={part.tool.ref} start={plan.starts[plan.parts.indexOf(part)]} mode="paper" {...{ disabled, voice }}/>
    <div className="bk-math-fields">{part.blanks.map((blank, index) => {
      const id = groups[group][index];
      return <div key={id} className="bk-math-field" data-blank={blank.kind}>
        <span><Formula text={blank.label}/></span>
        {blank.kind === 'choice'
          ? <Choice {...{ input, blank, id }} selected={mathSelections(at(id), blank.choices)}/>
          : field(group, index)}
        {'suffix' in blank && blank.suffix && <span>{blank.suffix}</span>}
      </div>;
    })}</div>
  </section>;
}

export function MathLessonPaper(input: Props) {
  const rows = mathRows(input.plan.parts);
  return <div className="bk-lesson-stem bk-math-paper" data-side-room="true">
    {rows.map((part, group) => <InstrumentRow key={group} {...{ input, part, group }} count={rows.length}/>)}
  </div>;
}
