/** 一轮的 .log 一行一个脑事件。转录和工具清单都从这里读。 */
import type { BrainEvent } from './types.ts';

export function* logEvents(text: string): Generator<BrainEvent> {
  for (const line of text.split('\n')) {
    try {
      if (!line.trim()) continue;
      const event = JSON.parse(line);
      if (typeof event?.kind === 'string') yield event;
    } catch {
      // 写到半截的一行没有完整事件。
    }
  }
}
