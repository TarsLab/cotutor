/**
 * 答卷和示范草稿都须按原来的输入验帧。只把无交互的打开或回显交给队列补开，
 * 任何有事件的调用都不能自动重做。
 */
import { validateSheetFrame, type SheetInput, type SheetFrame } from '../../schema/book-sheet-frame.ts';
import { paperSession } from './book-paper-workers.ts';

export function sheetSession(source: string, signal: AbortSignal) {
  const run = paperSession<SheetInput, SheetFrame>(source, signal, validateSheetFrame, 524288);
  return (input: SheetInput, done: (frame?: SheetFrame, invalid?: boolean) => void) => run(input, !input.event, done);
}
