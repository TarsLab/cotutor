/**
 * 家庭服务核对随书答卷。判据拿到本问本次提交的原笔、转写和备课列，
 * 只可返回核对状态和本批次内的位置。凭据、订正、勋章和落盘仍由交卷流程决定。
 * 每次创建空白 QuickJS 上下文，既不把脚本交给 Node 执行，也不向脚本绑定宿主函数。
 */
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash } from 'node:crypto';
import type { QuickJSWASMModule } from 'quickjs-emscripten-core';
import { activeZoneDir, guideObjectsDir, installedZonesDir } from '../../memory/textbook-disk.ts';
import { readSheetJudges } from '../../memory/textbook-guide-programs.ts';
import type { MathLessonPlan } from '../../schema/book-activity.ts';
import type { BookInk } from '../../schema/lesson.ts';
import type { SquareRule } from './book-grade-rules.ts';
import { sheetRecord } from '../../schema/book-sheet-record.ts';
import { mathSlot } from './book-lesson-slot.ts';

// 制稿工具在自己的临时家庭按请求绑定待审脚本。网页参数、题稿和安装包都没有打开此入口的能力。
type Preview = { root: string; read(source: string, id: string, digest: string): string | undefined };
const preview = new AsyncLocalStorage<Preview>();
export function withSheetPreview<T>(root: string, read: Preview['read'], run: () => T): T {
  return preview.run({ root, read }, run);
}

async function openEngine() {
  const [{ newQuickJSWASMModuleFromVariant }, { default: variant }] = await Promise.all([
    import('quickjs-emscripten-core'), import('@jitl/quickjs-singlefile-cjs-release-sync'),
  ]);
  return newQuickJSWASMModuleFromVariant(variant);
}
let engine: Promise<QuickJSWASMModule> | undefined;
type Verdict = { verdict: 'correct' | 'unclear' | 'retry' | 'unavailable'; corrections?: string[] };
type Ink = BookInk['ink'];
type Submission = { index: number; keys: string[]; ink: Ink; read?: string };
type Input = { v: 1; params: Record<string, unknown>; criteria?: Record<string, unknown>; cells: Submission[] };
const unavailable = { verdict: 'unavailable' } as const;

type Case = { input: Input; group: string[] };

function verdictFor(out: unknown, group: string[]): Verdict {
  if (!out || typeof out !== 'object' || Object.keys(out).some(k => k !== 'verdict' && k !== 'corrections')) return unavailable;
  const { verdict, corrections } = out as Record<string, unknown>;
  if (verdict === 'correct' && corrections === undefined) return { verdict };
  if (verdict !== 'retry' && verdict !== 'unclear') return unavailable;
  if (corrections === undefined) return { verdict, corrections: group };
  if (!Array.isArray(corrections) || !corrections.length || new Set(corrections).size !== corrections.length ||
      corrections.some(i => !Number.isInteger(i) || i < 0 || i >= group.length)) return unavailable;
  return { verdict, corrections: corrections.map(i => group[i]) };
}

// 同一小问的独立格在同一个新上下文中分次调用。长竖式只解析一次源码，
// 不把其他小问或上次提交放入上下文。每次返回的位置仅能指向这一组。
export function runSheetChecks(module: QuickJSWASMModule, source: string, cases: Case[]): Verdict[] {
  const failed = cases.map(() => unavailable);
  if (!cases.length || cases.some(c => !c.group.length || c.group.length !== c.input.cells.length)) return failed;
  const out = evaluate(module, source, cases.map(c => c.input), 1024 * cases.length + 2);
  return out ? cases.map(({ group }, i) => verdictFor(out[i], group)) : failed;
}

function evaluate(module: QuickJSWASMModule, source: string, inputs: unknown[], limit: number): unknown[] | undefined {
  const data = JSON.stringify(inputs);
  if (data.length > 1048576 || !source.length || source.length > 131072) return;
  const ctx = module.newContext();
  try {
    ctx.runtime.setMemoryLimit(12 * 1024 * 1024);
    ctx.runtime.setMaxStackSize(512 * 1024);
    // 计入实际占用的线程时间，避免后台调度和同时开书把正常答卷判成超时。
    // 另保留单问墙钟上限。没有独立线程计时器的 Node 仍按墙钟计时。
    const began = process.threadCpuUsage?.();
    const until = performance.now() + (began ? 500 : 100);
    ctx.runtime.setInterruptHandler(() => {
      if (performance.now() > until) return true;
      if (!began) return false;
      const { user, system } = process.threadCpuUsage(began);
      return user + system > 100000;
    });
    const code = 'delete globalThis.Date; delete Math.random; JSON.stringify(JSON.parse(' +
      JSON.stringify(data) + ').map(input => (\n' + source + '\n)(input)))';
    const result = ctx.evalCode(code, 'judge.js', { type: 'global', strict: true });
    if (result.error) { result.error.dispose(); return; }
    const raw = result.value.consume(v => ctx.typeof(v) === 'string' ? ctx.getString(v) : '');
    if (!raw || raw.length > limit) return;
    const out = JSON.parse(raw);
    if (Array.isArray(out) && out.length === inputs.length) return out;
  } catch { return; }
  finally { ctx.dispose(); }
}

