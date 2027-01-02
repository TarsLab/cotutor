/**
 * 制稿、签发、安装都从最终题稿重建同一份逐问绑定。更换程序只影响脚本和引用它的单元索引。
 * 舞台只能凭当前题区、小问、位置和用途申请公开脚本。家庭服务独占的判据与任何公开脚本均不能共用正文。
 */
import { createHash } from 'node:crypto';
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import type { PackedPage, PackedZone, Zone, ZonePack } from '../schema/index.ts';
import type { GuideContents, GuideTools } from '../schema/textbook-guides.ts';
import { independentGradingProblem } from '../schema/book-independent.ts';
import type { TeachingToolRef } from '../schema/book-teaching-tool.ts';
import type { ReceiveGuideClip } from './textbook-guide-audio.ts';
import { cacheFiles, cacheRebuilt, object } from './textbook-guide-files.ts';
import { guideQuestionBytes, matchesGuideQuestion } from './textbook-guide-parts.ts';
import { guideAnchor, parseZonePack } from './textbook-pack.ts';

type Purpose = 'answer' | 'judge';
type SheetRef = { api: 2; slot: Purpose | 'scratch'; modes: [Purpose]; stateVersion: 1; id: string; sha256?: string; bytes?: number };
type ViewRef = { api: 2; slot: string; modes: ['paper']; stateVersion: 1; id: string };
type Slot = { sheet: PackedPage; q: PackedZone; start: number; ref: TeachingToolRef | SheetRef | ViewRef };
function slots(pack: ZonePack) {
  const result: Slot[] = [];
  for (const sheet of pack.content.pages) {
    function visit(q: PackedZone) {
      const activity = q.teacher?.activity;
      const paper = q.teacher?.paper, grading = q.teacher?.grading;
      const problem = independentGradingProblem(paper, grading);
      if (problem) throw Error(q.id + '：' + problem);
      if (paper) {
        if (sheet.fallback || !q.explanation || !activity || activity.layout === 'mathLesson' || pack.content.layout !== 'math')
          throw Error(q.id + ' 的独立答卷缺少正式题稿');
        for (const [start, row] of paper.rows.entries()) result.push({ sheet, q, start,
          ref: { id: row.sheet.id, api: 2, slot: 'answer', modes: ['answer'], stateVersion: 1 } });
      }
      if (grading) {
        const { id, sha256, bytes } = grading;
        result.push({ sheet, q, start: 0, ref: { id, sha256, bytes, api: 2, slot: 'judge', modes: ['judge'], stateVersion: 1 } });
      }
      const refs = activity?.layout === 'mathLesson'
        ? activity.parts.map(part => part.tool.ref)
        : q.explanation?.follow?.entries.map(entry => entry.kind === 'lesson' ? entry.stage?.instrument : undefined);
      const entries = q.explanation?.follow?.entries;
      if (refs && (refs.some(Boolean) || entries?.some(e => e.stage?.views))) {
        const steps = q.explanation?.methods[0].steps;
        const starts = steps?.flatMap((step, i) => !i || step.hit ? [i] : []);
        if (sheet.fallback || !starts || starts.length !== refs.length || pack.content.layout !== 'math')
          throw Error(q.id + ' 的随书教具缺少正式题稿或小问入口');
        for (const [i, ref] of refs.entries()) {
          if (ref) result.push({ sheet, q, start: starts[i], ref });
          for (const [slot, id] of Object.entries(entries?.[i]?.stage?.views ?? {})) {
            if (id) result.push({ sheet, q, start: starts[i], ref: { id, slot, api: 2, modes: ['paper'], stateVersion: 1 } });
          }
          if (activity?.layout !== 'mathLesson') continue;
          const { id, scratch } = activity.parts[i].sheet, judge = activity.judges?.[i];
          if (scratch) {
            if (!ref || id || judge) throw Error(q.id + ' 的独立草稿不能关联答格');
            result.push({ sheet, q, start: starts[i], ref: { id: scratch.id, api: 2, slot: 'scratch', modes: ['answer'], stateVersion: 1 } });
          }
          if (!id && !judge) continue;
          if (!ref || !id || !judge) throw Error(q.id + ' 的随书作答缺少绑定');
          result.push({ sheet, q, start: starts[i], ref: { id, api: 2, slot: 'answer', modes: ['answer'], stateVersion: 1 } });
          result.push({ sheet, q, start: starts[i], ref: { ...judge, api: 2, slot: 'judge', modes: ['judge'], stateVersion: 1 } });
        }
      }
      q.children?.forEach(visit);
    }
    sheet.zones.forEach(visit);
  }
  return result;
}

