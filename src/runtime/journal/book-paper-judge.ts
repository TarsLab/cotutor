/**
 * 独立答卷的家庭服务边界。判据只能申请本题已提交格的转写，或读取这一张整卷、草稿。
 * 第一轮无请求时直接验收。否则只重放一次，拒绝临时追加、改写请求和跨组订正。
 * 模型、图片、文件、凭据和勋章都不交给判据。转写失败的格不能由脚本补成正确。
 */
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type { IndependentHints } from '../../schema/book-paper-hints.ts';
import { bookPlan } from '../../schema/book-activity.ts';
import type { SquareSubmission } from '../../schema/index.ts';
import type { Look } from '../../scenes/look.ts';
import { gradingRows, type SquareRule } from './book-grade-rules.ts';
import { transcriptPrompt, type AnswerSheet } from './book-hand-in.ts';
import { largePaper, readLargePaper } from './book-large-paper.ts';
import { paperNote } from '../../schema/paper-note.ts';
import type { paperJudge } from './book-sheet-grade.ts';
import { workImage } from './book-work-image.ts';

const request = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('rows'), ids: z.array(z.string()).min(1).max(160) }),
  z.strictObject({ kind: z.literal('look'), image: z.enum(['paper', 'work']), prompt: z.string().min(1).max(16000) }),
]);
const response = z.strictObject({
  requests: z.array(request).max(2), results: z.array(z.unknown()).max(160),
});
const result = z.strictObject({
  verdict: z.enum(['correct', 'unclear', 'retry', 'unit', 'equation', 'calculation', 'answer', 'unavailable']),
  corrections: z.array(z.int().nonnegative()).min(1).max(160).optional(),
  reason: z.string().min(1).max(500).optional(),
  unit: z.string().regex(/^[\p{Script=Han}]{1,4}$/u).optional(),
  value: z.string().regex(/^\d{1,4}$/).optional(), handwrittenUnit: z.boolean().optional(),
});
// saved 只允许家庭服务按实际可用的能力给出，不能由随书脚本指定。
export type RowResult = Omit<z.infer<typeof result>, 'corrections' | 'verdict'> & {
  verdict: z.infer<typeof result>['verdict'] | 'saved'; corrections?: string[];
};
const unavailable = { verdict: 'unavailable' } as const;

export async function transcript(zone: string, paper: AnswerSheet, ids: string[], model: string, look: Look, hints?: IndependentHints) {
  if (largePaper(paper)) return readLargePaper(zone, paper, ids, model, look, hints);
  const reply = await look({ model, timeoutMs: 25000, params: { enable_thinking: false, temperature: 0 },
    image: paper.image, prompt: transcriptPrompt(zone, paper.fields, ids, hints) });
  if (!reply.ok) throw Error('读图不可用');
  return reply.text.trim().split(/\r?\n/).map(line => line.trim());
}

type Judge = NonNullable<Awaited<ReturnType<typeof paperJudge>>>;

export function paperFeedback(run: Judge, rule: SquareRule, joint: boolean, result: {
  passed: string[]; verdict?: string; medal: boolean; corrections?: string[];
}, submitted: SquareSubmission[], detail?: (RowResult & { cell: string })[]) {
  const { zone } = rule, plan = bookPlan(zone);
  if (!plan) return;
  const { paper: _paper, ...question } = plan;
  // 不给讲评程序传原笔、识图原文或判据列，拒绝以讲评改写结果。
  const text = run({ v: 1, action: 'feedback', zone, plan: question, rows: gradingRows(zone), joint,
    result: { verdict: result.verdict, passed: result.passed, corrections: result.corrections, medal: result.medal },
    hint: paperNote(rule.feedback?.retry), submitted: submitted.map(({ cell }) => ({ cell })), detail });
  if (typeof text === 'string' && text.length <= 500) return paperNote(text);
}

