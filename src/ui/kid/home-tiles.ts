/**
 * 首页入口的插图。原画的画幅为 150×210，在 assets/home.css 的格子里等比显示。
 * 册(课本、作业本、练习册)铺封面,不用这里的图(kid-page 的 coverArt);这里是其余入口的图：
 * - 方砖(TILE_ART,按老师的 mark 挑,三门主科各一套,别的老师用不带学科内容的一套):课本 = 书页,
 *   检查作业 = 作业本 + 放大镜(检查作业铺作业本时是封面,这张只给没铺作业本的),口语课 = 说话的气泡 + 孩子;
 *   英语的「课本」铺照片册「英语书」，「英语课本」和语数课本有 PDF 才出。
 * - 家长排的 activity(ACT_ART):按页底挑课本、照片册或练习册的图，其余用说话的气泡。
 * - 语文听写用两列田字格和一支笔，单词本卡的四线格由 card.css 绘制。
 * 都是 viewBox 0 0 150 210,铺满框;currentColor = 学科色(卡上的 --sc),浅色线是固定的米色 / 灰蓝。学科特色只在图里,点了和 activity 按钮一样(见 kid-page 的 pickButton)。
 */
import type { HomeTileId } from '../../schema/index.ts';
import type { BoardMarkId } from './board-mark.ts';

type TileArt = Record<HomeTileId, string>;

const SONG = 'font-family="Songti SC, STSong, serif"';
const ROUND = 'font-family="ui-rounded, -apple-system, sans-serif"';
const HAND = 'font-family="Chalkboard SE, Comic Sans MS, Marker Felt, sans-serif"';
const MONO = 'font-family="Menlo, monospace"';
const text = (x: number, y: number, s: string, size: number, font: string, fill: string, more = ''): string =>
  `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="${fill}" ${font}${more}>${s}</text>`;

/** 检查作业:竖的作业本(上沿几个环)写着两行,右下角学科色的放大镜;a、b 空 = 只有横线 */
const check = (a: string, b: string, size: number, font: string): string =>
  `<rect x="26" y="24" width="98" height="140" rx="5" fill="#fff" stroke="#d9b97a" stroke-width="1.5"></rect>` +
  `<path d="M44 25 V17 M62 25 V17 M80 25 V17 M98 25 V17" stroke="#b9a988" stroke-width="2.5" stroke-linecap="round"></path>` +
  `<path d="M36 62 H114 M36 94 H114 M36 126 H114" stroke="#ecdcb8" stroke-width="1.2"></path>` +
  (a ? `<text x="38" y="57" font-size="${size}" fill="#8f836c" ${font}>${a}</text>` : '<path d="M40 52 H96" stroke="#cdbf9f" stroke-width="3" stroke-linecap="round"></path>') +
  (b ? `<text x="38" y="89" font-size="${size}" fill="#8f836c" ${font}>${b}</text>` : '<path d="M40 84 H84" stroke="#cdbf9f" stroke-width="3" stroke-linecap="round"></path>') +
  '<circle cx="102" cy="150" r="20" fill="#ffffffd9" stroke="currentColor" stroke-width="4"></circle><path d="M116 164 L130 178" stroke="currentColor" stroke-width="6" stroke-linecap="round"></path>';

/** 口语课:上面一个说话的气泡(字按学科;空 = 三个点),下面一个孩子 */
const talk = (txt: string, size: number, font: string): string =>
  '<path d="M40 30 H110 A10 10 0 0 1 120 40 V82 A10 10 0 0 1 110 92 H78 L62 108 L66 92 H40 A10 10 0 0 1 30 82 V40 A10 10 0 0 1 40 30 Z" fill="#fff" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round"></path>' +
  (txt ? text(75, 61 + size * 0.36, txt, size, font, 'currentColor', ' font-weight="700"') : '<circle cx="60" cy="61" r="4" fill="currentColor"></circle><circle cx="75" cy="61" r="4" fill="currentColor"></circle><circle cx="90" cy="61" r="4" fill="currentColor"></circle>') +
  '<circle cx="66" cy="142" r="24" fill="#fbe3c8"></circle><path d="M38 190 C40 168 92 168 94 190 Z" fill="currentColor" opacity=".55"></path>' +
  '<circle cx="58" cy="139" r="2.4" fill="#5a4a3a"></circle><circle cx="74" cy="139" r="2.4" fill="#5a4a3a"></circle><path d="M60 150 Q66 155 72 150" fill="none" stroke="#5a4a3a" stroke-width="2" stroke-linecap="round"></path>';

/** 课本:竖的一页,夹一根学科色的书签(家长排的铺课本的 activity;课本方砖没有封面时兜底) */
const BOOK_PAGE = '<rect x="30" y="26" width="90" height="140" rx="3" fill="#fff" stroke="currentColor" stroke-width="2"></rect><path d="M44 52 H106 M44 68 H106 M44 84 H100 M44 100 H106 M44 116 H92 M44 132 H106" stroke="#d9b97a" stroke-width="3" stroke-linecap="round"></path><path d="M96 22 V60 L103 53 L110 60 V22" fill="currentColor"></path>';

