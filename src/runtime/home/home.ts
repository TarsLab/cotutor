/** 首页进门时的册封面、续课预览和 activity 铺页方式。 */
import type { Activity, ActivityBase, HomeTileId, Lesson } from '../../schema/index.ts';
import { BOOK_GAP } from '../../chalk/index.ts';

export function buttonWorkbook(act: Pick<Activity, 'params'>, params: Readonly<Record<string, string>>): string | null {
  const p = act.params.find((x) => x.type === '练习册');
  return p ? params[p.name]?.trim() || p.default || null : null;
}

/** 窗中央在本课第几张纸上。相对课首计数，合订本换了封面页数也不会串页。 */
export function homeSheetNumber(tops: readonly number[] | undefined, cut: number, view: readonly number[] | null, look?: Lesson['look']) {
  // 进入课本的第一帧与 book-stage-pages 一致。普通「看」优先，已看过的卡片保留孩子上次的窗。
  const box = look && (!look.card || !view) ? look.box : view;
  if (!tops || !box || tops.length < 2) return {};
  // 续课记录只有各页的起点。与 bookPageAt 一样，未裁页底时的页缝各归相邻页一半。
  const middle = (box[1] + box[3]) / 2 + (cut > 0 ? 0 : BOOK_GAP / 2);
  let sheet = 1;
  while (sheet < tops.length && tops[sheet] <= middle) sheet++;
  return sheet > 1 ? { sheet } : {};
}

export interface KidHomeLive {
  thread: string;
  image: string | null;
  lesson?: string;
  /** 课本当前目录键，区分同名课和同页第二篇 */
  entry?: string;
  /** 课内页序，从 1 起。第一页或未记下窗时省略。 */
  sheet?: number;
}

export type KidHomeButton =
  /** workbook = 挂的练习册(base: workbook 的 activity;孩子端点了就先铺那一册) */
  | ({ id: string; kind: 'start'; label: string; workbook?: string; courseware?: string; live?: KidHomeLive; cover?: KidCover } & ActivityLook)
  /** 小课堂:title / ms(课名、课长)由服务端读课包后补;base、listen 是看完照着聊的那个 activity 的(base 没写 = lecture) */
  | ({ id: string; kind: 'lecture'; label: string; bundle: string; title?: string; ms?: number; video?: true } & ActivityLook);

/**
 * 孩子端首页用的册封面与照片：
 * book = 课本。shelfImage 是孩子书架选用的二创图。image 始终是 PDF 第 1 页，缺时首页空闲画好交给服务端。
 * homework = 作业本,生成的(学科色 +「作业本」+ 最近一张照片和那天,一张都没有就只有字);workbook = 练习册,第一页的图
 */
export type KidCover =
  | { kind: 'book'; book: string; title: string; sub: string; image?: string; shelfImage?: string }
  | { kind: 'homework'; title: string; subject: string; image?: string; day?: string }
  | { kind: 'workbook'; image: string }
  | { kind: 'courseware'; image: string };

/** 「学到这儿」方砖:在学那一册的线停在哪。line = null 还没有线索。点开是改线的那一页，不开话题 */
export interface KidHomeLearned { line: { title: string | null; what: string | null; printed: number | null; why: string } | null }

/** 孩子端老师卡上常驻的一块方砖(HOME_TILES):label = activity 的名字 */
export interface KidHomeTile {
  id: HomeTileId;
  live?: KidHomeLive;
  label: string;
  /** 铺课本、作业本的方砖的封面 */
  cover?: KidCover;
  /** 点砖进门时铺的页，照片册在最后一张白纸上拍照。 */
  base?: ActivityBase;
  /** 一直听(头上的 listen: open):孩子端进去不用按着说 */
  listen?: 'open';
}

/** activity 头上孩子端进去前就要知道的:铺哪种页、一直听不听(方砖、activity 按钮、小课堂按钮都带) */
export interface ActivityLook { base?: ActivityBase; listen?: 'open' }
/** activity 文件头 → 孩子端要的那两样 */
export const activityLook = (a: { base?: string; listen?: string } | null | undefined): ActivityLook => ({ ...(a?.base === 'textbook' || a?.base === 'lecture' || a?.base === 'workbook' || a?.base === 'courseware' || a?.base === 'homework' ? { base: a.base } : {}), ...(a?.listen === 'open' ? { listen: 'open' as const } : {}) });
