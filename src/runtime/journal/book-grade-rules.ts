/**
 * 数学课本的交卷规则。批改和撤回共用原书题组，避免把两次不同解法的对格拼成一枚勋章。
 * 原题和示范只由家庭服务读取。连线核对端点，算式核对整行，翻卡玩的是示范后的下一轮。
 */
import type { ExplorePart } from '../../schema/book-explore-source.ts';
import { shopField } from '../../schema/book-shop.ts';
import { animalIndex, isQuestionPlan, questionField } from '../../schema/book-practice-combinations.ts';
import { initialFollow } from '../../schema/book-follow.ts';
import type { BookFollow } from '../../schema/book-explanation.ts';
import { pageTool } from '../../schema/book-page-steps.ts';
import { exerciseRegions } from '../../schema/book-regions.ts';
import { answerRegion } from '../../schema/book-reasoning.ts';
import { distanceAnswers } from './book-distance-grade.ts';
import { campusAnswers } from './book-campus-grade.ts';
import { sortingAnswers } from './book-sorting-grade.ts';
import { timesAnswers } from './book-times-grade.ts';
import { sharingAnswers } from './book-sharing-grade.ts';
import { relationAnswers } from './book-relation-grade.ts';
import { entryForSlot } from '../../schema/book-exercise-slots.ts';
import { matchPosition } from '../../schema/book-practice-lines.ts';
import { practiceOrder, roomField } from '../../schema/book-practice-tables.ts';
import { comparisonLabel } from '../../schema/book-practice.ts';
import { practiceAnswers } from './book-practice-grade.ts';
import { printedProductCount, productRows } from '../../schema/book-connections.ts';
import { connectionAnswers, productLocation } from './book-product-grade.ts';
import { distanceMove, operationPaper, isSortingMark } from '../../schema/book-operations.ts';
import { reviewPlan } from '../../schema/book-review.ts';
import { reviewAnswers } from './book-review-grade.ts';
import { isDeepStrictEqual } from 'node:util';
import { originalActivity } from '../../memory/textbook-activity-index.ts';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { activitySource, lessonActivities, withBookActivities } from '../../memory/textbook-activities.ts';
import { usesFullPaper, lengthLessonPlan, campusPlan, sortingPlan, timesLessonPlan, sharingLessonPlan, sharingOperation, relationPlan, practicePlan, connectionPlan, activityPlan, hasQuestionPair, answerKind, bookPlan, multiplesPlan, reasoningPlan, studyPlan, type CompiledActivity, type MultiplesPlan } from '../../schema/book-activity.ts';
import { studyAnswers, studyLocation } from './book-study-grade.ts';
import { activityProblems, lessonLayout } from '../../schema/book-activity-source.ts';
import { count, multiplicationFact, num } from '../../schema/book-lesson-story.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { pageGroups, pageNumber, pageZones, paperNote, paperPrompt, SQUARES_SOURCE, wholeGroup, type BlankSize, type PaperVerdict } from '../../schema/book-squares.ts';
import { divisionAnswers } from '../../schema/book-division-check.ts';
import { divisionPlan, isDivision } from '../../schema/book-division.ts';
import { multipleRows } from '../../schema/book-multiples-check.ts';
import { illustrationTask } from '../../schema/book-illustration.ts';
import { publicActivity } from '../../schema/book-illustration-source.ts';
import { hasLegacyIllustration, normalizedActivity } from '../../schema/book-illustration-legacy.ts';
import { illustrationField } from '../illustration-ink.ts';
import { illustrationAnswers, illustrationRow } from './book-illustration-grade.ts';
import { CELL_UNIT, teachingProblems, walkZones, zoneRegions, type BookInk, type GuideFeedback, type HandInPaper, type SquareSubmission, type Zone, type ZonePage } from '../../schema/index.ts';
import { wordAnswers } from './book-word-grade.ts';
import { trackValues } from '../../schema/book-track-steps.ts';
import { parseArithmetic } from '../../schema/book-arithmetic.ts';
import { reasoningAnswers } from './book-reasoning-grade.ts';