const set = (c: string, t: string): TileArt => ({ textbook: BOOK_PAGE, englishTextbook: BOOK_PAGE, check: c, talk: t });

export const TILE_ART: Readonly<Record<BoardMarkId | 'plain', TileArt>> = {
  yuwen: set(check('天 地 人', '日 月 水', 14, SONG), talk('你好', 20, SONG)),
  shuxue: set(check('27+15', '= 42', 14, MONO), talk('3+4', 20, ROUND)),
  english: set(check('apple', 'pen', 14, HAND), talk('Hi!', 22, HAND)),
  // 别的老师:同样的一页、本子、一摞、气泡,不带学科内容
  plain: set(check('', '', 0, ROUND), talk('', 0, ROUND)),
};

/** 家长排的 activity 卡上的图:按这个 activity 往页上铺什么挑(按钮带的 base);练习册的按钮铺封面,这张只兜底 */
export const ACT_ART: Readonly<Record<'textbook' | 'talk' | 'workbook' | 'homework', string>> = {
  textbook: BOOK_PAGE,
  talk: talk('', 0, ROUND),
  workbook: '<rect x="30" y="26" width="90" height="140" rx="3" fill="#fff" stroke="currentColor" stroke-width="2"></rect><path d="M42 50 H86 M42 76 H72 M42 102 H72 M42 128 H72" stroke="#d9b97a" stroke-width="3" stroke-linecap="round"></path><g fill="none" stroke="#b9a988"><rect x="82" y="68" width="22" height="16"></rect><rect x="82" y="94" width="22" height="16"></rect><rect x="82" y="120" width="22" height="16"></rect></g>',
  homework: check('', '', 0, ROUND),
};

/** 语文听写入口：一张常横的田字格听写纸，学科色的页眉和格线，两格写着字，一支笔。 */
const DICT_ART = '<rect width="296" height="209" fill="#fffdf7"></rect><rect width="296" height="18" fill="currentColor" opacity=".16"></rect>' +
    '<g fill="#fff" stroke="currentColor" stroke-opacity=".55" stroke-width="1.4"><rect x="28" y="34" width="52" height="52"></rect><rect x="92" y="34" width="52" height="52"></rect><rect x="156" y="34" width="52" height="52"></rect><rect x="220" y="34" width="52" height="52"></rect>' +
    '<rect x="28" y="100" width="52" height="52"></rect><rect x="92" y="100" width="52" height="52"></rect><rect x="156" y="100" width="52" height="52"></rect><rect x="220" y="100" width="52" height="52"></rect></g>' +
    '<path d="M54 34 V86 M28 60 H80 M118 34 V86 M92 60 H144 M182 34 V86 M156 60 H208 M246 34 V86 M220 60 H272 M54 100 V152 M28 126 H80 M118 100 V152 M92 126 H144 M182 100 V152 M156 126 H208 M246 100 V152 M220 126 H272" stroke="currentColor" stroke-opacity=".25" stroke-width="1" stroke-dasharray="3 3"></path>' +
    '<text x="54" y="72" text-anchor="middle" font-size="34" fill="#3a3a3a" font-family="Kaiti SC,STKaiti,KaiTi,serif">春</text><text x="118" y="72" text-anchor="middle" font-size="34" fill="#3a3a3a" font-family="Kaiti SC,STKaiti,KaiTi,serif">风</text>' +
    '<g transform="translate(214 120) rotate(-38)"><rect x="0" y="-5" width="74" height="10" rx="2" fill="#e9b949"></rect><path d="M74 -5 L88 0 L74 5 Z" fill="#f3d9a6"></path><path d="M83 -2 L88 0 L83 2 Z" fill="#3a3a3a"></path><rect x="-9" y="-5" width="10" height="10" rx="2" fill="currentColor"></rect></g>';

/** 内联进孩子端页面:tileArt(mark, id)、actArt(base)、dictationArt() → 整个 <svg>(aria-hidden,字在左下角签的 .btx 里) */
export const HOME_TILES_JS = `
  var ART_SVG = function (body) { return '<svg viewBox="0 0 150 210" aria-hidden="true" focusable="false">' + body + '</svg>'; };
  var TILE_ART = ${JSON.stringify(TILE_ART)};
  var tileArt = function (mark, id) { var set = TILE_ART[mark] || TILE_ART.plain; return ART_SVG(set[id] || ''); };
  var ACT_ART = ${JSON.stringify(ACT_ART)};
  var actArt = function (base) { return ART_SVG(ACT_ART[base] || ACT_ART.talk); };
  var dictationArt = function () { return '<svg viewBox="0 0 296 209" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' + ${JSON.stringify(DICT_ART)} + '</svg>'; };
`;
