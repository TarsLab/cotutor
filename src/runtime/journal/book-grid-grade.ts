/**
 * 原书答卷交给家庭服务批改，勋章由仍匹配原笔和题意的凭据推导。
 * 认图时保留当次完整题面，只有本次待批的原笔参与核对。口令和连线可在本机核对。
 */
import { answerGeneration, answerInkState, answerScopes, withAnswerGeneration } from './book-answer.ts';
import { sheetGrader } from './book-sheet-grade.ts';
import { mathSlot } from './book-lesson-slot.ts';
import { gradeMathBlank, gradeMathRow } from './legacy-math/grade.ts';
import { mathMark } from '../../schema/legacy-math/mark.ts';
import { localMathBlank, mathChoice } from '../../schema/book-lesson-fields.ts';
import { explorePlan, listOfDigits, mathLessonPlan } from '../../schema/book-activity.ts';
import { isQuestionPlan } from '../../schema/book-practice-combinations.ts';
import { num } from '../../schema/book-lesson-story.ts';
import { checkDistance, distanceMark } from './book-distance-grade.ts';
import { checkCampusChoice, checkCampusRecord } from './book-campus-grade.ts';
import { gradeSorting } from './book-sorting-grade.ts';
import { checkSharing, checkSharingChoice } from './book-sharing-grade.ts';
import { checkTimesMove } from './book-times-grade.ts';
import { gradeQuestions } from './book-question-grade.ts';
import { tableHeaders } from '../../schema/book-practice-tables.ts';
import { decodeMatch } from '../../schema/book-practice.ts';
import { checkHomes, checkQuestionGroup, readCars, readClassification, readPracticeSign } from './book-practice-grade.ts';
import { checkProducts } from './book-product-grade.ts';
import { distanceMove, campusMove, timesMove, operationFor, readCard } from '../../schema/book-operations.ts';
import { reviewPlan } from '../../schema/book-review.ts';
import { congruentRectangles } from './book-operation-grade.ts';
import { checkReview } from './book-review-grade.ts';
import { checkWord } from './book-word-grade.ts';
import { lengthLessonPlan, campusPlan, sortingPlan, timesLessonPlan, sharingLessonPlan, sharingOperation, relationPlan, practicePlan, hasQuestionPair, connectionPlan, answerKind, wordPlan, multiplesPlan, reasoningPlan, studyPlan } from '../../schema/book-activity.ts';
import { divisionPlan } from '../../schema/book-division.ts';
import { createHash } from 'node:crypto';
import { illustrationInk, illustrationPlan, illustrationTask } from '../../schema/book-illustration.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { decodeOral, pageGroups, pageNumber, pageZones, type OpenAnswers, type PaperVerdict, type SquareHelp, wholeGroup } from '../../schema/book-squares.ts';
import { activitySource } from '../../memory/textbook-activities.ts';
import type { BookInk, LessonPage, SquareSubmission, StoredBookInk, ZonePage } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import { anotherReading, linkPaper, cardAnswer, correctRow, flower, gradingRows, questionAt, sameSquareGroup, squareInputs, squareRule, submittedGroups, type SquareRule } from './book-grade-rules.ts';
import { readPianoPaper } from './piano-paper.ts';
import { openFormat, readOpenPaper } from './book-open-grade.ts';
import { inkBounds } from './book-work-image.ts';
import { checkReasoning, type RowResult } from './book-reasoning-grade.ts';
import { matchesDivisionPair, orderedDigits } from '../../schema/book-explore-math.ts';
import { transcriptPrompt, type AnswerSheet } from './book-hand-in.ts';
import { largePaper, readLargePaper } from './book-large-paper.ts';
import { readSheet, updateSheet } from './book-ink.ts';

type Paper = Extract<LessonPage, { kind: 'book' }>;
type Strokes = BookInk['ink'];
export type { SquareSubmission, SquareRule };
export { sameSquareGroup, squareInputs, squareRule };
type Verdict = PaperVerdict | 'pending';
type Result = { passed: string[]; medal: boolean; verdict?: Verdict; corrections?: string[]; openAnswers?: OpenAnswers; reason?: string };