export function toolIds(pack: ZonePack) {
  return toolScripts(pack).map(s => s.id);
}

export function toolScripts(pack: ZonePack) {
  const purpose = new Map<string, string>();
  for (const { ref: { id, api, modes } } of slots(pack)) {
    if (api !== 2) throw Error('逐问教具接口版本有误');
    if (purpose.has(id) && purpose.get(id) !== modes[0]) throw Error('教具、作答和判据不能共用脚本');
    purpose.set(id, modes[0]);
  }
  return [...purpose.keys()].map(id => ({ id, api: 2 as const }));
}

function bindings(pack: ZonePack, scripts: GuideTools['scripts']) {
  const byId = new Map(scripts.map(s => [s.id, s]));
  const seen = new Set<string>();
  const hashes = new Map<PackedZone, string>();
  return slots(pack).map(({ sheet, q, start, ref }) => {
    const { id, api, slot, modes, stateVersion } = ref;
    const file = byId.get(id), page = sheet.page, zone = q.id;
    const key = JSON.stringify([page, zone, start, slot]);
    if (!file || file.api !== api || seen.has(key)) throw Error(zone + ' 的随书教具缺失或绑定重复');
    if ('sha256' in ref && (ref.sha256 !== file.sha256 || ref.bytes !== file.bytes)) throw Error(zone + ' 的判据与脚本清单不符');
    seen.add(key);
    if (!hashes.has(q)) hashes.set(q, createHash('sha256').update(guideQuestionBytes(pack.content.source.sha256, sheet, q)).digest('hex'));
    return { page, zone, anchor: guideAnchor(sheet, q), questionSha256: hashes.get(q)!,
      hit: q.teacher?.paper && (slot === 'answer' || slot === 'judge') ? null : q.explanation!.methods[0].steps[start].hit ?? null,
      start, slot, id, api, modes, stateVersion, script: file.sha256 };
  });
}

export function toolIndex(unit: string, pack: ZonePack, scripts: GuideTools['scripts']) {
  const entries = bindings(pack, scripts);
  if (entries.length) return Buffer.from(JSON.stringify({ v: 1, source: pack.content.source.sha256, unit, bindings: entries }));
}

type File = { sha256: string; bytes: number };
function scriptFiles(tools: GuideTools) {
  const files = new Map<string, File>();
  for (const { sha256, bytes } of tools.scripts) files.set(sha256 + '.js', { sha256, bytes });
  return files;
}

export function toolFiles(tools: GuideTools) {
  const files = scriptFiles(tools);
  for (const { sha256, bytes } of tools.indexes) files.set(sha256 + '.json', { sha256, bytes });
  return files;
}

async function required(dir: string, name: string, ref: File) {
  const raw = await object(join(dir, name), ref);
  if (!raw) throw Error('随书教具或原题文件缺失或被改动');
  return raw;
}

export async function checkToolFiles(objects: string, tools: GuideTools) {
  const dir = join(objects, 'tools');
  if (!(await lstat(dir)).isDirectory()) throw Error('随书教具目录无效');
  for (const [name, ref] of toolFiles(tools)) {
    const raw = await required(dir, name, ref);
    if (name.endsWith('.js') && (!raw.toString().trim() || !Buffer.from(raw.toString()).equals(raw)))
      throw Error('随书教具须为 UTF-8 文本');
  }
}

export async function prepareGuideTools(objects: string, pack: ZonePack, release: GuideContents, receive: ReceiveGuideClip) {
  const tools = release.tools!;
  const ids = new Map(toolScripts(pack).map(s => [s.id, s.api]));
  if (ids.size !== tools.scripts.length || tools.scripts.some(s => ids.get(s.id) !== s.api))
    throw Error('随书教具清单与本册引用不符');
  const privateIds = new Set(slots(pack).filter(s => s.ref.modes[0] === 'judge').map(s => s.ref.id));
  const hidden = new Set(tools.scripts.filter(s => privateIds.has(s.id)).map(s => s.sha256));
  if (tools.scripts.some(s => !privateIds.has(s.id) && hidden.has(s.sha256))) throw Error('判据不能同时作为公开脚本');
  const dir = join(objects, 'tools');
  await cacheFiles(dir, scriptFiles(tools), receive);
  const seen = new Set<string>();
  for (const unit of release.units) {
    const raw = await required(objects, unit.sha256 + '.zones.json', unit);
    const original = parseZonePack(raw.toString());
    const expected = toolIndex(unit.id, original, tools.scripts);
    const index = tools.indexes.find(i => i.unit === unit.id);
    if (original.content.source.sha256 !== release.source || original.content.extractor !== release.extractor ||
        !!index !== !!expected)
      throw Error('随书教具绑定与本版单元不符');
    if (!expected || !index) continue;
    // 签名仍覆盖完整索引。由本代原单元逐字生成，首装、更新和修复均无需另取短链。
    await cacheRebuilt(dir, index.sha256 + '.json', index, expected);
    for (const { sheet, q, start, ref } of slots(original)) {
      const key = JSON.stringify([sheet.page, q.id, start, ref.slot]);
      if (seen.has(key)) throw Error('随书教具跨单元重复绑定');
      seen.add(key);
    }
  }
  await checkToolFiles(objects, tools);
}

