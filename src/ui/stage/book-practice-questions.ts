/**
 * 舞台按当前课的题区、跟学起点、答题格和教具组装入口。未配齐的题没有跟学入口，轻点只听题，
 * 同一课的多组三图、琴键和数列分别定位，回看时只给老师截当前题或当前行。
 */
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import type { Box } from '../../schema/index.ts';
import type { SceneCell } from '../../chalk/index.ts';
import { attachedCell, bookPlan } from '../../schema/book-activity.ts';
import { gridModes } from '../../schema/book-grid-series.ts';
import { answerRegion, nestedCells, pageCellNames } from '../../schema/book-reasoning.ts';
import { pageParts, pageGroups, type PagePart } from '../../schema/book-squares.ts';

/** 只绑定三幅图的作答区。每一幅图的尺寸和画法在点题后加载。 */
function squareLesson(area: BookGuideArea, parts: PagePart[]) {
  const regions = (area.ownRegions ?? area.regions).filter(r => r.kind === 'write' && r.cell === 'blank').sort((a, b) => a.box[0] - b.box[0]);
  if (parts.length !== gridModes.length || regions.length !== parts.length ||
      regions.some((r, i) => area.page + '.' + r.id !== parts[i].cells[0])) return;
  return { area, parts, keys: parts.map(p => p.key), cells: parts.map(p => p.cells[0]) };
}

export function practicePage(guides: BookGuideArea[]) {
  return guides.flatMap(area => {
    const { id: zone, page } = area;
    const plan = bookPlan(zone);
    if (plan?.page !== page) return [];
    // 取格范围与编稿时的 activityProblems 一致。
    // 讲稿按题异步补在原 area 上，不能用展开运算复制一份。
    const regions = nestedCells(plan) ? area.regions : area.ownRegions ?? area.regions;
    const ids = pageCellNames(plan);
    if ((plan.layout !== 'mathLesson' && regions.length !== ids.length) || ids.some(id => !regions.some(r =>
      r.id === id && (answerRegion(r, true, plan) || plan.layout === 'explore' && plan.notes?.includes(id))))) return [];
    const parts = pageParts(zone);
    const steps = area.script.methods[0].steps;
    const starts = steps.flatMap((s, i) => i === 0 || s.hit ? [i] : []);
    if (starts.length !== parts.length || parts.some((p, i) => starts[i] !== p.start)) return [];
    const needsGrid = plan.player === 'grid';
    const grid = needsGrid ? squareLesson(area, parts) : undefined;
    if (needsGrid && !grid) return [];
    const groups = pageGroups(zone).map(g => g.map(id => page + '.' + id));
    return [{ zone, area, parts, groups, grid }];
  });
}

/** 答卷按手写格、跟学按正在讲的小问认出是哪道三图题。 */
export function currentSquares(questions: Question[], pad?: string, key?: string) {
  return questions.find(q => q.grid && (pad ? q.grid.cells.includes(pad) : q.grid.keys.some(k => k === key)))?.grid;
}

export type Question = ReturnType<typeof practicePage>[number];

/** 第一张答卷才建位置索引。附卷格用题框定位，只存入索引，不往原书添加落笔区。 */
export function paperCellLookup(questions: Question[]) {
  let printed: SceneCell[] | undefined;
  const original = new Map<string, SceneCell>(), entry = new Map<string, SceneCell>();
  return (cells: SceneCell[], id: string, use: 'entry' | 'field'): SceneCell | undefined => {
    if (printed !== cells) {
      printed = cells;
      original.clear();
      entry.clear();
      for (const cell of cells) original.set(cell.id, cell);
    }
    // 答卷排格优先用原书尺寸。点附卷入口则先按题框定位，即使同名格也印在纸上。
    if (use === 'field' && original.has(id)) return original.get(id);
    const found = entry.get(id);
    if (found) return found;
    const q = questions.find(q => attachedCell(q.zone, id));
    let cell: SceneCell | undefined;
    if (q) {
      const { top, sy, box: [l, t, r, b] } = q.area;
      cell = { id, kind: 'blank', box: [l, top + t * sy, r, top + b * sy] };
    } else cell = cells.find(c => c.id === id);
    if (cell) entry.set(id, cell);
    return cell;
  };
}

export function firstUnpassed(parts: PagePart[], passed: string[]) {
  // 表格从读表开始，答卷上的求助仍会直接进入所选格。
  const plan = parts.length ? bookPlan(parts[0].zone) : undefined;
  const resume = plan?.layout === 'mathLesson' ? 'intro' : plan?.marks?.resume;
  if (resume === 'always' || resume === 'intro' && !passed.length) return parts[0];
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
  const plan = bookPlan(part.zone), crop = plan?.marks?.crop;
  if (!crop || !plan) return area.box;
  if (crop === 'target') {
    const hit = area.script.methods[0].steps[part.start]?.hit;
    return hit ? area.script.targets?.[hit]?.[0] : undefined;
  }
  if ('bottom' in crop) return [area.box[0], area.box[1], area.box[2], crop.bottom];
  const row = plan.groups.findIndex(ids => ids.some(id => part.cells.includes(area.page + '.' + id)));
  return crop.groups[row];
}
