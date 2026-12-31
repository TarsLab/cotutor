/**
 * 随书动景的制作与安装契约。课文、原页和题区三处对齐，单篇与合篇共用一份稿。
 * 只接受已实现的绘制参数和本机素材摘要。时间单位为秒，距离为 0～1，图层用无字底图像素。
 */
import { z } from 'zod';
import { PeaksArtSchema } from './peaks-art.ts';
import { HazeArtSchema } from './haze-art.ts';

const hash = z.string().regex(/^[a-f0-9]{64}$/);
const label = z.string().trim().min(1).max(32);
const unit = z.number().min(0).max(1);
const delta = z.number().min(-1).max(1);
const time = z.number().min(0).max(600);
const size = z.int().min(1).max(4096);
const pixel = z.number().min(0).max(4096);
const span = z.tuple([time, time]).refine(([a, b]) => b > a, '结束须晚于开始');
const point = z.tuple([pixel, pixel]);
const plane = z.strictObject({ origin: point, zoom: z.number().min(0).max(5), power: z.number().positive().max(5) });
const envelope = z.tuple([time, time, time, time]).refine(([a, b, c, d]) => a < b && b <= c && c < d, '渐入渐出时间有误');
const track = z.strictObject({
  loop: span, gain: unit, smooth: z.number().positive().max(1),
  // 同一视角下，读到细雨才听见雨声。每一项依次为分镜时间和音量系数。
  cues: z.array(z.tuple([time, unit])).min(2).max(32).refine(points =>
    points[0]?.[0] === 0 && points.every(([at],i) => !i || at > points[i-1][0]), '声音时标须从零开始逐项递增').optional(),
  // 登楼时河声减弱、风声增强。即使变化区间重叠，两端也不能越界。
  ramps: z.array(z.tuple([unit, unit, delta]).refine(([a, b]) => a < b)).max(8),
}).refine(t => {
  // 雨声先起再落。按端点分段，区间内只把正在变化的曲线按最不利的方向计入。
  for (const x of [0, ...t.ramps.flatMap(([a,b]) => [a,b])]) {
    let lo = t.gain, hi = t.gain;
    for (const [a,b,d] of t.ramps) {
      if (x >= b) { lo += d; hi += d; }
      else if (x >= a) { lo += Math.min(0, d); hi += Math.max(0, d); }
    }
    if (lo < -1e-12 || hi > 1 + 1e-12) return false;
  }
  return true;
}, '环境声音量越界');

// 按题名、逐句和结尾换算成分镜时间。长篇保留原来的每一截，不拼接或删掉短句来压缩分镜。
function readingClock(limit: number) {
  return z.strictObject({
    marks: z.array(time).min(3).max(limit), end: time, initial: unit,
    moves: z.array(z.tuple([time, time, delta])).max(64),
    // 横屏时把正文和插画放进同一窗。上下沿以页宽 1000 计。
    frame: z.strictObject({ at: time, top: pixel, bottom: pixel }).optional(),
  }).refine(({ marks, end, moves, frame }) => marks[0] === 0 && marks.at(-1)! <= end &&
    (!frame || frame.at <= end && frame.bottom > frame.top) &&
    marks.every((v, i) => !i || v > marks[i - 1]) && moves.every(([a, b]) => a < b && b <= end), '分镜时间有误');
}
const controls = {
  clock: readingClock(128),
  slider: z.strictObject({
    label, left: label, middle: label.optional(), right: label, dragWidth: z.number().min(.05).max(1),
    // 原书等宽 1000 的页坐标。避开题名、诗句、页边和额外点读框。
    area: z.tuple([pixel, pixel, pixel, pixel]), exclude: z.tuple([pixel, pixel, pixel, pixel]),
  }).refine(s => [s.area, s.exclude].every(([l, t, r, b]) => l < r && t < b && r <= 1000), '滑动区域有误'),
};
const sound = z.strictObject({ label: label.optional(), gain: unit, far: track, near: track });
// 每个文件各取前后两段，供四季轮换，或给地面和高空叠加特定的动作声。
const fourTracks = sound.extend({ second: z.strictObject({ far:track, near:track }) }).refine(s =>
  s.far.loop[1] <= s.second.far.loop[0] && s.near.loop[1] <= s.second.near.loop[0], '同一文件的两段循环不能重叠');
const waterfall = z.strictObject({
  renderer: z.literal('waterfall'), ...controls,
  art: z.strictObject({
    width: size, height: size, crop: z.strictObject({ x: pixel, y: pixel, w: pixel.positive(), h: pixel.positive() }),
    mountain: plane, village: plane.extend({ top: size, feather: size }),
    water: z.string().max(1024).regex(/^M[0-9 QCL.,-]+Z$/),
    drops: z.int().positive().max(600), sun: envelope, mistRise: span, stars: envelope,
  // PDF 出血裁框按百分之一像素记，边界按整像素核对。
  }).refine(({ crop, width, height, village }) => Math.round(crop.x + crop.w) <= width && Math.round(crop.y + crop.h) <= height &&
    village.top + village.feather <= height, '裁框或村落超出底图'),
  sound,
});
// 此页画稿反印在纸的下半部。蒙版和水路用画稿坐标，页幅与上边距按同一像素密度计。
const contour = z.string().max(1500).regex(/^M[0-9 LHVQCT.,-]+Z$/);
const tower = z.strictObject({
  renderer: z.literal('tower'), ...controls,
  art: z.strictObject({
    width: z.literal(745), height: z.literal(586),
    paper: z.strictObject({ w: pixel.min(700), h: pixel.min(1000).max(1100), top: pixel })
      .refine(p => p.w <= 745 && p.top < p.h && p.top + 586 >= p.h, '画面不能覆盖页底'),
    intro: span, look: span,
    tower: z.strictObject({ edge: contour, origin: point, shift: point, lean: pixel, approach: unit, zoom: unit }),
    ridge: z.strictObject({ edge: contour, rise: pixel, lean: pixel, stretch: unit }),
    sun: z.strictObject({ from: point, to: point, set: span, afterglow: span }),
    river: z.strictObject({
      bend: contour, broad: contour, spit: contour, sail: point, gleams: z.int().min(1).max(600),
      course: z.array(point).min(2).max(64).refine(points => points.every(([x], i) => !i || x > points[i - 1][0]), '水路横坐标须递增'),
      light: envelope, travel: span,
    }),
  }),
  sound,
});
const well = z.strictObject({
  renderer: z.literal('well'), ...controls, sound,
  art: z.strictObject({
    width: z.literal(1507), height: z.literal(956),
    center: z.tuple([pixel.min(96).max(180), pixel.min(710).max(790)]),
    radius: pixel.min(30).max(60), rows: z.int().min(5).max(16), bricks: z.int().min(10).max(26),
    frog: contour, bird: contour, look: span,
    tilt: z.tuple([unit, unit]).refine(([a, b]) => a < b, '抬升区间有误'),
  }),
});
const peaks = z.strictObject({ renderer: z.literal('peaks'), ...controls, art: PeaksArtSchema, sound });
const haze = z.strictObject({ renderer: z.literal('haze'), ...controls, art: HazeArtSchema, sound });
// 草原的图集按原页的两幅画上下拼接。星空用页宽 1000 的坐标，转角按度计。
const grass = z.strictObject({
  renderer: z.literal('grass'), ...controls, sound,
  art: z.strictObject({
    width: z.literal(747), height: z.literal(1577), rows: z.int().min(3).max(7),
    blades: z.int().min(60).max(230), gust: z.number().min(.2).max(2), intro: span,
  }),
});
const stars = z.strictObject({
  renderer: z.literal('stars'), ...controls, sound,
  art: z.strictObject({
    width: z.literal(1024), height: z.literal(1536), pole: z.tuple([pixel.min(211).max(228), pixel.min(212).max(233)]),
    turn: z.number().min(40).max(66), connect: span, point: span,
  }).refine(a => a.connect[1] <= a.point[0], '先连勺子再指北极星'),
});
const gifts = z.strictObject({
  renderer: z.literal('gifts'), ...controls, sound,
  art: z.strictObject({
    width: z.literal(2172), height: z.literal(724), boat: span, kite: span, quarrel: time, letter: time, reunion: time,
  }).refine(a => a.boat[1] <= a.kite[0] && a.kite[1] <= a.quarrel && a.quarrel < a.letter && a.letter < a.reunion,
    '先互送礼物，吵架后送信再和好'),
});
// 园地的图集上格是环境，下格是独立主角。分切线落在已核实的留白里。
const gardenSheet = { width: z.literal(1536), height: z.literal(1024) };
const sword = z.strictObject({
  renderer: z.literal('sword'), ...controls, sound,
  art: z.strictObject({ ...gardenSheet, skyBottom: z.literal(512), drop: span, mark: span })
    .refine(a => a.drop[1] <= a.mark[0], '落剑之后才能刻舟'),
});
const forest = z.strictObject({
  renderer: z.literal('forest'), ...controls, sound,
  art: z.strictObject({ ...gardenSheet, skyBottom: z.literal(477), splitX: z.int().min(590).max(680) }),
});
// 第一单元沿用这版课本的无字插图。分切线、分层轮廓与原图的像素坐标一一对应。
const pond = z.strictObject({
  renderer: z.literal('pond'), ...controls, sound,
  art: z.strictObject({ width:z.literal(1512), height:z.literal(1232) }),
});
const weather = z.strictObject({
  renderer: z.literal('weather'), ...controls, sound,
  art: z.strictObject({ width:z.literal(746), height:z.literal(1848) }),
});
const seeds = z.strictObject({
  renderer: z.literal('seeds'), ...controls, sound,
  art: z.strictObject({ width:z.literal(1490), height:z.literal(1344), bur:time, fruit:time, pod:time }),
}).refine(({art,clock}) => 0 < art.bur && art.bur < art.fruit && art.fruit < art.pod && art.pod < clock.end,
  '先读蒲公英，再读苍耳、石榴和豌豆');
const plum = z.strictObject({
  renderer: z.literal('plum'), ...controls, sound,
  art: z.strictObject({ width:z.literal(421), height:z.literal(413), flakes:z.int().min(30).max(160), approach:unit }),
});
const parcel = z.strictObject({
  renderer: z.literal('parcel'), ...controls, sound,
  art: z.strictObject({ width:z.literal(498), height:z.literal(241), mail:time, ship:time, plane:time, back:time }),
}).refine(({art,clock}) => art.mail < art.ship && art.ship < art.plane && art.plane < art.back && art.back < clock.end,
  '先装冰，再乘船、坐飞机、退回南极');
// 叶虫和落果用句子的时间。山、泉、瀑布与霞的倒影则按手指走过的位置取景。
const vine = z.strictObject({
  renderer: z.literal('vine'), ...controls, sound,
  art: z.strictObject({
    width:z.literal(1540), height:z.literal(1180), fruit:time, aphids:time, spread:time, yellow:time, fall:time,
  }),
}).refine(({art:a,clock}) => a.fruit < a.aphids && a.aphids < a.spread && a.spread < a.yellow &&
  a.yellow < a.fall && a.fall < clock.marks.at(-1)!, '先结果，再发现蚜虫，最后变黄、落果');
const river = z.strictObject({
  renderer: z.literal('river'), ...controls, sound,
  art: z.strictObject({ width:z.literal(746), height:z.literal(1060), bend:unit, spring:unit, falls:unit })
    .refine(a => 0 < a.bend && a.bend < a.spring && a.spring < a.falls && a.falls < 1, '转过山脚、遇见泉水和瀑布后再汇流'),
});
const snow = z.strictObject({
  renderer: z.literal('snow'), ...controls, sound,
  art: z.strictObject({ width:z.literal(747), height:z.literal(2074), flakes:z.int().min(40).max(240), approach:z.number().min(2).max(5) }),
});
const ducks = z.strictObject({
  renderer: z.literal('ducks'), ...controls, sound,
  art: z.strictObject({ width:z.literal(743), height:z.literal(1058), shatter:unit.min(.61).max(.88) }),
});
const fields = z.strictObject({
  renderer: z.literal('fields'), ...controls, sound:fourTracks,
  art: z.strictObject({ width:z.literal(716), height:z.literal(199), dusk:time }),
}).refine(({art,clock}) => art.dusk > 0 && art.dusk < clock.marks.at(-1)!, '月下归来须落在朗读中');
const lake = z.strictObject({
  renderer: z.literal('lake'), ...controls, sound,
  art: z.strictObject({ width:z.literal(745), height:z.literal(349), dawn:time, noon:time, rain:time, clear:time }),
}).refine(({art:a,clock}) => a.dawn < a.noon && a.noon < a.rain && a.rain < a.clear && a.clear < clock.end,
  '湖面依次展示清晨、中午、细雨与收景');
