/**
 * 数学课本的交卷规则。批改和撤回共用原书题组，避免把两次不同解法的对格拼成一枚勋章。
 * 原题和示范只由家庭服务读取。连线核对端点，算式核对整行，翻卡玩的是示范后的下一轮。
 */
import { answerRegion } from '../../schema/book-reasoning.ts';
import { distanceAnswers } from './book-distance-grade.ts';
import { campusAnswers } from './book-campus-grade.ts';
import { sortingAnswers } from './book-sorting-grade.ts';
import { timesAnswers } from './book-times-grade.ts';
import { sharingAnswers } from './book-sharing-grade.ts';
import { relationAnswers } from './book-relation-grade.ts';
import { practiceAnswers } from './book-practice-grade.ts';
import { printedProductCount, productRows } from '../../schema/book-connections.ts';
import { connectionAnswers, productLocation } from './book-product-grade.ts';
import { distanceMove, operationPaper, isSortingMark } from '../../schema/book-operations.ts';
import { reviewPlan } from '../../schema/book-review.ts';
import { reviewAnswers } from './book-review-grade.ts';
import { isDeepStrictEqual } from 'node:util';
import { usesFullPaper, lengthLessonPlan, campusPlan, sortingPlan, timesLessonPlan, sharingLessonPlan, sharingOperation, relationPlan, practicePlan, connectionPlan, activityPlan, hasQuestionPair, answerKind, bookPlan, multiplesPlan, reasoningPlan, studyPlan, type MultiplesPlan, type StudyPlan } from '../../schema/book-activity.ts';
import { bandSizes, divisionCell, divisionPositions, triangleCells } from '../../schema/book-study.ts';
import { activityProblems, lessonLayout } from '../../schema/book-activity-source.ts';
import { count, num } from '../../schema/book-lesson-story.ts';
import { CAKE_QUESTION, dependsOnRow, pageGroups, pageNumber, pageZones, PIANO_WORK, PIANO_ZONE, SQUARES_PAGE, SQUARES_ZONE, wholeGroup, type BlankSize, type PaperVerdict } from '../../schema/book-squares.ts';
import { multiplicationFact } from '../../schema/book-lesson-steps.ts';
import { divisionPlan } from '../../schema/book-division.ts';
import { practiceTool } from '../../schema/book-math.ts';
import { teachingProblems, walkZones, type BookInk, type GuideFeedback, type HandInPaper, type SquareSubmission, type Zone, type ZonePage } from '../../schema/index.ts';
import { wordAnswers } from './book-word-grade.ts';
import { comparisons, measures, runners } from '../../schema/book-track-steps.ts';
import { parseArithmetic } from '../../schema/book-arithmetic.ts';
import { reasoningAnswers } from './book-reasoning-grade.ts';

export type SquareRule = { zone: string; answers: ReadonlyMap<string, string>; feedback?: GuideFeedback };
export const CARDS = '74-2', LINKS = '74-1.3', CAKE = '79-1.3';

export const linkPaper = (zone: string) => zone === LINKS || bookPlan(zone)?.layout === 'lotus';

