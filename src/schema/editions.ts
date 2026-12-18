/**
 * 教材版本表:小学(六三学制)语文、数学、英语、科学各有哪些版本,版本名照国家中小学智慧教育平台「教材」页的写法。
 * 用在册名「学科＋几年级＋上册或下册-版本」的版本一截:放课本时(cotutor textbook adopt)认出简称、拦下同名不同书;
 * 会员服务也按它对内容:表在本仓库,不连会员服务也能用,会员服务从 npm 包取同一份。
 *
 * 2026-12-03 照平台人工整理,开学前(8 月、1 月)再核一次;平台网址里的编号是它内部的,不当键。
 * 英语同一个简称对着几套书(人教版两位主编、外研社版三位),所以英语的版本名带主编;简称只认得出唯一一套时才放行。
 * 表里没有的版本照样能放(家长手里的书可能更旧或地方版),只提醒核对。
 */

export interface Edition {
  /** 平台上的版本名,册名里照这个写 */
  name: string;
  /** 家长、旧册名常用的别的叫法 */
  aliases?: readonly string[];
}

export const EDITIONS: Readonly<Record<string, readonly Edition[]>> = {
  语文: [
    { name: '统编版', aliases: ['人教统编版', '部编版', '人教版'] },
  ],
  数学: [
    { name: '人教版' },
    { name: '西南大学版', aliases: ['西师版', '西师大版'] },
    { name: '北京版' },
    { name: '北师大版' },
    { name: '冀教版' },
    { name: '苏教版' },
    { name: '青岛版' },
  ],
  英语: [
    { name: '北京版' },
    { name: '北师大版' },
    { name: '重庆大学版' },
    { name: '闽教版' },
    { name: '冀教版' },
    { name: '湘少版' },
    { name: '教科版（主编：龚亚夫）' },
    { name: '科普版' },
    { name: '辽宁师大版' },
    { name: '清华大学版' },
    { name: '人教版（主编：吴欣）' },
    { name: '鲁教湘教版' },
    { name: '陕旅版' },
    { name: '沪教版' },
    { name: '川教版' },
    { name: '外研社版（主编：刘兆义）' },
    { name: '译林版' },
    { name: '人教大同版' },
    { name: '粤教沪外教版' },
    { name: '外研社版（主编：孙有中）' },
    { name: '外研社版（主编：张祖春）' },
    { name: '人教版（主编：苗兴伟）' },
    { name: '接力社版' },
  ],
  科学: [
    { name: '大象社版' },
    { name: '粤教科技版', aliases: ['粤教版', '广东版'] },
    { name: '冀人版' },
    { name: '人教鄂教版' },
    { name: '湘科版' },
    { name: '苏教版' },
    { name: '教科版' },
    { name: '青岛版' },
  ],
};

/** 比对用:全角半角一样、空白不算、「主编：」可写可不写,「人教版(吴欣)」认作「人教版（主编：吴欣）」 */
const key = (s: string): string => s.normalize('NFKC').replace(/\s/g, '').replace(/主编:?/g, '');
/** 括号前那一截:「外研社版（主编：孙有中）」→「外研社版」 */
const base = (s: string): string => key(s).replace(/\(.*$/, '');

export type EditionMatch =
  /** 认出是表里的哪一套 */
  | { kind: 'known'; edition: Edition }
  /** 这一科有几套都叫这个,得写全 */
  | { kind: 'ambiguous'; choices: Edition[] }
  /** 这一科有表,但没有这个版本 */
  | { kind: 'unknown'; editions: readonly Edition[] }
  /** 这一科没有版本表(道德与法治、音乐……) */
  | { kind: 'no-table' };

/** 认册名里的版本:先比全名和别名,再比括号前的简称;简称对着不止一套就是 ambiguous */
export function matchEdition(subject: string, written: string): EditionMatch {
  const editions = EDITIONS[subject];
  if (!editions) return { kind: 'no-table' };
  const k = key(written);
  const exact = editions.find((e) => key(e.name) === k || e.aliases?.some((a) => key(a) === k));
  if (exact) return { kind: 'known', edition: exact };
  const short = editions.filter((e) => base(e.name) === k);
  if (short.length === 1) return { kind: 'known', edition: short[0] };
  if (short.length > 1) return { kind: 'ambiguous', choices: short };
  return { kind: 'unknown', editions };
}

/** 已放好的小学课本，按同一张版本表认学科、学期和版本别名。 */
export function bookEdition(name: string) {
  const m = /^(语文|数学|英语|科学)([一二三四五六])年级([上下])册-(.+)$/u.exec(name.replace(/\.pdf$/i, ''));
  if (!m) return null;
  const edition = matchEdition(m[1], m[4]);
  if (edition.kind !== 'known') return null;
  return { name: m[1] + m[2] + '年级' + m[3] + '册-' + edition.edition.name, subject: m[1],
    grade: '一二三四五六'.indexOf(m[2]) + 1, term: m[3], edition: edition.edition.name };
}

export const isTongbianChinese = (name: string): boolean => bookEdition(name)?.edition === '统编版' && name.startsWith('语文');

/** 校外英语按系列和级别命名。学校课本的版本简称仍须配年级、学期，不能走这条路略过主编。 */
export function englishSeriesTitle(name: string): string | null {
  const title = /^英语-([^\s./\\-](?:.*\S)?)$/u.exec(name.replace(/\.pdf$/i, ''))?.[1];
  if (!title || /年级|[上下]册|[/\\\p{Cc}]/u.test(title) || matchEdition('英语', title).kind !== 'unknown') return null;
  return title;
}
