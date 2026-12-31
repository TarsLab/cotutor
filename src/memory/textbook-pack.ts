/** 分块包两端共用的绑定与校验。正文和点读稿从家庭原件取字，生成包和首次安装都校验同一份页索引。 */
import { indexContentProblems } from './textbook-index.ts';
import { createHash } from 'node:crypto';
import { exerciseRegions } from '../schema/book-regions.ts';
import { ZoneRegionSchema, BOOK_INDEX_VERSION, ZONE_FORMAT, ZonePackSchema, bookLessonKey, bookPartBounds, pageScenes, validPageScenes, walkZones, zonePageProblems, type BookIndex, type BookPage, type BookScene, type PackedPage, type PackedZone, type PackText, type Zone, type ZonePack, type ZonePage } from '../schema/index.ts';

export const jsonDigest = (value: unknown): string => createHash('sha256').update(JSON.stringify(value)).digest('hex');
export const pageSource = (page: BookPage): string => page.lines.map(line => line.text).join('\n');

export function guideAnchor(page: PackedPage, zone: PackedZone, nested = zone.explanation?.nested): string {
  // 制作端可直接读原始 JSON。先按同一契约排列，避免子块属性书写次序影响定位。
  const regions = nested ? exerciseRegions(zone, true).map(r => ZoneRegionSchema.parse(r)) : zone.regions;
  return jsonDigest({ page: page.base, id: zone.id, box: zone.box, rows: zone.rows, regions });
}

/** 编稿、合单元和安装时都要对回原页。合篇挂在单篇，园地的独立阅读材料挂在带题名的那一题。 */
export function checkScene(content: ZonePack['content'], page: PackedPage, scene: BookScene): void {
  if (page.fallback) throw new Error('动景不能写在 fallback 底页：' + page.page);
  const zones = [...page.zones];
  for (const z of zones) if (z.children) zones.push(...z.children);
  const matches = zones.filter(z => z.id === scene.zone);
  if (scene.page !== page.page || matches.length !== 1 || guideAnchor(page, matches[0]) !== scene.anchor)
    throw new Error('动景的原页或题区已改变，请核对定位：' + scene.zone);
  const entries = content.lessons.filter(l => bookLessonKey(l) === scene.entry);
  const entry = entries[0];
  if (content.layout !== 'prose' || entries.length !== 1 ||
      content.lessons.some(l => l.parent === entry.title && l.pages[0] >= entry.pages[0] && l.pages[0] <= entry.pages[1]))
    throw new Error('动景须对应语文单篇目录的起始页：' + scene.entry);
  if (entry.kind === 'garden') {
    const story = matches[0];
    if (page.page < entry.pages[0] || page.page > entry.pages[1] ||
        !page.zones.some(z => z.kind === 'column' && z.children?.includes(story)) ||
        story.kind !== 'problem' || story.role !== 'exercise' || story.cont || story.rows?.length ||
        story.children?.[0]?.kind !== 'title' || !story.children[0].rows?.length ||
        !story.children.some(c => c.kind === 'group' && c.rows?.length))
      throw new Error('动景须对应本园地有题名和正文的阅读材料：' + scene.zone);
    return;
  }
  if (entry.kind !== 'lesson' || entry.pages[0] !== page.page)
    throw new Error('动景须对应语文单篇目录的起始页：' + scene.entry);
  const bounds = bookPartBounds(entry, page.page);
  if (bounds && (matches[0].box[1] < bounds[0] || matches[0].box[3] > bounds[1]))
    throw new Error('动景题区超出单篇范围：' + scene.zone);
}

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
  for (const page of content.pages) {
    if (!validPageScenes(page)) throw new Error('同页动景的页码、篇目、题区或画法有误：' + page.page);
    for (const scene of pageScenes(page)) checkScene(content, page, scene);
  }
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