const homes = z.strictObject({
  renderer: z.literal('homes'), ...controls, sound,
  art: z.strictObject({ width:z.literal(746), height:z.literal(979), build:time, winter:time, thaw:time, blizzard:time, dawn:time }),
}).refine(({art:a,clock}) => a.build < a.winter && a.winter < a.thaw && a.thaw < a.blizzard && a.blizzard < a.dawn &&
  a.dawn < clock.marks.at(-1)!, '喜鹊先做窝，入冬后依次经历天晴、风雪与天明');
const temple = z.strictObject({
  renderer: z.literal('temple'), ...controls, sound,
  art: z.strictObject({ width:z.literal(743), height:z.literal(799), stars:z.int().min(60).max(320), rise:unit.min(.35).max(.78) }),
});
const grove = z.strictObject({
  renderer:z.literal('grove'), ...controls, sound,
  art:z.strictObject({ width:z.literal(920), height:z.literal(466), breeze:unit }),
});
const grapes = z.strictObject({
  renderer:z.literal('grapes'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1440), height:z.literal(1120), colors:time, guests:time, drying:time, raisins:time }),
}).refine(({art:a,clock}) => a.colors < a.guests && a.guests < a.drying && a.drying < a.raisins &&
  a.raisins < clock.marks.at(-1)!, '先看鲜果、迎客，再进晾房制成葡萄干');
const thaw = z.strictObject({
  renderer:z.literal('thaw'), ...controls, sound,
  art:z.strictObject({ width:z.literal(745), height:z.literal(2097), flakes:z.int().min(30).max(240),
    melt:time, vapor:time, cloud:time }),
}).refine(({art:a,clock}) => a.melt < a.vapor && a.vapor < a.cloud && a.cloud < clock.marks.at(-1)!,
  '先化成水，再变为水汽，最后才成云');
const fishing = z.strictObject({
  renderer:z.literal('fishing'), ...controls, sound,
  art:z.strictObject({ width:z.literal(323), height:z.literal(415), shoal:z.int().min(1).max(10), wave:unit }),
});
const rainbow = z.strictObject({
  renderer:z.literal('rainbow'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(804), height:z.literal(1622), water:time, mirror:time, moon:time, swing:time, cloud:time }),
}).refine(({art:a,clock}) => a.water < a.mirror && a.mirror < a.moon && a.moon < a.swing && a.swing < a.cloud &&
  a.cloud < clock.marks.at(-1)!, '彩虹桥上依次洒水、举镜照月、荡秋千和变彩云');
const counters = z.strictObject({
  renderer:z.literal('counters'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(746), height:z.literal(566), paddy:time, bridge:time, team:time }),
}).refine(({art:a,clock}) => a.paddy > 0 && a.paddy < a.bridge && a.bridge < a.team && a.team < clock.marks.at(-1)!,
  '场景歌按港湾、田园、石桥和队伍分段');
const nines = z.strictObject({
  renderer:z.literal('nines'), ...controls, sound,
  art:z.strictObject({ width:z.literal(485), height:z.literal(335), willow:unit, open:unit, geese:unit, plow:unit }),
}).refine(({art:a}) => a.willow > 0 && a.willow < a.open && a.open < a.geese && a.geese < a.plow && a.plow < 1,
  '数九歌沿滑杆依次看柳、开河、雁来、春耕');
const hillside = z.strictObject({
  renderer:z.literal('hillside'), ...controls, sound,
  art:z.strictObject({ width:z.literal(747), height:z.literal(926), fruit:unit, woods:unit, perch:unit, bloom:unit }),
}).refine(({art:a}) => a.fruit > 0 && a.fruit < a.woods && a.woods < a.perch && a.perch < a.bloom && a.bloom < 1,
  '上山途中依次经过果篮、树林、掌上山雀和花坡');
const hometown = z.strictObject({
  renderer:z.literal('hometown'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1440), height:z.literal(1600), mountain:time, plain:time, steppe:time, city:time }),
}).refine(({art:a,clock}) => a.mountain > 0 && a.mountain < a.plain && a.plain < a.steppe && a.steppe < a.city &&
  a.city < clock.marks.at(-1)!, '画家乡按海边、山里、平原、草原和城市分段');
const clap = z.strictObject({
  renderer:z.literal('clap'), ...controls, sound,
  art:z.strictObject({width:z.literal(1536),height:z.literal(1664),tiger:time,panda:time}),
}).refine(({art:a,clock}) => a.tiger > 3 && a.panda > a.tiger + 3 && a.panda < clock.marks.at(-1)!,
  '先在天空找雁群，再进林中看老虎与熊猫');
const blossoms = z.strictObject({
  renderer:z.literal('blossoms'), ...controls, sound,
  art:z.strictObject({width:z.literal(705),height:z.literal(872),flowers:z.array(point).length(12)}),
}).refine(({art:a}) => a.flowers.every(([x,y]) => x < a.width && y < a.height) &&
  new Set(a.flowers.map(([x,y])=>x+','+y)).size===12, '花环按农历十二个月各取一朵花');
// 鸡鸣接在远景文件的两段循环之后，只在朗读跨过指定位置时响一次。
const courtyard = z.strictObject({
  renderer:z.literal('courtyard'), ...controls,
  art:z.strictObject({width:z.literal(745),height:z.literal(816),calls:span,yard:time,rain:span}),
  sound:fourTracks.safeExtend({crow:z.strictObject({clip:span,gain:unit})}),
}).refine(({art:a,clock,sound:s}) => s.second.far.loop[1] <= s.crow.clip[0] &&
  0 < a.calls[0] && a.calls[0] < a.yard && a.yard < a.rain[0] && a.rain[0] < a.calls[1] &&
  a.calls[1] < a.rain[1] && a.rain[1] < clock.marks.at(-1)!,
  '鸡鸣不能入循环，先闻鸡再入院，风雨中再闻鸡');
const praise = z.strictObject({
  renderer:z.literal('praise'), ...controls, sound,
  art:z.strictObject({width:z.literal(1080),height:z.literal(990),dusk:time,chair:time,apples:time}),
}).refine(({art:a,clock}) => 0 < a.dusk && a.dusk < a.chair && a.chair < a.apples && a.apples < clock.marks.at(-1)!,
  '傍晚见面后先送椅子，再送苹果');
const lamplight = z.strictObject({
  renderer:z.literal('lamplight'), ...controls, sound,
  art:z.strictObject({width:z.literal(485),height:z.literal(357),light:time,wick:time,bright:time}),
}).refine(({art:a,clock}) => 0 < a.light && a.light < a.wick && a.wick < a.bright && a.bright < clock.marks.at(-1)!,
  '夜幕降临后灯亮，拨灯芯后更亮');
const festival = z.strictObject({
  renderer:z.literal('festival'), ...controls, sound:fourTracks,
  art:z.strictObject({width:z.literal(572),height:z.literal(492),petals:time,boats:time,bowl:time,splash:time}),
}).refine(({art:a,clock}) => 0 < a.petals && a.petals < a.boats && a.boats < a.bowl &&
  a.bowl < a.splash && a.splash < clock.marks.at(-1)!, '依次看花瓣、龙船、银碗和水花');
// 二下两条可倒看的时间线以滑杆位置分段。手动把画面退回雨前或种草前，朗读位置不跟着倒退。
const storm = z.strictObject({
  renderer: z.literal('storm'), ...controls, sound: fourTracks,
  art: z.strictObject({ width:z.literal(716), height:z.literal(699), wind:unit, drop:unit, rain:unit, clear:unit, rainbow:unit, return:unit }),
}).refine(({art:a}) => 0 < a.wind && a.wind < a.drop && a.drop < a.rain && a.rain < .5 &&
  .54 < a.clear && a.clear < a.rainbow && a.rainbow < a.return && a.return < 1, '先起风、蜘蛛垂下，再下雨。放晴后彩虹和蜘蛛先后出现');
const starfruit = z.strictObject({
  renderer: z.literal('starfruit'), ...controls, sound,
  art: z.strictObject({ width:z.literal(582), height:z.literal(314), angle:z.number().min(55).max(90), drawing:span }),
}).refine(({art,clock}) => art.drawing[1] < clock.marks.at(-1)!, '画好后要留出同学们换座位的时间');
const ford = z.strictObject({
  renderer: z.literal('ford'), ...controls, sound,
  art: z.strictObject({ width:z.literal(1074), height:z.literal(656), crossing:span, eyes:z.tuple([unit,unit,unit]) }),
}).refine(({art:{eyes,crossing},clock}) => 0 < eyes[0] && eyes[0] < eyes[1] && eyes[1] < eyes[2] &&
  crossing[0] > 0 && crossing[1] < clock.marks.at(-1)!, '视点依次升高，小马过河后留出比较的时间');
const marsh = z.strictObject({
  renderer: z.literal('marsh'), ...controls, sound: fourTracks,
  art: z.strictObject({
    width:z.literal(1429), height:z.literal(1017), sign:span,
    grass:unit, water:unit, trees:unit, flowers:unit, path:unit, house:unit, stay:unit,
  }),
}).refine(({art:a,clock}) => a.sign[1] < clock.marks.at(-1)! && 0 < a.grass && a.grass < a.water &&
  a.water < a.trees && a.trees < a.flowers && a.flowers < a.path && a.path < a.house && a.house < a.stay && a.stay < 1,
  '先竖牌、种草、引水，随后栽树、种花、修路、盖房，最后收牌');
// 滑杆上的先后顺序也用于倒着观察。讲稿另给朗读时标的动作（问答、飞远）不改变手动位置。
const kite = z.strictObject({
  renderer:z.literal('kite'), ...controls, sound,
  art:z.strictObject({ width:z.literal(715), height:z.literal(911), hand:z.tuple([pixel.min(400).max(535),pixel.min(695).max(742)]),
    wings:pixel.min(140).max(244) }),
});
const sprouts = z.strictObject({
  renderer:z.literal('sprouts'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(539), height:z.literal(703), grass:unit, flowers:unit, buds:unit, brook:unit }),
}).refine(({art:a}) => 0 < a.grass && a.grass < a.flowers && a.flowers < a.buds && a.buds < a.brook && a.brook < 1,
  '先见草尖、花朵、嫩芽，后见解冻的溪水');
const trail = z.strictObject({
  renderer:z.literal('trail'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1434), height:z.literal(1017), spill:unit, spring:unit, bloom:unit }),
}).refine(({art:a}) => 0 < a.spill && a.spill < a.spring && a.spring < a.bloom && a.bloom < 1,
  '包裹先漏，入春再开花');
const crayons = z.strictObject({
  renderer:z.literal('crayons'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(1017), green:unit, red:unit, blue:unit, sun:unit }),
}).refine(({art:a}) => 0 < a.green && a.green < a.red && a.red < a.blue && a.blue < a.sun && a.sun < 1,
  '草坪、野花、天空和太阳依次着色');
const nest = z.strictObject({
  renderer:z.literal('nest'), ...controls, sound,
  art:z.strictObject({ width:z.literal(717), height:z.literal(1276), chicks:unit, sunrise:unit,
    calls:z.tuple([span,span,span,span]) }),
}).refine(({art:a,clock}) => 0 < a.chicks && a.chicks < a.sunrise && a.sunrise < 1 &&
  a.calls.every(([start,end],i) => (!i || start >= a.calls[i-1][1]) && end <= clock.marks.at(-1)!),
  '先见雏鸟再日出，喜鹊母子依次开口');
const orioles = z.strictObject({
  renderer:z.literal('orioles'), ...controls, sound,
  art:z.strictObject({ width:z.literal(716), height:z.literal(900), flight:unit, window:unit, boats:unit }),
}).refine(({art:a}) => 0 < a.flight && a.flight < a.window && a.window < a.boats && a.boats < 1,
  '随白鹭抬头，再看窗中雪岭与江船');
