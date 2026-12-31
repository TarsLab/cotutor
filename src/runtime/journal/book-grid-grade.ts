/**
 * 原书答卷交给家庭服务批改，勋章由仍匹配原笔和题意的凭据推导。
 * 认图时保留当次完整题面，只有本次待批的原笔参与核对。口令和连线可在本机核对。
 */
import { answerGeneration, answerInkState, answerScopes, withAnswerGeneration } from './book-answer.ts';
import { paperJudge, sheetGrader } from './book-sheet-grade.ts';
import { mathSlot } from './book-lesson-slot.ts';
import { mathChoice } from '../../schema/book-lesson-fields.ts';
import { mathLessonPlan, answerKind, bookPlan } from '../../schema/book-activity.ts';
import { createHash } from 'node:crypto';
import { illustrationInk } from '../../schema/book-illustration.ts';
import { dependsOnRow } from '../../schema/book-row-check.ts';
import { decodeOral, pageNumber, pageZones, type OpenAnswers, type PaperVerdict, type SquareHelp } from '../../schema/book-squares.ts';
import { activitySource } from '../../memory/textbook-activities.ts';
import type { BookInk, LessonPage, SquareSubmission, StoredBookInk, ZonePage } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import { gradeComment, gradingRows, questionAt, sameSquareGroup, squareInputs, squareRule, submittedGroups, type SquareRule } from './book-grade-rules.ts';
import { inkBounds } from './book-work-image.ts';
import { gradePaper, paperFeedback, transcript, type RowResult } from './book-paper-judge.ts';
import { type AnswerSheet } from './book-hand-in.ts';
import { readSheet, updateSheet } from './book-ink.ts';

type Paper = Extract<LessonPage, { kind: 'book' }>;
type Strokes = BookInk['ink'];
export type { SquareSubmission, SquareRule };
export { sameSquareGroup, squareInputs, squareRule };
type Verdict = PaperVerdict | 'pending';
type Result = { passed: string[]; saved?: string[]; medal: boolean; verdict?: Verdict; corrections?: string[]; openAnswers?: OpenAnswers; reason?: string };

const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const digest = (ink?: Strokes) => ink?.length ? hash(ink) : '';
const receiptKey = (rule: SquareRule) => rule.edition ? [rule.zone, rule.edition] : rule.zone;
function receipt(rule: SquareRule, cell: string, ink: string, revision?: number) {
  const value = rule.answers.get(cell);
  return value && ink ? hash([receiptKey(rule), cell, value, ink, ...(revision === undefined ? [] : [revision])]) : '';
}
// 只有声明同步的记录格才把编辑版本计入凭据。
function receiptRevision(rule: SquareRule, cell: string, sheet: StoredBookInk) {
  const revision = sheet.answerEdits?.[cell]?.revision;
  if (!revision) return;
  const plan = mathLessonPlan(rule.zone), field = plan && mathSlot(plan, cell);
  if (field?.blank.kind === 'record' && field.blank.sync) return revision;
}
// 依赖同一解法的格共用一份凭据，空白位置也参与摘要。补一格后原凭据即失效。
function paperProof(rule: SquareRule, group: string[], sheet: StoredBookInk) {
  const input = bookPlan(rule.zone)?.paper?.submit.extra;
  const extra = input === 'work' || input === 'question' ? illustrationInk(rule.zone)[input] : undefined;
  if ((extra && !sheet.cells[extra]?.length) || !group.some(id => sheet.cells[id]?.length)) return '';
  return hash([receiptKey(rule), group.map(id => [id, rule.answers.get(id)]), extra && sheet.cells[extra], group.map(id => sheet.cells[id]),
    ...group.flatMap(id => receiptRevision(rule, id, sheet) ?? [])]);
}
function currentProof(sheet: StoredBookInk, rule: SquareRule, cell: string) {
  if (!sheet.cells[cell]?.length) return '';
  if (dependsOnRow(rule.zone)) {
    const group = gradingRows(rule.zone).find(g => g.includes(cell))!;
    return paperProof(rule, group, sheet);
  }
  return receipt(rule, cell, digest(sheet.cells[cell]), receiptRevision(rule, cell, sheet));
}
function accepted(sheet: StoredBookInk, rule: SquareRule, cell: string) {
  return !!sheet.accepted?.[cell] && sheet.accepted[cell] === currentProof(sheet, rule, cell);
}
function reviewed(sheet: StoredBookInk, rule: SquareRule, cell: string) {
  const mark = sheet.review?.[cell];
  if (mark && mark.proof === currentProof(sheet, rule, cell)) return mark.state;
}
function rememberReview(sheet: StoredBookInk, id: string, proof: string, verdict: PaperVerdict) {
  if (verdict === 'correct') {
    delete sheet.review?.[id];
    return false;
  }
  if (verdict === 'unavailable') return false;
  const state = verdict === 'saved' || verdict === 'unclear' ? 'pending' : 'checked';
  const mark = sheet.review?.[id];
  // 已核对过的同一份笔迹不因另一台设备缺识图而退回未核对。
  if (mark?.proof === proof && (mark.state === state || mark.state === 'checked')) return false;
  (sheet.review ??= {})[id] = { proof, state };
  return true;
}