const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const digest = (ink?: Strokes) => ink?.length ? hash(ink) : '';
const receiptKey = (rule: SquareRule) => rule.edition ? [rule.zone, rule.edition] : rule.zone;
function receipt(rule: SquareRule, cell: string, ink: string, revision?: number) {
  const value = rule.answers.get(cell);
  return value && ink ? hash([receiptKey(rule), cell, value, ink, ...(revision === undefined ? [] : [revision])]) : '';
}
// 回退到旧稿时原笔仍可用，旧稿的交卷和回读都不带新控件版本。
function receiptRevision(rule: SquareRule, cell: string, sheet: StoredBookInk) {
  const revision = sheet.answerEdits?.[cell]?.revision;
  if (!revision) return;
  const plan = mathLessonPlan(rule.zone), field = plan && mathSlot(plan, cell);
  if (field?.blank.kind === 'record' && field.blank.sync) return revision;
  const view = field?.part.answer?.views[0].kind;
  if (view === 'ray' || view === 'links' || view === 'place' && field?.blank.kind === 'placeKeys') return revision;
}
// 依赖同一解法的格共用一份凭据，空白位置也参与摘要。补一格后原凭据即失效。
function paperProof(rule: SquareRule, group: string[], sheet: StoredBookInk) {
  const task = illustrationTask(rule.zone);
  const extra = task === 'keys' ? illustrationInk(rule.zone).work : task === 'cake' ? illustrationInk(rule.zone).question : undefined;
  if ((extra && !sheet.cells[extra]?.length) || !group.some(id => sheet.cells[id]?.length)) return '';
  return hash([receiptKey(rule), group.map(id => [id, rule.answers.get(id)]), extra && sheet.cells[extra], group.map(id => sheet.cells[id]),
    ...group.flatMap(id => receiptRevision(rule, id, sheet) ?? [])]);
}
function accepted(sheet: StoredBookInk, rule: SquareRule, cell: string) {
  const saved = sheet.accepted?.[cell];
  if (!saved || !sheet.cells[cell]?.length) return false;
  if (dependsOnRow(rule.zone)) {
    const group = gradingRows(rule.zone).find(g => g.includes(cell))!;
    return saved === paperProof(rule, group, sheet);
  }
  return saved === receipt(rule, cell, digest(sheet.cells[cell]), receiptRevision(rule, cell, sheet));
}