export type SquareRule = {
  zone: string; edition?: string; answers: ReadonlyMap<string, string>; feedback?: GuideFeedback;
  alternatives?: Map<string, string[][]>;
  divisionPairs?: Map<string, NonNullable<ExplorePart['divisionPair']>>;
  inkFloors?: ReadonlyMap<string, number>;
};

// 手写格按长边归一。长横线上的数字只有几十个单位高，附卷还要借用整道题的框。
// 以原格短边的两成为上限缩小误触门槛，保留整行算式也要达到的最小笔高。
function mathInkFloors(q: Zone, ids: string[]) {
  const boxes = new Map(zoneRegions(q).filter(r => r.kind === 'write').map(r => [r.id, r.box]));
  const floors = new Map<string, number>();
  for (const id of ids) {
    const [l, t, r, b] = boxes.get(id.replace(/^\d+\./, '')) ?? q.box;
    const short = CELL_UNIT * Math.min(r - l, b - t) / Math.max(r - l, b - t);
    const floor = Math.max(12, Math.round(short / 5));
    if (floor < 40) floors.set(id, floor);
  }
  return floors;
}

export const linkPaper = (zone: string) => illustrationTask(zone) === 'links' || bookPlan(zone)?.layout === 'lotus';

// 一次交出的几组里，先指向第一处没填完的组。已通过的旧笔不必重交，一道整式只算一处。
function groupComment(zone: string, submitted: SquareSubmission[], passed?: string[]) {
  const next = paperPrompt.partial;
  if (!submitted.length || !passed) return next;
  const rows = gradingRows(zone);
  const connection = connectionPlan(zone);
  if (connection?.task === 'products') {
    const cells = rows.flat(), done = new Set(passed);
    const todo = cells.findIndex(id => !done.has(id));
    if (todo < 0) return next;
    if (todo < printedProductCount) return '接下来填' + productLocation(connection, cells[todo]) + '。';
    const left = cells.slice(printedProductCount).filter(id => !done.has(id)).length;
    return left < 10 ? '还剩' + left + '道除法。' : '接下来写' + productLocation(connection, cells[todo]) + '。';
  }
  const review = reviewPlan(zone);
  if (review) {
    const remaining = rows.flat().filter(id => !passed.includes(id)).length;
    const item = review.task === 'partition' ? '个图形' : review.task === 'order' ? '张卡' : review.task === 'facts' ? '道算式' : '处';
    return '还有' + count(remaining) + item + '。';
  }
  if (studyPlan(zone)) {
    const missing = rows.flat().filter(id => !passed.includes(id));
    return missing.length ? '还有' + count(missing.length) + '格。' : next;
  }
  const practice = practicePlan(zone);
  if (practice || lessonLayout(bookPlan(zone))) {
    const missing = rows.flat().filter(id => !passed.includes(id));
    if (sharingOperation(zone) === 'match' || distanceMove(zone) === 'match') return '还有' + count(missing.length) + '条线。';
    if (practice?.task === 'matchFacts') {
      const lines = missing.filter(id => rows.some(row => row[1] === id)).length;
      const left = [missing.length - lines, lines].map((n, i) => n ? count(n) + (i ? '条线' : '个得数') : '').filter(Boolean);
      return '还差' + left.join('和') + '。';
    }
    return '还有' + count(missing.length) + '处。';
  }
  const groups = rows.filter(row => submitted.some(s => row.includes(s.cell)));
  const row = groups.find(group => group.some(id => !passed.includes(id)));
  if (!row) return next;
  const missing = row.filter(id => !passed.includes(id));
  const amount = count(missing.length);
  if (linkPaper(zone)) return '还差' + amount + '条线。';
  const plan = multiplesPlan(zone);
  const index = rows.indexOf(row);
  const task = reasoningPlan(zone)?.task;
  if (task === 'patterns') {
    const add = missing[0] === row[1];
    const which = '第' + num(index + 1) + '幅图';
    return which + '还差' + (add ? '加' : '乘') + '法算式。';
  }
  if (task === 'price' || task === 'compare' || task === 'transfer' || bookPlan(zone)?.layout === 'word') {
    const first = row.indexOf(missing[0]);
    const label = task === 'price' ? '' : first % 2 ? '第二问的' : '第一问的';
    return '还差' + label + (answerKind(zone, missing[0]) === 'equation' ? '算式' : '答数') + '。';
  }
  if (task === 'fingers') return missing[0] === row[0] ? '还差手势。' : '还差得数。';
  const where = groups.length === 1 ? '' : !plan ? '第' + num(index + 1) + '组'
    : count(index + 2) + (plan.material ? plan.material.unit + plan.material.item : '') + '这一行，';
  if (plan && plan.motif !== 'recall') {
    // 拼图从第二组开始填表，花朵数轴的第二个落点已经印好。每行最后一处都是口诀。
    const table = plan.motif === 'tangram';
    const total = table || row !== rows[0] ? row[0] : undefined;
    if (missing.length === 1 && missing[0] === total)
      return where + (table ? '表格' : '数轴') + '还差一格。';
    if (missing.every(id => id !== total && id !== row.at(-1))) return where + '算式还差' + amount + '处。';
  }
  const kinds = missing.map(id => answerKind(zone, id));
  const what = kinds.every(kind => kind === 'character' || kind === 'fact') ? '口诀'
    : kinds.every(kind => kind === 'product' || kind === 'division') ? '算式' : '';
  return where + what + '还差' + amount + '处。';
}

