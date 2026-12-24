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
    case 'cake': {
      const tool = practiceTool(script, 0);
      if (tool?.mode !== 'mark' || tool.subject !== 'sets' || tool.items.length > 7) return;
      // 只数在第一盘内单独点亮的那组小框。不能把同时亮起的几盘当作几颗草莓。
      const [l, t, r, b] = tool.items[0];
      const names = new Set(script.methods[0].steps.flatMap(s => s.light ?? []));
      const targets = [...names].map(name => script.targets?.[name]).filter(boxes => boxes?.length &&
        boxes.every(([x, y, right, bottom]) => x > l && y > t && right < r && bottom < b));
      const { slices = 6, ...paper } = a;
      const fruit = targets[0];
      if (targets.length !== 1 || !fruit || fruit.length >= slices ||
          new Set(fruit.map(box => box.join())).size !== fruit.length) return;
      return { ...paper, diagram: { groups: tool.items.length, berries: fruit.length, slices } };
    }
    default: return a;
  }
}
