/**
 * 脑的统一事件与工具:API 脑(./api.ts)写进 .log、孩子端的流式讲稿、家长端看原文、转录都只认这些。
 */

/** 家长端按 API 工具的用途统计读了哪些文件。 */
export type ToolKind = 'read' | 'search' | 'other';
export function toolKind(name: string): ToolKind {
  if (name === 'read_file') return 'read';
  return name === 'glob' || name === 'grep_search' || name === 'lookup_textbook' ? 'search' : 'other';
}

/**
 * 这轮带不带工具(政策 tools 与消息种类定):off 一个不带;read 只读(看照片、读 vault、查教材);
 * on 与 read 一样只读,不提供 shell 与写入工具
 */
export type ToolSet = 'off' | 'read' | 'on';

export interface ToolUse {
  /** 和工具结果配对用 */
  id?: string;
  name: string;
  input?: Record<string, unknown>;
}

export interface ToolResult {
  id: string;
  ok: boolean;
  /** 结果的文字(图片等非文字块不算) */
  text: string;
}

/** 一条整的回复里的一段:正文或一次工具调用 */
export type AssistantPart = { type: 'text'; text: string } | { type: 'tool'; tool: ToolUse };

/** 一条回复的正文段 / 工具调用 */
export const textsOf = (parts: readonly AssistantPart[]): string[] => parts.flatMap((p) => (p.type === 'text' ? [p.text] : []));
export const toolsOf = (parts: readonly AssistantPart[]): ToolUse[] => parts.flatMap((p) => (p.type === 'tool' ? [p.tool] : []));

/** 一轮的收尾 */
export interface BrainFinal {
  ok: boolean;
  /** 最终正文(孩子视图只看它);没有就是 null */
  text: string | null;
  /** 不 ok 时的原因 */
  reason: string | null;
  numTurns?: number;
  /** 这一轮的 token:输入(含缓存读、缓存写)与输出;记账按它(报的钱数不认,src/shared/tokens.ts)。 */
  inTokens?: number;
  outTokens?: number;
  /** 输入里命中缓存的那部分 */
  cachedTokens?: number;
  /** 这一轮最后一次请求的输入 = 这一轮结束时上下文多大(API 运行时报;过 32k 整段压缩看它) */
  contextTokens?: number;
}

/**
 * 统一事件:每行记录一条。
 * - session:这行带着会话 id(取第一次见到的)
 * - init:进程起来报的工具表(用来核对「不带工具」真的一个没有)
 * - start:开始新的一条回复(增量模式)
 * - delta:回复正文的一小段(增量模式)
 * - thinking:模型在想(增量模式,只说明模型开始回了)
 * - assistant:一条整的回复:正文段与工具调用,按原来的先后
 * - results:工具结果
 * - result:一轮收尾
 */
export type BrainEvent =
  | { kind: 'session'; id: string }
  | { kind: 'init'; tools: string[] }
  | { kind: 'start' }
  | { kind: 'delta'; text: string }
  | { kind: 'thinking' }
  | { kind: 'assistant'; parts: AssistantPart[] }
  | { kind: 'results'; results: ToolResult[] }
  | { kind: 'result'; final: BrainFinal };
