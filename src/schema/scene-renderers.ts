/** 制稿、发版和安装共用的连页动景名。逐笔图层由另一份契约核对，画法和编排由各册自己提供。 */
import type { LandscapeDesign } from './book-scene.ts';
import type { SceneLayers } from './scene-layer-data.ts';

export type AnimationRenderer = Exclude<LandscapeDesign['renderer'], SceneLayers['renderer']>;
// 含第一单元新增画法的册要由支持这些画窗和朗读方式的播放器打开。
export const openingRenderers = {
  cosmos: true, seasons: true, schoolyard: true, willow: true, springswifts: true,
  peachducks: true, plumfield: true, thatched: true, mulberry: true,
  frogpond: true, flowerschool: true, mooncourt: true,
  calfmeadow: true, mistmoor: true, palacewillow: true, starloom: true,
  insectnotes: true, sunglyphs: true, plumsoul: true,
} as const;
export const animationRenderers: Record<AnimationRenderer, true> = {
  afterrain: true, amber: true, apricot: true, avenue: true, bamboodoll: true, birch: true,
  blossoms: true, burrow: true, butterfly: true, cave: true, clap: true, cocoon: true,
  concert: true, counters: true, couplets: true, courtyard: true, crayons: true, creeper: true,
  cricket: true, curtainfall: true, dayarc: true, dayflow: true, deepsea: true, distantgrass: true,
  dongting: true, draftmark: true, ducks: true, duckweed: true, earlygrass: true, echo: true,
  egret: true, egrets: true, emerald: true, farm: true, festival: true, fieldgate: true,
  fields: true, finch: true, fireflywalk: true, firstsnow: true, fishers: true, fishing: true,
  ford: true, forest: true, frostbirch: true, gander: true, gears: true, gecko: true,
  geese: true, gifts: true, gondola: true, goose: true, gooseline: true, grapes: true,
  grass: true, grassland: true, grove: true, groves: true, gust: true, haze: true,
  hillside: true, homes: true, hometown: true, homeward: true, honeybee: true, icedisc: true,
  insectyard: true, jingwei: true, kingfisher: true, kite: true, lake: true, lakesquall: true,
  lamplight: true, lilac: true, lotus: true, lotusfish: true, lotusleaf: true, lotuspond: true,
  magpies: true, marsh: true, mast: true, meadow: true, melon: true, millpond: true,
  mistfleet: true, monkeytrail: true, moonboat: true, moonlight: true, nest: true, newyear: true,
  nightpath: true, nile: true, nines: true, orioles: true, osmanthus: true, oxbow: true,
  palace: true, palette: true, pangu: true, papaya: true, parcel: true, peaks: true,
  peanut: true, pebbles: true, pinebrook: true, planet: true, plum: true, polder: true,
  pond: true, porridge: true, porter: true, praise: true, prawns: true, pyramid: true,
  racehorse: true, rainbow: true, rainpair: true, rampart: true, reedmoon: true, reef: true,
  reflections: true, river: true, rockbamboo: true, sandfoam: true, sanqu: true, seasonwheel: true,
  seeds: true, sewing: true, shipwreck: true, silkites: true, skylight: true, snow: true,
  snowprints: true, soap: true, solar: true, sparrow: true, speed: true, springnight: true,
  springwater: true, sprouts: true, starfruit: true, stargaze: true, stars: true, storm: true,
  stormsigns: true, sunday: true, sunrise: true, sunset: true, sunshadow: true, swallows: true,
  sword: true, tails: true, temple: true, thaw: true, tianmen: true, tide: true,
  trail: true, tunnel: true, vine: true, weather: true, well: true, westlake: true,
  whisker: true, wonders: true, xilin: true, yihe: true, zhaozhou: true,
  ...openingRenderers,
};
