/**
 * 数学单元逐题交付。制稿和安装都从 v4 单元提取同一份题稿，旧家庭无需额外的底页缓存。
 * 只拿掉讲解题自身的 explanation 和 teacher。原件、目录、页、所有格子和子题仍参与底页摘要。
 * 还原后调用方须按发布清单核对完整单元的字节数和摘要，再进入常规整册安装。
 */
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { GUIDE_FILE_BATCH, GuideQuestionPartSchema, ZonePackContentSchema, type GuideParts, type GuideProgram, type PackedPage, type PackedZone, type Zone, type ZonePack } from '../schema/index.ts';
import { guideAnchor } from './textbook-guide-pack.ts';
import { jsonDigest } from './textbook-pack.ts';

type File = GuideParts['questions'][number];
const key = (q: Pick<File, 'page' | 'zone'>) => JSON.stringify([q.page, q.zone]);
const matches = (data: Buffer, file: File) =>
  data.length === file.bytes && createHash('sha256').update(data).digest('hex') === file.sha256;

export function guideQuestionBytes(source: string, sheet: ZonePack['content']['pages'][number], target: PackedZone) {
  return Buffer.from(JSON.stringify({
    v: 1, page: sheet.page, zone: target.id, source, anchor: guideAnchor(sheet, target),
    explanation: target.explanation, teacher: target.teacher,
  }));
}

/** 互动项目与跟学教具可以同题。按签名原稿重建安装时写入的公开入口，完整比较，不能忽略项目编号或标签。 */
export function matchesGuideQuestion(source: string, sheet: PackedPage, original: PackedZone, zone: Zone, program?: GuideProgram) {
  if (zone.id !== original.id || zone.kind !== original.kind || !isDeepStrictEqual(zone.box, original.box) ||
      !isDeepStrictEqual(zone.explanation, original.explanation)) return false;
  if (!program) return isDeepStrictEqual(zone.teacher, original.teacher);
  const expected = structuredClone(original.teacher);
  const a = expected?.activity;
  const work = a?.layout === 'explore' && a.parts.length === 1 && a.parts[0].work;
  if (!work || work.program || program.page !== sheet.page || program.zone !== original.id ||
      createHash('sha256').update(guideQuestionBytes(source, sheet, original)).digest('hex') !== program.questionSha256)
    throw Error('互动题与本代原稿不符');
  work.program = { v: 1, id: program.sha256.slice(0, 16), label: program.label };
  return isDeepStrictEqual(zone.teacher, expected);
}

function scan(pack: ZonePack) {
  if (pack.audio || pack.content.layout !== 'math') throw new Error('逐题清单需要独立交付的数学单元');
  const { revision: _revision, ...base } = structuredClone(pack.content);
  const slots = new Map<string, {
    sheet: typeof base.pages[number]; target: PackedZone; data: Buffer;
    original: Pick<PackedZone, 'explanation' | 'teacher'>;
  }>();
  for (const sheet of base.pages) {
    function visit(target: PackedZone) {
      if (target.explanation) {
        const { explanation, teacher } = target;
        const position = { page: sheet.page, zone: target.id };
        if (slots.has(key(position))) throw new Error('逐题单元存在同页重号');
        const data = guideQuestionBytes(base.source.sha256, sheet, target);
        slots.set(key(position), { sheet, target, data, original: { explanation, teacher } });
        delete target.explanation;
        delete target.teacher;
      }
      target.children?.forEach(visit);
    }
    sheet.zones.forEach(visit);
  }
  return { base, slots, baseSha256: jsonDigest({ v: 1, base, slots: [...slots.keys()] }) };
}

export function splitGuideUnit(pack: ZonePack) {
  const { baseSha256, slots } = scan(pack);
  const questions = [...slots.values()].map(({ sheet, target, data }) => ({ page: sheet.page, zone: target.id, data }));
  return { baseSha256, questions };
}

function checkSlots(slots: ReturnType<typeof scan>['slots'], files: File[]) {
  const keys = new Set(files.map(key));
  if (keys.size !== slots.size || files.length !== slots.size || [...keys].some(id => !slots.has(id)))
    throw new Error('逐题清单与单元题区不符');
}

/** 也核对首装及缓存命中时的逐题清单，避免只有增量更新的家庭能发现错配。 */
export function checkGuideParts(pack: ZonePack, parts: GuideParts) {
  const { baseSha256, slots } = scan(pack);
  if (baseSha256 !== parts.baseSha256 || pack.content.revision !== parts.revision) throw new Error('逐题清单与单元底页或修订不符');
  checkSlots(slots, parts.questions);
  for (const file of parts.questions) if (!matches(slots.get(key(file))!.data, file))
    throw new Error(file.zone + '：逐题清单与讲稿不符');
}

/** 只在底页换版时返回空，改取完整单元。已经选用逐题更新后，坏文件或缺题直接拒收。 */
export async function rebuildGuideUnit(previous: ZonePack, parts: GuideParts, receive: ((file: File) => Promise<Buffer>) & { prepare?: (files: File[]) => Promise<void> }) {
  const { base, slots, baseSha256 } = scan(previous);
  if (baseSha256 !== parts.baseSha256) return;
  checkSlots(slots, parts.questions);
  const changed = parts.questions.filter(file => !matches(slots.get(key(file))!.data, file));
  const pending = new Set(changed);
  let index = 0;
  for (const file of parts.questions) {
    const { sheet, target, original } = slots.get(key(file))!;
    if (!pending.has(file)) {
      Object.assign(target, original);
      continue;
    }
    if (index % GUIDE_FILE_BATCH === 0) await receive.prepare?.(changed.slice(index, index + GUIDE_FILE_BATCH));
    index++;
    const raw = await receive(file);
    if (!matches(raw, file)) throw new Error(file.zone + '：逐题文件校验失败');
    const q = GuideQuestionPartSchema.parse(JSON.parse(raw.toString('utf8')));
    if (q.source !== base.source.sha256 || key(q) !== key(file) || guideAnchor(sheet, target, q.explanation.nested) !== q.anchor)
      throw new Error(file.zone + '：逐题文件与原件或题区不符');
    target.explanation = q.explanation;
    if (q.teacher) target.teacher = q.teacher;
  }
  const content = ZonePackContentSchema.parse({ ...base, revision: parts.revision });
  return Buffer.from(JSON.stringify({ v: 4, sha256: jsonDigest(content), content }));
}
