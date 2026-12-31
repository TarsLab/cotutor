/** 制作工具和会员上架器从逐题源稿和可选的单篇动景重建单元。题区、原页和示范格改变后须重新核定位置。 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { exerciseRegions } from '../schema/book-regions.ts';
import { unitStage } from './textbook-stage.ts';
import { compileActivity } from './textbook-activity-index.ts';
import { activityProblems } from '../schema/book-activity-source.ts';
import { BookSceneSchema, GuideSourceSchema, ZonePackContentSchema, explanationProblems, prepProblems, pageRegions, pageScenes, proseProblems, teachingProblems, validPageScenes, zoneRegions, type PackedZone, type PackedPage } from '../schema/index.ts';
import { checkCoverage, checkScene, guideAnchor, jsonDigest, parseZonePack } from './textbook-pack.ts';
export { guideAnchor };

type SourceFile = { name: string; text: string };

async function sourceFiles(dir: string, folder: 'questions' | 'scenes'): Promise<SourceFile[]> {
  const root = join(dir, folder);
  const files = await readdir(root).catch((e: NodeJS.ErrnoException) => {
    if (folder === 'scenes' && e.code === 'ENOENT') return [];
    throw e;
  });
  return Promise.all(files.filter(f => f.endsWith('.json')).sort().map(async name => ({
    name, text: await readFile(join(root, name), 'utf8'),
  })));
}

export async function buildGuideUnit(dir: string) {
  const [base, questions, scenes, stage] = await Promise.all([
    readFile(join(dir, 'base.zones.json'), 'utf8'), sourceFiles(dir, 'questions'), sourceFiles(dir, 'scenes'),
    readFile(join(dir, 'stage.json'), 'utf8').catch((e: NodeJS.ErrnoException) => { if (e.code !== 'ENOENT') throw e; }),
  ]);
  return compileGuideUnit(base, questions, scenes, stage ?? undefined);
}

export function compileGuideUnit(base: string, questions: readonly SourceFile[], scenes: readonly SourceFile[] = [], stage?: string) {
  const pack = parseZonePack(base);
  const staging = stage === undefined ? undefined : unitStage(pack.content.source.sha256, stage);
  if (pack.content.pages.some(p => pageScenes(p).length)) throw new Error('底页夹带动景稿，请单独写入 scenes');
  checkCoverage(pack.content);
  const anchors = new Map<string, { page: PackedPage; zone: PackedZone }>();
  function visit(page: PackedPage, zone: PackedZone) {
    if (zone.explanation || zone.prose || zone.teacher?.teaching || zone.teacher?.activity ||
        zone.teacher?.guidance || zone.teacher?.paper || zone.teacher?.grading || zone.teacher?.feedback || anchors.has(zone.id))
      throw new Error('底页夹带讲稿或题区重复：' + zone.id);
    anchors.set(zone.id, { page, zone });
    for (const child of zone.children ?? []) visit(page, child);
  }
  for (const page of pack.content.pages) for (const zone of page.zones) visit(page, zone);
  for (const { name, text } of scenes) {
    try {
      const scene = BookSceneSchema.parse(JSON.parse(text));
      const page = anchors.get(scene.zone)?.page;
      if (!page) throw new Error('动景题区不存在：' + scene.zone);
      checkScene(pack.content, page, scene);
      const prior = pageScenes(page);
      if (!prior.length) page.scene = scene;
      else {
        const scenes = [...prior, scene];
        if (!validPageScenes({ page: page.page, scenes })) throw new Error('同页两份动景稿的篇目、题区或画法重复：' + page.page);
        delete page.scene;
        page.scenes = scenes;
      }
    } catch (e) {
      throw new Error(name + '：' + (e as Error).message);
    }
  }
  const written = new Set<string>();
  for (const { name: file, text } of questions) {
    try {
      const q = GuideSourceSchema.parse(JSON.parse(text));
      const target = anchors.get(q.zone);
      const nested = 'explanation' in q ? q.explanation.nested : undefined;
      if (!target || target.page.page !== q.page || q.anchor !== guideAnchor(target.page, target.zone, nested))
        throw new Error('原页或题区已改变，请核对定位');
      // 家庭已有这一页时，安装会沿用旧页，写在这里的讲稿就到不了孩子那里。
      if (target.page.fallback) throw new Error('这一页标着底页，写了讲稿就要去掉 fallback');
      if (written.has(q.zone)) throw new Error('同一题有两份源文件');
      written.add(q.zone);
      if ('coaching' in q) {
        const { mode, goal, when, needs, hint, stop } = q.coaching;
        // 沿用课本窗内的教师提示，保留原稿的参考答案。没有动作就不占朗读单元。
        target.zone.teacher = { ...target.zone.teacher, cues: q.cues,
          goal: (mode === 'read' ? '自主读练' : '实时交流') + '。' + goal,
          hint: when + '时，' + hint, note: '已有基础：' + needs + '。停在这里：' + stop };
        continue;
      }
      if ('prose' in q) {
        const wrong = proseProblems(q.prose, zoneRegions(target.zone), n => pageRegions(pack.content.pages.find(p => p.page === n)));
        if (wrong.length) throw new Error(wrong.join('，'));
        target.zone.prose = q.prose;
        if (q.cues) target.zone.teacher = { ...target.zone.teacher, cues: q.cues };
        continue;
      }
      const bound = staging?.bind(q.zone, q.anchor, q.explanation.follow);
      if (bound) q.explanation.follow = bound.follow;
      const errors = explanationProblems(q.explanation, q.activity?.layout === 'mathLesson' ? zoneRegions(target.zone) : exerciseRegions(target.zone, nested), target.zone.box);
      if (q.prep) errors.push(...prepProblems(q.prep, q.explanation));
      if (!q.activity && q.teaching) errors.push(...teachingProblems(q.teaching, q.explanation));
      if (errors.length) throw new Error(errors.join('，'));
      target.zone.explanation = q.explanation;
      if ((q.paper || q.grading) && !q.activity) throw Error(q.zone + '：独立答卷缺少互动配置');
      if (q.prep || q.cues || q.teaching || q.activity || q.feedback) target.zone.teacher = { ...target.zone.teacher,
        ...(q.prep && { prep: q.prep }), ...(q.cues && { cues: q.cues }), ...(q.teaching && { teaching: q.teaching }),
        ...(bound?.guidance && { guidance: bound.guidance }),
        ...(q.activity && { activity: q.activity }), ...(q.paper && { paper: q.paper }),
        ...(q.grading && { grading: q.grading }), ...(q.feedback && { feedback: q.feedback }) };
      if (q.activity || q.explanation.follow) compileActivity(q.page, target.zone, target.page.printed, pack.content.source.sha256);
      else {
        const issues = activityProblems(target.zone);
        if (issues.length) throw new Error(issues.join('，'));
      }
    } catch (e) {
      throw new Error(file + '：' + (e as Error).message);
    }
  }
  staging?.finish();
  pack.sha256 = jsonDigest(pack.content);
  return pack;
}

/** 多个单元可交付同一课的底页。实编页优先，两个实编页相互冲突时整册原样保留。 */
export function combineGuideUnits(
  packs: readonly ReturnType<typeof parseZonePack>[],
  source: string,
  extractor: number,
  revision: number
) {
  if (!packs.length) throw new Error('讲稿清单缺少单元');
  const first = packs[0].content;
  const catalogue = (c: typeof first) => jsonDigest([c.source, c.layout, c.toc, c.lessons]);
  const shared = catalogue(first);
  const pages = new Map<number, PackedPage>();
  for (const { content } of packs) {
    if (content.source.sha256 !== source || content.extractor !== extractor || catalogue(content) !== shared)
      throw new Error('单元与这册原件、目录或提取版本不符');
    checkCoverage(content);
    for (const page of content.pages) {
      const old = pages.get(page.page);
      if (pageScenes(old).length && pageScenes(page).length) throw new Error('多个单元重复交付了同一页的动景稿：' + page.page);
      if (!old || (old.fallback && !page.fallback)) pages.set(page.page, page);
      else if (!!old.fallback === !!page.fallback && jsonDigest(page) !== jsonDigest(old))
        throw new Error('多个单元交付了冲突的页：' + page.page);
    }
  }
  // 本地编稿追加的字段与下载后重新解析的字段可能顺序不同。合包后按同一契约排列再计算整册摘要。
  const content = ZonePackContentSchema.parse({ ...first, revision, pages: [...pages.values()].sort((a, b) => a.page - b.page) });
  checkCoverage(content);
  return { v: 4 as const, sha256: jsonDigest(content), content };
}
