/**
 * 整册审稿按源稿逐题盘点可配置条件。只列字段名，保留原题号供回查。
 * 题型有专用参数也可能仍有固定插图或判题假设，不能据此宣布已经完全可换题。
 */
import type { PackedZone, ZonePack } from '../src/schema/index.ts';

const common = new Set(['layout', 'task', 'heading', 'badge', 'groups', 'fields', 'anchor', 'pencil', 'extra', 'whole', 'sequence', 'notes']);
function counts() {
  return { questions: 0, entries: 0, papers: 0, commonOnly: 0, commonEntries: 0, commonPapers: 0 };
}

export function activityAudit(content: ZonePack['content']) {
  const total = counts(), layouts = new Map<string, ReturnType<typeof counts>>();
  const follow = { lesson: 0, grid: 0, page: 0, missing: 0 };
  const questions: { id: string; printed: number | null; layout: string; task?: string; parameters: string[];
    paper: boolean; entries: number; source: 'guide' | 'missing' }[] = [];
  function visit(q: PackedZone, printed: number | null) {
    q.children?.forEach(child => visit(child, printed));
    const a = q.teacher?.activity;
    if (!a) return;
    const parameters = Object.keys(a).filter(key => !common.has(key)).sort();
    const task = 'task' in a ? a.task : a.layout === 'relations' ? a.model.kind
      : a.layout === 'word' ? a.model : a.layout === 'multiples' ? a.motif : undefined;
    const entries = a.fields.length, paper = !!a.groups.length;
    const script = q.explanation?.follow;
    if (script) for (const entry of script.entries) follow[entry.kind]++;
    else follow.missing += entries;
    questions.push({ id: q.id, printed, layout: a.layout, task, parameters, paper, entries, source: script ? 'guide' : 'missing' });
    const summary = layouts.get(a.layout) ?? counts();
    layouts.set(a.layout, summary);
    for (const s of [total, summary]) {
      s.questions++;
      s.entries += entries;
      if (paper) s.papers++;
      if (!parameters.length) {
        s.commonOnly++;
        s.commonEntries += entries;
        if (paper) s.commonPapers++;
      }
    }
  }
  for (const page of content.pages) if (!page.fallback) page.zones.forEach(q => visit(q, page.printed ?? null));
  return { revision: content.revision, total, follow, layouts: Object.fromEntries(layouts), questions };
}
