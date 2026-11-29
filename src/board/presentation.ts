/**
 * 孩子端老师页的纯逻辑:讲稿一句的清洗、按轮取讲稿与动作、输入条的状态。
 * 这份文件两处共用:服务端(解析器、测试)与孩子端页面——kid-page.ts 把它剥掉类型内联进 <script>,
 * 所以**不能有运行时 import、不能碰 DOM、不能用 enum / namespace**(Node 的 stripTypeScriptTypes 只剥类型)。
 * 老师对页做什么是讲稿里的动作(src/board/acts.ts),不在这里。
 */

// 讲稿的数据类型(进索引、下发孩子端的那份契约)在 src/schema/board.ts;这里只 import type(剥类型时一起没了,内联照样成立)
import type { BoardCard, Device, BoardLine, BoardSection } from '../schema/board.ts';
export type { BoardCard, Device, BoardLine, BoardSection };

/** 去掉讲稿一句里的方括号(念的时候不念括号) */
export function plainLine(line: string): string {
  return line.replace(/\[([^\[\]]+)\]/g, '$1');
}

/** 端:宽 ≥ 900 且横 → 平板横屏;短边 ≥ 600 → 平板竖屏;其余手机 */
export function deviceFor(width: number, height: number): Device {
  if (width >= 900 && width > height) return 'tablet-landscape';
  if (Math.min(width, height) >= 600) return 'tablet-portrait';
  return 'phone';
}

// ---- 拼音 ----

const TONE_MARKS: Record<string, string> = { a: 'āáǎà', e: 'ēéěè', i: 'īíǐì', o: 'ōóǒò', u: 'ūúǔù', ü: 'ǖǘǚǜ' };

/** shi4 → shì:调号标在 a / e 上,ou 标在 o 上,否则标在最后一个元音上;5 是轻声不标;认不出的原样 */
export function toneMark(syl: string): string {
  const m = /^([a-zü]+)([1-5])$/.exec(syl.toLowerCase().replace(/v/g, 'ü'));
  if (!m) return syl;
  const [, base, t] = m;
  if (t === '5') return base;
  let at = base.search(/[ae]/);
  if (at < 0) at = base.includes('ou') ? base.indexOf('o') : Math.max(...Array.from(base).map((c, i) => (TONE_MARKS[c] ? i : -1)));
  if (at < 0) return base;
  return base.slice(0, at) + TONE_MARKS[base[at]][Number(t) - 1] + base.slice(at + 1);
}

export function isQuestion(text: string): boolean {
  const t = text.trim();
  return t.endsWith('?') || t.endsWith('？');
}

/** 孩子端一条带的小课堂:画的几处(时刻、几笔、截图;录像照它画);家长端的画多一段老师拿到的话(text);again = 再看一遍又画的那条 */
export interface KidLecture {
  bundle: string;
  title: string;
  again?: true;
  video?: true;
  marks?: { atMs: number; svgMs: number; strokes: [number, number][][]; text?: string; image?: string }[];
}

/** 按轮交付课页动作需要的孩子端消息字段。 */
export interface BoardMessage {
  job: string;
  pending: boolean;
  section?: BoardSection | null;
}

export interface BoardEntry extends BoardSection {
  job: string;
}

/** 有句子或动作的轮才上课页。流式讲稿只增不改，完成后换成定稿。 */
export function sectionsFromMessages(messages: readonly BoardMessage[]): BoardEntry[] {
  const out: BoardEntry[] = [];
  for (const { job, pending, section } of messages) {
    if (!section || (!section.lines.length && !section.acts?.length) || (pending && !section.partial)) continue;
    out.push({ job, lines: section.lines, ...(section.acts ? { acts: section.acts } : {}), ...(pending ? { partial: true } : {}) });
  }
  return out;
}

export type BarMode = 'idle' | 'typing' | 'holding';
export type BarEvent = 'tap' | 'holdStart' | 'holdEnd' | 'holdCancel' | 'sent' | 'blur';

/** 输入条中间那段:点 → 打字;按住 → 说话;松手 / 上滑取消 / 发出 / 失焦 → 回到闲置 */
export function barNext(mode: BarMode, ev: BarEvent): BarMode {
  switch (ev) {
    case 'holdStart':
      return 'holding';
    case 'holdEnd':
    case 'holdCancel':
      return mode === 'holding' ? 'idle' : mode;
    case 'tap':
      return mode === 'idle' ? 'typing' : mode;
    case 'sent':
    case 'blur':
      return 'idle';
    default:
      return mode;
  }
}

/** 一句念多久(毫秒):按字数估(录像) */
export function lineDurationMs(text: string): number {
  return Math.max(1200, Array.from(plainLine(text)).length * 260);
}