export type ToolRequest = { page: number; zone: Zone; start: number | number[]; slot: string; mode: 'guide' | 'paper' | 'answer' };
export async function loadTeachingTool(objects: string, release: GuideContents, request: ToolRequest) {
  if (!['guide', 'paper', 'answer'].includes(request.mode)) return;
  const lookup = await boundScripts(objects, release, request);
  return lookup?.(request.start, request.slot, request.mode);
}

/** 家庭服务只按有签名的本问取判据。一次交卷复核一次单元和绑定表，同一判据只取一次正文。 */
export async function loadSheetJudges(objects: string, release: GuideContents, page: number, zone: Zone, starts: number[]) {
  const lookup = await boundScripts(objects, release, { page, zone });
  const scripts = new Map<number, string>();
  for (const start of starts) {
    const file = await lookup?.(start, 'judge', 'judge');
    if (!file) throw Error('随书判据与本问不符');
    scripts.set(start, file.source);
  }
  return scripts;
}

async function boundScripts(objects: string, release: GuideContents, { page, zone }: Pick<ToolRequest, 'page' | 'zone'>) {
  const tools = release.tools;
  if (!tools) return;
  const dir = join(objects, 'tools');
  if (!(await lstat(dir)).isDirectory()) throw Error('随书教具目录无效');
  const unit = release.units.find(u => u.parts?.questions.some(q => q.page === page && q.zone === zone.id));
  const index = tools.indexes.find(i => i.unit === unit?.id);
  if (!unit || !index) return;
  // 绑定表已由安装时的原稿逐字重建。访问时重新核验其签名摘要，不信任浏览器提供的教具名。
  const raw = await required(dir, index.sha256 + '.json', index);
  const entries: ReturnType<typeof bindings> = JSON.parse(raw.toString()).bindings;
  const unitRaw = await required(objects, unit.sha256 + '.zones.json', unit);
  // 安装时已按契约解析完整单元，此处只读取签名覆盖、且字节完全相同的原稿，避免为一次切问重验全单元。
  const original: ZonePack = JSON.parse(unitRaw.toString());
  const refs = slots(original).filter(s => s.sheet.page === page && s.q.id === zone.id);
  const q = refs[0]?.q;
  const program = release.programs?.find(p => p.page === page && p.zone === zone.id);
  if (!q || refs.some(r => r.q !== q) || program && program.unit !== unit.id ||
      !matchesGuideQuestion(release.source, refs[0].sheet, q, zone, program)) return;
  const scripts = new Map<string, string>();
  return async (requested: number | number[], slot: string, mode: ToolRequest['mode'] | 'judge') => {
    // 同题整组只读一次原稿。每问必须同时命中签名绑定和原始声明，且整组指向同一份程序。
    let file: GuideTools['scripts'][number] | undefined;
    for (const start of Array.isArray(requested) ? requested : [requested]) {
      const entry = entries.find(e => e.page === page && e.zone === zone.id && e.start === start && e.slot === slot &&
        e.modes.some(m => m === mode));
      const ref = refs.find(s => s.start === start && s.ref.slot === slot)?.ref;
      if (!entry || !ref || !ref.modes.some(m => m === mode) || ref.id !== entry.id) return;
      const script = tools.scripts.find(s => s.id === entry.id && s.api === entry.api && s.sha256 === entry.script);
      if (!script || file && file !== script ||
          'sha256' in ref && (ref.sha256 !== script.sha256 || ref.bytes !== script.bytes)) return;
      file = script;
    }
    if (!file) return;
    let source = scripts.get(file.sha256);
    if (!source) {
      source = (await required(dir, file.sha256 + '.js', file)).toString();
      scripts.set(file.sha256, source);
    }
    return { sha256: file.sha256, bytes: file.bytes, source, revision: release.revision };
  };
}
