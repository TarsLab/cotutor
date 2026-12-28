/**
 * 孩子课本题名气泡和视频取流共用。合篇和独立打开时题名块序号不同，
 * 只从服务端重建的题名找作品，按原书指纹和目录键取家庭本地成片。互动场景按这版插图定位。
 */
import { createHash } from 'node:crypto';
import { constants, lstat, open } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import type { GuideResource } from '../../schema/textbook-guides.ts';
import { bookReadTexts, zoneBlocks } from '../../chalk/index.ts';
import { bookLessonKey, zonesKidPage, type BookIndex, type BookLesson, type BookPage, type BookScene, type ZonePage } from '../../schema/index.ts';

const CHINESE_2A = '0d1f2132731d53ff3ded1d3c1faee325f527dca1a081b9e18a6256a8d8924b9a';
const CHINESE_2B = '86f5a17b3d3703e7a49c1f44aab3612d58590070753fbe80b6dd09953cf0fa19';
const CHINESE_3A = '35169d6d9646a87be2ea84ea5b01de38a92774e26338d43810e8d8f22a558ac3';
const CHINESE_3B = 'af911d41b10c46908fd82610ecb0ec0f2c62fa8f609947b9748d00ab0d58e141';
const CHINESE_4A = 'a79c9ef08600c799c5fe455c27cf5c79437cbc668a86aec2cce6b15fdf9f7981';
const CHINESE_4B = 'b5fd20a972e18a63c6e1f76ab03f9f189d25b8326ed1b5650358e2cab3e8dac1';
const CHINESE_5A = '86303735a78bed9df039cfb2183c354642d93a5bd6faa2366d94e4196a95b438';
const CHINESE_5B = '8fb0db8d5364c8118eefada554b90182ec7f6de923e43779eaa7c98efca20f47';
const CHINESE_6A = 'e148a13518a9f081d1faa296c88f349ebceb81d426aa3d357958e93cbe752bd4';
const CHINESE_6B = '878f8d7fba64b1f1277be9a5729952ecccbe1cb2c4ba135f9eb668724d20a683';
const CHINESE_1A = 'f8a9bba537d1925c16eced2ff79c6a2ae28804a12caf3ea362c5bbe51062013b';
const CHINESE_1B = 'a503884e543a48d0a9763a42c37425665b7893897662b3f029f368ddb1b92269';
type Bindings = Partial<Record<BookScene['design']['renderer'], string>>;
const fifthSpring: Bindings = {
  icedisc:'稚子弄冰@7', reedmoon:'月是故乡明@13', mistfleet:'草船借箭@23', curtainfall:'猴王出世@33',
  silkites:'红楼春趣@36', mast:'跳水@92', polder:'牧场之国@102', nile:'金字塔夕照@104',
  gondola:'威尼斯的小艇@99', honeybee:'祖父的园子@9', racehorse:'田忌赛马@90', oxbow:'村晚@8',
};
const sixthAutumn: Bindings = {
  lilac:'丁香结@10', nightpath:'西江月·夜行黄沙道中@14', palace:'故宫博物院@45', planet:'只有一个地球@87',
  fieldgate:'书湖阴先生壁@97', gears:'表里的生物@105', melon:'少年闰土@115', reflections:'好的故事@119',
  grassland:'草原@7', lakesquall:'六月二十七日望湖楼醉书@13', bamboodoll:'竹节人@37', draftmark:'曹冲称象@104',
};
const sixthSpring: Bindings = {
  newyear:'北京的春节@7', porridge:'腊八粥@13', shipwreck:'鲁滨逊漂流记（节选）@25', sunday:'那个星期天@51',
  rockbamboo:'竹石@64', homeward:'采薇（节选）@116', fishers:'江上渔者@120', apricot:'游园不值@122',
  gander:'骑鹅旅行记（节选）@32', dayflow:'匆匆@49', springnight:'春夜喜雨@118', distantgrass:'早春呈水部张十八员外@119',
};
const firstAutumn: Bindings = {
  moonboat:'小小的船@89', snowprints:'雪地里的小画家@69', rainpair:'雨点儿@104', seasonwheel:'四季@71',
  tails:'比尾巴@100', couplets:'对韵歌@78', groves:'日月明@79', dayarc:'金木水火土@14',
  pebbles:'乌鸦喝水@102', lotusfish:'江南@67', sunshadow:'影子@91', gooseline:'秋天@65',
};
const firstSpring: Bindings = {
  budtip:'小池@67', sandfoam:'浪花@69', insectyard:'动物儿歌@53', fireflywalk:'夜色@45',
  moonlight:'静夜思@44', monkeytrail:'小猴子下山@95', papaya:'咕咚@107', gecko:'小壁虎借尾巴@110',
  lotusleaf:'荷叶圆圆@71', stormsigns:'要下雨了@74', duckweed:'池上@66', magpies:'树和喜鹊@34',
};
const fourthSpring: Bindings = {
  skylight:'天窗@12', amber:'琥珀@21', sunrise:'海上日出@69', cave:'记金华的双龙洞@71',
  porter:'挑山工@119', butterfly:'宿新市徐公店@7', afterrain:'在天晴了的时候@47', goose:'白鹅@59',
  farm:'乡下人家@9', springwater:'三月桃花水@15', emerald:'绿@43', frostbirch:'白桦@45',
};
const fifthAutumn: Bindings = {
  earlygrass:'早春呈水部张十八员外@98', firstsnow:'第一场雪@99', finch:'珍珠鸟@12', pyramid:'金字塔@73',
  pinebrook:'山居秋暝@97', egret:'白鹭@101', osmanthus:'桂花雨@7', peanut:'落花生@10',
  tunnel:'冀中的地道战@19', speed:'什么比猎豹的速度更快@27', solar:'太阳@71', sewing:'慈母情深@81',
};
const fourthAutumn: Bindings = {
  tide:'观潮@7', xilin:'题西林壁@39', creeper:'爬山虎的脚@41', yihe:'颐和园@82',
  stargaze:'繁星@10', egrets:'秋晚的江上@12', echo:'夜间飞行的秘密@24', burrow:'蟋蟀的住宅@44',
  pangu:'盘古开天地@53', jingwei:'精卫填海@55', sparrow:'麻雀@67', rampart:'长城@79',
};
const thirdSpring: Bindings = {
  sanqu:'三衢道中@8', swallows:'燕子@9', millpond:'池子与河流@28', prawns:'小虾@43',
  whisker:'胡萝卜先生的长胡子@63', soap:'肥皂泡@77', gust:'暴风雨来临之前@92', wonders:'我们奇妙的世界@94',
  lotuspond:'荷花@11', deepsea:'海底世界@39', zhaozhou:'赵州桥@55', sunset:'火烧云@89',
};
const thirdAutumn: Bindings = {
  cricket:'在牛肚子里旅行@54', kingfisher:'搭船的鸟@65', meadow:'金色的草地@67', tianmen:'望天门山@89',
  dongting:'望洞庭@19', avenue:'铺满金色巴掌的水泥道@21', palette:'秋天的雨@24', geese:'听听，秋的声音@27',
  reef:'富饶的西沙群岛@75', birch:'美丽的小兴安岭@80', westlake:'饮湖上初晴后雨@90', concert:'大自然的声音@91',
};
const secondTerm: Bindings = {
  storm: '雷雨@77', starfruit: '画杨桃@63', ford: '小马过河@66', marsh: '青蛙卖泥塘@95',
  kite:'村居@7', sprouts:'找春天@9', trail:'开满鲜花的小路@11', crayons:'彩色的梦@47',
  nest:'枫树上的喜鹊@53', orioles:'绝句@74', lotus:'晓出净慈寺送林子方@75', cocoon:'小毛虫@99',
};
const firstTerm: Bindings = {
  courtyard:'闻鸡起舞@43',
  clap:'拍手歌@25', blossoms:'十二月花名歌@32', praise:'称赞@100', lamplight:'八角楼上@72', festival:'难忘的泼水节@77',
  counters: '场景歌@21', nines: '数九歌@31', hillside: '去外婆家@35', hometown: '画家乡@57',
  pond: '小蝌蚪找妈妈@6', weather: '我是什么@10', seeds: '植物妈妈有办法@13',
  plum: '梅花@17', parcel: '企鹅寄冰@19',
  waterfall: '望庐山瀑布@45', tower: '登鹳雀楼@44',
  peaks: '黄山奇石@47', well: '坐井观天@59', haze: '雾在哪里@89',
  grass: '敕勒歌@87', stars: '数星星的孩子@37', gifts: '纸船和风筝@103',
  sword: '刻舟求剑@71', forest: '狐假虎威@112',
  vine: '我要的是葫芦@65', snow: '江雪@86', ducks: '分不清是鸭还是霞@99', river: '快乐的小河@106',
  grove: '树之歌@23', fishing: '小儿垂钓@42', grapes: '葡萄沟@52', thaw: '雪孩子@92',
  fields: '田家四季歌@28', lake: '日月潭@50', homes: '寒号鸟@61', temple: '夜宿山寺@98', rainbow: '彩虹@33',
};
const CANVAS_LIMIT = 8 * 1024 * 1024;
const png = z.string().regex(/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/);
const mp3 = z.string().regex(/^data:audio\/mpeg;base64,[A-Za-z0-9+/]+={0,2}$/);
const landscapePack = z.strictObject({ version: z.literal(1), ink: png, far: mp3, near: mp3 });
const canvasPack = landscapePack.extend({ sheet: png, voice: mp3 });
const eitherPack = z.union([landscapePack, canvasPack]);