// 每次调用都新建上下文。两轮之间只保留宿主验证过的请求、原笔和转写。
export async function paperJudge(root: string, source: string, page: number, rule: SquareRule) {
  const q = rule.sheetZone, ref = q?.teacher?.grading;
  if (!q || !ref || !q.teacher?.paper) return;
  const local = preview.getStore();
  let script: string | undefined;
  if (local && local.root === root) {
    script = local.read(source, ref.id, ref.sha256);
    if (!script || Buffer.byteLength(script) !== ref.bytes ||
        createHash('sha256').update(script).digest('hex') !== ref.sha256) return;
  } else {
    const dir = await activeZoneDir(installedZonesDir(root, source));
    script = (await readSheetJudges(guideObjectsDir(root, source), dir, source, page, q, [0])).get(0);
  }
  if (!script) return;
  const module = await (engine ??= openEngine());
  return (input: unknown) => evaluate(module, script, [input], 65536)?.[0];
}

export async function sheetGrader(root: string, source: string, plan: MathLessonPlan, rule: SquareRule,
  submissions: Map<string, Ink>) {
  const starts = new Map(plan.parts.map((p, i) => [p, plan.starts[i]]));
  const selected = new Set<number>();
  for (const id of submissions.keys()) {
    const part = mathSlot(plan, id)?.part;
    if (part) selected.add(starts.get(part)!);
  }
  if (!selected.size || !rule.sheetZone) return;
  const local = preview.getStore();
  let scripts: Map<number, string>;
  if (local && local.root === root) {
    const a = rule.sheetZone.teacher?.activity;
    if (a?.layout !== 'mathLesson' || !a.judges) return;
    scripts = new Map();
    for (const start of selected) {
      const ref = a.judges[plan.starts.indexOf(start)];
      if (!ref) return;
      const script = local.read(source, ref.id, ref.sha256);
      if (!script || Buffer.byteLength(script) !== ref.bytes ||
          createHash('sha256').update(script).digest('hex') !== ref.sha256) return;
      scripts.set(start, script);
    }
  } else {
    const dir = await activeZoneDir(installedZonesDir(root, source));
    scripts = await readSheetJudges(guideObjectsDir(root, source), dir, source, plan.page, rule.sheetZone, [...selected]);
  }
  const module = await (engine ??= openEngine());
  return (groups: string[][], readings: Map<string, string | null>) => {
    const results = new Map<string, Verdict>(), batches = new Map<number, Case[]>();
    const activity = rule.sheetZone?.teacher?.activity;
    for (const group of groups) {
      const part = mathSlot(plan, group[0])?.part;
      if (!part || group.length !== (part.sheet.joint ? part.blanks.length : 1)) continue;
      const start = starts.get(part)!;
      if (!scripts.has(start)) continue;
      const cells: Submission[] = [];
      for (const [i, id] of group.entries()) {
        const field = mathSlot(plan, id), ink = submissions.get(id), keys = rule.answers.get(id);
        const read = readings.get(id);
        if (read === null || !ink || !field || field.part !== part || !keys || part.sheet.joint && field.column !== i) break;
        const b = field.blank;
        if (b.kind === 'record' ? !sheetRecord(b, ink)?.complete : !read || read === '?') {
          results.set(group[0], { verdict: 'unclear', corrections: [id] });
          break;
        }
        cells.push({ index: field.column, ink, keys: JSON.parse(keys), ...(b.kind !== 'record' && { read }) });
      }
      if (cells.length !== group.length) continue;
      const criteria = activity?.layout === 'mathLesson' ? activity.judges?.[plan.parts.indexOf(part)]?.criteria : undefined;
      const batch = batches.get(start) ?? [];
      batch.push({ group, input: { v: 1, params: part.sheet.params, criteria, cells } });
      batches.set(start, batch);
    }
    const began = process.threadCpuUsage?.();
    const until = performance.now() + (began ? 3000 : 1200);
    for (const [start, batch] of batches) {
      if (performance.now() > until) break;
      if (began) {
        const { user, system } = process.threadCpuUsage(began);
        if (user + system > 1200000) break;
      }
      const answers = runSheetChecks(module, scripts.get(start)!, batch);
      batch.forEach(({ group }, i) => results.set(group[0], answers[i]));
    }
    return results;
  };
}