// 一次交出的几组里，先指向第一处没填完的组。已通过的旧笔不必重交，一道整式只算一处。
function groupComment(zone: string, submitted: SquareSubmission[], passed?: string[]) {
  const lead = '这次交的都对了。';
  if (!submitted.length || !passed) return lead;
  const rows = gradingRows(zone);
  const connection = connectionPlan(zone);
  if (connection?.task === 'products') {
    const cells = rows.flat(), done = new Set(passed);
    const todo = cells.findIndex(id => !done.has(id));
    if (todo < 0) return lead;
    if (todo < printedProductCount) return lead + '接下来填' + productLocation(connection, cells[todo]) + '。';
    const left = cells.slice(printedProductCount).filter(id => !done.has(id)).length;
    return lead + (left < 10 ? '还剩' + left + '道除法。' : '接下来写' + productLocation(connection, cells[todo]) + '。');
  }
  const review = reviewPlan(zone);
  if (review) {
    const remaining = rows.flat().filter(id => !passed.includes(id)).length;
    const item = review.task === 'partition' ? '个图形' : review.task === 'order' ? '张卡' : review.task === 'facts' ? '道算式' : '处';
    return lead + '还有' + count(remaining) + item + '没完成。';
  }
  if (studyPlan(zone)) {
    const missing = rows.flat().filter(id => !passed.includes(id));
    return lead + (missing.length ? '还有' + count(missing.length) + '格没完成。' : '');
  }
  const practice = practicePlan(zone);
  if (practice || lessonLayout(bookPlan(zone))) {
    const missing = rows.flat().filter(id => !passed.includes(id));
    if (sharingOperation(zone) === 'match' || distanceMove(zone) === 'match') return lead + '还有' + count(missing.length) + '条线没完成。';
    if (practice?.task === 'matchFacts') {
      const lines = missing.filter(id => rows.some(row => row[1] === id)).length;
      const left = [missing.length - lines, lines].map((n, i) => n ? count(n) + (i ? '条线' : '个得数') : '').filter(Boolean);
      return lead + '还差' + left.join('和') + '。';
    }
    return lead + '还有' + count(missing.length) + '处没完成。';
  }
  const groups = rows.filter(row => submitted.some(s => row.includes(s.cell)));
  const row = groups.find(group => group.some(id => !passed.includes(id)));
  if (!row) return groups.length > 1 ? '这次交的' + count(groups.length) + '组都对了！' : '这一组全对了！';
  const missing = row.filter(id => !passed.includes(id));
  const amount = count(missing.length);
  if (linkPaper(zone)) return '这次都连对了。还差' + amount + '条线。';
  const plan = multiplesPlan(zone);
  const index = rows.indexOf(row);
  const task = reasoningPlan(zone)?.task;
  if (task === 'patterns') {
    const add = missing[0] === row[1];
    const which = '第' + num(index + 1) + '幅图';
    return (groups.length === 1 ? which + '的' + (add ? '乘' : '加') + '法算式写对了。还差' : lead + which + '还差')
      + (add ? '加' : '乘') + '法算式。';
  }
  if (task === 'price' || task === 'compare' || task === 'transfer' || bookPlan(zone)?.layout === 'word') {
    const first = row.indexOf(missing[0]);
    const label = task === 'price' ? '' : first % 2 ? '第二问的' : '第一问的';
    return lead + '还差' + label + (answerKind(zone, missing[0]) === 'equation' ? '算式' : '答数') + '。';
  }
  if (task === 'fingers') return lead + (missing[0] === row[0] ? '还差手势。' : '还差得数。');
  const where = groups.length === 1 ? '' : !plan ? '第' + num(index + 1) + '组'
    : count(index + 2) + (plan.motif === 'tangram' ? '个拼图' : '朵花') + '这一行，';
  if (plan && plan.motif !== 'recall') {
    // 拼图从第二组开始填表，花朵数轴的第二个落点已经印好。每行最后一处都是口诀。
    const table = plan.motif === 'tangram';
    const total = table || row !== rows[0] ? row[0] : undefined;
    if (missing.length === 1 && missing[0] === total)
      return (where ? lead + where : '算式和口诀都对。') + (table ? '表格' : '数轴') + '还差一格。';
    if (missing.every(id => id !== total && id !== row.at(-1))) return lead + where + '算式还差' + amount + '处。';
  }
  const kinds = missing.map(id => answerKind(zone, id));
  const what = kinds.every(kind => kind === 'character' || kind === 'fact') ? '口诀'
    : kinds.every(kind => kind === 'product' || kind === 'division') ? '算式' : '';
  return lead + where + what + '还差' + amount + '处。';
}

