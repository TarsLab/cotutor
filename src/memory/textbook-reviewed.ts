/** 将核定的印刷页行号合入已有的课文和栏目。只在原件指纹已核对的册上使用，沿用字行坐标和跨页分块。 */
import { type BookPage, type BookLesson } from '../schema/index.ts';
import type { RuleBlock } from './textbook-zones-rules.ts';
import { reviewedEditions } from './textbook-reviewed-pages.ts';

const pagesByBook = new Map(
  Object.entries(reviewedEditions).map(([sha, text]) => [
    sha,
    new Map(
      text
        .trim()
        .split('\n')
        .map((line) => {
          const [page, ...blocks] = line.trim().split(/\s+/);
          return [Number(page), blocks] as const;
        }),
    ),
  ]),
);
const kinds: Record<string, RuleBlock['kind']> = {
  正文: 'para',
  续段: 'para',
  题干: 'problem',
  材料: 'group',
  气泡: 'bubble',
  注释: 'note',
  课号: 'title',
  篇题: 'title',
  栏目: 'section',
  插图: 'figure',
  表格: 'table',
  认字: 'group',
  范字: 'group',
  词组: 'problem',
  活动: 'problem',
  对照: 'problem',
  选文: 'problem',
  带题选文: 'problem',
  续文: 'group',
};

