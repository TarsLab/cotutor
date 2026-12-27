/**
 * 高年级原页动景的取景位置。书页与课后题留在原位，翻页时尽量保留上一页的插图。
 * 取景、裁纸和横滑共用同一份坐标，避免题目虽然露出，手指仍被动景接管。
 */
import type { LandscapeDesign } from '../../schema/index.ts';
import { ease } from './garden-art.ts';

type WindowOnPaper = {
  top?: number;
  bottom?: number;
  /** 正文和页脚配图之间的练习仍取原页。 */
  keep?: [number, number];
  anchor: number | ((distance: number) => number);
  /** 上页页脚最多可留下的高度。 */
  carry?: number;
  /** 从哪一行开始，尽量把下面的插图放进同一窗。 */
  below?: [number, number];
  avoid?: (x: number, local: number) => boolean;
  fold?: (local: number, lower: number) => number;
};

export const upperPaper: Partial<Record<LandscapeDesign['renderer'], WindowOnPaper[]>> = {
  // 五下第一批
  gondola:[
    { anchor:688, below:[418,1309], avoid:(x,local) => x < 652 && local > 1175, fold:(_local,lower) => 1-ease(968,1212,lower) },
    { anchor:0, bottom:565, carry:402, below:[228,560] },
  ],
  honeybee:[
    { anchor:0, below:[848,1356], avoid:(_x,local) => local > 1192, fold:(local) => ease(195,394,local) },
    { anchor:699, below:[689,1354], fold:(_local,lower) => 1-ease(978,1199,lower) },
    { anchor:366, bottom:990, below:[489,984] },
  ],
  racehorse:[
    { anchor:0, below:[631,1341], avoid:(_x,local) => local>1187, fold:(local) => ease(147,296,local) },
    { anchor:0, bottom:513, carry:208 },
  ],
  oxbow:[{ anchor:0, keep:[518,776], avoid:(x,local) => (local<517 && x>578 && local>262) || (local>=517 && local<1141), fold:(_local,lower) => 1-ease(1128,1346,lower) }],
  // 五下第二批
  icedisc:[{ anchor:695, top:686, avoid:(x,local) => x > 566 && local >= 951 && local < 1216 }],
  reedmoon:[
    { anchor:0, below:[845,1340], avoid:(x,local) => (local>1185 && x<637 || local>201 && local<320), fold:(local) => ease(194,360,local) },
    { anchor:741, keep:[1082,1231], carry:336, below:[775,1352], fold:(local) => ease(167,451,local) },
  ],
  mistfleet:[
    { anchor:0, below:[815,1339], avoid:(x,local) => local>1190 && x<650, fold:(local) => ease(120,315,local) },
    { anchor:88, fold:(local) => ease(403,672,local) },
    { anchor:370, bottom:978, carry:256, below:[421,974], fold:(_local,lower) => 1-ease(860,984,lower) },
  ],
  curtainfall:[
    { anchor:733, below:[449,1342], avoid:(_x,local) => (local>208 && local<317) || (local>754 && local<855), fold:(_local,lower) => 1-ease(870,1182,lower) },
    { anchor:246, avoid:(_x,local) => local>1187 },
    { anchor:0, bottom:1069, carry:364, below:[512,1058], fold:(local) => ease(133,398,local) },
  ],
  silkites:[
    { anchor:0, avoid:(_x,local) => (local>=182&&local<331) || local>1147, fold:(local) => ease(188,446,local) },
    { anchor:22, below:[766,1323], avoid:(x,local) => local>=647 && local<=726 && x>719, fold:(local) => ease(364,693,local) },
    { anchor:0, bottom:606, carry:313 },
  ],
  mast:[
    { anchor:0, below:[684,1324], avoid:(x,local) => local>1186 && x<770, fold:(local) => ease(207,374,local) },
    { anchor:0, bottom:645, carry:264, below:[410,646], fold:(_local,lower) => 1-ease(452,591,lower) },
  ],
  polder:[
    { anchor:720, below:[662,1336], avoid:(x,local) => local>1198 && local<1260 && x<761, fold:(_local,lower) => 1-ease(1016,1273,lower) },
    { anchor:753, keep:[333,1123], carry:353, avoid:(_x,local) => local>288 && local<1125, fold:(_local,lower) => 1-ease(990,1222,lower) },
  ],
  nile:[{ anchor:129, below:[821,1344], avoid:(x,local) => local < 310 || (local > 1221 && x<565), fold:(local) => ease(383,535,local) }],
  // 六上第一批
  grassland:[
    { anchor:687, below:[598,1297], avoid:(x,local) => (local>1182 && local<1281 && x<579), fold:(_local,lower) => 1-ease(793,1098,lower) },
    { anchor:687, carry:69, below:[591,1306], fold:(_local,lower) => 1-ease(836,1119,lower) },
    { anchor:0, bottom:567, carry:408, below:[379,562] },
  ],
  lakesquall:[{ anchor:688, top:669, avoid:(x,local) => local >= 998 && local < 1168 && x>571 }],
  bamboodoll:[
    { anchor:721, below:[625,1248], avoid:(x,local) => local>221 && local<514 || (local>1195 && x>126), fold:(_local,lower) => 1-ease(825,1081,lower) },
    { anchor:0, below:[682,1361], fold:(local) => ease(217,429,local) },
    { anchor:683, below:[669,1343], fold:(_local,lower) => 1-ease(859,1201,lower) },
    { anchor:0, bottom:430, carry:247 },
  ],
  draftmark:[{ anchor:719, keep:[651,1114], avoid:(x,local) => (local>=270 && x>655 && local<837) || (local>=638 && local<1115), fold:(_local,lower) => 1-ease(1094,1307,lower) }],
  // 六上第二批
  lilac:[
    { anchor:728, below:[619,1354], avoid:(x,local) => local>1271 && x<806, fold:(_local,lower) => 1-ease(870,1179,lower) },
    { anchor:0, bottom:855, carry:203 },
  ],
  nightpath:[{ anchor:d => d<.32 ? 0 : 207*ease(.32,.56,d), bottom:895, below:[409,886], avoid:(x,local) => x>651 && local>267 && local<717, fold:(_local,lower) => 1-ease(721,865,lower) }],
  palace:[
    { anchor:636, below:[545,1272], avoid:(_x,local) => local>199 && local<469, fold:(_local,lower) => 1-ease(810,1141,lower) },
    { anchor:728, below:[641,1331], fold:(_local,lower) => 1-ease(897,1192,lower) },
    { anchor:728, below:[641,1331], fold:(_local,lower) => 1-ease(897,1192,lower) },
    { anchor:728, below:[641,1331], avoid:(_x,local) => local>658 && local<818, fold:(_local,lower) => 1-ease(897,1192,lower) },
    { anchor:0, bottom:339, carry:343 },
  ],
  planet:[
    { anchor:0, below:[649,1340], avoid:(x,local) => local>1192 && x<805, fold:(local) => ease(172,386,local) },
    { anchor:0, bottom:460, carry:238 },
  ],
  fieldgate:[{ anchor:179, bottom:860, below:[222,858], avoid:(x,local) => (local>508 && local<650 && x>256 && x<692) || (x>541 && local<497), fold:(_local,lower) => 1-ease(704,811,lower) }],
  gears:[
    { anchor:710, below:[720,1341], avoid:(x,local) => local>1205 && x<617, fold:(_local,lower) => 1-ease(932,1198,lower) },
    { anchor:734, below:[720,1344], fold:(_local,lower) => 1-ease(926,1223,lower) },
    { anchor:749, keep:[546,1196], carry:60, avoid:(_x,local) => local>533 && local<1199, fold:(_local,lower) => 1-ease(1088,1346,lower) },
  ],
  melon:[
    { anchor:0, bottom:1025, avoid:(_x,local) => local>490 && local<688, fold:(local) => ease(215,397,local) },
    { anchor:714, carry:38, below:[590,1355], fold:(_local,lower) => 1-ease(809,1173,lower) },
    { anchor:711, carry:60, below:[660,1356], avoid:(x,local) => local>1175 && x<786, fold:(_local,lower) => 1-ease(857,1181,lower) },
    { anchor:0, bottom:460, carry:99 },
  ],
  reflections:[
    { anchor:727, below:[649,1354], avoid:(x,local) => local>1111 && local<1274 && x<819, fold:(_local,lower) => 1-ease(833,1145,lower) },
    { anchor:728, carry:237, below:[653,1353], avoid:(x,local) => local>1114 && local<1260 && x<694, fold:(_local,lower) => 1-ease(846,1134,lower) },
  ],
  // 六下第一批
  gander:[
    { anchor:0, below:[659,1317], avoid:(x,local) => (local>257 && local<464 && x>155 && x<927) || (local>1189 && x>117 && x<847), fold:(local) => ease(189,398,local) },
    { anchor:672, carry:63, below:[605,1339], fold:(_local,lower) => 1-ease(737,1091,lower) },
    { anchor:710, carry:89, below:[642,1342], fold:(_local,lower) => 1-ease(876,1135,lower) },
    { anchor:0, carry:66, below:[673,1342], fold:(local) => ease(198,384,local) },
    { anchor:723, carry:62, below:[613,1330], fold:(_local,lower) => 1-ease(878,1131,lower) },
    { anchor:722, carry:40, below:[622,1337], fold:(_local,lower) => 1-ease(861,1131,lower) },
  ],
  dayflow:[
    { anchor:0, below:[631,1331], avoid:(x,local) => local>1181 && x<598, fold:(local) => ease(178,399,local) },
    { anchor:0, bottom:737, carry:51 },
  ],
  springnight:[{ anchor:685, below:[287,1322], avoid:(x,local) => x>673 && local<635, fold:(_local,lower) => Math.max(0,Math.min(1,(1340-lower)/452)) }],
  distantgrass:[{ anchor:667, below:[287,1341], avoid:(x,local) => x>611 && local<596, fold:(_local,lower) => Math.max(0,Math.min(1,(1340-lower)/452)) }],
};

export function upperReading(page: WindowOnPaper, start: number, end: number, height: number, full: number) {
  const low = Math.max(0, end - height * .938);
  if (page.below && start > page.below[0] && height < full)
    return Math.max(low, Math.min(start - 65, page.below[1] - height * .96));
  if (page.carry && !low) return -Math.min(page.carry, height * .938 - end);
  if (page.top && start >= page.top && height < full)
    return Math.max(low, Math.min(page.top, start - 66));
  return low;
}
