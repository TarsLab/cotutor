/**
 * 家长端「看原文」的一轮全景:把一次运行拆成几站,一个接口给全。
 * 调试时要回答的不是「老师写了什么」,而是「这一层是谁吃掉的」——孩子没听到那句、页上没动,可能是老师没写、
 * 可能 kidSource 没挑中那一段、可能 parseBoard 没认出那个动作。
 * 每站的数据都从盘上现读现算,不进索引:原文在 .log,发出去的在 .run.json。
 * 「重解」= 拿当前解析器再跑一遍原文与索引里存的比 —— 索引是物化的,改完解析器老样本会不会变,只有这样才知道。
 */
import { readFile } from 'node:fs/promises';
import { annotateSource, type BoardWarning, type SourceRow } from '../../board/parse.ts';
import { conversationFiles } from '../../schema/index.ts';
import { kidSource, truncateReply } from '../../runtime/kid-view.ts';
import type { BoardSection } from '../../board/presentation.ts';
import { foldRuns, toolCalls, type ToolCall, type TranscriptRow } from '../../brain/transcript.ts';
import { parseLogLine, toolKind, type ToolKind } from '../../brain/index.ts';
import { resolvePolicy, type ConversationMessage } from '../../schema/index.ts';
import type { Workspace } from '../../schema/index.ts';
import { readErrLog, readIndex, readRunFile, readTranscript, type RunSources } from '../../runtime/journal/store.ts';
import { boardRings, readBoard } from '../../runtime/journal/board-log.ts';
import { formatEvent, parseEvents, timelineSpans, type TimelineSpan } from '../../runtime/journal/events.ts';
import { type RunEvent } from '../../schema/index.ts';

export interface RawStation {
  id: 'pack' | 'timeline' | 'source' | 'parse' | 'kid' | 'tools' | 'trace' | 'ledger';
  title: string;
  /** 体量那行小字 */
  note: string;
  state: 'ok' | 'warn' | 'none';
}

export interface DiffRow {
  s: '+' | '-' | '·';
  text: string;
}

export interface RawKidLine {
  text: string;
  /** 按 replyMaxChars 截掉的尾巴(孩子看不到、也不念);没截就是空串 */
  cut: string;
}

export interface RawView {
  tutor: string;
  date: string;
  job: string;
  thread: string | null;
  at: string;
  from: string;
  text: string;
  result: string;
  runtime: string | null;
  tokens: ConversationMessage['tokens'] | null;
  timing: ConversationMessage['timing'] | null;
  error: string | null;
  stations: RawStation[];
  /** 发出去的:上下文包 + 完整命令行(老 workspace 没落过就是 null) */
  pack: { prompt: string; boards?: string[]; argv: string[]; runtime: string; resume: boolean; session: string | null; agentBody: boolean; sources: RunSources | null } | null;
  /** 老师原文(= 解析器真正吃的那一份)+ 逐行注解 */
  source: { text: string; rows: SourceRow[]; warnings: BoardWarning[] };
  /** 顶层文本块里没进讲稿的那些(「我先看看账本」之类) */
  dropped: string[];
  /** 索引里存着的(当时那版解析器的结果) */
  stored: { section: BoardSection | null; warnings: string[]; kidText: string | null; parentText: string };
  /** 拿当前解析器重解一遍 + 与 stored 的差异 */
  fresh: { section: BoardSection; warnings: BoardWarning[]; diff: DiffRow[]; same: boolean };
  kid: { lines: RawKidLine[] };
  /** 转录(工具行、子代理),与家长视图同一套折叠 */
  trace: TranscriptRow[];
  /** 这轮用了哪些工具、读了什么(索引物化的;老轮次从 .log 现抽);kind 是工具的类别(src/brain/types.ts 的 toolKind,页面按它认「读了几个文件」,不比工具名) */
  tools: (ToolCall & { kind: ToolKind })[];
  /** 时间线:这轮的事件(<日期>.<job>.events.jsonl;更早的轮次没有 → 空)+ 甘特的段 + 控制台那种一行一条 */
  events: RunEvent[];
  /** from = 最早一条的 t(嘴这一道在老师进程起来之前,负的;没有就是 0);total = 最晚一条 */
  timeline: { rings: { at: number; label: string }[]; spans: TimelineSpan[]; lines: string[]; total: number; from: number };
  device: string | null;
  /** stderr 尾巴 */
  err: string;
  files: { log: string; run: string | null };
}


