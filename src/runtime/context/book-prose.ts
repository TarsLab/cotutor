/**
 * 孩子在语文跟学、答卷或口头题里按住老师说话时，给老师的一段说明：停在哪一步、刚说过什么、纸上有什么。
 * 讲词和备课从同版讲稿取，孩子端只报位置。答案只给老师核对，并说明不能替孩子说出来。
 */
import { proseParts, proseSteps, walkZones, type BookProse, type ProsePosition, type ProseProgress, type ProseTask, type ZonePage } from '../../schema/index.ts';

export interface ProsePlace { page: number; name?: string; zone: string; prose: BookProse }
/** 键是 <PDF 页>.<题>，页和题都要对上，跨页同名的题不会混 */
export function prosePlace(key: string, pos: ProsePosition, zones: readonly ZonePage[]): ProsePlace | undefined {
  const found: ProsePlace[] = [];
  for (const p of zones) if (key === p.page + '.' + pos.zone)
    walkZones(p.zones, z => { if (z.id === pos.zone && z.prose) found.push({ page: p.page, name: p.name, zone: z.id, prose: z.prose }); });
  return found.length === 1 ? found[0] : undefined;
}

const asking = /[?？]|怎么|什么|为啥|不会|不懂|不知道|没听/;
/** 孩子的话里真有这道题的内容才盖印。问老师怎么做不算做过。 */
export function saidEnough(task: ProseTask, text: string): boolean {
  if (task.kind !== 'oral' || !task.hear || asking.test(text)) return false;
  return task.hear.words.filter(w => text.includes(w)).length >= task.hear.least;
}

const only = '只讲这一步。没听懂就换个说法，可以举身边的例子。书上的空、没连的线、故事的结尾都留给孩子，不说出答案。';
export function proseContext({ name, prose: f }: ProsePlace, pos: ProsePosition, saved: ProseProgress) {
  const t = f.task, at = '课本' + (name ? '第' + name + '页' : '') + '「' + f.title + '」，' + (pos.closed ? '收起前' : '提问时');
  if (pos.phase === 'guide') {
    const steps = proseSteps(f), i = steps.findIndex(s => s.id === pos.step);
    if (i < 0) return;
    const board = f.boards.find(b => b.steps.includes(steps[i]))!;
    return { where: at + '跟学到第' + (i + 1) + '步，共' + steps.length + '步。正在这一步，不能认定已做完。',
      teacher: ['这一步讲的是：' + steps[i].say, ...(board.coach ? [board.coach] : []), only] };
  }
  const coach = t.coach ? [t.coach] : [];
  if (t.kind === 'oral') return {
    where: at + '跟学已经讲完，现在由孩子自己来，老师已经说过：' + t.ask,
    teacher: [...coach, '接着孩子说的内容回一句，说他真说到的。没说到的不当缺点，不打分。' + (t.words ? '读音由孩子划过那个词自己听、自己对，不说哪个字读错了。' : '')],
  };
  const parts = proseParts(f), label = (id: string) => t.kind === 'write' ? t.blanks.find(b => b.id === id)!.label : t.ends[id].label;
  const state = parts.map(p => {
    if (saved.passed.includes(p)) return label(p) + '已经做好';
    if (t.kind === 'write') return label(p) + (saved.cells[p]?.length ? '写了，还没交或还要再看' : '空着');
    const to = saved.links.find(l => l[0] === p)?.[1];
    return label(p) + (to ? '连了' + t.ends[to].label : '没连');
  });
  const answers = t.kind === 'write' ? parts.map(p => label(p) + '填' + t.answers?.[p]?.join('或'))
    : t.answers?.map(([a, b]) => t.ends[a].label + '连' + t.ends[b].label) ?? [];
  return {
    where: at + '在没有提示的答卷上自己' + (t.kind === 'write' ? '写' : '连') + '。' + state.join('，') + '。',
    teacher: [...coach, '答案只供核对，不说出来：' + answers.join('，') + '。', '一次只提示一处，让孩子自己改。做好了请他点「给老师看」。'],
  };
}
