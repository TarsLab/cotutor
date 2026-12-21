/**
 * 第 76 页核对孩子写回原书的数字，琴键题连同算式整卷批改。视觉模型只抄录，家庭服务核对。
 * 不上传原题、答案、讲解记录或孩子资料。每道题的勋章都从原笔仍吻合的凭据推导。
 */
import { createHash } from 'node:crypto';
import { pageGroups, PIANO_ZONE, PIANO_WORK, type PaperVerdict, SQUARES_CELLS, SQUARES_PAGE, SQUARES_SOURCE, SQUARES_ZONE, type SquareHelp } from '../../schema/book-squares.ts';
import { walkZones, type BookInk, type LessonPage, type SquareSubmission, type StoredBookInk, type Zone, type ZonePage } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import { readPianoPaper } from './piano-paper.ts';
import { updateSheet } from './book-ink.ts';

type Paper = Extract<LessonPage, { kind: 'book' }>;
type Strokes = BookInk['ink'];
export type { SquareSubmission };
export type SquareRule = { zone: string; answers: ReadonlyMap<string, string> };
type Verdict = PaperVerdict | 'pending';
type Result = { passed: string[]; medal: boolean; verdict?: Verdict };
const full = (cell: string) => SQUARES_PAGE + '.' + cell;
// 旧版三图凭据只有笔迹摘要。只在原格对应的标准值未变时承认。
const original: SquareRule = { zone: SQUARES_ZONE, answers: new Map(SQUARES_CELLS.map((cell, i) => [full(cell), ['32', '32', '25'][i]])) };

/** 只认当前书页的主讲法，每个可写格恰好示范一次。缺少逐问备课的旧版只开放三图。 */
export function squareRule(sheet: ZonePage, zone: string): SquareRule | undefined {
  const cells = pageGroups(zone).flat();
  if (sheet.page !== SQUARES_PAGE || !cells.length) return;
  const matches: Zone[] = [];
  walkZones(sheet.zones, z => { if (z.id === zone) matches.push(z); });
  const [q] = matches;
  if (matches.length !== 1 || q.kind !== 'problem' || (zone !== SQUARES_ZONE && !q.teacher?.teaching)) return;
  if (q.regions?.length !== cells.length || !cells.every(id =>
    q.regions?.some(r => r.id === id && r.kind === 'write' && r.cell === 'blank'))) return;
  const writes = q.explanation?.methods[0]?.steps.flatMap(s => s.write ?? []);
  if (writes?.length !== cells.length) return;
  const answers = new Map<string, string>();
  for (const cell of cells) {
    const value = writes.find(w => w.at === cell)?.text;
    if (!value || !/^\d{1,2}$/.test(value)) return;
    answers.set(full(cell), value);
  }
  return { zone, answers };
}

export function sameSquareGroup(rule: SquareRule, items: SquareSubmission[]) {
  const cells = new Set(items.map(s => s.cell));
  return (rule.zone !== PIANO_ZONE || cells.size === rule.answers.size) && cells.size > 0 && cells.size === items.length && pageGroups(rule.zone).some(group => {
    const allowed = group.map(full);
    return items.every(s => allowed.includes(s.cell) && rule.answers.has(s.cell));
  });
}

const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex');
const digest = (ink?: Strokes) => ink?.length ? hash(ink) : '';
function receipt(rule: SquareRule, cell: string, ink: string) {
  const value = rule.answers.get(cell);
  return value && ink ? hash([rule.zone, cell, value, ink]) : '';
}
// 整卷只发一份凭据。两次提交顺序可能不同，答数与标准值始终按原书白、黑顺序。
function paperProof(rule: SquareRule, work: Strokes, answers: Strokes[]) {
  return hash([rule.zone, [...rule.answers], work, answers]);
}
function accepted(sheet: StoredBookInk, rule: SquareRule, cell: string) {
  const saved = sheet.accepted?.[cell];
  if (!saved) return false;
  if (rule.zone === PIANO_ZONE && sheet.cells[PIANO_WORK]) {
    return saved === paperProof(rule, sheet.cells[PIANO_WORK], [...rule.answers.keys()].map(id => sheet.cells[id]));
  }
  // 已按原书两空完成的旧版保留原凭据，动笔改卷后重新整卷核对。
  const ink = digest(sheet.cells[cell]);
  return saved === receipt(rule, cell, ink) || (saved === ink && rule.zone === original.zone &&
    rule.answers.has(cell) && rule.answers.get(cell) === original.answers.get(cell));
}