export function reviewedBlocks(pages: readonly BookPage[], base: RuleBlock[], sha: string): RuleBlock[] {
  const sheets = pagesByBook.get(sha);
  // 无印刷页码的插页用负 PDF 页号登记，不会和正文的印刷页号相撞。
  const pageKey = (p: BookPage) => p.printed ?? -p.n;
  if (!sheets || !pages.some((p) => sheets.has(pageKey(p)))) return base;
  const byPage = new Map(pages.map((p) => [p.n, p]));
  const pos = (r: { n: number; i: number }) => r.n * 10000 + r.i;
  const replaced = new Set<number>();
  const added: RuleBlock[] = [];
  const continuedParagraphs = new Set<RuleBlock>();
  const continuedReadings = new Set<RuleBlock>();
  for (const p of pages)
    for (const spec of sheets.get(pageKey(p)) ?? []) {
      const [name, ranges] = spec.split(':');
      const indices = ranges.split(',').flatMap((range) => {
        const [a, b = a] = range.split('-').map(Number);
        return Array.from({ length: b - a + 1 }, (_, i) => a + i);
      });
      const refs = indices.map((i) => ({ n: p.n, i }));
      refs.forEach((r) => replaced.add(pos(r)));
      const text = indices.map((i) => p.lines[i].text).join('');
      const kind = kinds[name];
      const firstLine = p.lines[indices[0]];
      const label =
        name === '栏目'
          ? text
          : name === '活动'
            ? firstLine.text.replace(/\s/g, '')
            : (p.printed === null ? '插页' : '第' + p.printed + '页') + name + '（' + (indices[0] + 1) + '）';
      if (
        refs.length > 1 &&
        (name === '带题选文' ||
          (name === '选文' && (/FZS3/.test(firstLine.f) || (firstLine.z >= 15 && /^\d+\p{Script=Han}/u.test(firstLine.text)))))
      ) {
        const heading = firstLine.text.replace(/^\d+|\s/g, '');
        const author = /FZFS/.test(p.lines[indices[1]].f) ? 2 : 1;
        added.push({
          kind: 'problem',
          role: 'exercise',
          label: heading,
          refs: [],
          text,
          children: [
            { kind: 'title', label: heading + '题名', refs: refs.slice(0, author), text: heading },
            {
              kind: 'group',
              label: heading + '正文',
              refs: refs.slice(author),
              text: indices
                .slice(author)
                .map((i) => p.lines[i].text)
                .join(''),
            },
          ],
        });
        continue;
      }
      const block: RuleBlock = {
        kind,
        refs,
        text,
        label,
        ...(kind === 'section' ? { head: label } : {}),
        ...(name === '认字'
          ? { role: 'characters' }
          : name === '范字'
            ? { role: 'models' }
            : ['词组', '活动', '对照', '选文', '带题选文'].includes(name)
              ? { role: 'exercise' }
              : {}),
        ...(['problem', 'bubble', 'figure'].includes(kind) ? { tap: true } : {}),
      };
      if (name === '续段') continuedParagraphs.add(block);
      if (name === '续文') continuedReadings.add(block);
      added.push(block);
    }
  const keep = (b: RuleBlock): RuleBlock[] => {
    const children = b.children?.flatMap(keep);
    const refs = b.refs.filter((r) => !replaced.has(pos(r)));
    if (!refs.length && !children?.length && b.kind !== 'poem') return [];
    return [
      {
        ...b,
        refs,
        ...(children ? { children } : {}),
        ...(refs.length !== b.refs.length ? { text: refs.map((r) => byPage.get(r.n)!.lines[r.i].text).join('') } : {}),
      },
    ];
  };
  // 合篇中的题名与诗句作为同一棵树参加页序合并，旁边的注号不会切断作品。
  const blocks: RuleBlock[] = [];
  for (const b of base.flatMap(keep)) {
    const last = blocks.at(-1);
    if (last?.kind === 'poem' && b.head === last.head) (last.children ??= []).push(b);
    else blocks.push({ ...b });
  }
  const first = (b: RuleBlock): number => Math.min(...b.refs.map(pos), ...(b.children ?? []).map(first));
  const ordered = [...blocks, ...added].sort((a, b) => first(a) - first(b));
  // 同页合篇可各有一个「注①」。用纸上位置区分同名注释，让老师仍能准确指到。
  const noteNames = new Set<string>();
  for (const b of ordered.filter((b) => b.kind === 'note')) {
    const name = b.label ?? b.text;
    if (noteNames.has(name) && b.refs.length) {
      const r = b.refs[0];
      b.label = name + '（第' + byPage.get(r.n)!.printed + '页第' + (r.i + 1) + '行）';
    }
    noteNames.add(name);
  }
  let para = 0,
    question: RuleBlock | undefined,
    previousParagraph: RuleBlock | undefined;
  const result: RuleBlock[] = [];
  for (const b of ordered) {
    if (question?.role === 'exercise' && continuedReadings.has(b)) {
      const body = question.children?.at(-1) ?? question;
      body.refs.push(...b.refs);
      body.text += b.text;
      continue;
    }
    if (previousParagraph && continuedParagraphs.has(b)) {
      previousParagraph.refs.push(...b.refs);
      previousParagraph.text += b.text;
      continue;
    }
    if (b.kind === 'para') {
      b.no = ++para;
      b.label = '第 ' + para + ' 段';
      previousParagraph = b;
    }
    if (b.kind === 'problem') question = b;
    else if (b.kind === 'para' || b.kind === 'section' || b.kind === 'poem' || b.kind === 'title') question = undefined;
    if (question && b.kind === 'group' && !b.role && added.includes(b)) (question.children ??= []).push(b);
    else result.push(b);
  }
  return result;
}

/** 合篇寓言在同一张纸上交接。把题名和本篇自然段放进同一个组，单读一篇时沿页内边界取行。 */
export function groupPassages(blocks: RuleBlock[], works: BookLesson[]): RuleBlock[] {
  if (!works.length) return blocks;
  const out: RuleBlock[] = [];
  let group: RuleBlock | undefined,
    para = 0;
  for (const b of blocks) {
    const work = works.find((w) => b.kind === 'title' && b.refs.some((r) => r.n === w.pages[0] && r.i === w.part!.heading));
    if (work) {
      group = { kind: 'group', role: 'passage', label: work.title, text: work.title, refs: [], children: [] };
      out.push(group);
      para = 0;
    }
    if (group && (work || b.kind === 'para')) {
      group.children!.push(
        b.kind === 'para'
          ? { ...b, no: ++para, label: '《' + group.label + '》第 ' + para + ' 段' }
          : { ...b, label: '《' + group.label + '》篇题' },
      );
    } else out.push(b);
  }
  return out;
}
