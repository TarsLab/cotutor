/**
 * 随书提问按原讲法的触点取备课。一道题可以有多个图、每个图又有不同解法，
 * 老师要能顺着孩子的话接下去，也要分清屏幕上的演示和孩子自己给出的理由。
 */
import { guidePeek } from '../../schema/book-explanation.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { exerciseRegions } from '../../schema/book-regions.ts';
import { answerRegion } from '../../schema/book-reasoning.ts';
import { paperLocation } from '../journal/book-paper-location.ts';
import { usesFullPaper, attachedCell, bookPlan } from '../../schema/book-activity.ts';
import { questionName } from '../../schema/book-division.ts';
import { canReviewGuide } from '../../schema/book-guide-roll.ts';
import { gridLines, gridCueCounts } from '../../schema/book-voice-cues.ts';
import { gridModes, seriesTool, type GridSeries } from '../../schema/book-grid-series.ts';
import { mathSlot } from '../journal/book-lesson-slot.ts';
import { mathChoice } from '../../schema/book-lesson-fields.ts';
import { sheetRecord } from '../../schema/book-sheet-record.ts';
import { walkZones, zoneRegions, type BookInk, type BookPracticePosition, type Zone, type ZonePage } from '../../schema/index.ts';
import { followFrames, followPage } from '../../schema/book-follow.ts';
import { count } from '../../schema/book-lesson-story.ts';
import { gridDiagram, illustrationPlan } from '../../schema/book-illustration.ts';
import { pageNumber, pageParts } from '../../schema/book-squares.ts';

export function teachingNotes(zone: Zone, hit?: string) {
  const teaching = zone.teacher?.teaching;
  const part = teaching?.parts.find(p => p.hit === hit);
  if (!teaching || !part) return;
  return [
    '整题意图：' + teaching.intent,
    '本问「' + part.hit + '」重点：' + part.focus,
    '数学事实（供核对，不照读）：' + part.facts.join(' '),
    '用到的基础：' + part.needs + ' 难处：' + part.difficulty,
    '可能的误区（没有证据不要推断）：' + part.misconception,
    '理解的依据：' + part.evidence,
    ...part.approaches.map(a => '「' + a.name + '」适用：' + a.when + ' 核对：' + a.check + ' 需要时只提示一步：' + a.hint + ' 停在：' + a.stop),
  ];
}

type Square = NonNullable<BookPracticePosition['square']>;
const location = (zone: string) => '课本第' + (illustrationPlan(zone)?.printed ?? zone.split('-')[0]) + '页' + questionName(zone);
const lineNote = (text?: string) => text ? '本步讲词「' + text + '」。' : '';

// 课本例子、规律观察借用相邻行的答格。换卡、换数和自拟问题的独立作答也不能为演示作证。
function historyCell(q: Zone, start: number, cell: string) {
  if (q.teacher?.grading?.hints.skipHistory?.includes(start)) return;
  return cell;
}

// 使用本题跟学稿中与教具、触点相符的分句。
function gridScript(q: Zone, i: number, hit: string) {
  const mode = gridModes[i], script = q.explanation?.follow;
  const entry = script?.entries[i];
  const size = gridDiagram(q.id);
  if (!size || !mode || entry?.kind !== 'grid' || entry.hit !== hit ||
      entry.cues.length !== gridCueCounts(size)[i]) return;
  return { ...gridLines(seriesTool(mode, size), script), size };
}

