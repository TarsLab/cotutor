/**
 * 二上第 76 页的题号、原图和手写格。三幅方格沿用独立的切拼工具，另四道只在
 * 同一份讲稿有完整触点和作答区时启用。没有琴键手写区的旧包仍用普通讲解。
 */
import type { BookGuideArea } from '../../chalk/kit/book-guide.ts';
import type { Box } from '../../schema/index.ts';
import { pageParts, pageGroups, PIANO_ZONE, SQUARES_PAGE, type PagePart, type SquareProgress } from '../../schema/book-squares.ts';
import './book-practice-page.css';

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

export function firstUnpassed(parts: PagePart[], passed: string[]) {
  return parts.find(p => p.cells.some(id => !passed.includes(id))) ?? parts[0];
}

/** 点数列开头接着本行还未完成的空。点题号也从该题未完成的地方接着学。 */
export function pageEntry(q: Question, start: number, x: number, sceneY: number, passed: string[]) {
  const { parts, area, groups } = q;
  const y = (sceneY - area.top) / area.sy;
  if (x <= 144 || (q.zone === '76-1.5' && y < 823)) return firstUnpassed(parts, passed);
  if (q.zone === '76-1.5') {
    const row = groups[y >= 863 ? 1 : 0];
    return firstUnpassed(parts.filter(p => row.includes(p.cells[0])), passed);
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
  return parts.find(p => p.start === start) ?? firstUnpassed(parts, passed);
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

/** 给原书题号加播放角标，保留印刷的数字及进度勋章。只有琴键应用题需要另开答卷的入口。 */
export function PageMarks({ questions, squares, written, earned, onLearn, onPiano }: {
  questions: Question[]; squares: BookGuideArea; written: boolean; earned: (zone: string) => boolean;
  onLearn: (zone: string) => void; onPiano: () => void;
}) {
  const piano = questions.find(q => q.zone === PIANO_ZONE)?.area;
  const row = piano?.regions[0].box;
  return <>
    {[...questions.map(q => q.area), squares].sort((a, b) => a.box[1] - b.box[1]).map(area =>
      <button key={area.id} type="button" className="bk-page-number" data-zone={area.id}
        aria-label={'第 ' + area.id.slice(-1) + ' 题，' + (earned(area.id) ? '已得勋章，再听一遍' : '跟着学')}
        style={{ left: area.box[0] + 14.5, top: area.top + area.sy * (area.box[1] + 11.5) }}
        onPointerDown={e => e.stopPropagation()} onClick={() => onLearn(area.id)}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="10" fill="white" /><path fill="#0b83af" d="M7 5L15 10L7 15Z" /></svg>
      </button>)}
    {piano && row && <button type="button" className="bk-page-pencil" data-written={written}
      aria-label={'第 2 题，' + (earned(PIANO_ZONE) ? '看答卷' : written ? '接着写' : '自己写')}
      style={{ top: piano.top + piano.sy * (row[1] + row[3]) / 2 }}
      onPointerDown={e => e.stopPropagation()} onClick={onPiano}>
      <svg viewBox="0 0 48 50" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g transform="translate(8 38) rotate(40)" stroke="currentColor" strokeWidth="1.65">
          <path d="M-6-34H6V-7L0 3-6-7Z" fill="#ffe4b5" /><path d="M-6-34H6V-7l-3-2-3 2-3-2-3 2Z" fill="#f7bb49" />
          <path d="M-3-31v20" stroke="#ffe798" strokeWidth="3" /><path d="M-6-31v-6q0-4 4-4h4q4 0 4 4v6" fill="#f28974" />
          <path d="M-6-34H6v4H-6Z" fill="#d6e0e6" /><path d="M-2 0H2L0 3Z" fill="currentColor" />
        </g>
        {written && <path d="M7 44q11-5 21-4t-2 4q-7 3 14-1" stroke="#235eaf" strokeWidth="2.3" />}
      </svg>
    </button>}
    <PageBlanks questions={questions} />
  </>;
}

function PageBlanks({ questions }: { questions: Question[] }) {
  return <div aria-hidden="true" style={{ pointerEvents: 'none', color: '#287085' }}>
    {questions.map(({ area, zone }) => {
      const { top, sy } = area;
      if (zone !== '76-1.1' && zone !== '76-1.2') return null;
      return <div key={zone}>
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
