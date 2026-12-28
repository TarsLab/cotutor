/**
 * 随书提问按原讲法的触点取备课。一道题可以有多个图、每个图又有不同解法，
 * 老师要能顺着孩子的话接下去，也要分清屏幕上的演示和孩子自己给出的理由。
 */
import { placeEntry } from '../../schema/book-math-place-value.ts';
import { wheelText } from '../../schema/book-math-number-wheel.ts';
import { sampleRecord } from '../../schema/book-math-batch-scale.ts';
import { readPairPlot, pairType } from '../../schema/book-math-line-pair.ts';
import { squareRecord } from '../../schema/book-math-set-square.ts';
import { readEdges, edgeName } from '../../schema/book-math-edge-sort.ts';
import { tracedLoops } from '../../schema/book-math-shape-hunt.ts';
import { readPaperCuts, cutSummary } from '../../schema/book-math-paper-slice.ts';
import { readAssembly, assemblyName, pieceNames } from '../../schema/book-math-tile-assembly.ts';
import { readLandmarks, describeMap } from '../../schema/book-math-treasure-plan.ts';
import { describeNumber, numberFromTable } from '../../schema/book-math-number-workshop.ts';
import { readZoo, describeZoo } from '../../schema/book-math-zoo-map.ts';
import { describeArc } from '../../schema/book-math-paper-angle.ts';
import { describeCage } from '../../schema/book-math-cage.ts';
import { sumDescription } from '../../schema/book-math-sum-grid.ts';
import { formulaKeysMark } from '../../schema/book-math-make-formula.ts';
import { describeCubes } from '../../schema/book-math-cube-views.ts';
import { scaleDescription } from '../../schema/book-math-decimal-track.ts';
import { fillDescription } from '../../schema/book-math-decimal-paint.ts';
import { rankDescription } from '../../schema/book-math-metric-rank.ts';
import { altitudeDescription } from '../../schema/book-math-triangle-height.ts';
import { describeDiagonals } from '../../schema/book-math-polygon-fan.ts';
import { seatDescription } from '../../schema/book-math-decimal-column.ts';
import { describeAxes } from '../../schema/book-math-symmetry-axes.ts';
import { areaNotes } from '../../schema/book-math-paper-area.ts';
import { describeGridLines } from '../../schema/book-math-grid-motion.ts';
import { describeShift } from '../../schema/book-math-shift-board.ts';
import { describePour } from '../../schema/book-math-mean-pile.ts';
import { weekSummary } from '../../schema/book-math-local-week.ts';
import { traySummary } from '../../schema/book-math-lunch-tray.ts';
import { pollSummary } from '../../schema/book-math-lunch-poll.ts';
import { exchangeSummary } from '../../schema/book-math-two-kinds.ts';
import { describePattern } from '../../schema/book-math-pattern-bench.ts';
import { describeWindow } from '../../schema/book-math-hundred-window.ts';
import { describeRuler } from '../../schema/book-math-area-ruler.ts';
import { describeLattice } from '../../schema/book-math-lattice-area.ts';
import { describePaint } from '../../schema/book-math-area-paint.ts';
import { describeDraft } from '../../schema/book-math-tile-studio.ts';
import { describeTrial } from '../../schema/book-math-sample-log.ts';
import { describeScheme } from '../../schema/book-math-chance-paint.ts';
import { describeRolls } from '../../schema/book-math-dice-trial.ts';
import { treeSummary } from '../../schema/book-math-planting.ts';
import { describeBlade } from '../../schema/book-math-blade-turn.ts';
import { readTerms } from '../../schema/book-math-quantity.ts';
import { basketLine, readBaskets } from '../../schema/book-math-basket.ts';
import { productLine, readPicks } from '../../schema/book-math-product-cards.ts';
import { dealText, readDeal } from '../../schema/book-math-digit-game.ts';
import { longDigits } from '../../schema/book-math-calculator.ts';
import { commandMark, programText, readCommands } from '../../schema/book-math-courier.ts';
import { barValues, chartSlots, topOfChart } from '../../schema/book-math-bar-chart.ts';
import { rightAt } from '../../schema/book-math-straight.ts';
import { readFleet, fleetName, transportName, seats, cost } from '../../schema/book-math-rental.ts';
import { tripTicks } from '../../schema/book-math-meeting.ts';
import { readBricks, units as wallUnits } from '../../schema/book-math-wall.ts';
import { readCut } from '../../schema/book-math-snip.ts';
import { cornerList, cornerPlace, readTags, choseNone } from '../../schema/book-math-corners.ts';
import { triangleInfo } from '../../schema/book-math-triangle.ts';
import { vertices, closes, rectangleSize, parallelPairs } from '../../schema/book-math-polygon.ts';
import { tileRead, tileContour, mat, stampNames } from '../../schema/book-math-mosaic.ts';
import { edgeParts, readPaint } from '../../schema/book-math-border.ts';
import { dividerMark, readDividers } from '../../schema/book-math-partition.ts';
import { allNames, memberPlaces } from '../../schema/book-math-venn.ts';
import { gridOpening, readAngles, kinds as angleKinds } from '../../schema/book-math-angle.ts';
import { readStrides } from '../../schema/book-math-compass.ts';
import { guidePeek } from '../../schema/book-explanation.ts';
import { shopping, shopLocation } from '../../schema/book-shop.ts';
import { isQuestionPlan, questionLocation } from '../../schema/book-practice-combinations.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { exerciseRegions } from '../../schema/book-regions.ts';
import { answerRegion } from '../../schema/book-reasoning.ts';
import { distanceMark } from '../journal/book-distance-grade.ts';
import { studyLocation } from '../journal/book-study-grade.ts';
import { productLocation } from '../journal/book-product-grade.ts';
import { operationFor, readCuts, readCard } from '../../schema/book-operations.ts';
import { campusOptions } from '../../schema/book-campus-tasks.ts';
import { bodyLabels, campusPosition } from '../../schema/book-campus-material.ts';
import { sharingBoard } from '../../schema/book-sharing-material.ts';
import { readCheck } from '../../schema/book-sharing-tasks.ts';
import { roomField } from '../../schema/book-practice-tables.ts';
import { entryForSlot } from '../../schema/book-exercise-slots.ts';
import { matchGroup } from '../../schema/book-practice-lines.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { usesFullPaper, sharingOperation, activityPlan, divisionExamples, hasQuestionPair, answerKind, attachedCell, bookPlan, multiplesPlan, reasoningPlan } from '../../schema/book-activity.ts';
import { factStart } from '../../schema/book-reasoning.ts';
import { divisionPlan, questionName } from '../../schema/book-division.ts';
import { canReviewGuide } from '../../schema/book-guide-roll.ts';
import { gridLines, gridCueCounts } from '../../schema/book-grid-voice.ts';
import { gridModes, seriesTool, type GridSeries } from '../../schema/book-grid-series.ts';
import { mathSlot } from '../journal/book-math-lesson-grade.ts';
import { readLinks } from '../../schema/book-math-network.ts';
import { segmentEnds } from '../../schema/book-math-ruler.ts';
import { faceMarks, faceNames } from '../../schema/book-math-fold.ts';
import { serialDigits } from '../../schema/book-math-code.ts';
import { mathMark, mathPrintedText } from '../../schema/book-math-lesson.ts';
import { walkZones, zoneRegions, type BookInk, type BookPracticePosition, type Zone, type ZonePage } from '../../schema/index.ts';
import { followFrames, followPage } from '../../schema/book-follow.ts';
import { count, multiplicationFact, num } from '../../schema/book-lesson-story.ts';
import { hasLegacyIllustration } from '../../schema/book-illustration-legacy.ts';
import { gridDiagram, illustrationInk, illustrationPlan, type IllustrationTask } from '../../schema/book-illustration.ts';
import { decodeOral, lessonExtras, pageGroups, pageNumber, pageParts } from '../../schema/book-squares.ts';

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
function historyCell(zone: string, start: number, cell: string) {
  const p = bookPlan(zone);
  if (p?.layout === 'multiples' && p.motif !== 'recall' && (!start || start === p.starts[p.factor])) return;
  if (hasQuestionPair(zone, cell) || (p?.layout === 'reasoning' && (p.task === 'relay' || p.task === 'fingers'))) return;
  if (p?.layout === 'tracks' && p.material.printedFirst && !start) return;
  if (divisionExamples(zone, start) || p?.layout === 'game') return;
  if (p?.layout === 'illustration' && (p.task === 'cards' || p.task === 'cake')) return;
  return cell;
}

