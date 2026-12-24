/** 制作端审稿与本机预览共用的备课对照和片段试听。备课只取当前讲法，不显示老师的参考答案。 */
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { interactionReview } from '../../chalk/kit/guide-interaction.ts';
import { reviewTeaching, type GuideMethod } from '../../chalk/kit/guide-script.ts';
import { guideEnd, guidePracticeRows, guideStarts, type GuideTeachingPart, type Zone } from '../../schema/index.ts';

const clipNames = { peek: '观察', hint: '提示', part: '示范' };

/** 快速定位和拖动时间轴时合并地址写入。WebKit 在 10 秒内超过 100 次 replaceState 时会抛异常。 */
export function useReviewLocation(search: string) {
  const last = useRef(-Infinity);
  useEffect(() => {
    if (location.search === search) return;
    const update = () => {
      history.replaceState(null, '', search);
      last.current = performance.now();
    };
    const delay = last.current + 150 - performance.now();
    if (delay <= 0) return update();
    const pending = window.setTimeout(update, delay);
    return () => clearTimeout(pending);
  }, [search]);
}
export interface Clip {
  kind: keyof typeof clipNames;
  from: number;
  /** 不含该步，恰好是显示给作者的末步序号。 */
  to: number;
}
export function clipsAt(method: GuideMethod | undefined, from: number): Clip[] {
  if (!method) return [];
  return (['peek', 'hint', 'part'] as const).flatMap((kind) => {
    const to = guideEnd(method.steps, from, kind);
    return to === undefined ? [] : [{ kind, from, to }];
  });
}
export const clipLabel = (c: Clip) => clipNames[c.kind] + '至第 ' + c.to + ' 步';

/** 放在每个入口所在的行里。阻止事件传给剧本行，双击也只播放选中的片段。 */
export function ClipButtons({ method, previous, from, active, onPlay }: {
  method: GuideMethod; previous?: GuideMethod; from: number; active?: Clip; onPlay(clip: Clip): void;
}) {
  const clips = clipsAt(method, from);
  const was = clipsAt(previous, from).map(clipLabel).join('、');
  if (!clips.length && !was) return null;
  return (
    <div className="guide-clips" onClick={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
      {previous && was !== clips.map(clipLabel).join('、') && <small>上版{was || '未分段'}{!clips.length && '，本次未分段'}</small>}
      {clips.map(c => (
        <button type="button" key={c.kind} aria-label={'从第 ' + (from + 1) + ' 步放' + clipLabel(c)}
          aria-pressed={active?.from === from && active.kind === c.kind} onClick={() => onPlay(c)}>
          {clipLabel(c)}
        </button>
      ))}
    </div>
  );
}

function fields(zone: Zone | undefined, method: GuideMethod | undefined) {
  const prep = zone?.teacher?.prep?.find(p => p.method === method?.id);
  const script = zone?.explanation;
  const starts = script && method && guideStarts(script, method);
  const binding = starts && script && method
    ? Object.entries(starts).map(([i, j]) => '「' + script.methods[0].steps[Number(i)].hit + '」从第 ' + (j + 1) + ' 步起').join('、') || '没有对应触点'
    : method?.forHit ? '只用于「' + method.forHit + '」' : undefined;
  const rows = script?.practiceRows && method && method.steps.flatMap((step, i) => {
    if (method.forHit && i > 0) return [];
    const range = guidePracticeRows(script, method, i);
    return range ? ['「' + (method.forHit ?? step.hit) + '」只露出整页的 ' + range[0] + '‰～' + range[1] + '‰'] : [];
  }).join('、');
  return {
    讲法: method?.name,
    目标: prep?.goal,
    适用: prep?.when,
    基础: prep?.needs,
    怎么引: prep?.hint,
    何时停: prep?.stop,
    换法: binding,
    选组: method?.topic,
    选组短语: prep?.topicCues?.join('、'),
    同屏: method?.fit,
    试做: script?.practiceBottom !== undefined ? '试做和提示默认只露到整页的 ' + script.practiceBottom + '‰' : undefined,
    特例: rows,
  };
}

/** 独立备课没有试听轨道。只有制作端能取到这几个字段。 */
export function CoachingPanel({ zone }: { zone?: Zone }) {
  const t = zone?.teacher;
  if (zone?.explanation || !t?.cues?.length) return null;
  return <details className="guide-prep" open>
    <summary>老师备课</summary>
    <dl>
      {([['练什么', t.goal], ['孩子提到', t.cues.join('、')], ['卡住时', t.hint], ['何时停', t.note]] as const)
        .map(([name, text]) => text && <div key={name}><dt>{name}</dt><dd>{text}</dd></div>)}
    </dl>
  </details>;
}

type Fields = Record<string, string | undefined>;

function partFields(p?: GuideTeachingPart): Fields {
  if (!p) return {};
  const rows: Fields = { 重点: p.focus, 图中事实: p.facts.join('\n'), 基础: p.needs, 难点: p.difficulty, 常见误解: p.misconception, 理解表现: p.evidence };
  p.approaches.forEach((a, i) => {
    rows['解法 ' + (i + 1)] = [
      a.name + (a.method ? '（示范「' + a.method + '」）' : '（无示范）'),
      '适用：' + a.when, '核对：' + a.check, '怎么引：' + a.hint, '何时停：' + a.stop,
    ].join('\n');
  });
  return rows;
}

function PrepGroup({ title, now, before, comparing, expanded, children }: {
  title: string; now: Fields; before: Fields; comparing?: boolean; expanded?: boolean; children?: ReactNode;
}) {
  const keys = [...new Set([...Object.keys(now), ...Object.keys(before)])].filter(k =>
    (k !== '讲法' && now[k]) || (comparing && before[k] && before[k] !== now[k]));
  if (!keys.length) return null;
  const changed = comparing && keys.some(k => before[k] !== now[k]);
  return (
    <details className="guide-prep" open={expanded || changed}>
      <summary>{title}{changed && <span>上版划去，本次标绿</span>}</summary>
      <dl>
        {keys.map(k => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>
              {comparing && before[k] !== now[k]
                ? <>{before[k] && <del>{before[k]}</del>}{now[k] ? <ins>{now[k]}</ins> : '本次已移除'}</>
                : now[k]}
            </dd>
          </div>
        ))}
      </dl>
      {children}
    </details>
  );
}

