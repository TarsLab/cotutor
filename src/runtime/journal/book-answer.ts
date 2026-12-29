/**
 * 由家庭服务在打开原页、写格、核发凭据时核对格的身份。版本跟原件逐格保存，
 * 两课改不同格可合并。标点尚未连边也算一次写入，防止擦除后迟来的核对覆盖新笔。
 */
import type { SheetRecord } from '../../schema/book-sheet.ts';
import { sheetRecord } from '../../schema/book-sheet-record.ts';
import { basename } from 'node:path';
import { activeZoneDir, installedZonesDir, withZoneWrite } from '../../memory/textbook-disk.ts';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { mathLessonPlan } from '../../schema/book-activity.ts';
import { pageZones } from '../../schema/book-squares.ts';
import { onRayScale, rayBase, readRay } from '../../schema/book-math-protractor.ts';
import { readMatch } from '../../schema/book-math-network.ts';
import { placeEntry, type PlaceKeys } from '../../schema/book-math-place-value.ts';
import type { AnswerBases, AnswerEdit, LinksSlot } from '../../schema/book-answer.ts';
import type { BookInk, StoredBookInk } from '../../schema/lesson.ts';

export async function answerGeneration(root: string, source: string) {
  const dir = installedZonesDir(root, source);
  const active = await activeZoneDir(dir);
  return active === dir ? undefined : basename(active);
}

// 持锁时间只含本机校验与落盘。等待操作或识别时不锁定整册。
export function withAnswerGeneration<T>(root: string, source: string, run: () => Promise<T>) {
  return withZoneWrite(installedZonesDir(root, source), run);
}

// 写入和交卷都按家庭服务读到的声明解码。客户端的编辑版本只带摘要，不能自行更换分组和尺面。
type AnswerScope = { scope: string } & ({ base: number } | { links: LinksSlot } | { place: PlaceKeys } | { record: SheetRecord });

/** 无返回值是非法原笔。合法但未配齐、未连边的格可以保存，不能交卷。 */
export function answerInkState(control: AnswerScope, ink: BookInk['ink']) {
  if (!ink.length) return 'empty';
  if ('record' in control) {
    const state = sheetRecord(control.record, ink);
    return state && (state.complete ? 'complete' : 'partial');
  }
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

export function answerScopes(source: string, page: number, generation?: string) {
  const scopes = new Map<string, AnswerScope>();
  for (const zone of pageZones(page)) {
    const plan = mathLessonPlan(zone);
    if (!plan?.parts.some(p => p.answer || p.sheet)) continue;
    const cells = plan.groups.flat();
    for (const [i, { answer, prompt, crop, tool, blanks, sheet }] of plan.parts.entries()) {
      if (sheet) {
        for (const [j, record] of blanks.entries()) {
          if (record.kind !== 'record' || !record.sync) continue;
          const id = page + '.' + cells[plan.fields[i][j]];
          if (scopes.has(id)) throw Error('通用答格重复');
          const scope = jsonDigest([source, generation, page, zone, i, j, id, prompt, crop, sheet, record]);
          scopes.set(id, { scope, record });
        }
        continue;
      }
      // 旧版仅射线、连线和数位表使用独立编辑版本。
      if (!answer || !['ray', 'links', 'place'].includes(answer.views[0].kind)) continue;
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
    }
  }
  return scopes;
}

export function answerBases(scopes: ReadonlyMap<string, AnswerScope>, sheet: StoredBookInk): AnswerBases {
  return Object.fromEntries(Array.from(scopes, ([id, { scope }]) => {
    const edit = sheet.answerEdits?.[id];
    return [id, { scope, revision: edit?.revision ?? 0, ...(edit && { parent: edit.nonce }) }];
  }));
}

/** 只在原页写队列中调用。未通过时不改原页和课状态。重发最后一笔不重复计数或撤回凭据。 */
export function editAnswer(sheet: StoredBookInk, id: string, control: AnswerScope, ink: BookInk['ink'], edit?: AnswerEdit) {
  const { scope } = control;
  if (!edit || edit.scope !== scope || !answerInkState(control, ink)) throw Error('通用答格或原笔不符');
  const last = sheet.answerEdits?.[id];
  if (last?.nonce === edit.nonce) {
    if (last.scope !== scope || last.revision !== edit.revision + 1 || last.parent !== edit.parent ||
        JSON.stringify(sheet.cells[id] ?? []) !== JSON.stringify(ink)) throw Error('重复的编辑编号');
    return { scope, revision: last.revision, parent: last.nonce };
  }
  if ((last?.revision ?? 0) !== edit.revision || last?.nonce !== edit.parent) throw Error('答格已改动');
  const revision = edit.revision + 1;
  (sheet.answerEdits ??= {})[id] = { ...edit, revision };
  return { scope, revision, parent: edit.nonce };
}
