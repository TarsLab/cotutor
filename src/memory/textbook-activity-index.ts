/**
 * 整册数学互动题的来源和安装约束。索引生成器只提取行，发布和安装还须核对播放器已有的入口。
 * 本地可单独导入一课。会员整册必须覆盖全部正文，部分包里的底页不能代替将要更新的题。
 */
import { isDeepStrictEqual } from 'node:util';
import { teachingProblems, type PackedZone, type ZonePack } from '../schema/index.ts';
import { activityProblems } from '../schema/book-activity-source.ts';
import type { CompiledActivity } from '../schema/book-activity.ts';
import { activities } from '../schema/book-activity-data.ts';
import { followProblems } from '../schema/book-follow.ts';
import { SQUARES_SOURCE } from '../schema/book-squares.ts';
import { checkCoverage } from './textbook-pack.ts';

type Content = ZonePack['content'];

export function interactiveMath(content: Content) {
  return content.source.sha256 === SQUARES_SOURCE && content.revision >= 36;
}

export function activityIndex(content: Content, whole = true) {
  if (content.source.sha256 !== SQUARES_SOURCE || content.layout !== 'math') throw new Error('不是对应版本的人教数学二上');
  checkCoverage(content);
  const printed = new Set(content.pages.map(p => p.printed));
  if (whole && Array.from({ length: 100 }, (_, i) => i + 1).some(n => !printed.has(n)))
    throw new Error('请用完整的 100 页讲稿，不能用局部样包覆盖索引');
  const rows = new Map<string, CompiledActivity>();
  function visit(q: PackedZone, page: number) {
    for (const child of q.children ?? []) visit(child, page);
    const activity = q.teacher?.activity;
    if (!activity) {
      if (content.revision >= 36 && q.explanation) throw new Error(q.id + '：讲解题缺少互动配置');
      return;
    }
    const script = q.explanation, main = script?.methods[0];
    if (rows.has(q.id) || !script || !main || !q.teacher?.teaching || !['example','column','problem'].includes(q.kind))
      throw new Error(q.id + '：无效或重复的互动题');
    if (content.revision >= 37 && !script.follow) throw new Error(q.id + '：讲解题缺少跟学脚本');
    const problems = activityProblems(q).concat(teachingProblems(q.teacher.teaching, script), followProblems(q.id, script));
    if (problems.length) throw new Error(q.id + '：' + problems.join('，'));
    const starts = main.steps.flatMap((s, i) => !i || s.hit ? [i] : []);
    rows.set(q.id, { page, kind: q.kind as CompiledActivity['kind'], method: main.id, starts, ...activity });
  }
  // 整册已逐页覆盖。即使一页所有题都被漏掉，也应在写入索引前发现。
  const interactive = new Set<number>();
  for (const page of content.pages) {
    if (!whole && page.fallback) continue;
    const before = rows.size;
    for (const q of page.zones) visit(q, page.page);
    if (rows.size > before) interactive.add(page.page);
    else if (content.revision >= 36 && page.printed && page.printed <= 100)
      throw new Error('第 ' + page.printed + ' 页缺少互动题');
  }
  if (whole && !rows.size) throw new Error('整册讲稿没有互动配置');
  return { rows, interactive };
}

export function checkedActivityIndex(content: Content, whole = true) {
  const index = activityIndex(content, whole);
  for (const [zone, plan] of index.rows) {
    if (!isDeepStrictEqual(activities[zone], plan)) throw new Error(zone + '：互动配置与播放器不符');
  }
  const pages = new Set(content.pages.filter(p => !p.fallback).map(p => p.page));
  for (const [zone, plan] of Object.entries(activities)) {
    if ((whole || pages.has(plan.page)) && !index.rows.has(zone)) throw new Error(zone + '：缺少互动题');
  }
  return index;
}