/** 点开才读包。只允许内嵌图像和声音，绘制代码由孩子页自带。 */
async function readPack<T>(file: string, schema: z.ZodType<T>) {
  const handle = await open(file, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0)).catch(() => null);
  if (!handle) return null;
  try {
    const st = await handle.stat();
    if (!st.isFile() || !st.size || st.size > CANVAS_LIMIT) return null;
    const data = Buffer.alloc(st.size);
    if ((await handle.read(data)).bytesRead !== st.size) return null;
    return schema.parse(JSON.parse(data.toString('utf8')));
  } catch { return null; }
  finally { await handle.close(); }
}

export function readFilmCanvas(file: string) {
  return readPack(file, canvasPack);
}

/** 只在开原页动画时核对素材。全屏影片、配音和备课都不进这个响应。 */
export async function readLandscape(file: string, scene?: BookScene) {
  const pack = scene ? await readPack(file, eitherPack) : await readFilmCanvas(file);
  if (!pack) return null;
  const { version, ink, far, near } = pack;
  if (!scene) return { version, ink, far, near };
  for (const key of ['ink', 'far', 'near'] as const) {
    const digest = createHash('sha256').update(pack[key].split(',')[1], 'base64').digest('hex');
    if (digest !== scene.assets[key]) return null;
  }
  return { version, ink, far, near, design: scene.design, page: scene.page };
}

