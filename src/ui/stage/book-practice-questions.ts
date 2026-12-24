/**
 * 舞台按当前课的题区、跟学起点、答题格和教具组装入口。未配齐的题沿用普通讲解，
 * 同一课的多组三图、琴键和数列分别定位，回看时只给老师截当前题或当前行。
 */
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import type { BookMathTool, BookPractice, Box } from '../../schema/index.ts';
import { bookPlan, activityPlan, usesFullPaper } from '../../schema/book-activity.ts';
import { gridModes as modes } from '../../schema/book-grid-voice.ts';
import { legacyGrid } from '../../schema/book-grid-legacy.ts';
import { illustrationInk, illustrationPlan } from '../../schema/book-illustration.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { answerRegion, pageCellNames } from '../../schema/book-reasoning.ts';
import { pageParts, pageGroups, type PagePart } from '../../schema/book-squares.ts';

/** 只对同一道题中可直接比较的三图启用，单独的数排或切拼仍走普通面板。 */
export function gridSeriesKeys(tools: Record<string, BookMathTool> = {}) {
  const byQuestion = new Map<string, string[]>(), keys: string[] = [];
  for (const key of Object.keys(tools)) {
    const question = key.slice(0, key.lastIndexOf('/'));
    if (!byQuestion.has(question)) byQuestion.set(question, []);
    byQuestion.get(question)!.push(key);
  }
  for (const group of byQuestion.values()) {
    if (group.length !== 3) continue;
    group.sort((a, b) => Number(a.split('/').at(-1)) - Number(b.split('/').at(-1)));
    const [left, middle, right] = group.map(k => tools[k]);
    if (left.mode === 'rows' && middle.mode === 'slide' && right.mode === 'stair' && right.shape === 'square'
        && left.rows.length === 4 && middle.rows.length === 4 && middle.moving.length === 2
        && left.rows.every(([x, n], i) => x === left.rows[0][0] && n >= 2 && n === middle.rows[i][1])) keys.push(...group);
  }
  return keys;
}

/** 同样会切拼的其他课本仍按各自讲稿走。按实际作答区绑定，缺一幅图或换了题形就不开。 */
function squareLesson(area: BookGuideArea, parts: PagePart[], tools?: Record<string, BookMathTool>) {
  if (!tools) return;
  const regions = area.regions.filter(r => r.kind === 'write' && r.cell === 'blank').sort((a, b) => a.box[0] - b.box[0]);
  const keys = parts.map(p => p.key);
  if (keys.length !== 3 || regions.length !== 3 || modes.some((mode, i) => {
    const tool = tools[keys[i]], ref = legacyGrid(mode);
    return area.page + '.' + regions[i].id !== parts[i].cells[0] || !tool || tool.mode !== mode || !('rows' in tool) ||
      JSON.stringify(tool.rows) !== JSON.stringify(ref.rows) ||
      (tool.mode === 'slide' && tool.moving.join() !== '1,2') ||
      (tool.mode === 'stair' && ref.mode === 'stair' &&
        (tool.shape !== ref.shape || tool.cells.join() !== ref.cells.join() || tool.line.join() !== ref.line.join()));
  })) return;
  return { area, parts, keys, cells: parts.map(p => p.cells[0]) };
}

export function practicePage(guides: BookGuideArea[], tools?: Record<string, BookMathTool>) {
  return guides.flatMap(area => {
    const { id: zone, page } = area;
    const plan = bookPlan(zone);
    if (plan?.page !== page) return [];
    const ids = pageCellNames(plan);
    if (area.regions.length !== ids.length || ids.some(id => !area.regions.some(r =>
      r.id === id && answerRegion(r, true)))) return [];
    const parts = pageParts(zone);
    const steps = area.script.methods[0].steps;
    const starts = steps.flatMap((s, i) => i === 0 || s.hit ? [i] : []);
    if (starts.length !== parts.length || parts.some((p, i) => starts[i] !== p.start)) return [];
    const needsGrid = pageTool(zone, plan) === 'grid';
    const grid = needsGrid ? squareLesson(area, parts, tools) : undefined;
    if (needsGrid && !grid) return [];
    const groups = pageGroups(zone).map(g => g.map(id => page + '.' + id));
    return [{ zone, area, parts, groups, grid }];
  });
}

// 跟学按题号、答卷按手写格选组。即使上一题的切拼面板尚未退出，落笔也以新格为准。
export function currentSquares(questions: Question[], practice?: BookPractice, pad?: string) {
  return questions.find(q => q.grid && (pad ? q.grid.cells.includes(pad) :
    q.zone === practice?.zone && q.area.page === practice.page))?.grid;
}

export function pianoCells(zone: string) {
  const { marks, work } = illustrationInk(zone);
  return { cells: pageParts(zone)[0].cells, markId: marks[0], workId: work };
}

export type Question = ReturnType<typeof practicePage>[number];

export function firstUnpassed(parts: PagePart[], passed: string[]) {
  // 表格从读表开始，答卷上的求助仍会直接进入所选格。
  const plan = parts.length ? bookPlan(parts[0].zone) : undefined;
  if (plan && !passed.length && usesFullPaper(plan.layout) && plan.layout !== 'study' &&
      (plan.layout !== 'practice' || !parts[0].cells.length)) return parts[0];
  if (plan?.layout === 'study' && (plan.task === 'triangle' || plan.task === 'divisionTable') ||
    plan?.layout === 'practice' && plan.task === 'classify') return parts[0];
  const next = parts.find(p => p.cells.some(id => !passed.includes(id)));
  if (!next) return parts[0];
  // 只剩一空时优先回到该空的专讲，避免重复前面已经做完的总讲。
  const left = next.cells.filter(id => !passed.includes(id));
  if (next.cells.length > 1 && left.length === 1) {
    return parts.find(p => p.cells.length === 1 && p.cells[0] === left[0]) ?? next;
  }
  return next;
}

/** 追问只给老师这一算式、琴键题干、一栏或数列当前一行的印刷原图。 */
export function pageQuestionBox(area: BookGuideArea, part: PagePart): Box | undefined {
  const plan = activityPlan(part.zone);
  if (plan?.layout === 'baskets') return [area.box[0], area.box[1], area.box[2], plan.picture[4]];
  const tool = pageTool(part.zone);
  if (!tool || tool === 'keys') return area.box;
  if (tool === 'jump') {
    const plan = illustrationPlan(part.zone)!;
    const row = plan.groups.findIndex(ids => ids.some(id => part.cells.includes(area.page + '.' + id)));
    const picture = plan.pictures?.[row];
    if (picture) {
      const [, l, t, r, b] = picture;
      return [l, t, r, b];
    }
    return;
  }
  const hit = area.script.methods[0].steps[part.start]?.hit;
  return hit ? area.script.targets?.[hit]?.[0] : undefined;
}
