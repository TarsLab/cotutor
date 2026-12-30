/**
 * 制稿和批改从同一份原图教具取数量。公开索引只保存重画起手图需要的尺寸，
 * 题稿不用另抄一份组数，示范里写出的得数也不能拿来推算题面。
 */
import { mathLessonView } from './book-lesson-material.ts';
import { exploreView } from './book-explore-source.ts';
import { activityProblems, materialProblem, type ActivityItem, type GuideActivity } from './book-activity-source.ts';
import type { BookExplanation } from './book-explanation.ts';
import { readGridSeries } from './book-grid-series.ts';
import { publicStudy, publicConnection } from './book-study-source.ts';
import { publicDistance } from './book-distance-source.ts';
import { publicCampus } from './book-campus-source.ts';
import { publicSorting } from './book-sorting-source.ts';
import { publicSharing } from './book-sharing-source.ts';
import { publicTimes } from './book-times-source.ts';
import { exerciseToolsMatch } from './book-exercise-tools.ts';
import { publicPractice } from './book-practice-source.ts';
import { publicRelation, publicWord } from './book-relation-demos.ts';
import { publicReview } from './book-review-source.ts';
import { checkDemos, checkTrackDemos } from './book-exercise-material.ts';
import { publicReasoning } from './book-reasoning.ts';
import { checkedFigure } from './book-figure-check.ts';
import { publicMultiples } from './book-multiples-check.ts';
import { product } from './book-lesson-story.ts';
import { practiceTool } from './book-math.ts';

// 安装、批改拿到的是整道题。校验和投影只用本次的题稿，不在题号或可变对象上缓存结果。
export function checkedActivity(q: ActivityItem, programReference = false) {
  const problems = activityProblems(q, programReference);
  const a = q.teacher?.activity;
  const source = !problems.length && a && q.explanation ? projectActivity(a, q.explanation) : undefined;
  return { problems, source };
}

export function publicActivity(a: GuideActivity, script: BookExplanation) {
  if (!materialProblem(a, script, true)) return projectActivity(a, script);
}

function projectActivity(a: GuideActivity, script: BookExplanation) {
  if (a.layout === 'mathLesson') return mathLessonView(a);
  if (a.layout === 'explore') return exploreView(a);
  if (a.layout === 'study') return publicStudy(a, script);
  if (a.layout === 'connections') return publicConnection(a, script);
  if (a.layout === 'lengthLesson') return publicDistance(a, script);
  if (a.layout === 'campus') return publicCampus(a, script);
  if (a.layout === 'sorting') return publicSorting(a, script);
  if (a.layout === 'sharingLesson') return publicSharing(a, script);
  if (a.layout === 'timesLesson') return publicTimes(a, script);
  if (a.layout === 'practice' || a.layout === 'reasoning' || a.layout === 'review') {
    const plan = a.layout === 'review' ? publicReview(a, script)
      : a.layout === 'practice' ? publicPractice(a, script) : publicReasoning(a, script);
    return plan && exerciseToolsMatch(plan, script) ? plan : undefined;
  }
  if (a.layout === 'word') return publicWord(a, script);
  if (a.layout === 'relations') return publicRelation(a, script);
  if (a.layout === 'tracks') return a.material && checkTrackDemos(a.material, script) ? { ...a, material: a.material } : undefined;
  if (a.layout === 'multiples') return publicMultiples(a, script);
  if (a.layout === 'array' || a.layout === 'meaning') {
    if (!a.picture || a.picture[1] >= a.picture[3] || a.picture[2] >= a.picture[4]) return;
    if (a.layout === 'meaning') return a.rows && a.cols ? { ...a, rows: a.rows, cols: a.cols, picture: a.picture } : undefined;
    return { ...a, picture: a.picture };
  }
  if (a.layout === 'machine') return a.machines && { ...a, machines: a.machines };
  if (a.layout === 'missing') return a.equations && { ...a, equations: a.equations };
  if (a.layout === 'game') return a.examples && { ...a, examples: a.examples };
  if (a.layout !== 'illustration') return a;
  const ready = checkedFigure(a, script);
  if (ready) return withDiagram(ready, script);
}

function withDiagram(a: NonNullable<ReturnType<typeof checkedFigure>>, script: BookExplanation) {
  switch (a.task) {
    case 'keys': {
      const tool = practiceTool(script, 0);
      if (tool?.mode !== 'mark' || tool.subject !== 'keys' || tool.items.length > 9) return;
      const octaves = tool.items.length;
      const amounts = [a.material.white, a.material.black.length];
      const papers = script.methods[0].steps.flatMap(s => s.paper ? [s.paper] : []);
      if (papers.length && (papers.length !== 2 || papers.some((line, i) =>
        !line.normalize('NFKC').replace(/\s/g, '').endsWith(product(amounts[i], octaves).replaceAll(' ', '') + '(个)')))) return;
      return { ...a, diagram: { octaves } };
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
      const { slices, ...paper } = a;
      const fruit = targets[0];
      if (!slices || targets.length !== 1 || !fruit || fruit.length >= slices ||
          new Set(fruit.map(box => box.join())).size !== fruit.length) return;
      const groups = tool.items.length, berries = fruit.length;
      const { fruitUnits, fruit: name } = a.material;
      const equation = product(berries, groups) + '（' + fruitUnits[0] + '）';
      if (!checkDemos(script, [[equation, { numbers: [berries * groups], terms: [fruitUnits[0], name] }]])) return;
      return { ...paper, diagram: { groups, berries, slices } };
    }
    default: return a;
  }
}
