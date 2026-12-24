/**
 * 制稿和批改从同一份原图教具取数量。公开索引只保存重画起手图需要的尺寸，
 * 题稿不用另抄一份组数，示范里写出的得数也不能拿来推算题面。
 */
import type { GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { readGridSeries } from './book-grid-series.ts';
import { publicStudy, publicConnection } from './book-study-source.ts';
import { publicDistance } from './book-distance-source.ts';
import { publicCampus } from './book-campus-source.ts';
import { publicSorting } from './book-sorting-source.ts';
import { publicSharing } from './book-sharing-source.ts';
import { publicTimes } from './book-times-source.ts';
import { publicPractice } from './book-practice-source.ts';
import { publicRelation, publicWord } from './book-relation-demos.ts';
import { publicReview } from './book-review-source.ts';
import { checkTrackDemos } from './book-exercise-material.ts';
import { publicReasoning } from './book-reasoning.ts';
import { practiceTool } from './book-math.ts';

export function publicActivity(a: GuideActivity, script: BookExplanation) {
  if (a.layout === 'study') return publicStudy(a, script);
  if (a.layout === 'connections') return publicConnection(a, script);
  if (a.layout === 'lengthLesson') return publicDistance(a, script);
  if (a.layout === 'campus') return publicCampus(a, script);
  if (a.layout === 'sorting') return publicSorting(a, script);
  if (a.layout === 'sharingLesson') return publicSharing(a, script);
  if (a.layout === 'timesLesson') return publicTimes(a, script);
  if (a.layout === 'practice') return publicPractice(a, script);
  if (a.layout === 'word') return publicWord(a, script);
  if (a.layout === 'relations') return publicRelation(a, script);
  if (a.layout === 'review') return publicReview(a, script);
  if (a.layout === 'tracks') return a.material && checkTrackDemos(a.material, script) ? { ...a, material: a.material } : undefined;
  if (a.layout === 'reasoning') return publicReasoning(a, script);
  if (a.layout === 'array' || a.layout === 'meaning' || a.layout === 'multiples') {
    if (a.layout === 'multiples' && a.motif === 'recall') return a.picture ? undefined : a;
    if (!a.picture || a.picture[1] >= a.picture[3] || a.picture[2] >= a.picture[4]) return;
    if (a.layout === 'meaning') return a.rows && a.cols ? { ...a, rows: a.rows, cols: a.cols, picture: a.picture } : undefined;
    if (a.layout === 'array') return { ...a, picture: a.picture };
    return a;
  }
  if (a.layout === 'machine') return a.machines && { ...a, machines: a.machines };
  if (a.layout === 'missing') return a.equations && { ...a, equations: a.equations };
  if (a.layout === 'game') return a.examples && { ...a, examples: a.examples };
  if (a.layout !== 'illustration') return a;
  switch (a.task) {
    case 'keys': {
      const tool = practiceTool(script, 0);
      if (tool?.mode !== 'mark' || tool.subject !== 'keys' || tool.items.length > 9) return;
      return { ...a, diagram: { octaves: tool.items.length } };
    }
    case 'grid': {
      const steps = script.methods[0].steps;
      const starts = steps.flatMap((step, i) => !i || step.hit ? [i] : []);
      const diagram = readGridSeries(starts.map(i => practiceTool(script, i)));
      const cue = steps[starts[2]]?.grid, cut = cue && script.grids?.[cue.id]?.cut;
      // 同样的轮廓也可能有别的拼法。跟学演示的是左半块逆时针转后移入右上角。
      if (!diagram || !cut || cut.quarters !== -1 ||
          cut.to[0] - cut.pivot[1] !== diagram.side - 1 || cut.to[1] + cut.pivot[0] !== diagram.side - 1) return;
      return { ...a, diagram };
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