/** 家长按原件和题面核对本页，只计已写格。帮助记录、题面草稿和未提交的原笔不算核对。 */
export function mathPractice(sheet: ZonePage, stored: StoredBookInk) {
  return pageZones(sheet.page).flatMap(zone => {
    const rule = squareRule(sheet, zone);
    if (!rule) return [];
    const counts = { zone, practiced: 0, checked: 0, pending: 0 };
    for (const id of rule.answers.keys()) {
      if (!stored.cells[id]?.length) continue;
      counts.practiced++;
      const state = accepted(stored, rule, id) ? 'checked' : reviewed(stored, rule, id);
      if (state) counts[state]++;
    }
    return counts.practiced ? [counts] : [];
  });
}

// 分问答卷的操作、选择均在本地读取。文本按原格笔高筛掉误触后合并识图。
async function readLesson(zone: string, rule: SquareRule, rows: SquareSubmission[], model: string, look: Look | undefined, paper?: AnswerSheet) {
  const plan = mathLessonPlan(zone)!;
  const read = new Map<string, string | null>();
  const visible: string[] = [];
  for (const { cell, strokes } of rows) {
    const blank = mathSlot(plan, cell)?.blank;
    read.set(cell, '?');
    if (blank?.kind === 'record' || blank?.kind === 'choice') {
      read.set(cell, blank.kind === 'record' ? '' : mathChoice(strokes, blank.choices, blank.many) ?? '?');
      continue;
    }
    if (!look) { read.set(cell, null); continue; }
    const { t, b } = inkBounds(strokes);
    const symbol = blank?.kind === 'text';
    const horizontal = symbol && strokes.some(s => s.some(([x]) => Math.abs(x - s[0][0]) >= 40));
    const vertical = strokes.some(s => s.some(([, y]) => y !== s[0][1]));
    const normal = horizontal && strokes.length === 1 ? 0 : answerKind(zone, cell) === 'equation' ? 12 : symbol ? 25 : 40;
    if (b - t >= Math.min(normal, rule.inkFloors?.get(cell) ?? normal) && (horizontal || vertical)) visible.push(cell);
  }
  if (visible.length && look) {
    const lines = paper && await transcript(zone, paper, visible, model, look).catch(() => undefined);
    visible.forEach((id, i) => {
      if (!lines || lines[i] === null) { read.set(id, null); return; }
      if (lines.length !== visible.length) return;
      const text = lines[i]!.normalize('NFKC').replace(/\s/g, '').replaceAll('−', '-');
      if (text.length && text.length <= 100) read.set(id, text);
    });
  }
  return read;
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

type Reading = { row: Promise<RowResult>; help?: SquareHelp };
const checking = new Map<string, Reading>();
const papers = new Map<string, Promise<RowResult>>();

function gradeStatus(rule: SquareRule, stored: StoredBookInk, local: boolean): Result {
  const passed = [...rule.answers.keys()].filter(cell => accepted(stored, rule, cell));
  const result: Result = { passed, medal: passed.length === rule.answers.size };
  // 自学重进只需知道哪些格不用再交。已核对但还要改的也等孩子改笔再交。
  if (local) for (const id of rule.answers.keys()) {
    if (!passed.includes(id) && reviewed(stored, rule, id)) (result.saved ??= []).push(id);
  }
  for (const cell of passed) {
    const answer = stored.openAnswers?.[cell];
    if (answer) (result.openAnswers ??= {})[cell] = answer;
  }
  return result;
}

/** 同课的题共享一次讲稿核对，每页排队读一次原笔。只恢复与当下题面仍匹配的凭据。 */
export async function lessonGrades(root: string, sheets: readonly ZonePage[], local = false) {
  const grades: Record<string, Result> = {};
  await Promise.all(sheets.map(async sheet => {
    const rules = pageZones(sheet.page).map(zone => squareRule(sheet, zone)).filter(r => r !== undefined);
    if (!rules.length) return;
    const stored = await readSheet(root, activitySource(), sheet.page);
    for (const rule of rules) grades[rule.zone] = gradeStatus(rule, stored, local);
  }));
  return grades;
}

export async function gradeSquares(root: string, page: Paper, model: string, look: Look | undefined,
  submission: SquareSubmission | SquareSubmission[] | undefined, rule: SquareRule, work?: Strokes, oral?: string, paper?: AnswerSheet): Promise<Result> {
  const source = page.notebook!.source, n = pageNumber(rule.zone);
  const items = !submission ? [] : Array.isArray(submission) ? submission : [submission];
  const groups = submittedGroups(rule, items, paper?.fields);
  const joint = dependsOnRow(rule.zone);
  const submitted = new Set(items.map(s => s.cell));
  const plan = mathLessonPlan(rule.zone);
  const generation = rule.submissionGeneration ?? (items.length ? await answerGeneration(root, source) : undefined);
  const scopes = plan && items.length ? answerScopes(source, n, generation) : undefined;
  const validVersion = (sheet: StoredBookInk, cell: string) => {
    const scope = scopes?.get(cell), base = rule.submissionBases?.[cell];
    const edit = sheet.answerEdits?.[cell];
    if (!scope) return !base;
    return answerInkState(scope, sheet.cells[cell] ?? []) === 'complete' && base?.scope === scope.scope &&
      (edit?.revision ?? 0) === base.revision && edit?.nonce === base.parent;
  };
  const requests = items.map(({ cell, strokes, help }) => {
    const ink = digest(strokes), proof = receipt(rule, cell, ink, rule.submissionBases?.[cell]?.revision || undefined);
    return { cell, strokes, help, ink, proof, key: JSON.stringify([root, source, proof, !!look]) };
  });
  const extra = bookPlan(rule.zone)?.paper?.submit.extra;
  const current = (sheet: StoredBookInk) => requests.every(r => r.ink && digest(sheet.cells[r.cell]) === r.ink &&
    validVersion(sheet, r.cell)) &&
    // 依赖同一解法的组，不能只挑相互矛盾的笔迹中的一部分来拿凭据。
    (!joint || groups?.every(group => group.every(id => submitted.has(id) || !sheet.cells[id]?.length))) &&
    (!work || digest(sheet.cells[illustrationInk(rule.zone).work]) === digest(work)) &&
    (extra !== 'question' || decodeOral(sheet.cells[illustrationInk(rule.zone).question]) === oral) &&
    (extra !== 'spoken' || decodeOral(sheet.cells[requests[0].cell]) === (oral ?? ''));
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
    result = gradeStatus(rule, sheet, !look);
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

  // 识图和讲评共用一次验签。异步模型期间不持有 QuickJS 上下文或页锁。
  let judgePromise: ReturnType<typeof paperJudge> | undefined;
  const script = () => judgePromise ??= paperJudge(root, source, n, rule).catch(() => undefined);
  async function finish(detail?: (RowResult & { cell: string })[]) {
    // 补交的选择题已核对，其余格都已交过。不能把等家人一起看的格当作漏填。
    if (result.verdict === 'correct' && result.saved?.length && result.passed.length + result.saved.length === rule.answers.size)
      result.verdict = 'saved';
    if (plan || !result.verdict || result.verdict === 'pending' || result.verdict === 'unavailable' || result.verdict === 'saved') return result;
    if (result.medal && !detail?.some(r => r.reason)) return result;
    const run = await script();
    const text = run && paperFeedback(run, rule, joint, result, items, detail);
    if (text && text !== gradeComment(rule, result, items)) result.reason = text;
    return result;
  }
  if (!todo.length) {
    result.verdict = 'correct';
    return finish();
  }

  async function evaluate(batch: string[][]): Promise<RowResult[]> {
    const failed = batch.map(() => ({ verdict: 'unavailable' as const }));
    try {
      if (!plan) {
        const run = await script();
        return run ? await gradePaper(run, rule, batch, joint, items, model, look, paper, work, oral) : failed;
      }
      const ids = new Set(batch.flat()), selected = items.filter(r => ids.has(r.cell));
      const judge = await sheetGrader(root, source, plan, rule, new Map(selected.map(r => [r.cell, r.strokes])));
      if (!judge) return failed;
      const readings = await readLesson(rule.zone, rule, selected, model, look, paper);
      const marked = judge(batch, readings);
      return batch.map((group, i) => !look && group.some(id => readings.get(id) === null)
        ? { verdict: 'saved' } : marked.get(group[0]) ?? failed[i]);
    } catch { return failed; }
  }
  if (proofs.size) {
    // 识别可以合并，核对和凭据仍按组。单独重交一行也复用正在识别的同一行。
    const batches = [...proofs].map(([group, proof]) => ({ group, proof, key: JSON.stringify([root, source, proof, !!look]) }));
    const fresh = batches.filter(({ key }) => !papers.has(key));
    if (fresh.length) {
      const reading = evaluate(fresh.map(b => b.group));
      fresh.forEach(({ key }, i) => papers.set(key, reading.then(values => values[i], () => ({ verdict: 'unavailable' as const }))));
    }
    try {
      const evaluated = await Promise.all(batches.map(({ key }) => papers.get(key)!));
      const verdicts = evaluated.map(row => row.verdict);
      await issue(sheet => {
        let save = false;
        for (const [i, { group, proof }] of batches.entries()) {
          if (!proof || proof !== paperProof(rule, group, sheet)) continue;
          for (const id of group) {
            if (!submitted.has(id) || accepted(sheet, rule, id)) continue;
            if (rememberReview(sheet, id, proof, verdicts[i])) save = true;
            if (verdicts[i] !== 'correct') continue;
            (sheet.accepted ??= {})[id] = proof;
            (sheet.acceptedHelp ??= {})[id] = requests.find(r => r.cell === id)!.help ?? 'direct';
            save = true;
          }
          if (verdicts[i] !== 'correct') continue;
          const { unit, value, handwrittenUnit } = evaluated[i];
          if (unit && value) {
            (sheet.openAnswers ??= {})[group.at(-1)!] = { unit, value, ...(handwrittenUnit && { handwrittenUnit }) };
            save = true;
          }
        }
        const previous = result.passed;
        result = gradeStatus(rule, sheet, !look);
        const changed = !current(sheet) || requests.some(r => previous.includes(r.cell) && !result.passed.includes(r.cell));
        result.verdict = changed ? 'pending' : verdicts.includes('saved') ? 'saved' : verdicts.includes('unavailable') ? 'unavailable'
          : verdicts.includes('unclear') ? 'unclear' : verdicts.find(v => v !== 'correct') ?? 'correct';
        if (result.verdict !== 'pending' && result.verdict !== 'unavailable' && result.verdict !== 'saved') {
          const corrections = evaluated.filter(row => row.verdict === result.verdict).flatMap(row => row.corrections ?? [])
            .concat(evaluated.filter(row => row.verdict !== result.verdict).flatMap(row => row.corrections ?? []));
          if (corrections.length) result.corrections = corrections;

          // 订正时可以显示所问的单位，不下发推算出的答数。只有已通过的答句才随凭据保存。
          for (const [i, { unit, handwrittenUnit, verdict }] of evaluated.entries()) {
            if (unit && verdict !== 'correct')
              (result.openAnswers ??= {})[batches[i].group.at(-1)!] = { unit, ...(handwrittenUnit && { handwrittenUnit }) };
          }
        }
        return save;
      });
      return finish(evaluated.map((r, i) => ({ ...r, cell: batches[i].group[0] })));
    } finally {
      for (const { key } of fresh) papers.delete(key);
    }
  }

  // 单格重交和整排同时交也只读一次同一份笔。等模型时不占用书页写队列。
  const fresh = todo.filter(r => !checking.has(r.key));
  if (fresh.length) {
    const reading = evaluate(fresh.map(r => [r.cell]));
    fresh.forEach((r, i) => checking.set(r.key, { row: reading.then(values => values[i]), help: r.help }));
  }
  try {
    const reads = await Promise.all(todo.map(async r => {
      const { row, help } = checking.get(r.key)!;
      const { verdict, corrections } = await row;
      return { ...r, help, verdict, corrections };
    }));
    await issue(sheet => {
      let saved = false;
      for (const r of reads) {
        if (!validVersion(sheet, r.cell) || digest(sheet.cells[r.cell]) !== r.ink || accepted(sheet, rule, r.cell)) continue;
        if (rememberReview(sheet, r.cell, r.proof, r.verdict)) saved = true;
        if (r.verdict !== 'correct') continue;
        (sheet.accepted ??= {})[r.cell] = r.proof;
        (sheet.acceptedHelp ??= {})[r.cell] = r.help ?? 'direct';
        saved = true;
      }
      result = gradeStatus(rule, sheet, !look);
      const missed = reads.filter(r => !result.passed.includes(r.cell));
      const pending = requests.some(r => !validVersion(sheet, r.cell) || digest(sheet.cells[r.cell]) !== r.ink ||
        (!result.passed.includes(r.cell) && !missed.some(m => m.cell === r.cell)));
      result.verdict = pending ? 'pending'
        : missed.some(r => r.verdict === 'saved') ? 'saved'
        : missed.some(r => r.verdict === 'unavailable') ? 'unavailable'
        : missed.some(r => r.verdict === 'unclear') ? 'unclear'
        : missed[0]?.verdict ?? 'correct';
      if (missed.some(r => r.corrections?.length) && result.verdict !== 'pending' && result.verdict !== 'unavailable' && result.verdict !== 'saved') {
        result.corrections = missed.filter(r => r.verdict === result.verdict).concat(missed.filter(r => r.verdict !== result.verdict)).map(r => r.cell);
      }
      return saved;
    });
    return finish();
  } finally {
    for (const r of fresh) checking.delete(r.key);
  }
}
