/** 制包、签发和安装按全册题区核对随书答卷的最低播放器版本。观察小问同样需要跟学入口。 */
import type { PackedZone, ZonePack } from './zone-pack.ts';

export const SHEET_MIN_VERSION = '0.6.32';
export const INDEPENDENT_MIN_VERSION = '0.6.35';

export const GUIDANCE_MIN_VERSION = '0.6.37';

export function packAnswerMinimum(packs: readonly ZonePack[]) {
  function hasGuidance(zone: PackedZone): boolean {
    return !!zone.teacher?.guidance || !!zone.children?.some(hasGuidance);
  }
  if (packs.some(pack => pack.content.pages.some(page => page.zones.some(hasGuidance)))) return GUIDANCE_MIN_VERSION;
  function hasPaper(zone: PackedZone): boolean {
    return !!zone.teacher?.paper || !!zone.children?.some(hasPaper);
  }
  if (packs.some(pack => pack.content.pages.some(page => page.zones.some(hasPaper)))) return INDEPENDENT_MIN_VERSION;
  function hasSheet(zone: PackedZone): boolean {
    return zone.teacher?.activity?.layout === 'mathLesson' || !!zone.children?.some(hasSheet);
  }
  if (packs.some(pack => pack.content.pages.some(page => page.zones.some(hasSheet)))) return SHEET_MIN_VERSION;
}

export { AnswerBasesSchema, AnswerEditSchema, type AnswerBases, type AnswerEdit } from './book-answer-edit.ts';
