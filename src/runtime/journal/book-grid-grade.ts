/**
 * 第 76 页第 3 题只批孩子写在原书上的数字。视觉模型盲读一格，家庭服务比对，
 * 不上传原题、答案、讲解记录或孩子资料。勋章从三份仍与原笔吻合的凭据推导。
 */
import { createHash } from 'node:crypto';
import { SQUARES_CELLS, SQUARES_PAGE, SQUARES_SOURCE, type SquareHelp } from '../../schema/book-squares.ts';
import type { BookInk, LessonPage, StoredBookInk } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import { updateSheet } from './book-ink.ts';

type Paper = Extract<LessonPage, { kind: 'book' }>;
type Strokes = BookInk['ink'];
export type SquareSubmission = { cell: string; strokes: Strokes; help?: SquareHelp };
type Verdict = 'correct' | 'retry' | 'unclear' | 'pending' | 'unavailable';
type Result = { passed: string[]; medal: boolean; verdict?: Verdict };
const answers = new Map(SQUARES_CELLS.map((cell, i) => [SQUARES_PAGE + '.' + cell, ['32', '32', '25'][i]]));
const digest = (ink?: Strokes) => ink?.length ? createHash('sha256').update(JSON.stringify(ink)).digest('hex') : '';
const checking = new Map<string, Promise<Result>>();

/** 和写字格保持同一比例，按原笔范围等比居中，避免小字缩在角落。 */
export async function readSquareDigits(strokes: Strokes, model: string, look: Look) {
  let l = 1000, r = 0, t = 1000, b = 0;
  for (const stroke of strokes) for (const [x, y] of stroke) {
    l = Math.min(l, x); r = Math.max(r, x); t = Math.min(t, y); b = Math.max(b, y);
  }
  if (b - t < 40 || r - l < 25) return '?';
  const { createCanvas } = await import('@napi-rs/canvas');
  const k = Math.min(504 / (r - l + 25), 315 / (b - t + 25));
  const canvas = createCanvas(576, 384), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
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
  const reply = await look({
    model, timeoutMs: 25000, params: { enable_thinking: false, temperature: 0 },
    image: { data: canvas.toBuffer('image/png'), mime: 'image/png' },
    prompt: '请逐字抄录白底图片上手写的一串阿拉伯数字。只输出原样数字 0 到 9，不要计算、解释或补字。有涂改、非数字、分行、空白或辨认不清时只输出 ?。',
  });
  if (!reply.ok) return null;
  const digits = reply.text.trim();
  return /^\d+$/.test(digits) ? digits : '?';
}

function rememberHelp(sheet: StoredBookInk, cell: string, help?: SquareHelp) {
  const before = sheet.squareHelp?.[cell];
  if (!help || before === 'shown' || before === help || !answers.has(cell)) return false;
  (sheet.squareHelp ??= {})[cell] = help;
  return true;
}

/** 看讲解不交卷。退出讲解、换设备后再填同一空也保留看过的范围。 */
export function rememberSquareHelp(root: string, cell: string, help: SquareHelp) {
  return updateSheet(root, SQUARES_SOURCE, SQUARES_PAGE, sheet => rememberHelp(sheet, cell, help));
}

/** 仅供老师。看过讲解不等于理解，识别通过也只证明得数。 */
export async function squareHistory(root: string, cell: string) {
  const history: { help?: SquareHelp; accepted?: 'direct' | SquareHelp | 'unknown' } = {};
  await updateSheet(root, SQUARES_SOURCE, SQUARES_PAGE, sheet => {
    history.help = sheet.squareHelp?.[cell];
    if (sheet.accepted?.[cell] === digest(sheet.cells[cell])) history.accepted = sheet.acceptedHelp?.[cell] ?? 'unknown';
    return false;
  });
  return history;
}

export async function gradeSquares(root: string, page: Paper, model: string, look: Look, submission?: SquareSubmission): Promise<Result> {
  const source = page.notebook!.source, cell = submission?.cell;
  const hash = digest(submission?.strokes);
  let help = submission?.help;
  const status = async (verdict?: Verdict): Promise<Result> => {
    const passed: string[] = [];
    await updateSheet(root, source, SQUARES_PAGE, sheet => {
      const matches = cell && answers.has(cell) && hash && digest(sheet.cells[cell]) === hash;
      if (cell && !matches) verdict = 'pending';
      const save = cell && matches && verdict === 'correct';
      const learned = cell && matches && !verdict && rememberHelp(sheet, cell, help);
      if (cell && !verdict) help = sheet.squareHelp?.[cell];
      if (cell && save) {
        (sheet.accepted ??= {})[cell] = hash;
        (sheet.acceptedHelp ??= {})[cell] = help ?? 'direct';
      }
      for (const id of answers.keys()) {
        if (sheet.accepted?.[id] === digest(sheet.cells[id])) passed.push(id);
      }
      return Boolean(save || learned);
    });
    return { passed, medal: passed.length === answers.size, ...(verdict ? { verdict } : {}) };
  };
  const before = await status();
  if (!submission || !cell || before.verdict) return before;
  if (before.passed.includes(cell)) return { ...before, verdict: 'correct' };
  const key = JSON.stringify([root, source, cell, hash]);
  const running = checking.get(key);
  if (running) return running;
  const check = async () => {
    const digits = await readSquareDigits(submission.strokes, model, look).catch(() => null);
    return status(digits === null ? 'unavailable' : digits === '?' ? 'unclear' : digits === answers.get(cell) ? 'correct' : 'retry');
  };
  const task = check().finally(() => checking.delete(key));
  checking.set(key, task);
  return task;
}
