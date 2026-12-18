/** 分块包两端共用的绑定与校验。正文和点读稿从家庭原件取字，生成包和首次安装都校验同一份页索引。 */
import { indexContentProblems } from './textbook-index.ts';
import { createHash } from 'node:crypto';
import { BOOK_INDEX_VERSION, ZONE_FORMAT, ZonePackSchema, walkZones, zonePageProblems, type BookIndex, type BookPage, type PackedZone, type PackText, type Zone, type ZonePack, type ZonePage } from '../schema/index.ts';

export const jsonDigest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const pageSource = (page: BookPage): string => page.lines.map(line => line.text).join('\n');

/** 用最长的页内连续字串作引用，保留人工添的标点、拼音与念法。 */
export function bindText(value: string, source: string): PackText {
  const parts: (string | [number, number])[] = [];
  let literal = '';
  for (let i = 0; i < value.length;) {
    let length = 1;
    let found = source.indexOf(value[i]);
    if (found < 0) { literal += value[i++]; continue; }
    while (i + length < value.length) {
      const longer = source.indexOf(value.slice(i, i + length + 1));
      if (longer < 0) break;
      found = longer;
      length++;
    }
    if (literal) { parts.push(literal); literal = ''; }
    parts.push([found, length]);
    i += length;
  }
  if (literal) parts.push(literal);
  return parts.some(Array.isArray) ? parts : value;
}

function resolveText(ref: PackText, source: string): string {
  if (typeof ref === 'string') return ref;
  return ref.map(part => {
    if (typeof part === 'string') return part;
    const [start, length] = part;
    if (start + length > source.length) throw new Error('分块包里的文字引用超出原页');
    return source.slice(start, start + length);
  }).join('');
}

function decodeZone(z: PackedZone, source: string): Zone {
  const { label, say, children, ...rest } = z;
  return {
    ...rest, label: resolveText(label, source), ...(say !== undefined ? { say: resolveText(say, source) } : {}),
    ...(children ? { children: children.map(c => decodeZone(c, source)) } : {})
  };
}

/** 校验原始 content 后再按 schema 解码，字段顺序经过解析后可能变化。 */
export function parseZonePack(data: string): ZonePack {
  const raw = JSON.parse(data);
  if (raw?.v !== 4 || raw.sha256 !== jsonDigest(raw.content)) throw new Error('分块包版本或文件校验值不符');
  return ZonePackSchema.parse(raw);
}

/** 分块按课交付。有页界交叠的独立作品要一起切换，单元及母课由已选的子课组成。 */
export function checkCoverage(content: ZonePack['content']): void {
  const max = content.source.pages;
  const selected = new Set(content.pages.map(p => p.page));
  if (selected.size !== content.pages.length || new Set(content.pages.map(p => p.name)).size !== selected.size ||
    content.pages.some(p => p.page > max) || content.toc.some(n => n > max)) throw new Error('分块包有重复或越界的页');
  const byTitle = new Map<string, typeof content.lessons[number]>();
  for (const lesson of content.lessons) if (!byTitle.has(lesson.title)) byTitle.set(lesson.title, lesson);
  const parents = new Set(content.lessons.map(l => l.parent));
  for (const l of content.lessons) {
    const ancestors = new Set<string>([l.title]);
    let parent = l.parent;
    while (parent) {
      const entry = byTitle.get(parent);
      if (!entry || ancestors.has(parent)) throw new Error('分块包目录的上级课有误：' + l.title);
      ancestors.add(parent);
      parent = entry.parent;
    }
    const [start, end] = l.pages;
    if (start > end || end > max || (l.toc && l.toc.n > max)) throw new Error('分块包目录超出原件');
    if (parents.has(l.title)) continue;
    let count = 0;
    for (let n = start; n <= end; n++) if (selected.has(n)) count++;
    if (count && count !== end - start + 1) throw new Error('分块包缺少同一课的页：' + l.title);
  }
}

export function materializePack(pack: ZonePack, base: BookIndex): { index: BookIndex; pages: ZonePage[] } {
  const c = pack.content;
  if (c.extractor !== BOOK_INDEX_VERSION || c.source.pages !== base.pages.length || c.layout !== base.layout) throw new Error('分块包与本机教材提取版本或页数不符');
  checkCoverage(c);
  const corrected = [...base.pages];
  const pages = c.pages.map(({ base: expected, printed, lines, zones, fallback: _fallback, ...p }) => {
    const original = base.pages[p.page - 1];
    if (original.n !== p.page || jsonDigest(original) !== expected) throw new Error('分块包的原页位置与本机不同：' + p.page);
    const source = pageSource(original);
    const rows = lines?.map(line => {
      if (typeof line === 'number') {
        if (!original.lines[line]) throw new Error('分块包的行号超出原页');
        return original.lines[line];
      }
      const text = resolveText(line.text, source), glyphs = [...text];
      if (glyphs.length !== line.chars.length) throw new Error('分块包的字数与字框不一致');
      return { ...line, text, chars: line.chars.map((ch, i) => ({ ...ch, c: glyphs[i] })) };
    });
    corrected[p.page - 1] = { ...original, printed, lines: rows ?? original.lines };
    const page: ZonePage = { ...p, v: ZONE_FORMAT, zones: zones.map(z => decodeZone(z, source)) };
    const problems = zonePageProblems(page);
    if (problems.length) throw new Error(problems[0]);
    return page;
  });
  const positions = new Map<string, number>();
  for (const page of [...pages].sort((a, b) => a.page - b.page)) {
    walkZones(page.zones, z => {
      if (positions.has(z.id)) throw new Error('分块包的块编号重复：' + z.id);
      if (z.cont && (positions.get(z.cont) ?? page.page) >= page.page) throw new Error('跨页续块没有对应的前页：' + z.id);
      positions.set(z.id, page.page);
    });
  }
  // 保留拼音解码等原件告警，只撤销已由校对稿解决的问题。
  const before = indexContentProblems(base.pages, base.lessons);
  const after = indexContentProblems(corrected, c.lessons);
  const problems = base.problems.filter(p => !before.includes(p) || after.includes(p));
  return { index: { ...base, pages: corrected, toc: c.toc, lessons: c.lessons, problems }, pages };
}
