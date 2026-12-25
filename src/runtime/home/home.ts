/** 首页进门时的册封面、续课预览和 activity 铺页方式。 */
import type { Activity, ActivityBase, HomeTileId } from '../../schema/index.ts';

export function buttonWorkbook(act: Pick<Activity, 'params'>, params: Readonly<Record<string, string>>): string | null {
  const p = act.params.find((x) => x.type === '练习册');
  return p ? params[p.name]?.trim() || p.default || null : null;
}

export interface KidHomeLive {
  thread: string;
  image: string | null;
  pdf?: { book: string; page: number; cut: number };
  lesson?: string;
}

export type KidHomeButton =
  /** workbook = 挂的练习册(base: workbook 的 activity;孩子端点了就先铺那一册) */
  | ({ id: string; kind: 'start'; label: string; workbook?: string; courseware?: string; live?: KidHomeLive; cover?: KidCover } & ActivityLook)
  /** 小课堂:title / ms(课名、课长)由服务端读课包后补;base、listen 是看完照着聊的那个 activity 的(base 没写 = lecture) */
  | ({ id: string; kind: 'lecture'; label: string; bundle: string; title?: string; ms?: number; video?: true } & ActivityLook);

/**
 * 孩子端首页用的册封面与照片：
 * book = 课本,PDF 第 1 页(孩子端首页画了交上来的,src/memory/textbook-cover.ts;还没有 image 就先画学科色 + title、sub 的占位,空闲时画 book 那一册);
 * homework = 作业本,生成的(学科色 +「作业本」+ 最近一张照片和那天,一张都没有就只有字);workbook = 练习册,第一页的图
 */
export type KidCover =
  /** school = 这一册夹着书签(学校进度):封面下沿露一截红尾巴 */
  | { kind: 'book'; book: string; title: string; sub: string; image?: string; school?: true }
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