/** 先核对暂停的动作，再按同一题里更早的触点还原定格。提问只附回看处的备课和作答记录。 */
function reviewContext(q: Zone, start: number, s: Square, pause: string) {
  if (s.reviewStart === undefined || !canReviewGuide(q.id, start, s.reviewStart)) return;
  const parts = pageParts(q.id);
  const old = parts.find(p => p.start === s.reviewStart);
  const steps = q.explanation?.methods[0].steps, current = steps?.[start]?.hit;
  if (!old || !current) return;
  const hit = steps?.[old.start]?.hit, teacher = teachingNotes(q, hit);
  if (!hit || !teacher || (old.cells.length && !validCell(q, old.cells[0]))) return;
  const cell = old.cells.length ? historyCell(q, old.start, old.cells[0]) : undefined;
  let result: string;
  const tool = pageTool(q.id);
  if (tool === 'grid') {
    const lines = gridScript(q, parts.indexOf(old), hit);
    if (!lines) return;
    result = lines.equation + lines.ending;
  } else if (tool) {
    const last = followPage(q.id, old.start, q.explanation?.follow)?.frames.at(-1);
    if (!last || !('speech' in last) || last.phase !== 'fill') return;
    result = last.speech;
  } else {
    const last = followFrames(q.id, old.start, q.explanation?.follow).at(-1);
    if (!last?.demo) return;
    result = last.summary.replace(/。$/u, '') + '。';
  }
  const where = location(q.id) + '。' + (s.closed ? '收起前' : '提问时')
    + '在回看「' + hit + '」的示范。' + result + '讲解停在「' + current + '」，' + pause
    + '结合回看的内容回答，示范不代表独立作答。'
    + (cell && old.cells.length > 1 ? '如有批改记录，只对应回看这一问的第一空。' : '');
  return { cell, where, teacher };
}

function validCell(q: Zone, cell: string) {
  const regions = q.explanation?.nested ? exerciseRegions(q) : zoneRegions(q);
  return attachedCell(q.id, cell) || regions.some(r => pageNumber(q.id) + '.' + r.id === cell &&
    answerRegion(r, false, q.teacher?.activity));
}

function screen(s: Square, index: number, { rows, cols }: GridSeries) {
  if ((s.row ?? 0) > rows || (s.lit ?? 0) > cols || (s.spoken ?? 0) > cols) return;
  const middle = '中间' + count(rows - 2) + '排';
  switch (s.phase) {
    case 'swipe':
      if (index || !s.row || s.lit == null || (s.spoken ?? 0) > s.lit) return;
      return '正在向右滑第' + s.row + '排，这排已亮' + s.lit + '格。' + (s.row === 1 && s.spoken ? '数数进度到' + s.spoken + '。' : '');
    case 'slide': return index === 1 ? middle + '还没有滑到对齐的位置。' : undefined;
    case 'turn': return index === 2 ? '左边一整块还没有转动。' : undefined;
    case 'move': return index === 2 ? '左边一整块已转动，等待移入右上角。' : undefined;
    case 'ready': return [count(rows) + '排已经滑完', middle + '已对齐', '已转动并拼好'][index] + '，等孩子点括号，尚未列式。';
    case 'count': return !index && s.row ? '正在演示逐排连加，累计到第' + s.row + '排，共' + s.row * cols + '格。' : undefined;
    case 'multiply': return '正在演示乘法算式，乘号右边的因数已经出现，等号后的得数还未出现。';
    case 'result': return '演示算式已显示得数。';
    case 'fill': return '得数正落进示范括号。这是演示，孩子还没有交这次答案。';
    case 'write': return '在无提示的写字格自行作答，当前草稿尚未提交。';
    case 'submitted': return '孩子已提交这一个空的手写答案，批改以服务端凭据为准。';
  }
}

function gridContext(zone: Zone, start: number, s: Square, hit?: string) {
  if (!hit || s.step !== undefined ||
      !exerciseRegions(zone).some(r => pageNumber(zone.id) + '.' + r.id === s.cell && r.kind === 'write' && r.cell === 'blank')) return;
  const index = bookPlan(zone.id)!.starts.indexOf(start);
  const lines = gridScript(zone, index, hit);
  if (!lines) return;
  const prep = teachingNotes(zone, hit), progress = screen(s, index, lines.size);
  if (!progress) return;
  if (s.reviewStart !== undefined) return reviewContext(zone, start, s, progress);
  const cue = s.phase === 'multiply' ? lines.equation : s.phase === 'result' ? lines.fact :
    s.phase === 'fill' ? lines.ending : s.phase === 'count' && s.row ? lines.totals[s.row - 1] : undefined;
  return {
    cell: s.cell,
    where: '原图引导，' + location(zone.id) + '「' + hit + '」，第' + (index + 1) + '个空。' + (s.closed ? '收起前的进度：' : '提问时：') + progress
      + lineNote(zone.explanation?.follow ? cue : undefined),
    teacher: prep ?? [],
  };
}

