/**
 * 随书教具配普通答格和声明式控件。混排时同样使用这里的行组件和宿主作答控件。
 * 答卷只给程序公开参数。起点取完整小问表中的位置，不能按去掉观察问的答卷行号取。
 */
import { Fragment, useState, type ReactNode } from 'react';
import { LetterKeys } from './book-letter-keys.tsx';
import { DecimalKeys } from './book-decimal-keys.tsx';
import type { BookInk } from '../../schema/index.ts';
import { answerViews, controlSideRoom, paperFeatures, type AnswerControl, type AnswerProps } from './book-paper-features.ts';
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
  editAnswer?(id: string): void;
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

// 家庭服务已核对槽名、视图绑定和原格投影。只按声明取控件，讲解脚本不接触这个入口。
const views = paperFeatures<AnswerProps['view']['kind'], AnswerControl>({
  ray: () => import('./math-paper/ray.tsx'),
  links: () => import('./math-paper/match.tsx'),
  place: () => import('./math-paper/place.tsx'),
}, answerViews);
export const { ready, preload } = views;

export function paperFields(plan: MathLessonPlan, groups: string[][]) {
  const rows = mathRows(plan.parts);
  const actions = new Set(rows.flatMap((p, g) =>
    p.blanks.flatMap((b, i) => localMathBlank(b) ? [groups[g][i]] : [])));
  const checks = new Map<string, (ink: Ink) => boolean>();
  rows.forEach(({ answer }, group) => {
    if (!answer) return;
    const { complete } = views.loaded.get(answer.views[0].kind)!;
    answer.slots.forEach((slot, index) => checks.set(groups[group][index], ink => complete(ink, slot)));
  });
  return { actions, checks, draft: () => false, digit: () => false };
}

export function Choice({ input, blank, id, selected }: {
  input: Props; blank: Extract<MathBlank, { kind: 'choice' }>; id: string; selected: string[];
}) {
  return <div className="bk-math-options" data-paper-cell={id} role="group" aria-label={blank.label}>
    {blank.choices.map((label, i) => <button key={i} type="button" aria-pressed={selected.includes(label)}
      disabled={input.disabled} onClick={() => input.change(id, toggleChoice(blank, input.at(id), i))}>{label}</button>)}
  </div>;
}

/** 保留原书行间的等号、括号等印刷内容，数字格、运算符和末行的单位分别存笔。 */
export function Working({ rows, field }: { rows: string[]; field(index: number): React.ReactNode }) {
  let index = 0;
  return <div className="bk-math-form">{rows.map((row, i) => <div key={i}>
    {row.split('□').map((label, j) => <span key={j}>{j > 0 && field(index++)}{label}</span>)}
  </div>)}</div>;
}

type Typing = { typing: string; setTyping(id: string): void };
export function Keyboard({ input, id, blank, typing, setTyping }: Typing & {
  input: Props; id: string; blank: Extract<MathBlank, { kind: 'decimalKeys' | 'letterKeys' }>;
}) {
  const props = { id, ink: input.at(id), onChange: (ink: Ink) => input.change(id, ink), disabled: input.disabled,
    open: typing === id, toggle: () => setTyping(typing === id ? '' : id) };
  return blank.kind === 'letterKeys' ? <LetterKeys cell={blank} {...props}/> : <DecimalKeys cell={blank} {...props}/>;
}

// 混排卷只替换需要专用格的部位。undefined 交还普通格，null 表示已经在图上作答。
export interface RowExtras {
  crop?(image: ReactNode): ReactNode;
  before?: ReactNode;
  fields?: ReactNode;
  cell?(index: number, blank: MathBlank): ReactNode;
  control?(id: string, blank: MathBlank): ReactNode;
  after?: ReactNode;
}

export function InstrumentRow({ input, part, group, count, typing, setTyping, extras: legacy }: Typing &
  { input: Props; part: MathPart; group: number; count: number; extras?: RowExtras }) {
  const { plan, disabled, voice, groups, at, field, crop, sy, editAnswer } = input;
  const spec = part.instrument ?? (part.tool.kind === 'instrument' ? part.tool.ref : undefined);
  const image = part.crop && <PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/>;
  const view = part.answer?.views[0], module = view && views.loaded.get(view.kind)!;
  const row = { input, part, group, ids: groups[group] };
  const extras: RowExtras | undefined = module && 'before' in module
    ? { before: module.before(row), fields: module.fields(row) } : legacy;
  function control(id: string, index: number, blank: MathBlank) {
    const custom = extras?.control?.(id, blank);
    if (custom !== undefined) return custom;
    if (blank.kind === 'choice')
      return <Choice {...{ input, blank, id }} selected={mathSelections(at(id), blank.choices, blank.many)}/>;
    if (blank.kind === 'decimalKeys' || blank.kind === 'letterKeys')
      return <Keyboard {...{ input, id, blank, typing, setTyping }}/>;
    return field(group, index);
  }
  function fields() {
    if (part.answer && module && 'Control' in module) {
      const { views: [view], slots: [slot] } = part.answer;
      const { Control } = module;
      const id = groups[group][0];
      return <Control key={id} {...{ id, slot, view, disabled }} ink={at(id)}
        edit={editAnswer && (() => editAnswer(id))} change={ink => input.change(id, ink)}/>;
    }
    if (extras?.fields !== undefined) return extras.fields;
    if (part.form) return <Working rows={part.form} field={i => field(group, i)}/>;
    return <div className="bk-math-fields">{part.blanks.map((blank, index) => {
      const id = groups[group][index];
      const cell = extras?.cell?.(index, blank);
      if (cell !== undefined) return <Fragment key={id}>{cell}</Fragment>;
      return <div key={id} className="bk-math-field" data-blank={blank.kind}>
        <span><Formula text={blank.label}/>{blank.kind === 'choice' && blank.many && '（可多选）'}</span>
        {control(id, index, blank)}
        {'suffix' in blank && blank.suffix && <span>{blank.suffix}</span>}
      </div>;
    })}</div>;
  }
  return <section data-group={group} data-answer-view={view?.kind} className="bk-paper-row">
    <div className="bk-math-prompt">
      {count > 1 && <span className="bk-math-index">{group + 1}</span>}
      <span><Formula text={part.prompt}/></span>
    </div>
    {image && (extras?.crop ? extras.crop(image) : image)}
    {extras?.before}
    {spec?.modes.some(m => m === 'paper') &&
      <InstrumentHost spec={spec} start={plan.starts[plan.parts.indexOf(part)]} mode="paper" {...{ part, disabled, voice }}/>}
    {fields()}
    {extras?.after}
  </section>;
}

export function MathLessonPaper(input: Props) {
  const rows = mathRows(input.plan.parts);
  const [typing, setTyping] = useState('');
  return <div className="bk-lesson-stem bk-math-paper" data-side-room={rows.some(controlSideRoom) || undefined}>
    {rows.map((part, group) => <InstrumentRow key={group} {...{ input, part, group, typing, setTyping }} count={rows.length}/>)}
  </div>;
}