const lotus = z.strictObject({
  renderer:z.literal('lotus'), ...controls, sound,
  art:z.strictObject({ width:z.literal(718), height:z.literal(1020), rows:z.int().min(5).max(12), horizon:pixel.min(760).max(920) }),
});
const cocoon = z.strictObject({
  renderer:z.literal('cocoon'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(1165), weave:unit, rest:unit, hatch:unit, flight:unit, fade:span }),
}).refine(({art:a,clock}) => 0 < a.weave && a.weave < a.rest && a.rest < .5 && .5 < a.hatch && a.hatch < a.flight &&
  a.flight < 1 && a.fade[1] <= clock.marks.at(-1)!, '茧中静候后才破茧、展翅，读完前飞远');

// 三上。手动观察始终能走完全程，吹茸毛、雨落船篷等叙事动作另取本篇的朗读时标。
const meadow = z.strictObject({
  renderer:z.literal('meadow'), ...controls, sound,
  art:z.strictObject({ width:z.literal(758), height:z.literal(956), blows:span, observe:span, open:unit, close:unit }),
}).refine(({art:a,clock}) => a.blows[1] < a.observe[0] && a.observe[1] < clock.marks.at(-1)! &&
  a.open > 0 && a.open < .5 && a.close > .5 && a.close < 1, '先吹茸毛，再观察同一朵花早晚合拢、中午张开');
const kingfisher = z.strictObject({
  renderer:z.literal('kingfisher'), ...controls,
  sound:fourTracks.safeExtend({ splash:z.strictObject({ clip:span, gain:unit }) }),
  art:z.strictObject({ width:z.literal(1492), height:z.literal(1057), rain:span, splash:time, takeoff:unit,
    dive:unit, rise:unit, land:unit, swallow:unit }),
}).refine(({art:a,sound:s,clock}) => s.second.far.loop[1] <= s.splash.clip[0] &&
  a.rain[1] < a.splash && a.splash < clock.marks.at(-1)! && 0 < a.takeoff && a.takeoff < a.dive && a.dive < .5 &&
  .5 < a.rise && a.rise < a.land && a.land < a.swallow && a.swallow < 1,
  '翠鸟入水、衔鱼、落脚后才吞鱼，入水声另存于循环之后');
const tianmen = z.strictObject({
  renderer:z.literal('tianmen'), ...controls, sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(1046), bend:unit, pass:unit, sail:unit }),
}).refine(({art:a}) => 0 < a.bend && a.bend < a.pass && a.pass < a.sail && a.sail < 1,
  '船过江湾、望见两岸，再看日边孤帆');
const cricket = z.strictObject({
  renderer:z.literal('cricket'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(661), height:z.literal(283), hide:unit, mouth:unit, first:unit,
    second:unit, return:unit, release:unit }),
}).refine(({art:a}) => 0 < a.hide && a.hide < a.mouth && a.mouth < a.first && a.first < .5 &&
  .5 < a.second && a.second < a.return && a.return < a.release && a.release < 1,
  '经过两个胃室，先见光，回到牛嘴后才随草团脱险');

const dongting = z.strictObject({
  renderer:z.literal('dongting'), ...controls, sound,
  art:z.strictObject({ width:z.literal(744), height:z.literal(545), reflection:unit, island:unit }),
}).refine(({art:a}) => a.reflection > 0 && a.reflection < .5 && .5 < a.island && a.island < 1,
  '先看湖中月光，拉远后才看清君山在湖中的大小');
const westlake = z.strictObject({
  renderer:z.literal('westlake'), ...controls, sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(1046), shower:unit, veil:unit }),
}).refine(({art:a}) => 0 < a.shower && a.shower < .5 && .5 < a.veil && a.veil < 1,
  '晴光、初雨、雨中远山依次显现');
const avenue = z.strictObject({
  renderer:z.literal('avenue'), ...controls, sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(710), pool:unit, leaf:unit, boots:span }),
}).refine(({art:a,clock}) => 0 < a.pool && a.pool < .5 && .5 < a.leaf && a.leaf < 1 &&
  a.boots[1] < clock.marks.at(-1)!, '由路尽头看到水洼、落叶，篇末之前走过雨靴');
const palette = z.strictObject({
  renderer:z.literal('palette'), ...controls, sound,
  art:z.strictObject({ width:z.literal(745), height:z.literal(966), maple:unit, field:unit, fruit:unit, flowers:unit }),
}).refine(({art:a}) => 0 < a.maple && a.maple < a.field && a.field < .5 && .5 < a.fruit &&
  a.fruit < a.flowers && a.flowers < 1, '银杏、枫叶、田野、果树、菊花按段落顺序入画');
const geese = z.strictObject({
  renderer:z.literal('geese'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1490), height:z.literal(1057), field:unit, sky:unit, quiet:span }),
}).refine(({art:a,clock}) => 0 < a.field && a.field < .5 && .5 < a.sky && a.sky < 1 &&
  a.quiet[1] <= clock.marks.at(-1)!, '先听近处，再抬头望雁，结尾渐远');
const reef = z.strictObject({
  renderer:z.literal('reef'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1492), height:z.literal(867), surface:unit, coral:unit, school:unit, shore:span }),
}).refine(({art:a,clock}) => 0 < a.surface && a.surface < .5 && .5 < a.coral && a.coral < a.school &&
  a.school < 1 && a.shore[1] < clock.marks.at(-1)!, '从海面潜到礁石，再到鱼群，读到鸟时回到岸上');
const birch = z.strictObject({
  renderer:z.literal('birch'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(746), height:z.literal(832), summer:unit, autumn:unit, snow:unit, mist:span }),
}).refine(({art:a,clock}) => 0 < a.summer && a.summer < .5 && .5 < a.autumn && a.autumn < a.snow &&
  a.snow < 1 && a.mist[1] < clock.marks.at(-1)!, '春枝、夏雾、秋叶和冬雪依次变化');
// 两个文件各装四段。滑杆只比较水声。其余的声源按正文时标出入，不叠在水声上循环。
const concert = z.strictObject({
  renderer:z.literal('concert'), ...controls,
  sound:fourTracks.safeExtend({ woods:z.strictObject({ wind:track, birds:track, insects:track, frogs:track }) }),
  art:z.strictObject({ width:z.literal(1490), height:z.literal(325), brook:unit, sea:unit, gust:span, water:span }),
}).refine(({art:a,clock,sound:{second:s,woods:w}}) =>
  0 < a.brook && a.brook < .5 && .5 < a.sea && a.sea < 1 && a.gust[1] < a.water[0] &&
  a.water[1] < clock.marks.at(-1)! && s.far.loop[1] <= w.wind.loop[0] && w.wind.loop[1] <= w.birds.loop[0] &&
  s.near.loop[1] <= w.insects.loop[0] && w.insects.loop[1] <= w.frogs.loop[0],
  '风、水、动物分段出现，树林和水流的循环不能重叠');
// 三下。桥洞的下沿在原照里有高低，水位用照片坐标。栏板上的三种纹样各随一句。
const zhaozhou = z.strictObject({
  renderer:z.literal('zhaozhou'), ...controls, sound,
  art:z.strictObject({ width:z.literal(717), height:z.literal(399), low:pixel.min(211).max(222),
    high:pixel.min(115).max(122), relief:z.tuple([time,time,time]) }),
}).refine(({art:{relief:[twist,claw,pearl]},clock}) =>
  0 < twist && twist < claw && claw < pearl && pearl < clock.marks.at(-1)!, '先缠绕，再抵爪，最后戏珠');
const lotuspond = z.strictObject({
  renderer:z.literal('lotuspond'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1434), height:z.literal(1006), pads:unit, among:unit,
    wind:span, wings:span, fish:span }),
}).refine(({art:a,clock}) => 0 < a.pads && a.pads < .5 && .5 < a.among && a.among < 1 &&
  a.wind[1] < a.wings[0] && a.wings[1] <= a.fish[0] && a.fish[1] < clock.marks.at(-1)!,
  '从岸边穿过荷叶到花间，风停后再见蜻蜓和小鱼');
const deepsea = z.strictObject({
  renderer:z.literal('deepsea'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1434), height:z.literal(1016), surface:unit, dark:unit,
    crawl:span, dart:span, jet:span, ride:span, kelp:span, bed:span }),
}).refine(({art:a,clock}) => 0 < a.surface && a.surface < .5 && .5 < a.dark && a.dark < 1 &&
  a.crawl[1] <= a.dart[0] && a.dart[1] <= a.jet[0] && a.jet[1] <= a.ride[0] &&
  a.ride[1] <= a.kelp[0] && a.kelp[1] <= a.bed[0] && a.bed[1] < clock.marks.at(-1)!,
  '海面之下逐渐变暗，动物的四种活动方法、海藻和海床按正文出现');
const sunset = z.strictObject({
  renderer:z.literal('sunset'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1460), height:z.literal(794), red:unit, horse:unit, rise:unit,
    dog:unit, lion:unit, dusk:unit }),
}).refine(({art:a}) => 0 < a.red && a.red < a.horse && a.horse < .5 && .5 < a.rise &&
  a.rise < a.dog && a.dog < a.lion && a.lion < a.dusk && a.dusk < 1,
  '先染红天空，再出现跪马、伸腿的马、狗和狮子，最后退去');

// 三下第二批。短声附在远景文件的循环之后。随读跨过指定位置才播放，手动观察只有环境底声。
const accent = z.strictObject({ at:time, clip:span, gain:unit });
const oneAccent = sound.extend({ accents:z.tuple([accent]) });
const twoAccents = sound.extend({ accents:z.tuple([accent,accent]) });
const threeAccents = sound.extend({ accents:z.tuple([accent,accent,accent]) });
const springBirds = fourTracks.safeExtend({ accents:z.tuple([accent,accent]) });
function accentsFit(s:z.infer<typeof oneAccent | typeof twoAccents | typeof threeAccents | typeof springBirds>, end:number) {
  const tail = 'second' in s ? s.second.far.loop[1] : s.far.loop[1];
  return s.accents.every(({at,clip},i,all) => at > (i ? all[i-1].at : 0) && at < end &&
    clip[0] >= (i ? all[i-1].clip[1] : tail) && clip[1] - clip[0] <= 8);
}
const inOrder = (...xs:number[]) => xs.every((x,i) => i === 0 || x > xs[i-1]);