/** 只向本次交卷提供一句讲评。批改凭据与措辞无关，旧稿、单格通过和认图失败不能透露整题答案。 */
export function gradeComment(rule: SquareRule, result: { medal: boolean; verdict?: PaperVerdict | 'pending'; passed?: string[]; corrections?: string[]; reason?: string },
  submitted: SquareSubmission[] = []) {
  // 没拿到结果时不说内部原因，旧凭据也不触发讲评。
  if (!result.verdict || result.verdict === 'pending') return;
  if (result.verdict === 'unavailable') return paperPrompt.unavailable;
  const detail = paperNote(result.reason);
  if (detail) return detail;
  if (result.verdict === 'correct') return result.medal
    ? paperNote(rule.feedback?.complete) || paperPrompt.complete : groupComment(rule.zone, submitted, result.passed);
  const retry = paperNote(rule.feedback?.retry);
  const revisit = (where: string, hint = retry) => result.verdict === 'unclear'
    ? '请把' + where + '再写清楚些。' : '再看一看' + where + '。' + hint;
  const calculate = '再算一遍，看看等号两边的数是不是一样大。';
  const first = result.corrections?.[0];
  const review = reviewPlan(rule.zone);
  const connection = connectionPlan(rule.zone);
  const practice = practicePlan(rule.zone);
  if (first && sharingOperation(rule.zone)) {
    const action = sharingOperation(rule.zone) === 'match' ? '连线' : '选择';
    return revisit(action);
  }
  const slot = first ? gradingRows(rule.zone).flat().indexOf(first) : -1;
  const part = first && isQuestionPlan(practice) ? questionField(practice, slot) : undefined;
  const target = part ?? (first && shopField(timesLessonPlan(rule.zone) ?? relationPlan(rule.zone), slot));
  if (first && target && !hasQuestionPair(rule.zone, first)) {
    const { index, role } = target;
    const q = part?.question;
    const subject = practice?.task === 'poultry' && (q?.kind === 'sum' || q?.kind === 'product')
      ? practice.material.words.animals[animalIndex(q.kind)] : practice?.task === 'compareLengths'
      ? comparisonLabel(practice.material, index) + '多少' : '第' + num(index + 1) + '问';
    const where = subject + '的' + (role === 'answer' ? '答数' : '算式');
    if (result.verdict === 'calculation') return revisit(where, calculate);
    if (result.verdict === 'unit') return revisit(where + '里的单位');
    return revisit(where);
  }
  if (first && practice && (result.verdict === 'retry' || result.verdict === 'unclear')) {
    const index = gradingRows(rule.zone).flat().indexOf(first);
    if (practice.task === 'matchFacts') {
      const { left, row } = matchPosition(practice.material, entryForSlot(practice, index));
      return revisit((left ? '左' : '右') + '边第' + num(row + 1) + '道的' + (index % 2 ? '连线' : '得数'));
    }
    if (practice.task === 'symbols') {
      const cell = practice.groups.flat()[index];
      const group = practice.groups.findIndex(row => row.includes(cell));
      const column = practice.groups[group].indexOf(cell);
      return revisit('第' + num(group + 1) + '行第' + num(column + 1) + '个圈里的符号');
    }
    const side = practice.task === 'homes' ? roomField(practice, index).side : '';
    const where = practice.task === 'classify' ? '分类表'
      : practice.task === 'homes' ? side + ('上下'.includes(side) ? '面' : '边') + practice.material.words.place + '的' +
        (index < practice.material.rooms.length ? practice.material.words.resident : '方向')
      : practice.task === 'cars' ? index < practice.material.kinds.length ? '第一张表第' +
        num(practiceOrder(practice).indexOf(index) + 1) + '种' + practice.material.words.item + '的' + practice.material.words.quantity : '第二张表'
      : practice.task === 'lengthUnits' ? practice.material.scenes[entryForSlot(practice, index)][0] + '的单位'
      : practice.task === 'measure' ? practice.material.guides[entryForSlot(practice, index)].label + '这条线段的长度'
      : practice.task === 'factsLife' && index >= practice.material.expressions.length ? '生活题'
      : '第' + num(index + 1) + '道算式的得数';
    return revisit(where);
  }
  if (first && connection?.task === 'products' && (result.verdict === 'unclear' || result.verdict === 'retry')) {
    const location = productLocation(connection, first);
    return revisit(location, location.endsWith('除法') ? '用积除以一个乘数，商是另一个乘数。'
      : location.includes('小表') ? '小表里的数要能在大表里一起找到。' : retry);
  }
  if (first && review) {
    const i = gradingRows(rule.zone).flat().indexOf(first);
    const where = review.groups.length === 2 ? (i < 2 ? '第一问的' : '第二问的') : '';
    if (review.task === 'partition') return revisit('第' + num(i + 1) + '个图形的分法');
    if (review.task === 'order') return revisit('第' + num(i + 1) + '张算式卡的位置');
    if (result.verdict === 'answer') return revisit(where + '答数');
    if (result.verdict === 'equation') return revisit((review.task === 'facts' ? '第' + num(i + 1) + '道' : where) + '算式');
  }
  const study = studyPlan(rule.zone);
  if (first && study?.task === 'divisionTable' && (result.verdict === 'unclear' || result.verdict === 'retry')) {
    const location = studyLocation(study, first);
    if (location) return revisit(location);
  }
  const task = reasoningPlan(rule.zone)?.task;
  const word = bookPlan(rule.zone)?.layout === 'word';
  if (first && (task || word)) {
    const i = gradingRows(rule.zone).flat().indexOf(first);
    const step = word || task === 'transfer' || task === 'compare' ? i % 2 ? '第二步' : '第一步' : '';
    if (result.verdict === 'unit') return revisit(step + '单位');
    if (result.verdict === 'calculation') return revisit(step + '算式', calculate);
    if (result.verdict === 'answer') return revisit((step ? i % 2 ? '第二问的' : '第一问的' : '') + '答数');
    if (task === 'patterns' && result.verdict === 'equation')
      return revisit('第' + num(Math.floor(i / 2) + 1) + '幅图的' + (i % 2 ? '加' : '乘') + '法算式');
    if (result.verdict === 'equation') return revisit(step + '算式');
  }
  switch (result.verdict) {
    case 'retry': {
      // 多组一起提交时用原题的顺序指路，不报通过或订正数量。
      if (wholeGroup(rule.zone) && dependsOnRow(rule.zone)) {
        const index = gradingRows(rule.zone).findIndex(row => submitted.some(s => row.includes(s.cell) && !result.passed?.includes(s.cell)));
        if (index >= 0) return revisit('第' + num(index + 1) + '组');
      }
      return retry || paperPrompt.retry;
    }
    case 'unclear': return paperPrompt.unclear;
    case 'unit': return '再看一看得数后面的单位。';
    case 'calculation': return calculate;
    case 'equation': return revisit('算式');
    case 'answer': return '把答句里的数和算式的结果比一比。';
  }
}