/** 各格按各自原笔等比居中。误触的小点不发，返回时补回它的位置，避免和下一格错位。 */
async function readRows(rows: Strokes[], model: string, look: Look): Promise<string[]> {
  const visible = rows.flatMap((strokes, i) => {
    let l = 1000, r = 0, t = 1000, b = 0;
    for (const stroke of strokes) for (const [x, y] of stroke) {
      l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
    }
    return b - t < 40 || r - l < 25 ? [] : [{ i, strokes, l, r, t, b }];
  });
  const result = rows.map(() => '?');
  if (!visible.length) return result;
  const { createCanvas } = await import('@napi-rs/canvas');
  const one = visible.length === 1;
  const w = one ? 576 : 432, h = one ? 384 : 256;
  const canvas = createCanvas(w, h * visible.length), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  visible.forEach(({ strokes, l, r, t, b }, i) => {
    const k = Math.min(w * .875 / (r - l + 25), h * .82 / (b - t + 25));
    ctx.save();
    ctx.translate(w / 2, h * (i + .5));
    ctx.scale(k, k);
    ctx.translate(-(l + r) / 2, -(t + b) / 2);
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.lineWidth = 22;
    for (const stroke of strokes) {
      ctx.beginPath();
      ctx.moveTo(...stroke[0]);
      for (const pt of stroke) ctx.lineTo(...pt);
      ctx.stroke();
    }
    ctx.restore();
  });
  const reply = await look({
    model, timeoutMs: 25000, params: { enable_thinking: false, temperature: 0 },
    image: { data: canvas.toBuffer('image/png'), mime: 'image/png' },
    prompt: one
      ? '请逐字抄录白底图片上手写的一串阿拉伯数字。只输出原样数字 0 到 9，不要计算、解释或补字。有涂改、非数字、分行、空白或辨认不清时只输出 ?。'
      : '图片从上到下有' + visible.length + '行手写阿拉伯数字。按顺序逐行原样抄录，每行只输出这一行的数字。遇到涂改、非数字、空白或辨认不清的行只写 ? 占一行。不要计算、解释、编号、补字或跳行。',
  });
  if (!reply.ok) throw new Error('读图不可用');
  const lines = reply.text.trim().split(/\r?\n/).map(line => line.trim());
  if (lines.length === visible.length) visible.forEach(({ i }, j) => { if (/^\d+$/.test(lines[j])) result[i] = lines[j]; });
  return result;
}

function rememberHelp(sheet: StoredBookInk, cell: string, help?: SquareHelp) {
  const before = sheet.squareHelp?.[cell];
  if (!help || before === 'shown' || before === help) return false;
  (sheet.squareHelp ??= {})[cell] = help;
  return true;
}

/** 看讲解不交卷。退出讲解、换设备后再填同一空也保留看过的范围。 */
export function rememberSquareHelp(root: string, cell: string, help: SquareHelp, rule: SquareRule = original) {
  return updateSheet(root, SQUARES_SOURCE, SQUARES_PAGE, sheet => rule.answers.has(cell) && rememberHelp(sheet, cell, help));
}

/** 仅供老师。看过讲解不等于理解，识别通过也只证明得数。 */
export async function squareHistory(root: string, cell: string, pages?: readonly ZonePage[]) {
  const history: { help?: SquareHelp; accepted?: 'direct' | SquareHelp | 'unknown' } = {};
  const sheet = pages?.find(p => p.page === SQUARES_PAGE);
  let zone = '';
  if (sheet) walkZones(sheet.zones, z => {
    if (z.regions?.some(r => full(r.id) === cell)) zone = z.id;
  });
  const rule = !pages ? original : sheet && squareRule(sheet, zone);
  if (!rule?.answers.has(cell)) return history;
  await updateSheet(root, SQUARES_SOURCE, SQUARES_PAGE, stored => {
    history.help = stored.squareHelp?.[cell];
    if (accepted(stored, rule, cell)) history.accepted = stored.acceptedHelp?.[cell] ?? 'unknown';
    return false;
  });
  return history;
}

