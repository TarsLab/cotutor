/** 首页册封面的学科底纹。字形由 board-mark-art.ts 提供，页面直接画轮廓。 */
import { canonicalSubject } from '../../schema/config.ts';
import { BOARD_MARK_ART } from './board-mark-art.ts';

export type BoardMarkId = keyof typeof BOARD_MARK_ART;

const BY_SUBJECT: Readonly<Record<string, BoardMarkId>> = { 语文: 'yuwen', 数学: 'shuxue', 英语: 'english' };

/** 这位老师的板上写什么:三门主科(含别名)各一个,别的 null(空着) */
export function boardMarkOf(subject: string | null | undefined): BoardMarkId | null {
  return BY_SUBJECT[canonicalSubject(subject) ?? ''] ?? null;
}

/** 学科字在首页封面上的位置、浓淡和高度比例。 */
export const BOARD_MARK_PLACE: Readonly<Record<BoardMarkId, { right: number; o: number; home: number }>> = {
  yuwen: { right: -0.07, o: 0.065, home: 0.75 },
  shuxue: { right: -0.07, o: 0.05, home: 0.62 },
  english: { right: 0.03, o: 0.05, home: 1 },
};

/** 字的墨色(暖一点的深褐,压在纸色上) */
export const BOARD_INK = '#4a3f2e';

const MARKS_JSON = JSON.stringify(
  Object.fromEntries(
    (Object.keys(BOARD_MARK_ART) as BoardMarkId[]).map((id) => {
      const a = BOARD_MARK_ART[id];
      const p = BOARD_MARK_PLACE[id];
      return [id, { w: a.w, h: a.h, d: a.d, right: p.right, o: p.o, home: p.home }];
    }),
  ),
);

/** markArt 给缺图的册封面生成学科字形。 */
export const BOARD_MARK_JS = `
  var BOARD_MARKS = ${MARKS_JSON};
  var markArt = function (t) {
    var m = t && t.mark ? BOARD_MARKS[t.mark] : null;
    if (!m) return '';
    return '<svg viewBox="0 0 ' + Math.round(m.w * 1000) + ' ' + Math.round(m.h * 1000) + '" aria-hidden="true" focusable="false" style="--bm-w:' + m.w + ';--bm-h:' + m.h + ';--bm-k:' + m.home + ';--bm-right:' + m.right + ';--bm-o:' + m.o + '"><path fill="currentColor" d="' + m.d + '"></path></svg>';
  };
`;
