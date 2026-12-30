/** 随书答卷按原题格序排小问。只有可同步记录需要在交卷前检查是否操作完整。 */
import { SheetRow } from './book-sheet-row.tsx';
import type { BookInk } from '../../schema/index.ts';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import { localMathBlank, mathRows } from '../../schema/book-lesson-fields.ts';
import { sheetRecord } from '../../schema/book-sheet-record.ts';
import type { GridVoice } from './book-grid-voice.ts';
import type { PaperImage } from './lesson-paper-tools.tsx';
import './book-instrument-paper.css';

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

export function paperFields(plan: MathLessonPlan, groups: string[][]) {
  const rows = mathRows(plan.parts);
  const actions = new Set<string>();
  const checks = new Map<string, (ink: Ink) => boolean>();
  rows.forEach((part, group) => part.blanks.forEach((blank, i) => {
    const id = groups[group][i];
    if (localMathBlank(blank)) actions.add(id);
    if (blank.kind === 'record' && blank.sync) checks.set(id, ink => !!sheetRecord(blank, ink)?.complete);
  }));
  return {
    actions, checks,
    draft: (g: number) => !!rows[g].sheet.draft,
    digit: (g: number, i: number) => !!rows[g].sheet.digit?.includes(i),
  };
}

export function MathLessonPaper(input: Props) {
  const rows = mathRows(input.plan.parts);
  return <div className="bk-lesson-stem bk-math-paper" data-side-room={rows.some(p => p.sheet.side) || undefined}>
    {rows.map((part, group) => <SheetRow key={group} {...{ input, part, group }}/>)}
  </div>;
}
