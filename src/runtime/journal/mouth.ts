/**
 * 嘴这一道的事件(按下、松手、接住、第几句开始放、打断)补进那一轮的 events.jsonl(Runner.noteEvent)。
 *   按下、松手、接住在脑起来之前,先攒着,等那一轮的老师进程起来(main:start)再按它的起点换成相对毫秒(负的)
 */
import type { RunEvent } from '../../schema/index.ts';

/** 嘴这一道的一条(没有 t;补进事件时按那一轮的起点换) */
export type MouthEvent = Extract<RunEvent, { lane: 'mouth' }> extends infer E ? (E extends RunEvent ? Omit<E, 't'> : never) : never;

export class MouthEvents {
  /** 每一轮老师进程起来的墙钟(换相对毫秒用)、日期 */
  private readonly runT0 = new Map<string, { t0: number; date: string }>();
  /** 还没到那一轮的(墙钟) */
  private pre: { at: number; ev: MouthEvent }[] = [];
  private readonly note: (date: string, job: string, event: RunEvent) => void;
  constructor(note: (date: string, job: string, event: RunEvent) => void) {
    this.note = note;
  }

  /** 记一条:那一轮起来了就补进它的事件,还不知道是哪一轮(job = null)就先攒着 */
  record(job: string | null, at: number, ev: MouthEvent): void {
    const r = job ? this.runT0.get(job) : undefined;
    if (job && r) this.note(r.date, job, { t: at - r.t0, ...ev } as RunEvent);
    else if (!job) this.pre.push({ at, ev });
  }

  /** 新起一轮的头几条(按下、松手…):攒着的换成这几条 */
  begin(evs: { at: number; ev: MouthEvent }[]): void {
    this.pre = evs;
  }

  /** 这一轮的老师进程起来了:攒着的按它的起点补进它的事件 */
  started(job: string, date: string, t0: number): void {
    this.runT0.set(job, { t0, date });
    for (const x of this.pre.splice(0)) this.record(job, x.at, x.ev);
  }

  /** 接住说完了:攒着的那条接住补上字 */
  caught(text: string): void {
    const c = [...this.pre].reverse().find((x) => x.ev.kind === 'catch');
    if (c && c.ev.kind === 'catch') c.ev.text = text;
  }
}