/** 只向本次交卷提供一句讲评。批改凭据与措辞无关，旧稿、单格通过和认图失败不能透露整题答案。 */
export function gradeComment(rule: SquareRule, result: { medal: boolean; verdict?: PaperVerdict | 'pending'; passed?: string[]; corrections?: string[]; reason?: string },
  submitted: SquareSubmission[] = []) {
  // 老讲稿可能写的是启发式提问。交卷时只下结论，继续跟学由孩子主动点题号。
  const note = (text?: string) => text && !/[?？]/.test(text) ? text : '';
  const detail = note(result.reason);
  if (detail) {
    if (result.verdict === 'correct') return (result.medal ? '全对了！' : '这一组答对了。') + detail;
    return detail;
  }
  const first = result.corrections?.[0];
  const review = reviewPlan(rule.zone);
  const connection = connectionPlan(rule.zone);
  const practice = practicePlan(rule.zone);
  if (first && sharingOperation(rule.zone)) {
    const action = sharingOperation(rule.zone) === 'match' ? '连线' : '选择';
    return action + '还要再看一看。' + note(rule.feedback?.retry);
  }
  if (first && practice?.task === 'poultry') {
    const i = gradingRows(rule.zone).flat().indexOf(first);
    const where = (i < 2 ? '鸡' : '鸭') + '的' + (i % 2 ? '答数' : '算式');
    if (i < 4) {
      if (result.verdict === 'unclear') return where + '没看清，暂时没法批完。';
      if (result.verdict === 'calculation') return where + '算错了，等号两边的数不相等。';
      if (result.verdict === 'unit') return where + '里的单位需要订正。';
      return where + '需要订正。' + note(rule.feedback?.retry);
    }
  }
  if (first && practice && (result.verdict === 'retry' || result.verdict === 'unclear')) {
    const index = gradingRows(rule.zone).flat().indexOf(first);
    const where = practice.task === 'sachets' ? '第' + num(1 + Math.floor(index / 5)) + '问的' + (index % 5 ? '算式' : '答数')
      : practice.task === 'matchFacts' ? (index < 10 ? '左' : '右') + '边第' + num(1 + Math.floor(index % 10 / 2)) + '道的' + (index % 2 ? '连线' : '得数')
      : practice.task === 'classify' ? '分类表'
      : practice.task === 'homes' ? ['上面', '下面', '左边', '右边'][index % 4] + '房子的' + (index < 4 ? '小动物' : '方向')
      : practice.task === 'cars' ? index < 5 ? '第一张表第' + num(index + 1) + '种车的辆数' : '第二张表'
      : practice.task === 'lengthUnits' ? ['身高的第一个单位', '身高的第二个单位', '手掌宽的单位', '一步长的单位', '旗杆高的单位'][index]
      : practice.task === 'symbols' ? '第' + num(1 + Math.floor(index / 4)) + '行第' + num(1 + index % 4) + '个圈里的符号'
      : practice.task === 'measure' ? (index ? '下面' : '上面') + '这条线段的长度'
      : practice.task === 'compareLengths' ? (index ? '铅笔比小刀长多少' : '小刀比铅笔短多少') + '的答数'
      : practice.task === 'factsLife' && index >= 10 ? '生活题'
      : '第' + num(index + 1) + '道算式的得数';
    if (result.verdict === 'unclear') return where + '没看清，暂时没法批完。';
    return where + '需要订正。' + note(rule.feedback?.retry);
  }
  if (first && connection?.task === 'products') {
    const location = productLocation(connection, first);
    if (result.verdict === 'unclear') return location + '的笔迹没看清，暂时没法批完。';
    if (result.verdict === 'retry') {
      const n = result.corrections!.length;
      const detail = location.endsWith('除法') ? '用积除以一个乘数，商是另一个乘数。'
        : location.includes('小表') ? '小表里的数要能在大表里一起找到。' : note(rule.feedback?.retry);
      return (n > 1 ? '有' + n + '处需要订正，先看' + location : location + '需要订正') + '。' + detail;
    }
  }
  if (first && review) {
    const i = gradingRows(rule.zone).flat().indexOf(first);
    const where = review.groups.length === 2 ? (i < 2 ? '第一问的' : '第二问的') : '';
    if (review.task === 'partition') return '第' + num(i + 1) + '个图形还没有按要求等分。' + note(rule.feedback?.retry);
    if (review.task === 'order') return '第' + num(i + 1) + '张算式卡的位置需要调整。' + note(rule.feedback?.retry);
    if (result.verdict === 'answer') return where + '答数需要订正。';
    if (result.verdict === 'equation') return (review.task === 'facts' ? '第' + num(i + 1) + '道' : where) + '算式需要订正。' + note(rule.feedback?.retry);
  }
  if (first && studyPlan(rule.zone)?.task === 'divisionTable') {
    const at = divisionPositions()[gradingRows(rule.zone).flat().indexOf(first)];
    if (at) {
      const where = '第' + num(at[0]) + '行第' + num(at[1]) + '列';
      if (result.verdict === 'unclear') return where + '的笔迹没看清，暂时没法批完。';
      if (result.verdict === 'retry') {
        const n = result.corrections!.length;
        return (n > 1 ? '有' + count(n) + '格需要订正，先看' + where : where + '的算式需要订正') + '。' + note(rule.feedback?.retry);
      }
    }
  }
  const task = reasoningPlan(rule.zone)?.task;
  const word = bookPlan(rule.zone)?.layout === 'word';
  if (first && (task || word)) {
    const i = gradingRows(rule.zone).flat().indexOf(first);
    const step = word || task === 'transfer' || task === 'compare' ? i % 2 ? '第二步' : '第一步' : '';
    const retry = note(rule.feedback?.retry);
    if (result.verdict === 'unit') return step + '单位需要订正。' + retry;
    if (result.verdict === 'calculation') return step + '计算需要订正，等号两边的数不相等。';
    if (result.verdict === 'answer') return (step ? i % 2 ? '第二问的' : '第一问的' : '') + '答数需要订正。';
    if (task === 'patterns' && result.verdict === 'equation')
      return '第' + num(Math.floor(i / 2) + 1) + '幅图的' + (i % 2 ? '加' : '乘') + '法算式需要订正。' + retry;
    if (result.verdict === 'equation') return step + '算式需要订正。' + retry;
  }
  switch (result.verdict) {
    case 'correct': {
      if (result.medal) return '全对了！' + (note(rule.feedback?.complete) || '这道题完成了。');
      return groupComment(rule.zone, submitted, result.passed);
    }
    case 'retry': {
      const missed = submitted.filter(s => !result.passed?.includes(s.cell));
      if (wholeGroup(rule.zone) && (!submitted.length || dependsOnRow(rule.zone))) {
        const rows = gradingRows(rule.zone).filter(group => submitted.some(s => group.includes(s.cell)));
        const wrong = rows.filter(group => missed.some(s => group.includes(s.cell)));
        const lead = rows.length > 1 ? '这次交的' + count(rows.length) + '组' +
          (wrong.length === rows.length ? '都' : '，' + count(wrong.length) + '组') : '这一组';
        return lead + '需要订正。' + note(rule.feedback?.retry);
      }
      const lead = submitted.length > 1 ? '这次交的' + submitted.length + '处，' +
        (missed.length === submitted.length ? '都需要订正。' : (submitted.length - missed.length) + '处对了，' + missed.length + '处需要订正。')
        : '这里需要订正。';
      return lead + note(rule.feedback?.retry);
    }
    case 'unclear': return '有笔迹没看清，暂时没法批完。';
    case 'unit': return '单位需要订正，别漏掉得数后面的单位。';
    case 'calculation': return '计算需要订正，等号两边的数不相等。';
    case 'equation': return '算式需要订正。' + note(rule.feedback?.retry);
    case 'answer': return '答句里的数和算式的结果不一致。';
    case 'unavailable': return '这次没能批改，笔迹还在，稍后可以再交。';
  }
}