/** 在整题图上按格抄写。跳过误触的小点，回填时保留它的位置，避免和下一格错位。 */
async function readRows(rows: Strokes[], model: string, look: Look, style: 'digits' | 'fact' | 'equation' | 'mixed' | 'reasoning',
  rule: SquareRule, cells: string[], paper?: AnswerSheet): Promise<(string | null)[]> {
  const { zone } = rule;
  const result = rows.map<string | null>(() => '?');
  const practice = practicePlan(zone), relation = relationPlan(zone), sharing = sharingLessonPlan(zone), times = timesLessonPlan(zone);
  const sorting = sortingPlan(zone), length = lengthLessonPlan(zone);
  const math = mathLessonPlan(zone);
  const explore = explorePlan(zone);
  const comparison = practice?.task === 'symbols' || length?.task === 'compare';
  const visible = rows.flatMap((strokes, i) => {
    if (practice?.task === 'matchFacts' && practice.groups.some(g => practice.page + '.' + g[1] === cells[i])) {
      result[i] = String(decodeMatch(strokes, practice.material.rhymes.length));
      return [];
    }
    const kind = answerKind(zone, cells[i]);
    const blank = math && mathSlot(math, cells[i])?.blank;
    if (blank && localMathBlank(blank)) {
      // 随书操作格把原笔直交判据，既不发给识图，也不把操作占位符当作手写转写。
      result[i] = blank.kind === 'record' ? '' :
        (blank.kind === 'choice' ? mathChoice(strokes, blank.choices, blank.many) : mathMark(blank, strokes)) ?? '?';
      return [];
    }
    if (style === 'reasoning' && kind === 'finger') {
      const [n, y] = strokes[0][0];
      if (strokes.length === 1 && strokes[0].length === 1 && Number.isInteger(n) && n >= 1 && n <= 10 && y === 0)
        result[i] = String(n);
      return [];
    }
    const { t, b } = inkBounds(strokes);
    // 竖直的一笔可能是 1。口诀里的「二」「三」也可能每笔都水平，不能当作几个误触点。
    const symbol = blank?.kind === 'text' || comparison || (relation?.model.kind === 'split' || !!sharing || !!times || !!explore) && kind === 'character';
    const horizontal = (symbol || kind === 'fact' || style === 'fact' || style === 'mixed') && strokes.some(s => s.some(([x]) => Math.abs(x - s[0][0]) >= 40));
    const vertical = strokes.some(s => s.some(([, y]) => y !== s[0][1]));
    // 整行算式按整张答卷的宽度归一化，同一个字的笔高会比单格小。
    // 填四则符号时横笔本身就是减号，不能用其它符号的笔高门槛筛掉它。
    const singleLine = (blank?.kind === 'text' || sharing?.task === 'operators' || explore && symbol || times && (symbol || kind === 'fact')) && horizontal && strokes.length === 1;
    const normal = singleLine ? 0 : kind === 'equation' ? 12 : symbol ? 25 : 40;
    const floor = Math.min(normal, rule.inkFloors?.get(cells[i]) ?? normal);
    return b - t < floor || !(horizontal || vertical) ? [] : [i];
  });
  if (!visible.length) return result;
  // 只认孩子本次交来的题面。缺图时仍保留本机已读出的选择、手势和连线。
  if (!paper) {
    for (const i of visible) result[i] = null;
    return result;
  }
  const transcript = async () => {
    const ids = visible.map(i => cells[i]);
    if (largePaper(paper)) return readLargePaper(paper, ids, model, look);
    const reply = await look({
      model, timeoutMs: 25000, params: { enable_thinking: false, temperature: 0 },
      image: paper.image, prompt: transcriptPrompt(zone, paper.fields, ids),
    });
    if (!reply.ok) throw new Error('读图不可用');
    return reply.text.trim().split(/\r?\n/).map(line => line.trim());
  };
  const lines = await transcript();
  if (lines.length === visible.length) visible.forEach((i, j) => {
    const line = lines[j];
    if (line === null) { result[i] = null; return; }
    const text = line.normalize('NFKC').replace(/\s/g, '').replaceAll('−', '-');
    if (math) {
      if (text.length && text.length <= 100) result[i] = text;
      return;
    }
    if (explore) {
      if (listOfDigits(explore, cells[i])) {
        result[i] = orderedDigits(text) ?? '?';
        return;
      }
      const normalized = text.replace(/[xX*]/g, '×').replaceAll('/', '÷').replace(/(?:…+|[.。·]{2,}|余)/gu, '……');
      if (/^[0-9+×÷=<>()%:…\p{Script=Han}a-zA-Z-]{1,40}$/u.test(normalized)) result[i] = normalized;
      return;
    }
    if (campusPlan(zone)?.task === 'record') {
      if (/^\p{Script=Han}{1,3}$/u.test(text)) result[i] = text;
      return;
    }
    if (practice?.task === 'homes') {
      if (/^\p{Script=Han}{1,5}$/u.test(text)) result[i] = text;
      return;
    }
    if (comparison) {
      result[i] = readPracticeSign(text, rows[i]);
      return;
    }
    if (practice?.task === 'lengthUnits' || length && answerKind(zone, cells[i]) === 'unit') {
      if (/^[\p{L}]{1,4}$/u.test(text)) result[i] = text === 'm' ? '米' : text === 'cm' ? '厘米' : text;
      return;
    }
    if (practice?.task === 'sachets' && answerKind(zone, cells[i]) === 'character') {
      if (/^(?:[0-9]{1,3}|[×÷xX*+/-])$/.test(text)) result[i] = text.replace(/[xX*]/, '×').replace('/', '÷');
      return;
    }
    if (connectionPlan(zone)?.task === 'products') {
      if (/^[0-9÷×xX+*/=-]{1,32}$/.test(text)) result[i] = text.replace('/', '÷');
      return;
    }
    if (style === 'reasoning') {
      const kind = answerKind(zone, cells[i]);
      if (times && kind === 'fact') {
        if (/^[一二三四五六七八九十得0-9]+$/.test(text)) result[i] = text;
        return;
      }
      if ((relation || sharing || times) && kind === 'character') {
        if (/^[×÷xX*+/-]$/.test(text)) result[i] = text.replace(/[xX*]/, '×').replace('/', '÷');
        return;
      }
      if ((relation || sharing || times || sorting) && kind === 'digits') {
        if (/^\d{1,4}(?:\(\p{L}{1,4}\)|\p{L}{1,4})?$/u.test(text)) result[i] = text;
        return;
      }
      if (kind === 'unit' ? /^[\p{L}]{1,4}$/u.test(text)
        : kind === 'equation' ? /^[\d+×÷xX*/=()\p{L}-]{1,100}$/u.test(text)
        : /^\d{1,4}$/.test(text)) result[i] = text;
      return;
    }
    if ((style === 'fact' || style === 'mixed') && /^[一二三四五六七八九十得0-9]+$/.test(text)) result[i] = text;
    else if (studyPlan(zone)?.task === 'divisionTable' && /^\d{1,2}[×÷xX*/+-]\d{1,2}(?:=\d{1,2})?$/.test(text))
      result[i] = text.replace('/', '÷');
    else if ((style === 'equation' || style === 'mixed') && /^\d{1,2}[×÷xX*/]\d{1,2}=\d{1,2}$/.test(text)) result[i] = text.replace(/[xX*]/, '×').replace('/', '÷');
    // 算式格里只写了得数，能读清也仍然缺算式。单独重交和同组交卷应给出相同结论。
    else if (style === 'equation' && /^\d{1,2}$/.test(text)) result[i] = text;
    else if (style === 'digits' && /^\d+$/.test(text)) result[i] = text;
  });
  return result;
}

// 横线可以手写中文口诀，也可以逐段用数字简写。只核对整句，不能凭末尾的积通过。
function matchesWritten(rule: SquareRule, cell: string, read: string | null) {
  const expected = rule.answers.get(cell);
  if (!expected || !read) return false;
  if (read === expected || anotherReading(rule.zone, cell, read)) return true;
  const task = studyPlan(rule.zone)?.task;
  if (task === 'divisionTable') {
    const [a, b] = expected.split('÷').map(Number);
    return read === expected + '=' + (a / b);
  }
  if (reasoningPlan(rule.zone)?.task === 'relay') return read === num(Number(expected));
  const kind = answerKind(rule.zone, cell);
  if (kind !== 'fact' && kind !== 'character' && divisionPlan(rule.zone)?.layout !== 'array') return false;
  // 只补口诀后半句时，「十四」「四十」也可写成 14、40。整句仍须给出两个乘数。
  if (kind === 'fact' && (multiplesPlan(rule.zone) || task === 'triangle') && /^[1-9]\d?$/.test(read)) return num(+read) === expected;
  const number = (v: string) => v.replace(/([一二三四五六七八九])十([一二三四五六七八九])/g, '$1$2')
    .replace(/[一二三四五六七八九]/g, s => String('零一二三四五六七八九'.indexOf(s)));
  return (/^\d+$/.test(read) || expected.length === 1) && number(read) === number(expected);
}