const sanqu = z.strictObject({
  renderer:z.literal('sanqu'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(727), height:z.literal(406), landing:unit, shade:unit, bird:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.landing,.5,a.shade,a.bird,1) && accentsFit(s, clock.marks.at(-1)!),
  '小溪行舟，溪尽再登山，最后听见黄鹂');
const swallows = z.strictObject({
  renderer:z.literal('swallows'), ...controls, sound:springBirds,
  art:z.strictObject({ width:z.literal(1434), height:z.literal(1019), field:unit, lake:unit, skim:unit, wire:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.field,a.lake,.5,a.skim,a.wire,1) && accentsFit(s,clock.marks.at(-1)!),
  '先斜飞，再横掠沾水，最后停在电线上');
const millpond = z.strictObject({
  renderer:z.literal('millpond'), ...controls, sound,
  art:z.strictObject({ width:z.literal(2150), height:z.literal(1015), leaf:unit, silt:unit, moss:unit, reeds:unit, dry:unit }),
}).refine(({art:a}) => inOrder(0,a.leaf,a.silt,.5,a.moss,a.reeds,a.dry,1),
  '落叶在水上轻摇，结局按淤塞、青苔、芦苇、枯干的顺序展开');
const prawns = z.strictObject({
  renderer:z.literal('prawns'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(441), rim:unit, rest:unit, leaf:unit, jump:span, eggs:span }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.rim,.5,a.rest,a.leaf,1) &&
  inOrder(a.jump[0],s.accents[0].at,a.jump[1],a.eggs[0],a.eggs[1],clock.marks.at(-1)!) && accentsFit(s,clock.marks.at(-1)!),
  '先看缸壁，蹦出水时响一声，看到虾卵后再去叶下');
const whisker = z.strictObject({
  renderer:z.literal('whisker'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(939), kite:unit, branch:unit, shop:unit, tie:unit, slip:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.kite,.5,a.branch,a.shop,a.tie,a.slip,1) && accentsFit(s,clock.marks.at(-1)!),
  '先剪风筝线，再剪晾绳，进店系好眼镜以后才滑落');
const soap = z.strictObject({
  renderer:z.literal('soap'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(1400), height:z.literal(747), lift:unit, small:unit, stretch:unit, burst:unit, dream:span }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.lift,a.small,.5,a.stretch,a.burst,1) &&
  s.accents[1].at < a.dream[0] && a.dream[1] <= clock.marks.at(-1)! && accentsFit(s,clock.marks.at(-1)!),
  '轻提、分飞、拉长、无声散开，最后才进入想象');
const gust = z.strictObject({
  renderer:z.literal('gust'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(727), height:z.literal(346), hush:unit, breeze:unit, gale:unit, calm:unit, flash:span }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.hush,a.breeze,.5,a.gale,a.calm,1) &&
  a.flash[1] < s.accents[0].at && accentsFit(s,clock.marks.at(-1)!), '静、微风、大风、再静，雷声晚于闪电');
const wonders = z.strictObject({
  renderer:z.literal('wonders'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(1015), shower:unit, pool:unit, dusk:unit,
    night:unit, sprout:unit, summer:unit, fall:unit, frost:unit, thaw:unit }),
}).refine(({art:a}) => inOrder(0,a.shower,a.pool,a.dusk,a.night,.5,a.sprout,a.summer,a.fall,a.frost,a.thaw,1),
  '先看天空的一天，再看大地的四季');

// 四上。横滑和随读共用一条 0～1 的观察路线。图集分别是两半江面、原画山脊、叶墙和特写、山阁和湖岸。
const tide = z.strictObject({
  renderer:z.literal('tide'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1496), height:z.literal(349), line:unit, across:unit, crest:unit, pass:unit }),
}).refine(({art:a}) => inOrder(0,a.line,.5,a.across,a.crest,a.pass,1),
  '先现白线，横贯江面才立起水墙，潮头过后还有余波');
const xilin = z.strictObject({
  renderer:z.literal('xilin'), ...controls, sound,
  art:z.strictObject({ width:z.literal(565), height:z.literal(287), side:unit, high:unit, enter:unit }),
}).refine(({art:a}) => inOrder(0,a.side,.5,a.high,a.enter,1),
  '先侧看山峰，再登高、走入山中');
const creeper = z.strictObject({
  renderer:z.literal('creeper'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1492), height:z.literal(1080), buds:unit, threads:unit,
    touch:unit, pads:unit, bend:unit, close:unit, wilt:unit }),
}).refine(({art:a}) => inOrder(0,a.buds,a.threads,a.touch,.5,a.pads,a.bend,a.close,a.wilt,1),
  '细丝触墙长出圆片后才弯曲，拉近嫩茎后再比较未触墙的脚');
const yihe = z.strictObject({
  renderer:z.literal('yihe'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1491), height:z.literal(1035), gallery:unit, hill:unit, overlook:unit,
    shore:unit, arches:unit, lion:unit }),
}).refine(({art:a}) => inOrder(0,a.gallery,a.hill,.5,a.overlook,a.shore,a.arches,a.lion,1),
  '穿过长廊到山脚，登高俯望后下到湖岸，走近石桥和石狮');

// 四上第二批。转场值沿滑杆递增。随读允许按正文回到已走过的地方。
const stargaze = z.strictObject({
  renderer:z.literal('stargaze'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(743), height:z.literal(526), gate:unit, garden:unit, deck:unit, rock:unit, dream:unit }),
}).refine(({art:a}) => inOrder(0,a.gate,a.garden,.5,a.deck,a.rock,a.dream,1),
  '从庭院经菜园到舱面，只有海上的前景摇动');
const egrets = z.strictObject({
  renderer:z.literal('egrets'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(747), height:z.literal(888), carry:unit, turn:unit, water:unit, blush:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.carry,a.turn,.5,a.water,a.blush,1) && accentsFit(s,clock.marks.at(-1)!),
  '先驮斜阳再翻翅，江上有了倒影后苇花才红');
const echo = z.strictObject({
  renderer:z.literal('echo'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(748), height:z.literal(900), wire:unit, eyes:unit, ears:unit,
    mouth:unit, pulse:unit, bounce:unit, radar:unit, screen:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.wire,a.eyes,a.ears,.5,a.mouth,a.pulse,a.bounce,a.radar,a.screen,1)
  && accentsFit(s,clock.marks.at(-1)!), '先看三次绳铃实验，再看蝙蝠探路和飞机雷达');
const burrow = z.strictObject({
  renderer:z.literal('burrow'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(374), height:z.literal(283), door:unit, terrace:unit, bend:unit,
    chamber:unit, dig:unit, push:unit, look:unit }),
}).refine(({art:a}) => inOrder(0,a.door,a.terrace,.5,a.bend,a.chamber,a.dig,a.push,a.look,1),
  '草门和平台在弯道外，进洞观察修建再回头看洞口');
const pangu = z.strictObject({
  renderer:z.literal('pangu'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(1490), height:z.literal(243), crack:unit, axe:unit, sky:unit, earth:unit,
    hold:unit, fall:unit, cloud:unit, sun:unit, moon:unit, hill:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.crack,a.axe,a.sky,a.earth,.5,a.hold,a.fall,a.cloud,a.sun,a.moon,a.hill,1)
  && accentsFit(s,clock.marks.at(-1)!), '先有裂缝，劈开天地后撑住，倒下后才化生万物');
const jingwei = z.strictObject({
  renderer:z.literal('jingwei'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(747), height:z.literal(1154), branch:unit, drop:unit, back:unit, stone:unit, splash:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.branch,a.drop,.5,a.back,a.stone,a.splash,1) && accentsFit(s,clock.marks.at(-1)!),
  '精卫衔木投海，飞回西山后衔石再去');
const sparrow = z.strictObject({
  renderer:z.literal('sparrow'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(1492), height:z.literal(1237), slow:unit, chick:unit, close:unit, dive:unit,
    land:unit, guard:unit, retreat:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.slow,a.chick,a.close,a.dive,.5,a.land,a.guard,a.retreat,1)
  && accentsFit(s,clock.marks.at(-1)!), '老麻雀落在小麻雀和猎狗之间，猎狗停住再慢慢退开');
const rampart = z.strictObject({
  renderer:z.literal('rampart'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(743), height:z.literal(505), climb:unit, bricks:unit, hole:unit,
    look:unit, tower:unit, stone:unit, ridge:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.climb,a.bricks,a.hole,.5,a.look,a.tower,a.stone,a.ridge,1)
  && accentsFit(s,clock.marks.at(-1)!), '登城后先看底部礌石孔，再看瞭望口、敌楼和条石，最后回望群山');

// 同一个滑杆往返走完整条路。出洞时转身，只有随读才沿入洞的路径反走。
const cave = z.strictObject({
  renderer:z.literal('cave'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(714), height:z.literal(420), mouth:unit, hall:unit, rope:unit, recline:unit,
    narrow:unit, dark:unit, lamp:unit, roof:unit, spring:unit, leave:span }),
}).refine(({art:a,clock}) => inOrder(0,a.mouth,a.hall,a.rope,.5,a.recline,a.narrow,a.dark,a.lamp,a.roof,a.spring,1)
  && a.leave[1] <= clock.marks.at(-1)!, '先仰卧再过孔隙，内洞见灯后才能看见双龙，最后乘船出洞');
const skylight = z.strictObject({
  renderer:z.literal('skylight'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(729), height:z.literal(1361), shut:unit, rain:unit, flash:unit, storm:unit,
    night:unit, star:unit, cloud:unit, shadow:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.shut,a.rain,a.flash,a.storm,.5,a.night,a.star,a.cloud,a.shadow,1)
  && accentsFit(s,clock.marks.at(-1)!), '白天从雨脚看到闪电，夜里从星云看到黑影');
const sunrise = z.strictObject({
  renderer:z.literal('sunrise'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1454), height:z.literal(1017), blush:unit, edge:unit, lift:unit,
    jump:unit, shine:unit, veil:unit, overcast:unit, gold:unit, clear:unit }),
}).refine(({art:a}) => inOrder(0,a.blush,a.edge,a.lift,a.jump,.5,a.shine,a.veil,a.overcast,a.gold,a.clear,1),
  '日轮先露头再跃出，发亮后分别看薄云透光和黑云镶边');
const amber = z.strictObject({
  renderer:z.literal('amber'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1454), height:z.literal(1016), land:unit, stalk:unit, leap:unit,
    drop:unit, still:unit, coats:unit, flood:unit, bury:unit, shore:unit, lens:unit }),
}).refine(({art:a}) => inOrder(0,a.land,a.stalk,a.leap,a.drop,a.still,.5,a.coats,a.flood,a.bury,a.shore,a.lens,1),
  '先有虫和松脂球，海水漫上再被泥沙掩埋，最后回到海滩观察琥珀');

// 四下第二批共用观察滑杆。每篇的分界值也约束手动往返时的动作先后。
const porter = z.strictObject({
  renderer:z.literal('porter'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1200), height:z.literal(820), bend:unit, compare:unit, pause:unit,
    pass:unit, meet:unit, rest:unit, setOff:unit, pine:unit, vest:unit, explain:unit, continueUp:unit }),
}).refine(({art:a}) => inOrder(0,a.bend,a.compare,a.pause,a.pass,a.meet,.5,a.rest,a.setOff,a.pine,a.vest,a.explain,a.continueUp,1),
  '折返换肩、两次超越、古松停步和再次出发应按游程排列');
// 题名与署名同一朗读块。下半页的黄蝶独立于上半页的《四时田园杂兴》。
const butterfly = z.strictObject({
  renderer:z.literal('butterfly'), ...controls, sound,
  art:z.strictObject({ width:z.literal(582), height:z.literal(205), path:unit, fresh:unit, chase:unit,
    flowers:unit, lost:unit }),
}).refine(({art:a}) => inOrder(0,a.path,a.fresh,.5,a.chase,a.flowers,a.lost,1),
  '孩子急走后黄蝶才隐入菜花');
