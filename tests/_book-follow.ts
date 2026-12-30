/** 整册播放与制稿回归共用同一份入口表。仅补足主讲触点，跟学与编排均取自样包。 */
import type { BookExplanation } from '../src/schema/book-explanation.ts';
import { PAGE_STARTS, guides } from './_book-current.ts';

export function example(id: string): BookExplanation {
  const starts = PAGE_STARTS[id], follow = structuredClone(guides[id]);
  const steps = Array.from({ length: starts.at(-1)! + 1 }, (_, i) => ({
    say: '看看图。', hit: follow.entries[starts.indexOf(i)]?.hit,
  }));
  return { methods: [{ id: '原图', name: '看原图', steps }], follow };
}