// 分组只依赖随程序发布的题目索引。整张大表逐格恢复凭据时复用同一份分组。
const compiledRows = new Map<string, string[][]>();
export function gradingRows(zone: string) {
  const cached = compiledRows.get(zone);
  if (cached) return cached;
  let rows = pageGroups(zone).map(group => group.map(cell => pageNumber(zone) + '.' + cell));
  // 讲解按行，核对按最小的相互依赖范围。独立格和多解格可混在同一次识图里。
  if (lessonLayout(bookPlan(zone)) || connectionPlan(zone)?.task === 'products' || (practicePlan(zone) && dependsOnRow(zone)))
    rows = rows.flatMap(row => dependsOnRow(zone, row[0]) ? [row] : row.map(id => [id]));
  if (rows.length) compiledRows.set(zone, rows);
  return rows;
}

/** 只发整组的书写宽度，不按空泄露位数。牙刷的不同装法都能写下两位数。 */
export function blankSizes({ zone, answers }: SquareRule): BlankSize[] {
  const connection = connectionPlan(zone);
  const practice = practicePlan(zone);
  const relation = relationPlan(zone);
  if (relation) return relation.groups.map(() => relation.model.kind === 'family' || relation.model.kind === 'split' ? 'square' : 'wide');
  if (practice) return practice.groups.map((row, i) => practice.task === 'classify' || practice.task === 'poultry' ||
    practice.task === 'cars' && i === 1 || hasQuestionPair(zone, row[0]) ? 'long' : 'wide');
  if (connection?.task === 'products') return connection.groups.map((_, i) => i < productRows ? 'wide' : 'long');
  if (operationPaper(zone) || linkPaper(zone) || zone === CAKE || zone === PIANO_ZONE) return [];
  const length = lengthLessonPlan(zone);
  if (length) return length.groups.map(row => answerKind(zone, row[0]) === 'unit' ||
    ['meter', 'cut', 'recall'].includes(length.task) ? 'wide' : 'square');
  const campus = campusPlan(zone);
  if (campus) return campus.groups.map(() => 'square');
  const sorting = sortingPlan(zone);
  if (sorting) return sorting.groups.map(group => dependsOnRow(zone, group[0]) ? 'long' : 'wide');
  const times = timesLessonPlan(zone);
  if (times) return times.groups.map(() => ['signs', 'trays', 'cats', 'peaches', 'apples', 'table'].includes(times.task) ? 'square' : 'wide');
  const share = sharingLessonPlan(zone);
  if (share) return share.groups.map(() => share.task === 'operators' || share.task === 'stools' ? 'square' : 'wide');
  if (reasoningPlan(zone)?.task === 'relay') return gradingRows(zone).map(() => 'long');
  const plan = divisionPlan(zone);
  if (plan?.layout === 'game' || activityPlan(zone)?.layout === 'dotFacts') return ['long'];
  // 口诀的整句横线单独放大，口诀里的括号与商都是小格。
  if (plan?.layout === 'array') return ['square'];
  return gradingRows(zone).map(group => group.every(id => answers.get(id)?.length === 1) ? 'square' : 'wide');
}

export function questionAt(n: number, cell: string) {
  return pageZones(n).find(zone => gradingRows(zone).some(g => g.includes(cell)));
}

