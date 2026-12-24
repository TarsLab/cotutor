/**
 * 舞台上按笔画轮廓画的楷体字，和按住一个字弹出的田字格同一份数据（/api/kid/tianzige/<字>）。
 * 谁用：范字格和描红（./tian.tsx、./cell-desk.tsx）、作业本字卡（./homework-card.tsx）、语文跟学的题面和板书（./book-prose-picture.tsx）、口头题的印（./book-prose.tsx）。
 * 孩子照着写、照着看的字不用系统楷体。Safari 不让网页用系统后来下载的字体，指定「Kaiti SC」也只给宋体，笔画的样子就教错了
 * （2026-12-24 用 macOS 的 WebKit 照 Safari 的设置核过）。标点和数据里没有的字才用字体。
 */
import { memo, useEffect, useReducer } from 'react';
import { TIAN } from '../../shared/tian.ts';

export const KAI = "'Kaiti SC',STKaiti,KaiTi,serif";

/** 一个字的笔顺（hanzi-writer 的数据：1024 见方、y 向上；strokes 每笔轮廓，medians 每笔中线） */
export interface Hanzi { strokes: string[]; medians: number[][][] }
/** 取到的字。没有这个字是 null，还没取到就没有这一项 */
export type HanziMap = ReadonlyMap<string, Hanzi | null>;
const ready = new Map<string, Hanzi | null>(), asked = new Map<string, Promise<Hanzi | null>>();
/** 同一个字只取一次 */
export function hanziOf(ch: string): Promise<Hanzi | null> {
  let job = asked.get(ch);
  if (!job) {
    job = (/^\p{Script=Han}$/u.test(ch) ? fetch('/api/kid/tianzige/' + encodeURIComponent(ch)).then(r => r.ok ? r.json() as Promise<Hanzi> : null).catch(() => null)
      : Promise.resolve(null)).then(d => { ready.set(ch, d); return d; });
    asked.set(ch, job);
  }
  return job;
}

/** 备好这几个字，取到就重画。一帧里取到的几个只重画一次 */
export function useGlyphs(chars: string): HanziMap {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    let live = true, frame = 0;
    for (const ch of new Set(chars)) if (!ready.has(ch)) void hanziOf(ch).then(() => {
      if (live) frame ||= requestAnimationFrame(() => { frame = 0; refresh(); });
    });
    return () => { live = false; cancelAnimationFrame(frame); };
  }, [chars]);
  return ready;
}

/** 把笔画数据落到左上角在 (x, y)、边长 size 的字身里 */
export const hanziTransform = (x: number, y: number, size: number) => `translate(${x} ${y}) scale(${size / 1024}) translate(0 900) scale(1 -1)`;
/** 字身的上沿到基线，占字号的几成。照这个放，和字体排的字高低一致 */
const RISE = 900 / 1024;

/** 眼下已经取到的字，给画布用。它不能等，取不到就先用字体 */
export const glyphsNow = (): HanziMap => ready;

const outlines = new WeakMap<Hanzi, string>();
/** 整个字合成一条路径。各笔轮廓的走向一致，叠着的地方不会镂空（2026-12-24 核过全部 9574 个字） */
export const outline = (d: Hanzi) => {
  let s = outlines.get(d);
  if (!s) outlines.set(d, s = d.strokes.join(''));
  return s;
};

/** 一个字。x 是字的中线，y 是基线，同 textAnchor="middle" 的 text。还没取到时空着 */
export const HanziChar = memo(function HanziChar({ ch, data, x, y, size, fill, bold }: {
  ch: string; data: Hanzi | null | undefined; x: number; y: number; size: number; fill: string; bold?: boolean;
}) {
  if (data) return <path data-hanzi={ch} d={outline(data)} transform={hanziTransform(x - size / 2, y - size * RISE, size)} fill={fill}
    {...(bold ? { stroke: fill, strokeWidth: 26, strokeLinejoin: 'round' as const } : {})}/>;
  return data === null ? <text x={x} y={y} fontSize={size} fontFamily={KAI} fontWeight={bold ? 700 : 400} textAnchor="middle" fill={fill}>{ch}</text> : null;
});
/** 居中放进边长 side 的田字格，和课本印的范字、描红一样大 */
export const HanziInCell = ({ ch, data, side, fill }: { ch: string; data: Hanzi | null | undefined; side: number; fill: string }) => {
  const size = side * TIAN.body;
  return <HanziChar ch={ch} data={data} x={side / 2} y={(side - size) / 2 + size * RISE} size={size} fill={fill}/>;
};
