/**
 * 逐问数学共用一个答卷入口。旧题面只补齐缺少的控件名，混排、载入和交卷均按本问处理。
 * 答卷只给程序公开参数。起点取完整小问表中的位置，不能按去掉观察问的答卷行号取。
 */
import { Fragment, useState } from 'react';
import { LetterKeys } from './book-letter-keys.tsx';
import { DecimalKeys } from './book-decimal-keys.tsx';
import type { BookInk } from '../../schema/index.ts';
import { answerViews, controlSideRoom, paperFeatures, type AnswerControl, type AnswerProps } from './book-paper-features.ts';
import { needsLegacy } from './book-paper-mode.ts';
import type { Row, Feature } from './math-paper/types.ts';
import { sheetRecord } from '../../schema/book-sheet-record.ts';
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
function Formula({ text }: { text: string }) {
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
type View = AnswerProps['view']['kind'];
const modules = {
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
} satisfies Record<View, () => Promise<AnswerControl>>;

let sheets: typeof import('./book-sheet-row.tsx') | undefined;
let compatibility: typeof import('./legacy-math/paper-mode.ts') | undefined;
function names(part: MathPart) {
  const declared = answerViews(part);
  return compatibility && needsLegacy(part) ? [...declared, ...compatibility.legacyViews(part)] : declared;
}
const views = paperFeatures<View | 'trials', AnswerControl | Feature>({
  ...modules, trials: () => import('./math-paper/trials.tsx'),
}, names);

// 先读旧稿的控件名，再等本卷所需模块齐备。未完成前不能把交互格当普通手写格挂载。
export function ready(parts: MathPart[]) {
  return (!!sheets || !parts.some(p => p.sheet?.id)) && (!!compatibility || !parts.some(needsLegacy)) && views.ready(parts);
}

export async function preload(parts?: MathPart[]) {
  if (!sheets && (!parts || parts.some(p => p.sheet?.id))) sheets = await import('./book-sheet-row.tsx');
  if (!compatibility && (!parts || parts.some(needsLegacy)))
    compatibility = await import('./legacy-math/paper-mode.ts');
  await views.preload(parts);
}

export function paperFields(plan: MathLessonPlan, groups: string[][]) {
  const rows = mathRows(plan.parts);
  const actions = new Set(rows.flatMap((p, g) =>
    p.blanks.flatMap((b, i) => localMathBlank(b) ? [groups[g][i]] : [])));
  const checks = new Map<string, (ink: Ink) => boolean>();
  // 同卷可同时有新版竖式、旧竖式与普通行。格型和草稿按本行选择，不能依赖之前打开过哪张卷。
  const controls = rows.map((part, group) => {
    if (part.sheet) {
      part.blanks.forEach((b, i) => {
        if (b.kind === 'record' && b.sync) checks.set(groups[group][i], ink => !!sheetRecord(b, ink)?.complete);
      });
      return;
    }
    const [primary] = names(part);
    const module = primary && views.loaded.get(primary);
    if (!module) return;
    const complete = 'complete' in module && module.complete;
    if (complete) part.answer?.slots.forEach((slot, i) => checks.set(groups[group][i], ink => complete(ink, slot)));
    return module;
  });
  return {
    actions, checks,
    draft: (g: number) => !!rows[g].sheet?.draft || !!controls[g]?.draft?.(rows[g]),
    digit: (g: number, i: number) => !!rows[g].sheet?.digit?.includes(i) || !!controls[g]?.digit?.(rows[g], i),
  };
}

function Choice({ input, blank, id, selected }: {
  input: Props; blank: Extract<MathBlank, { kind: 'choice' }>; id: string; selected: string[];
}) {
  return <div className="bk-math-options" data-paper-cell={id} role="group" aria-label={blank.label}>
    {blank.choices.map((label, i) => <button key={i} type="button" aria-pressed={selected.includes(label)}
      disabled={input.disabled} onClick={() => input.change(id, toggleChoice(blank, input.at(id), i))}>{label}</button>)}
  </div>;
}

/** 保留原书行间的等号、括号等印刷内容，数字格、运算符和末行的单位分别存笔。 */
function Working({ rows, field }: { rows: string[]; field(index: number): React.ReactNode }) {
  let index = 0;
  return <div className="bk-math-form">{rows.map((row, i) => <div key={i}>
    {row.split('□').map((label, j) => <span key={j}>{j > 0 && field(index++)}{label}</span>)}
  </div>)}</div>;
}

type Typing = { typing: string; setTyping(id: string): void };
function Keyboard({ input, id, blank, typing, setTyping }: Typing & {
  input: Props; id: string; blank: Extract<MathBlank, { kind: 'decimalKeys' | 'letterKeys' }>;
}) {
  const props = { id, ink: input.at(id), onChange: (ink: Ink) => input.change(id, ink), disabled: input.disabled,
    open: typing === id, toggle: () => setTyping(typing === id ? '' : id) };
  return blank.kind === 'letterKeys' ? <LetterKeys cell={blank} {...props}/> : <DecimalKeys cell={blank} {...props}/>;
}

function InstrumentRow({ input, rows, group, typing, setTyping }: Typing &
  { input: Props; rows: MathPart[]; group: number }) {
  const part = rows[group];
  if (part.sheet) return sheets && <sheets.SheetRow {...{ input, part, group }}/>;
  const { plan, disabled, voice, groups, at, field, crop, sy, editAnswer } = input;
  const spec = part.instrument ?? (part.tool.kind === 'instrument' ? part.tool.ref : undefined);
  const image = part.crop && <PaperCrop crop={crop} sy={sy} box={part.crop} label={part.prompt}/>;
  const [view, extra] = part.answer?.views ?? [];
  const controls = names(part).map(name => views.loaded.get(name)!);
  const [primary] = controls;
  const layouts = controls.filter((m): m is Feature => !('Control' in m));
  const ids = groups[group], id = ids[0], scratch = lessonExtras(input.zone, group)[2];
  const row: Row = { input, part, rows, group, id, ids, scratch, field: i => field(group, i),
    write: ink => input.change(id, ink), saveNote: ink => input.note(scratch, ink) };
  const wrap = layouts.find(f => f.crop)?.crop;
  function control(id: string, index: number, blank: MathBlank) {
    for (const f of layouts) {
      const node = f.control?.(row, id, blank);
      if (node !== undefined) return node;
    }
    if (blank.kind === 'choice')
      return <Choice {...{ input, blank, id }} selected={mathSelections(at(id), blank.choices, blank.many)}/>;
    if (blank.kind === 'decimalKeys' || blank.kind === 'letterKeys')
      return <Keyboard {...{ input, id, blank, typing, setTyping }}/>;
    return field(group, index);
  }
  function fields() {
    if (part.answer && primary && 'Control' in primary) {
      const { views: [binding], slots: [slot] } = part.answer;
      const { Control } = primary;
      return <Control key={id} {...{ id, slot, disabled }} view={binding} ink={at(id)}
        edit={editAnswer && (() => editAnswer(id))} change={ink => input.change(id, ink)}/>;
    }
    const content = layouts.find(f => f.fields)?.fields?.(row);
    if (content !== undefined) return content;
    if (part.form) return <Working rows={part.form} field={i => field(group, i)}/>;
    return <div className="bk-math-fields">{part.blanks.map((blank, index) => {
      const id = groups[group][index];
      for (const f of layouts) {
        const node = f.cell?.(row, index, blank);
        if (node !== undefined) return <Fragment key={id}>{node}</Fragment>;
      }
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
    {image && wrap ? wrap(row, image) : image}
    {layouts.map((f, i) => f.before && <Fragment key={i}>{f.before(row)}</Fragment>)}
    {spec?.modes.some(m => m === 'paper') &&
      <InstrumentHost spec={spec} start={plan.starts[plan.parts.indexOf(part)]} mode="paper" {...{ part, disabled, voice }}/>}
    {fields()}
    {layouts.map((f, i) => f.after && <Fragment key={i}>{f.after(row)}</Fragment>)}
  </section>;
}

export function MathLessonPaper(input: Props) {
  const rows = mathRows(input.plan.parts);
  const [typing, setTyping] = useState('');
  const sideRoom = compatibility && rows.some(needsLegacy) && !compatibility.instrumentPaper(rows)
    ? compatibility.needsSideRoom : controlSideRoom;
  return <div className="bk-lesson-stem bk-math-paper" data-side-room={rows.some(p => p.sheet ? p.sheet.side : sideRoom(p)) || undefined}>
    {rows.map((_, group) => <InstrumentRow key={group} {...{ input, rows, group, typing, setTyping }}/>)}
  </div>;
}
