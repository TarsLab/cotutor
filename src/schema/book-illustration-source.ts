/**
 * 制稿和批改从同一份原图教具取数量。公开索引只保存重画起手图需要的尺寸，
 * 题稿不用另抄一份组数，示范里写出的得数也不能拿来推算题面。
 */
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { practiceTool } from './book-math.ts';

export function publicActivity(a: GuideActivity, script: BookExplanation) {
  if (a.layout !== 'illustration') return a;
  switch (a.task) {
    case 'keys': {
      const tool = practiceTool(script, 0);
      if (tool?.mode !== 'mark' || tool.subject !== 'keys' || tool.items.length > 9) return;
      return { ...a, diagram: { octaves: tool.items.length } };
    }
    default: return a;
  }
}