type Reading = { digits: Promise<string | null>; help?: SquareHelp };
const checking = new Map<string, Reading>();
const papers = new Map<string, Promise<PaperVerdict>>();

export async function gradeSquares(root: string, page: Paper, model: string, look: Look,
  submission?: SquareSubmission | SquareSubmission[], rule: SquareRule = original, work?: Strokes): Promise<Result> {
  const source = page.notebook!.source;
  const items = !submission ? [] : Array.isArray(submission) ? submission : [submission];
  const requests = items.map(({ cell, strokes, help }) => {
    const ink = digest(strokes), proof = receipt(rule, cell, ink);
    return { cell, strokes, help, ink, proof, key: JSON.stringify([root, source, proof]) };
  });
  const current = (sheet: StoredBookInk) => requests.every(r => r.ink && digest(sheet.cells[r.cell]) === r.ink) &&
    (rule.zone === PIANO_ZONE ? !!work?.length && digest(sheet.cells[PIANO_WORK]) === digest(work) : !work);
  const status = (stored: StoredBookInk): Result => {
    const passed = [...rule.answers.keys()].filter(cell => accepted(stored, rule, cell));
    return { passed, medal: passed.length === rule.answers.size };
  };
  let result!: Result;
  await updateSheet(root, source, SQUARES_PAGE, sheet => {
    result = status(sheet);
    if (!submission) return false;
    if (!sameSquareGroup(rule, items) || !current(sheet)) {
      result.verdict = 'pending';
      return false;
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

  if (work) {
    const answers = [...rule.answers.keys()].map(id => requests.find(r => r.cell === id)!.strokes);
    const proof = paperProof(rule, work, answers), key = JSON.stringify([root, source, proof]);
    const reading = papers.get(key) ?? readPianoPaper(work, answers, [...rule.answers.values()], model, look);
    papers.set(key, reading);
    try {
      const verdict = await reading;
      await updateSheet(root, source, SQUARES_PAGE, sheet => {
        const fresh = current(sheet);
        const save = fresh && verdict === 'correct' && !status(sheet).medal;
        if (save) for (const r of requests) {
          (sheet.accepted ??= {})[r.cell] = proof;
          (sheet.acceptedHelp ??= {})[r.cell] = r.help ?? 'direct';
        }
        result = { ...status(sheet), verdict: fresh ? verdict : 'pending' };
        return save;
      });
      return result;
    } finally {
      if (papers.get(key) === reading) papers.delete(key);
    }
  }

  // 单格重交和整排同时交也只读一次同一份笔。等模型时不占用书页写队列。
  const fresh = todo.filter(r => !checking.has(r.key));
  if (fresh.length) {
    const rows = readRows(fresh.map(r => r.strokes), model, look).catch(() => null);
    fresh.forEach((r, i) => checking.set(r.key, { digits: rows.then(values => values?.[i] ?? null), help: r.help }));
  }
  try {
    const reads = await Promise.all(todo.map(async r => {
      const reading = checking.get(r.key)!;
      return { ...r, help: reading.help, digits: await reading.digits };
    }));
    await updateSheet(root, source, SQUARES_PAGE, sheet => {
      let saved = false;
      for (const r of reads) {
        if (r.digits !== rule.answers.get(r.cell) || digest(sheet.cells[r.cell]) !== r.ink || accepted(sheet, rule, r.cell)) continue;
        (sheet.accepted ??= {})[r.cell] = r.proof;
        (sheet.acceptedHelp ??= {})[r.cell] = r.help ?? 'direct';
        saved = true;
      }
      result = status(sheet);
      const missed = reads.filter(r => !result.passed.includes(r.cell));
      const pending = requests.some(r => digest(sheet.cells[r.cell]) !== r.ink ||
        (!result.passed.includes(r.cell) && !missed.some(m => m.cell === r.cell)));
      result.verdict = pending ? 'pending'
        : missed.some(r => r.digits === null) ? 'unavailable'
        : missed.some(r => r.digits === '?') ? 'unclear'
        : missed.length ? 'retry' : 'correct';
      return saved;
    });
    return result;
  } finally {
    for (const r of fresh) checking.delete(r.key);
  }
}
