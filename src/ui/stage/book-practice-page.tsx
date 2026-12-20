/**
 * 二上第 76 页的题号、原图和手写格。三幅方格沿用独立的切拼工具，另四道只在
 * 同一份讲稿有完整触点和作答区时启用。没有琴键手写区的旧包仍用普通讲解。
 */
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import type { Box } from '../../schema/index.ts';
import { pageParts, pageGroups, SQUARES_PAGE, type PagePart, type SquareProgress } from '../../schema/book-squares.ts';

export function practicePage(guides: BookGuideArea[]) {
  const questions = ['76-1.1', '76-1.2', '76-1.4', '76-1.5'].flatMap(zone => {
    const area = guides.find(a => a.page === SQUARES_PAGE && a.id === zone);
    const parts = pageParts(zone);
    const groups = pageGroups(zone).map(g => g.map(id => SQUARES_PAGE + '.' + id));
    if (!area || area.regions.length !== groups.flat().length || groups.flat().some(id => !area.regions.some(r =>
      SQUARES_PAGE + '.' + r.id === id && r.kind === 'write' && r.cell === 'blank'))) return [];
    const steps = area.script.methods[0].steps;
    if (steps.filter(s => s.hit).length !== parts.length || parts.some(p => !steps[p.start]?.hit)) return [];
    return [{ zone, area, parts, groups }];
  });
  return questions.length === 4 ? questions : [];
}
type Question = ReturnType<typeof practicePage>[number];

/** 点数列开头接着本行还未完成的空。点题号也从该题未完成的地方接着学。 */
export function pageEntry(q: Question, start: number, x: number, sceneY: number, passed: string[]) {
  const { parts, area, groups } = q;
  const y = (sceneY - area.top) / area.sy;
  const next = (ps: PagePart[]) => ps.find(p => p.cells.some(id => !passed.includes(id))) ?? ps[0];
  if (x <= 144 || (q.zone === '76-1.5' && y < 823)) return next(parts);
  if (q.zone === '76-1.5') {
    const row = groups[y >= 863 ? 1 : 0];
    return next(parts.filter(p => row.includes(p.cells[0])));
  }
  if (q.zone === '76-1.1') {
    // 指尖落在两行之间时选近的算式，避开 guideHit 对留白默认回第一题的行为。
    return parts.reduce((best, p) => {
      const distance = (a: PagePart) => {
        const box = area.script.targets?.[area.script.methods[0].steps[a.start].hit!]?.[0];
        return box ? Math.hypot(x - (box[0] + box[2]) / 2, (y - (box[1] + box[3]) / 2) * 2) : Infinity;
      };
      return distance(p) < distance(best) ? p : best;
    });
  }
  return parts.find(p => p.start === start) ?? next(parts);
}

/** 追问只给老师这一算式、琴键题干、一栏或数列当前一行的印刷原图。 */
export function pageQuestionBox(area: BookGuideArea, part: PagePart): Box | undefined {
  if (part.zone === '76-1.2') return area.box;
  if (part.zone === '76-1.5') return part.cells[0].includes('上') ? [148, 829, 656, 856] : [148, 870, 881, 897];
  const hit = area.script.methods[0].steps[part.start]?.hit;
  return hit ? area.script.targets?.[hit]?.[0] : undefined;
}

/** 同一段演示可能已讲出同一栏的两个空，或经过本行前面的空，分格记帮助。 */
export function pageHelp(part: PagePart, progress: SquareProgress, remember: (cell: string, p: SquareProgress) => void) {
  if (progress.phase === 'write' || progress.phase === 'submitted') return;
  const step = progress.step ?? 0;
  if (part.zone === '76-1.5') {
    const row = pageGroups(part.zone).find(g => g.some(id => part.cells.includes(SQUARES_PAGE + '.' + id)))!;
    for (const id of row.slice(0, step)) remember(SQUARES_PAGE + '.' + id, { phase: 'result' });
  }
  for (const [i, id] of part.cells.entries()) {
    if (part.zone === '76-1.2' && i === 1 && progress.phase === 'result') continue;
    if (part.zone === '76-1.4' && step === 1 && i === part.cells.length - 1) remember(id, { phase: 'result' });
    else remember(id, progress);
  }
}

export function PageMarks({ questions }: { questions: Question[] }) {
  return <div aria-hidden="true" style={{ pointerEvents: 'none', color: '#287085' }}>
    {questions.map(({ area, zone }) => {
      const { top, sy } = area;
      if (zone !== '76-1.1' && zone !== '76-1.2') return null;
      return <div key={zone}>
        {zone === '76-1.1' && <span className="bk-page-tip" style={{ position: 'absolute', top: top + sy * 78, right: 106, fontSize: 20 }}>点题跟着学　点空自己写</span>}
        {area.regions.map(({ id, box: [l, t, r, b] }) =>
          <div key={id} className="bk-page-mark" data-cell={SQUARES_PAGE + '.' + id} style={{
            position: 'absolute', left: l, top: top + t * sy, width: r - l, height: (b - t) * sy,
            borderBottom: '1.5px solid #84b7c6', lineHeight: (b - t) * sy + 'px', fontSize: 21,
          }}>
            {zone === '76-1.2' && <><span style={{ position: 'absolute', right: '108%', whiteSpace: 'nowrap' }}>{id.slice(-2)}</span>
              <span style={{ position: 'absolute', left: '108%' }}>个</span></>}
          </div>)}
      </div>;
    })}
  </div>;
}
