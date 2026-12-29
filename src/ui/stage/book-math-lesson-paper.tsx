/**
 * 混排数学卷与纯随书卷共用题干、裁图、教具和普通格。仅加载有答格的行所需的交互，
 * 全部就绪才挂载，避免先画一个空白手写格、稍后才替换成连线或竖式。
 */
import { Fragment, useState } from 'react';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import { mathRows, type MathPart } from '../../schema/book-math-options.ts';
import { lessonExtras } from '../../schema/book-squares.ts';
import { InstrumentRow, paperFields as basicFields, ready as basicReady, preload as preloadBasic,
  type Props, type RowExtras } from './book-instrument-paper.tsx';
import { paperFeatures } from './book-paper-features.ts';
import { paperCapabilities, needsSideRoom, embedded, writtenByTool, type PaperCapability } from './legacy-math/paper-mode.ts';
import type { Row, Feature } from './math-paper/types.ts';

const modules: Record<PaperCapability, () => Promise<Feature>> = {
  trials: () => import('./math-paper/trials.tsx'),
  place: () => import('./math-paper/place.tsx'),
  measure: () => import('./math-paper/measure.tsx'),
  drawing: () => import('./math-paper/drawing.tsx'),
  color: () => import('./math-paper/color.tsx'),
  select: () => import('./math-paper/select.tsx'),
  notes: () => import('./math-paper/notes.tsx'),
  table: () => import('./math-paper/table.tsx'),
  actions: () => import('./math-paper/actions.tsx'),
  preview: () => import('./math-paper/preview.tsx'),
  columns: () => import('./math-paper/columns.tsx'),
  layout: () => import('./math-paper/layout.tsx'),
  calculator: () => import('./math-paper/calculator.tsx'),
  links: () => import('./math-paper/links.tsx'),
  mark: () => import('./math-paper/mark.tsx'),
  shapes: () => import('./math-paper/shapes.tsx'),
  numbers: () => import('./math-paper/numbers.tsx'),
  pairs: () => import('./math-paper/pairs.tsx'),
};

const custom = paperFeatures(modules, paperCapabilities);
export function ready(parts: MathPart[]) {
  return basicReady(parts) && custom.ready(parts);
}

export async function preload(parts?: MathPart[]) {
  await Promise.all([preloadBasic(parts), custom.preload(parts)]);
}

export function paperFields(plan: MathLessonPlan, groups: string[][]) {
  const { actions, checks } = basicFields(plan, groups), rows = mathRows(plan.parts);
  const columns = custom.loaded.get('columns');
  return {
    actions, checks,
    draft: (g: number) => !!rows[g] && !!columns?.draft?.(rows[g]),
    digit: (g: number, i: number) => !!rows[g] && !!columns?.digit?.(rows[g], i),
  };
}

function extensions(input: Props, rows: MathPart[], group: number): RowExtras | undefined {
  const part = rows[group], names = paperCapabilities(part);
  if (!names.length) return;
  const ids = input.groups[group], id = ids[0], scratch = lessonExtras(input.zone, group)[2];
  const row: Row = { input, part, rows, group, id, ids, scratch, field: i => input.field(group, i),
    write: ink => input.change(id, ink), saveNote: ink => input.note(scratch, ink) };
  const features = names.map(name => custom.loaded.get(name)!);
  const layout = features.find(f => f.fields);
  const wrap = features.find(f => f.crop)?.crop;
  return {
    crop: wrap && (image => wrap(row, image)),
    before: features.map((f, i) => f.before && <Fragment key={names[i]}>{f.before(row)}</Fragment>),
    fields: embedded(part) ? null : layout?.fields?.(row),
    cell(index, blank) {
      for (const f of features) {
        const node = f.cell?.(row, index, blank);
        if (node !== undefined) return node;
      }
      if (writtenByTool.has(blank.kind)) return null;
    },
    control(cell, blank) {
      for (const f of features) {
        const node = f.control?.(row, cell, blank);
        if (node !== undefined) return node;
      }
    },
    after: features.map((f, i) => f.after && <Fragment key={names[i]}>{f.after(row)}</Fragment>),
  };
}

export function MathLessonPaper(input: Props) {
  const [typing, setTyping] = useState('');
  const rows = mathRows(input.plan.parts);
  return <div className="bk-lesson-stem bk-math-paper" data-side-room={rows.some(needsSideRoom) || undefined}>
    {rows.map((part, group) => <InstrumentRow key={group} {...{ input, part, group, typing, setTyping }}
      count={rows.length} extras={extensions(input, rows, group)}/>)}
  </div>;
}