/** 修改附页算式、口述问题或行内任一空，撤回依赖它的全部凭据。演算草稿和圈画不参与。 */
export function receiptCells(n: number, key: string, accepted?: Record<string, string>) {
  if (key === PIANO_WORK) return gradingRows(PIANO_ZONE)[0];
  if (key === CAKE_QUESTION) return gradingRows(CAKE)[0];
  const zone = questionAt(n, key);
  if (zone && dependsOnRow(zone)) return gradingRows(zone).find(g => g.includes(key))!;
  if (zone && wholeGroup(zone) && accepted?.[key]) {
    // 旧卷把同一行的凭据存在每个格上。改笔后一起撤回，防止把原笔写回来时复活旧凭据。
    return gradingRows(zone).find(g => g.includes(key))!.filter(id => accepted[id] === accepted[key]);
  }
  return [key];
}

// 同图可以沿行或列读。逐格核对图里的数量和单位，不能只对照一个得数。
function solutions(plan: NonNullable<ReturnType<typeof activityPlan>>, i: number) {
  switch (plan.layout) {
    case 'share': return [String(plan.total / plan.parts[i])];
    case 'baskets': return [String(i ? plan.rows : plan.cols)];
    case 'dotFacts': {
      const { rows: a, cols: b } = plan, total = a * b;
      return i === 0 ? [multiplicationFact(a, b)]
        : i === 1 ? [a + '×' + b + '=' + total, b + '×' + a + '=' + total]
        : [total + '÷' + a + '=' + b, total + '÷' + b + '=' + a];
    }
    case 'quotient': {
      const size = plan.withResult ? 3 : 2, k = Math.floor(i / size);
      const [total, each] = plan.facts[k], n = total / each;
      if (plan.gaps[k].replace('_', num(n)) !== multiplicationFact(each, n)) return [];
      return [i % size === 1 ? num(n) : String(n)];
    }
  }
}

export function anotherReading(zone: string, cell: string, value: string) {
  const plan = activityPlan(zone);
  if (plan?.layout !== 'dotFacts') return false;
  const i = gradingRows(zone)[0].indexOf(cell);
  return i >= 0 && solutions(plan, i).includes(value);
}

// 从题面反算原格应有的值，再读示范。不能因示范少了乘号、错了积而放开一行有误的题。
function multiplesAnswers(p: MultiplesPlan, zone: string, writes: { at: string; text: string }[]) {
  const byId = new Map(writes.map(w => [w.at, w.text]));
  if (byId.size !== writes.length || writes.length !== p.groups.flat().length) return;
  const answers = new Map<string, string>();
  const { factor: k, motif } = p;
  for (const [i, group] of p.groups.entries()) {
    const n = i + 2, total = String(k * n);
    const values = group.map(id => byId.get(id));
    if (motif === 'recall') {
      if (values.some((v, j) => !v || !Array.from({ length: k }, (_, m) => multiplicationFact(m + 1, k))
        .includes(p.gaps![j].replace('_', v)))) return;
    } else {
      const left = String(k), right = String(n), fact = num(n * k);
      const expected = motif === 'tangram'
        ? [total, total, ...(n > 2 && n < k ? [right] : []), ...(n < k ? [total] : []), fact]
        : motif === 'plum'
        ? [...(n > 2 ? [total] : []), right, total, ...(n < k ? [right, total] : []), fact]
        : n === 2 ? [total, total, fact] : [total, left, '×', right, total,
          ...(n < k ? [right, '×', left, total] : []), multiplicationFact(n, k)];
      if (!isDeepStrictEqual(values, expected)) return;
    }
  }
  for (const id of pageGroups(zone).flat()) {
    const line = p.lines?.find(line => line[0] === id);
    let value = byId.get(id)!;
    if (line) {
      const [a, sign, b, result] = line.map(key => byId.get(key)!);
      if (sign !== '×' || +a * +b !== +result) return;
      value = a + sign + b + '=' + result;
    }
    answers.set(p.page + '.' + id, value);
  }
  return answers;
}

// 先由图表反推每个空，再校对每一处示范。反查入口可以重复写同一格，但写法必须一致。
function studyAnswers(p: StudyPlan) {
  switch (p.task) {
    case 'bands': return bandSizes.flatMap(size => [size, 16 / size, 16 / size]).map(String);
    case 'symbols': {
      const left = 48 / 6, right = 18 / 2;
      return [left, 56 / left, right, 27 - right].map(String);
    }
    case 'triangle': return triangleCells.flatMap(([row, col], i) => {
      if (i === 0) return [num(col), num(row * col)];
      return [i === 2 ? num(row * col) : multiplicationFact(col, row)];
    });
    case 'divisionTable': return divisionPositions().map(([r, c]) => divisionCell(r, c));
    case 'history': case 'recall': case 'hideCell': return [];
  }
}

