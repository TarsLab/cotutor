/**
 * 给老师描述独立答卷的当前格和已经落盘的操作。格名一律从本题已核对的卷面取，
 * 位置表只能选择本题内的下标。不会为未落笔的操作选择一个默认值。
 */
import { walkZones, type ZonePage, type BookInk } from '../../schema/index.ts';
import type { IndependentHints } from '../../schema/book-paper-hints.ts';
import { bookPlan, type BookActivities } from '../../schema/book-activity.ts';
import { readCard, readCuts } from '../../schema/book-operations.ts';
import { decodeSpan } from '../../schema/book-distance-material.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import { illustrationInk } from '../../schema/book-illustration.ts';
import { decodeOral, lessonExtras, pageGroups, paperNotes } from '../../schema/book-squares.ts';

type Hint = IndependentHints['cells'][number];
type Ink = BookInk['ink'];
function describe(mark: NonNullable<Hint['mark']>, ink: Ink | undefined, index: number) {
  switch (mark.kind) {
    case 'choice': return mark.options[decodeMatch(ink, mark.options.length)];
    case 'pair': case 'point': {
      if (ink?.length !== 1 || ink[0].length !== 1) return;
      const [x, y] = ink[0][0];
      if (!Number.isInteger(x) || !Number.isInteger(y)) return;
      if (mark.kind === 'pair') return x === index ? mark.options[y] : undefined;
      return !y ? mark.options[x - 1] : undefined;
    }
    case 'check': {
      const value = readCheck(ink);
      return value ? mark.yes : value === false ? mark.no : undefined;
    }
    case 'span': {
      const ends = decodeSpan(ink);
      if (ends?.every(n => mark.ticks.includes(n))) return '孩子选了刻度' + ends.join('和') + '。';
      return;
    }
    case 'oral': {
      const text = decodeOral(ink);
      if (!text) return;
      return '孩子写下或听写的' + (mark.as === 'phrase' ? '口诀' : '问题') + '是' + JSON.stringify(text) +
        (mark.as === 'question' ? '。这是作答内容。' : '。这段是作答内容。');
    }
  }
}

export function paperLocation(zone: string, cell: string, hints?: IndependentHints, cells?: BookInk['cells']) {
  const plan = bookPlan(zone);
  if (!plan?.paper || !hints || !cells && !hints.early) return '';
  const { page, paper } = plan;
  const ids = paper.rows.flatMap(row => row.cells);
  const index = ids.findIndex(id => page + '.' + id === cell);
  if (index < 0 || hints.cells.length !== ids.length || hints.cells.some((h, i) => h.cell !== ids[i])) return '';
  const ink = (i: number) => ids[i] ? cells?.[page + '.' + ids[i]] : undefined;
  const read = (i: number) => {
    const { mark, from, empty } = hints.cells[i];
    if (!mark) return '';
    const at = from ?? i;
    const strokes = mark.kind === 'oral' && mark.as === 'statement'
      ? paper.submit.extra === 'question' && cells ? cells[illustrationInk(zone).question] : undefined : ink(at);
    return describe(mark, strokes, at) ?? empty ?? '';
  };
  const { summary } = hints;
  if (summary?.kind === 'list') {
    const notes = (summary.order ?? ids.map((_, i) => i)).map(read).filter(Boolean);
    return notes.length ? (summary.prefix ?? '') + notes.join(summary.separator) + (summary.suffix ?? '') : summary.empty ?? '';
  }
  if (summary?.kind === 'cards') {
    const { cards } = summary;
    const placed = ids.map((_, i) => cards[readCard(ink(i), cards)] ?? '空');
    return '从左到右，孩子摆的是' + placed.join('、') + '。';
  }
  if (summary?.kind === 'cuts') {
    const cuts = readCuts(ink(index), summary);
    const lines = cuts.map(([x, y, u, v]) => '(' + x + ',' + y + ')到(' + u + ',' + v + ')');
    return lines.length ? '以左上角为原点，向右、向下数格，孩子画了' + lines.join('、') + '。' : '这里还没画分割线。';
  }
  if (summary?.kind === 'paths' || summary?.kind === 'routes') {
    let next = 0;
    const groups = pageGroups(zone).map(row => row.map(() => next++));
    if (summary.kind === 'paths') {
      if (groups.length !== summary.names.length) return '';
      return groups.map((row, i) => {
        const route = row.map(read).filter(Boolean);
        return summary.names[i] + (route.length ? summary.verb + route.join('、') : summary.empty);
      }).join('，') + '。';
    }
    const { places, positions } = summary;
    const [labels, ...routes] = groups.map(row => row.map(i => decodeMatch(ink(i), positions.length)));
    if (labels.length !== places.length) return '';
    const notes = labels.flatMap((v, i) => v < 0 ? [] : [places[i] + '在' + positions[v]]);
    routes.forEach((route, i) => {
      if (route.some(v => v >= 0)) notes.push('路线' + (i + 1) + '从' + places[0] + '依次点了' +
        route.map(v => v < 0 ? '未点' : positions[v] + '（' + (places[labels.indexOf(v)] ?? '空格') + '）').join('、'));
    });
    return notes.length ? '孩子的图上，' + notes.join('，') + '。' : '还没摆地点。';
  }
  const hint = hints.cells[index];
  let note = (hint.note ?? '') + read(index);
  if (hint.extras === undefined) return note;
  const [, marks, layout] = lessonExtras(zone, hint.extras);
  if (!paperNotes(zone).includes(marks)) return note;
  const items = cells?.[layout]?.[0];
  if (items && hint.layout) {
    const { parts, total, label, unit } = hint.layout;
    const counts = Array<number>(parts).fill(0), seen = new Set<number>();
    for (const [i, n] of items) {
      if (!Number.isInteger(i) || !Number.isInteger(n) || i < 0 || n < 0 || i >= total || n >= counts.length || seen.has(i)) return '';
      counts[n]++; seen.add(i);
    }
    note += label + '从左到右各有' + counts.join('、') + unit + '，未分' + (total - seen.size) + unit + '。';
  }
  if (cells?.[marks]?.length) note += '孩子在题图上做了记号。';
  return note;
}

/** 日志只记格名。随书说明须从当前课中已核准的原笔通道反查，不能指定另一题或任意格名。 */
export function paperEvents(pages: readonly ZonePage[], plans: BookActivities) {
  const actions = new Map<string, string>();
  for (const page of pages) walkZones(page.zones, q => {
    const events = q.teacher?.grading?.hints.events;
    const plan = plans[q.id], paper = plan?.paper;
    if (!events || !paper || plan.page !== page.page) return;
    const extra = paper.submit.extra;
    if ((extra === 'work' || extra === 'question') && events[extra])
      actions.set(illustrationInk(q.id, plan)[extra], events[extra]);
    for (const [i, row] of paper.rows.entries()) {
      if (events.note && row.sheet.note) actions.set(lessonExtras(q.id, i, page.page)[2], events.note);
      if (events.answer) for (const cell of row.cells) actions.set(page.page + '.' + cell, events.answer);
    }
  });
  return actions;
}
