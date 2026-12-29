/** 已安装的旧版独立作答。保留原指纹各字段的顺序，升级与回退时仍能识别上次编辑。 */
import type { MathLessonPlan } from '../../../schema/book-activity.ts';
import type { BookInk } from '../../../schema/lesson.ts';
import type { LinksSlot } from '../../../schema/book-answer.ts';
import { jsonDigest } from '../../../memory/textbook-pack.ts';
import { onRayScale, rayBase, readRay } from '../../../schema/legacy-math/protractor.ts';
import { readMatch } from '../../../schema/legacy-math/network.ts';
import { placeEntry, type PlaceKeys } from '../../../schema/legacy-math/place-value.ts';

export type PriorScope = { scope: string } & ({ base: number } | { links: LinksSlot } | { place: PlaceKeys });
export function previousState(control: PriorScope, ink: BookInk['ink']) {
  if ('place' in control) {
    const text = placeEntry(control.place, ink);
    if (text) return text.includes('□') ? 'partial' : 'complete';
  } else if ('links' in control) {
    const pairs = readMatch(control.links, ink);
    if (pairs) return pairs.length === control.links.split ? 'complete' : 'partial';
  } else {
    const ray = readRay(ink);
    if (ray && onRayScale(control.base, ray.direction)) return ray.joined ? 'complete' : 'partial';
  }
}

export function previousScopes(plan: MathLessonPlan, i: number, page: number, zone: string, source: string, generation?: string) {
  const scopes = new Map<string, PriorScope>();
  const { answer, prompt, crop, tool, blanks } = plan.parts[i];
  const cells = plan.groups.flat();
  // 旧版仅射线、连线和数位表使用独立编辑版本。
  if (!answer || !['ray', 'links', 'place'].includes(answer.views[0].kind)) return scopes;
  for (const [j, index] of plan.fields[i].entries()) {
    const id = page + '.' + cells[index];
    if (scopes.has(id)) throw Error('通用答格重复');
    const identity = [source, generation, page, zone, i, j, id, prompt, crop, answer];
    const slot = answer.slots[j], view = answer.views[0];
    if (slot.codec === 'place@1' && view.kind === 'place') {
      // 同一行可以有手写格或单选格，继续走原页的保存和交卷通道。
      const blank = blanks[j];
      if (blank.kind === 'placeKeys') scopes.set(id, { scope: jsonDigest([...identity, tool]), place: blank });
    } else if (slot.codec === 'links@1' && view.kind === 'links') scopes.set(id, { scope: jsonDigest(identity), links: slot });
    else if ((slot.codec === 'ray@1' || slot.codec === 'ray@2') && view.kind === 'ray')
      scopes.set(id, { scope: jsonDigest(identity), base: rayBase(slot.start, view.clockwise) });
    else throw Error('通用答格和控件不符');
  }
  return scopes;
}
