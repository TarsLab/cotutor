/**
 * 一轮的转录(.log,一行一个 JSON)→ 家长视图条目 + 最终文本。
 * 收尾的最终正文单独取出作 final,孩子视图只看它。
 */
import { logEvents } from './log.ts';
import type { BrainFinal } from './types.ts';
import { tokenText } from '../shared/tokens.ts';

export interface TranscriptItem {
  /** text 说话 / tool 用工具 / tool-error 工具报错 / done 收尾 */
  kind: 'text' | 'tool' | 'tool-error' | 'done';
  text: string;
}

export type TranscriptRow = TranscriptItem | { kind: 'fold'; tools: TranscriptItem[] };

/** 收尾:result 的最终正文、成没成、费用或 token(见 ./types.ts 的 BrainFinal) */
export type TranscriptFinal = BrainFinal;

export interface Transcript {
  sessionId: string | null;
  items: TranscriptItem[];
  /** 收尾;还在跑就是 null */
  final: TranscriptFinal | null;
}

const FOLD_AT = 3;

/**
 * 展示前折叠:连续 ≥3 条工具行收成一组;报错行永不折;末尾还在长的段留最后 2 条直播。
 */
export function foldRuns(items: TranscriptItem[]): TranscriptRow[] {
  const rows: TranscriptRow[] = [];
  let i = 0;
  while (i < items.length) {
    if (items[i].kind !== 'tool') {
      rows.push(items[i]);
      i++;
      continue;
    }
    let j = i;
    while (j < items.length && items[j].kind === 'tool') j++;
    const run = items.slice(i, j);
    const keep = j === items.length ? Math.min(2, run.length) : 0;
    const folded = run.slice(0, run.length - keep);
    if (folded.length >= FOLD_AT) {
      rows.push({ kind: 'fold', tools: folded });
      rows.push(...run.slice(run.length - keep));
    } else rows.push(...run);
    i = j;
  }
  return rows;
}

const clip = (s: string, n: number): string => (s.length > n ? `${s.slice(0, n)}…` : s);
/** 路径截头留尾:要紧的是文件名(作业照片的绝对路径在 workspace 深的机器上会超长) */
const clipPath = (s: string, n: number): string => (s.length > n ? `…${s.slice(-n)}` : s);

export function toolSummary(name: string, input: Record<string, unknown> | undefined): string {
  for (const k of ['file_path', 'pattern', 'word']) {
    const v = input?.[k];
    if (typeof v === 'string' && v.trim()) return `${name} · ${k === 'file_path' ? clipPath(v.trim(), 120) : clip(v.trim(), 120)}`;
  }
  return name;
}

/**
 * 一轮里模型用了哪些工具、读了什么(2026-09-15,记录层):从 .log 把工具调用与结果按 id 配对,
 * 一条 = 工具名、最要紧的那个参数(路径 / 命令 / 模式)、成没成、结果多少字。events.jsonl 的工具事件只有一个 120 字的显示串;
 * 这份物化进索引消息的 tools,回答「老师为什么没看见档案那一行」「这轮读了几个文件」。
 */
export interface ToolCall {
  name: string;
  /** 最要紧的参数:文件路径、搜索词与目录;没有就空串 */
  arg: string;
  /** true 成功 / false 报错 / null 没等到结果(被杀、还在跑) */
  ok: boolean | null;
  /** 结果文本的字数 */
  chars: number;
}

const ARG_KEYS = ['file_path', 'pattern', 'path', 'word'] as const;

export function toolArg(input: Record<string, unknown> | undefined): string {
  if (!input) return '';
  if (typeof input.pattern === 'string' && typeof input.path === 'string') return clip(`${input.pattern} in ${input.path}`, 300);
  for (const k of ARG_KEYS) {
    const v = input[k];
    if (typeof v === 'string' && v.trim()) return clip(v.trim(), 300);
  }
  return '';
}

export function toolCalls(text: string): ToolCall[] {
  const calls: ToolCall[] = [];
  const byId = new Map<string, ToolCall>();
  for (const e of logEvents(text)) {
    if (e.kind === 'assistant') {
      for (const p of e.parts) {
        if (p.type !== 'tool') continue;
        const c: ToolCall = { name: p.tool.name, arg: toolArg(p.tool.input), ok: null, chars: 0 };
        calls.push(c);
        if (p.tool.id) byId.set(p.tool.id, c);
      }
    } else if (e.kind === 'results') {
      for (const r of e.results) {
        const c = byId.get(r.id);
        if (!c) continue;
        c.ok = r.ok;
        c.chars = r.text.length;
      }
    }
  }
  return calls;
}

export function parseTranscript(text: string): Transcript {
  let sessionId: string | null = null;
  const items: TranscriptItem[] = [];
  let final: TranscriptFinal | null = null;
  for (const e of logEvents(text)) {
    if (e.kind === 'session') {
      if (!sessionId) sessionId = e.id;
    } else if (e.kind === 'assistant') {
      for (const p of e.parts) {
        if (p.type === 'text' && p.text.trim()) items.push({ kind: 'text', text: p.text.trim() });
        else if (p.type === 'tool') items.push({ kind: 'tool', text: toolSummary(p.tool.name, p.tool.input) });
      }
    } else if (e.kind === 'results') {
      for (const r of e.results) if (!r.ok) items.push({ kind: 'tool-error', text: clip(r.text.trim(), 300) });
    } else if (e.kind === 'result') {
      const f = e.final;
      if (f.text && !items.some((i) => i.kind === 'text')) items.push({ kind: 'text', text: f.text });
      const cost = f.inTokens !== undefined ? ` · ${tokenText({ in: f.inTokens, out: f.outTokens ?? 0 })}` : '';
      const turns = f.numTurns !== undefined ? ` · ${f.numTurns} 轮` : '';
      items.push({ kind: 'done', text: f.ok ? `本轮结束${turns}${cost}` : `本轮出错(${f.reason})${turns}${cost}` });
      final = f;
    }
  }
  return { sessionId, items, final };
}