/** 讲稿仓本机预览也使用此栏。只有带上版的正式审稿有复核勾选。 */
export function InteractionPanel({ zone, previous, comparing, checked, onCheck }: {
  zone: Zone; previous?: Zone; comparing?: boolean; checked?: Set<string>; onCheck?(key: string): void;
}) {
  const rows = useMemo(() => interactionReview(zone, comparing ? previous : undefined), [zone, previous, comparing]);
  if (!rows.length) return null;
  const entries = zone.explanation?.follow?.entries ?? [];
  const lines = entries.reduce((n, e) => n + (e.kind === 'grid' ? e.cues.length : e.frames.length), 0);
  const changes = comparing ? rows.filter(r => r.changed).length : 0, steps = zone.prose?.boards.reduce((n, b) => n + b.steps.length, 0);
  return <details key={zone.id} className="guide-prep guide-interaction" open={!!changes || !!steps}>
    <summary>互动跟学与讲评
      {!!steps && <span>{zone.prose!.boards.length} 张板书 · {steps} 步</span>}
      {entries.length > 0 && <span>{entries.length} 个入口 · {lines} 句</span>}
      {!!changes && <span>{changes} 项改动</span>}
    </summary>
    {rows.map(row => <PrepGroup key={row.key} title={row.title} now={row.now} before={row.before} comparing={comparing} expanded={!!zone.prose && !comparing}>
      {comparing && row.changed && onCheck && <label>
        <input type="checkbox" checked={checked?.has(row.key) ?? false} onChange={() => onCheck(row.key)} />
        已核对{row.title}
      </label>}
    </PrepGroup>)}
  </details>;
}

export function PrepPanel({ zone, method, previous, comparing }: {
  zone: Zone; method: GuideMethod; previous?: Zone; comparing?: boolean;
}) {
  const now = reviewTeaching(zone, method.id);
  const before = comparing ? reviewTeaching(previous, method.id) : undefined;
  const hits = new Set([...(now?.parts ?? []), ...(before?.parts ?? [])].map(p => p.hit));
  const was = previous?.explanation?.methods.find(m => m.id === method.id);
  return <>
    <PrepGroup title="老师备课" comparing={comparing} expanded
      now={{ ...fields(zone, method), 整题用意: now?.intent }}
      before={{ ...fields(previous, was), 整题用意: before?.intent }} />
    {[...hits].map(hit => <PrepGroup key={hit} title={hit + ' · 备课'} comparing={comparing}
      now={partFields(now?.parts.find(p => p.hit === hit))}
      before={partFields(before?.parts.find(p => p.hit === hit))} />)}
  </>;
}
