/**
 * 孩子在语文跟学、答卷或口头题里按住老师说话时，给老师的一段说明：停在哪一步、刚说过什么、纸上有什么。
 * 没打开跟学就问起这道题时也用同一份稿（./book-explanation.ts 按圈选和短语认题）。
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
const plain = (s: string) => s.replace(/[\s，。！、；：“”…,.!;:]/g, '');
/** 孩子的话里真有这道题的内容才盖印。问老师怎么做不算做过。书上的句子可以带「什么」和问号，「不会飞」也是答案，这些先拿掉再看是不是在问。 */
export function saidEnough(task: ProseTask, text: string): boolean {
  if (task.kind !== 'oral' || !task.hear) return false;
  let rest = plain(text);
  const printed = (task.words ?? []).map(w => plain(w.say).replace(/[?？]/g, '')).sort((a, b) => b.length - a.length);
  for (const s of printed) rest = rest.replaceAll(new RegExp(s + '[?？]?', 'g'), '');
  for (const s of task.hear.words.filter(w => asking.test(w))) rest = rest.replaceAll(s, '');
  if (asking.test(rest)) return false;
  return task.hear.words.filter(w => text.includes(w)).length >= task.hear.least;
}

const answersOf = (t: ProseTask) => t.kind === 'oral' ? [] : t.kind === 'write' && t.blanks.every(b => b.as === 'words') ? ['答案不止一种。意思说得通、没有错字就行，不替孩子想词。'] : ['答案只供核对，不说出来：' + (t.kind === 'write'
  ? t.blanks.flatMap(b => b.as === 'words' ? [] : [b.label + '填' + t.answers?.[b.id]?.join('或')])
  : t.kind === 'order' ? ['先后是' + (t.answers ?? []).map(e => t.ends[e].label).join('、')]
  : t.answers?.map(l => l.map(e => t.ends[e].label).join('连')) ?? []).join('，') + '。'];

/** 孩子没打开跟学，圈了或说起这道题。照讲稿的说法帮，说到哪个词就只带那一张板书。 */
export function proseNotes(f: BookProse, text: string): string[] {
  const named = f.boards.filter(b => b.steps.some(s => b.wide.art.some(a =>
    (a.k === 'text' && a.name === s.of && text.includes(a.s)) || (a.k === 'glyph' && a.name === s.of && text.includes(a.ch)))));
  const boards = named.length ? named : f.boards;
  return [
    '这道题有跟学，孩子还没打开。想从头看，就请他点' + (f.mark === 'number' ? '题首' : '栏目名后面') + '的标记，不弹讲解气泡。',
    '跟学里这样讲：' + boards.flatMap(b => b.steps.map(s => s.say)).join(''),
    ...boards.flatMap(b => b.coach ?? []), ...(f.task.coach ? [f.task.coach] : []), ...answersOf(f.task),
    '孩子问哪一处就只讲那一处。示范用别的词，书上的空、没连的线、故事的结尾都留给孩子。',
  ];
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
    if (t.kind === 'order') {
      const to = saved.links.filter(l => l.includes(p)).map(l => t.ends[l[0] === p ? l[1] : l[0]].label);
      return label(p) + (to.length ? '和' + to.join('、') + '连着' : '没连');
    }
    const to = saved.links.find(l => l[0] === p)?.[1];
    return label(p) + (to ? '连了' + t.ends[to].label : '没连');
  });
  return {
    where: at + '在没有提示的答卷上自己' + (t.kind === 'write' ? '写' : '连') + '。' + state.join('，') + '。',
    teacher: [...coach, ...answersOf(t), '一次只提示一处，让孩子自己改。做好了请他点「给老师看」。'],
  };
}