export async function bookFilm(root: string, index: BookIndex, entry: BookLesson, pages: BookPage[], zones: ZonePage[], k: number, resources?: GuideResource[]): Promise<{ video?: string; canvas?: string; scene?: BookScene; resource?: GuideResource } | null> {
  const sha = index.sha256;
  if (index.layout !== 'prose' || !sha || !/^[a-f0-9]{64}$/.test(sha)) return null;
  const garden = entry.kind === 'garden';
  const entries = sha === CHINESE_1A ? firstAutumn : sha === CHINESE_1B ? firstSpring :
    sha === CHINESE_2A ? firstTerm : sha === CHINESE_2B ? secondTerm :
    sha === CHINESE_3A ? thirdAutumn : sha === CHINESE_3B ? thirdSpring :
    sha === CHINESE_4A ? fourthAutumn : sha === CHINESE_4B ? fourthSpring :
    sha === CHINESE_5A ? fifthAutumn : sha === CHINESE_5B ? fifthSpring :
    sha === CHINESE_6A ? sixthAutumn : sha === CHINESE_6B ? sixthSpring : undefined;
  const part = bookReadTexts(pages, zoneBlocks(pages, garden ? zones.map(zonesKidPage) : zones, index.layout), index.layout)[k];
  if (!part) return null;
  const scene = zones.find(p => p.page === part.line.n)?.scene;
  let key: string;
  if (garden) {
    // 园地按题录音。题名是第一截，整题只用原页动景，不从栏目名或其它练习寻找影片。
    if (entries !== firstTerm || !part.storyTitle || !part.label || scene?.entry !== bookLessonKey(entry) ||
        scene.page < entry.pages[0] || scene.page > entry.pages[1] ||
        scene.page !== part.line.n || !['sword', 'forest', 'plum', 'parcel', 'ducks', 'temple', 'fishing', 'nines', 'hometown', 'blossoms', 'courtyard'].includes(scene.design.renderer)) return null;
    key = part.sents[0].replace(/。$/, '') + '@' + part.line.n;
    if (entries[scene.design.renderer] !== key) return null;
  } else {
    if (part.no !== 0 || part.label) return null;
    const lesson = index.lessons.find(l => (l === entry || (l.parent === entry.title && l.part)) &&
      l.pages[0] === part.line.n && l.title === part.sents[0]);
    if (!lesson || /[/:\\\0]/.test(lesson.title)) return null;
    key = bookLessonKey(lesson);
  }
  // 旧版影片可以与新版动景并存。只在已还原标题、所在页、印次与目录键一致时提供随书资源。
  const matchedEntry = garden ? bookLessonKey(entry) : key;
  const resource = scene && entries && scene.entry === matchedEntry && scene.page === part.line.n && entries[scene.design.renderer] === key
    ? resources?.find(r => r.kind === scene.design.renderer && r.targets.some(t => t.entry === matchedEntry &&
        t.zone === scene.zone && t.page === scene.page && t.anchor === scene.anchor)) : undefined;
  const bundled = resource ? { resource, scene } : null;
  let dir = root;
  for (const segment of ['.cotutor', 'book-films', sha]) {
    dir = join(dir, segment);
    if (!(await lstat(dir).catch(() => null))?.isDirectory()) return bundled;
  }
  const video = join(dir, key + '.mp4');
  const st = garden ? null : await lstat(video).catch(() => null);
  const clip = st?.isFile() && st.size ? { video } : null;
  if (entries) {
    // 只有首版庐山包自带分镜。合篇取题名所在张，防止套用邻页的底图及原字过滤方式。
    if (!garden && (scene ? scene.page !== part.line.n || scene.entry !== key || entries[scene.design.renderer] !== key
      : key !== entries.waterfall)) return clip;
    const canvas = join(dir, key + '.canvas.json');
    const pack = await lstat(canvas).catch(() => null);
    // 原页动画沿用课本朗读，仅依赖插画和环境声。
    if (pack?.isFile() && pack.size > 0 && pack.size <= CANVAS_LIMIT) {
      // 有全屏旧包时仍把它交给视频播放器，原页动景独立使用已签名的图层。
      return { ...clip, canvas, ...(scene && { scene }), ...bundled };
    }
  }
  return bundled ? { ...clip, ...bundled } : clip;
}
