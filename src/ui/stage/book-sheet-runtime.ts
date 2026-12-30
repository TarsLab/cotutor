/**
 * 答卷和示范草稿都须按原来的输入验帧。只把无交互的打开或回显交给队列补开，
 * 任何有事件的调用都不能自动重做。
 */
import { prepareSheetFrame, type SheetInput } from '../../schema/book-sheet-frame.ts';
import { paperSession } from './book-paper-workers.ts';

type Prepared = ReturnType<typeof prepareSheetFrame>;

export function sheetSession(source: string, signal: AbortSignal, prefix: string) {
  const run = paperSession<SheetInput, Prepared>(source, signal,
    (raw, input) => prepareSheetFrame(raw, input, prefix), 524288);
  return (input: SheetInput, done: (result?: Prepared, invalid?: boolean) => void) => run(input, !input.event, done);
}