/** 新讲稿的逐问备课、作答映射和起点必须与舞台同版。旧包保留已开放的题。 */
function checkedExercise(sheet: ZonePage, zone: string) {
  if (sheet.page !== pageNumber(zone)) return;
  const matches: Zone[] = [];
  walkZones(sheet.zones, z => { if (z.id === zone) matches.push(z); });
  const [q] = matches;
  const config = bookPlan(zone);
  if (matches.length !== 1 || !config || q.kind !== config.kind) return;
  if (sheet.page === SQUARES_PAGE ? zone !== SQUARES_ZONE && !q.teacher?.teaching : !q.teacher?.prep?.length) return;
  const method = q.explanation?.methods[0];
  if (!method?.steps.length) return;
  const starts = method.steps.flatMap((step, i) => !i || step.hit ? [i] : []);
  if (q.teacher?.activity) {
    if (!q.teacher.teaching || activityProblems(q).length || teachingProblems(q.teacher.teaching, q.explanation).length ||
        !isDeepStrictEqual(config, { page: sheet.page, kind: q.kind, method: method.id, starts, ...q.teacher.activity })) return;
  } else if ('sequence' in config || activityPlan(zone) || config.layout === 'multiples' || config.layout === 'reasoning' || q.teacher?.feedback) return;
  const writes = () => method.steps.flatMap(s => s.write ?? []);
  const checked = (expected: string[] | undefined) => expected && { q, config, method, starts, expected };
  switch (config.layout) {
    case 'lengthLesson': return checked(distanceAnswers(config, writes()));
    case 'campus': return checked(campusAnswers(config, writes()));
    case 'sorting': return checked(sortingAnswers(config, writes()));
    case 'timesLesson': return checked(timesAnswers(config, writes()));
    case 'sharingLesson': return checked(sharingAnswers(config, writes()));
    case 'relations': return checked(relationAnswers(config, writes()));
    case 'practice': return checked(practiceAnswers(config, writes()));
    case 'connections': return checked(connectionAnswers(config, writes()));
    case 'review': return checked(reviewAnswers(config, writes()));
  }
  if (config.layout === 'study') {
    const ids = config.groups.flat(), expected = studyAnswers(config);
    if (ids.length !== expected.length || starts.length !== config.fields.length) return;
    for (const [i, start] of starts.entries()) {
      const writes = method.steps.slice(start, starts[i + 1]).flatMap(step => step.write ?? []);
      const fields = config.fields[i];
      if (writes.length !== fields.length || writes.some((w, j) =>
        w.at !== ids[fields[j]] || w.text !== expected[fields[j]])) return;
    }
    return { q, config, method, starts, expected };
  }
  return { q, config, method, starts, expected: undefined };
}

/** 纯跟学栏目也要校对整套备课，但不能借一张零格答卷发勋章。 */
export function guideOnly(sheet: ZonePage, zone: string): boolean {
  return checkedExercise(sheet, zone)?.expected?.length === 0;
}

