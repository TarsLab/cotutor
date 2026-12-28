/**
 * 制稿、签发、安装都从最终题稿重建同一份逐问绑定。更换程序只影响脚本和引用它的单元索引。
 * 家庭服务不运行代码。舞台只能凭当前题区、小问、位置和用途申请一份经过核对的正文。
 */
import { createHash } from 'node:crypto';
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import type { GuideRelease, PackedPage, PackedZone, Zone, ZonePack } from '../schema/index.ts';
import type { GuideTools } from '../schema/textbook-guides.ts';
import type { TeachingToolRef } from '../schema/book-teaching-tool.ts';
import type { ReceiveGuideClip } from './textbook-guide-audio.ts';
import { cacheFiles, object } from './textbook-guide-files.ts';
import { guideQuestionBytes } from './textbook-guide-parts.ts';
import { guideAnchor, parseZonePack } from './textbook-pack.ts';

type Slot = { sheet: PackedPage; q: PackedZone; start: number; ref: TeachingToolRef };
function slots(pack: ZonePack) {
  const result: Slot[] = [];
  for (const sheet of pack.content.pages) {
    function visit(q: PackedZone) {
      const activity = q.teacher?.activity;
      const refs = activity?.layout === 'mathLesson'
        ? activity.parts.map(({ tool, instrument }) => tool.kind === 'instrument' ? tool.ref : instrument)
        : q.explanation?.follow?.entries.map(entry => entry.kind === 'lesson' ? entry.stage?.instrument : undefined);
      if (refs?.some(Boolean)) {
        const steps = q.explanation?.methods[0].steps;
        const starts = steps?.flatMap((step, i) => !i || step.hit ? [i] : []);
        if (sheet.fallback || !starts || starts.length !== refs.length || pack.content.layout !== 'math')
          throw Error(q.id + ' 的随书教具缺少正式题稿或小问入口');
        for (const [i, ref] of refs.entries()) if (ref) result.push({ sheet, q, start: starts[i], ref });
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
  const scripts = new Map<string, TeachingToolRef['api']>();
  for (const { ref: { id, api } } of slots(pack)) {
    if (scripts.has(id) && scripts.get(id) !== api) throw Error('同一教具不能混用多个接口版本');
    scripts.set(id, api);
  }
  return [...scripts].map(([id, api]) => ({ id, api }));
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
    seen.add(key);
    if (!hashes.has(q)) hashes.set(q, createHash('sha256').update(guideQuestionBytes(pack.content.source.sha256, sheet, q)).digest('hex'));
    return { page, zone, anchor: guideAnchor(sheet, q), questionSha256: hashes.get(q)!,
      hit: q.explanation!.methods[0].steps[start].hit ?? null, start, slot, id, api, modes, stateVersion, script: file.sha256 };
  });
}

export function toolIndex(unit: string, pack: ZonePack, scripts: GuideTools['scripts']) {
  const entries = bindings(pack, scripts);
  if (entries.length) return Buffer.from(JSON.stringify({ v: 1, source: pack.content.source.sha256, unit, bindings: entries }));
}

type File = { sha256: string; bytes: number };
export function toolFiles(tools: GuideTools) {
  const files = new Map<string, File>();
  for (const { sha256, bytes } of tools.scripts) files.set(sha256 + '.js', { sha256, bytes });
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

export async function prepareGuideTools(objects: string, pack: ZonePack, release: GuideRelease, receive: ReceiveGuideClip) {
  const tools = release.tools!;
  const ids = new Map(toolScripts(pack).map(s => [s.id, s.api]));
  if (ids.size !== tools.scripts.length || tools.scripts.some(s => ids.get(s.id) !== s.api))
    throw Error('随书教具清单与本册引用不符');
  const dir = join(objects, 'tools');
  await cacheFiles(dir, toolFiles(tools), receive);
  await checkToolFiles(objects, tools);
  const seen = new Set<string>();
  for (const unit of release.units) {
    const raw = await required(objects, unit.sha256 + '.zones.json', unit);
    const original = parseZonePack(raw.toString());
    const expected = toolIndex(unit.id, original, tools.scripts);
    const index = tools.indexes.find(i => i.unit === unit.id);
    if (original.content.source.sha256 !== release.source || original.content.extractor !== release.extractor ||
        (index ? !expected?.equals(await required(dir, index.sha256 + '.json', index)) : expected))
      throw Error('随书教具绑定与本版单元不符');
    if (!expected) continue;
    for (const { sheet, q, start, ref } of slots(original)) {
      const key = JSON.stringify([sheet.page, q.id, start, ref.slot]);
      if (seen.has(key)) throw Error('随书教具跨单元重复绑定');
      seen.add(key);
    }
  }
}

export type ToolRequest = { page: number; zone: Zone; start: number; slot: string; mode: 'guide' | 'paper' };
export async function loadTeachingTool(objects: string, release: GuideRelease, request: ToolRequest) {
  const tools = release.tools;
  if (!tools) return;
  const { page, zone, start, slot, mode } = request;
  const dir = join(objects, 'tools');
  if (!(await lstat(dir)).isDirectory()) throw Error('随书教具目录无效');
  const unit = release.units.find(u => u.parts?.questions.some(q => q.page === page && q.zone === zone.id));
  const index = tools.indexes.find(i => i.unit === unit?.id);
  if (!unit || !index) return;
  // 绑定表已由安装时的原稿逐字重建。访问时重新核验其签名摘要，不信任浏览器提供的教具名。
  const raw = await required(dir, index.sha256 + '.json', index);
  const entries: ReturnType<typeof bindings> = JSON.parse(raw.toString()).bindings;
  const entry = entries.find(e => e.page === page && e.zone === zone.id && e.start === start && e.slot === slot &&
    e.modes.some(m => m === mode));
  if (!entry) return;
  const file = tools.scripts.find(s => s.id === entry.id && s.api === entry.api && s.sha256 === entry.script);
  if (!file) return;
  const unitRaw = await required(objects, unit.sha256 + '.zones.json', unit);
  // 安装时已按契约解析完整单元，此处只读取签名覆盖、且字节完全相同的原稿，避免为一次切问重验全单元。
  const original: ZonePack = JSON.parse(unitRaw.toString());
  const target = slots(original).find(s => s.sheet.page === page && s.q.id === zone.id && s.start === start && s.ref.slot === slot);
  if (!target || zone.kind !== target.q.kind || !isDeepStrictEqual(zone.box, target.q.box) ||
      !isDeepStrictEqual(zone.teacher, target.q.teacher) || !isDeepStrictEqual(zone.explanation, target.q.explanation)) return;
  const script = await required(dir, file.sha256 + '.js', file);
  return { sha256: file.sha256, bytes: file.bytes, source: script.toString(), revision: release.revision };
}