const afterrain = z.strictObject({
  renderer:z.literal('afterrain'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(1456), height:z.literal(1017), mud:unit, grass:unit, head:unit,
    flower:unit, wing:unit, spread:unit, barefoot:unit, ford:unit, cloud:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.mud,a.grass,a.head,a.flower,a.wing,.5,a.spread,a.barefoot,a.ford,a.cloud,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '先抬头开花，再抖翅，过水后看云的脚迹');
// 吃饭的顺序会再走两次。第二次早归，第三次才看见空罐。
const goose = z.strictObject({
  renderer:z.literal('goose'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(668), height:z.literal(313), neck:unit, duck:unit, walk:unit,
    meal:unit, water:unit, bank:unit, dog:unit, bite:unit, empty:unit, returning:unit, move:unit, away:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.neck,a.duck,a.walk,a.meal,a.water,a.bank,.5,a.dog,a.bite,a.empty,a.returning,a.move,a.away,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '先饮水、吃泥草，狗再靠近，空罐之后才能挪盆');
const farm = z.strictObject({
  renderer:z.literal('farm'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1457), height:z.literal(1016), gourd:unit, flower:unit, bamboo:unit,
    sprout:unit, chicks:unit, bridge:unit, meal:unit, dusk:unit, moon:unit }),
}).refine(({art:a}) => inOrder(0,a.gourd,a.flower,a.bamboo,a.sprout,a.chicks,.5,a.bridge,a.meal,a.dusk,a.moon,1),
  '竹林和桥边在夏暮之前，末尾才到秋夜瓜架');
const springwater = z.strictObject({
  renderer:z.literal('springwater'), ...controls, sound,
  art:z.strictObject({ width:z.literal(715), height:z.literal(703), petal:unit, eddy:unit, stone:unit,
    mirror:unit, swallow:unit, willow:unit, scoop:unit }),
}).refine(({art:a}) => inOrder(0,a.petal,a.eddy,a.stone,.5,a.mirror,a.swallow,a.willow,a.scoop,1),
  '浅滩的水声先于明镜里的倒影');
const emerald = z.strictObject({
  renderer:z.literal('emerald'), ...controls, sound,
  art:z.strictObject({ width:z.literal(1456), height:z.literal(1019), tones:unit, ink:unit, rain:unit,
    water:unit, sun:unit, still:unit, gust:unit, sway:unit }),
}).refine(({art:a}) => inOrder(0,a.tones,a.ink,a.rain,.5,a.water,a.sun,a.still,a.gust,a.sway,1),
  '六色交叠后先静止，再一起随风起伏');
const frostbirch = z.strictObject({
  renderer:z.literal('frostbirch'), ...controls, sound,
  art:z.strictObject({ width:z.literal(727), height:z.literal(940), window:unit, snow:unit, tassel:unit,
    quiet:unit, shine:unit, dawn:unit }),
}).refine(({art:a}) => inOrder(0,a.window,a.snow,.5,a.tassel,a.quiet,a.shine,a.dawn,1),
  '近枝流苏、金晖和朝霞按诗节出现');

// 五上。诗的题目和作者是同一段朗读，草芽的位置只随镜头俯仰改变。
const earlygrass = z.strictObject({
  renderer:z.literal('earlygrass'), ...controls, sound,
  art:z.strictObject({ width:z.literal(742), height:z.literal(429), eaves:unit, drizzle:unit, green:unit, bend:unit, blade:unit }),
}).refine(({art:a}) => inOrder(0,a.eaves,a.drizzle,a.green,.5,a.bend,a.blade,1), '先远看草色，再俯身看疏芽');
const firstsnow = z.strictObject({
  renderer:z.literal('firstsnow'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(1492), height:z.literal(1057), gale:unit, calm:unit, flakes:unit, night:unit,
    crack:unit, sun:unit, willow:unit, pine:unit, gust:unit, spray:unit, bow:unit, corn:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.gale,a.calm,a.flakes,a.night,a.crack,a.sun,.5,a.willow,a.pine,a.gust,a.spray,a.bow,a.corn,1)
  && accentsFit(s,clock.marks.at(-1)!), '风停后下雪，夜里断枝，天晴再看树上飞落的雪末');
const finch = z.strictObject({
  renderer:z.literal('finch'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(252), height:z.literal(150), cover:unit, peek:unit, out:unit, fly:unit, desk:unit,
    cup:unit, sip:unit, paper:unit, nib:unit, home:unit, shoulder:unit, still:unit, sleep:unit, write:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.cover,a.peek,a.out,a.fly,.5,a.desk,a.cup,a.sip,a.paper,a.nib,a.home,a.shoulder,a.still,a.sleep,a.write,1)
  && accentsFit(s,clock.marks.at(-1)!), '先到杯沿，再到笔尖，归笼后另一天才落肩、停笔、睡着');
const pyramid = z.strictObject({
  renderer:z.literal('pyramid'), ...controls, sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(378), side:unit, measure:unit, high:unit, turn:unit,
    base:unit, returning:unit }),
}).refine(({art:a}) => inOrder(0,a.side,a.measure,a.high,.5,a.turn,a.base,a.returning,1), '侧面比高度，转到正上方看塔基');

// 五上第二批。画面先后的约束与互相独立的远近声轨都在装入课本前检查。
const pinebrook = z.strictObject({
  renderer:z.literal('pinebrook'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(745), height:z.literal(483), dusk:unit, moon:unit, rocks:unit, rustle:unit,
    returning:unit, lotus:unit, bow:unit, rest:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.dusk,a.moon,a.rocks,.5,a.rustle,a.returning,a.lotus,a.bow,a.rest,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '竹林先有响动才见归人，莲叶先分开才见船头');
const egret = z.strictObject({
  renderer:z.literal('egret'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(767), height:z.literal(354), quill:unit, field:unit, frame:unit, dawn:unit,
    perch:unit, evening:unit, skim:unit, quiet:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.quill,a.field,a.frame,a.dawn,.5,a.perch,a.evening,a.skim,a.quiet,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '水田、清晨树梢、黄昏低飞分开取景');
const osmanthus = z.strictObject({
  renderer:z.literal('osmanthus'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(1492), height:z.literal(1059), leaf:unit, hidden:unit, bloom:unit, yard:unit,
    grip:unit, shake:unit, fall:unit, shower:unit, earth:unit, tin:unit, tea:unit, home:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.leaf,a.hidden,a.bloom,a.yard,a.grip,.5,a.shake,a.fall,a.shower,a.earth,a.tin,a.tea,a.home,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '看到叶间小花再摇，花落后才收进铁盒');
const peanut = z.strictObject({
  renderer:z.literal('peanut'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(746), height:z.literal(645), plant:unit, moon:unit, fruit:unit, high:unit,
    low:unit, wait:unit, dig:unit, pods:unit, still:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.plant,a.moon,a.fruit,.5,a.high,a.low,a.wait,a.dig,a.pods,a.still,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '先看枝头，再等花生长成，挖起后才能看见荚果');
const tunnel = z.strictObject({
  renderer:z.literal('tunnel'), ...controls, sound,
  art:z.strictObject({ width:z.literal(320), height:z.literal(269), plain:unit, earth:unit, bend:unit, field:unit,
    room:unit, lamp:unit, light:unit, wheel:unit, back:unit }),
}).refine(({art:a}) => inOrder(0,a.plain,a.earth,a.bend,a.field,a.room,.5,a.lamp,a.light,a.wheel,a.back,1),
  '先交代庄稼和厚土，再见洞中灯火和纺车');
const speed = z.strictObject({
  renderer:z.literal('speed'), ...controls, sound,
  art:z.strictObject({ width:z.literal(745), height:z.literal(948), ready:unit, start:unit, half:unit, finish:unit,
    sky:unit, dive:unit, far:unit }),
}).refine(({art:a}) => inOrder(0,a.ready,a.start,a.half,.5,a.finish,a.sky,a.dive,a.far,1),
  '两条路在同一时刻起止，游隼另起一景');
const solar = z.strictObject({
  renderer:z.literal('solar'), ...controls, sound,
  art:z.strictObject({ width:z.literal(230), height:z.literal(205), fire:unit, shore:unit, heat:unit, vapour:unit,
    cool:unit, cloud:unit, rain:unit, wind:unit, clear:unit }),
}).refine(({art:a}) => inOrder(0,a.fire,a.shore,a.heat,a.vapour,.5,a.cool,a.cloud,a.rain,a.wind,a.clear,1),
  '水蒸气先散在空中，遇冷成云，雨落回水面');
const sewing = z.strictObject({
  renderer:z.literal('sewing'), ...controls, sound,
  art:z.strictObject({ width:z.literal(735), height:z.literal(1059), door:unit, rows:unit, lamp:unit, call:unit,
    back:unit, turn:unit, eyes:unit, roll:unit, palm:unit, sit:unit, bend:unit, lean:unit, sew:unit, book:unit }),
}).refine(({art:a}) => inOrder(0,a.door,a.rows,a.lamp,a.call,a.back,a.turn,.5,a.eyes,a.roll,a.palm,a.sit,a.bend,a.lean,a.sew,a.book,1),
  '喊母亲后停机，递钱后四次立刻连贯收紧');

// 五下第一批。原画尺寸与观察顺序逐篇校验。
const gondola = z.strictObject({
  renderer:z.literal('gondola'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(714), height:z.literal(744),
    skiff:unit, seat:unit, arch:unit, clear:unit, traffic:unit, turn:unit, port:unit, show:unit, disperse:unit, reflection:unit, sleep:unit }),
}).refine(({art:a}) => inOrder(0,a.skiff,a.seat,a.arch,a.clear,a.traffic,.5,a.turn,a.port,a.show,a.disperse,a.reflection,a.sleep,1),
  '先入艇过桥再看两岸退后，船散了才留下月影');
const honeybee = z.strictObject({
  renderer:z.literal('honeybee'), ...controls, clock:readingClock(320), sound:twoAccents,
  art:z.strictObject({ width:z.literal(1454), height:z.literal(1017),
    hover:unit, rest:unit, tree:unit, breeze:unit, light:unit, hats:unit, weeds:unit, ears:unit, dragonfly:unit, water:unit, drops:unit, growth:unit, cloud:unit, nap:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.hover,a.rest,a.tree,a.breeze,a.light,a.hats,a.weeds,.5,a.ears,a.dragonfly,a.water,a.drops,a.growth,a.cloud,a.nap,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '蜂先悬停再落花，分清两穗后才扬水，云过草帽收镜');
const racehorse = z.strictObject({
  renderer:z.literal('racehorse'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(265), height:z.literal(343),
    line:unit, ready:unit, pair:unit, first:unit, reset:unit, second:unit, swap:unit, third:unit, after:unit }),
}).refine(({art:a}) => inOrder(0,a.line,a.ready,a.pair,a.first,a.reset,.5,a.second,a.swap,a.third,a.after,1),
  '每一场换一对马，三场依次前进，出过场的马不能重复上场');
const oxbow = z.strictObject({
  renderer:z.literal('oxbow'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(717), height:z.literal(861),
    pond:unit, sink:unit, lip:unit, mirror:unit, rider:unit, reed:unit, home:unit }),
}).refine(({art:a}) => inOrder(0,a.pond,a.sink,a.lip,.5,a.mirror,a.rider,a.reed,a.home,1),
  '先有山衔落日再见水中寒漪，牛背和牧童坐在同一处');

// 五下第二批。原画尺寸与观察顺序逐篇校验。
const icedisc = z.strictObject({
  renderer:z.literal('icedisc'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(715), height:z.literal(250),
    basin:unit, lift:unit, thread:unit, bell:unit, tap:unit, ripples:unit, slip:unit, breakage:unit, shards:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.basin,a.lift,a.thread,.5,a.bell,a.tap,a.ripples,a.slip,a.breakage,a.shards,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '脱盆后再穿丝，敲响时冰片仍完整，落地后才散开');
const reedmoon = z.strictObject({
  renderer:z.literal('reedmoon'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(1454), height:z.literal(1015),
    plain:unit, pond:unit, stars:unit, willow:unit, moon:unit, reflected:unit, dream:unit, lake:unit, desert:unit, sea:unit, alpine:unit, home:unit, garden:unit, memory:unit }),
}).refine(({art:a}) => inOrder(0,a.plain,a.pond,a.stars,a.willow,a.moon,a.reflected,.5,a.dream,a.lake,a.desert,a.sea,a.alpine,a.home,a.garden,a.memory,1),
  '平原只画苇坑，远游各地换远岸，结尾回到故乡的小月亮');
const mistfleet = z.strictObject({
  renderer:z.literal('mistfleet'), ...controls, clock:readingClock(320), sound:sound,
  art:z.strictObject({ width:z.literal(337), height:z.literal(480),
    quay:unit, cover:unit, straw:unit, night:unit, tied:unit, mist:unit, west:unit, line:unit, first:unit, turn:unit, east:unit, both:unit, clear:unit, return:unit }),
}).refine(({art:a}) => inOrder(0,a.quay,a.cover,a.straw,a.night,a.tied,a.mist,.5,a.west,a.line,a.first,a.turn,a.east,a.both,a.clear,a.return,1),
  '北岸不换边，两舷有不同的草把记号，船头由西转东后才轮到另一舷');
const curtainfall = z.strictObject({
  renderer:z.literal('curtainfall'), ...controls, clock:readingClock(320), sound:sound,
  art:z.strictObject({ width:z.literal(1132), height:z.literal(899),
    peak:unit, spring:unit, source:unit, sheet:unit, crouch:unit, leap:unit, through:unit, bridge:unit, back:unit, cave:unit, out:unit, again:unit, crowd:unit, rest:unit }),
}).refine(({art:a}) => inOrder(0,a.peak,a.spring,a.source,a.sheet,a.crouch,a.leap,a.through,.5,a.bridge,a.back,a.cave,a.out,a.again,a.crowd,a.rest,1),
  '跳过水帘以后才见桥，桥下的水从身后落下，往外跳时方向相反');
const silkites = z.strictObject({
  renderer:z.literal('silkites'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(553), height:z.literal(402),
    bamboo:unit, snag:unit, yard:unit, figures:unit, kite:unit, lift:unit, roof:unit, down:unit, wind:unit, spool:unit, snip:unit, speck:unit, gone:unit, quiet:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.bamboo,a.snag,a.yard,a.figures,a.kite,a.lift,.5,a.roof,a.down,a.wind,a.spool,a.snip,a.speck,a.gone,a.quiet,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '先认挂在竹梢的大蝴蝶，放不起的风筝落回屋边，最后飞远的是另一群');
const mast = z.strictObject({
  renderer:z.literal('mast'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(714), height:z.literal(1012),
    deck:unit, brim:unit, pole:unit, rope:unit, high:unit, end:unit, gap:unit, still:unit, wait:unit, water:unit, rings:unit, safe:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.deck,a.brim,a.pole,a.rope,a.high,.5,a.end,a.gap,a.still,a.wait,a.water,a.rings,a.safe,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '以甲板和海面作参照，帽子先抵达横木，船下水响只随正文出现一次');
const polder = z.strictObject({
  renderer:z.literal('polder'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(826),
    canal:unit, cattle:unit, calf:unit, far:unit, herd:unit, run:unit, field:unit, milk:unit, evening:unit, boat:unit, gone:unit, twilight:unit, beacon:unit }),
}).refine(({art:a}) => inOrder(0,a.canal,a.cattle,a.calf,a.far,a.herd,a.run,.5,a.field,a.milk,a.evening,a.boat,a.gone,a.twilight,a.beacon,1),
  '草场的风车是同一个参照，运奶船走后再入夜，亮处只剩远方灯塔');
const nile = z.strictObject({
  renderer:z.literal('nile'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(716), height:z.literal(1017),
    field:unit, river:unit, float:unit, source:unit, road:unit, foot:unit, face:unit, name:unit, evening:unit, last:unit }),
}).refine(({art:a}) => inOrder(0,a.field,a.river,a.float,a.source,a.road,.5,a.foot,a.face,a.name,a.evening,a.last,1),
  '先看河岸的几种金色汇成一片，靠近塔身分辨石块，再退回夕照');

// 六上第一批。原画尺寸与观察顺序逐篇校验。
const grassland = z.strictObject({
  renderer:z.literal('grassland'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1492), height:z.literal(894),
    plain:unit, flock:unit, crest:unit, dip:unit, past:unit, hush:unit, bird:unit, ribbon:unit, herd:unit, welcome:unit, approach:unit, turn:unit, lead:unit, camp:unit, tea:unit, dance:unit, sunset:unit, part:unit }),
}).refine(({art:a}) => inOrder(0,a.plain,a.flock,a.crest,a.dip,a.past,a.hush,a.bird,a.ribbon,a.herd,a.welcome,.5,a.approach,a.turn,a.lead,a.camp,a.tea,a.dance,a.sunset,a.part,1),
  '同一片近草、远丘和河带量出远近。先见羊群上下，行过寂静地带才见远马和来客');
const lakesquall = z.strictObject({
  renderer:z.literal('lakesquall'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(744), height:z.literal(344),
    cloud:unit, ink:unit, shore:unit, pearl:unit, rain:unit, wind:unit, split:unit, clear:unit, glass:unit }),
}).refine(({art:a}) => inOrder(0,a.cloud,a.ink,a.shore,a.pearl,a.rain,.5,a.wind,a.split,a.clear,a.glass,1),
  '一重山和船头留在原处作参照，先云后雨，横风掀开之后才看见水天相接');
const bamboodoll = z.strictObject({
  renderer:z.literal('bamboodoll'), ...controls, clock:readingClock(320), sound:threeAccents,
  art:z.strictObject({ width:z.literal(786), height:z.literal(509),
    poles:unit, torso:unit, arms:unit, string:unit, desk:unit, slit:unit, pull:unit, pose:unit, swing:unit, pair:unit, jam:unit, gear:unit, shell:unit, loose:unit, ring:unit, screen:unit, down:unit, empty:unit, glass:unit, teacher:unit, quiet:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.poles,a.torso,a.arms,a.string,a.desk,a.slit,a.pull,a.pose,a.swing,.5,a.pair,a.jam,a.gear,a.shell,a.loose,a.ring,a.screen,a.down,a.empty,a.glass,a.teacher,a.quiet,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '一节身体、八节四肢和一根鞋线分别定位。脚落在桌缝边，线一松一紧才带动关节');
const draftmark = z.strictObject({
  renderer:z.literal('draftmark'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(746), height:z.literal(341),
    empty:unit, elephant:unit, board:unit, deep:unit, mark:unit, back:unit, rise:unit, load:unit, line:unit, equal:unit, repeat:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.empty,a.elephant,a.board,a.deep,a.mark,.5,a.back,a.rise,a.load,a.line,a.equal,a.repeat,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '水线固定，刻痕在船身上，载重改变时跟随船身。待刻痕再次齐平再比较');

// 六上第二批。原画尺寸与观察顺序逐篇校验。
const lilac = z.strictObject({
  renderer:z.literal('lilac'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(506), height:z.literal(393),
    street:unit, rows:unit, wall:unit, school:unit, moon:unit, sill:unit, white:unit, green:unit, red:unit, single:unit, many:unit, shower:unit, bead:unit, wet:unit, question:unit, stem:unit, bud:unit, knot:unit, after:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.street,a.rows,a.wall,a.school,a.moon,a.sill,a.white,a.green,a.red,.5,a.single,a.many,a.shower,a.bead,a.wet,a.question,a.stem,a.bud,a.knot,a.after,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '街边、月下和窗前三处花影有远近，细雨落下，同一枝上同时看见四瓣开花和圆花苞');
const nightpath = z.strictObject({
  renderer:z.literal('nightpath'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(745), height:z.literal(949),
    moon:unit, wake:unit, flight:unit, breeze:unit, rice:unit, pond:unit, stars:unit, drops:unit, grove:unit, bend:unit, inn:unit, calm:unit }),
}).refine(({art:a}) => inOrder(0,a.moon,a.wake,a.flight,a.breeze,a.rice,a.pond,.5,a.stars,a.drops,a.grove,a.bend,a.inn,a.calm,1),
  '茅店一直在社林后，同一棵近树遮住它，转到溪桥旁才看得见');
const palace = z.strictObject({
  renderer:z.literal('palace'), ...controls, clock:readingClock(320), sound:fourTracks,
  art:z.strictObject({ width:z.literal(571), height:z.literal(311),
    city:unit, corner:unit, gate:unit, bridge:unit, arch:unit, trio:unit, terrace:unit, throne:unit, detail:unit, axis:unit, court:unit, central:unit, last:unit, split:unit, inner:unit, kin:unit, garden:unit, north:unit, reverse:unit, view:unit, history:unit, shed:unit }),
}).refine(({art:a}) => inOrder(0,a.city,a.corner,a.gate,a.bridge,a.arch,a.trio,a.terrace,a.throne,a.detail,a.axis,a.court,.5,a.central,a.last,a.split,a.inner,a.kin,a.garden,a.north,a.reverse,a.view,a.history,a.shed,1),
  '从南到北同一条中轴，三殿和三宫依次排开。过神武门再转身回看，材料二单独回到太和门');
const planet = z.strictObject({
  renderer:z.literal('planet'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(1492), height:z.literal(997),
    cloud:unit, full:unit, veil:unit, retreat:unit, mote:unit, orbit:unit, stone:unit, strata:unit, living:unit, thin:unit, vast:unit, reach:unit, wait:unit, return:unit, fragile:unit, garden:unit, end:unit }),
}).refine(({art:a}) => inOrder(0,a.cloud,a.full,a.veil,a.retreat,a.mote,a.orbit,a.stone,.5,a.strata,a.living,a.thin,a.vast,a.reach,a.wait,a.return,a.fragile,a.garden,a.end,1),
  '先看云和蓝边，再退远看见地球之小。进入近地景观才有风和水，不在星际传声');
const fieldgate = z.strictObject({
  renderer:z.literal('fieldgate'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(598), height:z.literal(430),
    hedge:unit, roof:unit, row:unit, bloom:unit, bank:unit, bend:unit, latch:unit, open:unit, peaks:unit, near:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.hedge,a.roof,a.row,a.bloom,.5,a.bank,a.bend,a.latch,a.open,a.peaks,a.near,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '先沿田边的弯水看到篱门。近门遮住两山，向里转开，山的高度和前后次序不变');
const gears = z.strictObject({
  renderer:z.literal('gears'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(600), height:z.literal(600),
    sound:unit, pocket:unit, hear:unit, closer:unit, refuse:unit, guess:unit, ask:unit, knife:unit, crack:unit, open:unit, jewels:unit, wheels:unit, tail:unit, glass:unit, shut:unit, wait:unit, again:unit, caution:unit, story:unit, wonder:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.sound,a.pocket,a.hear,a.closer,a.refuse,a.guess,a.ask,a.knife,.5,a.crack,a.open,a.jewels,a.wheels,a.tail,a.glass,a.shut,a.wait,a.again,a.caution,a.story,a.wonder,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '表盖绕铰链转动，表内的齿轮和摆件有固定轴。看得见、听得见的和孩子猜的分开');
const melon = z.strictObject({
  renderer:z.literal('melon'), ...controls, clock:readingClock(320), sound:fourTracks,
  art:z.strictObject({ width:z.literal(744), height:z.literal(492),
    moon:unit, fruit:unit, boy:unit, dodge:unit, year:unit, visit:unit, silver:unit, talk:unit, snow:unit, patch:unit, birds:unit, shore:unit, shell:unit, night:unit, rustle:unit, pass:unit, tide:unit, jump:unit, walls:unit, leave:unit, gift:unit }),
}).refine(({art:a}) => inOrder(0,a.moon,a.fruit,a.boy,a.dodge,a.year,a.visit,a.silver,a.talk,a.snow,.5,a.patch,a.birds,a.shore,a.shell,a.night,a.rustle,a.pass,a.tide,a.jump,a.walls,a.leave,a.gift,1),
  '同一个月下瓜地与四角院墙交替出现，近处檐口收窄视野，再移到海面比较');
const reflections = z.strictObject({
  renderer:z.literal('reflections'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(1490), height:z.literal(1039),
    light:unit, dim:unit, dream:unit, shore:unit, pagoda:unit, mirror:unit, paddle:unit, wide:unit, blend:unit, restore:unit, float:unit, flower:unit, shred:unit, ribbon:unit, weave:unit, clear:unit, again:unit, shake:unit, shard:unit, room:unit, recall:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.light,a.dim,a.dream,a.shore,a.pagoda,a.mirror,a.paddle,a.wide,.5,a.blend,a.restore,a.float,a.flower,a.shred,a.ribbon,a.weave,a.clear,a.again,a.shake,a.shard,a.room,a.recall,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '岸上和倒影由同一幅画生成，拨水后红花与云影只在水中交织，平复时才合拢');

// 六下第一批。原画尺寸与观察顺序逐篇校验。
const gander = z.strictObject({
  renderer:z.literal('gander'), ...controls, clock:readingClock(320), sound:threeAccents,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(1783),
    mirror:unit, small:unit, latch:unit, yard:unit, chicken:unit, surround:unit, feline:unit, crouch:unit, bristle:unit, leap:unit, calm:unit, cattle:unit, close:unit, leave:unit, wall:unit, garden:unit, flock:unit, call:unit, attempt:unit, fall:unit, return:unit, boy:unit, jump:unit, hold:unit, up:unit, high:unit, ride:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.mirror,a.small,a.latch,a.yard,a.chicken,a.surround,a.feline,a.crouch,a.bristle,a.leap,a.calm,.5,a.cattle,a.close,a.leave,a.wall,a.garden,a.flock,a.call,a.attempt,a.fall,a.return,a.boy,a.jump,a.hold,a.up,a.high,a.ride,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '镜子与房门留作身高的尺度，越过门边才看见猫和牛。第一次扑翅落回地上，抱住雄鹅才一起越过屋顶');
const dayflow = z.strictObject({
  renderer:z.literal('dayflow'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(1432), height:z.literal(1009),
    gone:unit, return:unit, bare:unit, willow:unit, petals:unit, pink:unit, ask:unit, palm:unit, bead:unit, goneDrop:unit, light:unit, slant:unit, basin:unit, rice:unit, gaze:unit, hand:unit, night:unit, foot:unit, morning:unit, shadow:unit, smoke:unit, mist:unit, again:unit }),
}).refine(({art:a}) => inOrder(0,a.gone,a.return,a.bare,a.willow,a.petals,a.pink,a.ask,a.palm,a.bead,a.goneDrop,a.light,a.slant,a.basin,.5,a.rice,a.gaze,a.hand,a.night,a.foot,a.morning,a.shadow,a.smoke,a.mist,a.again,1),
  '窗外花开叶落能往复，斜光只往前走；水滴和大海融为一处时，风声也要退出');
const springnight = z.strictObject({
  renderer:z.literal('springnight'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(675), height:z.literal(914),
    arrival:unit, rain:unit, dark:unit, night:unit, damp:unit, path:unit, lamp:unit, reflect:unit, morning:unit, wet:unit, heavy:unit }),
}).refine(({art:a}) => inOrder(0,a.arrival,a.rain,a.dark,a.night,a.damp,.5,a.path,a.lamp,a.reflect,a.morning,a.wet,a.heavy,1),
  '用同一段野径和船身对照明暗，入夜不移动船灯的位置，晨光落在被水压弯的花梗上');
const distantgrass = z.strictObject({
  renderer:z.literal('distantgrass'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(631), height:z.literal(545),
    roof:unit, drops:unit, green:unit, lane:unit, close:unit, stems:unit, back:unit, spring:unit, willow:unit }),
}).refine(({art:a}) => inOrder(0,a.roof,a.drops,a.green,a.lane,.5,a.close,a.stems,a.back,a.spring,a.willow,1),
  '投影同一片泥地上的每一株草，距离拉近只改变遮挡与占地面积。远望有绿意，脚下可以逐株找');

// 六下第二批。原画尺寸与观察顺序逐篇校验。
const newyear = z.strictObject({
  renderer:z.literal('newyear'), ...controls, clock:readingClock(320), sound:fourTracks,
  art:z.strictObject({ width:z.literal(1430), height:z.literal(1090),
    cold:unit, grain:unit, steam:unit, garlic:unit, market:unit, shop:unit, nuts:unit, year:unit, sugar:unit, sweep:unit, eve:unit, reunion:unit, board:unit, temple:unit, busy:unit, moon:unit, lamps:unit, street:unit, round:unit, quiet:unit, work:unit }),
}).refine(({art:a}) => inOrder(0,a.cold,a.grain,a.steam,a.garlic,a.market,a.shop,a.nuts,a.year,a.sugar,a.sweep,.5,a.eve,a.reunion,a.board,a.temple,a.busy,a.moon,a.lamps,a.street,a.round,a.quiet,a.work,1),
  '同一条街沿铺面展开，灯笼、门板和月色分别落在腊八、除夕、初一和元宵的日期上。收灯才回到日常');
const porridge = z.strictObject({
  renderer:z.literal('porridge'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(717), height:z.literal(293),
    dry:unit, inPot:unit, steam:unit, shelf:unit, late:unit, sigh:unit, hungry:unit, bowl:unit, split:unit, puff:unit, think:unit, bean:unit, lift:unit, look:unit, change:unit, brown:unit, dinner:unit, chopsticks:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.dry,a.inPot,a.steam,a.shelf,a.late,a.sigh,a.hungry,a.bowl,.5,a.split,a.puff,a.think,a.bean,a.lift,a.look,a.change,a.brown,a.dinner,a.chopsticks,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '八儿在灶下时锅沿挡住粥面，猜想浮在蒸气里。抱高以后才看清锅底，吃完落在碗筷旁');
const shipwreck = z.strictObject({
  renderer:z.literal('shipwreck'), ...controls, clock:readingClock(320), sound:fourTracks,
  art:z.strictObject({ width:z.literal(1435), height:z.literal(884),
    sail:unit, storm:unit, tide:unit, raft:unit, tent:unit, hills:unit, sprout:unit, ear:unit, print:unit, stockade:unit, grow:unit, leave:unit, island:unit, calendar:unit, weeks:unit, saved:unit, dog:unit, ink:unit, fence:unit, post:unit, ledger:unit, both:unit, balance:unit, live:unit }),
}).refine(({art:a}) => inOrder(0,a.sail,a.storm,a.tide,a.raft,a.tent,a.hills,a.sprout,a.ear,a.print,a.stockade,a.grow,a.leave,a.island,.5,a.calendar,a.weeks,a.saved,a.dog,a.ink,a.fence,a.post,a.ledger,a.both,a.balance,a.live,1),
  '梗概先走完二十八年，读到节选时从登岸重走。岸边木柱用长短不同的刻痕记日，海浪与住处陪着表格两边的文字');
const sunday = z.strictObject({
  renderer:z.literal('sunday'), ...controls, clock:readingClock(320), sound:sound,
  art:z.strictObject({ width:z.literal(716), height:z.literal(956),
    day:unit, gate:unit, hide:unit, basket:unit, bricks:unit, sky:unit, ants:unit, book:unit, empty:unit, busy:unit, noon:unit, nap:unit, washing:unit, wait:unit, sun:unit, foam:unit, cool:unit, fast:unit, embrace:unit, dusk:unit }),
}).refine(({art:a}) => inOrder(0,a.day,a.gate,a.hide,a.basket,a.bricks,a.sky,a.ants,a.book,a.empty,a.busy,.5,a.noon,a.nap,a.washing,a.wait,a.sun,a.foam,a.cool,a.fast,a.embrace,a.dusk,1),
  '只沿着同一方院落挪动，早晨还看得见门外的光，黄昏只剩盆沿一点反光。轻轻搓动的水纹独立于日影');
const rockbamboo = z.strictObject({
  renderer:z.literal('rockbamboo'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(560), height:z.literal(752),
    ridge:unit, grip:unit, stone:unit, root:unit, sharp:unit, gust:unit, resist:unit, other:unit, wind:unit }),
}).refine(({art:a}) => inOrder(0,a.ridge,a.grip,a.stone,a.root,.5,a.sharp,a.gust,a.resist,a.other,a.wind,1),
  '岩缝定住根。风从不同方向吹过时，竹竿各节绕上一节转，越过竹节的叶片仍然贴着枝条');
const homeward = z.strictObject({
  renderer:z.literal('homeward'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(612), height:z.literal(815),
    path:unit, march:unit, willow:unit, bend:unit, turn:unit, home:unit, falling:unit, snow:unit, pace:unit, wear:unit, empty:unit }),
}).refine(({art:a}) => inOrder(0,a.path,a.march,a.willow,a.bend,a.turn,.5,a.home,a.falling,a.snow,a.pace,a.wear,a.empty,1),
  '春日与雪天走同一道弯，柳树和岩石调换远近。归途的脚步逐渐变短，前面的路还没有走完');
const fishers = z.strictObject({
  renderer:z.literal('fishers'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(610), height:z.literal(603),
    shore:unit, crowd:unit, catch:unit, out:unit, farther:unit, boat:unit, roll:unit, tip:unit, hidden:unit, clear:unit, last:unit }),
}).refine(({art:a}) => inOrder(0,a.shore,a.crowd,a.catch,a.out,.5,a.farther,a.boat,a.roll,a.tip,a.hidden,a.clear,a.last,1),
  '从岸上看向江心，船身跟着远浪起落。近一层浪峰遮住一叶小舟，浪过船身重新露出');
const apricot = z.strictObject({
  renderer:z.literal('apricot'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(668), height:z.literal(478),
    step:unit, print:unit, moss:unit, door:unit, tap:unit, wait:unit, roof:unit, edge:unit, twig:unit, flower:unit, still:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.step,a.print,a.moss,a.door,a.tap,.5,a.wait,a.roof,a.edge,a.twig,a.flower,a.still,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '从苔痕抬头到门环，在合拢的木门前等一等。视点留在墙外，过了墙头才见一枝红杏');

// 一上第一批。原画尺寸与观察顺序逐篇校验。
const pebbles = z.strictObject({
  renderer:z.literal('pebbles'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(322), height:z.literal(498),
    find:unit, reach:unit, short:unit, think:unit, choose:unit, lift:unit, first:unit, second:unit, third:unit, high:unit, drink:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.find,a.reach,a.short,a.think,a.choose,.5,a.lift,a.first,a.second,a.third,a.high,a.drink,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '瓶口不动，三次投入的石子接触水面后才抬高水位，最后乌鸦低头');
const lotusfish = z.strictObject({
  renderer:z.literal('lotusfish'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(1001),
    inlet:unit, cluster:unit, under:unit, east:unit, west:unit, south:unit, north:unit, rest:unit }),
}).refine(({art:a}) => inOrder(0,a.inlet,a.cluster,a.under,a.east,.5,a.west,a.south,a.north,a.rest,1),
  '同一叶柄作参照，鱼过叶下，依次出现在东、西、南、北');
const sunshadow = z.strictObject({
  renderer:z.literal('sunshadow'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(336), height:z.literal(691),
    sun:unit, front:unit, back:unit, follow:unit, left:unit, right:unit, walk:unit, rest:unit }),
}).refine(({art:a}) => inOrder(0,a.sun,a.front,a.back,a.follow,.5,a.left,a.right,a.walk,a.rest,1),
  '光源和影子以鞋底为支点，和孩子面对同一方向看前后左右');
const gooseline = z.strictObject({
  renderer:z.literal('gooseline'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(747), height:z.literal(842),
    chill:unit, yellow:unit, fall:unit, look:unit, sky:unit, south:unit, wedge:unit, row:unit, far:unit }),
}).refine(({art:a}) => inOrder(0,a.chill,a.yellow,a.fall,a.look,a.sky,.5,a.south,a.wedge,a.row,a.far,1),
  '枝上黄叶先落，再抬头看同一群雁展开成人字和一字');

// 一上第二批。原画尺寸与观察顺序逐篇校验。
const moonboat = z.strictObject({
  renderer:z.literal('moonboat'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(2014),
    dusk:unit, arc:unit, tips:unit, aboard:unit, stars:unit, deep:unit }),
}).refine(({art:a}) => inOrder(0,a.dusk,a.arc,a.tips,.5,a.aboard,a.stars,a.deep,1),
  '两头尖先入画，靠近月牙后身边的星星移得更快');
const snowprints = z.strictObject({
  renderer:z.literal('snowprints'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(2120),
    flakes:unit, white:unit, arrive:unit, chick:unit, pup:unit, duck:unit, foal:unit, trail:unit, burrow:unit, sleep:unit }),
}).refine(({art:a}) => inOrder(0,a.flakes,a.white,a.arrive,a.chick,a.pup,.5,a.duck,a.foal,a.trail,a.burrow,a.sleep,1),
  '每组足迹在脚掌落地后出现，先竹叶、梅花、枫叶、月牙，再到青蛙洞口');
const rainpair = z.strictObject({
  renderer:z.literal('rainpair'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(745), height:z.literal(1059),
    cloud:unit, fall:unit, speak:unit, meadow:unit, dry:unit, land:unit, richer:unit, shoot:unit, bloom:unit, green:unit }),
}).refine(({art:a}) => inOrder(0,a.cloud,a.fall,a.speak,a.meadow,.5,a.dry,a.land,a.richer,a.shoot,a.bloom,a.green,1),
  '两颗雨点各有去处，原本有花的一边加深颜色，空地一边先长芽再开放');
const seasonwheel = z.strictObject({
  renderer:z.literal('seasonwheel'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(981), height:z.literal(702),
    soil:unit, bud:unit, bird:unit, lily:unit, frog:unit, rice:unit, bow:unit, frost:unit, belly:unit, winter:unit }),
}).refine(({art:a}) => inOrder(0,a.soil,a.bud,a.bird,a.lily,a.frog,.5,a.rice,a.bow,a.frost,a.belly,a.winter,1),
  '草芽、荷叶、谷穗和雪人按四节诗出现，先鞠躬再挺起肚子');
const tails = z.strictObject({
  renderer:z.literal('tails'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(651), height:z.literal(568),
    first:unit, ask:unit, long:unit, short:unit, umbrella:unit, next:unit, choice:unit, curve:unit, flat:unit, fan:unit }),
}).refine(({art:a}) => inOrder(0,a.first,a.ask,a.long,a.short,.5,a.umbrella,a.next,a.choice,a.curve,a.flat,a.fan,1),
  '每组三问先留在同一景别，答句才靠近对应的尾巴，最后孔雀开屏');
const couplets = z.strictObject({
  renderer:z.literal('couplets'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(364),
    mist:unit, rain:unit, wind:unit, flower:unit, voice:unit, lake:unit, willow:unit }),
}).refine(({art:a}) => inOrder(0,a.mist,a.rain,a.wind,a.flower,.5,a.voice,a.lake,a.willow,1),
  '成对观察云雨、雪风、花树、鸟虫、山水和柳桃，近枝与远山的位移不同');
const groves = z.strictObject({
  renderer:z.literal('groves'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(747), height:z.literal(805),
    light:unit, field:unit, one:unit, two:unit, three:unit, pair:unit, grove:unit, alone:unit, together:unit, gold:unit }),
}).refine(({art:a}) => inOrder(0,a.light,a.field,a.one,a.two,a.three,.5,a.pair,a.grove,a.alone,a.together,a.gold,1),
  '同一棵树从独木到林再到森，回到独木再让伙伴种出的树长高');
const dayarc = z.strictObject({
  renderer:z.literal('dayarc'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(746), height:z.literal(1060),
    sky:unit, count:unit, five:unit, earth:unit, sun:unit, moon:unit }),
}).refine(({art:a}) => inOrder(0,a.sky,a.count,a.five,.5,a.earth,a.sun,a.moon,1),
  '五重山从远到近依次显露，山坡与行人不动，抬头看日月交替');

// 一下第一批。原画尺寸与观察顺序逐篇校验。
const lotusleaf = z.strictObject({
  renderer:z.literal('lotusleaf'), ...controls, sound:springBirds,
  art:z.strictObject({ width:z.literal(715), height:z.literal(1436),
    pond:unit, green:unit, cradle:unit, pearl:unit, landing:unit, wings:unit, stage:unit, song:unit, umbrella:unit, dive:unit, splash:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.pond,a.green,a.cradle,a.pearl,a.landing,a.wings,.5,a.stage,a.song,a.umbrella,a.dive,a.splash,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '沿着同一片荷叶看水珠滚动、蜻蜓落脚、青蛙歌唱和水下的鱼');
const stormsigns = z.strictObject({
  renderer:z.literal('stormsigns'), ...controls, sound:springBirds,
  art:z.strictObject({ width:z.literal(1364), height:z.literal(1486),
    dark:unit, bend:unit, skim:unit, low:unit, wet:unit, catch:unit, pool:unit, surface:unit, air:unit, leave:unit, ant:unit, carry:unit, run:unit, thunder:unit, rain:unit, downpour:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.dark,a.bend,a.skim,a.low,a.wet,a.catch,a.pool,a.surface,.5,a.air,a.leave,a.ant,a.carry,a.run,a.thunder,a.rain,a.downpour,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '先低飞、浮水和搬运，读到雷声后才落雨');
const duckweed = z.strictObject({
  renderer:z.literal('duckweed'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(726), height:z.literal(643),
    bank:unit, pole:unit, white:unit, turn:unit, reveal:unit, parted:unit, wake:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.bank,a.pole,a.white,.5,a.turn,a.reveal,a.parted,a.wake,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '船头推开浮萍，船后保留一条水路，未经过的水面不提前分开');
const magpies = z.strictObject({
  renderer:z.literal('magpies'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(609), height:z.literal(571),
    tree:unit, nest:unit, solo:unit, lone:unit, grow:unit, branch:unit, answer:unit, day:unit, fly:unit, dusk:unit, home:unit, sleep:unit, happy:unit }),
}).refine(({art:a}) => inOrder(0,a.tree,a.nest,a.solo,a.lone,a.grow,a.branch,.5,a.answer,a.day,a.fly,a.dusk,a.home,a.sleep,a.happy,1),
  '第一棵树和窝始终可辨，新邻居来了一起飞出，天黑后各自回窝');

// 一下第二批。原画尺寸与观察顺序逐篇校验。
const budtip = z.strictObject({
  renderer:z.literal('budtip'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(718), height:z.literal(672),
    pool:unit, spring:unit, ripple:unit, shade:unit, tube:unit, tip:unit, hover:unit, feet:unit, rest:unit }),
}).refine(({art:a}) => inOrder(0,a.pool,a.spring,a.ripple,a.shade,.5,a.tube,a.tip,a.hover,a.feet,a.rest,1),
  '细流带动树影，近处的蜻蜓从悬停到把脚落在同一个卷叶尖上');
const sandfoam = z.strictObject({
  renderer:z.literal('sandfoam'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(1434), height:z.literal(1017),
    shore:unit, tiptoe:unit, tickle:unit, laugh:unit, retreat:unit, again:unit, shell:unit, shrimp:unit, basket:unit, out:unit, back:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.shore,a.tiptoe,a.tickle,a.laugh,a.retreat,.5,a.again,a.shell,a.shrimp,a.basket,a.out,a.back,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '潮边第一回只碰到脚尖，第二回才留下贝壳和小虾');
const insectyard = z.strictObject({
  renderer:z.literal('insectyard'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(716), height:z.literal(1016),
    high:unit, skim:unit, flowers:unit, dig:unit, burrow:unit, row:unit, pond:unit, tail:unit, thread:unit, web:unit }),
}).refine(({art:a}) => inOrder(0,a.high,a.skim,a.flowers,a.dig,a.burrow,.5,a.row,a.pond,a.tail,a.thread,a.web,1),
  '顺着六个地点观察翅膀、土洞、搬运、游水和接网');
const fireflywalk = z.strictObject({
  renderer:z.literal('fireflywalk'), ...controls, sound:oneAccent,
  art:z.strictObject({ width:z.literal(960), height:z.literal(738),
    room:unit, hush:unit, window:unit, path:unit, field:unit, smile:unit, night:unit, nest:unit, sleep:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.room,a.hush,a.window,.5,a.path,a.field,a.smile,a.night,a.nest,a.sleep,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '从窗里到窗外，同一片坡上先看花、再抬头看睡着的小鸟');
const moonlight = z.strictObject({
  renderer:z.literal('moonlight'), ...controls, sound:sound,
  art:z.strictObject({ width:z.literal(469), height:z.literal(586),
    room:unit, light:unit, frost:unit, raise:unit, moon:unit, lower:unit, home:unit }),
}).refine(({art:a}) => inOrder(0,a.room,a.light,a.frost,.5,a.raise,a.moon,a.lower,a.home,1),
  '月光和窗格在地上留下同一块光斑，抬头见月，低头落回原处');
const monkeytrail = z.strictObject({
  renderer:z.literal('monkeytrail'), ...controls, sound:threeAccents,
  art:z.strictObject({ width:z.literal(965), height:z.literal(668),
    path:unit, corn:unit, break:unit, shoulder:unit, peach:unit, toss:unit, pick:unit, melon:unit, drop:unit, hold:unit, hop:unit, smash:unit, chase:unit, gone:unit, empty:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.path,a.corn,a.break,a.shoulder,a.peach,a.toss,a.pick,.5,a.melon,a.drop,a.hold,a.hop,a.smash,a.chase,a.gone,a.empty,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '扛玉米、捧桃子、抱西瓜各有起止，丢下手里的才能再拿下一样');
const papaya = z.strictObject({
  renderer:z.literal('papaya'), ...controls, sound:twoAccents,
  art:z.strictObject({ width:z.literal(1003), height:z.literal(928),
    ripe:unit, fall:unit, plop:unit, startle:unit, run:unit, monkey:unit, others:unit, herd:unit, elephant:unit, stop:unit, ask:unit, listen:unit, lake:unit, again:unit, splash:unit, smile:unit }),
}).refine(({art:a,sound:s,clock}) => inOrder(0,a.ripe,a.fall,a.plop,a.startle,a.run,a.monkey,a.others,a.herd,.5,a.elephant,a.stop,a.ask,a.listen,a.lake,a.again,a.splash,a.smile,1)
  && accentsFit(s,clock.marks.at(-1)!),
  '两次落水都在果子落到湖面的瞬间。中间跟跑的动物要等野牛发问才停下');
const gecko = z.strictObject({
  renderer:z.literal('gecko'), ...controls, sound:fourTracks,
  art:z.strictObject({ width:z.literal(1091), height:z.literal(1290),
    wall:unit, bite:unit, break:unit, lost:unit, bank:unit, fish:unit, paddle:unit, tree:unit, ox:unit, fly:unit, roof:unit, swallow:unit, steer:unit, sad:unit, mother:unit, turn:unit, tail:unit }),
}).refine(({art:a}) => inOrder(0,a.wall,a.bite,a.break,a.lost,a.bank,a.fish,a.paddle,a.tree,a.ox,.5,a.fly,a.roof,a.swallow,a.steer,a.sad,a.mother,a.turn,a.tail,1),
  '挣脱、拨水、赶蝇、掌握方向、转身看到新尾巴分别卡在原句');

// 第一单元的原图图集和朗读切分都与印次绑定。合篇的时标不能跨入下一首。
function opening<K extends string>(renderer: K, width: number, height: number, marks: number) {
  return z.strictObject({
    renderer: z.literal(renderer), ...controls, clock: readingClock(marks), sound,
    art: z.strictObject({ width: z.literal(width), height: z.literal(height) }),
  }).refine(v => v.clock.marks.length === marks, '分镜须对齐本篇的逐句朗读');
}

export const LandscapeDesignSchema = z.discriminatedUnion('renderer', [
  waterfall, tower, peaks, well, haze, grass, stars, sword, gifts, forest, pond, weather, seeds, plum, parcel,
  vine, river, snow, ducks, fields, lake, homes, temple, grove, grapes, fishing, thaw, rainbow,
  counters, nines, hillside, hometown,
  clap, blossoms, praise, lamplight, festival, courtyard, storm, starfruit, ford, marsh,
  kite, sprouts, trail, crayons, nest, orioles, lotus, cocoon,
  meadow, kingfisher, tianmen, cricket,
  dongting, avenue, palette, geese, reef, birch, westlake, concert,
  zhaozhou, lotuspond, deepsea, sunset,
  sanqu, swallows, millpond, prawns, whisker, soap, gust, wonders,
  tide, xilin, creeper, yihe,
  stargaze, egrets, echo, burrow, pangu, jingwei, sparrow, rampart,
  cave, skylight, sunrise, amber,
  porter, butterfly, afterrain, goose, farm, springwater, emerald, frostbirch,
  earlygrass, firstsnow, finch, pyramid,
  pinebrook, egret, osmanthus, peanut, tunnel, speed, solar, sewing,
  gondola, honeybee, racehorse, oxbow,
  icedisc, reedmoon, mistfleet, curtainfall, silkites, mast, polder, nile,
  grassland, lakesquall, bamboodoll, draftmark,
  lilac, nightpath, palace, planet, fieldgate, gears, melon, reflections,
  gander, dayflow, springnight, distantgrass,
  newyear, porridge, shipwreck, sunday, rockbamboo, homeward, fishers, apricot,
  pebbles, lotusfish, sunshadow, gooseline,
  moonboat, snowprints, rainpair, seasonwheel, tails, couplets, groves, dayarc,
  lotusleaf, stormsigns, duckweed, magpies,
  budtip, sandfoam, insectyard, fireflywalk, moonlight, monkeytrail, papaya, gecko,
  opening('cosmos', 746, 1060, 4), opening('seasons', 504, 874, 17), opening('schoolyard', 747, 2120, 49),
  opening('willow', 727, 1016, 6), opening('springswifts', 215, 217, 6), opening('peachducks', 717, 335, 6),
  opening('plumfield', 367, 336, 6), opening('thatched', 367, 336, 10), opening('mulberry', 715, 250, 6),
  opening('frogpond', 713, 947, 8), opening('flowerschool', 754, 1060, 34), opening('mooncourt', 558, 191, 6),
  opening('calfmeadow', 465, 648, 10), opening('mistmoor', 630, 516, 6),
  opening('palacewillow', 697, 256, 6), opening('starloom', 697, 256, 12),
  opening('insectnotes', 373, 848, 95),
  opening('sunglyphs', 140, 1309, 9), opening('plumsoul', 543, 751, 139),
]);
export type LandscapeDesign = z.infer<typeof LandscapeDesignSchema>;

export const BookSceneSchema = z.strictObject({
  v: z.literal(1), page: z.int().positive(), entry: z.string().min(1).max(200),
  zone: z.string().min(1).max(160), anchor: hash,
  assets: z.strictObject({ ink: hash, far: hash, near: hash }),
  design: LandscapeDesignSchema,
});
export type BookScene = z.infer<typeof BookSceneSchema>;
