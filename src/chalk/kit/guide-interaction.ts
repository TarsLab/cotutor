/**
 * 审稿与本机预览共用的互动分句。跟学按原题触点比对，交卷讲评属于整题。
 * 普通讲法的播放头不会经过这些句子，复核记录也要和普通讲解分开。
 */
import type { BookFollow, Zone } from '../../schema/index.ts';

type Fields = Record<string, string | undefined>;
type Entry = BookFollow['entries'][number];
const phase = {
  swipe: '划动', slide: '平移', turn: '转动', move: '移动', ready: '准备', count: '计数', multiply: '乘法',
  result: '得数', fill: '示范填写', write: '自己写', submitted: '交卷', fact: '口诀', keys: '琴键', group: '分组', jump: '跳格',
};
const gesture = { tap: '轻点', swipe: '滑动', drag: '拖动' };

function spoken(entry: Entry): Fields {
  if (entry.kind === 'grid') return Object.fromEntries(entry.cues.map((cue, i) => ['第' + (i + 1) + '句', cue]));
  const fields: Fields = entry.kind === 'lesson' ? { 标题: entry.title } : {};
  entry.frames.forEach((f, i) => {
    const n = String(i + 1);
    fields['第' + n + '步'] = [phase[f.phase], f.gesture && gesture[f.gesture], f.ms + ' 毫秒'].filter(Boolean).join(' · ');
    fields['讲词 ' + n] = f.speech;
    if (f.caption) fields['字幕 ' + n] = f.caption;
    if (f.counts) fields['计数 ' + n] = f.counts.join(' → ');
    if (f.demo) fields['示范 ' + n] = f.demo.join('、');
  });
  return fields;
}

function sections(zone?: Zone) {
  const rows = new Map<string, { title: string; fields: Fields }>();
  const entries = zone?.explanation?.follow?.entries;
  const activity = zone?.teacher?.activity;
  const feedback = zone?.teacher?.feedback;
  const starts = zone?.explanation?.methods[0].steps.flatMap((s, i) => s.hit ? [{ hit: s.hit, step: i + 1 }] : []) ?? [];
  const cells = activity?.groups.flat() ?? [];
  if (activity) {
    const { groups, fields, layout, ...options } = activity;
    const sequence = 'sequence' in activity ? activity.sequence.map(i => starts[i]?.hit ?? '第' + (i + 1) + '处') : undefined;
    const info: Fields = {
      题型: layout, 题号连讲: sequence?.join(' → '), 跟学词: entries ? undefined : '此版未随题稿提供',
      作答分组: groups.map(g => g.join('、')).join('\n') || '只观察或交流',
    };
    if (!entries) info.作答对应 = fields.map((group, i) =>
      (starts[i]?.hit ?? '第' + (i + 1) + '处') + ' → ' + (group.map(j => cells[j]).join('、') || '不落笔')).join('\n');
    // 保留各教具特有的题面参数和落点，改单个坐标也能看到前后差异。
    for (const [key, value] of Object.entries(options)) {
      if (key !== 'sequence') info[key] = typeof value === 'string' ? value : JSON.stringify(value);
    }
    rows.set('activity', { title: '互动与作答', fields: info });
  }
  if (feedback) rows.set('feedback', { title: '交卷讲评', fields: { 完成: feedback.complete, 再试: feedback.retry } });
  entries?.forEach((entry, i) => {
    const fields = activity?.fields[i];
    const kind = entry.kind === 'grid' ? '方格图' : entry.kind === 'page' ? '原页' : '教具';
    rows.set('follow/' + entry.hit, { title: '跟学 · ' + entry.hit, fields: {
      入口: kind + ' · 主讲第 ' + starts[i]?.step + ' 步',
      作答格: fields && (fields.map(j => cells[j]).join('、') || '不落笔'),
      ...spoken(entry),
    } });
  });
  return rows;
}

export function interactionReview(zone: Zone, previous?: Zone) {
  const now = sections(zone), before = sections(previous);
  return [...new Set([...now.keys(), ...before.keys()])].map(id => {
    const row = now.get(id), was = before.get(id);
    return {
      key: JSON.stringify([zone.id, id]), title: row?.title ?? was!.title,
      now: row?.fields ?? {}, before: was?.fields ?? {},
      changed: JSON.stringify(row?.fields) !== JSON.stringify(was?.fields),
    };
  });
}