export function squareRule(sheet: ZonePage, zone: string): SquareRule | undefined {
  const cells = pageGroups(zone).flat();
  if (!cells.length) return;
  const checked = checkedExercise(sheet, zone);
  if (!checked) return;
  const { q, config, method, starts, expected } = checked;
  const plan = divisionPlan(zone), activity = activityPlan(zone);
  const ids = gradingRows(zone).flat();
  const feedback = q.teacher?.feedback;
  const rule = (answers: SquareRule['answers']): SquareRule => ({ zone, answers, ...(feedback && { feedback }) });
  if (expected) return rule(new Map(ids.map((id, i) => [id, expected[i]])));
  if (config.layout === 'word') {
    const answers = wordAnswers(config, method.steps.flatMap(s => s.write ?? []));
    return answers && rule(answers);
  }
  if (config.layout === 'lotus') {
    const tool = method.steps[0].tool;
    if (tool?.kind !== 'links' || !tool.shared || !isDeepStrictEqual(tool.flowers, config.flowers.map(n => n + '的莲花')) ||
        tool.leaves.length !== ids.length) return;
    const answers = new Map<string, string>();
    const lines: string[][] = [];
    for (const [i, exp] of config.expressions.entries()) {
      const { a, b, result } = parseArithmetic(exp)!;
      const destination = config.flowers.indexOf(result);
      const leaf = num(a) + '除以' + num(b);
      lines.push([leaf, tool.flowers[destination]]);
      if (destination < 0 || leaf !== tool.leaves[i] || !isDeepStrictEqual(method.steps[starts[i + 1] - 1].links, lines)) return;
      answers.set(ids[i], String(destination));
    }
    for (const i of config.flowers.keys()) {
      const part = ids.length + i;
      const last = (starts[part + 1] ?? method.steps.length) - 1;
      if (!isDeepStrictEqual(method.steps[last].links, config.fields[part].map(index => lines[index]))) return;
    }
    return rule(answers);
  }
  if (config.layout === 'reasoning') {
    const answers = reasoningAnswers(config, method.steps.flatMap(s => s.write ?? []));
    return answers && rule(answers);
  }
  if (config.layout === 'multiples') {
    const answers = multiplesAnswers(config, zone, method.steps.flatMap(s => s.write ?? []));
    return answers && rule(answers);
  }
  if (plan) {
    if (method.id !== plan.method || !q.teacher?.prep?.some(p => p.method === method.id) ||
        starts.length !== plan.starts.length || starts.some((v, i) => v !== plan.starts[i])) return;
    if (plan.extra && q.regions?.length) return;
    if (plan.layout === 'game') {
      const [a, b] = plan.card, total = a * b;
      const lines = [a + '×' + b + '=' + total, b + '×' + a + '=' + total, total + '÷' + a + '=' + b, total + '÷' + b + '=' + a];
      return rule(new Map(ids.map((id, i) => [id, lines[i]])));
    }
    if (plan.layout === 'meaning') {
      const values = ['4', '8', '8', '4', '4', '8'];
      return rule(new Map(ids.map((id, i) => [id, values[i]])));
    }
  }
  if (zone === LINKS) {
    const tool = practiceTool(q.explanation, 0), lines = method.steps.at(-1)?.links;
    if (tool?.mode !== 'links' || tool.flowers.length !== ids.length || lines?.length !== ids.length) return;
    const pairs = lines.map(([, flower]) => tool.flowers.findIndex(f => f.name === flower));
    if (pairs.includes(-1) || new Set(pairs).size !== ids.length) return;
    return rule(new Map(ids.map((id, i) => [id, String(pairs[i])])));
  }
  if (zone === CARDS) {
    if (method.id !== '翻卡') return;
    return rule(new Map([[ids[0], String(4 * 7)]]));
  }
  if (zone === CAKE) {
    const cue = method.steps[0].tool;
    if (cue?.kind !== 'mark' || cue.items.length !== 7 || q.explanation?.targets?.第一盘的三颗草莓?.length !== 3) return;
    return rule(new Map([[ids[0], '7块蛋糕，每块3颗草莓']]));
  }
  if (q.regions?.length !== cells.length || !cells.every(id =>
    q.regions?.some(r => r.id === id && answerRegion(r)))) return;
  const writes = method.steps.flatMap(s => s.write ?? []);
  if (writes.length !== cells.length) return;
  // 三行的落点和下方的跳数使用同一把尺。课本印出的第一跳不算一空。
  if (config.layout === 'tracks') {
    const landings = runners.flatMap(({ stride }) => Array.from({ length: 18 / stride }, (_, i) => stride * (i + 1)));
    const jumps = [...comparisons, ...measures].map(({ row, end }) => end / runners[row].stride);
    const expected = [...landings.slice(1), ...jumps];
    if (expected.length !== cells.length || expected.some((value, i) => writes[i].at !== cells[i] || writes[i].text !== String(value))) return;
  }
  const answers = new Map<string, string>();
  for (const [i, cell] of cells.entries()) {
    const value = writes.find(w => w.at === cell)?.text;
    if (!value) return;
    if (config.layout === 'arithmetic') {
      if (value !== String(parseArithmetic(config.expressions[i])?.result)) return;
    } else if (activity) {
      if (!solutions(activity, i).includes(value)) return;
    } else if (plan?.layout === 'array') {
      // 印刷横线必须对应图中的整句口诀，防止把别版的积当作口诀批改。
      if (plan.long?.includes(cell) ? value !== multiplicationFact(plan.rows, plan.cols) : !/^[1-9一二三四五六七八九]$/.test(value)) return;
    } else if (!/^\d{1,2}$/.test(value)) return;
    answers.set(ids[i], value);
  }
  return rule(answers);
}

