/**
 * 原页动景的取景位置。书页与课后题留在原位，翻页时尽量保留上一页的插图。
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
  carry?: number | ((start: number) => number);
  /** 从哪一行开始，尽量把下面的插图放进同一窗。一页有多幅插图时按句子所在行取画面底边。 */
  below?: [number, number | ((start: number) => number)];
  avoid?: (x: number, local: number) => boolean;
  fold?: (local: number, lower: number) => number;
};

export const upperPaper: Partial<Record<LandscapeDesign['renderer'], WindowOnPaper[]>> = {
  // 第一单元。合篇上下两首各守自己的原画边界，保留行间注释和练习点读。
  cosmos:[{ top:82, bottom:1414, anchor:692 }],
  sunglyphs:[{
    top:212, bottom:1276, anchor:d => glyphRows[Math.min(3, Math.floor(d*4))],
    avoid:(x,y) => glyphAt(x,y) < 0,
  }],
  plumsoul:[
    { top:45, bottom:1364, anchor:d => d < .2 ? 287 : 1253, below:[718,1364],
      avoid:(x,y) => y < 389 ? x < 567 : y < 1194 || x < 468 },
    { top:621, bottom:1229, anchor:863, below:[310,1229], avoid:x => x < 423 },
    { top:951, bottom:1414, anchor:1161, carry:y => y < 312 ? 610 : 0,
      below:[510,1414], avoid:(x,y) => x < 140 && y > 1285 },
  ],
  seasons:[
    { top:82, bottom:1284, anchor:679, avoid:(_x,y) => y < 317 },
    { bottom:710, anchor:311, avoid:(x,y) => x < 144 || x > 886 || y > 509 },
  ],
  schoolyard:[
    { bottom:1414, anchor:843, below:[452,1344], avoid:(_x,y) => y < 708 },
    { bottom:1414, anchor:840, below:[497,1368], avoid:(x,y) => x >= 81 && x <= 840 && y >= 371 && y <= 881 },
  ],
  willow:[{ bottom:1414, anchor:665 }],
  springswifts:[{ bottom:692, anchor:406, avoid:(x,y) => x > 603 && y < 404 }],
  peachducks:[{ top:696, bottom:1414, anchor:1048, avoid:(x,y) => x > 596 && y < 1080 || x > 492 && x < 766 && y < 1192 }],
  plumfield:[{ bottom:698, anchor:345 }],
  thatched:[{ bottom:600, anchor:295 }],
  mulberry:[{ bottom:686, anchor:337 }],
  frogpond:[{ top:82, bottom:1414, anchor:930, below:[300,1210] }],
  flowerschool:[{ bottom:1414, anchor:698 }],
  mooncourt:[{ bottom:544, anchor:260, avoid:(x,y) => x > 612 && y > 263 }],
  calfmeadow:[{ top:76, bottom:1046, anchor:d => 360 + 405*d }],
  mistmoor:[{ bottom:669, anchor:337, avoid:(x,y) => y < 177 || x > 592 && y > 457 }],
  palacewillow:[{ top:82, bottom:644, anchor:347, avoid:(x,y) => x > 652 && y > 235 }],
  starloom:[{ top:646, bottom:1414, anchor:1020, avoid:(x,y) => x > 652 && y > 788 && y < 1260 }],
  insectnotes:[
    { top:324, bottom:746, anchor:541, avoid:(x,y) => x > 520 || x > 338 && y > 463 },
    { bottom:1014, anchor:d => d < .5 ? 191 : 907, carry:84,
      avoid:(x,y) => y < 363 ? x < 692 || y < 39 : y < 811 },
    // 独角仙拉车的两行续文在下一张纸的页首，读到蚂蚱才放开上一页。
    { top:191, bottom:1100, anchor:349, carry:y => y < 191 ? 690 : 0,
      avoid:(x,y) => y > 528 || x < 449 || x < 679 && y > 409 },
  ],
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
  // 六下第二批
  newyear:[
    { anchor:0, below:[655,1337], avoid:(x,local) => local>1194 && x<857, fold:(local) => ease(229,456,local) },
    { anchor:0, carry:24, below:[702,1324], avoid:(x,local) => local<514 && local>391 && x>585, fold:(local) => ease(217,502,local) },
    { anchor:720, carry:168, below:[671,1342], fold:(_local,lower) => 1-ease(849,1218,lower) },
    { anchor:727, carry:49, below:[623,1333], fold:(_local,lower) => 1-ease(857,1231,lower) },
    { anchor:667, keep:[316,534], carry:117, below:[91,1003], avoid:(_x,local) => local>298 && local<586, fold:(_local,lower) => 1-ease(815,1336,lower) },
  ],
  porridge:[
    { anchor:0, below:[572,1341], avoid:(x,local) => local>1191 && x<791, fold:(local) => ease(146,243,local) },
    { anchor:719, carry:158, below:[618,1341], fold:(_local,lower) => 1-ease(891,1194,lower) },
    { anchor:721, keep:[292,928], carry:80, below:[88,1329], avoid:(_x,local) => local>262 && local<946, fold:(_local,lower) => 1-ease(1099,1289,lower) },
  ],
  shipwreck:[
    { anchor:716, below:[558,1338], avoid:(x,local) => (local>1180 && x<838)|| (local>178 && local<289 && x>163 && x<945), fold:(_local,lower) => 1-ease(871,1181,lower) },
    { anchor:0, carry:56, below:[686,1348], fold:(local) => ease(288,504,local) },
    { anchor:719, carry:92, below:[632,1336], avoid:(x,local) => local>666 && local<820 && x<355, fold:(_local,lower) => 1-ease(833,1176,lower) },
    { anchor:0, carry:97, below:[740,1348], fold:(local) => ease(234,493,local) },
    { anchor:718, carry:94, below:[625,1332], fold:(_local,lower) => 1-ease(772,1132,lower) },
    { anchor:733, carry:125, below:[678,1345], avoid:(x,local) => local>104 && local<1134 && x>109 && x<938, fold:(_local,lower) => 1-ease(857,1179,lower) },
    { anchor:0, bottom:455, carry:183, avoid:(_x,local) => local>433 },
  ],
  sunday:[
    { anchor:721, below:[621,1338], avoid:(x,local) => local>1183 && x<757, fold:(_local,lower) => 1-ease(822,1172,lower) },
    { anchor:0, carry:60, below:[694,1356], fold:(local) => ease(281,579,local) },
    { anchor:682, carry:72, below:[204,1341], fold:(_local,lower) => 1-ease(836,1292,lower) },
    { anchor:0, bottom:445, carry:188, avoid:(_x,local) => local>424 },
  ],
  rockbamboo:[{ anchor:d => 463*ease(.247,.474,d)-353*ease(.566,.756,d), below:[228,957], avoid:(x,local) => (local>682 && x<813) || (local>357 && local<509 && x>617), fold:(_local,lower) => 1-ease(736,1084,lower) }],
  homeward:[{ anchor:d => 65+614*ease(.331,.538,d), below:[454,1341], avoid:(x,local) => x>615 && local<895, fold:(_local,lower) => 1-ease(878,1320,lower) }],
  fishers:[{ anchor:675, below:[279,1339], avoid:(x,local) => x>622 && local<584, fold:(_local,lower) => Math.max(0,Math.min(1,(1340-lower)/452)) }],
  apricot:[{ anchor:675, below:[279,1339], avoid:(x,local) => x>622 && local<584, fold:(_local,lower) => Math.max(0,Math.min(1,(1340-lower)/452)) }],
  // 一上第一批
  pebbles:[
    { anchor:530, below:[441,1198], avoid:(x,local) => (local>280 && local<481 && x>103) || (local<198 && x>390 && x<710) || (local>1224 && x<496), fold:(_local,lower) => 1-ease(689,1190,lower) },
    { anchor:0, bottom:432, carry:722, avoid:(_x,local) => local<420 },
  ],
  lotusfish:[{ anchor:718, below:[376,1360], fold:(_local,lower) => 1-ease(1095,1306,lower) }],
  sunshadow:[{ anchor:d => 83+558*ease(.429,.57,d), below:[687,1214], avoid:(x,local) => (x>473 && local>240 && local<615) || (x<473 && local>737 && local<1103) || local>1217 }],
  gooseline:[{ anchor:0, below:[412,1130], avoid:(x,local) => (local<270 && x>318 && x<671) || (local>1185 && x<684), fold:(local) => ease(41,220,local) }],
  // 一上第二批
  moonboat:[{ anchor:0, bottom:680, avoid:(x,local) => local<71 && x<335 || (local>126 && local<236 && x>229 && x<714) }],
  snowprints:[{ anchor:d => 765*ease(.67,.9,d), below:[718,1338], avoid:(x,local) => (local<278 && x>226 && x<852) || (local>1214 && x<611), fold:(local) => ease(157,393,local) }],
  rainpair:[{ anchor:d => 721*ease(.345,.584,d), below:[584,1342], avoid:(x,local) => local<249 && local>94 && x>301 && x<711 || local>1215 && x<505, fold:(local) => ease(70,623,local) }],
  seasonwheel:[
    { anchor:d => 638*ease(.205,.681,d), avoid:(x,local) => (local<196 && x>320 && x<716) || (local>521 && local<841 && x>549) || (local>870 && x<405) },
    { anchor:0, bottom:529, avoid:(x,local) => x>429 || local>508 },
  ],
  tails:[
    { anchor:d => 140+484*ease(.272,.616,d), avoid:(x,local) => (local<238 && x>301 && x<709) || (local<95 && x>715) || (local>1206 && x<454) },
    { anchor:0, bottom:463, avoid:(x,local) => x<486 || local>455 },
  ],
  couplets:[{ anchor:0, bottom:632, avoid:(x,local) => local<78 && x>671 }],
  groves:[{ anchor:d => 235+303*ease(.438,.862,d), below:[367,1192], avoid:(x,local) => local>1218 && x<508, fold:(local) => ease(103,327,local) }],
  dayarc:[{ anchor:457, below:[414,1094], avoid:(x,local) => local>1000 && x>604 || (local>1215 && x<529), fold:(_local,lower) => 1-ease(647,1028,lower) }],
  // 一下第一批
  lotusleaf:[
    { anchor:184, avoid:(x,local) => (local<207 && x>259 && x<793) || (local>731 && local<904 && x>596) || local>1218, fold:(local) => ease(208,557,local) },
    { anchor:618, below:[82,1197], avoid:(_x,local) => local<476, fold:(_local,lower) => 1-ease(640,1256,lower) },
  ],
  stormsigns:[
    { anchor:202, avoid:(x,local) => local<214 && x>311 && x<774 || local>902, fold:(local) => ease(91,517,local) },
    { anchor:61, avoid:(_x,local) => local>656, fold:(local) => ease(66,533,local) },
    { anchor:710, below:[75,1326], avoid:(_x,local) => local<730 || local>1308, fold:(_local,lower) => 1-ease(642,1317,lower) },
  ],
  duckweed:[{ anchor:678, below:[478,1286], avoid:(x,local) => local<269 && x>211 && x<789 || local<88 && x>685, fold:(_local,lower) => 1-ease(919,1309,lower) }],
  magpies:[
    { anchor:569, below:[310,1196], avoid:(x,local) => local<202 && x>338 && x<737 || (local>664 && x<460) || local>1217, fold:(_local,lower) => 1-ease(957,1260,lower) },
    { anchor:0, bottom:337, carry:757, avoid:(_x,local) => local<380 },
  ],
  // 一下第二批
  budtip:[{ anchor:541, below:[279,1203], avoid:(x,local) => local>1253 && x<191, fold:(_local,lower) => 1-ease(795,1283,lower) }],
  sandfoam:[
    { anchor:756, below:[267,1393], avoid:(x,local) => local<238 && x>292 && x<729 || local>1228 && x<418, fold:(_local,lower) => 1-ease(877,1369,lower) },
    { anchor:0, bottom:264, carry:749, avoid:(_x,local) => local<301 },
  ],
  insectyard:[{ anchor:d => 31+641*ease(.241,.405,d)-90*ease(.806,.914,d), below:[333,1334], avoid:(x,local) => local<102 && x<309 || local>1228 && (x<542||x>846), fold:(_local,lower) => 1-ease(947,1351,lower) }],
  fireflywalk:[{ anchor:d => 18+665*ease(.34,.591,d), below:[690,1375], avoid:(x,local) => (local<238 && x>130 && x<498) || (local>693 && local<1057 && x>135 && x<889) || local>1214 && x<421, fold:(_local,lower) => 1-ease(924,1339,lower) }],
  moonlight:[{ anchor:46, bottom:732, below:[337,740], avoid:(x,local) => local<104 && x>679 || local>708 }],
  monkeytrail:[
    { anchor:d => 173+528*ease(.231,.314,d), below:[734,1287], avoid:(x,local) => local<221 && x>263 && x<814 || local>742 && (x<480||local>1225) },
    { anchor:d => 8+421*ease(.622,.71,d)+310*ease(.838,.925,d), below:[531, y => y < 928 ? 1029 : 1361], avoid:(x,local) => (local<537 && x<503) || (local>536 && local<929 && x>455) || local>903 && local<1086 },
  ],
  papaya:[
    { anchor:d => 86+339*ease(.134,.362,d), avoid:(x,local) => local<258 && x>230 || local>845, fold:(_local,lower) => 1-ease(665,862,lower) },
    { anchor:d => 28+651*ease(.52,.646,d), below:[729,1297], avoid:(x,local) => local>567 && (local<892 || x<377), fold:(local) => ease(0,435,local) },
    { anchor:0, bottom:529, avoid:(x,local) => x<459 || local>522 },
  ],
  gecko:[
    { anchor:d => 137+607*ease(.149,.212,d), below:[749,1406], avoid:(x,local) => local<257 && x>211 && x<766 || local>758 && local<1045 || local>1224 && x<463, fold:(_local,lower) => 1-ease(996,1375,lower) },
    { anchor:d => 48+675*ease(.558,.599,d), below:[684,1375], avoid:(_x,local) => local<385 || local>718 && local<1008, fold:(_local,lower) => 1-ease(1098,1371,lower) },
    { anchor:d => 2+562*ease(.822,.847,d), below:[566,1318], avoid:(x,local) => local<348 && x>471 || local>584 && local<793 || local>1283, fold:(_local,lower) => 1-ease(922,1380,lower) },
  ],
};

