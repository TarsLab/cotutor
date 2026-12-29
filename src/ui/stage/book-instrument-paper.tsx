/**
 * 随书教具配普通答格和声明式控件。混排时同样使用这里的行组件和宿主作答控件。
 * 答卷只给程序公开参数。起点取完整小问表中的位置，不能按去掉观察问的答卷行号取。
 */
import { Fragment, useState, type ReactNode } from 'react';
import { LetterKeys } from './book-letter-keys.tsx';
import { DecimalKeys } from './book-decimal-keys.tsx';
import type { BookInk } from '../../schema/index.ts';
import { answerViews, controlSideRoom, paperFeatures, type AnswerControl, type AnswerProps } from './book-paper-features.ts';
import type { Row, Feature } from './math-paper/types.ts';
import { lessonExtras } from '../../schema/book-squares.ts';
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
  network: () => import('./math-paper/links.tsx'),
  pairs: () => import('./math-paper/pairs.tsx'),
  calculator: () => import('./math-paper/calculator.tsx'),
  numbers: () => import('./math-paper/numbers.tsx'),
  place: () => import('./math-paper/place.tsx'),
  columns: () => import('./math-paper/columns.tsx'),
  drawing: () => import('./math-paper/drawing.tsx'),
  shapes: () => import('./math-paper/shapes.tsx'),
  table: () => import('./math-paper/table.tsx'),
  preview: () => import('./math-paper/preview.tsx'),
  actions: () => import('./math-paper/actions.tsx'),
  select: () => import('./math-paper/select.tsx'),
  mark: () => import('./math-paper/mark.tsx'),
  layout: () => import('./math-paper/layout.tsx'),
  notes: () => import('./math-paper/notes.tsx'),
  color: () => import('./math-paper/color.tsx'),
  measure: () => import('./math-paper/measure.tsx'),
}, answerViews);
export const { ready, preload } = views;
export { paperMode } from './book-paper-mode.ts';

export function paperFields(plan: MathLessonPlan, groups: string[][], legacyColumns?: Feature) {
  const rows = mathRows(plan.parts);
  const actions = new Set(rows.flatMap((p, g) =>
    p.blanks.flatMap((b, i) => localMathBlank(b) ? [groups[g][i]] : [])));
  const checks = new Map<string, (ink: Ink) => boolean>();
  // 同卷可同时有新版竖式、旧竖式与普通行。格型和草稿按本行选择，不能依赖之前打开过哪张卷。
  const controls = rows.map(({ answer }, group) => {
    if (!answer) return legacyColumns;
    const control = views.loaded.get(answer.views[0].kind)!;
    const { complete } = control;
    if (complete) answer.slots.forEach((slot, index) => checks.set(groups[group][index], ink => complete(ink, slot)));
    return control;
  });
  return {
    actions, checks,
    draft: (g: number) => !!controls[g]?.draft?.(rows[g]),
    digit: (g: number, i: number) => !!controls[g]?.digit?.(rows[g], i),
  };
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

export function InstrumentRow({ input, rows, group, typing, setTyping, extensions }: Typing &
  { input: Props; rows: MathPart[]; group: number; extensions?(row: Row): RowExtras | undefined }) {
  const part = rows[group];
  const { plan, disabled, voice, groups, at, field, crop, sy, editAnswer } = input;
  const spec = part.instrument ?? (part.tool.kind === 'instrument' ? part.tool.ref : undefined);
  const image = part.crop && <PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/>;
  const view = part.answer?.views[0], module = view && views.loaded.get(view.kind)!;
  const ids = groups[group], id = ids[0], scratch = lessonExtras(input.zone, group)[2];
  const row: Row = { input, part, rows, group, id, ids, scratch, field: i => field(group, i),
    write: ink => input.change(id, ink), saveNote: ink => input.note(scratch, ink) };
  const extras = extensions?.(row);
  const layout = module && !('Control' in module) ? module : undefined;
  const extra = part.answer?.views[1], extension = extra && views.loaded.get(extra.kind);
  const supplement = extension && !('Control' in extension) ? extension : undefined;
  const wrapped = image && (layout?.crop ? layout.crop(row, image) : extras?.crop ? extras.crop(image) : image);
  function control(id: string, index: number, blank: MathBlank) {
    const custom = layout?.control ? layout.control(row, id, blank) : extras?.control?.(id, blank);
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
    const content = layout?.fields ? layout.fields(row) : extras?.fields;
    if (content !== undefined) return content;
    if (part.form) return <Working rows={part.form} field={i => field(group, i)}/>;
    return <div className="bk-math-fields">{part.blanks.map((blank, index) => {
      const id = groups[group][index];
      const render = supplement?.cell ?? layout?.cell;
      const cell = render ? render(row, index, blank) : extras?.cell?.(index, blank);
      if (cell !== undefined) return <Fragment key={id}>{cell}</Fragment>;
      return <div key={id} className="bk-math-field" data-blank={blank.kind}>
        <span><Formula text={blank.label}/>{blank.kind === 'choice' && blank.many && '（可多选）'}</span>
        {control(id, index, blank)}
        {'suffix' in blank && blank.suffix && <span>{blank.suffix}</span>}
      </div>;
    })}</div>;
  }
  return <section data-group={group} data-answer-view={view?.kind} data-answer-extra={extra?.kind} className="bk-paper-row">
    <div className="bk-math-prompt">
      {rows.length > 1 && <span className="bk-math-index">{group + 1}</span>}
      <span><Formula text={part.prompt}/></span>
    </div>
    {wrapped}
    {extras?.before}
    {layout?.before?.(row)}
    {spec?.modes.some(m => m === 'paper') &&
      <InstrumentHost spec={spec} start={plan.starts[plan.parts.indexOf(part)]} mode="paper" {...{ part, disabled, voice }}/>}
    {fields()}
    {layout?.after?.(row)}
    {supplement?.after?.(row)}
    {extras?.after}
  </section>;
}

export function MathLessonPaper(input: Props) {
  const rows = mathRows(input.plan.parts);
  const [typing, setTyping] = useState('');
  return <div className="bk-lesson-stem bk-math-paper" data-side-room={rows.some(controlSideRoom) || undefined}>
    {rows.map((_, group) => <InstrumentRow key={group} {...{ input, rows, group, typing, setTyping }}/>)}
  </div>;
}
