/** 历史包和混排卷里的旧行。按本卷所需能力继续装载控件，纯随书卷不会请求本文件。 */
import { Fragment } from 'react';
import { LetterKeys } from './letter-keys.tsx';
import { DecimalKeys } from './decimal-keys.tsx';
import { answerViews, controlSideRoom, paperFeatures, type AnswerControl, type AnswerProps } from './features.ts';
import { needsLegacy } from './paper-selection.ts';
import type { Row, Feature } from './controls/types.ts';
import { lessonExtras } from '../../../schema/book-squares.ts';
import { mathSelections, toggleChoice, type MathPart, type MathBlank } from '../../../schema/legacy-math/options.ts';
import { PaperCrop } from '../lesson-paper-tools.tsx';
import { InstrumentHost } from '../book-instrument.tsx';

import type { BookInk } from '../../../schema/lesson.ts';
import type { Props } from '../book-instrument-paper.tsx';
import { oldStyles } from './styles.ts';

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
type Ink = BookInk['ink'];
export { computedRow } from '../../../schema/legacy-math/computed-row.ts';

type View = AnswerProps['view']['kind'];
const modules = {
  ray: () => import('./controls/ray.tsx'),
  links: () => import('./controls/match.tsx'),
  network: () => import('./controls/links.tsx'),
  pairs: () => import('./controls/pairs.tsx'),
  calculator: () => import('./controls/calculator.tsx'),
  numbers: () => import('./controls/numbers.tsx'),
  place: () => import('./controls/place.tsx'),
  columns: () => import('./controls/columns.tsx'),
  drawing: () => import('./controls/drawing.tsx'),
  shapes: () => import('./controls/shapes.tsx'),
  table: () => import('./controls/table.tsx'),
  preview: () => import('./controls/preview.tsx'),
  actions: () => import('./controls/actions.tsx'),
  select: () => import('./controls/select.tsx'),
  mark: () => import('./controls/mark.tsx'),
  layout: () => import('./controls/layout.tsx'),
  notes: () => import('./controls/notes.tsx'),
  color: () => import('./controls/color.tsx'),
  measure: () => import('./controls/measure.tsx'),
} satisfies Record<View, () => Promise<AnswerControl>>;

let compatibility: typeof import('./paper-mode.ts') | undefined;
function names(part: MathPart) {
  const declared = answerViews(part);
  return compatibility && needsLegacy(part) ? [...declared, ...compatibility.legacyViews(part)] : declared;
}
const views = paperFeatures<View | 'trials', AnswerControl | Feature>({
  ...modules, trials: () => import('./controls/trials.tsx'),
}, names);

// 先读旧稿的控件名，再等本卷所需模块齐备。未完成前不能把交互格当普通手写格挂载。
export function ready(parts: MathPart[]) {
  return (!!compatibility || !parts.some(needsLegacy)) && views.ready(parts);
}

export async function preload(parts?: MathPart[]) {
  if (!compatibility && (!parts || parts.some(needsLegacy)))
    compatibility = await import('./paper-mode.ts');
  await views.preload(parts);
}

export function primaryView(part: MathPart) {
  const [first] = names(part);
  return first ? views.loaded.get(first) : undefined;
}

export function sideRoom(rows: MathPart[]) {
  const fits = compatibility && rows.some(needsLegacy) && !compatibility.instrumentPaper(rows)
    ? compatibility.needsSideRoom : controlSideRoom;
  return rows.some(p => !p.sheet && fits(p));
}

export function Styles() { return <style>{oldStyles}</style>; }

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

export function InstrumentRow({ input, rows, group, typing, setTyping }: Typing &
  { input: Props; rows: MathPart[]; group: number }) {
  const part = rows[group];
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