/** 整题图列全本题所有位置，原笔只交待批的格。旧版局部图只允许恰好包含所交的各组。 */
export function submittedGroups(rule: SquareRule, items: SquareSubmission[], fields?: HandInPaper['fields']) {
  const cells = new Set(items.map(s => s.cell));
  if (!cells.size || cells.size !== items.length || items.some(s => !rule.answers.has(s.cell))) return;
  const rows = gradingRows(rule.zone);
  const groups = rows.filter(group => group.some(id => cells.has(id)));
  const practice = practicePlan(rule.zone);
  // 连线、涂圈和选图都由本机读原笔，图中只给识图老师标出手写格。
  const sorting = sortingPlan(rule.zone);
  const full = practice?.task === 'matchFacts' ? rows.map(row => row[0])
    : sorting ? rows.flat().filter(id => !isSortingMark(rule.zone, id)) : rows.flat();
  const complete = fields?.length === full.length;
  const operation = operationPaper(rule.zone);
  const plan = bookPlan(rule.zone);
  if (operation ? !!fields : plan && usesFullPaper(plan.layout) && !complete) return;
  const all = groups.flat();
  const selected = all.filter(id => cells.has(id));
  if (selected.length !== cells.size || (groups.length > 1 && !fields && !operation)) return;
  if (groups.some(g => hasQuestionPair(rule.zone, g[0]) && !g.every(id => cells.has(id)))) return;
  if ((fields || operation) && items.some((s, i) => s.cell !== selected[i])) return;
  // 自拟问题要连同答数交，琴键题要看完整的算式和答句。旧版无图、局部图仍按原来的整组规则验收。
  if (wholeGroup(rule.zone) && selected.length !== all.length &&
      (!complete || rule.zone === PIANO_ZONE)) return;
  // 连线按两端点核对，不把荷叶当成书写框。其余题面保留空格和已通过的原笔。
  if (linkPaper(rule.zone) && fields?.length) return;
  if (fields && !linkPaper(rule.zone)) {
    const printed = complete ? full : all;
    if (fields.length !== printed.length || fields.some((f, i) => f.cell !== printed[i]) ||
        new Set(fields.map(f => f.box.join(','))).size !== fields.length) return;
  }
  return groups;
}

export function sameSquareGroup(rule: SquareRule, items: SquareSubmission[]) {
  return !!submittedGroups(rule, items);
}

export function squareInputs({ zone }: SquareRule, work?: BookInk['ink'], oral?: string) {
  if (zone === PIANO_ZONE) return !!work?.length && oral === undefined;
  if (work) return false;
  if (oral === undefined) return zone !== CAKE;
  return (zone === CARDS || zone === CAKE) && oral.length <= 180 && !!oral.trim();
}

/** 原书的括号与下面的除法必须描述同一种分法。牙刷的两个小问各自允许任选整除的装法。 */
export function correctRow(zone: string, read: (string | undefined)[], expected: string[]) {
  const written = read.filter(v => v !== undefined);
  if (!written.length || read.length !== expected.length) return false;
  if (divisionPlan(zone)?.layout === 'game') {
    // 同一句口诀的四道算式不分先后，不能把同一道式子写四次。
    return new Set(written).size === written.length && written.every(s => expected.includes(s));
  }
  if (written.some(x => !/^[1-9]\d?$/.test(x))) return false;
  // 有多种合法排法时，只核对已有的笔迹能否组成同一种解法，不替空白补值。
  const fits = (values: string[]) => read.every((value, i) => value === undefined || value === values[i]);
  if (studyPlan(zone)?.task === 'bands') {
    // 乘数可以交换，除法中的份数仍由本行的分段决定。
    const [size, parts, divisor] = expected;
    return fits(expected) || fits([parts, size, divisor]);
  }
  if (zone === '39-3') {
    const total = Number(expected[2]);
    for (let a = 1; a <= total; a++) {
      if (total % a === 0 && fits([a, total / a, total, a, total / a].map(String))) return true;
    }
    return false;
  }
  if (zone === '74-1.2' || zone === '79-1.2') {
    const [a, b, product] = expected;
    return +a * +b === +product && (fits(expected) || fits([b, a, product]));
  }
  return fits(expected);
}

/** 先按原图次序找端点。越界点和给别片叶子交的线都不计入本格。 */
export function flower(rule: SquareRule, { cell, strokes }: SquareSubmission) {
  const p = bookPlan(rule.zone);
  const destinations = p?.layout === 'lotus' ? p.flowers.length : rule.answers.size;
  const [leaf, destination] = strokes[0][0];
  if (strokes.length !== 1 || leaf !== [...rule.answers.keys()].indexOf(cell) ||
      !Number.isInteger(destination) || destination < 0 || destination >= destinations) return '?';
  return String(destination);
}

/** 接口诀、说完整算式、只报积都可以。不能只截取末尾数字，错口诀或多个候选数都请孩子再说。 */
export function cardAnswer(oral: string) {
  const text = oral.normalize('NFKC').replace(/\s/g, '').replace(/[。.!]+$/, '').replace(/乘以?|[xX*]/g, '×').replace(/等于/g, '=');
  if (/^(?:四七|七四)[,、]?(?:二十八|28)$/.test(text)) return '28';
  const digits = text.replace(/四/g, '4').replace(/七/g, '7').replace(/二十八/g, '28');
  return /^(?:答案是|是|(?:4×7|7×4)(?:=|是|,))?28$/.test(digits) ? '28' : '';
}
