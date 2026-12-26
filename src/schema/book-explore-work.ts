/**
 * 数学小调查、时间小书和连环画的手写页。按原题、小问、作品页分别命名，
 * 单元作品另按首页、作品和纸张命名。随本册原笔回读，擦画时不碰实测读数和答卷。
 */
import type { ExplorePart } from './book-explore-source.ts';

/** 仅这个保留前缀下的作品格可在单元不同课时共用。 */
export function projectCell(id: string, owner?: number) {
  return (owner === undefined || id.startsWith(owner + '.')) && /^[1-9]\d{0,3}\.作品册-[a-z][a-z0-9]{0,13}-[a-z][a-z0-9]{0,13}$/.test(id);
}

export function workCells(page: number, zone: string, part: number, work: NonNullable<ExplorePart['work']>) {
  const project = work.project;
  if (project) return project.sheets.map(key => ({
    drawing: project.owner + '.作品册-' + project.id + '-' + key, timer: undefined, play: undefined,
  }));
  const prefix = page + '.' + zone.replaceAll('.', '-') + '-作品' + (part + 1) + '-' + (work.program ? work.program.id + '-' : '');
  return work.pages.map((_, i) => ({ drawing: prefix + (i + 1),
    play: work.program ? prefix + (i + 1) + '-局' : work.play ? prefix + (i + 1) + (work.play === 'cards' ? '-翻卡' : '-转盘') : undefined,
    timer: work.seconds ? prefix + (i + 1) + '-计时' : undefined }));
}

// 估时活动按孩子按停的时刻读数。看秒针活动走到目标就停，后台节流不能把一分钟拉长。
export function measuredTime(started: number, now: number, seconds: number, blind?: boolean) {
  const elapsed = Math.max(0, now - started);
  const done = !blind && elapsed >= seconds * 1000;
  return { elapsed: done ? seconds * 1000 : elapsed, done };
}
export const showSeconds = (ms: number) => (Math.round(ms / 100) / 10).toFixed(1) + ' 秒';

// 留白也占位置。恢复时整行校验，避免改过圆的总数后把上次的颜色挪给另一个圆。
export function colorRow(count: number, stored: string) {
  return stored.length === count && /^[012]+$/u.test(stored)
    ? [...stored].map(Number) : Array.from({ length: count }, () => 0);
}