// 同号题可以随会员包更新格序和组数。只在同一份题面内复用分组，旧课释放后一起回收。
const compiledRows = new WeakMap<CompiledActivity, string[][]>();
export function gradingRows(zone: string) {
  const plan = bookPlan(zone);
  if (!plan) return [];
  const cached = compiledRows.get(plan);
  if (cached) return cached;
  let rows = pageGroups(zone).map(group => group.map(cell => plan.page + '.' + cell));
  // 讲解按行，核对按最小的相互依赖范围。独立格和多解格可混在同一次识图里。
  if (lessonLayout(plan) || connectionPlan(zone)?.task === 'products' || (practicePlan(zone) && dependsOnRow(zone)))
    rows = rows.flatMap(row => dependsOnRow(zone, row[0]) ? [row] : row.map(id => [id]));
  compiledRows.set(plan, rows);
  return rows;
}

/** 只发整组的书写宽度，不按空泄露位数。牙刷的不同装法都能写下两位数。 */
export function blankSizes({ zone, answers }: SquareRule): BlankSize[] {
  const current = bookPlan(zone);
  if (current?.layout === 'explore' || current?.layout === 'mathLesson') return current.groups.map(() => 'wide');
  const connection = connectionPlan(zone);
  const practice = practicePlan(zone);
  const relation = relationPlan(zone);
  if (relation) return relation.groups.map(() => relation.model.kind === 'family' || relation.model.kind === 'split' ? 'square' : 'wide');
  if (isQuestionPlan(practice)) return practice.groups.map(row => row.length === 2 ? 'long' : 'wide');
  if (practice) return practice.groups.map((row, i) => practice.task === 'classify' ||
    practice.task === 'cars' && i === 1 || hasQuestionPair(zone, row[0]) ? 'long' : 'wide');
  if (connection?.task === 'products') return connection.groups.map((_, i) => i < productRows ? 'wide' : 'long');
  const illustration = illustrationTask(zone);
  if (operationPaper(zone) || linkPaper(zone) || illustration === 'cake' || illustration === 'keys') return [];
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

/** 只下发本课通过核对的题面。纯跟学有入口但没有答格，答案、讲评和逐问备课均留在服务端。 */
export function practiceSummary(pages: readonly ZonePage[], source = SQUARES_SOURCE) {
  const plans = lessonActivities(pages, source);
  return withBookActivities(plans, () => {
    const blanks = Object.fromEntries(pages.flatMap(pg => pageZones(pg.page).flatMap(id => {
      const rule = squareRule(pg, id);
      return rule ? [[id, blankSizes(rule)]] : guideOnly(pg, id) ? [[id, []]] : [];
    })));
    const practiceZones = Object.keys(blanks);
    const activities = Object.fromEntries(practiceZones.map(id => [id, plans[id]]));
    // 新稿的跟学词仍从 /guide 按题取。只有通过核对、确实没有随书稿的旧题才补词。
    const legacyFollow: Record<string, BookFollow> = Object.create(null);
    for (const page of pages) walkZones(page.zones, q => {
      if (q.explanation && !q.explanation.follow && Object.hasOwn(activities, q.id))
        legacyFollow[q.id] = initialFollow(q.id, q.explanation);
    });
    return { practiceZones, blankSizes: blanks, activities, ...(Object.keys(legacyFollow).length && { legacyFollow }) };
  }, source);
}

export function questionAt(n: number, cell: string) {
  return pageZones(n).find(zone => gradingRows(zone).some(g => g.includes(cell)));
}

/** 修改附页算式、口述问题或行内任一空，撤回依赖它的全部凭据。演算草稿和圈画不参与。 */
export function receiptCells(n: number, key: string, accepted?: Record<string, string>) {
  const field = illustrationField(key);
  if (field && (field.role === 'keysWork' || field.role === 'question') && pageNumber(field.zone) === n)
    return gradingRows(field.zone)[0];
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
  const rows = multipleRows(p);
  if (!rows || !isDeepStrictEqual(rows, p.groups.map(group => group.map(id => byId.get(id))))) return;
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

/** 新讲稿的逐问备课、作答映射和起点必须与舞台同版。旧包保留已开放的题。 */
function checkedExercise(sheet: ZonePage, zone: string) {
  if (sheet.page !== pageNumber(zone)) return;
  const matches: Zone[] = [];
  walkZones(sheet.zones, z => { if (z.id === zone) matches.push(z); });
  const [q] = matches;
  const config = bookPlan(zone);
  if (matches.length !== 1 || !config || q.kind !== config.kind) return;
  const tool = pageTool(zone);
  if (tool ? tool !== 'grid' && !q.teacher?.teaching : !q.teacher?.prep?.length) return;
  const method = q.explanation?.methods[0];
  if (!method?.steps.length) return;
  const starts = method.steps.flatMap((step, i) => !i || step.hit ? [i] : []);
  const normalized = q.teacher?.activity && activitySource() === SQUARES_SOURCE
    ? normalizedActivity(zone, q.teacher.activity) : q.teacher?.activity;
  if (normalized) {
    if (!q.explanation || !q.teacher?.teaching || teachingProblems(q.teacher.teaching, q.explanation).length) return;
    if (activityProblems({ ...q, teacher: { ...q.teacher, activity: normalized } }).length) return;
    const source = publicActivity(normalized, q.explanation);
    if (!source || !isDeepStrictEqual(config, { page: sheet.page, kind: q.kind, method: method.id, starts, ...source })) return;
  } else if ('sequence' in config || activityPlan(zone) || config.layout === 'multiples' || config.layout === 'reasoning' ||
      (config.layout === 'illustration' && !hasLegacyIllustration(zone)) || q.teacher?.feedback) return;
  const writes = () => method.steps.flatMap(s => s.write ?? []);
  const checked = (expected: string[] | undefined) => expected && { q, config, method, starts, expected };
  if (isDivision(config)) {
    if (method.id !== config.method || !q.teacher?.prep?.some(p => p.method === method.id) ||
        starts.length !== config.starts.length || starts.some((v, i) => v !== config.starts[i])) return;
    return checked(divisionAnswers(config, q));
  }
  switch (config.layout) {
    case 'mathLesson': return checked(normalized?.layout === 'mathLesson' ? normalized.keys?.map(values => JSON.stringify(values)) : undefined);
    case 'explore': return normalized?.layout === 'explore' ? checked(normalized.keys?.flatMap(row => row[0]) ?? []) : undefined;
    case 'illustration': return checked(illustrationAnswers(config, q));
    case 'lengthLesson': return checked(distanceAnswers(config, writes(), normalized?.layout === 'lengthLesson' ? normalized.distanceKey : undefined));
    case 'campus': return checked(campusAnswers(config, writes(), normalized?.layout === 'campus' ? normalized.clueAnswers : undefined));
    case 'sorting': return checked(sortingAnswers(config, writes()));
    case 'timesLesson': return checked(timesAnswers(config, writes(), normalized?.layout === 'timesLesson' ? normalized.answerUnits : undefined));
    case 'sharingLesson': return checked(sharingAnswers(config, writes()));
    case 'relations': return checked(relationAnswers(config, writes()));
    case 'practice': return checked(practiceAnswers(config, writes(), normalized?.layout === 'practice' ? normalized.measureUnits : undefined));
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
  const activity = activityPlan(zone);
  const ids = gradingRows(zone).flat();
  const feedback = q.teacher?.feedback;
  // 两道题可能共用题号、答格甚至得数。换过题面就不能沿用原来的批改凭据。
  const source = q.teacher?.activity;
  if (config.layout === 'explore' && source?.layout === 'explore' && source.keys && expected) {
    const alternatives = new Map<string, string[][]>();
    const divisionPairs = new Map<string, NonNullable<ExplorePart['divisionPair']>>();
    const parts = source.parts.filter(p => p.slots.length);
    for (const [row, choices] of source.keys.entries()) {
      const first = config.page + '.' + config.groups[row][0];
      const pair = parts[row].divisionPair;
      if (pair) divisionPairs.set(first, pair);
      else if (choices.length > 1) alternatives.set(first, choices);
    }
    return { zone, answers: new Map(ids.map((id, i) => [id, expected[i]])), alternatives,
      ...(divisionPairs.size && { divisionPairs }), edition: jsonDigest([config, source.keys]), feedback };
  }
  const edition = activitySource() === SQUARES_SOURCE && originalActivity(zone, config) ? undefined : jsonDigest(config);
  const inkFloors = config.layout === 'mathLesson' && mathInkFloors(q, ids);
  const rule = (answers: SquareRule['answers']): SquareRule => ({
    zone, answers, ...(edition && { edition }), ...(feedback && { feedback }),
    ...(inkFloors && inkFloors.size && { inkFloors }),
  });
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
  const regions = exerciseRegions(q);
  if (regions.length !== cells.length || !cells.every(id =>
    regions.some(r => r.id === id && answerRegion(r)))) return;
  const writes = method.steps.flatMap(s => s.write ?? []);
  if (writes.length !== cells.length) return;
  // 三行的落点和下方的跳数使用同一把尺。课本印出的第一跳不算一空。
  if (config.layout === 'tracks') {
    const expected = trackValues(config.material);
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
      (!complete || illustrationTask(rule.zone) === 'keys')) return;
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
  const task = illustrationTask(zone);
  if (task === 'keys') return !!work?.length && oral === undefined;
  if (work) return false;
  if (oral === undefined) return task !== 'cake';
  return (task === 'cards' || task === 'cake') && oral.length <= 180 && !!oral.trim();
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
  const illustration = illustrationTask(zone);
  if (illustration) return illustrationRow(illustration, read, expected);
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
export function cardAnswer(oral: string, [a, b]: [number, number]) {
  const text = oral.normalize('NFKC').replace(/\s/g, '').replace(/[。.!]+$/, '').replace(/乘以?|[xX*]/g, '×').replace(/等于/g, '=');
  const product = String(a * b);
  if (text === multiplicationFact(a, b)) return product;
  for (const result of [product, num(a * b)]) {
    if (text === result || text === '答案是' + result || text === '是' + result) return product;
    for (const [left, right] of [[a, b], [b, a]]) {
      const rhyme = num(left) + num(right);
      if (['', ',', '、', '得'].some(sep => text === rhyme + sep + result)) return product;
      for (const x of [left, num(left)]) for (const y of [right, num(right)]) {
        if (['=', '是', ','].some(sep => text === x + '×' + y + sep + result)) return product;
      }
    }
  }
  return '';
}
