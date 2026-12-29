/**
 * 混排卷与通用答卷用同一套按需加载。只缓存控件模块，原笔和手势留给当次打开的答卷。
 * 等齐所需模块才挂载，加载失败可重开再试。整册排版探针不传小问，预取全部入口。
 */
import type { MathPart } from '../../schema/book-math-part.ts';
import type { Answer } from '../../schema/book-answer.ts';
import type { BookInk } from '../../schema/index.ts';
import type { Row } from './math-paper/types.ts';

export const answerViews = (part: MathPart) => part.answer?.views.map(v => v.kind) ?? [];

// 跟学教具可以没有试做。答卷上的独立控件、选项和键盘仍要避开页边的浮动按钮。
export function controlSideRoom({ answer, tool, instrument, blanks }: MathPart) {
  return !!answer || tool.kind === 'instrument' || !!instrument?.modes.some(m => m === 'paper') ||
    blanks.some(b => b.kind === 'choice' || b.kind === 'decimalKeys' || b.kind === 'letterKeys');
}

// 控件仅收到本格公开声明和原笔。保存中间状态与判断是否交卷分开。
export interface AnswerProps {
  id: string;
  slot: Answer['slots'][0];
  view: Answer['views'][0];
  ink: BookInk['ink'];
  disabled: boolean;
  edit?(): void;
  change(ink: BookInk['ink']): void;
}
// 共用一张数位表的槽按整行显示，普通手写和选项可以继续交还给宿主。交卷仍逐格判断。
export type AnswerRow = Pick<Row, 'input' | 'part' | 'group' | 'ids'>;
export type AnswerControl = {
  complete: (ink: BookInk['ink'], slot: AnswerProps['slot']) => boolean;
} & ({ Control: (props: AnswerProps) => React.ReactNode } | {
  before(row: AnswerRow): React.ReactNode;
  fields(row: AnswerRow): React.ReactNode;
});

export function paperFeatures<K extends string, T>(modules: Record<K, () => Promise<T>>, names: (part: MathPart) => K[]) {
  const loaded = new Map<K, T>();
  function ready(parts: MathPart[]) {
    return parts.every(p => names(p).every(name => loaded.has(name)));
  }
  async function preload(parts?: MathPart[]) {
    const keys = parts ? new Set(parts.flatMap(names)) : Object.keys(modules) as K[];
    await Promise.all([...keys].filter(key => !loaded.has(key)).map(async key => {
      loaded.set(key, await modules[key]());
    }));
  }
  return { ready, preload, loaded };
}
