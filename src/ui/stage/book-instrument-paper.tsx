/**
 * 逐问答卷的公共入口。正式小问按本书绑定开程序，纯随书答卷不加载旧版题型、渲染器和样式。
 * 混排卷沿用同一套格序，分别预取两套入口，等需要的行都准备好才收笔。
 */
import { useState } from 'react';
import type { BookInk } from '../../schema/index.ts';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import { localMathBlank, mathRows, type MathPart } from '../../schema/book-lesson-fields.ts';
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

let sheets: typeof import('./book-sheet-row.tsx') | undefined;
let older: typeof import('./legacy-math/paper.tsx') | undefined;
const previous = (p: MathPart) => !p.sheet && !!p.blanks.length;
export function ready(parts: MathPart[]) {
  const old = parts.filter(previous);
  return (!!sheets || !parts.some(p => p.sheet?.id)) && (!old.length || !!older?.ready(old));
}

export async function preload(parts?: MathPart[]) {
  const old = parts?.filter(previous);
  await Promise.all([
    !sheets && (!parts || parts.some(p => p.sheet?.id)) && import('./book-sheet-row.tsx').then(m => { sheets = m; }),
    (!old || old.length > 0) && import('./legacy-math/paper.tsx').then(m => {
      older = m;
      return m.preload(old);
    }),
  ]);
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
    const module = older?.primaryView(part);
    if (!module) return;
    const complete = 'complete' in module && module.complete;
    if (complete) part.answer?.slots.forEach((slot, i) => checks.set(groups[group][i], ink => complete(ink, slot)));
    return module;
  });
  return {
    actions, checks, previousRule: rows.some(previous) ? older?.computedRow : undefined,
    draft: (g: number) => !!rows[g].sheet?.draft || !!controls[g]?.draft?.(rows[g]),
    digit: (g: number, i: number) => !!rows[g].sheet?.digit?.includes(i) || !!controls[g]?.digit?.(rows[g], i),
  };
}

export function MathLessonPaper(input: Props) {
  const rows = mathRows(input.plan.parts);
  const [typing, setTyping] = useState('');
  const legacy = rows.some(previous) ? older : undefined;
  const side = rows.some(p => p.sheet?.side) || legacy?.sideRoom(rows);
  return <div className="bk-lesson-stem bk-math-paper" data-side-room={side || undefined}>
    {legacy && <legacy.Styles/>}
    {rows.map((part, group) => part.sheet
      ? sheets && <sheets.SheetRow key={group} {...{ input, part, group }}/>
      : legacy && <legacy.InstrumentRow key={group} {...{ input, rows, group, typing, setTyping }}/>)}
  </div>;
}