export async function gradePaper(run: Judge, rule: SquareRule, groups: string[][],
  joint: boolean, submitted: SquareSubmission[], model: string, look: Look | undefined,
  paper?: AnswerSheet, work?: SquareSubmission['strokes'], oral?: string): Promise<RowResult[]> {
  const { zone, sheetZone } = rule, plan = bookPlan(zone), teacher = sheetZone?.teacher;
  const failed = groups.map(() => unavailable);
  if (!plan || !teacher?.grading || !plan.paper) return failed;
  const { keys, hints } = teacher.grading;
  const ids = new Set(groups.flat());
  const cells = submitted.filter(s => ids.has(s.cell)).map(({ cell, strokes }) => ({ cell, strokes }));
  const present = new Set(cells.map(c => c.cell));
  const { paper: _paper, ...question } = plan;
  const input = { v: 1, zone, plan: question, keys, rows: gradingRows(zone),
    choices: teacher.activity?.layout === 'explore' ? teacher.activity.keys : undefined,
    joint, groups, cells, oral, work, paper: paper && { image: 'paper', fields: paper.fields } };
  let out = response.parse(run(input));
  const missing = new Set<string>();
  const misaligned = new Set<string>();
  if (out.requests.length) {
    const { requests } = out;
    const used = new Set<string>();
    for (const r of requests) {
      if (r.kind === 'rows') {
        for (const id of r.ids) {
          if (!present.has(id) || !paper?.fields.some(f => f.cell === id) || used.has(id)) return failed;
          used.add(id);
        }
      } else if (r.image === 'paper' ? !paper : !work || !!paper) return failed;
    }
    if (!look) {
      // 首轮有请求时结果可能尚未生成。按整组保留需转写的格，剩下的组单独重跑，
      // 只签收没有提出识图请求的那一轮。整卷请求没标格名，逐组询问判据。
      const saved = { verdict: 'saved' } as const;
      const local = groups.filter(group => !group.some(id => used.has(id)));
      if (!local.length || groups.length === 1) return groups.map(() => saved);
      const rows = new Map<string[], RowResult>();
      const batches = requests.some(r => r.kind === 'look') ? local.map(g => [g]) : [local];
      for (const batch of batches) {
        const result = await gradePaper(run, rule, batch, joint, submitted, model, undefined, paper, work, oral);
        batch.forEach((group, i) => rows.set(group, result[i]));
      }
      return groups.map(group => rows.get(group) ?? saved);
    }
    const replies = await Promise.all(requests.map(async r => {
      if (r.kind === 'rows') {
        const lines = await transcript(zone, paper!, r.ids, model, look, hints).catch(() => undefined);
        // 漏行或多行时无法确定后面各行的归属，整批都不能凭猜测签收。
        r.ids.forEach((id, i) => {
          if (!lines || lines[i] === null) missing.add(id);
          else if (lines.length !== r.ids.length) misaligned.add(id);
        });
        return { lines };
      }
      const image = r.image === 'paper' ? paper!.image : await workImage(work!, cells.map(c => c.strokes));
      const reply = image && await look({ image, prompt: r.prompt, model, timeoutMs: 25000,
        params: { enable_thinking: false, temperature: 0 } }).catch(() => undefined);
      return reply?.ok && reply.text.length <= 32768 ? { ok: true, text: reply.text } : { ok: false };
    }));
    // 整卷识别失败不能替另一支转写背书。混排时仍允许已取得转写的那一组独立签收。
    if (replies.some(r => 'ok' in r && !r.ok))
      for (const id of present) if (!used.has(id)) missing.add(id);
    out = response.parse(run({ ...input, replies }));
    if (!isDeepStrictEqual(requests, out.requests)) return failed;
  }
  if (out.results.length !== groups.length) return failed;
  return groups.map((group, i) => {
    const parsed = result.safeParse(out.results[i]);
    if (!parsed.success || group.some(id => missing.has(id))) return unavailable;
    const { corrections, ...row } = parsed.data;
    if (row.verdict === 'unavailable' || (row.value || row.handwrittenUnit) && !row.unit ||
        row.value && row.verdict !== 'correct') return unavailable;
    if (row.verdict === 'correct' && group.some(id => misaligned.has(id))) return { verdict: 'unclear' };
    if (!corrections) return row;
    if (row.verdict === 'correct' || new Set(corrections).size !== corrections.length ||
        corrections.some(index => index >= group.length)) return unavailable;
    return { ...row, corrections: corrections.map(index => group[index]) };
  });
}
