/** 孩子端的流式讲稿。工具调用前已经写出的讲稿段，和后续回复一起交付。 */
import { textsOf, type BrainEvent } from './types.ts';

const KEEP = /^\s*(?:```|~~~|## )/m;

export function createPartialReader() {
  const kept: string[] = [];
  let text = '';
  return {
    apply(e: BrainEvent): boolean {
      if (e.kind === 'start' && text) {
        if (KEEP.test(text)) kept.push(text.trim());
        text = '';
        return true;
      }
      if (e.kind === 'delta') {
        text += e.text;
        return true;
      }
      if (e.kind === 'assistant') {
        const complete = textsOf(e.parts).join('');
        if (complete && complete !== text) {
          text = complete;
          return true;
        }
      }
      return false;
    },
    text: () => [...kept, text].filter(Boolean).join('\n\n'),
  };
}