// 新题须从本题跟学稿取对应分句，只有早期无稿的旧题可以读旧词。
function gridScript(q: Zone, i: number, hit: string) {
  const mode = gridModes[i], script = q.explanation?.follow;
  const entry = script?.entries[i];
  const size = gridDiagram(q.id);
  if (!size || !mode || (script ? entry?.kind !== 'grid' || entry.hit !== hit ||
      entry.cues.length !== gridCueCounts(size)[i] : !hasLegacyIllustration(q.id))) return;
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
  const cell = old.cells.length ? historyCell(q.id, old.start, old.cells[0]) : undefined;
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
    const prep = q.teacher?.prep?.find(p => p.method === method.id);
    const frames = followFrames(q.id, part.start, q.explanation?.follow), last = frames.at(-1);
    if (!prep || !last) return;
    const writing = s.phase === 'write' || s.phase === 'submitted';
    const frame = frames.find(f => f.step === s.step && f.phase === s.phase);
    if (writing ? s.step !== undefined : !frame) return;
    const progress = writing
      ? (s.phase === 'write' ? '正在无提示作答。' : '这组已交，是否通过只看批改凭据。')
      : '跟着学，画面是「' + frame!.summary + '」。' + lineNote(q.explanation?.follow && frame!.speech)
        + (frame!.action ? '正在这一步，不能认定已做完。' : '这是老师的演示。');
    const plan = divisionPlan(q.id);
    const illustration = illustrationPlan(q.id);
    const card = writing && plan?.layout === 'game' ? multiplicationFact(...plan.card)
      : writing && illustration?.task === 'cards' ? illustration.card.map(num).join('和') + '的卡片' : undefined;
    const topic = card ?? hit ?? method.id;
    const reasoning = reasoningPlan(q.id);
    const spec = bookPlan(q.id);
    const heading = card && plan?.layout === 'game' ? undefined : spec && 'sequence' in spec ? spec.heading
      : plan?.heading ?? illustration?.heading ?? activityPlan(q.id)?.heading ?? multiplesPlan(q.id)?.heading ?? reasoningPlan(q.id)?.heading;
    const where = location(q.id) + '「' + (heading ?? '') + topic + '」' + (s.closed ? '收起前' : '提问时') + '，' + progress;
    const notes = teachingNotes(q, hit);
    if (q.teacher?.teaching && !notes) return;
    if (s.reviewStart !== undefined) return reviewContext(q, part.start, s, '第' + (frame!.step + 1) + '步。');
    const check = illustration ? illustrationChecks[illustration.task] : undefined;
    const teacher = notes ? ['教学重点（当前小问）', ...notes] : ['教学重点：' + prep.goal, '需要的基础：' + prep.needs,
      ...(card ? [] : ['示例只供核对，不直接报答案：' + last.summary]), ...(check ? [check] : []),
      '遇到这种情况再提示：' + prep.when, '只提示一步：' + prep.hint, '停在这里：' + prep.stop];
    if (card) teacher.push('孩子已经换卡，独立作答只看「' + topic + '」，不要套用示范卡。');
    if (writing && reasoning?.task === 'relay') {
      const { factor, rows, targets } = reasoning.relay;
      teacher.push('独立接的是' + factStart(targets[reasoning.starts.indexOf(part.start)], factor) +
        '，不要沿用示范的' + factStart(rows, factor) + '。');
    }
    if (writing && reasoning?.task === 'fingers') teacher.push('独立任务换成' + factStart(reasoning.fingers.target, 9) +
      '。只按孩子自己弯下的手指和答数判断，不能套用前三幅示范。');
    const paper = writing ? onPaper(q.id, s.cell, cells) : '';
    return { cell: !part.cells.length ? undefined : writing ? s.cell : historyCell(q.id, part.start, s.cell), where: where + paper, teacher };
  }
  const teacher = teachingNotes(q, hit), plan = followPage(q.id, part.start, q.explanation?.follow);
  if (!hit || !teacher || !plan) return;
  const writing = s.phase === 'write' || s.phase === 'submitted';
  const place = location(q.id) + '「' + hit + '」';
  const field = !writing ? '' : plan.kind === 'keys' ? (s.cell === part.cells[0] ? '白键' : '黑键')
    : plan.kind === 'group' ? (s.cell === part.cells.at(-1) ? '最下方算式' : plan.first === 1 ? '减法那一行' : '加法那一行') : '';
  const where = '原图引导，' + place + field + '。' + (s.closed ? '收起前的进度：' : '提问时：');
  if (writing) {
    if (s.step !== undefined) return;
    if (plan.kind === 'keys') {
      const progress = s.phase === 'write' ? '在无提示的答卷上自行列式，答句的汉字和单位已印好。'
        : '已提交整张手写答卷，是否通过只看批改凭据。';
      return { cell: s.cell, where: where + progress + '结合琴键图、算式里的单位和答句看孩子的写法。', teacher };
    }
    const progress = s.phase === 'write' ? '在无提示的写字格自行作答，当前关注这一空。' : '本组已交手写答案，当前关注这一空。通过情况只看批改凭据。';
    return { cell: s.cell, where: where + progress, teacher };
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

// 兼容没有逐问备课的旧包。新版只取讲稿当前小问的内容。
const illustrationChecks: Partial<Record<IllustrationTask, string>> = {
  apples: '第一问的除数是熊的只数，商是每只分到的个数。第二问的除数是每袋的个数，商是袋数。',
  circles: '第一问每4颗一圈，求圈数。第二问3个框是已知份数，求每份几个。请孩子指出每个数各表示什么。',
  brushes: '允许自己定每盒支数或盒数。牙刷全部分完且每盒支数相同就可以，核对条件、答数和除法是否在说同一件事。',
  products: '同列上下两个乘数调换，积相同。能用同一句口诀解释比再报一次得数更有用。',
  calendar: '一个整星期有七天。关注整排与星期数的对应，调换因数也成立。',
  links: '连线看两端，交叉不要紧。请孩子从自己选的一片荷叶沿线找到那朵花，再说口诀。',
  cards: '翻卡后按孩子抽到的两张卡片核对口诀。',
  petals: '花心的数固定，沿同一瓣从里到外找另一个乘数和积。',
  objects: '每条小鱼七块。积木每组三行三列，数一面有九块，侧面和顶面不能重复算。因数可以交换。',
  cake: '先听孩子要问什么。区分每盘的草莓数、切成的小块数和其中没有草莓的块数。接受图上说得通的其他乘法问题，按孩子的问题核对算式和单位。',
  missing: '方框在乘号的两边都可能出现。请孩子把填的数带回原式，看看是否等于题里的积。',
};
// 从保存的本题答卷读摆法，不把相邻题、老师演示或尚未松手的一笔当作孩子的操作。
function onPaper(zone: string, cell: string, cells?: BookInk['cells']) {
  const spec = bookPlan(zone);
  if (spec?.layout === 'mathLesson') {
    const slot = mathSlot(spec, cell);
    if (!slot) return '';
    const strokes = cells?.[cell] ?? [];
    const position = '这一问是「' + slot.part.prompt + '」，当前在「' + slot.blank.label + '」。';
    const graph = slot.blank;
    if (graph.kind==='placeKeys' && graph.entry==='自选') {
      const digits=placeEntry(graph,strokes);
      return position+(digits?'孩子自己举的数是'+digits+'，只按位数和首位核对。':'');
    }
    if (slot.part.tool.kind==='paperArea'&&slot.part.tool.task==='格点六边形') {
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      const answer=mathMark(graph,strokes);
      return position+(answer?'孩子填了'+answer+'平方厘米。':'')+areaNotes(cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
    }
    if (slot.part.tool.kind==='placeValue' && slot.part.tool.wheel) {
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      const data=cells?.[lessonExtras(zone,group,spec.page)[2]]??[];
      const text=wheelText(data,String(slot.part.tool.n).length);
      return position+'原题只核对书上示例的读法。'+(text?'孩子自己按顺序转出'+text+'，另作口头读写练习。':'');
    }
    if (slot.part.tool.kind==='localWeek') {
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      return position+weekSummary(cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
    }
    if (slot.part.tool.kind==='lunchPoll') {
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      return position+pollSummary(slot.part.tool,cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
    }
    if (slot.part.tool.kind==='twoKinds') {
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      return position+exchangeSummary(slot.part.tool,cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
    }
    if (slot.part.tool.kind==='batchScale') {
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      const data=cells?.[lessonExtras(zone,group,spec.page)[2]]??[];
      const obs=sampleRecord(slot.part.tool,data);
      return position+'核对书上假设下的推算。'+(obs?'孩子另记了实测值，按这个条件讨论差异。'+obs+'。':'');
    }
    if (graph.kind==='pairPlot') {
      const v=readPairPlot(strokes);
      return position+(v?'已定'+v.points.length+'个点。'+(v.chosen?'孩子选了'+v.chosen+'。':'')+
        (v.points.length===4?'按所画方向，两条直线'+pairType(v.points)+'。':''):'');
    }
    if (graph.kind==='setLine') {
      return position+squareRecord(graph.mode,strokes);
    }
    if (graph.kind==='edgeGroups'&&slot.part.tool.kind==='edgeSort') {
      const v=readEdges(graph.size,graph.paint,strokes),t=slot.part.tool;
      return position+(v?'孩子标出的组有'+(v.groups.map(ns=>ns.map(i=>edgeName(t,i)).join('和')).join('，')||'零组')+
        '。'+(v.draft!==undefined?'还选了'+edgeName(t,v.draft)+'。':''):'');
    }
    if (graph.kind==='shapeLoops') {
      const traced=tracedLoops(graph,strokes);
      return position+(traced?'已围出'+(traced.done.join('、')||'零个')+(traced.path?'，还点到'+traced.path:'')+'。':'');
    }
    if (graph.kind==='sliceLines') {
      const work=readPaperCuts(graph.task,strokes);
      return position+(work?cutSummary(work):'');
    }
    if (graph.kind==='assembly') {
      const pieces=readAssembly(strokes);
      return position+(pieces?.length?'选了'+pieces.map(([k,r,x,y])=>pieceNames[k]+'放在第'+(x+1)+'列第'+(y+1)+'行'+
        (r>=4?'，翻面后':'，')+'顺时针转'+r%4+'个直角').join('。')+'。外框为'+(assemblyName(pieces)??'尚未围成四边形')+'。':'');
    }
    if (graph.kind==='landmarks') {
      const draft=readLandmarks(strokes);
      return position+(draft?describeMap(draft):'');
    }
    if (slot.part.tool.kind==='numberWorkshop') {
      if (graph.kind==='ownNumber') return position+describeNumber(graph.mode,strokes);
      const ids=spec.groups.flat();
      const row=spec.fields[spec.parts.indexOf(slot.part)].map(i=>cells?.[spec.page+'.'+ids[i]]??[]);
      return position+'孩子在数位表里写了'+numberFromTable(row).replaceAll(' ','空')+'。从最高的非空数位读，核对是否大于一亿。';
    }
    if (graph.kind==='zooTrip') {
      const route=readZoo(graph.mode,strokes);
      return position+(route?describeZoo(route):'');
    }
    if (graph.kind==='paperArc') {
      return position+describeArc(graph.mode,strokes);
    }
    if (graph.kind==='legPairs') {
      return position+describeCage(graph,strokes);
    }
    if (graph.kind==='sumGroups') return position+sumDescription(graph,strokes);
    if (graph.kind==='formulaKeys') {
      const line=formulaKeysMark(graph,strokes);
      return position+(line?'孩子排的是'+line+'。':'');
    }
    if (graph.kind==='cubeMarks') return position+describeCubes(graph,strokes);
    if (graph.kind==='factorCut') {
      const cut=mathMark(graph,strokes);
      return position+(cut?'把'+graph.whole+'拆成了'+cut+'和'+(graph.whole-Number(cut))+'。':'还没有选好拆法。');
    }
    if (graph.kind==='scalePoints') return position+scaleDescription(graph,strokes);
    if (graph.kind==='decimalFill') return position+fillDescription(graph.view,strokes);
    if (graph.kind==='rankCards') return position+rankDescription(graph,strokes);
    if (graph.kind==='altitude') return position+altitudeDescription(graph,strokes);
    if (graph.kind==='diagonals') return position+describeDiagonals(graph,strokes);
    if (graph.kind==='columnSeat') return position+seatDescription(graph,strokes);
    if (graph.kind==='axisMarks') return position+describeAxes(graph,strokes);
    if (graph.kind==='latticeTrace') {
      const work=position+describeGridLines(graph,strokes);
      if(slot.part.tool.kind!=='gridMotion'||!slot.part.tool.freeSheet)return work;
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      const free=cells?.[lessonExtras(zone,group,spec.page)[2]];
      return work+(free?.length?'另在空白纸上自由画了'+free.length+'条线段，按孩子的意图讨论，不按平移练习核对。':'');
    }
    if (graph.kind==='shiftPath') return position+describeShift(graph,strokes);
    if (graph.kind==='pourMoves') return position+describePour(graph,strokes);
    if (slot.part.tool.kind==='lunchTray') {
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      return position+traySummary(slot.part.tool,graph.kind==='lunchCodes'?strokes:cells?.[lessonExtras(zone,group,spec.page)[2]]??[]);
    }
    if (graph.kind==='patternTiles') return position+describePattern(graph,strokes);
    if (graph.kind==='windowNumbers') return position+describeWindow(graph,strokes);
    if (graph.kind==='rulerFoot') return position+describeRuler(graph,strokes);
    if (graph.kind==='latticePath') return position+describeLattice(graph,strokes);
    if (graph.kind==='paintedArea') return position+describePaint(graph,strokes);
    if (graph.kind==='tileDraft') return position+describeDraft(graph,strokes);
    if (graph.kind==='trialMarks') return position+describeTrial(graph,strokes);
    if (graph.kind==='chanceFill') return position+describeScheme(graph,strokes);
    if (graph.kind==='rollPaper') return position+describeRolls(graph,strokes);
    if (graph.kind==='treeRow') return position+treeSummary(graph,strokes);
    if (graph.kind==='bladeInk') return position+describeBlade(graph,strokes);
    if (graph.kind==='terms') {
      const parts=readTerms(graph.family,strokes);
      return position+(parts&&strokes.length?'孩子拼的是'+graph.label+'＝'+parts.map(v=>v||'□').join('')+'。':'');
    }
    if (graph.kind==='baskets' && slot.part.tool.kind==='basket') {
      const shop=slot.part.tool, state=readBaskets(graph.columns,strokes);
      if (!state) return position;
      const items=state.rows.filter(r=>r.chosen).map(r=>basketLine(shop,r.counts));
      return position+'记下了'+state.rows.length+'种买法，选中'+items.length+'种。'+
        (items.length?items.join('，')+'。':'')+(state.draft.some(Boolean)?'还在摆'+basketLine(shop,state.draft)+'。':'');
    }
    if (graph.kind==='cardMaximum') {
      const picks=readPicks(graph.cards,strokes);
      if (!picks) return position;
      const chosen=picks.chosen;
      return position+'孩子已记下'+picks.list.length+'种摆法。'+
        (chosen?'选的是'+productLine(chosen)+'。':'还没选定。')+
        '最近试过的有'+(picks.list.slice(-3).map(productLine).join('、')||'零种')+'。按所选的积核对，可能有并列的摆法。';
    }
    if (graph.kind==='deal') {
      const deal=readDeal(strokes);
      return position+(deal?'按孩子实际摆的两行比较。'+dealText(deal)+'。最高位若为零，要按实际位数读。':'');
    }
    if (graph.kind === 'commands') {
      const p=readCommands(strokes);
      return position+(p?.codes.length?'孩子编排的指令是'+programText(p)+'。执行结果为'+commandMark(strokes)+'。':'还没有编排指令。');
    }
    if (slot.part.tool.kind === 'barChart' && (graph.kind === 'barHeights' || slot.part.tool.ask === '调查')) {
      const chart=slot.part.tool, survey=chart.ask==='调查';
      const group=spec.groups.findIndex(g=>g.some(id=>spec.page+'.'+id===cell));
      const data=survey?cells?.[lessonExtras(zone,group,spec.page)[2]]??[]:strokes;
      const slots=chartSlots(chart).filter(s=>!s.given);
      const values=barValues(slots.length,survey?999:topOfChart(chart),data);
      if(!values) return position;
      return position + (survey?'调查人数由孩子记录，允许并列。':'所画直条，不含书上已给的。') +
        slots.map(({item,name},i)=>item+(chart.series.length>1?'的'+name:'')+
          (values[i]===undefined?'未画':values[i]+chart.unit)).join('，')+'。';
    }
    if (graph.kind === 'strides' && slot.part.tool.kind === 'transfer') {
      const pts = readStrides(graph, strokes);
      if (!pts) return position;
      const tool = slot.part.tool;
      const segments = pts.slice(1).map((n,i) => (n>pts[i]?'向右':'向左') + (tool.source === '图尺'
        ? Math.abs(n-pts[i]) + '毫米' : Math.abs(n-pts[i]) === tool.length ? '取了一段与样线一样长的线段' :
          Math.abs(n-pts[i]) < tool.length ? '取的一段比样线短' : '取的一段比样线长'));
      return position + '孩子已定起点。' + (segments.length ? '接着' + segments.join('，') + '。' : '');
    }
    if (graph.kind === 'fleet' && slot.part.tool.kind === 'rental') {
      const data=readFleet(graph,strokes);
      if (!data) return position;
      const t=slot.part.tool;
      if(t.compare){
        const show=(p:[number,number])=>transportName(t,p)+'，共'+seats(t,p)+'个座位，'+cost(t,p)+'元。';
        return position+(data.draft.some(Boolean)?'孩子选了'+show(data.draft):'还没有选择。')+
          (data.rows.length?'另有试摆记录。'+data.rows.map(show).join(''):'');
      }
      const records=data.rows.length?'孩子已记下'+data.rows.map(fleetName).join('。')+'。':'还没记下方案。';
      return position+records+(data.draft.some(Boolean)?'正在试摆'+fleetName(data.draft)+'。':'');
    }
    if (graph.kind === 'trip' && slot.part.tool.kind === 'meeting') {
      const ns=tripTicks(graph,strokes);
      if (!ns?.length) return position;
      const t=slot.part.tool, records=ns.flatMap((n,i)=>i%2?[]:[
        '再过'+(i/2+1)*t.minutes+'分钟，王叔叔距左端'+n+'格，'+
        (ns[i+1]===undefined?'还没标李叔叔':('李叔叔距右端'+(t.parts-ns[i+1])+'格'))]);
      return position + '孩子从题图已有的位置起接着画。' + records.join('。') + '。';
    }
    if (graph.kind === 'bricks') {
      const ns=readBricks(graph,strokes);
      if (!ns?.length) return position;
      return position + '孩子依次取出' + wallUnits(ns).join('、') + '。' +
        (graph.mode==='拼满'?'让孩子看看拼起来的纸带和整条的终点在哪里。':'让孩子指出相邻的两块哪块更长。');
    }
    if (graph.kind === 'cut') {
      const s = readCut(strokes);
      if (!s?.cut) return position + (s?.a!==undefined?'孩子选了剪口的一端。':'');
      const left = s.side===undefined ? '还没有选要留下的那块。' :
        '剪掉的一块有'+s.cut.parts[1-s.side].length+'个角，留下的有'+s.cut.parts[s.side].length+'个角。';
      return position + '孩子的剪口' + (s.cut.mode==='不经过顶点'?'': '经过') + s.cut.mode + '。' + left;
    }
    if (graph.kind === 'tags' && slot.part.tool.kind === 'corners') {
      if (choseNone(strokes)) return position + (graph.mode==='标直角'?'孩子选了没有直角。':'孩子选了没有角。');
      const tags = readTags(graph, strokes);
      if (!tags?.size) return position;
      const tool = slot.part.tool, list = cornerList(tool);
      return position + '孩子标了' + [...tags].map(([i,k])=>{
        const w=list[i];
        return cornerPlace(tool,w) + (k ? '，选作'+angleKinds[k-1] : '') +
          '，此处' + (w.type?'是'+w.type:'接着弧线');
      }).join('。') + '。';
    }
    if (graph.kind === 'outline') {
      return position + strokes.map((row,i)=>{
        const head='第'+(i+1)+'幅';
        if (!closes(row)) return head+'点了'+row.length+'个点，还没有回到起点。';
        const corners=vertices(row), sides=rectangleSize(row);
        return head + (sides ? '相邻两边各长'+sides.map(n=>Number(n.toFixed(2))).join('格和')+'格，四个角都是直角。' :
          corners?.length===3 ? triangleInfo(corners)!.description+'。' :
          corners?.length===4 ? '四边形有'+parallelPairs(corners)+'组平行的对边。' :
          corners ? '封闭图形有'+corners.length+'条边。' : '可以请孩子检查有没有交叉或原路折返。');
      }).join('');
    }
    if (graph.kind === 'mosaicTiles') {
      const ss=tileRead(graph.kit,strokes);
      if(!ss?.length)return position;
      const c=tileContour(graph.kit,ss), names=stampNames(graph.kit);
      return position+'孩子摆了'+ss.length+'块，题目要再摆的总数是'+mat(graph.kit).count+'块。'+
        '从左上起，按每块外框的左上格定位。'+ss.map(([i,r,x,y])=>
          names[i]+'在第'+(y+1)+'行第'+(x+1)+'列'+(r>=4?'，翻过面':'')+'，顺时针转了'+(r%4)+'次四分之一圈').join('。')+
        '。当前拼图'+(c.issue??'外面一圈有'+c.corners.length+'条边')+'。';
    }
    if (graph.kind === 'paint') {
      const list=readPaint(graph,strokes)??[],n=edgeParts(graph.shape).length;
      const missing=edgeParts(graph.shape).flatMap((_,i)=>list.includes(i)?[]:[i+1]);
      return position+(missing.length?'从图上起点顺着边看，还没描到第'+missing.join('、')+'段。':'外面一周已经描完。')+
        (graph.surface?(list.includes(n)?'内部已经涂色。':'内部还没涂色。'):'');
    }
    if (graph.kind === 'dividers') {
      const ids=readDividers(graph,strokes);
      if(!ids?.length)return position;
      const marks=ids.map(i=>i<graph.width-1?'距左边'+(i+1)+'分米的竖线':'距上边'+(i-graph.width+2)+'分米的横线');
      return position+'画了'+marks.join('、')+'。'+dividerMark(graph,strokes)+'。';
    }
    if (graph.kind === 'members') {
      const groups=memberPlaces(graph,strokes);
      if(!groups||!strokes.length)return position;
      const detail=groups.map((g,i)=>['左边','中间','右边'][i]+'放了'+(g.join('、')||'零人'));
      const left=allNames(graph).filter(n=>!groups.some(g=>g.includes(n)));
      return position+detail.join('，')+'。'+(left.length?'还没摆的是'+left.join('、')+'。':'');
    }
    if (graph.kind === 'angles') {
      const rows = readAngles(graph, strokes);
      if (!rows?.some(row=>row.dots.length)) return position;
      const detail = rows.map(({dots,name},i) => '第' + (i+1) + '个角' + (dots.length < 3
        ? ['还没动笔','定了顶点','画了一条边'][dots.length] : '画出' + (gridOpening(dots)?.name ?? '两条共线的边')) +
        (name ? '，孩子选的是「' + name + '」' : ''));
      return position + detail.join('。') + '。' + (graph.count===3 ? '只给老师的核对结果为「' + (mathMark(graph,strokes)??'尚未完成') + '」。' : '');
    }
    if (graph.kind === 'trace') {
      const line = mathMark(graph, strokes);
      const tool=slot.part.tool;
      if(line && tool.kind==='straight' && typeof tool.through!=='string' && line.startsWith('直线')){
        const count=rightAt(tool,line.slice(2)).length;
        return position + '孩子画了「' + line + '」。现在图内共有' + count + '个直角。先请孩子指出原有的和新添的各在哪里。';
      }
      return position + (line ? '孩子画了「' + line + '」。' : '还没画出经过两点的线。');
    }
    if (graph.kind === 'faces') {
      const digits = faceMarks(strokes);
      return position + (digits?.some(Boolean) ? '除前面外，孩子在展开图从上往下、从左往右依次标了「' +
        digits.map(v=>v ? faceNames[v] : '□').join('、') + '」。' : '');
    }
    if (graph.kind === 'longDigits') {
      const text = longDigits(strokes);
      return position + (text ? '孩子从左往右写了「' + text + '」，共' + text.length + '位。' : '');
    }
    if (graph.kind === 'serial') {
      const digits = serialDigits(graph.places, strokes);
      return position + (digits?.some(Boolean) ? '孩子已经编到「' + digits.map(v=>v || '□').join('') + '」。开头的零也占一位。' : '');
    }
    if (graph.kind === 'links') {
      const lines = readLinks(graph,strokes);
      if (!lines?.length) return position;
      const name = (i:number) => graph.dots[i].name;
      const seen = graph.rule === 'path' ? [name(0),...lines.map(([,b])=>name(b))].join('、') :
        lines.map(([a,b])=>name(a) + '与' + name(b)).join('，');
      return position + (graph.rule === 'path' ? '按先后经过' : '已经连了') + '「' + seen + '」。';
    }
    if (slot.part.tool.kind === 'ruler' || slot.part.tool.kind === 'perimeter') {
      const ends = segmentEnds(slot.part.tool.limit, strokes);
      const measured = slot.blank.kind === 'segment' && ends
        ? '孩子的起点和终点在' + ends[0] + '毫米和' + ends[1] + '毫米处，相隔' + Math.abs(ends[1] - ends[0]) + '毫米。'
        : '';
      return position + '尺与图一起缩放，用图内刻度数小格。' + measured;
    }
    const chosen = mathMark(slot.blank, strokes);
    if (chosen && slot.blank.kind === 'decimalKeys') {
      const printed = mathPrintedText(slot.blank, chosen);
      return position + '孩子填了「' + printed + '」。' + (printed !== chosen ? '省略号由题面提供。' : '');
    }
    return position +
      (chosen && slot.blank.kind === 'shade' ? '孩子涂的数量是「' + chosen + '」' +
        (slot.blank.colors ? '，先红后蓝。' : '。') : chosen ? '孩子选的是「' + chosen + '」。' : '');
  }
  if (spec?.layout === 'explore') {
    const i = spec.groups.flat().findIndex(id => spec.page + '.' + id === cell);
    const p = spec.parts[spec.fields.findIndex(row => row.includes(i))];
    const slot = spec.parts.flatMap(part => part.slots)[i];
    if (!p || !slot) return '';
    return '本问题干「' + p.prompt + '」，正在写「' + slot.label + '」。';
  }
  if (spec?.layout === 'practice' && isQuestionPlan(spec) ||
      (spec?.layout === 'timesLesson' || spec?.layout === 'relations') && shopping(spec)) {
    const slot = spec.groups.flat().findIndex(id => spec.page + '.' + id === cell);
    if (slot < 0) return '';
    const location = spec.layout === 'practice' ? questionLocation(spec, slot) : shopLocation(spec, slot);
    const position = '当前位置是' + location + '。';
    if (!hasQuestionPair(zone, cell)) return position;
    const text = decodeOral(cells?.[spec.page + '.' + spec.groups.at(-1)![0]]);
    return text ? position + '孩子写下或听写的问题是' + JSON.stringify(text) + '。这是作答内容。' : position;
  }
  const operation = operationFor(zone);
  if (spec?.layout === 'study' || spec?.layout === 'connections' && spec.task === 'products') {
    const where = spec.layout === 'study' ? studyLocation(spec, cell) : productLocation(spec, cell);
    return where ? '当前位置是' + where + '。' : '';
  }
  if (spec?.layout === 'lengthLesson') {
    const ids = spec.groups.flat().map(id => spec.page + '.' + id);
    const index = ids.indexOf(cell);
    if (index < 0) return '';
    const question = spec.task === 'fit' ? spec.material.sources[index] : 'questions' in spec.material ? spec.material.questions[index]?.ask
      : 'examples' in spec.material && spec.task !== 'centimeter' ? spec.material.examples[index]?.label : undefined;
    const where = question ? '正在看“' + question + '”。' : '第' + (index + 1) + '处。';
    // 首次落笔前整页可能还没有 cells，但从答格仍能定位正在量的对象。
    const mark = distanceMark(spec, index, cells?.[cell]);
    if (mark) return where + '孩子' + (mark.detail ?? '选了“' + mark.value + '”') + '。';
    if (spec.task === 'heads') return '正在数从左往右第' + (index + 1) + '个人物有几个头长。';
    const kind = answerKind(zone, cell);
    if (kind === 'unit') return where + '正在填长度单位。';
    if (kind === 'character') return where + '正在比较两边的长度。';
    return where;
  }
  if (!cells && spec?.layout !== 'illustration') return '';
  cells ??= {};
  if (spec?.layout === 'campus') {
    const ids = spec.groups.flat().map(id => spec.page + '.' + id);
    const index = ids.indexOf(cell);
    if (index < 0) return '';
    if (spec.task === 'record') return index < 3 ? '正在填面向' + spec.material.facing + '时的' + bodyLabels[index + 1] + '。'
      : '正在填第' + (index < 5 ? '一' : '二') + '对相对的方向，两对都可以交换顺序。';
    const options = campusOptions(spec, index);
    const read = (id: string) => decodeMatch(cells[id], options.length);
    if (spec.task === 'plan') {
      const { places } = spec.material;
      const [labels, ...routes] = spec.groups.map(row => row.map(id => read(spec.page + '.' + id)));
      const notes = labels.flatMap((v, i) => v < 0 ? [] : [places[i] + '在' + campusPosition(v)]);
      routes.forEach((route, i) => {
        if (route.some(v => v >= 0)) notes.push('路线' + (i + 1) + '从' + places[0] + '依次点了' +
          route.map(v => v < 0 ? '未点' : campusPosition(v) + '（' + (places[labels.indexOf(v)] ?? '空格') + '）').join('、'));
      });
      return notes.length ? '孩子的图上，' + notes.join('，') + '。' : '还没摆地点。';
    }
    const selected = options[read(cell)];
    return '第' + (index + 1) + '处' + (selected ? '选了“' + selected + '”。' : '还没选择。');
  }
  if (spec?.layout === 'sorting') {
    const ink = spec.groups.flat().map(id => cells[spec.page + '.' + id]);
    if (spec.task === 'buttons') {
      const { boxes } = spec.material;
      const placed = ink.flatMap((v, i) => {
        const box = boxes[decodeMatch(v, boxes.length)];
        return box ? [i + 1 + '号放在' + box] : [];
      });
      return placed.length ? '按原图逐排读，' + placed.join('，') + '。' : '还没放纽扣。';
    }
    if (spec.task === 'pairs' || spec.task === 'vehicles') {
      const cars = spec.task === 'vehicles';
      const marked = ink.slice(cars ? 1 : 0).flatMap((v, i) => readCheck(v) ? [cars ? spec.material.items[i].name : '第' + (i + 1) + '格'] : []);
      return marked.length ? '孩子选了' + marked.join('、') + '。' : '还没选择。';
    }
    if (spec.task === 'leaves') {
      const { names, capacity } = spec.material;
      const painted = names.map((name, i) => name + (decodeMatch(ink[2 * i + 1], capacity) + 1 || '未涂'));
      return '从左到右各列涂圈数为' + painted.join('、') + '。';
    }
  }
  if (spec?.layout === 'timesLesson') {
    const read = (id: string, n: number) => decodeMatch(cells[spec.page + '.' + id], n);
    if (spec.task === 'river') {
      const { stones: riverStones, animals: riverAnimals } = spec.material;
      const steps = spec.groups.map((row, i) => {
        const route = row.map(id => riverStones[read(id, riverStones.length)]).filter(Boolean);
        return riverAnimals[i] + (route.length ? '踩了' + route.join('、') : '还没出发');
      });
      return steps.join('，') + '。';
    }
    if (spec.task === 'triples') {
      const rows = spec.groups.map(([id]) => read(id, spec.material.dots) + 1 || '空');
      return '从上到下，孩子各行圈的点数是' + rows.join('、') + '。';
    }
  }
  if (spec?.layout === 'sharingLesson' && sharingOperation(zone) || spec?.layout === 'timesLesson' && spec.task === 'houses') {
    const ink = spec.groups.flat().map(id => cells[spec.page + '.' + id]);
    if (sharingOperation(zone) === 'check') {
      const marked = ink.flatMap((v, i) => readCheck(v) ? [i + 1] : []);
      return marked.length ? '按原书读序，孩子勾了第' + marked.join('、') + '幅图。' : '还没选择图。';
    }
    if (spec.task !== 'houses' && spec.task !== 'fruit' && spec.task !== 'bones') return;
    const { sources: from, targets: to } = spec.task === 'houses'
      ? { sources: spec.material.cards, targets: spec.material.labels } : sharingBoard(spec.material);
    const lines = ink.flatMap((v, i) => {
      const j = decodeMatch(v, to.length);
      return j < 0 ? [] : ['「' + from[i] + '」连到「' + to[j] + '」'];
    });
    return lines.length ? '孩子已连的线有' + lines.join('、') + '。' : '还没连线。';
  }
  if (spec && operation?.kind === 'order') {
    const placed = spec.groups.flat().map(id => operation.cards[readCard(cells[spec.page + '.' + id], operation.cards)] ?? '空');
    return '从左到右，孩子摆的是' + placed.join('、') + '。';
  }
  if (spec && operation?.kind === 'partition') {
    const cuts = readCuts(cells[cell], operation);
    const description = cuts.map(([x, y, u, v]) => '(' + x + ',' + y + ')到(' + u + ',' + v + ')');
    return cuts.length ? '以左上角为原点，向右、向下数格，孩子画了' + description.join('、') + '。' : '这里还没画分割线。';
  }
  if (spec?.layout === 'practice' && spec.task === 'matchFacts') {
    const lines = spec.material.expressions.flatMap((expr, i) => {
      const link = spec.groups[matchGroup(spec, i)][1];
      const target = decodeMatch(cells[spec.page + '.' + link], spec.material.rhymes.length);
      return target < 0 ? [] : [expr + '连到' + spec.material.rhymes[target]];
    });
    return lines.length ? '孩子已连的线有' + lines.join('、') + '。' : '还没连线。';
  }
  if (spec?.layout === 'lotus' || (spec?.layout === 'illustration' && spec.task === 'links')) {
    const lines = spec.groups.flat().flatMap((id, i) => {
      const line = cells[spec.page + '.' + id]?.[0]?.[0];
      if (!line || line[0] !== i || !Number.isInteger(line[1]) || !spec.flowers[line[1]]) return [];
      const expression = spec.layout === 'lotus' ? spec.expressions[i] : spec.factor + '×' + spec.leaves[i];
      return [expression + '连到' + spec.flowers[line[1]]];
    });
    return lines.length ? '已连的线有' + lines.join('、') + '。' : '';
  }
  const illustration = spec?.layout === 'illustration' ? spec : undefined;
  if (illustration?.task === 'cards' || illustration?.task === 'cake') {
    const card = illustration.task === 'cards';
    const text = decodeOral(cells[card ? cell : illustrationInk(zone).question]);
    return text ? '孩子写下或听写的' + (card ? '口诀' : '问题') + '是' + JSON.stringify(text) + '。这段是作答内容。' : '';
  }
  const group = pageGroups(zone).findIndex(ids => ids.some(id => pageNumber(zone) + '.' + id === cell));
  if (group < 0) return '';
  const active = pageGroups(zone)[group].findIndex(id => pageNumber(zone) + '.' + id === cell);
  const plan = activityPlan(zone), share = plan?.layout === 'share' ? plan : undefined;
  const [, marks, layout] = lessonExtras(zone, share ? active : group);
  let note = divisionPlan(zone) || plan ? '正在写本题第' + (active + 1) + '空。' : '';
  const task = reasoningPlan(zone)?.task;
  if (task || spec?.layout === 'word' || spec?.layout === 'review' || spec?.layout === 'practice' || spec?.layout === 'relations' || spec?.layout === 'sharingLesson' || spec?.layout === 'timesLesson' || spec?.layout === 'sorting') {
    const kind = answerKind(zone, cell);
    const homes = spec?.layout === 'practice' && spec.task === 'homes';
    const label = homes ? roomField(spec, active + (group ? spec.material.rooms.length : 0)).side + '方' +
      spec.material.words.place + '的' + (group ? '方向' : spec.material.words.resident + '名字') :
      task === 'relay' ? '口诀的后半句' : kind === 'equation' ? '完整算式' : kind === 'question' ? '自己提出的问题' :
      kind === 'fact' ? (spec?.layout === 'timesLesson' ? '乘法口诀' : '分类表的名称') : kind === 'character' ? (spec?.layout === 'practice' && spec.task === 'symbols' ? '圆圈里的符号' : '运算符') :
      kind === 'finger' ? '要弯下的手指' : kind === 'unit' ? '单位' : '数字';
    note += '第' + (group + 1) + '组第' + (active + 1) + '处，当前是' + label + '。';
    if (homes) {
      const { words: w, center, rooms } = spec.material;
      note += rooms.length + w.each + w.resident + '的位置由孩子自己选，不沿用示范。以' + center + w.suffix + '为中心看方向。';
    }
    if (spec?.layout === 'practice' && (spec.task === 'cars' && group || spec.task === 'classify'))
      note += '孩子自己定分类标准，先看各列的名称，按他的分法查有没有重数或漏数。';
    if (spec?.layout === 'practice' && spec.task === 'measure')
      note += '当前量' + spec.material.guides[entryForSlot(spec, group)].label + '这条线段。孩子可拖动卷面上的尺子。尺与线段一起缩放，引导他将零刻度对准左端，不能用实体尺量屏幕。只看到答数不能断定孩子量过。';
    const ink = cells[pageNumber(zone) + '.' + pageGroups(zone)[group][0]];
    if (kind === 'question' || hasQuestionPair(zone, cell)) {
      const text = decodeOral(ink);
      if (text) note += '孩子写下或听写的问题是' + JSON.stringify(text) + '。这是作答内容。';
    }
    if (task === 'fingers' && ink?.length === 1 && ink[0].length === 1) {
      const [n, y] = ink[0][0];
      if (Number.isInteger(n) && n >= 1 && n <= 10 && !y) note += '孩子从左数弯下第' + n + '根手指。';
    }
  }
  const multi = multiplesPlan(zone);
  if (multi) {
    const kind = answerKind(zone, cell);
    const label = kind === 'product' ? '一整道乘法算式，包含乘号和等号' : kind === 'digits'
      ? active === 0 && (group > 0 || multi.motif === 'tangram') ? multi.motif === 'tangram' ? '表里的' + multi.material!.table![1] : '数轴上的落点' : '算式中的空'
      : '口诀括号里的内容';
    note += '这行第' + (active + 1) + '空，正在填' + label + '。';
  }
  if (plan?.layout === 'quotient' || plan?.layout === 'dotFacts') {
    const labels = { fact: '整句口诀', character: '口诀里的空', product: '乘法算式', division: '除法算式', digits: '商' };
    const kind = answerKind(zone, cell);
    if (kind in labels) note += '当前填写的是' + labels[kind as keyof typeof labels] + '。';
  }
  if (plan?.layout === 'baskets') note += active ? '求每屉几个。' : '求有几屉。';
  if (illustration && 'statements' in illustration) {
    const sentence = illustration.statements[group];
    const position = active < sentence.length - 1 ? '答句第' + (active + 1) + '空' : '除法算式';
    note += '正在填' + position + '，这问的答句是「' + sentence.join('（ ）') + '」。';
  }
  if (illustration?.task === 'objects') {
    const { icon, each, unit } = illustration.material.sets[group];
    const label = icon === 'fish' ? '条小鱼' : icon === 'wall' ? '组积木' : '组圆点';
    note += '正在看' + illustration.counts[group] + label + '，每组' + each + unit + '。';
  }
  const bears = illustration?.task === 'apples' && group === 0;
  const dots = illustration?.task === 'circles' && group === 1;
  const total = share?.total ?? (bears ? illustration.total : dots ? illustration.dotTotal : undefined);
  const parts = share?.parts[active] ?? (bears || dots ? illustration.material.parts : undefined);
  const items = cells[layout]?.[0];
  if (items && total !== undefined && parts !== undefined) {
    const counts = Array<number>(parts).fill(0), seen = new Set<number>();
    for (const [i, n] of items) {
      if (!Number.isInteger(i) || !Number.isInteger(n) || i < 0 || n < 0 || i >= total || n >= counts.length || seen.has(i)) return '';
      counts[n]++; seen.add(i);
    }
    const label = share ? { yogurt: '酸奶', honey: '蜂蜜', banana: '代替香蕉的小棒' }[share.item] : count(parts) + (bears ? '只熊的苹果' : '个框里的圆片');
    const unit = share ? { yogurt: '盒', honey: '罐', banana: '根' }[share.item] : '个';
    note += label + '从左到右各有' + counts.join('、') + unit + '，未分' + (total - seen.size) + unit + '。';
  }
  if (cells[marks]?.length) note += '孩子在题图上做了记号。';
  return note;
}
