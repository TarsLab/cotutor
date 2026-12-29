/**
 * 制包和安装按整册声明协商最低版本。新问只看随书协议，旧问按原槽位能力回查。
 * 兼容导出供既有制稿提交重建，新增答卷不在此处登记题型。
 */
import type { PackedZone, ZonePack } from './zone-pack.ts';
import { versions, answerLevel } from './legacy-math/answer-protocol.ts';
export * from './legacy-math/answer-protocol.ts';

export const SHEET_MIN_VERSION = '0.6.32';

// 单元制包、整册重建和家庭安装共用。旧题可以和新版同册，不能只看遇到的第一格。
export function packAnswerMinimum(packs: readonly ZonePack[]) {
  let highest = -1, current = false;
  function visit(q: PackedZone) {
    const a = q.teacher?.activity;
    if (a?.layout === 'mathLesson') for (const part of a.parts) {
      if (part.sheet) current = true;
      if (part.answer) highest = Math.max(highest, answerLevel(part.answer));
    }
    q.children?.forEach(visit);
  }
  for (const pack of packs) for (const page of pack.content.pages) page.zones.forEach(visit);
  return current ? SHEET_MIN_VERSION : highest < 0 ? undefined : versions[highest];
}

// 旧制稿提交重建时仍从这里判断是否使用第一批通用格。
export function usesAnswerProtocol(pack: ZonePack): boolean {
  return packAnswerMinimum([pack]) !== undefined;
}

export { AnswerBasesSchema, AnswerEditSchema, type AnswerBases, type AnswerEdit } from './book-answer-edit.ts';