function rememberHelp(sheet: StoredBookInk, cell: string, help?: SquareHelp) {
  const before = sheet.squareHelp?.[cell];
  if (!help || before === 'shown' || before === help) return false;
  (sheet.squareHelp ??= {})[cell] = help;
  return true;
}

/** 看讲解不交卷。退出讲解、换设备后再填同一空也保留看过的范围。 */
export function rememberSquareHelp(root: string, cell: string | string[], help: SquareHelp, rule: SquareRule) {
  const ids = Array.isArray(cell) ? cell : [cell];
  return updateSheet(root, activitySource(), pageNumber(rule.zone), sheet => {
    let changed = false;
    for (const id of ids) if (rule.answers.has(id) && rememberHelp(sheet, id, help)) changed = true;
    return changed;
  });
}

/** 仅供老师。看过讲解不等于理解，识别通过也只证明得数。 */
export async function squareHistory(root: string, cell: string, pages: readonly ZonePage[]) {
  const history: { help?: SquareHelp; accepted?: 'direct' | SquareHelp | 'unknown' } = {};
  const n = Number(cell.split('.')[0]), zone = questionAt(n, cell);
  const sheet = pages.find(p => p.page === n);
  const rule = sheet && zone && squareRule(sheet, zone);
  if (!rule || !rule.answers.has(cell)) return history;
  await updateSheet(root, activitySource(), n, stored => {
    history.help = stored.squareHelp?.[cell];
    if (accepted(stored, rule, cell)) history.accepted = stored.acceptedHelp?.[cell] ?? 'unknown';
    return false;
  });
  return history;
}

type Reading = { digits: Promise<string | null>; help?: SquareHelp };
const checking = new Map<string, Reading>();
const papers = new Map<string, Promise<RowResult>>();

// 合卷时按原题的小问序号定位。没有真正动笔的格子不交给模型猜，另一组可以照常批改。
async function openRows(zone: string, groups: string[][], ink: (id: string) => Strokes, oral: string | undefined,
  model: string, look: Look, paper?: AnswerSheet) {
  const rows = pageGroups(zone), results: RowResult[] = [], product = openFormat(zone) === 'product';
  const ready = groups.flatMap((cells, i) => {
    const question = oral ?? decodeOral(ink(cells[0]));
    const corrections = cells.filter((cell, j) => {
      if (j === 0 && question && cells.length > 1) return false;
      const { l, r, t, b, moved } = inkBounds(ink(cell));
      return !moved || (product ? r - l < 25 || b - t < 15 : b - t < (j ? 40 : 12));
    });
    if (corrections.length) {
      results[i] = { verdict: 'unclear', corrections };
      return [];
    }
    return [{ index: rows.findIndex(row => pageNumber(zone) + '.' + row[0] === cells[0]), cells, question }];
  });
  if (ready.length) {
    const marked = await readOpenPaper(zone, ready, model, look, paper);
    ready.forEach(({ cells }, i) => { results[groups.indexOf(cells)] = marked[i]; });
  }
  return results;
}

function gradeStatus(rule: SquareRule, stored: StoredBookInk): Result {
  const passed = [...rule.answers.keys()].filter(cell => accepted(stored, rule, cell));
  const result: Result = { passed, medal: passed.length === rule.answers.size };
  if (openFormat(rule.zone)) for (const cell of passed) {
    const answer = stored.openAnswers?.[cell];
    if (answer) (result.openAnswers ??= {})[cell] = answer;
  }
  return result;
}

/** 同课的题共享一次讲稿核对，每页排队读一次原笔。只恢复与当下题面仍匹配的凭据。 */
export async function lessonGrades(root: string, sheets: readonly ZonePage[]) {
  const grades: Record<string, Result> = {};
  await Promise.all(sheets.map(async sheet => {
    const rules = pageZones(sheet.page).map(zone => squareRule(sheet, zone)).filter(r => r !== undefined);
    if (!rules.length) return;
    const stored = await readSheet(root, activitySource(), sheet.page);
    for (const rule of rules) grades[rule.zone] = gradeStatus(rule, stored);
  }));
  return grades;
}