/** 讲稿逐条比:同序对齐,不同就一减一加。给「改完解析器,老样本会不会变」用 */
export function diffSections(stored: BoardSection | null, fresh: BoardSection): DiffRow[] {
  const rows: DiffRow[] = [];
  const la = stored?.lines ?? [];
  const lb = fresh.lines;
  for (let i = 0; i < Math.max(la.length, lb.length); i++) {
    const x = la[i];
    const y = lb[i];
    if (!x && y) rows.push({ s: '+', text: `讲稿 ${i + 1}　${y.text}` });
    else if (x && !y) rows.push({ s: '-', text: `讲稿 ${i + 1}　${x.text}` });
    else if (x && y && x.text !== y.text) {
      rows.push({ s: '-', text: `讲稿 ${i + 1}　${x.text}` });
      rows.push({ s: '+', text: `讲稿 ${i + 1}　${y.text}` });
    } else if (x) rows.push({ s: '·', text: `讲稿 ${i + 1}　${x.text}` });
  }
  return rows;
}

const secs = (ms?: number): string => (ms === undefined ? '' : ms < 10000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms / 1000)}s`);

export async function rawView(ws: Workspace, tutor: string, date: string, job: string): Promise<RawView | null> {
  const index = await readIndex(ws, tutor, date);
  const m = index.messages.find((x) => x.job === job);
  if (!m) return null;
  const files = conversationFiles(ws.dirs.conversations, tutor, date);
  const policy = resolvePolicy(ws.config, tutor);
  const transcript = await readTranscript(ws, tutor, date, job);
  const pack = await readRunFile(ws, tutor, date, job);
  const blocks = (transcript?.items ?? []).filter((i) => i.kind === 'text' && !i.sub).map((i) => i.text.trim());
  const src = (transcript ? kidSource(transcript) : null) ?? '';
  const dropped = blocks.filter((b) => b && !src.includes(b));
  const ann = annotateSource(src);
  const stored = m.section ?? null;
  // 索引里的讲稿已经按 replyMaxChars 截过,重解的还没有——比之前先截,免得每句都报「不同」
  const freshCut: BoardSection = { ...ann.section, lines: ann.section.lines.map((l) => ({ ...l, text: truncateReply(l.text, policy.replyMaxChars).text })) };
  const diff = diffSections(stored, freshCut);
  const same = diff.every((d) => d.s === '·');

  // 下发给孩子那一份:讲稿按 replyMaxChars 截
  // 发出去的是索引里那一份(这轮真下发的);被 replyMaxChars 截掉的尾巴拿没截过的原句比出来
  const lines: RawKidLine[] = [];
  for (const [i, l] of (stored?.lines ?? freshCut.lines).entries()) {
    const full = ann.section.lines[i]?.text ?? l.text;
    const head = l.text.replace(/…$/, '');
    lines.push({ text: l.text, cut: full.length > l.text.length && full.startsWith(head) ? full.slice(head.length) : '' });
  }

  const err = await readErrLog(ws, tutor, date, job);
  // 读了什么:索引里物化过的优先(和当时一致),没有(老轮次)就从 .log 现抽
  const tools = (m.tools ?? toolCalls(await readFile(files.log(job), 'utf8').catch(() => ''), parseLogLine)).map((t) => ({ ...t, kind: toolKind(t.name) }));
  const toolFiles = new Set(tools.filter((t) => t.kind === 'read' && t.arg).map((t) => t.arg)).size;
  const toolFailed = tools.filter((t) => t.ok === false).length;
  const events = parseEvents(await readFile(files.events(job), 'utf8').catch(() => ''));
  const rings = boardRings(await readBoard(ws, tutor, date, m.thread ?? job), job);
  const warnCount = ann.warnings.length + (m.warnings?.length ?? 0);
  // 实时的轮:松手(或发出)到嘴接住开始放、到第一句开始放(嘴这一道的事件)
  const rel = events.find((e) => e.lane === 'mouth' && e.kind === 'release');
  const caughtEv = events.find((e) => e.lane === 'mouth' && e.kind === 'catch');
  const read0 = events.find((e) => e.lane === 'mouth' && e.kind === 'read');
  const mouthNote = rel ? `${caughtEv ? ` · 松手到接住 ${secs(caughtEv.t - rel.t)}` : ''}${read0 ? ` · 松手到第一句 ${secs(read0.t - rel.t)}` : ''}` : '';
  const stations: RawStation[] = [
    { id: 'pack', title: '上下文包', note: pack ? `${pack.prompt.length} 字 · ${pack.resume ? 'resume' : '新开'}` : '这一轮没落(老 workspace)', state: pack ? 'ok' : 'none' },
    { id: 'timeline', title: '时间线', note: events.length ? `${events.length} 条事件${mouthNote}${m.timing?.firstReadyMs !== undefined ? ` · 首句就绪 ${secs(m.timing.firstReadyMs)}` : ''}${m.timing?.doneMs !== undefined ? ` · 老师写完 ${secs(m.timing.doneMs)}` : ''}` : '这轮没有事件(2026-09-13 之前的轮次)', state: events.length ? (events.some((e) => (e.lane === 'tts' && e.kind === 'failed') || (e.lane === 'main' && e.kind === 'exit' && !e.ok)) ? 'warn' : 'ok') : 'none' },
    { id: 'source', title: '老师原文', note: `${src ? src.split('\n').length : 0} 行 · 顶层 ${blocks.length} 段${dropped.length ? ` · 丢 ${dropped.length} 段` : ''}`, state: src ? 'ok' : 'none' },
    { id: 'parse', title: '解析结果', note: `${ann.section.lines.length} 句${warnCount ? ` · ${warnCount} 提醒` : ''}${same ? '' : ' · 与索引不同'}`, state: warnCount || !same ? 'warn' : 'ok' },
    { id: 'kid', title: '下发给孩子', note: `${lines.length} 句${lines.some((l) => l.cut) ? ` · 截了 ${lines.filter((l) => l.cut).length} 句` : ''}`, state: lines.length ? 'ok' : 'none' },
    { id: 'tools', title: '读了什么', note: tools.length ? `${tools.length} 次工具${toolFiles ? ` · 读了 ${toolFiles} 个文件` : ''}${toolFailed ? ` · ${toolFailed} 次失败` : ''}${tools.some((t) => t.sub) ? ' · 有子代理' : ''}` : '没用工具(只凭上下文包答的)', state: toolFailed ? 'warn' : tools.length ? 'ok' : 'none' },
    { id: 'trace', title: '转录与报错', note: `${transcript?.items.length ?? 0} 条${err ? ' · stderr 有东西' : ''}`, state: m.result === 'error' || err ? 'warn' : 'ok' },
  ];
  if (m.artifacts.length) stations.push({ id: 'ledger', title: '账本', note: `产物 ${m.artifacts.join('、')}`, state: 'ok' });

  return {
    tutor,
    date,
    job,
    thread: m.thread ?? null,
    at: m.at,
    from: m.from,
    text: m.text,
    result: m.result,
    runtime: m.runtime ?? null,
    tokens: m.tokens ?? null,
    timing: m.timing ?? null,
    error: m.error ?? null,
    stations,
    pack: pack ? { prompt: pack.prompt, boards: pack.boards, argv: pack.argv, runtime: pack.runtime, resume: pack.resume, session: pack.session, agentBody: pack.agentBody, sources: pack.sources ?? null } : null,
    source: { text: src, rows: ann.rows, warnings: ann.warnings },
    dropped,
    stored: { section: stored, warnings: m.warnings ?? [], kidText: m.kidText ?? null, parentText: m.parentText ?? '' },
    fresh: { section: ann.section, warnings: ann.warnings, diff, same },
    kid: { lines },
    trace: foldRuns(transcript?.items ?? []),
    tools,
    err: err.slice(-4000),
    events,
    timeline: { rings, spans: timelineSpans(events), lines: events.map(formatEvent), total: Math.max(1, ...events.map((e) => e.t)), from: Math.min(0, ...events.map((e) => e.t)) },
    device: m.device ?? null,
    files: { log: `${date}.${job}.log`, run: pack ? `${date}.${job}.run.json` : null },
  };
}

/** 「存成 fixture」:原文原样一份,文件名按 job;家长端下载,开发者放进 tests/fixtures/board/ */
export function fixtureOf(view: RawView): { name: string; text: string } {
  return { name: `${view.tutor}-${view.date}-${view.job}.md`, text: view.source.text.endsWith('\n') ? view.source.text : `${view.source.text}\n` };
}