export function upperReading(page: WindowOnPaper, start: number, end: number, height: number, full: number) {
  const low = Math.max(0, end - height * .938);
  if (page.below && start > page.below[0] && height < full) {
    const edge = page.below[1];
    const bottom = typeof edge === 'number' ? edge : edge(start);
    return Math.max(low, Math.min(start - 65, bottom - height * .96));
  }
  const carry = typeof page.carry === 'function' ? page.carry(start) : page.carry;
  if (carry && !low) return -Math.min(carry, height * .938 - end);
  if (page.top && start >= page.top && height < full)
    return Math.max(low, Math.min(page.top, start - 66));
  return low;
}

// 图和右边的楷体字分别响应横拖和点读，行间的白纸仍可翻页。
const glyphRows = [366,630,900,1156];
function glyphAt(x: number, y: number) {
  const row = glyphRows.findIndex(center => Math.abs(y-center) < 94);
  const column = Math.abs(x-271) < 97 ? 0 : Math.abs(x-662) < 97 ? 1 : -1;
  return row < 0 || column < 0 ? -1 : row * 2 + column;
}

type Observed = 'sunglyphs' | 'plumsoul' | 'insectnotes';
export function hasChapters(kind: LandscapeDesign['renderer']): kind is Observed {
  return kind === 'sunglyphs' || kind === 'plumsoul' || kind === 'insectnotes';
}

