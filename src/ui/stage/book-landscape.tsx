/**
 * 孩子课本的动景插画和原字层。贴在 PDF 高清画布和标记之间，不接收指针，横滑由书页判定。
 * 连页共用一张图集和一个时钟，只重绘视口里的插画，更新时不重排整本书。
 */
import { Fragment, forwardRef, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import { BOOK_W, type BookSheet, type ReadPart } from '../../chalk/index.ts';
import type { LandscapeDesign } from '../../schema/index.ts';
import type { SceneBrushes, SceneLayers } from '../../schema/scene-layers.ts';
import { loadLib } from './pdf.ts';
import type { LandscapeEvent, LandscapeFrame } from './protocol.ts';
import { upperPaper, upperReading, upperSpread } from './upper-paper.ts';
import { ease } from './garden-art.ts';

// 已核对过的连续画页数。只铺正文所在的纸，后面的题目继续用原书。
const sheetCounts: Record<LandscapeDesign['renderer'], number> = {
  waterfall:1, tower:1, peaks:2, well:1, haze:2, grass:1, stars:2, sword:1, gifts:2, forest:1,
  pond:3, weather:2, seeds:2, plum:1, parcel:1,
  vine:2, snow:1, ducks:1, river:2,
  fields:2, lake:1, homes:3, temple:1,
  grove:1, fishing:1, grapes:2, thaw:3, rainbow:2,
  counters:1, nines:1, hillside:2, hometown:2,
  clap:2, blossoms:1, praise:3, lamplight:2, festival:3, courtyard:1,
  storm:1, starfruit:2, ford:3, marsh:3,
  kite:1, sprouts:1, trail:2, crayons:2, nest:2, orioles:1, lotus:1, cocoon:2,
  meadow:2, kingfisher:2, tianmen:1, cricket:3,
  dongting:1, westlake:1, avenue:2, palette:2, geese:2, reef:2, birch:2, concert:2,
  zhaozhou:2, lotuspond:2, deepsea:2, sunset:2,
  sanqu:1, swallows:2, millpond:4, prawns:2, whisker:3, soap:2, gust:2, wonders:2,
  tide:2, xilin:1, creeper:2, yihe:2,
  stargaze:2, egrets:1, echo:3, burrow:3, pangu:2, jingwei:1, sparrow:2, rampart:2,
  cave:3, skylight:2, sunrise:2, amber:3,
  porter:3, butterfly:1, afterrain:2, goose:3, farm:3, springwater:1, emerald:2, frostbirch:1,
  earlygrass:1, firstsnow:2, finch:2, pyramid:2,
  gondola:2, honeybee:3, racehorse:2, oxbow:1,
  icedisc:1, reedmoon:2, mistfleet:3, curtainfall:3, silkites:3, mast:2, polder:2, nile:1,
  grassland:3, lakesquall:1, bamboodoll:4, draftmark:1,
  lilac:2, nightpath:1, palace:5, planet:2, fieldgate:1, gears:3, melon:4, reflections:2,
  gander:6, dayflow:2, springnight:1, distantgrass:1,
  newyear:5, porridge:3, shipwreck:7, sunday:4, rockbamboo:1, homeward:1, fishers:1, apricot:1,
  pebbles:2, lotusfish:1, sunshadow:1, gooseline:1,
  moonboat:1, snowprints:1, rainpair:1, seasonwheel:2, tails:2, couplets:1, groves:1, dayarc:1,
  lotusleaf:2, stormsigns:3, duckweed:1, magpies:2,
  budtip:1, sandfoam:2, insectyard:1, fireflywalk:1, moonlight:1, monkeytrail:2, papaya:3, gecko:3,
  pinebrook:1, egret:2, osmanthus:2, peanut:2, tunnel:3, speed:2, solar:2, sewing:4,
};

// 园地里同页上方还有写字格或玩具图。原图、原字的裁切范围和横滑范围要一致。
function artTop(kind: LandscapeDesign['renderer'], index: number) {
  const top = upperPaper[kind]?.[index]?.top;
  if (top !== undefined) return top;
  // 末页的田字格在正文和河岸之间，保留原纸到最后一个格子以下。
  if (kind === 'ford' && index === 2) return 1105;
  if (kind === 'plum') return 788;
  if (kind === 'butterfly') return 698;
  if (kind === 'nines') return 816;
  if (kind === 'hometown' && index === 0) return 898;
  // 《望天门山》上方的《鹿柴》与两首之间的山林仍取自原书。
  if (kind === 'tianmen') return 825;
  // 上半页的《暮江吟》也有江岸图，不能连着一起换。
  if (kind === 'xilin') return 853;
  if (kind === 'egrets') return 332;
  // 《水泥道》的第二幅画印在写字格下方，末段和格子之间仍是原纸。
  if (kind === 'avenue' && index === 1) return 740;
  if (kind === 'lotuspond' && index === 1) return 1146;
  return 0;
}

// 插画只覆盖到当前作品的末端。生字格、写话题及其插图留在 PDF，横滑也只在这条线以上生效。
function artBottom(kind: LandscapeDesign['renderer'], index: number, height: number) {
  const bottom = upperPaper[kind]?.[index]?.bottom;
  if (bottom !== undefined) return bottom;
  if (kind === 'pond' && index === 2) return 720;
  if (kind === 'fields' && index === 1) return 390;
  if (kind === 'temple') return 704;
  if (kind === 'fishing') return 719;
  if (kind === 'grapes' && index === 1) return 1058;
  if (kind === 'hillside' && index === 1) return 365;
  if (kind === 'rainbow' && index === 1) return 524;
  if (kind === 'lamplight' && index === 1) return 398;
  if (kind === 'praise' && index === 2) return 296;
  if (kind === 'festival' && index === 2) return 432;
  if (kind === 'meadow' && index === 1) return 434;
  if (kind === 'kingfisher' && index === 1) return 503;
  if (kind === 'cricket' && index === 2) return 608;
  if (kind === 'dongting') return 693;
  if (kind === 'westlake') return 532;
  if (kind === 'palette' && index === 1) return 475;
  if (kind === 'geese' && index === 1) return 1114;
  if (kind === 'concert' && index === 1) return 622;
  if (kind === 'zhaozhou' && index === 1) return 548;
  if (kind === 'deepsea' && index === 1) return 457;
  if (kind === 'sanqu') return 550;
  if (kind === 'swallows' && index === 1) return 523;
  if (kind === 'prawns' && index === 1) return 1170;
  if (kind === 'whisker' && index === 2) return 576;
  if (kind === 'gust' && index === 1) return 489;
  if (kind === 'tide' && index === 1) return 928;
  if (kind === 'creeper' && index === 1) return 929;
  if (kind === 'stargaze' && index === 1) return 239;
  if (kind === 'burrow' && index === 2) return 196;
  if (kind === 'pangu' && index === 1) return 587;
  if (kind === 'jingwei') return 468;
  if (kind === 'rampart' && index === 1) return 302;
  if (kind === 'cave' && index === 2) return 617;
  if (kind === 'amber' && index === 2) return 680;
  if (kind === 'goose' && index === 2) return 489;
  if (kind === 'farm' && index === 2) return 431;
  if (kind === 'emerald' && index === 1) return 357;
  if (kind === 'finch' && index === 1) return 1244;
  // 尺寸、注释和尺寸线在不同绘制层，整幅侧视图连同标注一起留在原纸上。
  if (kind === 'pyramid' && index === 0) return 636;
  // 石泉落在下一首题名右边。收完石岸再交还原页，手势只到上半首的莲叶。
  if (kind === 'pinebrook') return 895;
  if (kind === 'egret' && index === 1) return 582;
  if (kind === 'peanut' && index === 1) return 572;
  if (kind === 'tunnel' && index === 2) return 685;
  if (kind === 'solar' && index === 1) return 645;
  if (kind === 'sewing' && index === 3) return 314;
  return height;
}

// 插画被原书的旁批或生字栏分成两处。透明字、动景和手势一起跳过这段。
function paperBand(kind: LandscapeDesign['renderer'] | undefined, index: number) {
  const keep = kind && upperPaper[kind]?.[index]?.keep;
  if (keep) return keep;
  if (kind === 'millpond' && index === 3) return [816,990];
  if (kind === 'yihe' && index === 1) return [904,1176];
  if (kind === 'echo' && index === 2) return [476,1017];
  // 日出的海面印在课后题下方，保留中间的识字栏、加点字和选做题。
  if (kind === 'sunrise' && index === 1) return [453,1176];
  if (kind === 'earlygrass') return [563,1059];
  if (kind === 'firstsnow' && index === 1) return [856,1242];
  if (kind === 'pyramid' && index === 1) return [703,1092];
  if (kind === 'springwater') return [1081,1206];
  if (kind === 'afterrain' && index === 1) return [1119,1231];
}

type Paint = (time: number, elapsed: number, distance: number, manual: boolean, presence?: number, foot?: number, viewportTop?: number) => void;
// 逐篇模块在构建时把本地画笔常量编成数据槽。没有随书数据的旧课直接用原值。
function bindBrush<T>(create:T, layers?:SceneBrushes):T {
  if (!layers) return create;
  return (create as T & { withBrushes(data:SceneBrushes):T }).withBrushes(layers);
}

async function painter(canvas: HTMLCanvasElement, ink: HTMLImageElement, d: LandscapeDesign, offset: number, firstHeight: number, layers?: SceneLayers): Promise<Paint> {
  // 同一册的新版图层和旧稿画笔只取其一。坏图层让出原页，避免用另一版画法套用本代素材。
  if (layers?.v === 1) return (await import('./scene-painter.ts')).createScenePainter(canvas, ink, d, layers);
  if (layers && (layers.v !== 2 || layers.renderer !== d.renderer)) throw Error('动景画笔与课文不符');
  const draw = await nativePainter(canvas, ink, d, offset, firstHeight, layers);
  if (!layers || layers.speed === 1) return draw;
  // 只调整自然流动的节奏。朗读时标、观察进度和手动拖动不变。
  return (time, elapsed, ...rest) => draw(time, elapsed * layers.speed, ...rest);
}

async function nativePainter(canvas:HTMLCanvasElement, ink:HTMLImageElement, d:LandscapeDesign, offset:number,
  firstHeight:number, layers?:SceneBrushes):Promise<Paint> {
  switch (d.renderer) {
    case 'waterfall': return (await import('./lushan-background.ts')).createLandscapePainter(canvas, ink, d.art);
    case 'tower': return (await import('./tower-background.ts')).createTowerPainter(canvas, ink, d.art);
    case 'peaks': return bindBrush((await import('./peaks-background.ts')).createPeaksPainter, layers)(canvas, ink, d.art, offset);
    case 'well': return bindBrush((await import('./well-background.ts')).createWellPainter, layers)(canvas, ink, d.art);
    case 'haze': return bindBrush((await import('./haze-background.ts')).createHazePainter, layers)(canvas, ink, d.art, offset);
    case 'grass': return bindBrush((await import('./grass-background.ts')).createGrassPainter, layers)(canvas, ink, d.art);
    case 'stars': return bindBrush((await import('./stars-background.ts')).createStarsPainter, layers)(canvas, ink, d.art, offset);
    case 'sword': return bindBrush((await import('./sword-background.ts')).createSwordPainter, layers)(canvas, ink, d.art);
    case 'gifts': return bindBrush((await import('./gifts-background.ts')).createGiftsPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'forest': return bindBrush((await import('./forest-background.ts')).createForestPainter, layers)(canvas, ink, d.art);
    case 'pond': return bindBrush((await import('./pond-background.ts')).createPondPainter, layers)(canvas, ink, d.art, offset);
    case 'weather': return bindBrush((await import('./weather-background.ts')).createWeatherPainter, layers)(canvas, ink, d.art, offset);
    case 'seeds': return bindBrush((await import('./seeds-background.ts')).createSeedsPainter, layers)(canvas, ink, d.art, offset);
    case 'plum': return bindBrush((await import('./plum-background.ts')).createPlumPainter, layers)(canvas, ink, d.art);
    case 'parcel': return bindBrush((await import('./parcel-background.ts')).createParcelPainter, layers)(canvas, ink, d.art);
    case 'vine': return bindBrush((await import('./vine-background.ts')).createVinePainter, layers)(canvas, ink, d.art, offset);
    case 'snow': return bindBrush((await import('./snow-background.ts')).createSnowPainter, layers)(canvas, ink, d.art);
    case 'ducks': return bindBrush((await import('./ducks-background.ts')).createDucksPainter, layers)(canvas, ink, d.art);
    case 'river': return bindBrush((await import('./river-background.ts')).createRiverPainter, layers)(canvas, ink, d.art, offset);
    case 'fields': return bindBrush((await import('./fields-background.ts')).createFieldsPainter, layers)(canvas, ink, d.art, offset);
    case 'lake': return bindBrush((await import('./lake-background.ts')).createLakePainter, layers)(canvas, ink, d.art);
    case 'homes': return bindBrush((await import('./homes-background.ts')).createHomesPainter, layers)(canvas, ink, d.art, offset);
    case 'temple': return bindBrush((await import('./temple-background.ts')).createTemplePainter, layers)(canvas, ink, d.art);
    case 'grove': return bindBrush((await import('./grove-background.ts')).createGrovePainter, layers)(canvas, ink, d.art);
    case 'fishing': return bindBrush((await import('./fishing-background.ts')).createFishingPainter, layers)(canvas, ink, d.art);
    case 'grapes': return bindBrush((await import('./grapes-background.ts')).createGrapesPainter, layers)(canvas, ink, d.art, offset);
    case 'thaw': return bindBrush((await import('./thaw-background.ts')).createThawPainter, layers)(canvas, ink, d.art, offset);
    case 'nines': return bindBrush((await import('./thawing-river.ts')).createNinesPainter, layers)(canvas, ink, d.art);
    case 'counters': return bindBrush((await import('./counters-background.ts')).createCountersPainter, layers)(canvas, ink, d.art);
    case 'hillside': return bindBrush((await import('./hillside-background.ts')).createHillsidePainter, layers)(canvas, ink, d.art, offset);
    case 'hometown': return bindBrush((await import('./hometown-background.ts')).createHometownPainter, layers)(canvas, ink, d.art, offset);
    case 'rainbow': return bindBrush((await import('./rainbow-background.ts')).createRainbowPainter, layers)(canvas, ink, d.art, offset);
    case 'clap': return bindBrush((await import('./clap-background.ts')).createClapPainter, layers)(canvas, ink, d.art, offset);
    case 'blossoms': return bindBrush((await import('./blossoms-background.ts')).createBlossomsPainter, layers)(canvas, ink, d.art);
    case 'courtyard': return bindBrush((await import('./courtyard-background.ts')).createCourtyardPainter, layers)(canvas, ink, d.art);
    case 'praise': return bindBrush((await import('./praise-background.ts')).createPraisePainter, layers)(canvas, ink, d.art, offset);
    case 'lamplight': return bindBrush((await import('./lamplight-background.ts')).createLamplightPainter, layers)(canvas, ink, d.art, offset);
    case 'festival': return bindBrush((await import('./festival-background.ts')).createFestivalPainter, layers)(canvas, ink, d.art, offset);
    case 'storm': return bindBrush((await import('./storm-background.ts')).createStormPainter, layers)(canvas, ink, d.art);
    case 'starfruit': return bindBrush((await import('./starfruit-background.ts')).createStarfruitPainter, layers)(canvas, ink, d.art, offset);
    case 'ford': return bindBrush((await import('./ford-background.ts')).createFordPainter, layers)(canvas, ink, d.art, offset);
    case 'marsh': return bindBrush((await import('./marsh-background.ts')).createMarshPainter, layers)(canvas, ink, d.art, offset);
    case 'kite': return bindBrush((await import('./kite-background.ts')).createKitePainter, layers)(canvas, ink, d.art);
    case 'sprouts': return bindBrush((await import('./sprouts-background.ts')).createSproutsPainter, layers)(canvas, ink, d.art);
    case 'trail': return bindBrush((await import('./trail-background.ts')).createTrailPainter, layers)(canvas, ink, d.art, offset);
    case 'crayons': return bindBrush((await import('./crayons-background.ts')).createCrayonsPainter, layers)(canvas, ink, d.art, offset);
    case 'nest': return bindBrush((await import('./nest-background.ts')).createNestPainter, layers)(canvas, ink, d.art, offset);
    case 'orioles': return bindBrush((await import('./orioles-background.ts')).createOriolesPainter, layers)(canvas, ink, d.art);
    case 'lotus': return bindBrush((await import('./lotus-background.ts')).createLotusPainter, layers)(canvas, ink, d.art);
    case 'cocoon': return bindBrush((await import('./cocoon-background.ts')).createCocoonPainter, layers)(canvas, ink, d.art, offset);
    case 'meadow': return bindBrush((await import('./meadow-background.ts')).createMeadowPainter, layers)(canvas, ink, d.art, offset);
    case 'kingfisher': return bindBrush((await import('./kingfisher-background.ts')).createKingfisherPainter, layers)(canvas, ink, d.art, offset);
    case 'tianmen': return bindBrush((await import('./tianmen-background.ts')).createTianmenPainter, layers)(canvas, ink, d.art);
    case 'cricket': return bindBrush((await import('./cricket-background.ts')).createCricketPainter, layers)(canvas, ink, d.art, offset);
    case 'dongting': return bindBrush((await import('./dongting-background.ts')).createDongtingPainter, layers)(canvas, ink, d.art);
    case 'westlake': return bindBrush((await import('./westlake-background.ts')).createWestlakePainter, layers)(canvas, ink, d.art);
    case 'avenue': return bindBrush((await import('./avenue-background.ts')).createAvenuePainter, layers)(canvas, ink, d.art, offset);
    case 'palette': return bindBrush((await import('./palette-background.ts')).createPalettePainter, layers)(canvas, ink, d.art, offset);
    case 'geese': return bindBrush((await import('./geese-background.ts')).createGeesePainter, layers)(canvas, ink, d.art, offset);
    case 'reef': return bindBrush((await import('./reef-background.ts')).createReefPainter, layers)(canvas, ink, d.art, offset);
    case 'birch': return bindBrush((await import('./birch-background.ts')).createBirchPainter, layers)(canvas, ink, d.art, offset);
    case 'concert': return bindBrush((await import('./concert-background.ts')).createConcertPainter, layers)(canvas, ink, d.art, offset);
    case 'zhaozhou': return bindBrush((await import('./zhaozhou-background.ts')).createZhaozhouPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'lotuspond': return bindBrush((await import('./lotuspond-background.ts')).createLotusPondPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'deepsea': return bindBrush((await import('./deepsea-background.ts')).createDeepSeaPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'sunset': return bindBrush((await import('./sunset-background.ts')).createSunsetPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'sanqu': return bindBrush((await import('./sanqu-background.ts')).createSanquPainter, layers)(canvas, ink, d.art);
    case 'swallows': return bindBrush((await import('./swallows-background.ts')).createSwallowsPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'millpond': return bindBrush((await import('./millpond-background.ts')).createMillpondPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'prawns': return bindBrush((await import('./prawns-background.ts')).createPrawnsPainter, layers)(canvas, ink, d.art, offset);
    case 'whisker': return bindBrush((await import('./whisker-background.ts')).createWhiskerPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'soap': return bindBrush((await import('./soap-background.ts')).createSoapPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'gust': return bindBrush((await import('./gust-background.ts')).createGustPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'wonders': return bindBrush((await import('./wonders-background.ts')).createWondersPainter, layers)(canvas, ink, d.art, offset, firstHeight);
    case 'tide': return bindBrush((await import('./tide-background.ts')).createTidePainter, layers)(canvas, ink, d.art, offset);
    case 'xilin': return bindBrush((await import('./xilin-background.ts')).createXilinPainter, layers)(canvas, ink, d.art);
    case 'creeper': return bindBrush((await import('./creeper-background.ts')).createCreeperPainter, layers)(canvas, ink, d.art, offset);
    case 'yihe': return bindBrush((await import('./yihe-background.ts')).createYihePainter, layers)(canvas, ink, d.art, offset);
    case 'stargaze': return bindBrush((await import('./stargaze-background.ts')).createStargazePainter, layers)(canvas, ink, d.art, offset);
    case 'egrets': return bindBrush((await import('./egrets-background.ts')).createEgretsPainter, layers)(canvas, ink, d.art);
    case 'echo': return bindBrush((await import('./echo-background.ts')).createEchoPainter, layers)(canvas, ink, d.art, offset);
    case 'burrow': return bindBrush((await import('./burrow-background.ts')).createBurrowPainter, layers)(canvas, ink, d.art, offset);
    case 'pangu': return bindBrush((await import('./pangu-background.ts')).createPanguPainter, layers)(canvas, ink, d.art, offset);
    case 'jingwei': return bindBrush((await import('./jingwei-background.ts')).createJingweiPainter, layers)(canvas, ink, d.art);
    case 'sparrow': return bindBrush((await import('./sparrow-background.ts')).createSparrowPainter, layers)(canvas, ink, d.art, offset);
    case 'rampart': return bindBrush((await import('./rampart-background.ts')).createRampartPainter, layers)(canvas, ink, d.art, offset);
    case 'cave': return bindBrush((await import('./cave-background.ts')).createCavePainter, layers)(canvas, ink, d.art, offset);
    case 'skylight': return bindBrush((await import('./skylight-background.ts')).createSkylightPainter, layers)(canvas, ink, d.art, offset);
    case 'sunrise': return bindBrush((await import('./sunrise-background.ts')).createSunrisePainter, layers)(canvas, ink, d.art, offset);
    case 'amber': return bindBrush((await import('./amber-background.ts')).createAmberPainter, layers)(canvas, ink, d.art, offset);
    case 'earlygrass': return bindBrush((await import('./earlygrass-background.ts')).createEarlygrassPainter, layers)(canvas, ink, d.art);
    case 'firstsnow': return bindBrush((await import('./firstsnow-background.ts')).createFirstsnowPainter, layers)(canvas, ink, d.art, offset);
    case 'finch': return bindBrush((await import('./finch-background.ts')).createFinchPainter, layers)(canvas, ink, d.art, offset);
    case 'pyramid': return bindBrush((await import('./pyramid-background.ts')).createPyramidPainter, layers)(canvas, ink, d.art, offset);
    case 'gondola': return bindBrush((await import('./gondola-background.ts')).createGondolaPainter, layers)(canvas, ink, d.art, offset);
    case 'honeybee': return bindBrush((await import('./honeybee-background.ts')).createHoneybeePainter, layers)(canvas, ink, d.art, offset);
    case 'racehorse': return bindBrush((await import('./racehorse-background.ts')).createRacehorsePainter, layers)(canvas, ink, d.art, offset);
    case 'oxbow': return bindBrush((await import('./oxbow-background.ts')).createOxbowPainter, layers)(canvas, ink, d.art, offset);
    case 'icedisc': return bindBrush((await import('./icedisc-background.ts')).createIcediscPainter, layers)(canvas, ink, d.art, offset);
    case 'reedmoon': return bindBrush((await import('./reedmoon-background.ts')).createReedmoonPainter, layers)(canvas, ink, d.art, offset);
    case 'mistfleet': return bindBrush((await import('./mistfleet-background.ts')).createMistfleetPainter, layers)(canvas, ink, d.art, offset);
    case 'curtainfall': return bindBrush((await import('./curtainfall-background.ts')).createCurtainfallPainter, layers)(canvas, ink, d.art, offset);
    case 'silkites': return bindBrush((await import('./silkites-background.ts')).createSilkitesPainter, layers)(canvas, ink, d.art, offset);
    case 'mast': return bindBrush((await import('./mast-background.ts')).createMastPainter, layers)(canvas, ink, d.art, offset);
    case 'polder': return bindBrush((await import('./polder-background.ts')).createPolderPainter, layers)(canvas, ink, d.art, offset);
    case 'nile': return bindBrush((await import('./nile-background.ts')).createNilePainter, layers)(canvas, ink, d.art, offset);
    case 'grassland': return bindBrush((await import('./grassland-background.ts')).createGrasslandPainter, layers)(canvas, ink, d.art, offset);
    case 'lakesquall': return bindBrush((await import('./lakesquall-background.ts')).createLakesquallPainter, layers)(canvas, ink, d.art, offset);
    case 'bamboodoll': return bindBrush((await import('./bamboodoll-background.ts')).createBamboodollPainter, layers)(canvas, ink, d.art, offset);
    case 'draftmark': return bindBrush((await import('./draftmark-background.ts')).createDraftmarkPainter, layers)(canvas, ink, d.art, offset);
    case 'lilac': return bindBrush((await import('./lilac-background.ts')).createLilacPainter, layers)(canvas, ink, d.art, offset);
    case 'nightpath': return bindBrush((await import('./nightpath-background.ts')).createNightpathPainter, layers)(canvas, ink, d.art, offset);
    case 'palace': return bindBrush((await import('./palace-background.ts')).createPalacePainter, layers)(canvas, ink, d.art, offset);
    case 'planet': return bindBrush((await import('./planet-background.ts')).createPlanetPainter, layers)(canvas, ink, d.art, offset);
    case 'fieldgate': return bindBrush((await import('./fieldgate-background.ts')).createFieldgatePainter, layers)(canvas, ink, d.art, offset);
    case 'gears': return bindBrush((await import('./gears-background.ts')).createGearsPainter, layers)(canvas, ink, d.art, offset);
    case 'melon': return bindBrush((await import('./melon-background.ts')).createMelonPainter, layers)(canvas, ink, d.art, offset);
    case 'reflections': return bindBrush((await import('./reflections-background.ts')).createReflectionsPainter, layers)(canvas, ink, d.art, offset);
    case 'gander': return bindBrush((await import('./gander-background.ts')).createGanderPainter, layers)(canvas, ink, d.art, offset);
    case 'dayflow': return bindBrush((await import('./dayflow-background.ts')).createDayflowPainter, layers)(canvas, ink, d.art, offset);
    case 'springnight': return bindBrush((await import('./springnight-background.ts')).createSpringnightPainter, layers)(canvas, ink, d.art, offset);
    case 'distantgrass': return bindBrush((await import('./distantgrass-background.ts')).createDistantgrassPainter, layers)(canvas, ink, d.art, offset);
    case 'newyear': return bindBrush((await import('./newyear-background.ts')).createNewyearPainter, layers)(canvas, ink, d.art, offset);
    case 'porridge': return bindBrush((await import('./porridge-background.ts')).createPorridgePainter, layers)(canvas, ink, d.art, offset);
    case 'shipwreck': return bindBrush((await import('./shipwreck-background.ts')).createShipwreckPainter, layers)(canvas, ink, d.art, offset);
    case 'sunday': return bindBrush((await import('./sunday-background.ts')).createSundayPainter, layers)(canvas, ink, d.art, offset);
    case 'rockbamboo': return bindBrush((await import('./rockbamboo-background.ts')).createRockbambooPainter, layers)(canvas, ink, d.art, offset);
    case 'homeward': return bindBrush((await import('./homeward-background.ts')).createHomewardPainter, layers)(canvas, ink, d.art, offset);
    case 'fishers': return bindBrush((await import('./fishers-background.ts')).createFishersPainter, layers)(canvas, ink, d.art, offset);
    case 'apricot': return bindBrush((await import('./apricot-background.ts')).createApricotPainter, layers)(canvas, ink, d.art, offset);
    case 'pebbles': return bindBrush((await import('./pebbles-background.ts')).createPebblesPainter, layers)(canvas, ink, d.art, offset);
    case 'lotusfish': return bindBrush((await import('./lotusfish-background.ts')).createLotusfishPainter, layers)(canvas, ink, d.art, offset);
    case 'sunshadow': return bindBrush((await import('./sunshadow-background.ts')).createSunshadowPainter, layers)(canvas, ink, d.art, offset);
    case 'gooseline': return bindBrush((await import('./gooseline-background.ts')).createGooselinePainter, layers)(canvas, ink, d.art, offset);
    case 'moonboat': return bindBrush((await import('./moonboat-background.ts')).createMoonboatPainter, layers)(canvas, ink, d.art, offset);
    case 'snowprints': return bindBrush((await import('./snowprints-background.ts')).createSnowprintsPainter, layers)(canvas, ink, d.art, offset);
    case 'rainpair': return bindBrush((await import('./rainpair-background.ts')).createRainpairPainter, layers)(canvas, ink, d.art, offset);
    case 'seasonwheel': return bindBrush((await import('./seasonwheel-background.ts')).createSeasonwheelPainter, layers)(canvas, ink, d.art, offset);
    case 'tails': return bindBrush((await import('./tails-background.ts')).createTailsPainter, layers)(canvas, ink, d.art, offset);
    case 'couplets': return bindBrush((await import('./couplets-background.ts')).createCoupletsPainter, layers)(canvas, ink, d.art, offset);
    case 'groves': return bindBrush((await import('./groves-background.ts')).createGrovesPainter, layers)(canvas, ink, d.art, offset);
    case 'dayarc': return bindBrush((await import('./dayarc-background.ts')).createDayarcPainter, layers)(canvas, ink, d.art, offset);
    case 'lotusleaf': return bindBrush((await import('./lotusleaf-background.ts')).createLotusleafPainter, layers)(canvas, ink, d.art, offset);
    case 'stormsigns': return bindBrush((await import('./stormsigns-background.ts')).createStormsignsPainter, layers)(canvas, ink, d.art, offset);
    case 'duckweed': return bindBrush((await import('./duckweed-background.ts')).createDuckweedPainter, layers)(canvas, ink, d.art, offset);
    case 'magpies': return bindBrush((await import('./magpies-background.ts')).createMagpiesPainter, layers)(canvas, ink, d.art, offset);
    case 'budtip': return (await import('./budtip-background.ts')).createBudtipPainter(canvas, ink, d.art, offset);
    case 'sandfoam': return bindBrush((await import('./sandfoam-background.ts')).createSandfoamPainter, layers)(canvas, ink, d.art, offset);
    case 'insectyard': return bindBrush((await import('./insectyard-background.ts')).createInsectyardPainter, layers)(canvas, ink, d.art, offset);
    case 'fireflywalk': return bindBrush((await import('./fireflywalk-background.ts')).createFireflywalkPainter, layers)(canvas, ink, d.art, offset);
    case 'moonlight': return bindBrush((await import('./moonlight-background.ts')).createMoonlightPainter, layers)(canvas, ink, d.art, offset);
    case 'monkeytrail': return bindBrush((await import('./monkeytrail-background.ts')).createMonkeytrailPainter, layers)(canvas, ink, d.art, offset);
    case 'papaya': return bindBrush((await import('./papaya-background.ts')).createPapayaPainter, layers)(canvas, ink, d.art, offset);
    case 'gecko': return bindBrush((await import('./gecko-background.ts')).createGeckoPainter, layers)(canvas, ink, d.art, offset);
    case 'pinebrook': return bindBrush((await import('./pinebrook-background.ts')).createPinebrookPainter, layers)(canvas, ink, d.art);
    case 'egret': return bindBrush((await import('./egret-background.ts')).createEgretPainter, layers)(canvas, ink, d.art, offset);
    case 'osmanthus': return bindBrush((await import('./osmanthus-background.ts')).createOsmanthusPainter, layers)(canvas, ink, d.art, offset);
    case 'peanut': return bindBrush((await import('./peanut-background.ts')).createPeanutPainter, layers)(canvas, ink, d.art, offset);
    case 'tunnel': return bindBrush((await import('./tunnel-background.ts')).createTunnelPainter, layers)(canvas, ink, d.art, offset);
    case 'speed': return bindBrush((await import('./speed-background.ts')).createSpeedPainter, layers)(canvas, ink, d.art, offset);
    case 'solar': return bindBrush((await import('./solar-background.ts')).createSolarPainter, layers)(canvas, ink, d.art, offset);
    case 'sewing': return bindBrush((await import('./sewing-background.ts')).createSewingPainter, layers)(canvas, ink, d.art, offset);
    case 'porter': return bindBrush((await import('./porter-background.ts')).createPorterPainter, layers)(canvas, ink, d.art, offset);
    case 'butterfly': return bindBrush((await import('./butterfly-background.ts')).createButterflyPainter, layers)(canvas, ink, d.art);
    case 'afterrain': return bindBrush((await import('./afterrain-background.ts')).createAfterrainPainter, layers)(canvas, ink, d.art, offset);
    case 'goose': return bindBrush((await import('./goose-background.ts')).createGoosePainter, layers)(canvas, ink, d.art, offset);
    case 'farm': return bindBrush((await import('./farm-background.ts')).createFarmPainter, layers)(canvas, ink, d.art, offset);
    case 'springwater': return bindBrush((await import('./springwater-background.ts')).createSpringwaterPainter, layers)(canvas, ink, d.art);
    case 'emerald': return bindBrush((await import('./emerald-background.ts')).createEmeraldPainter, layers)(canvas, ink, d.art, offset);
    case 'frostbirch': return bindBrush((await import('./frostbirch-background.ts')).createFrostbirchPainter, layers)(canvas, ink, d.art);
  }
}

export interface LandscapeHandle {
  update(frame: LandscapeFrame): void;
  framing(): [number, number] | undefined;
  manualTop(center: number, height: number): number | undefined;
  readingTop(top: number, bottom: number, height: number, rotated?: boolean): number | undefined;
  ending(top: number): boolean;
  begin(x: number, y: number, scale: number, parts: ReadPart[]): ((dx: number) => void) | undefined;
}

interface Props {
  page: string;
  pdf: PDFDocumentProxy;
  sheets: (BookSheet & { h: number })[];
  notify(event: LandscapeEvent): void;
}

// 家庭服务已校验整份稿。舞台再检查首帧用到的时间与手势边界，旧窗口传来的残缺消息不能接管横滑。
function usableDesign(design: LandscapeDesign | undefined): design is LandscapeDesign {
  const rect = (v: number[]) => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite) && v[0] < v[2] && v[1] < v[3];
  return !!design && Object.hasOwn(sheetCounts, design.renderer) &&
    Number.isFinite(design.clock?.end) && design.clock.end > 0 &&
    Number.isFinite(design.slider?.dragWidth) && design.slider.dragWidth >= .05 && design.slider.dragWidth <= 1 &&
    rect(design.slider.area) && rect(design.slider.exclude);
}

export const BookLandscape = forwardRef<LandscapeHandle, Props>(function BookLandscape({ page, sheets, pdf, notify }, ref) {
  const group = useRef<HTMLDivElement>(null);
  const latest = useRef(-1);
  const active = useRef<{ session: number; ink: string; design: LandscapeDesign; layers?: SceneLayers; time: number; distance: number; ready: boolean; manual?: boolean; dragSheet?: number; frame?: boolean }>();
  const [target, setTarget] = useState<{ session: number; sheet: number; count: number }>();
  const session = target?.session;
  const pages = target ? sheets.filter(sh => sh.n >= target.sheet && sh.n < target.sheet + target.count) : [];
  const sheet = pages[0];
  useImperativeHandle(ref, () => ({
    update(m) {
      if (m.page !== page || !Number.isSafeInteger(m.session) || m.session < latest.current) return;
      if (m.off) {
        latest.current = m.session;
        active.current = undefined;
        setTarget(undefined);
        return;
      }
      if (!Number.isFinite(m.distance) || !Number.isFinite(m.time)) return;
      const distance = Math.min(1, Math.max(0, m.distance)), time = Math.max(0, m.time);
      if (m.session > latest.current && m.ink !== undefined) {
        latest.current = m.session;
        const count = m.design && sheetCounts[m.design.renderer];
        if (!count || sheets.filter(sh => sh.n >= m.sheet && sh.n < m.sheet + count).length !== count || typeof m.ink !== 'string' || !m.ink.startsWith('data:image/png;base64,') || !usableDesign(m.design)) {
          active.current = undefined;
          setTarget(undefined);
          notify({ type: 'landscapeReady', page, session: m.session, ok: false });
          return;
        }
        active.current = { session: m.session, ink: m.ink, design: m.design, layers: m.layers, time: Math.min(m.design.clock.end, time), distance, ready: false };
        setTarget({ session: m.session, sheet: m.sheet, count });
      } else if (active.current?.session === m.session) {
        active.current.time = Math.min(active.current.design.clock.end, time);
        active.current.distance = distance;
        active.current.frame = m.frame;
        active.current.manual = m.manual;
        if (!m.manual) active.current.dragSheet = undefined;
      }
    },
    framing() {
      const scene = active.current, frame = scene?.frame && scene.design.clock.frame;
      if (sheet && frame && frame.top >= 0 && frame.top < frame.bottom && frame.bottom <= sheet.height)
        return [sheet.top + frame.top, sheet.top + frame.bottom];
    },
    manualTop(center, height) {
      const scene = active.current;
      if (!scene?.ready || !scene.manual) return;
      // 园地题名靠近页底。原竖窗的中心可能已经在下一张纸上，优先留住手指横滑过的画。
      const kind = scene.design.renderer;
      if (sheet && (kind === 'nines' || kind === 'hometown')) {
        const visible = (y: number) => Math.abs(center - y) <= height / 2;
        const first = visible(sheet.top + (kind === 'nines' ? 1080 : 1120));
        if (kind === 'nines') return first ? sheet.top + 728 : undefined;
        const second = pages[1];
        const next = second && visible(second.top + 900);
        if (first && (!next || scene.dragSheet !== second.n)) return sheet.top + 814;
        if (next) return second.top + 482;
      }
      const sh = pages.find(p => center >= p.top && center < p.top + p.height);
      if (!sh) return;
      const anchor = upperPaper[kind]?.[pages.indexOf(sh)]?.anchor;
      if (anchor !== undefined) return sh.top + (typeof anchor === 'number' ? anchor : anchor(scene.distance));
      // 竖屏看全页时窗中心在正文上。转横屏后把手动观察的画面留在窗内。
      switch (scene.design.renderer) {
        case 'storm': return sh.top + (scene.distance < .34 ? 0 : 756);
        case 'starfruit': return sh.top + (sh === sheet ? 0 : 436);
        case 'ford': return sh.top + (sh === pages[1] ? -78 : 756);
        case 'marsh': return sh.top + 751;
        // 这些画的两个观察点分居上下半页。只在手动观察时转横屏取景，横滑本身不滚正文。
        case 'kite': return sh.top + Math.max(0, 635 - 2600 * scene.distance);
        case 'orioles': {
          const { flight, window, boats } = scene.design.art;
          if (scene.distance >= flight && scene.distance < window) return sh.top;
          if (scene.distance >= window && scene.distance < boats) return sh.top + 455;
          return sh.top + 671;
        }
        case 'sprouts': {
          const { buds, brook } = scene.design.art;
          return sh.top + ((scene.distance >= buds && scene.distance < brook) || scene.distance > .88 ? 0 : 708);
        }
        case 'trail': case 'lotus': return sh.top + 708;
        case 'crayons':
          if (scene.distance >= scene.design.art.sun && scene.distance < .82) return sh.top + 380;
          return sh.top + (scene.distance > .44 && scene.distance < .54 ? 0 : 658);
        case 'nest': return sh.top + (sh === sheet && scene.distance > .27 ? 0 : 718);
        case 'cocoon': return sh.top + (sh === sheet ? 0 : 718);
        case 'meadow': case 'kingfisher': return sh.top + (sh === sheet ? 704 : -90);
        case 'cricket': return sh.top + (sh === sheet ? (scene.distance < scene.design.art.hide ? 0 : 710) : -68);
        case 'tianmen': return sh.top + 763;
        case 'xilin': return sh.top + 754;
        case 'tide': case 'creeper': case 'stargaze': case 'pangu': case 'rampart': case 'jingwei': return sh.top;
        case 'egrets': return sh.top + 398;
        case 'echo': return sh.top + (sh === pages[1] && scene.distance >= scene.design.art.pulse ? 543 : 0);
        case 'burrow': return sh.top + (sh === pages[1] ? 697 : 0);
        case 'sparrow': return sh.top + 683;
        case 'cave': case 'skylight': case 'springwater': return sh.top;
        case 'earlygrass': case 'pyramid': return sh.top;
        case 'pinebrook': return sh.top + (scene.distance < scene.design.art.rocks ? 0 : 148);
        case 'egret': case 'speed': return sh.top + (sh === sheet ? 678 : 0);
        case 'osmanthus': return sh.top + (scene.distance < .45 || scene.distance > .71 ? 0 : 643);
        case 'peanut': return sh.top + (sh === sheet && scene.distance >= .514 ? 658 : 0);
        case 'tunnel': return sh.top + (sh === sheet ? 548 : sh === pages[1] ? 94 : 0);
        case 'solar': return sh.top + (sh === sheet ? 488 : 0);
        case 'sewing': return sh.top + (sh === sheet ? 703 : sh === pages[1] ? 219 : 0);
        case 'finch': return sh.top + (sh === sheet ? 0 : 658);
        case 'firstsnow': return sh.top + (sh === sheet && scene.distance >= .45 ? 701 : 0);
        case 'butterfly': return sh.top + 690;
        case 'porter': return sh.top + (sh === sheet ? 0 : 718);
        case 'farm': return sh.top + (sh === pages[2] ? -498 : 730);
        case 'goose': return sh.top + (sh === pages[2] ? -591 : sh === sheet ? 0 : 671);
        case 'afterrain': return sh.top + (sh === sheet ? 361 : scene.distance < .602 ? 0 : 668);
        case 'frostbirch': return sh.top + 253;
        case 'emerald': return sh.top + (sh === sheet ? 613 : -319);
        case 'amber': return sh.top + (sh === pages[1] && scene.distance >= scene.design.art.flood ? 706 : 0);
        case 'sunrise': return sh.top + (sh === sheet ? 715 : -96);
        case 'yihe': return sh.top + Math.max(0, sh.height - 644);
        case 'dongting': case 'westlake': return sh.top;
        case 'avenue': case 'reef': return sh.top + 726;
        case 'palette': return sh.top + (sh === sheet ? (scene.distance < .318 || (scene.distance > .522 && scene.distance < .744) ? 0 : 746) : -78);
        case 'geese': return sh.top + (sh === sheet && scene.distance < .62 ? 720 : 0);
        case 'birch': return sh.top + (sh === sheet ? 735 : -32);
        case 'concert': return sh.top + (sh === sheet ? 740 : 0);
        case 'lotuspond': return sh.top + (sh === sheet || center > sh.top + 785 ? 721 : -394);
        case 'zhaozhou': return sh.top + (sh === sheet ? 0 : -190);
        case 'deepsea': return sh.top + (sh === sheet ? 725 : 0);
        case 'sunset': return sh.top + (sh !== sheet ? -95 : scene.distance < scene.design.art.red ? 716 : 0);
        case 'sanqu': case 'prawns': return sh.top;
        case 'swallows': return sh.top + (sh === sheet ? 727 : -62);
        case 'millpond': return sh.top + (sh === sheet ? 489 : sh === pages[3] ? 742 : 367);
        case 'whisker': return sh.top + (sh === pages[2] ? 0 : 715);
        case 'soap': return sh.top + (sh === sheet ? 568 : -61);
        case 'gust': return sh.top + (sh === sheet ? 743 : 0);
        case 'wonders': return sh.top + (scene.distance < scene.design.art.shower ||
          scene.distance > scene.design.art.pool+.06 && scene.distance <= .5 ? 0 : 717);
        case 'forest': case 'stars': return sh.top;
        case 'gifts': return sh === sheet ? sh.top + sh.height - 474 : sh.top - 460;
        case 'pond': return sh.top + (sh === sheet ? 795 : -92);
        case 'plum': return sh.top + 724;
        case 'parcel': return sh.top;
        case 'weather': return sh.top + (sh === sheet ? 0 : 726);
        case 'vine': return sh.top + (sh === sheet ? 152 : 765);
        case 'snow': return sh.top + 570;
        case 'ducks': return sh.top + 247;
        // 首页转弯、泉口和瀑布在半页高处，次页三股水在脚下汇流。
        case 'river': return sh.top + (sh === sheet ? 252 : 674);
        case 'fields': return sh.top + (sh === sheet ? 235 : -90);
        case 'lake': return sh.top + 614;
        case 'homes': return sh.top + (sh === pages[2] ? 750 : 0);
        // 近枝在树名旁边，转屏时让叶片和树名一起留下。
        case 'grove': return sh.top + 24;
        case 'thaw': return sh.top + (sh === sheet ? 717 : 0);
        case 'counters': return sh.top + 620;
        case 'hillside': return sh.top + (sh === sheet ? 734 : -306);
        case 'clap': return sh.top + 718 * scene.distance;
        case 'courtyard': return sh.top + 722;
        case 'blossoms': {
          const flowers = scene.design.art.flowers;
          const y = flowers[Math.round(scene.distance * 11)][1];
          return sh.top + Math.max(0, Math.min(745, y * 1.37 - 132));
        }
        case 'praise': return sh.top + (sh === pages[1] ? 705 : 0);
        case 'lamplight': return sh.top + (sh === sheet ? 113 : -152);
        case 'festival': return sh.top + (sh === pages[1] ? 588 : 0);
        case 'rainbow': return sh.top + (sh === sheet ? 716 : -86);
        case 'grapes': case 'fishing': case 'temple': return sh.top;
      }
    },
    readingTop(top, bottom, height, rotated = false) {
      const scene = active.current;
      if (!scene?.ready) return;
      const sh = pages.find(p => top >= p.top && top < p.top + p.height);
      if (!sh) return;
      // 跳读续页时，普通跟读会把当前句拉到窗顶，把上方的北斗或溪流推走。
      // 一屏放得下就一起看，窄窗仍以读到的句子为先。
      const kind = scene.design.renderer;
      const paper = upperPaper[kind]?.[pages.indexOf(sh)];
      if (paper) {
        if ((rotated && scene.manual) || bottom > sh.top + sh.height) return;
        return sh.top + upperReading(paper, top - sh.top, bottom - sh.top, height, sh.height);
      }
      if (rotated && (scene.manual || !['sanqu','swallows','millpond','prawns','whisker','soap','gust','wonders',
        'tide','xilin','creeper','yihe','stargaze','egrets','echo','burrow','pangu','jingwei','sparrow','rampart',
        'cave','skylight','sunrise','amber','porter','butterfly','afterrain','goose','farm','springwater','emerald','frostbirch',
        'earlygrass','firstsnow','finch','pyramid',
        'pinebrook','egret','osmanthus','peanut','tunnel','speed','solar','sewing'].includes(kind))) return;
      if ((kind === 'dongting' || kind === 'westlake') && bottom - sh.top < height * .97) return sh.top;
      if (kind === 'avenue' && sh !== sheet && bottom - sh.top + 290 < height * .97) return sh.top - 290;
      if (kind === 'xilin' && top >= sh.top + 853 && bottom <= sh.top + 754 + .96*height) return sh.top + 754;
      if (kind === 'tide' || kind === 'creeper') {
        // 前半页看上沿原图，靠近页尾时让下方接住同一条浪、同一根茎。
        const end = bottom - sh.top;
        if (end < height * .96) return sh.top;
        if (sh !== sheet) return sh.top + Math.max(0, Math.min(311, 924-height*.96));
        const low = Math.max(0, sh.height-height);
        if (top-sh.top > low+70) return sh.top+low;
      }
      if (kind === 'yihe') {
        // “向下望”跨页。横屏保留山上视角，进入湖岸段再把桥和石狮带入视野。
        if (sh !== sheet && top-sh.top < 360) return sh.top - Math.max(0,Math.min(394,height*.96-364));
        if (sh !== sheet && bottom-sh.top < 904) return sh.top + Math.max(0, Math.min(top-sh.top-85, 964-height));
        if (sh === sheet && top-sh.top > 635) return sh.top + Math.max(0,Math.min(top-sh.top-90,sh.height-height));
        if (bottom-sh.top < height*.97) return sh.top;
      }
      if (kind === 'egrets') {
        // 先保留题名和归鸟，第二节向下看倒影。窄窗留出一行拼音。
        const base = top - sh.top > 700 ? 550 : 342;
        if (top - sh.top >= base && bottom - sh.top < base + height * .96) return sh.top + base;
      }
      if (kind === 'butterfly' && top >= sh.top + 698 && bottom <= sh.top + 682 + .96*height) return sh.top + 682;
      if (['pinebrook','egret','osmanthus','peanut','tunnel','speed','solar','sewing',
        'earlygrass','firstsnow','finch','pyramid','porter','afterrain','goose','farm','springwater','emerald','frostbirch'].includes(kind)) {
        // 朗读过页缝时交给课本，等整句都在续页再取景。末页只剩一小段时尽量留下上一页的饭罐、瓜架。
        if (bottom > sh.top + sh.height) return;
        const start = top - sh.top, end = bottom - sh.top;
        if (kind === 'pinebrook' && end > 521)
          return sh.top + Math.max(0,Math.min(start-78,770-height*.96));
        // 猎豹和白鹭的第一幅画在脚注附近。横屏先留朗读行，再尽量露出下方完整的两条路或水田。
        if (sh === sheet && (kind === 'speed' || kind === 'egret') && start > 495 && height < 1272)
          return sh.top + Math.min(start-57, Math.max(0,(kind === 'speed' ? 1231 : 1329)-height*.96));
        if (kind === 'solar' && sh === sheet && start > 518 && end < 970 && height < 990)
          return sh.top + Math.max(0,Math.min(start-70,963-height));
        if (kind === 'tunnel' && sh === pages[1] && end < 670)
          return sh.top + Math.max(0,Math.min(start-62,679-height));
        // 读完“我的母亲的眼睛”仍能看见抬眼。数钱和递钱在下一页，分别在上方与下方的空处。
        if (kind === 'sewing' && sh === pages[1] && start > 471)
          return sh.top + Math.max(0, Math.min(start-74, end-height*.91));
        if (kind === 'sewing' && sh === pages[2] && start > 461 && start < 693)
          return sh.top + Math.max(0, end-height*.91);
        if (kind === 'sewing' && sh === pages[2] && start >= 693 && end < 996 && height < 1117)
          return sh.top + Math.max(0,Math.min(start-73,1156-height));
        if (kind === 'finch' && sh !== sheet && height < 1092) {
          // 桌角在第二页页眉，给滑杆留出一截上一页。读到后半段，换到原杯子所在的右下角。
          if (end + 102 < height*.95) return sh.top - 102;
          if (start > 582) return sh.top + Math.max(0,Math.min(start-89,1216-height));
        }
        if (sh === pages[2] && (kind === 'goose' || kind === 'farm'))
          return sh.top - Math.max(0, Math.min(kind === 'goose' ? 620 : 568, height*.947 - end));
        if (kind === 'emerald' && sh === pages[1])
          return sh.top - Math.max(0, Math.min(510,height*.945 - end));
        if (start > (kind === 'afterrain' && sh !== sheet ? 573 : 687) && sh.height > height)
          return sh.top + Math.max(0,Math.min(start-68,sh.height-height));
        return sh.top + Math.max(0,end-height*.947);
      }
      if (kind === 'cave' || kind === 'skylight' || kind === 'sunrise' || kind === 'amber') {
        // 页眉读不到的近景由页脚接手。句子跨页时沿用课本自己的滚动，不把相邻一行挤出窄窗。
        if (bottom > sh.top + sh.height) return;
        const start = top - sh.top;
        // 第二页的船在 y=400 附近。读到“挤压”前，让上边缘贴着岩顶走，看到灯时才转到页脚。
        if (kind === 'sunrise' && sh !== sheet)
          return sh.top - Math.max(0,Math.min(96,height*.95-(bottom-sh.top)));
        const limit = kind === 'cave' && sh === pages[1] ? 988 : kind === 'skylight' && sh === sheet ? 846 : 705;
        if (kind === 'amber' && sh === pages[2])
          return sh.top + Math.max(0,Math.min(start-78,712-height));
        if (start < limit || sh === pages[2])
          return sh.top + Math.max(0, bottom - sh.top - height * .946);
        return sh.top + Math.max(0, Math.min(start - 68, sh.height - height));
      }
      if (['stargaze','echo','burrow','pangu','jingwei','sparrow','rampart'].includes(kind)) {
        const start = top - sh.top;
        if ((sh === pages[2] && kind === 'burrow') || (sh !== sheet && (kind === 'stargaze' || kind === 'rampart')))
          return sh.top - Math.max(0, Math.min(358, height*.95 - (bottom - sh.top)));
        if (kind === 'sparrow' && start > 562)
          return sh.top + Math.max(0, Math.min(start - 67, sh.height - height));
        if (bottom - sh.top < height * .96) return sh.top;
        if (start > 525 && bottom - sh.top < sh.height)
          return sh.top + Math.max(0, Math.min(start - 68, sh.height - height));
      }
      if (kind === 'sanqu') return sh.top;
      if (kind === 'gust' && sh !== sheet) return sh.top;
      if ((kind === 'swallows' || kind === 'whisker' && sh === pages[2]) && sh !== sheet)
        return sh.top - Math.max(0, Math.min(73, height * .95 - (bottom - sh.top)));
      if (kind === 'soap' && sh !== sheet && bottom - sh.top < height * .97)
        return sh.top - Math.max(0, Math.min(81, height * .97 - (bottom - sh.top)));
      if (kind === 'millpond' && sh === pages[3] && bottom - sh.top < height * .97) return sh.top;
      // “钳子一张一张的”中途翻页。横屏先让下一张的虾从下面进入，后半句上移时保留整口缸。
      if (kind === 'prawns') {
        if (sh === sheet && height < 970 && top - sh.top > 935) return top - 94;
        if (bottom - sh.top < height * .96) return sh.top;
      }
      if (kind === 'wonders') {
        // “冰柱”“小水滴”就在下半页的边界，等到下一句再挪窗会错过融雪。
        if (height < 985 && top - sh.top > 564) return Math.min(sh.top + sh.height - height, top - 74);
        if (bottom - sh.top < height * .94)
          return sh === sheet ? sh.top : sh.top - Math.min(81, height * .945 - (bottom - sh.top));
      }
      if (kind === 'whisker' && sh === pages[1] && bottom - sh.top < height * .94)
        return sh.top - Math.min(75,height*.947-(bottom-sh.top));
      if (kind === 'swallows' && sh === sheet && top - sh.top > 699 && height < 907)
        return Math.min(sh.top + sh.height - height,top - 83);
      // “衣裳随风飘动”跨页。给下页的字留够空间，上一页的花和鱼仍在视野里。
      if (kind === 'lotuspond' && sh !== sheet)
        return sh.top - Math.max(0, Math.min(502, height * .969 - (bottom - sh.top)));
      // 页首栏板要露在朗读栏下方，横屏最后一句仍优先保住高亮。
      if (kind === 'zhaozhou' && sh !== sheet)
        return sh.top - Math.max(0, Math.min(114, height * .94 - (bottom - sh.top)));
      if (kind === 'deepsea' && sh !== sheet)
        return sh.top - Math.max(0, Math.min(295, height * .95 - (bottom - sh.top)));
      if (kind === 'sunset' && sh !== sheet && bottom - sh.top + 95 < height * .96) return sh.top - 95;
      if (kind === 'sunset' && sh !== sheet && top - sh.top > 648 && height < 971)
        return Math.min(sh.top + sh.height - height, top - 74);
      if ((kind === 'sunset' || kind === 'zhaozhou' || kind === 'deepsea') &&
          bottom - sh.top < height * .94) return sh.top;
      if (kind === 'birch' && sh !== sheet && bottom - sh.top < height * .96) return sh.top;
      if ((kind === 'palette' || kind === 'concert' || kind === 'geese') && sh !== sheet &&
          bottom - sh.top < height * .96) return sh.top;
      if (kind === 'tianmen' && top >= sh.top + 825 && bottom - sh.top < 762 + height * .96) return sh.top + 762;
      if ((kind === 'kingfisher' || kind === 'meadow' || kind === 'cricket') &&
          sh !== sheet && bottom - sh.top + 88 < height * .95) return sh.top - 88;
      if (kind === 'starfruit' && sh !== sheet && top > sh.top + 456 && bottom < sh.top + 452 + height * .94)
        return sh.top + 452;
      if (kind === 'ford' && sh === pages[1] && bottom - sh.top + 78 < height * .96) return sh.top - 78;
      if (kind === 'storm' || kind === 'marsh' || (kind === 'ford' && sh === sheet) ||
          kind === 'trail' || kind === 'sprouts' || kind === 'crayons' || kind === 'lotus' ||
          ((kind === 'kingfisher' || kind === 'meadow') && sh === sheet) ||
          (['avenue','palette','birch','concert','geese','lotuspond','zhaozhou','deepsea'].includes(kind) && sh === sheet) ||
          kind === 'reef' || kind === 'sunset' ||
          ['whisker','soap','gust','swallows'].includes(kind) ||
          (kind === 'cricket' && sh !== pages[2] && top - sh.top > 751) ||
          ((kind === 'nest' || kind === 'cocoon') && sh !== sheet)) {
        const start = Math.max(0, sh.height - height);
        if (top - sh.top > start + 84) return sh.top + start;
      }
      if (kind === 'plum' && top > sh.top + 790 && bottom < sh.top + 724 + height * .94) return sh.top + 724;
      if (kind === 'courtyard' && top >= sh.top + 1350 - height + 68) return sh.top + Math.max(0,1350 - height);
      // 龟和青蛙妈妈都贴在续页顶沿。给目录和滑杆留出上一页的一小段。
      if (kind === 'pond' && sh !== sheet && bottom - sh.top + 92 < height * .88) return sh.top - 92;
      if (kind === 'fields' && sh !== sheet && bottom - sh.top + 90 < height * .9) return sh.top - 90;
      if (kind === 'nines' && bottom - sh.top < 728 + height * .96) return sh.top + 728;
      if (kind === 'lamplight' && sh !== sheet && bottom - sh.top + 152 < height * .96) return sh.top - 152;
      if ((kind === 'festival' || kind === 'praise') && sh === pages[2] && bottom - sh.top + 118 < height * .96)
        return sh.top - 118;
      if (kind === 'hillside' && sh !== sheet && bottom - sh.top + 306 < height * .97) return sh.top - 306;
      if (kind === 'hometown') {
        // 园地同一道题跨两页。保留海边或山里的插图，平原之后让读到的句子和下方的画同窗。
        const start = sh === sheet ? 814 : top - sh.top < 380 ? -80 : Math.min(656, top - sh.top - 98);
        if (bottom - sh.top - start < height * .95) return sh.top + start;
      }
      // 哥哥这一段在页首，稍留上页让开滑杆，能看清系在桥上的秋千绳。
      if (kind === 'rainbow' && sh !== sheet && bottom - sh.top + 86 < height * .96) return sh.top - 86;
      // 第二页的两个家都在正文上方，读到入冬和放晴时可以直接比较。
      if (kind === 'homes' && sh === pages[1] && bottom - sh.top < height * .96) return sh.top;
      if ((kind === 'fishing' || kind === 'temple' || kind === 'grapes' || kind === 'thaw') && bottom - sh.top < height * .95) return sh.top;
      if (kind === 'parcel' && bottom - sh.top < height * .88) return sh.top;
      if (kind !== 'stars' && kind !== 'forest' && kind !== 'gifts') return;
      const seam = kind === 'gifts' && sh !== sheet;
      const start = sh.top - (seam ? 352 : 0);
      if (bottom - start < height * (seam ? .965 : .89)) return start;
    },
    ending(top) {
      // 故事的末句印在下一张纸上。让上一页底部的插图留在窗内。
      const last = pages.at(-1);
      return !!active.current?.ready && !!last && top >= last.top + last.height && top < last.top + last.height + 440;
    },
    begin(x, y, scale, parts) {
      const scene = active.current;
      const hit = pages.find(sh => y >= sh.top && y < sh.top + sh.height);
      if (!scene?.ready || !hit) return;
      const local = y - hit.top, i = pages.indexOf(hit), kind = scene.design.renderer;
      if (local < artTop(kind,i) || local > artBottom(kind,i,hit.height)) return;
      const band = paperBand(kind, i);
      if (band && local >= band[0] && local <= band[1]) return;
      if (upperPaper[kind]?.[i]?.avoid?.(x, local)) return;
      if (kind === 'finch' && i === 1 && local >= 1193) return;
      if (kind === 'pinebrook' && x > 600 && local > 327 && local < 638) return;
      if (kind === 'osmanthus' && (i ? x < 568 && local > 953 : x < 623 && local > 1203)) return;
      if (kind === 'egret' && !i && x < 595 && local > 1227 && local < 1288) return;
      if (kind === 'peanut' && !i && local > 1193 && local < 1294) return;
      if (kind === 'tunnel' && (i === 1 ? local > 652 && local < 715 && x > 726 : !i && local > 1225)) return;
      if (kind === 'speed' && !i && local > 1228 && local < 1291) return;
      if (kind === 'solar' && !i && local > 1231) return;
      if (kind === 'sewing' && (!i ? local > 1219 : i === 1 && x < 455 && local > 788 && local < 936)) return;
      if (kind === 'earlygrass' && x > 648 && local < 516) return;
      if (kind === 'firstsnow' && (i ? x > 752 && local < 586 : x < 241 && local > 212 && local < 366)) return;
      if (kind === 'echo' && i === 1 && x < 257 && local > 682 && local < 1095) return;
      if (kind === 'skylight' && i === 1 && x > 535 && local > 500 && local < 712) return;
      if (kind === 'goose' && i === 0 && x > 584 && local > 504 && local < 721) return;
      if (kind === 'farm' && i === 2 && x > 621 && local > 250) return;
      // 页宽 1000。只在稿上指定的画面范围横滑，另避开分块包中实际的点读框。
      const { area, exclude, dragWidth } = scene.design.slider;
      const inside = ([l, t, r, b]: typeof area) => x >= l && x <= r && local >= t && local <= b;
      if (!inside(area) || inside(exclude)) return;
      if (parts.some(p => p.says.some(rows => rows.some(([l, t, r, b]) => x >= l - 10 && x <= r + 10 && y >= t - 10 && y <= b + 10)))) return;
      const start = scene.distance;
      return dx => {
        if (active.current !== scene) return;
        const distance = Math.min(1, Math.max(0, start + dx / (BOOK_W * scale * dragWidth)));
        if (distance === scene.distance) return;
        scene.dragSheet = hit.n;
        scene.distance = distance;
        notify({ type: 'landscapeSlide', page, session: scene.session, distance });
      };
    },
  }));

  useLayoutEffect(() => {
    const scene = active.current, root = group.current;
    if (session === undefined || scene?.session !== session || !root || !sheet) return;
    let frame = 0, last = -Infinity, away = 0;
    const visible = new Set<Element>();
    const canvases = Array.from(root.querySelectorAll<HTMLCanvasElement>('.bk-landscape'));
    const texts = root.querySelectorAll<HTMLCanvasElement>('.bk-landscape-text');
    type Surface = { render?: RenderTask; paint?: Paint };
    const surfaces = new Map<number, Surface>();
    let decoded = false, front = 0, backwards = false;
    const long = !!upperPaper[scene.design.renderer] && pages.length > 3;
    const start = performance.now();
    const valid = () => active.current === scene;
    const kind = scene.design.renderer;
    const heading = kind === 'pangu' || kind === 'rampart' || kind === 'stargaze';
    const passage = !!upperPaper[kind] || ['cave','skylight','amber','sunrise','porter','farm','goose','firstsnow','finch','pyramid',
      'egret','osmanthus','peanut','tunnel','speed','solar','sewing'].includes(kind);
    const continuous = passage || heading || kind === 'cricket' || kind === 'kingfisher' || kind === 'meadow' || kind === 'birch' || kind === 'sunset' || kind === 'sparrow';
    const followsView = ['zhaozhou','sunset','deepsea','prawns','whisker','soap','wonders','gust','tide','creeper','yihe',
      'stargaze','echo','burrow','pangu','sparrow','rampart','springwater','earlygrass'].includes(kind);
    const finish = (error = false) => {
      if (!valid()) return;
      active.current = undefined;
      setTarget(undefined);
      if (error && !scene.ready) notify({ type: 'landscapeReady', page, session, ok: false });
      else notify({ type: 'landscapeOff', page, session });
    };
    const draw = (now: number) => {
      frame = 0;
      if (!valid() || !decoded || document.hidden || !visible.size) return;
      if (now - last >= 32) {
        last = now;
        try {
          // 竖屏同时露出两张纸。把同一只翠鸟、同一片草叶或同一棵白桦交给靠近视口中心的画，江水和草丛仍连着。
          // 在一帧内只量一次原页，按纸张间的实际间隔换算，横屏滚到页脚时再显出回程近景。
          const rect = continuous || followsView ? canvases[0].getBoundingClientRect() : null;
          const scale = rect?.width ? BOOK_W / rect.width : 0;
          const top = sheet.top - (rect?.top ?? 0) * scale;
          const center = top + window.innerHeight * scale / 2;
          const handover = (i: number) => {
            // 页眉画在下一页靠近时接手。林荫路在页底，“突然，一”翻过页缝后再把老麻雀交过去。
            const h = window.innerHeight*scale;
            // 只要上一页的饭罐或瓜架还在，就让孩子继续看那一幅。翻过画再把它交给末页页眉。
            if (i === 2 && (kind === 'goose' || kind === 'farm'))
              return ease(kind === 'goose' ? -307 : -216, -87, top-pages[i].top);
            // 四下几幅动景的主角在页眉。末页的灯和琥珀位置更低，过了页缝再接手。
            const y = pages[i].top + (passage ? (i === 1 ? -Math.min(229,h*.17) : 0) : heading ? -Math.min(350,h*.23) :
              kind === 'sparrow' ? Math.min(461,h*.32) :
              kind === 'kingfisher' ? -143 : kind === 'sunset' ? -114 : kind === 'meadow' ? 0 : 35);
            return ease(y - 74, y + 74, center);
          };
          for (const [i, surface] of surfaces) {
            if (!visible.has(canvases[i]) || !surface.paint) continue;
            const paint = surface.paint;
            const presence = !continuous ? 1 :
              (i ? handover(i) : 1) * (i + 1 < pages.length ? 1 - handover(i + 1) : 1);
            // 横屏滚过页眉后，才在页脚接上桥洞、深水鱼或火烧云，竖屏不画两遍。
            const local = top - pages[i].top;
            // 林间小路与住宅的原画在页脚。横屏读上半页时，改用字旁的空地。
            const lower = local + window.innerHeight * scale;
            const foot = upperPaper[kind]?.[i]?.fold?.(local, lower) ?? (kind === 'sunrise' && i === 0 ? 1 - ease(1074,1240,lower) :
              // 看不到整页时，将同一座屋檐、同一张书桌交到可见的空白处。
              kind === 'earlygrass' ? 1-ease(1196,1365,lower) :
              kind === 'firstsnow' ? 1-ease(i ? 1266 : 1184,1373,lower) :
              kind === 'finch' ? (i === 0 ? ease(92,334,local) : ease(890,1158,lower)) :
              kind === 'egret' && !i ? 1-ease(938,1157,lower) :
              kind === 'peanut' && !i ? ease(206,553,local)*ease(1100,1236,lower) :
              kind === 'tunnel' && !i ? ease(156,558,local) :
              kind === 'sewing' && i === 2 ? ease(344,519,local)*ease(1018,1131,lower) :
              kind === 'porter' ? (i === 0 ? ease(147,447,local)*ease(980,1198,lower) : 1-ease(1160,1324,lower)) :
              kind === 'goose' ? (i === 0 ? ease(352,570,local)*ease(1037,1234,lower) : 1-ease(814,1147,lower)) :
              kind === 'farm' ? 1-ease(842,1200,lower) :
              kind === 'springwater' ? ease(89,243,local) :
              kind === 'cave' || kind === 'skylight' || kind === 'amber' ?
                ease(75,i === 1 && kind === 'cave' ? 382 : 246,local)*ease(1077,1246,lower) :
              kind === 'burrow' && i === 1 ?
              ease(-480,-192,local) * (1 - ease(877,1332,lower)) :
              kind === 'sparrow' ? ease(-480,-192,local) * (1 - ease(867,1176,lower)) :
              kind === 'tide' || kind === 'creeper' ? (i ? ease(42,264,local) : ease(135,500,local)) :
              kind === 'yihe' ? 1 - ease(1005,1270,local+window.innerHeight*scale) :
              kind === 'zhaozhou' ? ease(150, 378, local) * (1 - ease(1040, 1240, local)) :
              // 天空的日轮在上方，读到晚霞时在页脚接上。四季和风筝的原画在下方，短窗先在页眉看。
              kind === 'wonders' && (scene.manual ? scene.distance <= .5 : i === 0) ? ease(300,470,local) :
              kind === 'wonders' || kind === 'whisker' ?
                ease(-340,-132,local) * (1 - ease(pages[i].height-201,pages[i].height-37,local+window.innerHeight*scale)) :
              followsView || (kind === 'cricket' && i === 1) ? ease(150, 378, local) : 0);
            paint(scene.time, (now - start) / 1000, scene.distance, !!scene.manual, presence, foot, local);
            canvases[i].style.visibility = texts[i].style.visibility = 'visible';
          }
        } catch { finish(true); return; }
        if (!scene.ready && canvases.every((cv,i) => !visible.has(cv) || surfaces.get(i)?.paint)) {
          scene.ready = true;
          notify({ type: 'landscapeReady', page, session, ok: true });
        }
      }
      frame = requestAnimationFrame(draw);
    };
    const sync = () => {
      window.clearTimeout(away);
      cancelAnimationFrame(frame);
      if (!valid() || document.hidden) return;
      if (visible.size) {
        prepare();
        frame = requestAnimationFrame(draw);
      }
      // 转屏重排时有机会短暂移出视口；确实滚到了另一页再让孩子端收起环境声。
      else away = window.setTimeout(finish, 350);
    };
    const observer = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      sync();
    });
    for (const [i, cv] of canvases.entries()) {
      if (long) cv.width = cv.height = texts[i].width = texts[i].height = 0;
      observer.observe(cv);
    }
    document.addEventListener('visibilitychange', sync);
    const ink = new Image();
    ink.src = scene.ink;
    // 这份原书在第一段文字之前印插图，之后还可能叠有衬字白底。只印原字、拼音和页码，
    // 和课本一样不画批注。显式传入透明 context，直接传 canvas 时 pdf.js 会关闭 alpha。
    const print = async (sheet: BookSheet, i: number, surface: Surface) => {
      const glyphs = texts[i];
      const [pg, { OPS }] = await Promise.all([pdf.getPage(sheet.n), loadLib()]);
      if (!valid() || surfaces.get(i) !== surface) return;
      const viewport = pg.getViewport({ scale: 2048 / pg.getViewport({ scale: 1 }).width });
      glyphs.width = Math.round(viewport.width);
      glyphs.height = Math.round(viewport.height);
      const ctx = glyphs.getContext('2d', { alpha: true });
      if (!ctx) throw new Error('canvas');
      let first = -1;
      const render = pg.render({ canvas: null, canvasContext: ctx, viewport, annotationMode: 0, background: 'transparent',
        operationsFilter: (i, ops) => {
          if (first < 0 && ops.fnArray[i] === OPS.beginText) first = i;
          // 梧桐树的叶片是排在树名旁的 35 像素图标，画在原书小圆内，位置跟字走。
          if (scene.design.renderer === 'grove' && ops.fnArray[i] === OPS.paintImageXObject &&
              ops.argsArray[i]?.[1] === 35 && ops.argsArray[i]?.[2] === 35) return true;
          // 插图和衬底可能夹在课号、正文和注脚间。最初两首诗与雾的页码沿用原书遮底。
          if (ops.fnArray[i] === OPS.paintImageXObject && !['waterfall', 'tower', 'haze'].includes(scene.design.renderer)) return false;
          return first >= 0 && i >= first;
        },
      });
      surface.render = render;
      await render.promise;
      delete surface.render;
      if (first < 0) throw new Error('text');
    };
    const release = (i: number) => {
      const surface = surfaces.get(i);
      surfaces.delete(i);
      surface?.render?.cancel();
      // DOM 和原 PDF 留在原位。仅隐藏并释放这两张叠加画布的像素，CSS 尺寸仍能用来取景。
      for (const cv of [canvases[i], texts[i]]) {
        cv.style.visibility = 'hidden';
        cv.width = cv.height = 0;
      }
    };
    const atlas = ink.decode().then(() => {
      if (!valid()) return;
      // 雾稿的高度是单格，图集竖排两格。其他画笔的宽高均指整份素材。
      const { width, height } = scene.design.art;
      if (ink.naturalWidth !== width || ink.naturalHeight !== height * (scene.design.renderer === 'haze' ? 2 : 1)) throw new Error('atlas');
      decoded = true;
    });
    const prepare = () => {
      const shown = canvases.flatMap((cv, i) => visible.has(cv) ? [i] : []);
      if (shown.length && front !== shown[0]) {
        backwards = front > shown[0];
        front = shown[0];
      }
      const keep = long ? upperSpread(pages.length, shown, backwards) : new Set(canvases.keys());
      for (const i of surfaces.keys()) if (!keep.has(i)) release(i);
      for (const i of keep) {
        if (surfaces.has(i)) continue;
        const surface: Surface = {};
        surfaces.set(i, surface);
        // 快速来回翻同一页时，旧的 getPage、印字或取消结果都不能影响后来那一张。
        void Promise.all([atlas, print(pages[i], i, surface)]).then(async () => {
          if (!valid() || surfaces.get(i) !== surface) return;
          const paint = await painter(canvases[i], ink, scene.design, i, sheet.height, scene.layers);
          if (!valid() || surfaces.get(i) !== surface) return;
          surface.paint = paint;
          if (!frame) sync();
        }).catch(() => {
          if (surfaces.get(i) === surface) finish(true);
        });
      }
    };
    if (!long) prepare();
    else void atlas.catch(() => finish(true));
    return () => {
      observer.disconnect();
      for (const i of surfaces.keys()) release(i);
      document.removeEventListener('visibilitychange', sync);
      window.clearTimeout(away);
      cancelAnimationFrame(frame);
      if (valid()) {
        active.current = undefined;
        notify({ type: 'landscapeOff', page, session });
      }
    };
  }, [session, page, notify, pdf, sheet?.n]);

  if (session === undefined || !sheet) return null;
  // 插画按未裁底的整页定位。和 PDF 在同一处裁去页底，不能把整幅图压进剩下的高度。
  return <div ref={group} key={session} style={{ display: 'contents' }} aria-hidden="true">{pages.map((sh,i) => {
    const height = sh.h * sh.s;
    // 动景外的书写提示和练习都保留原纸。
    const kind = active.current?.design.renderer;
    const top = kind ? artTop(kind,i) : 0;
    const base = kind ? artBottom(kind,i,sh.height) : sh.height;
    const band = paperBand(kind,i);
    const style = { position: 'absolute', left: 0, top: sh.top, width: BOOK_W, height, pointerEvents: 'none', visibility: 'hidden',
      clipPath: band ?
        `polygon(0 0,100% 0,100% ${band[0]}px,0 ${band[0]}px,0 ${band[1]}px,100% ${band[1]}px,100% 100%,0 100%)` :
        'inset(' + top + 'px 0 ' + Math.max(0, height - base) + 'px 0)' } as const;
    return <Fragment key={sh.n}>
      <canvas className="bk-landscape" style={style} />
      <canvas className="bk-landscape-text" style={style} />
    </Fragment>;
  })}</div>;
});