// 索引来自讲稿构建产物。长表格逐帧报告进度，按触点直接查，避免每次扫描全册。
/** 即便已经收起教具，也可以从本版讲稿核对这个空和它的原图。不凭客户端报来的题号拼提示词。 */
export function squareContext(pos: BookPracticePosition, zones: readonly ZonePage[], cells?: BookInk['cells']) {
  const { square: s, key } = pos;
  if (!s || (s.reviewStart !== undefined && (s.phase === 'write' || s.phase === 'submitted'))) return;
  const zone = key.slice(key.indexOf('.') + 1, key.lastIndexOf('/'));
  const part = pageParts(zone).find(p => p.key === key);
  if (!part || (part.cells.length ? !part.cells.includes(s.cell) : s.cell !== key)) return;
  const n = pageNumber(part.zone), found: Zone[] = [];
  for (const page of zones) if (page.page === n) walkZones(page.zones, z => { if (z.id === part.zone) found.push(z); });
  const q = found[0];
  if (found.length !== 1) return;
  // 读表、找规律等观察步骤没有答格。只允许在本讲稿的动作上提问，不读取或写入作答记录。
  if (part.cells.length ? !validCell(q, s.cell) : !q.teacher?.activity || !usesFullPaper(q.teacher.activity.layout) ||
      s.phase === 'write' || s.phase === 'submitted') return;
  const method = q.explanation?.methods[0], stepAt = method?.steps[part.start];
  const hit = stepAt?.hit, tool = pageTool(q.id);
  if (s.phase === 'prompt' || s.phase === 'peek') {
    if (q.teacher?.activity?.layout !== 'explore' || !q.explanation || !method || !hit || s.reviewStart !== undefined ||
        s.row !== undefined || s.lit !== undefined || s.spoken !== undefined || s.step !== undefined) return;
    const index = method.steps.slice(0, part.start).filter(v => v.hit).length;
    const item = q.teacher.activity.parts[index];
    const peek = s.phase === 'peek' && guidePeek(q.explanation, part.start);
    if (!item || (s.phase === 'peek' && !peek)) return;
    const where = location(q.id) + '「' + hit + '」' + (s.closed ? '收起前' : '提问时') +
      '，题面「' + item.prompt + '」。' + (peek ? '显示的一句提示是「' + peek + '」。' : '正在看题，未展开提示。') +
      '还不能判断孩子做到了哪一步。';
    return { cell: part.cells.length ? s.cell : undefined, where, teacher: teachingNotes(q, hit) ?? [] };
  }
  if (tool === 'grid') return gridContext(q, part.start, s, hit);
  if (s.row !== undefined || s.lit !== undefined || s.spoken !== undefined) return;
  if (!tool) {
    if (!method || !stepAt || (part.start && !hit)) return;
    const notes = teachingNotes(q, hit);
    if (!notes) return;
    const frames = followFrames(q.id, part.start, q.explanation?.follow);
    if (!frames.length) return;
    const writing = s.phase === 'write' || s.phase === 'submitted';
    const frame = frames.find(f => f.step === s.step && f.phase === s.phase);
    if (writing ? s.step !== undefined : !frame) return;
    if (s.reviewStart !== undefined) return reviewContext(q, part.start, s, '第' + (frame!.step + 1) + '步。');
    const progress = writing
      ? (s.phase === 'write' ? '正在无提示作答。' : '这组已交，是否通过只看批改凭据。')
      : '跟着学，画面是「' + frame!.summary + '」。' + lineNote(q.explanation?.follow && frame!.speech)
        + (frame!.action ? '正在这一步，不能认定已做完。' : '这是老师的演示。');
    const spec = bookPlan(q.id), hints = q.teacher?.grading?.hints;
    const heading = spec && 'heading' in spec ? spec.heading : '';
    const topic = (writing && hints?.topic) || (heading ?? '') + (hit ?? method.id);
    const where = location(q.id) + '「' + topic + '」' + (s.closed ? '收起前' : '提问时') + '，' + progress;
    const teacher = ['教学重点（当前小问）', ...notes];
    const focus = writing && spec && hints?.focus?.[spec.starts.indexOf(part.start)];
    if (focus) teacher.push(focus);
    const paper = writing ? onPaper(q, s.cell, cells) : '';
    return { cell: !part.cells.length ? undefined : writing ? s.cell : historyCell(q, part.start, s.cell), where: where + paper, teacher };
  }
  const teacher = teachingNotes(q, hit), plan = followPage(q.id, part.start, q.explanation?.follow);
  if (!hit || !teacher || !plan) return;
  const writing = s.phase === 'write' || s.phase === 'submitted';
  const place = location(q.id) + '「' + hit + '」';
  const hints = q.teacher?.grading?.hints;
  const field = writing ? hints?.cells.find(c => c.cell === s.cell.replace(/^\d+\./, ''))?.field ?? '' : '';
  const where = '原图引导，' + place + field + '。' + (s.closed ? '收起前的进度：' : '提问时：');
  if (writing) {
    if (s.step !== undefined) return;
    const progress = s.phase === 'write' ? '在无提示的写字格自行作答，当前关注这一空。' : '本组已交手写答案，当前关注这一空。通过情况只看批改凭据。';
    return { cell: s.cell, where: where + (hints?.writing?.[s.phase === 'write' ? 'write' : 'submitted'] ?? progress), teacher };
  }
  const step = s.step;
  const matching = plan.frames.filter(f => f.phase === s.phase && f.step === step);
  if (step === undefined || !matching.length) return;
  // 语音展示和手势等待可能共用一步。只说孩子已经完成的动作，不推断他听完了哪句话。
  const progress = () => {
    switch (plan.kind) {
      case 'fact': return step ? '已划过点阵，按列看' + plan.groups + '个' + plan.each + '。' : '正准备按列数点，每列' + plan.each + '个。';
      case 'keys': return ['正在看一组里的白键。', '已数过一组里的白键。', '已数过一组里的白键和黑键。', '已数过' + count(plan.octaves) + '组。'][step]
        + (s.phase === 'result' ? '白键总数已显示，黑键总数尚未显示。' : '')
        + (s.phase === 'fill' ? '两种键的得数都已显示，最后示范怎样列式、写单位和答句。' : '');
      case 'group': {
        const order = plan.first === 1 ? '先添后减' : '先减后添';
        return '每组' + plan.each + '个，' + order + '。' + ['还没移动整组。', '已完成第一种凑法。', '已做完两次整组变化。'][step];
      }
      case 'jump': return '从' + plan.anchor + '出发，每次' + (plan.delta > 0 ? '加' : '减') + Math.abs(plan.delta) + '，已跳' + step + '步，'
        + '当前位置' + (plan.anchor + plan.delta * step) + '，本问共跳' + plan.hops + '步。';
    }
  };
  if (s.reviewStart !== undefined) return reviewContext(q, part.start, s, progress());
  const line = q.explanation?.follow && matching.length === 1 && 'speech' in matching[0] ? matching[0].speech : undefined;
  return { cell: s.cell, where: where + progress() + lineNote(line) + (s.phase === 'fill' ? '已展示完整结果。' : '') + '这是跟做演示，尚未独立交题。', teacher };
}

// 从保存的本题答卷读摆法，不把相邻题、老师演示或尚未松手的一笔当作孩子的操作。
function onPaper(q: Zone, cell: string, cells?: BookInk['cells']) {
  const zone = q.id;
  const spec = bookPlan(zone);
  if (spec?.layout === 'mathLesson') {
    const slot = mathSlot(spec, cell);
    if (!slot) return '';
    const strokes = cells?.[cell] ?? [];
    const position = '这一问是「' + slot.part.prompt + '」，当前在「' + slot.blank.label + '」。';
    const graph = slot.blank;
    if (graph.kind === 'record') {
      const record = sheetRecord(graph, strokes);
      return position + (!strokes.length ? '' : record?.text ? '孩子写的是「' + record.text + '」。' :
        record?.complete ? '孩子已在这一格操作，请结合答卷图看。' : '孩子还在操作。');
    }
    const chosen = graph.kind === 'choice' && mathChoice(strokes, graph.choices, graph.many);
    return position + (chosen ? '孩子选的是「' + chosen + '」。' : '');
  }
  return paperLocation(zone, cell, q.teacher?.grading?.hints, cells);
}