/** 按滑杆位置找到纸和观察中心。相邻的两段也可能印在同一张纸上。 */
export function chapterFocus(kind: Observed, distance: number) {
  const index = kind === 'sunglyphs' ? 0 : kind === 'plumsoul' ? (distance < .4 ? 0 : distance < .8 ? 1 : 2) :
    distance < .25 ? 0 : distance < .75 ? 1 : 2;
  const { anchor } = upperPaper[kind]![index];
  return { index, center: typeof anchor === 'number' ? anchor : anchor(distance) };
}

/** 直接在插图上拖动只走本段，以免翻页把手指下的画移走。跨页用滑杆或点名字。 */
export function chapterSlide(kind: Observed, sheet: number, x: number, y: number, distance: number, delta: number) {
  const count = kind === 'sunglyphs' ? 8 : kind === 'plumsoul' ? 5 : 4;
  const part = kind === 'sunglyphs' ? glyphAt(x,y) :
    kind === 'plumsoul' ? (sheet === 0 ? (y < 600 ? 0 : 1) : sheet === 1 ? (distance >= .4 && distance < .6 ? 2 : 3) : 4) :
    sheet === 0 ? 0 : sheet === 2 ? 3 : y < 724 ? 1 : 2;
  if (part < 0) return distance;
  const start = part / count, end = part === count-1 ? 1 : (part+1)/count - .001;
  const bound = (d: number) => Math.min(end, Math.max(start, d));
  return bound(bound(distance) + delta / count);
}

/**
 * 长文的高清字层和画布共用同一组页号。先放进视口里的纸，再沿翻页方向预备一张。
 * 横屏只露一页时，两个方向都备好。缩小到多页同屏时不丢任何可见页。
 */
export function upperSpread(count: number, visible: number[], backwards: boolean) {
  const chosen = new Set(visible);
  if (chosen.size > 0 && chosen.size < 3) {
    const before = Math.min(...chosen) - 1, after = Math.max(...chosen) + 1;
    for (const i of backwards ? [before, after] : [after, before]) {
      if (i >= 0 && i < count && chosen.size < 3) chosen.add(i);
    }
  }
  return chosen;
}
