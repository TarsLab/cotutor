/**
 * 随题跟学的编排凭据。制稿端完成题型复核后生成，安装和课页重算。
 * v1 绑定题号、题面、图参、教学动作、示范和逐拍揭晓权限。停顿、朗读和手势提示可独立调整。
 * 摘要用于发现错配，信任来源仍是整册签名。互动脚本由签名资源表单独绑定，在安装时才写入。
 */
import { createHash } from 'node:crypto';
import type { PackedZone } from './zone-pack.ts';

type Guidance = NonNullable<NonNullable<PackedZone['teacher']>['guidance']>;

export function sheetSceneHash(data: unknown) {
  const text = JSON.stringify(data, (_, v) => v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])) : v);
  return createHash('sha256').update(text).digest('hex');
}

export function guidanceFor(q: Pick<PackedZone, 'id' | 'teacher' | 'explanation'>, diagram?: Guidance['diagram']): Guidance {
  const activity = q.teacher?.activity;
  const entries = q.explanation?.follow?.entries.map(entry => {
    if (entry.kind === 'grid') {
      const { motions, tool, review } = entry.stage!;
      return [entry.kind, entry.hit, motions, tool, review.map(({ ms, speech, ...beat }) => beat)];
    }
    const { picture, beats } = entry.stage!;
    const frames = entry.frames.map(({ phase, gesture, counts, demo }) => [phase, gesture, counts, demo]);
    return [entry.kind, entry.hit, picture, entry.kind === 'lesson' && entry.stage!.instrument,
      beats.map(b => 'direction' in b ? [b.phase, b.step, b.direction] : omitTiming(b)), frames];
  });
  const material = activity?.layout === 'explore' ? { ...activity, parts: activity.parts.map(part =>
    part.work?.program ? { ...part, work: { ...part.work, program: undefined } } : part) } : activity;
  const views = q.explanation?.follow?.entries.map(e => [e.stage?.marks, e.stage?.views, e.stage?.panels, e.kind === 'lesson' && e.stage?.presentation]);
  // 起手板和动作在主讲法里，跟学帧没有副本。连同步号和提示边界绑定，不能剪接别问的示范。
  const work = q.explanation?.methods[0].steps.flatMap(({ tool, workMoves, partSteps, hintSteps, hit }, i) =>
    tool?.kind === 'work' || workMoves ? [[i, hit, partSteps, hintSteps, tool, workMoves]] : []);
  const sha256 = sheetSceneHash([q.id, material, diagram, entries, views, ...(work ?? [])]);
  return { v: 1, sha256, ...(diagram && { diagram }) };
}

function omitTiming({ ms, ...beat }: { ms?: number }) { return beat; }
