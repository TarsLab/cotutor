/**
 * 由家庭服务在打开原页、写格、核发凭据时核对格的身份。版本跟原件逐格保存，
 * 两课改不同格可合并。标点尚未连边也算一次写入，防止擦除后迟来的核对覆盖新笔。
 */
import { basename } from 'node:path';
import { activeZoneDir, installedZonesDir, withZoneWrite } from '../../memory/textbook-disk.ts';
import { jsonDigest } from '../../memory/textbook-pack.ts';
import { mathLessonPlan } from '../../schema/book-activity.ts';
import { pageZones } from '../../schema/book-squares.ts';
import { onRayScale, rayBase, readRay } from '../../schema/book-math-protractor.ts';
import type { AnswerBases, AnswerEdit } from '../../schema/book-answer.ts';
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

// 基线仅留在服务端。客户端仍只收到原有的版本摘要，不能自行指定一张更宽的尺面。
type AnswerScope = { scope: string; base: number };

export function answerScopes(source: string, page: number, generation?: string) {
  const scopes = new Map<string, AnswerScope>();
  for (const zone of pageZones(page)) {
    const plan = mathLessonPlan(zone);
    if (!plan?.parts.some(p => p.answer)) continue;
    const cells = plan.groups.flat();
    for (const [i, { answer, prompt, crop }] of plan.parts.entries()) {
      if (!answer) continue;
      for (const [j, index] of plan.fields[i].entries()) {
        const id = page + '.' + cells[index];
        if (scopes.has(id)) throw Error('通用答格重复');
        const scope = jsonDigest([source, generation, page, zone, i, j, id, prompt, crop, answer]);
        scopes.set(id, { scope, base: rayBase(answer.slots[0].start, answer.views[0].clockwise) });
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
export function editAnswer(sheet: StoredBookInk, id: string, { scope, base }: AnswerScope, ink: BookInk['ink'], edit?: AnswerEdit) {
  const line = readRay(ink);
  if (!edit || edit.scope !== scope || (ink.length && (!line || !onRayScale(base, line.direction)))) throw Error('通用答格或原笔不符');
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
