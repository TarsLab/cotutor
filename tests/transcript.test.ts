/** 脑事件转成家长流水与工具清单。覆盖中断、工具结果配对、用量和连续工具折叠。 */
import { type TranscriptItem, foldRuns, parseTranscript, toolCalls } from '../src/brain/transcript.ts';
import { toolKind, type BrainEvent } from '../src/brain/types.ts';
import { check, done } from './_check.ts';

const events: BrainEvent[] = [
  { kind: 'session', id: 'first' }, { kind: 'thinking' },
  { kind: 'assistant', parts: [
    { type: 'text', text: '先看档案。' },
    { type: 'tool', tool: { id: 'a', name: 'read_file', input: { file_path: 'profile.md' } } },
    { type: 'tool', tool: { id: 'b', name: 'grep_search', input: { pattern: '借位', path: '日记' } } },
  ] },
  { kind: 'results', results: [{ id: 'b', text: '未找到', ok: false }, { id: 'a', text: '档案', ok: true }] },
  { kind: 'assistant', parts: [{ type: 'tool', tool: { id: 'c', name: 'glob', input: { pattern: '*.md' } } }] },
];
const log = events.map((e) => JSON.stringify(e)).join('\n');
const live = parseTranscript(log + '\n{"kind":');
check('半行不影响已写出的记录', live.sessionId === 'first' && live.final === null && live.items.length === 5);
const final = { ok: true, text: '可以借一位。', reason: null, numTurns: 2, inTokens: 120, outTokens: 7, cachedTokens: 30 };
const full = parseTranscript(log + '\n' + JSON.stringify({ kind: 'result', final }));
check('收尾保留最终正文与整轮用量', full.final?.text === final.text && full.final.cachedTokens === 30 && full.items.at(-1)?.text === '本轮结束 · 2 轮 · 120 入 / 7 出 token');
check('家长能看老师原话与工具报错', full.items.map((i) => i.kind).join() === 'text,tool,tool,tool-error,tool,done' && full.items[3].text === '未找到');
const calls = toolCalls(log);
check('按 id 配对，保留调用顺序与未完成的调用', calls.length === 3 && calls[0].arg === 'profile.md' && calls[0].ok && calls[0].chars === 2 && calls[1].arg === '借位 in 日记' && calls[1].ok === false && calls[2].ok === null);
check('读文件和搜索的分类', toolKind('read_file') === 'read' && toolKind('grep_search') === 'search' && toolKind('glob') === 'search' && toolKind('unknown') === 'other');
{
  const T = (k: TranscriptItem['kind'], t = k): TranscriptItem => ({ kind: k, text: t });
  const kinds = (rows: ReturnType<typeof foldRuns>): string => rows.map((r) => (r.kind === 'fold' ? `fold${r.tools.length}` : r.kind)).join(',');
  check('短段不折', kinds(foldRuns([T('text'), T('tool'), T('tool'), T('text')])) === 'text,tool,tool,text');
  check('中间长段整段折', kinds(foldRuns([T('text'), T('tool'), T('tool'), T('tool'), T('tool'), T('text')])) === 'text,fold4,text');
  check('末尾留 2 条直播', kinds(foldRuns([T('text'), T('tool'), T('tool'), T('tool'), T('tool'), T('tool')])) === 'text,fold3,tool,tool');
  check('报错行永不折', kinds(foldRuns([T('tool'), T('tool'), T('tool'), T('tool-error'), T('tool'), T('done')])) === 'fold3,tool-error,tool,done');
}
done();