export async function gradeSquares(root: string, page: Paper, model: string, look: Look,
  submission: SquareSubmission | SquareSubmission[] | undefined, rule: SquareRule, work?: Strokes, oral?: string, paper?: AnswerSheet): Promise<Result> {
  const source = page.notebook!.source, n = pageNumber(rule.zone);
  const items = !submission ? [] : Array.isArray(submission) ? submission : [submission];
  const groups = submittedGroups(rule, items, paper?.fields);
  const joint = dependsOnRow(rule.zone);
  const submitted = new Set(items.map(s => s.cell));
  const plan = mathLessonPlan(rule.zone);
  const controlled = plan?.parts.some(p => p.answer || p.sheet);
  const generation = rule.submissionGeneration ?? (controlled && items.length ? await answerGeneration(root, source) : undefined);
  const scopes = controlled && items.length ? answerScopes(source, n, generation) : undefined;
  const validVersion = (sheet: StoredBookInk, cell: string) => {
    const scope = scopes?.get(cell), base = rule.submissionBases?.[cell];
    const edit = sheet.answerEdits?.[cell];
    if (!scope) return !base;
    return answerInkState(scope, sheet.cells[cell] ?? []) === 'complete' && base?.scope === scope.scope &&
      (edit?.revision ?? 0) === base.revision && edit?.nonce === base.parent;
  };
  const requests = items.map(({ cell, strokes, help }) => {
    const ink = digest(strokes), proof = receipt(rule, cell, ink, rule.submissionBases?.[cell]?.revision || undefined);
    return { cell, strokes, help, ink, proof, key: JSON.stringify([root, source, proof]) };
  });
  const illustration = illustrationPlan(rule.zone);
  const current = (sheet: StoredBookInk) => requests.every(r => r.ink && digest(sheet.cells[r.cell]) === r.ink &&
    validVersion(sheet, r.cell)) &&
    // 依赖同一解法的组，不能只挑相互矛盾的笔迹中的一部分来拿凭据。
    (!joint || groups?.every(group => group.every(id => submitted.has(id) || !sheet.cells[id]?.length))) &&
    (!work || digest(sheet.cells[illustrationInk(rule.zone).work]) === digest(work)) &&
    (illustration?.task !== 'cake' || decodeOral(sheet.cells[illustrationInk(rule.zone).question]) === oral) &&
    (illustration?.task !== 'cards' || decodeOral(sheet.cells[requests[0].cell]) === (oral ?? ''));
  const practice = practicePlan(rule.zone), relation = relationPlan(rule.zone), sharing = sharingLessonPlan(rule.zone);
  const times = timesLessonPlan(rule.zone), sorting = sortingPlan(rule.zone), campus = campusPlan(rule.zone);
  const length = lengthLessonPlan(rule.zone);
  const open = openFormat(rule.zone), review = reviewPlan(rule.zone), operation = operationFor(rule.zone);
  let result!: Result;
  const proofs = new Map<string[], string>();
  const issue = async (change: (sheet: StoredBookInk) => boolean) => {
    if (!scopes && !generation) return updateSheet(root, source, n, change);
    await withAnswerGeneration(root, source, async () => {
      if (await answerGeneration(root, source) !== generation) {
        result = { passed: [], medal: false, verdict: 'pending' };
        return;
      }
      await updateSheet(root, source, n, change);
    });
  };
  await updateSheet(root, source, n, sheet => {
    result = gradeStatus(rule, sheet);
    if (!submission) return false;
    if (!groups || !squareInputs(rule, work, oral) || !current(sheet)) {
      result.verdict = 'pending';
      return false;
    }
    if (joint) {
      for (const group of groups) {
        if (group.some(id => submitted.has(id) && !result.passed.includes(id))) proofs.set(group, paperProof(rule, group, sheet));
      }
    }
    let learned = false;
    for (const r of requests) {
      if (rememberHelp(sheet, r.cell, r.help)) learned = true;
      r.help = sheet.squareHelp?.[r.cell];
    }
    return learned;
  });
  if (!submission || result.verdict) return result;
  const todo = requests.filter(r => !result.passed.includes(r.cell));
  if (!todo.length) return { ...result, verdict: 'correct' };

  const judge = plan?.parts.some(p => p.sheet) && await sheetGrader(root, source, plan, rule,
    new Map(requests.map(r => [r.cell, r.strokes]))).catch(() => undefined);
  if (proofs.size) {
    // 识别可以合并，核对和凭据仍按组。单独重交一行也复用正在识别的同一行。
    const batches = [...proofs].map(([group, proof]) => ({ group, proof, key: JSON.stringify([root, source, proof]) }));
    const fresh = batches.filter(({ key }) => !papers.has(key));
    const read = async (): Promise<RowResult[]> => {
      const ink = (id: string) => requests.find(r => r.cell === id)!.strokes;
      const submittedInk = (id: string) => submitted.has(id) ? ink(id) : undefined;
      if (length && distanceMove(rule.zone)) {
        const ids = [...rule.answers.keys()];
        return fresh.map(({ group: [id] }) => checkDistance(id,
          distanceMark(length, ids.indexOf(id), ink(id))?.value, rule.answers.get(id)!));
      }
      if (campus && campusMove(rule.zone)) return fresh.map(({ group: [id] }) =>
        checkCampusChoice(campus, id, ink(id), rule.answers.get(id)!));
      if (sorting) return gradeSorting(sorting, rule.answers, fresh.map(b => b.group), submittedInk,
        model, look, paper, ids => readRows(ids.map(ink), model, look, 'reasoning', rule, ids, paper));
      if (times && timesMove(rule.zone)) return fresh.map(({ group }) =>
        checkTimesMove(times, group, group.map(submittedInk), group.map(id => rule.answers.get(id)!)));
      const questions = relation ?? times;
      if (questions && paper) {
        return gradeQuestions(questions, rule.answers, fresh.map(batch => batch.group), submittedInk,
          model, look, paper, ids => readRows(ids.map(ink), model, look, 'reasoning', rule, ids, paper));
      }
      if (sharing && sharingOperation(rule.zone)) return fresh.map(({ group: [id] }) =>
        checkSharingChoice(sharing, id, ink(id), rule.answers.get(id)!));
      if (operation?.kind === 'order') return fresh.map(({ group }) => {
        const corrections = group.filter(id => submitted.has(id) && operation.cards[readCard(ink(id), operation.cards)] !== rule.answers.get(id));
        return corrections.length ? { verdict: 'retry', corrections } : { verdict: 'correct' };
      });
      if (practice?.task === 'classify') {
        const group = fresh[0].group;
        const incomplete = group.filter((id, i) => {
          if (!submitted.has(id)) return false;
          const { moved, l, r, t, b } = inkBounds(ink(id));
          return !moved || (tableHeaders(practice).includes(i) ? Math.max(b - t, r - l) < 15 : b - t < 40);
        });
        if (incomplete.length) return [{ verdict: 'unclear', corrections: incomplete }];
        return [await readClassification(practice, group, group.map(id => submitted.has(id)), model, look, paper!)];
      }
      if (practice?.task === 'cars') {
        const blurry = new Set(paper!.fields.flatMap(({ cell }, i) => {
          if (!submitted.has(cell)) return [];
          const { moved, l, r, t, b } = inkBounds(ink(cell));
          return !moved || (tableHeaders(practice).includes(i) ? Math.max(b - t, r - l) < 15 : b - t < 40) ? [cell] : [];
        }));
        return readCars(practice, fresh.map(b => b.group), submitted, blurry, model, look, paper!);
      }
      if (practice && (isQuestionPlan(practice) || hasQuestionPair(rule.zone))) {
        // 固定题只抄原笔，自拟题另看条件和单位。任一部分识图失败时保留另一部分的批改。
        const fixed = fresh.flatMap(b => b.group).filter(id => submitted.has(id) && !hasQuestionPair(rule.zone, id));
        const pair = fresh.find(b => hasQuestionPair(rule.zone, b.group[0]))?.group;
        const [digits, life] = await Promise.all([
          readRows(fixed.map(ink), model, look, isQuestionPlan(practice) ? 'reasoning' : 'digits', rule, fixed, paper).catch(() => []),
          pair && openRows(rule.zone, [pair], ink, oral, model, look, paper),
        ]);
        return fresh.map(({ group }) => {
          if (life && group === pair) return life[0];
          const raw = group.map(id => digits[fixed.indexOf(id)]);
          if (group.some((id, i) => submitted.has(id) && !raw[i])) return { verdict: 'unavailable' };
          if (isQuestionPlan(practice)) return checkQuestionGroup(practice, group, raw.map(value => value ?? undefined));
          const cell = group[0], text = raw[0];
          if (text === rule.answers.get(cell)) return { verdict: 'correct' };
          return { verdict: text === '?' ? 'unclear' : 'retry', corrections: [cell] };
        });
      }
      if (open) return openRows(rule.zone, fresh.map(b => b.group), ink, oral, model, look, paper);
      const cells = fresh.flatMap(({ group }) => group).filter(id => submitted.has(id));
      const answers = cells.map(ink);
      if (work && illustration?.task === 'keys') {
        const keys = { ...illustration.material, ...illustration.diagram };
        return [{ verdict: await readPianoPaper(work, answers, cells.map(id => rule.answers.get(id)!), keys, model, look, paper) }];
      }
      const reasoning = reasoningPlan(rule.zone), word = wordPlan(rule.zone);
      const math = mathLessonPlan(rule.zone);
      const style = math || reasoning || word || review || sharing ? 'reasoning' : divisionPlan(rule.zone)?.layout === 'game' ? 'equation' : 'digits';
      const digits = await readRows(answers, model, look, style, rule, cells, paper);
      const byCell = new Map(cells.map((id, i) => [id, digits[i]]));
      const checked = judge ? judge(fresh.map(b => b.group), byCell) : undefined;
      return fresh.map(({ group }) => {
        if (group.some(id => byCell.get(id) === null)) return { verdict: 'unavailable' };
        const values = group.map(id => byCell.get(id) ?? undefined);
        if (math && mathSlot(math, group[0])?.part.sheet) return checked?.get(group[0]) ?? { verdict: 'unavailable' };
        if (math) return gradeMathRow(math, group, values, rule.answers);
        if (rule.alternatives) {
          const choices = rule.alternatives.get(group[0]) ?? [group.map(id => rule.answers.get(id)!)];
          const blurred = group.filter((_, i) => values[i] === '?');
          if (blurred.length) return { verdict: 'unclear', corrections: blurred };
          const pair = rule.divisionPairs?.get(group[0]);
          if (pair) return matchesDivisionPair(pair, values)
            ? { verdict: 'correct' } : { verdict: 'retry', corrections: group.filter(id => submitted.has(id)) };
          // 即使只交了一部分，也须在同一种填法里同时成立。无须指定选哪一种装法。
          const matches = choices.some(row => values.every((v, j) => v === undefined || row[j] === v));
          if (matches) return { verdict: 'correct' };
          const missing = group.filter((_, j) => values[j] !== undefined && !choices.some(row => row[j] === values[j]));
          return { verdict: 'retry', corrections: missing.length ? missing : group.filter(id => submitted.has(id)) };
        }
        if (length) return checkDistance(group[0], values[0], rule.answers.get(group[0])!);
        if (campus) return checkCampusRecord(group, values, group.map(id => rule.answers.get(id)!));
        if (practice?.task === 'homes') return checkHomes(group, values, group.map(id => rule.answers.get(id)!), practice.material.words);
        const connection = connectionPlan(rule.zone);
        if (connection?.task === 'products')
          return checkProducts(connection, group, values, group.map(id => rule.answers.get(id)!));
        if (sharing) return checkSharing(sharing, group, values, group.map(id => rule.answers.get(id)!));
        if (review) return checkReview(review, 0, group, values);
        if (word) return checkWord(word, group, values);
        if (reasoning) {
          const index = reasoning.groups.findIndex(g => reasoning.page + '.' + g[0] === group[0]);
          return checkReasoning(reasoning, index, group, values);
        }
        if (values.includes('?')) return { verdict: 'unclear' };
        return { verdict: correctRow(rule.zone, values, group.map(id => rule.answers.get(id)!)) ? 'correct' : 'retry' };
      });
    };
    if (fresh.length) {
      const reading = read();
      fresh.forEach(({ key }, i) => papers.set(key, reading.then(values => values[i], () => ({ verdict: 'unavailable' as const }))));
    }
    try {
      const evaluated = await Promise.all(batches.map(({ key }) => papers.get(key)!));
      const verdicts = evaluated.map(row => row.verdict);
      await issue(sheet => {
        let save = false;
        for (const [i, { group, proof }] of batches.entries()) {
          if (verdicts[i] !== 'correct' || !proof || proof !== paperProof(rule, group, sheet)) continue;
          for (const id of group) {
            if (!submitted.has(id) || accepted(sheet, rule, id)) continue;
            (sheet.accepted ??= {})[id] = proof;
            (sheet.acceptedHelp ??= {})[id] = requests.find(r => r.cell === id)!.help ?? 'direct';
            save = true;
          }
          const { unit, value, handwrittenUnit } = evaluated[i];
          if (open && unit && value) {
            (sheet.openAnswers ??= {})[group.at(-1)!] = { unit, value, ...(handwrittenUnit && { handwrittenUnit }) };
            save = true;
          }
        }
        const previous = result.passed;
        result = gradeStatus(rule, sheet);
        const changed = !current(sheet) || requests.some(r => previous.includes(r.cell) && !result.passed.includes(r.cell));
        result.verdict = changed ? 'pending' : verdicts.includes('unavailable') ? 'unavailable'
          : verdicts.includes('unclear') ? 'unclear' : verdicts.find(v => v !== 'correct') ?? 'correct';
        if (result.verdict !== 'pending' && result.verdict !== 'unavailable') {
          const corrections = evaluated.filter(row => row.verdict === result.verdict).flatMap(row => row.corrections ?? [])
            .concat(evaluated.filter(row => row.verdict !== result.verdict).flatMap(row => row.corrections ?? []));
          if (corrections.length) result.corrections = corrections;
          if (relation || times || sorting || practice?.task === 'classify' || practice?.task === 'cars')
            result.reason = evaluated[verdicts.indexOf(result.verdict)]?.reason;
          if (open) {
            // 订正时可以显示所问的单位，不下发推算出的答数。只有已通过的答句才随凭据保存。
            for (const [i, { unit, handwrittenUnit, verdict }] of evaluated.entries()) {
              if (unit && verdict !== 'correct')
                (result.openAnswers ??= {})[batches[i].group.at(-1)!] = { unit, ...(handwrittenUnit && { handwrittenUnit }) };
            }
            const i = verdicts.indexOf(result.verdict);
            const reason = evaluated[i]?.reason;
            if (reason && (practice || relation || times)) {
              if (result.verdict !== 'correct') result.reason = reason;
            } else if (reason) {
              const index = gradingRows(rule.zone).findIndex(row => row[0] === batches[i].group[0]);
              result.reason = batches.length === 1 ? reason : result.verdict === 'correct'
                ? evaluated.map((r, j) => '第' + num(j + 1) + '问' + r.value + r.unit).join('，') + '。'
                : '第' + num(index + 1) + '问，' + reason;
            }
          }
        }
        return save;
      });
      return result;
    } finally {
      for (const { key } of fresh) papers.delete(key);
    }
  }

  // 单格重交和整排同时交也只读一次同一份笔。等模型时不占用书页写队列。
  const reasoning = wholeGroup(rule.zone) ? reasoningPlan(rule.zone) : undefined, word = wordPlan(rule.zone);
  const math = mathLessonPlan(rule.zone);
  const fresh = todo.filter(r => !checking.has(r.key));
  if (fresh.length) {
    const kinds = fresh.map(r => answerKind(rule.zone, r.cell));
    const equations = kinds.filter(k => k === 'product' || k === 'division').length;
    const style = math || reasoning || word || review ? 'reasoning' : equations ? equations === kinds.length ? 'equation' : 'mixed'
      : kinds.some(k => k !== 'digits') || divisionPlan(rule.zone)?.layout === 'array' || reasoningPlan(rule.zone)?.task === 'relay' ? 'fact' : 'digits';
    const rows = operation?.kind === 'partition'
      ? Promise.resolve(fresh.map(r => congruentRectangles(operation, r.strokes, Number(rule.answers.get(r.cell))) ? 'yes' : 'no'))
      : linkPaper(rule.zone) ? Promise.resolve(fresh.map(r => flower(rule, r)))
      : illustration?.task === 'cards' && oral ? Promise.resolve([cardAnswer(oral, illustration.card)])
      : readRows(fresh.map(r => r.strokes), model, look, style, rule, fresh.map(r => r.cell), paper).catch(() => null);
    fresh.forEach((r, i) => checking.set(r.key, { digits: rows.then(values => values?.[i] ?? null), help: r.help }));
  }
  try {
    const rows = gradingRows(rule.zone);
    const readings = new Map(await Promise.all(todo.map(async r =>
      [r.cell, await checking.get(r.key)!.digits] as const)));
    const checked = judge ? judge(todo.map(r => [r.cell]), readings) : undefined;
    const check = (cell: string, digits: string | null): PaperVerdict => {
      if (digits === null) return 'unavailable';
      if (digits === '?') return 'unclear';
      if (math && mathSlot(math, cell)?.part.sheet) return checked?.get(cell)?.verdict ?? 'unavailable';
      if (math) return gradeMathBlank(math, cell, digits, rule.answers.get(cell)!);
      if (operation?.kind === 'partition') return digits === 'yes' ? 'correct' : 'retry';
      if (review) {
        const i = rows.findIndex(group => group.includes(cell));
        return checkReview(review, i, rows[i], rows[i].map(id => id === cell ? digits : undefined)).verdict;
      }
      if (word) return checkWord(word, rows[0], rows[0].map(id => id === cell ? digits : undefined)).verdict;
      if (!reasoning) return matchesWritten(rule, cell, digits) ? 'correct' : 'retry';
      const i = rows.findIndex(group => group.includes(cell));
      return checkReasoning(reasoning, i, rows[i], rows[i].map(id => id === cell ? digits : undefined)).verdict;
    };
    const reads = todo.map(r => ({
      ...r, help: checking.get(r.key)!.help, verdict: check(r.cell, readings.get(r.cell)!),
    }));
    await issue(sheet => {
      let saved = false;
      for (const r of reads) {
        if (r.verdict !== 'correct' || !validVersion(sheet, r.cell) || digest(sheet.cells[r.cell]) !== r.ink || accepted(sheet, rule, r.cell)) continue;
        (sheet.accepted ??= {})[r.cell] = r.proof;
        (sheet.acceptedHelp ??= {})[r.cell] = r.help ?? 'direct';
        saved = true;
      }
      result = gradeStatus(rule, sheet);
      const missed = reads.filter(r => !result.passed.includes(r.cell));
      const pending = requests.some(r => !validVersion(sheet, r.cell) || digest(sheet.cells[r.cell]) !== r.ink ||
        (!result.passed.includes(r.cell) && !missed.some(m => m.cell === r.cell)));
      result.verdict = pending ? 'pending'
        : missed.some(r => r.verdict === 'unavailable') ? 'unavailable'
        : missed.some(r => r.verdict === 'unclear') ? 'unclear'
        : missed[0]?.verdict ?? 'correct';
      if ((math || word || reasoning || review || practice || studyPlan(rule.zone)) && missed.length && result.verdict !== 'pending' && result.verdict !== 'unavailable') {
        result.corrections = missed.filter(r => r.verdict === result.verdict).concat(missed.filter(r => r.verdict !== result.verdict)).map(r => r.cell);
      }
      return saved;
    });
    return result;
  } finally {
    for (const r of fresh) checking.delete(r.key);
  }
}
