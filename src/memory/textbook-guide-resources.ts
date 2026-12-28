/**
 * 制稿、上架与家庭安装共用随书教具和动景的绑定。签名只给出摘要，绑定还要在实际单元里重建。
 * 家庭按册缓存媒体，使用时只在当前安装代的题区或题名取件，不接受浏览器指定文件名或摘要。
 */
import { createHash } from 'node:crypto';
import { lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { usesAbacus } from '../schema/book-explore-abacus.ts';
import { BookInstrumentSchema } from '../schema/book-instrument.ts';
import { checkSceneLayers, SceneLayersSchema } from '../schema/scene-layers.ts';
import type { BookScene, GuideRelease, PackedZone, ZonePack } from '../schema/index.ts';
import type { GuideResource } from '../schema/textbook-guides.ts';
import type { ReceiveGuideClip } from './textbook-guide-audio.ts';
import { cacheFiles, object } from './textbook-guide-files.ts';
import { guideAnchor, parseZonePack } from './textbook-pack.ts';

type Ref = Pick<GuideResource, 'sha256' | 'bytes'>;
type Read = (sha256: string) => Buffer;
const media = ['ink', 'far', 'near'] as const;

export function resourceFiles(resources: GuideResource[]) {
  const map = new Map<string, Ref>();
  for (const { sha256, bytes, assets } of resources) {
    map.set(sha256 + '.json', { sha256, bytes });
    if (assets) for (const k of media) map.set(assets[k].sha256 + (k === 'ink' ? '.png' : '.mp3'), assets[k]);
  }
  return map;
}

export function resourceTargets(kind: GuideResource['kind'], units: { id: string }[], packs: ZonePack[]) {
  const targets: GuideResource['targets'] = [];
  let scene: BookScene | undefined;
  for (const [i, pack] of packs.entries()) for (const sheet of pack.content.pages) {
    const unit = units[i].id, page = sheet.page;
    if (sheet.scene?.design.renderer === kind) {
      scene = sheet.scene;
      const { zone, anchor, entry } = scene;
      targets.push({ unit, page, zone, anchor, entry });
    }
    if (kind !== 'abacus' && kind !== 'clock') continue;
    const visit = (q: PackedZone) => {
      const activity = q.teacher?.activity;
      if (activity?.layout === 'explore' && activity.parts.some(p => kind === 'abacus' ? usesAbacus(p) : p.tool.kind === kind))
        targets.push({ unit, page, zone: q.id, anchor: guideAnchor(sheet, q) });
      q.children?.forEach(visit);
    };
    sheet.zones.forEach(visit);
  }
  if (!targets.length || scene && targets.length !== 1) throw Error(kind + ' 未对应本册题区或唯一动景');
  return { targets, scene };
}

function checked(ref: Ref, read: Read) {
  const bytes = read(ref.sha256);
  if (bytes.length !== ref.bytes || createHash('sha256').update(bytes).digest('hex') !== ref.sha256)
    throw Error('随书资源与清单不符');
  return bytes;
}

function instrument(raw: unknown, kind: string) {
  const value = BookInstrumentSchema.parse(raw);
  if (value.kind !== kind) throw Error('题区和教具不符');
  return value;
}

function landscape(raw: unknown, r: GuideResource, scene: BookScene, read: Read) {
  const layers = SceneLayersSchema.parse(raw);
  const [t] = r.targets;
  if ((layers.v === 3) !== (r.animation === 3) || !r.assets || layers.renderer !== r.kind || r.kind !== scene.design.renderer || t.entry !== scene.entry ||
      t.page !== scene.page || t.zone !== scene.zone || t.anchor !== scene.anchor) throw Error('动景与本课不符');
  checkSceneLayers(layers, scene.design);
  for (const k of media) {
    const data = checked(r.assets[k], read);
    if (r.assets[k].sha256 !== scene.assets[k] || !(k === 'ink' ?
        data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) :
        data.toString('ascii', 0, 3) === 'ID3' || data[0] === 255 && (data[1] & 224) === 224))
      throw Error('图集或环境声与源稿不符');
  }
  return layers;
}

export function checkGuideResources(release: GuideRelease, packs: ZonePack[], read: Read) {
  if (packs.length !== release.units.length || packs.some(p => p.content.source.sha256 !== release.source ||
      p.content.extractor !== release.extractor)) throw Error('随书资源原件或单元不符');
  for (const r of release.resources ?? []) {
    const { targets, scene } = resourceTargets(r.kind, release.units, packs);
    if (!isDeepStrictEqual(targets, r.targets)) throw Error(r.kind + ' 引用和底页不符');
    const raw = JSON.parse(checked(r, read).toString('utf8'));
    if (scene) landscape(raw, r, scene, read);
    else instrument(raw, r.kind);
  }
}

export async function loadResourceFiles(objects: string, resources: GuideResource[]) {
  const dir = join(objects, 'resources');
  if (!(await lstat(dir)).isDirectory()) throw Error('随书资源目录无效');
  const data = new Map<string, Buffer>();
  for (const [name, ref] of resourceFiles(resources)) {
    const raw = await object(join(dir, name), ref);
    if (!raw) throw Error('随书资源缺失或已损坏');
    data.set(ref.sha256, raw);
  }
  return (sha256: string) => data.get(sha256)!;
}

export async function prepareGuideResources(objects: string, release: GuideRelease, receive: ReceiveGuideClip) {
  const packs = [];
  for (const unit of release.units) {
    const raw = await object(join(objects, unit.sha256 + '.zones.json'), unit);
    if (!raw) throw Error('随书资源缺少原单元');
    packs.push(parseZonePack(raw.toString('utf8')));
  }
  await cacheFiles(join(objects, 'resources'), resourceFiles(release.resources!), receive);
  checkGuideResources(release, packs, await loadResourceFiles(objects, release.resources!));
}

export async function readInstrument(objects: string, r: GuideResource) {
  const read = await loadResourceFiles(objects, [r]);
  return instrument(JSON.parse(read(r.sha256).toString('utf8')), r.kind);
}

export async function readSceneResources(objects: string, r: GuideResource, scene: BookScene) {
  const read = await loadResourceFiles(objects, [r]);
  const layers = landscape(JSON.parse(read(r.sha256).toString('utf8')), r, scene, read);
  const data = (k: typeof media[number]) => (k === 'ink' ? 'data:image/png;base64,' : 'data:audio/mpeg;base64,')
    + read(r.assets![k].sha256).toString('base64');
  return { version: 1, ink: data('ink'), far: data('far'), near: data('near'), design: scene.design, page: scene.page, layers };
}
