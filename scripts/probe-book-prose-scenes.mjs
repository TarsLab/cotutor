#!/usr/bin/env node
/**
 * 临时家庭验语文课文和园地故事的动景。走原书、讲稿导入、点读和高亮，不写家里的教材或缓存。
 * 默认用 pageService 的本机静音配音替身（每字 150ms）。--recordings 指向按篇名列出词表路径的 JSON。
 * 每份词表旁须有对应 MP3。只验《黄山奇石》的声音也可传 --peaks-words。
 * 默认读取相邻 cotutor-textbook-guides 的逐篇画法，可设 COTUTOR_GUIDES 指向其他制稿仓。
 * PLAYWRIGHT_CORE=<含 node_modules/playwright-core 的目录> node scripts/probe-book-prose-scenes.mjs
 *   --pdf <原书> --pack <整册分块> --assets <各篇 .canvas.json 所在目录> [--browser webkit|chromium] [--out <截图目录>] [--garden|--batch] [--first|--river|--altitude|--dive|--rainbow|--explore|--bloom|--courtyard|--second-term|--second-wave|--third-autumn|--third-wave|--third-spring|--third-spring-wave|--fourth-autumn|--fourth-autumn-wave|--fourth-spring|--fourth-spring-wave|--fifth-autumn|--fifth-autumn-wave]
 * 一年级及高年级的分册、分批开关和逐篇取景点见 _upper-readings.mjs。
 * --fifth-autumn-wave 验五上后八篇，检查六处跨页、原画与手势、同组诗和缝纫机的远近声。
 * --fifth-autumn 验五上四篇，含单首和合篇、同一块草地、两次咯吱、落肩停笔与原尺寸图。
 * --fourth-spring-wave 验四下第二批八篇，含同页古诗、三处句内翻页、抖落露水、涉溪和三次鹅叫。
 * --fourth-spring 验四下四篇，含仰卧过孔隙、句内换页、窗外远雷、日出两处云和松脂封存。
 * --fourth-autumn-wave 验四上第二批八篇，含现代诗单篇与合篇、三次绳铃、六处句内翻页和页边练习。
 * --fourth-autumn 验四上四篇，含两种诗题入口、跨页的圆片和俯瞰、横屏等潮及原字不动。
 * --third-spring-wave 验三下第二批八篇，含合篇入口、跨句换页、留住生字栏和两次剪线。
 * --third-spring 验三下四篇，含荷花跨页、桥洞分洪、海底听音器和晚霞变形。
 * --third-wave 验三上第二批八篇，含同名合篇、雨靴、潜水、四季换景和环境声。
 * --third-autumn 验三上四篇，含同页古诗、翠鸟入水短声、草地开合和红头跨页返回。
 * --second-wave 验二下第二批八篇，包括古诗子题、跨页同句和暂停时回滑观察。
 * --second-term 验二下雷雨、画杨桃、小马过河、青蛙卖泥塘。用本册原书和讲稿，录音另传 --recordings。
 * --second-term --preferences 用同一浏览器在雷雨和画杨桃之间往返，只验手动开关、环境声和下一次朗读。
 * --courtyard 验园地三闻鸡起舞，退回做手工、小儿垂钓。需备好故事和诗的图集。
 * --bloom 验拍手歌、称赞、八角楼上和难忘的泼水节。加 --garden 验十二月花名歌切回数九歌，两篇都需备好图集。
 * 经过分句重配的课文录音用 { words, reading } 指定原词表和重配词表的路径。
 * --explore 验场景歌和去外婆家，加 --garden 验数九歌和跨两页的画家乡。
 * --rainbow 验彩虹两张原页，按句取洒水、镜子、月亮、秋千和彩云的画面。
 * --dive 验树之歌、葡萄沟和雪孩子，加 --garden 验小儿垂钓。已审年级包用 { manifest, audio } 指定清单和录音号。
 * --altitude 验田家四季歌、日月潭和寒号鸟，加 --garden 验园地七的夜宿山寺。
 * --river 验葫芦、江雪和小河，加 --garden 验园地七的鸭与霞。
 * --first 验第一单元三篇正文，加 --garden 验园地一同目录的诗和故事。
 */
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { basename, dirname, join, resolve } from 'node:path';
import { audioManifest, verifiedClip } from '../src/app/grade-audio.ts';
import { rememberBook } from '../src/runtime/journal/book-last.ts';
import { landscapeDepth, landscapeGain, landscapeTime } from '../src/ui/kid/landscape-clock.ts';
import { upperReadings } from './_upper-readings.mjs';
import { probeDir } from './_guard.mjs';
import { pageScenes } from '../src/schema/zones.ts';
import { sceneService } from './_scene-service.mjs';
import { QUIET_ARGS } from './_quiet.mjs';

const opt = key => { const i = process.argv.indexOf(key); return i > 0 ? process.argv[i + 1] : undefined; };
const pdf = opt('--pdf'), pack = opt('--pack'), assets = opt('--assets'), out = opt('--out');
const engine = opt('--browser') ?? 'webkit';
const recordings = opt('--recordings') ? JSON.parse(readFileSync(opt('--recordings'), 'utf8')) : { 黄山奇石: opt('--peaks-words') };
if (!pdf || !pack || !assets || !process.env.PLAYWRIGHT_CORE || !['webkit', 'chromium'].includes(engine))
  throw new Error('需要 --pdf、--pack、--assets 和 PLAYWRIGHT_CORE，浏览器可选 webkit 或 chromium');
const playwright = createRequire(resolve(process.env.PLAYWRIGHT_CORE, 'package.json'))('playwright-core');
const body = readFileSync(pack, 'utf8'), { source, pages } = JSON.parse(body).content;
const rainbow = process.argv.includes('--rainbow');
const courtyard = process.argv.includes('--courtyard');
const garden = courtyard || (!rainbow && process.argv.includes('--garden'));
const batch = process.argv.includes('--batch');
const first = process.argv.includes('--first');
const river = process.argv.includes('--river');
const altitude = process.argv.includes('--altitude');
const dive = process.argv.includes('--dive');
const explore = process.argv.includes('--explore');
const bloom = process.argv.includes('--bloom');
const thirdAutumn = process.argv.includes('--third-autumn');
const secondWave = process.argv.includes('--second-wave');
const thirdWave = process.argv.includes('--third-wave');
const springWave = process.argv.includes('--third-spring-wave');
const thirdSpring = springWave || process.argv.includes('--third-spring');
const autumnWave = process.argv.includes('--fourth-autumn-wave');
const fourthAutumn = autumnWave || process.argv.includes('--fourth-autumn');
const fourthSpringWave = process.argv.includes('--fourth-spring-wave');
const fourthSpring = fourthSpringWave || process.argv.includes('--fourth-spring');
const fourth = fourthAutumn || fourthSpring;
const fifthWave = process.argv.includes('--fifth-autumn-wave');
const fifthAutumn = fifthWave || process.argv.includes('--fifth-autumn');
const upper = upperReadings(process.argv);
const grade = upper?.grade ?? (fifthAutumn ? 5 : fourth ? 4 : thirdAutumn || thirdWave || thirdSpring ? 3 : 2);
const observe = !!upper || grade >= 3 || secondWave;
const chapters = observe || process.argv.includes('--second-term');
const lessons = upper ? upper.lessons : fifthWave ? [
  { title:'山居秋暝', n:97, renderer:'pinebrook', sides:['空山','莲舟'], sheets:1, y:.122, read:0 },
  { title:'白鹭', n:101, renderer:'egret', sides:['水田','低飞'], sheets:2, y:.122, read:1 },
  { title:'桂花雨', n:7, renderer:'osmanthus', sides:['叶里','回想'], sheets:2, y:.126, read:1 },
  { title:'落花生', n:10, renderer:'peanut', sides:['茅亭','土下'], sheets:2, y:.125, read:1 },
  { title:'冀中的地道战', n:19, renderer:'tunnel', sides:['地上','回望'], sheets:3, y:.25, read:1 },
  { title:'什么比猎豹的速度更快', n:27, renderer:'speed', sides:['并排','俯冲'], sheets:2, y:.786, read:1 },
  { title:'太阳', n:71, renderer:'solar', sides:['日光','云雨'], sheets:2, y:.126, read:1 },
  { title:'慈母情深', n:81, renderer:'sewing', sides:['进门','又忙'], sheets:4, y:.126, read:1 },
] : fifthAutumn ? [
  { title:'早春呈水部张十八员外', n:98, renderer:'earlygrass', sides:['檐下','细芽'], sheets:1, y:.889, read:0 },
  { title:'第一场雪', n:99, renderer:'firstsnow', sides:['风起','麦田'], sheets:2, y:.356, read:1 },
  { title:'珍珠鸟', n:12, renderer:'finch', sides:['垂蔓','肩头'], sheets:2, y:.113, read:1 },
  { title:'金字塔', n:73, renderer:'pyramid', sides:['侧看','俯看'], sheets:2, y:.332, read:1 },
] : fourthSpringWave ? [
  { title:'宿新市徐公店', n:7, renderer:'butterfly', sides:['篱落','菜花'], sheets:1, y:.731, read:0, top:.687 },
  { title:'在天晴了的时候', n:47, renderer:'afterrain', sides:['新泥','云影'], sheets:2, y:.471, read:1 },
  { title:'白鹅', n:59, renderer:'goose', sides:['方步','挪盆'], sheets:3, y:.192, read:1 },
  { title:'挑山工', n:119, renderer:'porter', sides:['折返','登山'], sheets:3, y:.138, read:1 },
  { title:'乡下人家', n:9, renderer:'farm', sides:['屋前','秋夜'], sheets:3, y:.776, read:1 },
  { title:'三月桃花水', n:15, renderer:'springwater', sides:['回旋','倒影'], sheets:1, y:.123, read:1 },
  { title:'绿', n:43, renderer:'emerald', sides:['深浅','起伏'], sheets:2, y:.533, read:1 },
  { title:'白桦', n:45, renderer:'frostbirch', sides:['窗前','朝霞'], sheets:1, y:.487, read:1 },
] : fourthSpring ? [
  { title:'记金华的双龙洞', n:71, renderer:'cave', sides:['迎溪','灯下'], sheets:3, y:.156, read:1 },
  { title:'天窗', n:12, renderer:'skylight', sides:['木窗','想象'], sheets:2, y:.157, read:1 },
  { title:'海上日出', n:69, renderer:'sunrise', sides:['浅蓝','云开'], sheets:2, y:.822, read:1 },
  { title:'琥珀', n:21, renderer:'amber', sides:['树干','黑圈'], sheets:3, y:.129, read:1 },
] : autumnWave ? [
  { title:'繁星', n:10, renderer:'stargaze', sides:['庭院','舱面'], sheets:2, y:.14, read:1 },
  { title:'秋晚的江上', n:12, renderer:'egrets', sides:['驮着','苇红'], sheets:1, y:.626, read:0 },
  { title:'夜间飞行的秘密', n:24, renderer:'echo', sides:['夜航','雷达'], sheets:3, y:.146, read:1 },
  { title:'蟋蟀的住宅', n:44, renderer:'burrow', sides:['找门','回望'], sheets:3, y:.159, read:1 },
  { title:'盘古开天地', n:53, renderer:'pangu', sides:['微光','山河'], sheets:2, y:.149, read:1 },
  { title:'精卫填海', n:55, renderer:'jingwei', sides:['西山','东海'], sheets:1, y:.135, read:0 },
  { title:'麻雀', n:67, renderer:'sparrow', sides:['靠近','退开'], sheets:2, y:.79, read:1 },
  { title:'长城', n:79, renderer:'rampart', sides:['远眺','回望'], sheets:2, y:.153, read:1 },
] : fourthAutumn ? [
  { title:'观潮', n:7, renderer:'tide', sides:['等潮','潮过'], sheets:2, y:.18, read:1 },
  { title:'题西林壁', n:39, renderer:'xilin', sides:['横看','入山'], sheets:1, y:.777, read:0, top:.804 },
  { title:'爬山虎的脚', n:41, renderer:'creeper', sides:['叶墙','灰脚'], sheets:2, y:.119, read:1 },
  { title:'颐和园', n:82, renderer:'yihe', sides:['长廊','石狮'], sheets:2, y:.784, read:1 },
] : springWave ? [
  { title:'三衢道中', n:8, renderer:'sanqu', sides:['行舟','山行'], sheets:1, y:.18, read:0 },
  { title:'燕子', n:9, renderer:'swallows', sides:['斜飞','停歇'], sheets:2, y:.817, read:1 },
  { title:'池子与河流', n:28, renderer:'millpond', sides:['两处水面','几年后'], sheets:4, y:.81, read:1 },
  { title:'小虾', n:43, renderer:'prawns', sides:['看水面','叶子下'], sheets:2, y:.183, read:1 },
  { title:'胡萝卜先生的长胡子', n:63, renderer:'whisker', sides:['街口','眼镜店'], sheets:3, y:.844, read:1 },
  { title:'肥皂泡', n:77, renderer:'soap', sides:['轻轻提起','扇得急'], sheets:2, y:.82, read:1 },
  { title:'暴风雨来临之前', n:92, renderer:'gust', sides:['沉寂','风过雷起'], sheets:2, y:.146, read:1 },
  { title:'我们奇妙的世界', n:94, renderer:'wonders', sides:['日出','四季'], sheets:2, y:.156, read:1 },
] : thirdSpring ? [
  { title:'赵州桥', n:55, renderer:'zhaozhou', sides:['平时','发大水'], sheets:2, y:.183, read:1 },
  { title:'荷花', n:11, renderer:'lotuspond', sides:['岸边','花丛中'], sheets:2, y:.771, read:1 },
  { title:'海底世界', n:39, renderer:'deepsea', sides:['海面','深海'], sheets:2, y:.152, read:1 },
  { title:'火烧云', n:89, renderer:'sunset', sides:['晚饭后','霞光退'], sheets:2, y:.182, read:1 },
] : thirdWave ? [
  { title:'望洞庭', n:19, renderer:'dongting', sides:['近水','君山'], sheets:1, y:.144, read:0 },
  { title:'饮湖上初晴后雨', n:90, renderer:'westlake', sides:['晴湖','雨山'], sheets:1, y:.12, read:0 },
  { title:'铺满金色巴掌的水泥道', n:21, renderer:'avenue', sides:['远路','近叶'], sheets:2, y:.881, read:1 },
  { title:'秋天的雨', n:24, renderer:'palette', sides:['黄叶','菊花'], sheets:2, y:.84, read:1 },
  { title:'听听，秋的声音', n:27, renderer:'geese', sides:['树下','远空'], sheets:2, y:.71, read:0 },
  { title:'富饶的西沙群岛', n:75, renderer:'reef', sides:['海面','鱼群'], sheets:2, y:.75, read:1 },
  { title:'美丽的小兴安岭', n:80, renderer:'birch', sides:['春','冬'], sheets:2, y:.76, read:1 },
  { title:'大自然的声音', n:91, renderer:'concert', sides:['雨滴','大海'], sheets:2, y:.19, read:2 },
] : thirdAutumn ? [
  { title:'金色的草地', n:67, renderer:'meadow', sides:['早上','傍晚'], sheets:2, y:.77, read:1 },
  { title:'搭船的鸟', n:65, renderer:'kingfisher', sides:['船头','归来'], sheets:2, y:.73, read:1 },
  { title:'望天门山', n:89, renderer:'tianmen', sides:['江上','两岸'], sheets:1, y:.78, read:0, top:.762 },
  { title:'在牛肚子里旅行', n:54, renderer:'cricket', sides:['草堆','脱险'], sheets:3, y:.145, read:1 },
] : secondWave ? [
  // 短诗在题名和署名之间验暂停。慢设备上等到第一句再操作，可能已经读完下一句，不能倒拨逐句高亮。
  { title:'村居', n:7, renderer:'kite', sides:['河堤','风筝'], sheets:1, y:.79, read:0 },
  { title:'找春天', n:9, renderer:'sprouts', sides:['藏起来','找到了'], sheets:1, y:.76, read:1 },
  { title:'开满鲜花的小路', n:11, renderer:'trail', sides:['去年','今年春天'], sheets:2, y:.82, read:1 },
  { title:'彩色的梦', n:47, renderer:'crayons', sides:['白纸','彩色梦境'], sheets:2, y:.65, read:1 },
  { title:'枫树上的喜鹊', n:53, renderer:'nest', sides:['渡口','鸟窝'], sheets:2, y:.16, read:1 },
  { title:'绝句', n:74, renderer:'orioles', sides:['窗边','江上'], sheets:1, y:.81, read:0 },
  { title:'晓出净慈寺送林子方', n:75, renderer:'lotus', sides:['荷花旁','湖面上'], sheets:1, y:.72, read:0 },
  { title:'小毛虫', n:99, renderer:'cocoon', sides:['叶上','飞起'], sheets:2, y:.19, read:1 },
] : chapters ? [
  { title:'雷雨', n:77, renderer:'storm', sides:['雨前','雨后'], sheets:1, y:.82, read:1 },
  { title:'画杨桃', n:63, renderer:'starfruit', sides:['同学','我'], sheets:2, y:.16, read:1 },
  { title:'小马过河', n:66, renderer:'ford', sides:['松鼠','老牛'], sheets:3, y:.79, read:2 },
  { title:'青蛙卖泥塘', n:95, renderer:'marsh', sides:['烂泥塘','好地方'], sheets:3, y:.76, read:1 },
] : courtyard ? [
  { title: '闻鸡起舞', n: 43, renderer: 'courtyard', sides: ['寒冬', '酷暑'], sheets: 1, y: .78, read: 2, unit: 6,
    back: { title: '小儿垂钓', n: 42, renderer: 'fishing', unit: 4 } },
] : bloom && garden ? [
  { title: '十二月花名歌', n: 32, renderer: 'blossoms', sides: ['正月', '腊月'], sheets: 1, y: .62, read: 0, unit: 5,
    back: { title: '数九歌', n: 31, renderer: 'nines', unit: 4 } },
] : bloom ? [
  { title: '拍手歌', n: 25, renderer: 'clap', sides: ['天空', '森林'], sheets: 2, y: .49, read: 1 },
  { title: '称赞', n: 100, renderer: 'praise', sides: ['板凳', '椅子'], sheets: 3, y: .235, read: 1 },
  { title: '八角楼上', n: 72, renderer: 'lamplight', sides: ['暮色', '灯下'], sheets: 2, y: .36, read: 1 },
  { title: '难忘的泼水节', n: 77, renderer: 'festival', sides: ['花开', '泼水'], sheets: 3, y: .165, read: 1 },
] : explore && garden ? [
  { title: '数九歌', n: 31, renderer: 'nines', sides: ['寒冬', '春耕'], sheets: 1, y: .83, read: 1, unit: 4, top: .728 },
  { title: '画家乡', n: 57, renderer: 'hometown', sides: ['看家乡', '找孩子'], sheets: 2, y: .86, read: 3, unit: 6, top: .814 },
] : explore ? [
  { title: '去外婆家', n: 35, renderer: 'hillside', sides: ['山脚', '山林'], sheets: 2, y: .875, read: 2 },
  { title: '场景歌', n: 21, renderer: 'counters', sides: ['看全景', '找一找'], sheets: 1, y: .62, read: 1, turn: 3 },
] : rainbow ? [
  { title: '彩虹', n: 33, renderer: 'rainbow', sides: ['地面', '彩虹桥'], sheets: 2, y: .78, read: 2, turn: 4 },
] : dive && garden ? [
  { title: '小儿垂钓', n: 42, renderer: 'fishing', sides: ['岸上', '水下'], sheets: 1, y: .33, read: 3, turn: 5, unit: 4 },
] : dive ? [
  { title: '树之歌', n: 23, renderer: 'grove', sides: ['杨树', '金桂'], sheets: 1, y: .69, read: 1, turn: 1 },
  { title: '葡萄沟', n: 52, renderer: 'grapes', sides: ['梯田', '凉棚'], sheets: 2, y: .19, read: 1, turn: 3 },
  { title: '雪孩子', n: 92, renderer: 'thaw', sides: ['雪地', '白云'], sheets: 3, y: .76, read: 2, turn: 4 },
] : altitude && garden ? [
  { title: '夜宿山寺', n: 98, renderer: 'temple', sides: ['山脚', '星空'], sheets: 1, y: .32, read: 3, turn: 4, unit: 5 },
] : altitude ? [
  { title: '田家四季歌', n: 28, renderer: 'fields', sides: ['春天', '冬天'], sheets: 2, y: .76, read: 2, turn: 4 },
  { title: '日月潭', n: 50, renderer: 'lake', sides: ['湖面', '高空'], sheets: 1, y: .90, read: 2, turn: 4 },
  { title: '寒号鸟', n: 61, renderer: 'homes', sides: ['崖缝', '鸟窝'], sheets: 3, y: .139, read: 1, turn: 5 },
] : river && garden ? [
  { title: '分不清是鸭还是霞', n: 99, renderer: 'ducks', sides: ['天上霞', '水中鸭'], sheets: 1, y: .75, read: 4, turn: 6, unit: 7 },
] : river ? [
  { title: '我要的是葫芦', n: 65, renderer: 'vine', sides: ['只看果', '看整株'], sheets: 2, y: .43, read: 1, turn: 2 },
  { title: '江雪', n: 86, renderer: 'snow', sides: ['千山', '孤舟'], sheets: 1, y: .76, read: 1, turn: 1 },
  { title: '快乐的小河', n: 106, renderer: 'river', sides: ['山脚', '远方'], sheets: 2, y: .16, read: 2, turn: 7 },
] : first && garden ? [
  { title: '梅花', n: 17, renderer: 'plum', top: .724, sides: ['遥看', '走近'], sheets: 1, y: .74, read: 3, turn: 5, unit: 4 },
  { title: '企鹅寄冰', n: 19, renderer: 'parcel', sides: ['南极', '非洲'], sheets: 1, y: .15, read: 19, turn: 29, unit: 6 },
] : first ? [
  { title: '小蝌蚪找妈妈', n: 6, renderer: 'pond', sides: ['小蝌蚪', '小青蛙'], sheets: 3, y: .77, read: 2, turn: 3 },
  { title: '我是什么', n: 10, renderer: 'weather', sides: ['晒太阳', '遇到冷'], sheets: 2, y: .85, read: 2, turn: 4 },
  { title: '植物妈妈有办法', n: 13, renderer: 'seeds', sides: ['出发', '安家'], sheets: 2, y: .52, read: 2, turn: 4 },
] : garden ? [
  { title: '刻舟求剑', n: 71, renderer: 'sword', sides: ['落剑处', '岸边'], sheets: 1, y: .72, read: 7, turn: 13, unit: 8 },
  { title: '狐假虎威', n: 112, renderer: 'forest', sides: ['老虎看', '百兽看'], sheets: 1, y: .19, read: 22, turn: 31, unit: 7 },
] : batch ? [
  { title: '敕勒歌', n: 87, renderer: 'grass', sides: ['风停', '风起'], sheets: 1, y: .77, read: 1, turn: 1 },
  { title: '数星星的孩子', n: 37, renderer: 'stars', sides: ['入夜', '夜深'], sheets: 2, y: .15, read: 2, turn: 5 },
  { title: '纸船和风筝', n: 103, renderer: 'gifts', sides: ['山顶', '山脚'], sheets: 2, y: .86, read: 2, turn: 7 },
] : [
  { title: '黄山奇石', n: 47, renderer: 'peaks', sides: ['远看', '走近'], sheets: 2, y: .82, read: 2, turn: 4 },
  { title: '坐井观天', n: 59, renderer: 'well', sides: ['井底', '井外'], sheets: 1, y: .78, read: 5, turn: 7 },
  { title: '雾在哪里', n: 89, renderer: 'haze', sides: ['雾散', '雾浓'], sheets: 2, y: .21, read: 4, turn: 6 },
];
const tall = { width: 744, height: 1133 }, wide = { width: 1133, height: 744 };
const temp = probeDir('cotutor-prose-scenes-');
const resources = lessons.flatMap(l => l.back ? [l, l.back] : [l]);
const media = new Map(resources.map(({ title, n, renderer }) => [renderer, join(assets, title + '@' + n + '.canvas.json')]));
const byBrush = (n, renderer) => pageScenes(pages.find(p => p.page === n)).find(s => s.design.renderer === renderer);
const service = await sceneService(temp, pdf, body, media);
let browser, page;
async function shot(name) {
  if (!out || !page) return;
  mkdirSync(out, { recursive: true });
  await page.screenshot({ path: join(out, engine + '-' + name + '.png') });
}
function observeAudio() {
  localStorage.setItem('kid-mic-ok', '1');
  MediaDevices.prototype.getUserMedia = async () => new AudioContext().createMediaStreamDestination().stream;
  // 只在最终输出处静音，仍让各路环境声实际解码、混音和停止。
  const loops = window.loops = new Set();
  window.singleSounds = [];
  const connect = AudioNode.prototype.connect, start = AudioBufferSourceNode.prototype.start;
  AudioNode.prototype.connect = function (dest, ...args) {
    if (this instanceof AudioBufferSourceNode && dest instanceof GainNode) this.level = dest.gain;
    if (!(dest instanceof AudioDestinationNode)) return connect.call(this, dest, ...args);
    const mute = this.context.createGain();
    mute.gain.value = 0;
    connect.call(mute, dest);
    connect.call(this, mute, ...args);
    return dest;
  };
  AudioBufferSourceNode.prototype.start = function (...args) {
    start.apply(this, args);
    if (!this.loop) {
      if (args.length === 3) window.singleSounds.push([args[1], args[2]]);
      return;
    }
    loops.add(this);
    this.addEventListener('ended', () => loops.delete(this), { once: true });
  };
  const stop = AudioBufferSourceNode.prototype.stop;
  AudioBufferSourceNode.prototype.stop = function (when = 0) {
    stop.call(this, when);
    if (when <= this.context.currentTime) loops.delete(this);
  };
  // WebKit 暂停后一轮 timeupdate 可能回报较早的位置。和 readStop 一样，在 pause 返回时记下停读位置。
  const pause = HTMLMediaElement.prototype.pause;
  HTMLMediaElement.prototype.pause = function () {
    pause.call(this);
    if (this === window.bookReading) this.probePauseTime = this.currentTime;
  };
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    if (this.src.includes('/textbook/read?')) window.bookReading = this;
    this.muted = true;
    return play.call(this);
  };
}
// 课与课之间保留浏览器存储，换新标签。直接刷新首页可能撞上定时取方砖，WebKit 会把导航中止报作跨域。
async function enterBook(context, ws, lesson, entry) {
  // 按当前竖屏保存页首，跨比例恢复会把短屏上的题名放到目录按钮下面。
  await rememberBook(ws, basename(pdf), lesson, new Date(), [0, 0, 1000, Math.round(1000 * tall.height / tall.width)], entry, source.sha256);
  page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', e => { if (!/textbook\/pdf.*access control/.test(e.message)) errors.push(e.message); });
  await page.goto(service.base);
  await page.locator('#tabs .tab[data-tutor="chinese-tutor"]').tap();
  const lines = page.waitForResponse(r => r.ok() && r.url().includes('/api/kid/textbook/lines?'));
  await page.locator('.pc.front[data-tutor="chinese-tutor"] .bt-tile[data-tile="textbook"]').first().tap();
  const material = await (await lines).json();
  assert.equal(material.pages[0].n, Number(entry.split('@').at(-1)));
  const stage = page.frameLocator('#st-frame'), hold = page.locator('#cv-hold'), play = page.locator('#reader-play');
  const animation = page.locator('#reader-animation'), sound = page.locator('#reader-water');
  const art = stage.locator('canvas.bk-landscape'), ink = stage.locator('canvas.bk-landscape-text');
  const bar = page.locator('#landscape-bar'), follow = page.locator('#landscape-follow'), range = page.locator('#landscape-distance');
  const distance = async () => Number(await range.inputValue());
  const pressed = async (b, value) => assert.equal(await b.getAttribute('aria-pressed'), String(value), b.toString());
  const loops = n => page.waitForFunction(n => [...window.loops].filter(s => s.context.state !== 'closed').length === n, n);
  const off = async () => {
    await bar.waitFor({ state: 'hidden' });
    await art.first().waitFor({ state: 'detached' });
    await ink.first().waitFor({ state: 'detached' });
    await loops(0);
  };
  const leaveBook = async () => {
    // 等首页重新取完课本方砖，并确认画面和声音都已退出。
    const home = page.waitForResponse(r => r.ok() && new URL(r.url()).pathname === '/api/kid/home');
    await page.locator('#st-x').tap();
    await off();
    await (await home).finished();
    await page.locator('#tabs').waitFor();
    assert.deepEqual(errors, []);
    await page.close();
  };
  const cdp = engine === 'chromium' && await page.context().newCDPSession(page);
  const slide = async (x, to, y) => {
    if (cdp) {
      const touch = (type, x) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y }] : [] });
      await touch('touchStart', x);
      for (let i = 1; i <= 8; i++) await touch('touchMove', x + (to - x) * i / 8);
      await touch('touchEnd');
    } else {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(to, y, { steps: 8 });
      await page.mouse.up();
    }
    await page.waitForTimeout(450);
  };
  const drag = async target => {
    const b = await range.boundingBox();
    await slide(b.x + 12 + (b.width - 24) * await distance() / 1000, b.x + (target ? b.width - 4 : 4), b.y + b.height / 2);
    assert.equal(await distance(), target);
  };
  await stage.locator('.bk-board[data-phase="ready"]').waitFor();
  return { stage, hold, play, animation, sound, art, ink, bar, follow, range, distance, pressed, loops, off, slide, drag, leaveBook, material };
}

async function run() {
  const { ws } = service;
  const expected = new Map();
  const copyTimed = (path, repaired = false) => {
    assert.match(basename(path), repaired ? /^[a-f0-9]{24}\.reading\.json$/ : /^[a-f0-9]{24}\.words\.json$/);
    const meta = JSON.parse(readFileSync(path, 'utf8'));
    const audio = !repaired && Array.isArray(meta) ? basename(path, '.words.json') + '.mp3' : meta.audio;
    assert.match(audio, /^[a-f0-9]{24}\.mp3$/);
    mkdirSync(ws.dirs.tts, { recursive: true });
    for (const file of [basename(path), audio]) copyFileSync(join(dirname(path), file), join(ws.dirs.tts, file));
    return basename(audio, '.mp3');
  };
  for (const { title } of resources) {
    const words = recordings[title];
    if (!words) continue;
    // 重配的缓存先依赖原整篇，随后应命中分句重配的音频。两次查找都走孩子端原路径。
    if (typeof words === 'object' && words.reading) {
      copyTimed(words.words);
      expected.set(title, copyTimed(words.reading, true));
      continue;
    }
    // 年级包的整篇只有分句时间，没有逐字词表。在临时家庭装入清单和这一篇，走正常的已审录音路径。
    if (typeof words === 'object') {
      const from = dirname(words.manifest);
      const { manifest, hash } = await audioManifest(from, grade);
      assert.equal(manifest.bookSha256, source.sha256);
      assert.match(words.audio, /^[a-f0-9]{24}$/);
      const item = manifest.items.find(v => v.scene === 'read' && v.sha256.startsWith(words.audio));
      assert.ok(item);
      const target = join(ws.root, '.cotutor', 'grade-audio', hash);
      mkdirSync(target, { recursive:true });
      copyFileSync(join(from, 'manifest.json'), join(target, 'manifest.json'));
      writeFileSync(join(target, item.sha256 + '.mp3'), await verifiedClip(from, item));
      const { bookSha256, voice, revision } = manifest;
      const record = { name:'test-book', bookSha256, voice, revision, count:manifest.items.length, hash };
      writeFileSync(join(ws.root, '.cotutor', 'shipped.json'), JSON.stringify({ teachingPack:{ grade }, gradeAudio:[record] }));
      expected.set(title, words.audio);
      continue;
    }
    expected.set(title, copyTimed(words));
  }
  browser = await playwright[engine].launch(engine === 'chromium' ? { executablePath: process.env.CHROME_BIN, args: QUIET_ARGS } : {});
  const context = await browser.newContext({ viewport:tall, isMobile:true, hasTouch:true, serviceWorkers:'block' });
  await context.addInitScript(observeAudio);
  if (process.argv.includes('--preferences')) {
    assert.ok(process.argv.includes('--second-term'));
    // 先在《雷雨》手动开画、关声，换新标签读《画杨桃》，再回《雷雨》核对手动关闭。
    for (const [i, task] of [lessons[0], lessons[1], lessons[0]].entries()) {
      const scene = byBrush(task.n, task.renderer);
      const { hold, play, animation, sound, pressed, loops, off, leaveBook } = await enterBook(context, ws, task.title, scene.entry);
      const loaded = [];
      page.on('request', r => { if (r.url().includes('play=landscape')) loaded.push(r.url()); });
      await page.locator('#cv-hold[data-reader="朗读"]').tap();
      await animation.waitFor();
      await off();
      assert.equal(loaded.length, 0);
      assert.equal(await page.evaluate(() => !!window.bookReading), false);
      const ready = page.locator('#landscape-bar[aria-busy="false"]');
      if (!i) {
        await animation.tap();
        await ready.waitFor();
        await loops(4);
        await sound.tap();
        await loops(0);
      } else {
        await play.tap();
        await page.waitForFunction(() => !window.bookReading?.paused && window.bookReading?.currentTime > .5);
        if (i === 1) {
          await ready.waitFor();
          await loops(0);
          for (const size of [wide, tall]) {
            await page.setViewportSize(size);
            await page.waitForFunction(w => innerWidth === w, size.width);
            await ready.waitFor();
          }
          await hold.tap();
          await sound.waitFor();
          await pressed(animation, true);
          await pressed(sound, false);
          await sound.tap();
          await loops(2);
          const at = await page.evaluate(() => window.bookReading.currentTime);
          await animation.tap();
          await off();
          await page.waitForFunction(t => window.bookReading.currentTime > t + .3, at);
          assert.equal(loaded.length, 1);
        } else {
          await off();
          assert.equal(loaded.length, 0);
        }
      }
      await leaveBook();
    }
    console.log(engine,'跨课朗读恢复动画和静音、开气泡不播放、手动关闭不重开通过');
    return;
  }
  // 字层须非空，且推拉前后取样点的透明度不变。画层另外取样，防止只有滑杆在动。
  const sample = c => {
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let alpha = 0, green = 0;
    for (let i = 0; i < data.length; i += 4 * 97) {
      alpha = (alpha * 31 + data[i + 3]) | 0;
      green = (green * 31 + data[i + 1]) | 0;
    }
    return { alpha, green };
  };
  // 三上题名前可能有“阅读”栏头、脚注序号。《望洞庭》的署名比题名宽，选占纸面积最大的那行。
  const titleRow = (zone,id) => {
    const rows = zone.zones.flatMap(z => [z, ...(z.children ?? [])]).find(z => z.id === id).rows;
    const area = ([l,t,r,b]) => (r-l)*(b-t);
    return upper || grade >= 3 ? rows.reduce((a,b) => area(a) >= area(b) ? a : b) : rows[0];
  };
  for (const { title, n, renderer, sides, sheets, y, read, turn, unit, back, top: inset = 0 } of lessons) {
    const scene = byBrush(n, renderer);
    assert.equal(scene.design.renderer, renderer);
    const task = upper?.lessons.find(v => v.renderer === renderer);
    const tracks = scene.design.sound.woods ? 8 : scene.design.sound.second ? 4 : 2;
    if (chapters) assert.equal(tracks, task ? task.tracks : renderer === 'concert' ? 8 : ['porter', 'farm', 'cave', 'stargaze', 'burrow', 'tide', 'yihe', 'wonders', 'swallows', 'deepsea', 'geese', 'reef', 'birch', 'storm', 'marsh', 'sprouts', 'trail', 'crayons', 'cricket', 'kingfisher'].includes(renderer) ? 4 : 2);
    if (bloom) assert.equal(tracks, renderer === 'festival' ? 4 : 2);
    console.log(engine, title, expected.has(title) ? '原录音' : '本机静音配音替身');
    const [lesson] = scene.entry.split('@');
    const { stage, hold, play, animation, sound, art, ink, bar, follow, range,
      distance, pressed, loops, off, slide, drag, leaveBook, material } = await enterBook(context, ws, lesson, scene.entry);
    await page.locator('#cv-hold[data-reader="朗读"]').tap();
    if (garden) {
      // 园地第一题不出现开关。翻到作品所在页，题名和老师签都能打开，点读块号仍是这个园地的题序。
      await page.locator('#st-reader').waitFor();
      assert.equal(await animation.isVisible(), false);
      await hold.tap();
      const zone = material.zones.find(p => p.page === n);
      const story = zone.zones.flatMap(z => z.children ?? []).find(z => z.storyTitle);
      assert.equal(story.id, scene.zone);
      assert.deepEqual(pageScenes(zone), []);
      const sheet = material.pages.find(p => p.n === n);
      const paper = stage.locator('canvas.bk-page').nth(material.pages.at(-1).n - n);
      assert.equal(sheet.n, n);
      const pos = await paper.boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: pos.y + pos.width * inset });
      await page.waitForTimeout(500);
      const box = await paper.boundingBox(), [l, t, r, b] = story.children[0].rows[0];
      const offer = page.waitForResponse(r => r.url().includes('/textbook/film?') && !r.url().includes('play='));
      await page.touchscreen.tap(box.x + box.width * (l + r) / 2000, box.y + box.width * sheet.h / sheet.w * (t + b) / 2000);
      const reply = await offer;
      assert.equal(new URL(reply.url()).searchParams.get('k'), String(unit));
      assert.deepEqual(await reply.json(), { available:false, canvas:true });
      assert.equal(await play.textContent(), '从头读');
    }
    await animation.waitFor();
    await pressed(animation, false);
    await off();
    if (chapters) {
      // 老师签和原书题名都要能进入，孩子端的题区不能预先带出讲稿。
      await hold.tap();
      const zone = material.zones[0];
      assert.deepEqual(pageScenes(zone), []);
      const [l,t,r,b] = titleRow(zone,scene.zone);
      const sheet = material.pages[0], pos = await stage.locator('canvas.bk-page').last().boundingBox();
      await page.touchscreen.tap(pos.x + pos.width * (l+r)/2000, pos.y + pos.width * sheet.h/sheet.w * (t+b)/2000);
      await animation.waitFor();
      await pressed(animation, false);
    }
    const loading = page.waitForResponse(r => r.url().includes('/textbook/film?') && r.url().includes('play=landscape'));
    await animation.tap();
    const data = await (await loading).json();
    assert.equal(data.page, n);
    assert.deepEqual(data.design, scene.design);
    assert.equal(data.layers.renderer, renderer);
    assert.equal(data.layers.v, renderer === 'budtip' ? 1 : 3);
    await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
    await ink.first().waitFor();
    assert.equal(await ink.count(), sheets);
    assert.equal(await art.count(), sheets);
    if (upper && sheets > 3) {
      // 竖屏只露一两张纸。跳过数页再折返，原字必须重印，退场的画布须归还像素。
      const checkSheets = async (index, note) => {
        await art.nth(index).waitFor();
        await ink.nth(index).waitFor();
        const cells = await art.evaluateAll(list => list.map((a,i) => {
          const letters = document.querySelectorAll('.bk-landscape-text')[i];
          return [a.width,a.height,letters.width,letters.height,
            a.style.visibility === 'visible', letters.style.visibility === 'visible'];
        }));
        assert.ok(cells.filter(([w,,t]) => w || t).length <= 3, title+'只准备视口和紧邻的页');
        assert.ok(cells.every(([w,h,t,k,painted,printed]) => painted === printed &&
          (!painted || (w > 0 && h > 0 && t === 2048 && k > t))), title+'图和原字同时出现');
        const pixels = cells.reduce((total,[w,h,t,k]) => total+w*h+t*k,0);
        console.log(engine,title,note,'两层画布', (pixels/262144).toFixed(1),'MiB');
        return cells;
      };
      const home = (await art.first().boundingBox()).y;
      const moveTo = async index => {
        const box = await art.nth(index).boundingBox();
        await stage.locator('.bk-view').dispatchEvent('wheel',{deltaY:box.y-home});
      };
      const saved = await ink.first().evaluate(sample);
      await checkSheets(0,'篇首');
      await moveTo(sheets-1);
      const end = await checkSheets(sheets-1,'跳到末页');
      assert.deepEqual(end[0],[0,0,0,0,false,false],title+'释放篇首');
      await loops(tracks);
      await shot(title+'-跨页直达');
      await moveTo(0);
      await moveTo(sheets-1);
      await moveTo(0);
      const again = await checkSheets(0,'折返');
      assert.deepEqual(again.at(-1),[0,0,0,0,false,false],title+'释放末页');
      assert.deepEqual(await ink.first().evaluate(sample),saved,title+'折返后的原字不变');
      await loops(tracks);
    }
    if (observe) {
      const toc = await page.locator('#st-nav').boundingBox();
      const panel = await bar.boundingBox();
      assert.ok(toc && toc.x + toc.width + 6 <= panel.x, title + '翻页条与环境声按钮要能分开点');
    }
    assert.deepEqual(await page.locator('#landscape-left, #landscape-right').allTextContents(), sides);
    if (chapters) assert.equal(await page.locator('#landscape-middle').textContent(), scene.design.slider.middle ?? '');
    assert.equal(await sound.textContent(), scene.design.sound.label ?? '水声');
    // 每一课都会手动开一次环境声。只有全新偏好才沿用这一课的静音设计。
    const quietStart = (renderer === 'pyramid' || renderer === 'speed') && lessons[0].renderer === renderer;
    if (quietStart) {
      await pressed(sound, false);
      await loops(0);
      await sound.tap();
    }
    await loops(tracks);
    await shot(title + '-开关');
    await sound.tap();
    await loops(0);
    await pressed(animation, true);
    await sound.tap();
    await loops(tracks);
    await hold.tap();
    await page.locator('#st-reader').waitFor({ state: 'hidden' });
    // 初景可能离左端只有两三个像素，先拉开，避免触屏把短拖当成轻点。
    if (await distance() < 150) await drag(1000);
    await drag(0);
    await pressed(follow, false);
    const box = await ink.first().boundingBox(), original = await ink.first().evaluate(sample);
    assert.ok(original.alpha);
    const low = await art.first().evaluate(sample);
    await shot(title + '-' + sides[0]);
    await slide(box.x + box.width * .17, box.x + box.width * .85, box.y + box.height * y);
    assert.equal(await distance(), 1000, title + '画上横滑 ' + JSON.stringify(box));
    assert.notEqual((await art.first().evaluate(sample)).green, low.green);
    assert.deepEqual(await ink.first().evaluate(sample), original);
    assert.deepEqual(await ink.first().boundingBox(), box);
    await shot(title + '-' + sides[1]);
    await page.setViewportSize(wide);
    await page.waitForTimeout(850);
    assert.equal(await distance(), 1000);
    if (renderer === 'sprouts') {
      const b = await art.first().boundingBox();
      const y = b.y + b.width * .15;
      assert.ok(y > 65 && y < wide.height, '找到春天后横屏要看见桃枝和鸟');
    }
    if (courtyard || (explore && garden)) {
      // 竖屏能看见下篇的文字。横过来仍需看见刚才横滑的冰河或海滩。
      const b = await art.first().boundingBox();
      const y = b.y + b.width * (n === 31 ? 1.16 : courtyard ? 1.29 : 1.255);
      assert.ok(y > 65 && y < wide.height, title + '转屏后须留住原插画');
    }
    await shot(title + '-横屏');
    await page.setViewportSize(tall);
    await page.waitForTimeout(750);
    await follow.tap();
    await pressed(follow, true);
    // 部分横屏分镜锚定插画。回到篇首再点老师签，以免按当前窗口从中间段落起读。
    const initial = await ink.first().boundingBox();
    const top = initial.y + initial.width * inset;
    if (top < 0) {
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: top });
      await page.waitForTimeout(450);
    }
    await hold.tap();
    await animation.tap();
    await off();
    await pressed(animation, false);
    await animation.tap();
    await page.locator('#landscape-bar[aria-busy="false"]').waitFor();
    await pressed(sound, true);
    await loops(tracks);
    const timing = page.waitForResponse(r => r.url().includes('/textbook/read?') && !r.url().includes('audio=1'));
    await play.tap();
    const response = await timing;
    const { times, end, audio, turns } = await response.json();
    if (garden) {
      assert.equal(new URL(response.url()).searchParams.get('unit'), String(unit));
      assert.equal(times.length, 1);
    }
    if (expected.has(title)) assert.equal(audio, expected.get(title), '需要命中指定录音');
    const clock = scene.design.clock;
    // 署名和诗题共用一个分镜。园地的题名和正文在同一块。
    assert.equal(garden ? times[0].length + 1 : times.slice(1).flat().length + 2, clock.marks.length);
    await page.waitForFunction(() => window.bookReading?.currentTime > .2);
    const seek = async k => {
      const at = garden ? times[0][k] : times[k][0];
      await page.evaluate(t => { window.bookReading.currentTime = t; }, at / 1000 + .1);
      await stage.locator('.bk-say g[data-say^="' + (unit ?? k) + '."]:not(.bk-gone)').first().waitFor();
      await page.waitForTimeout(650);
      if (garden) {
        const key = await stage.locator('.bk-say g[data-say]:not(.bk-gone)').first().getAttribute('data-say');
        assert.ok(Number(key.split('.')[1]) >= k, '故事正文的高亮应跟着单题录音移动');
      }
    };
    // 等朗读气泡时，短句可能已读到下一行，竹梢的第一声也会提前响。高亮只往前走，先定在首句，气泡就绪再恢复。
    const shortLine = task && read === 1 && (times[1][1] ?? times[2]?.[0] ?? end) - times[1][0] < 2000;
    const holdOpening = (task && read === 0) || shortLine || renderer === 'rampart' || renderer === 'frostbirch';
    if ((task && times[0].length === 2) || renderer === 'xilin' || renderer === 'butterfly' || renderer === 'earlygrass' || renderer === 'pinebrook') {
      // 署名很短，读到第一句再倒寻音频不会让高亮退回题名。先在署名中间核对同一镜头。
      const author = (times[0][1] + times[1][0])/2;
      await page.evaluate(ms => {
        window.bookReading.pause();
        window.bookReading.currentTime = ms/1000;
      }, author);
      await stage.locator('.bk-say g[data-say^="0.1."]:not(.bk-gone)').first().waitFor();
      const depth = landscapeDepth(landscapeTime(times,0,end,author,clock),clock);
      if (renderer === 'earlygrass') assert.ok(depth >= clock.initial && depth <= scene.design.art.eaves, '署名时视点还在檐下');
      else if (task) assert.ok(depth >= clock.initial && depth < task.opening, title+'署名应在开头镜头内');
      else assert.ok(depth < (renderer === 'xilin' ? .05 : .08), '署名还留在第一镜');
      await page.waitForFunction(x => Math.abs(Number(document.querySelector('#landscape-distance').value)/1000-x)<.02, depth);
      await shot(title+'-署名');
      if (!holdOpening) await page.evaluate(() => window.bookReading.play());
    } else {
      if (holdOpening) await page.evaluate(() => window.bookReading.pause());
      await seek(read);
    }
    await hold.tap();
    // 可用动景由题名接口异步返回，气泡增高会移动播放键。
    await page.locator('#st-reader[data-content="reading"] #reader-animation').waitFor();
    await page.waitForFunction(() => performance.now() >= document.querySelector('#st-reader').blockedUntil);
    if (holdOpening) await page.evaluate(() => window.bookReading.play());
    await play.tap();
    await page.locator('#cv-hold[data-reader="接着读"]').waitFor();
    await loops(tracks);
    await page.waitForTimeout(500);
    const [atPause, paused] = await page.evaluate(() => [window.bookReading.probePauseTime, window.bookReading.currentTime]);
    assert.ok(Number.isFinite(atPause), title + '应在朗读暂停时记录位置');
    const target = landscapeDepth(landscapeTime(times, 0, end, atPause * 1000, clock, garden), clock);
    await page.waitForFunction(d => Math.abs(Number(document.querySelector('#landscape-distance').value) / 1000 - d) < .02, target);
    if (chapters) {
      // 暂停后还能观察，也能听。左右拉满后再跟读，不能改动原音或把新声源叠在旧声源上。
      await drag(1000);
      await pressed(follow, false);
      await loops(tracks);
      if (observe) {
        // 两端都看不到的中间动作。用手指从右端拉回，停住时再检查原字和声音。
        const [at, action, focus] = task?.mid ?? {
          pinebrook:[.824,'莲后见舟',698], egret:[.541,'晨树',1097],
          osmanthus:[.206,'拨开叶片',195], peanut:[.801,'提起秧苗',1138],
          tunnel:[.7,'洞里纺车',893], speed:[.433,'同一时刻',1171],
          solar:[.621,'水面成云',749], sewing:[.17,'穿过厂房',1106],
          earlygrass:[.914,'俯身',351], firstsnow:[.37,'雪夜',191],
          finch:[.278,'垂蔓探头',119], pyramid:[.624,'转向塔基',482],
          porter:[.276,'同一段石阶',165], butterfly:[.581,'追黄蝶',932], afterrain:[.275,'小白菊',735],
          goose:[.17,'方步',332], farm:[.405,'出笋',1192], springwater:[.443,'水碰石块',147],
          emerald:[.769,'静下来',1106], frostbirch:[.557,'挂雪',649],
          cave:[.637,'贴近岩顶',188], skylight:[.82,'黑影',162],
          sunrise:[.49,'跃出海面',1154], amber:[.387,'包裹',170],
          stargaze:[.464,'菜园',181], egrets:[.36,'驮斜阳',724], echo:[.728,'遇障碍',158],
          burrow:[.609,'过弯道',142], pangu:[.626,'顶天立地',152], jingwei:[.315,'衔木',148],
          sparrow:[.708,'护住幼鸟',1117], rampart:[.54,'垛子上方',131],
          tide:[.713,'白浪水墙',243], xilin:[.472,'侧看山峰',1115],
          creeper:[.562,'定住圆片',100], yihe:[.544,'俯看昆明湖',1093],
          sanqu:[.9,'枝头黄鹂',410], swallows:[.664,'水纹',1220], millpond:[.29,'浮叶',650], prawns:[.927,'虾群',188],
          whisker:[.598,'晾绳',1196], soap:[.815,'长泡',797], gust:[.768,'鸡羽',1278], wonders:[.821,'秋叶',1223],
          zhaozhou:[.89,'小拱过水',196], lotuspond:[.51,'小莲蓬',1116],
          deepsea:[.55,'水下游鱼',1305], sunset:[.495,'跪马',175],
          dongting:[.53,'湖中月',378], westlake:[.51,'初雨',340], avenue:[.48,'水洼',1228],
          palette:[.605,'橙红色',204], geese:[.763,'雁阵',440], reef:[.63,'珊瑚',1032],
          birch:[.67,'秋叶',1177], concert:[.36,'小溪',1200],
          meadow:[.5,'中午开花',1100], kingfisher:[.66,'衔鱼',910],
          tianmen:[.6,'相对出',1090], cricket:[.62,'第二个胃室',1300],
          kite:[.22,'莺飞',313], sprouts:[.75,'冰裂',1281], trail:[.392,'空盒',1149], crayons:[.046,'彩铅跃起',1100],
          nest:[.56,'探头',183], orioles:[.70,'窗含雪岭',795], lotus:[.38,'花与莲叶',1070], cocoon:[.37,'织茧',262],
        }[renderer];
        // 不能只查圆片的中心。竖屏页宽变窄时，固定高度的滑杆容易盖住最上面一根细丝。
        const checkCreeper = async () => {
          if (renderer !== 'creeper') return;
          const sheet = await art.first().boundingBox(), hud = await bar.boundingBox();
          const top = await art.first().evaluate(c => {
            const w = Math.round(.2*c.width);
            const { data } = c.getContext('2d').getImageData(Math.round(.64*c.width),0,w,w);
            const i = data.findIndex((r,j) => j%4===0 && r>145 && r-data[j+1]>55 && r-data[j+2]>80);
            return Math.floor(i/(4*w))/c.width;
          });
          assert.ok(top>0 && sheet.y+sheet.width*top>hud.y+hud.height, '滑杆下应当看清最上面的红色细丝和圆片');
        };
        const inspectWide = async (name, y) => {
          const held = await distance();
          await page.setViewportSize(wide);
          await page.waitForTimeout(850);
          const rect = await art.first().boundingBox();
          const point = rect.y + rect.width*y/1000;
          assert.ok(point > 65 && point < wide.height, title + '横屏观察' + name + '，纵坐标 ' + point);
          await checkCreeper();
          await shot(title + '-横屏' + name);
          await page.setViewportSize(tall);
          await page.waitForTimeout(750);
          assert.equal(await distance(), held);
        };
        const slideBack = async (fraction, name, fromLeft = false) => {
          const b = await range.boundingBox();
          await slide(b.x + (fromLeft ? 12 : b.width - 12), b.x + 12 + (b.width - 24)*fraction, b.y + b.height/2);
          assert.ok(Math.abs(await distance()/1000 - fraction) < .035, title + '手动回看' + name);
        };
        const fixed = await ink.first().evaluate(sample);
        // 靠近右端的小拱刚开始过水。从左端拉过去，避免窄屏把短拖识别成点按。
        if (at > .8) await drag(0);
        await slideBack(at, action, at > .8);
        await checkCreeper();
        await shot(title + '-手动' + action);
        await inspectWide(action, focus);
        if (renderer === 'emerald') {
          // “静静地交叉”应真停住。到下一节，即使朗读仍暂停，同一处叶子也会随风摆动。
          const near = await distance()/1000;
          assert.ok(near >= scene.design.art.still && near <= scene.design.art.gust);
          const quiet = await art.first().evaluate(sample);
          await page.waitForTimeout(340);
          assert.deepEqual(await art.first().evaluate(sample), quiet, '起风前连水纹也要静下来');
          await drag(1000);
          const wind = await art.first().evaluate(sample);
          await page.waitForTimeout(370);
          assert.notEqual((await art.first().evaluate(sample)).green, wind.green, '起风后树叶应当继续动');
          await slideBack(at, action);
        }
        if (renderer === 'kingfisher') {
          for (const [fraction, name] of [[.31,'冲入水中'],[.49,'只见水纹'],[.81,'站在船头'],[.94,'吞鱼']]) {
            await drag(fraction > .5 ? 0 : 1000);
            await slideBack(fraction, name, fraction > .5);
            await shot(title + '-手动' + name);
          }
          assert.deepEqual(await page.evaluate(() => window.singleSounds), [], '来回慢看不补入水声');
          // 吞鱼离右端不足一次触摸的最小拖动距离，先回到船头再拉满。
          await drag(0);
        }
        if (thirdWave || thirdSpring || fourth || fifthAutumn || upper) {
          // 无风的洞庭比海浪轻。逐路比对讲稿设定，包含该安静的声源。
          const mix = async () => {
            const { sound, art } = scene.design, layers = [sound.far,sound.near];
            if (sound.second) layers.push(sound.second.far,sound.second.near);
            if (sound.woods) layers.push(sound.woods.wind,sound.woods.birds,sound.woods.insects,sound.woods.frogs);
            const cue = renderer === 'concert' ? (art.water[0]+art.water[1])/2 :
              renderer === 'geese' ? art.quiet[0]-.5 : 0;
            const pos = await distance()/1000;
            const levels = layers.map(track=>landscapeGain(pos,track,cue)*sound.gain);
            // 风过之后有第二次沉寂。卷末积雪融尽时只留极远的水滴声。
            if (renderer === 'gust' && pos === 1) assert.ok(levels.every(v=>Math.abs(v)<.001));
            else if (renderer === 'gust' && pos === 0) assert.ok(levels[0]>.01 && levels[0]<.02 && !levels[1]);
            else if (renderer === 'wonders' && pos === 1) assert.ok(levels[3]>0 && levels.every(v=>v<.005));
            else if (renderer === 'firstsnow' && pos > .34 && pos < .42)
              assert.ok(levels[0] > .01 && levels[0] < .02 && Math.abs(levels[1])<.001, '雪夜的寒风已停');
            else if (renderer === 'speed' && pos===1)
              assert.ok(levels.every(v=>v>.014 && v<.02), '空中只剩两层很轻的风声');
            else if (renderer === 'sewing' && (pos<.02 || pos>.98))
              assert.ok(levels[0]<.01 && Math.abs(levels[1])<.001, '走出厂房时不再听见近机');
            else if (task) {
              assert.ok(levels.every(v=>v>=0 && v<=1));
              // 取景点受滑杆像素和屏向影响，退到星际后整个区间都应无风、无水声。
              if (task.quiet && pos>=task.quiet[0] && pos<=task.quiet[1])
                assert.ok(levels.every(v=>v<.0001),title+'应保持安静 '+pos);
              else assert.ok(levels.some(v=>v>.001),title+'声音与观察距离相符 '+pos);
            } else assert.ok(levels.some(v=>v>.02));
            await page.waitForFunction(v => v.every((goal,i) =>
              Math.abs([...window.loops][i].level.value-goal)<.006), levels);
          };
          await mix();
          if (thirdSpring || fourth || fifthAutumn || upper) {
            await drag(0);
            await mix();
            await drag(1000);
            await mix();
            if (renderer === 'deepsea') assert.ok(await page.evaluate(() => [...window.loops][3].level.value < .006));
            await drag(0);
          }
          if (renderer === 'concert') {
            await drag(0);
            await mix();
            await drag(1000);
            await mix();
            await page.waitForFunction(() => [...window.loops].slice(4).every(s => s.level.value < .004));
            await drag(0);
          }
        }
        if (renderer === 'nest') {
          await drag(0);
          await inspectWide('渡船',1281);
        }
        if (renderer === 'crayons') {
          await drag(1000);
          await slideBack(.77, '太阳');
          await inspectWide('太阳',688);
        }
        assert.deepEqual(await ink.first().evaluate(sample), fixed);
        await loops(tracks);
        await drag(1000);
      }
      if (renderer === 'storm') {
        const heard = index => page.waitForFunction(i => [...window.loops][i]?.level.value > .12, index);
        await heard(3);
        const b = await range.boundingBox();
        await slide(b.x + b.width - 12, b.x + b.width / 2, b.y + b.height / 2);
        assert.ok(Math.abs(await distance() - 500) < 50, '停在雨中');
        await heard(1);
        await drag(0);
        await page.waitForFunction(() => [...window.loops].slice(1).every(s => s.level.value < .01));
      }
      if (renderer === 'cocoon') {
        // 茧里是等待的一段，叶片与风声都要变轻。出来后仍能回到原来的朗读位置。
        await page.waitForFunction(() => [...window.loops][1].level.value > .1);
        const b = await range.boundingBox();
        await slide(b.x + b.width - 12, b.x + b.width / 2, b.y + b.height / 2);
        assert.ok(Math.abs(await distance() - 500) < 50, '停在茧中');
        await page.waitForFunction(() => [...window.loops].every(s => s.level.value < .021));
        await shot(title + '-手动等候');
        await drag(0);
        await page.waitForFunction(() => [...window.loops][0].level.value > .1);
      }
      assert.equal(await page.evaluate(() => window.bookReading.currentTime), paused);
      await follow.tap();
      await page.waitForFunction(d => Math.abs(Number(document.querySelector('#landscape-distance').value)/1000-d)<.02, target);
      await loops(tracks);
      if (renderer === 'distantgrass') {
        // 署名到第一句之间可能先转屏再接着读。这时还没收到新的高亮，不该把上一句留在窗外。
        await page.setViewportSize(wide);
        await page.waitForTimeout(730);
        const lit = await stage.locator('.bk-say g[data-say]:not(.bk-gone)').first().boundingBox();
        assert.ok(lit && lit.y > 45 && lit.y + lit.height < wide.height, title+'暂停转屏仍应看见停下的那句 '+JSON.stringify(lit));
        assert.equal(await page.evaluate(() => window.bookReading.currentTime), paused);
        await shot(title + '-暂停转屏');
        await page.setViewportSize(tall);
        await page.waitForTimeout(730);
      }
      // 手指落到滑杆上会收起气泡，重新从老师签调出快慢选项。
      if (!await play.isVisible()) await hold.tap();
      await page.locator('#st-reader[data-content="paused"] #reader-animation').waitFor();
      await page.waitForFunction(() => performance.now() >= document.querySelector('#st-reader').blockedUntil);
    }
    // 冬天只有几句，半速留出在续页拖到两端的时间。换篇再从气泡切回常速。
    const rate = task ? task.rate : chapters ? { dongting:.5, westlake:.75, avenue:1, palette:1.25, geese:.75, reef:1.25, birch:.5, concert:1,
      tide:.75, xilin:.5, creeper:1, yihe:1.25,
      pinebrook:.5, egret:.75, osmanthus:1, peanut:1.25, tunnel:1, speed:1.25, solar:.75, sewing:.5,
      earlygrass:.5, firstsnow:1.25, finch:.75, pyramid:1,
      porter:1.25, butterfly:.5, afterrain:.75, goose:1, farm:1.25, springwater:.75, emerald:1, frostbirch:.5,
      cave:.75, skylight:1, sunrise:.5, amber:1.25,
      stargaze:.75, egrets:.5, echo:1, burrow:1.25, pangu:.75, jingwei:.5, sparrow:1, rampart:1.25,
      sanqu:.75, swallows:1, millpond:1.25, prawns:.75, whisker:1, soap:.5, gust:1.25, wonders:1,
      zhaozhou:1, lotuspond:.75, deepsea:1.25, sunset:.5,
      meadow:1.25, kingfisher:.75, tianmen:.5, cricket:1,
      storm:.5, starfruit:1.25, ford:.75, marsh:1, kite:.5, sprouts:.75, trail:1.25,
      crayons:1, nest:1.25, orioles:.5, lotus:.75, cocoon:1 }[renderer] : altitude && !garden ? (n === 28 ? .5 : 1) : null;
    if (rate) await page.locator('#reader-speeds [data-r="' + rate + '"]').tap();
    await play.tap();
    await page.waitForFunction(t => !window.bookReading.paused && window.bookReading.currentTime > t, paused);
    if (rate) assert.equal(await page.evaluate(() => window.bookReading.playbackRate), rate);
    // 转横屏时仍在播放会错过“绿漆的柱子”。验完恢复和倍速先定住音频，再按原顺序前进。
    if (fourth || fifthAutumn || upper) await page.evaluate(() => window.bookReading.pause());
    // 把音频定在这一句的中间。高亮、镜头和滚页仍由孩子页驱动，等它们都跟上再取帧。
    const cueFrame = async (k, s, name, ms) => {
      const row = times[unit === undefined ? k : 0];
      const at = ms ?? (row[s] + (row[s+1] ?? times[k+1]?.[0] ?? end)) / 2;
      await page.evaluate(ms => {
        window.bookReading.pause();
        window.bookReading.currentTime = ms / 1000;
      }, at);
      await stage.locator('.bk-say g[data-say^="' + k + '.' + s + '."]:not(.bk-gone)').first().waitFor();
      const depth = landscapeDepth(landscapeTime(times, 0, end, at, clock, garden), clock);
      await page.waitForFunction(d => Math.abs(Number(document.querySelector('#landscape-distance').value) / 1000 - d) < .02, depth);
      await page.waitForTimeout(650);
      await loops(tracks);
      if (renderer === 'springwater' && name === '燕影') {
        // 横屏时水面已交给生字栏下方，句中要同时看到燕子和水中较浅的倒影。
        const counts = await art.first().evaluate(c => {
          const k = c.width/1000, ctx = c.getContext('2d');
          const dark = (y,limit) => {
            const data = ctx.getImageData(761*k,y*k,237*k,56*k).data;
            let n = 0;
            for (let i=0; i<data.length; i+=4)
              if (data[i] < limit && data[i+1] < limit+18 && data[i+2] < limit+47) n++;
            return n;
          };
          return [dark(1220,70),dark(1284,122)];
        });
        assert.ok(counts.every(n => n > 80), '读到燕子时，水线两边应当都有轮廓 '+counts);
      }
      if (renderer === 'cave' && name === '回程') {
        // 灯留在身后，出洞照片还没铺满。孔隙和倒影应已亮起，末页的留白不能只剩一团黑。
        const lit = await art.nth(2).evaluate(c => {
          const k = c.width/1000;
          const p = c.getContext('2d').getImageData(800*k,496*k,110*k,70*k).data;
          let n = 0;
          for (let i=1; i<p.length; i+=4) if (p[i]>118) n++;
          return n/(p.length/4);
        });
        assert.ok(lit>.04,'仰卧出洞时应该看见孔隙外面的光');
      }
      if (name === '彩云') {
        // 秋千随自然时间摆动。两端最高处各取一小块，等红裙摆进入其中一块再截，避开垂直下落的一刻。
        const canvas = await art.nth(1).elementHandle();
        await (await canvas.ownerFrame()).waitForFunction(c => [712, 915].some(x => {
          const u = c.width / 1000;
          const p = c.getContext('2d').getImageData(x*u, 285*u, 22*u, 37*u).data;
          let red = 0;
          for (let i = 0; i < p.length; i += 4) if (p[i] > p[i+1]+90 && p[i+1] < 100) red++;
          return red > p.length / 4 * .11;
        }), canvas, { timeout:4000 });
      }
      await shot(title + '-' + name);
    };
    if (rainbow) {
      assert.deepEqual(times.map(t => t.length), [1, 2, 8, 7, 8]);
      await cueFrame(2, 5, '洒水');
      await cueFrame(3, 2, '镜子');
      await cueFrame(3, 5, '照月亮');
      await page.evaluate(() => window.bookReading.play());
    }
    if (explore) {
      // 同一题的 43 截录音跨两页，进到草原和城市仍是同一题，音轨不重起。
      if (renderer === 'hometown') {
        assert.equal(times[0].length, 43);
        for (const [i, name] of [[7,'海边'],[14,'山里'],[25,'平原'],[32,'草原'],[39,'城市']])
          await cueFrame(unit, i, name);
      } else if (renderer === 'nines') {
        for (const [i,name] of [[2,'结冰'],[4,'看柳'],[5,'开河'],[6,'雁来']]) await cueFrame(unit,i,name);
      } else if (renderer === 'hillside') {
        await cueFrame(3, 2, '山果');
        await cueFrame(4, 7, '山雀');
        await cueFrame(5, 2, '杜鹃');
        const cross = turns?.find(t => t.k === 5 && t.s === 3 && t.n === n + 1);
        if (expected.has(title)) assert.ok(cross, '原录音应在句中翻页');
        if (cross) {
          await cueFrame(5, 3, '翻页前', cross.at - 400);
          await cueFrame(5, 3, '翻页后', cross.at + 400);
        }
      } else {
        for (const [k,name] of [[1,'港湾'],[2,'田园'],[3,'石桥'],[4,'队伍']]) await cueFrame(k,2,name);
      }
      await page.evaluate(() => window.bookReading.play());
    }
    if (courtyard) {
      assert.equal(times[0].length, 29);
      const [from,to] = scene.design.sound.crow.clip;
      const crow = async (s, count) => {
        await cueFrame(unit, s, '闻鸡前' + count, times[0][s]+30);
        await page.evaluate(() => window.bookReading.play());
        await page.waitForFunction(t => window.bookReading.currentTime * 1000 > t,
          times[0][s]*.41 + times[0][s+1]*.59);
        assert.equal(await page.evaluate(([a,b]) => window.singleSounds.filter(([x,d]) =>
          x === a && Math.abs(b-a-d) < .001).length, [from,to]), count);
        await shot(title + '-鸡叫' + count);
      };
      await cueFrame(unit, 4, '夜里');
      await crow(10,1);
      await cueFrame(unit, 14, '练剑');
      // 寒冬和酷暑在同一截录音，按这一截的实际长度取两帧。
      const [a, b] = times[0].slice(18, 20);
      await cueFrame(unit, 18, '随读寒冬', a + (b - a) * .25);
      const winter = await distance();
      await cueFrame(unit, 18, '随读酷暑', a + (b - a) * .8);
      assert.ok(await distance() > winter, '读到酷暑时应从寒冬向右滑');
      await cueFrame(unit, 19, '风雨');
      await crow(20,2);
      await cueFrame(unit, 21, '起身练武');
      await cueFrame(unit, 22, '入秋', times[0][22]+50);
      await page.evaluate(() => window.bookReading.play());
    } else if (!explore && !bloom && !chapters) {
      await seek(turn);
      await loops(tracks);
      await shot(title + (garden ? '-转折' : '-跨页'));
    }
    if (rainbow) {
      await cueFrame(4, 3, '荡秋千');
      await cueFrame(4, 5, '彩云');
      await page.evaluate(() => window.bookReading.play());
    }
    const compareSecond = async () => {
      const second = art.nth(1), b = await second.boundingBox();
      assert.ok(b.y < tall.height && b.y + b.height > 0, '读到下一页应当看见第二幅画');
      // 荷花的续页只有格子下方是动景。先把实际画面滚进视口，浏览器才会绘制裁框内的叶子。
      if (renderer === 'lotuspond') {
        await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY:b.y });
        await page.waitForTimeout(550);
        const pond = await second.boundingBox();
        assert.ok(pond.y + pond.width * 1.28 < tall.height, '应能看到小练笔下方的花');
      }
      // 随读可能刚好将滑杆推到左端，先拉开一段，确保触屏收到有效的拖动。
      if (await distance() < 150) await drag(1000);
      await drag(0);
      const letters = await ink.nth(1).evaluate(sample);
      assert.ok(letters.alpha);
      const low = await second.evaluate(sample);
      await shot(title + '-次页' + sides[0]);
      await drag(1000);
      assert.notEqual((await second.evaluate(sample)).green, low.green);
      assert.deepEqual(await ink.nth(1).evaluate(sample), letters);
      await shot(title + '-次页' + sides[1]);
      if (renderer === 'lotuspond') {
        await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY:(await second.boundingBox()).y - b.y });
        await page.waitForTimeout(480);
      }
      await follow.tap();
    };
    if (chapters) {
      const sentence = async (i, label) => {
        for (let k = 0; k < times.length; k++) {
          if (i < times[k].length) {
            // “忽见”等动作落在句末。既要看见正在读的字，也要赶上物体真正显露的那一刻。
            const phase = task?.when?.[label] ?? .5;
            const from = times[k][i], to = times[k][i+1] ?? times[k+1]?.[0] ?? end;
            return cueFrame(k, i, label, from + phase * (to - from));
          }
          i -= times[k].length;
        }
        assert.fail(label);
      };
      const seam = async (k,s,sheet) => {
        const cross = turns?.find(v => v.k === k && v.s === s && v.n === sheet);
        if (fourth || fifthAutumn || upper || expected.has(title)) assert.ok(cross, title + '应在句中翻页');
        if (!cross) return;
        for (const [delta,n] of [[-180,sheet-1],[180,sheet]]) {
          await cueFrame(k,s,sheet+(delta<0?'翻页前':'翻页后'),cross.at+delta);
          await stage.locator('.bk-say g[data-say="' + [k,s,n].join('.') + '"]:not(.bk-gone)').first().waitFor();
        }
      };
      if (observe) {
        const stops = {
          pinebrook:[[2,'雨后空山'],[4,'月照松间'],[5,'石上清泉'],[6,'竹喧归来'],[7,'莲动渔舟'],[9,'自可留']],
          egret:[[12,'蓑毛'],[20,'清水田'],[22,'镜匣'],[24,'立在树顶'],[26,'悠然'],[7,4,102],[30,'黄昏低飞'],[35,'不会唱歌'],[40,'韵在骨子里']],
          osmanthus:[[15,'树叶'],[18,'细找小花'],[37,'花熟'],[59,'抱树'],[60,'摇枝'],[62,'花落'],[65,'满头满身'],
            [5,20,8],[67,'好香的雨'],[71,'铁盒'],[72,'花茶'],[87,'家乡的花'],[90,'又想起']],
          peanut:[[19,'茅亭'],[39,'埋在地里'],[43,'挂在枝头'],[45,'矮矮的秧'],[10,10,11],[47,'仍看不出'],[48,'挖起来'],[49,'看见花生'],[57,'有用的人']],
          tunnel:[[13,'平原'],[35,'弯腰'],[37,'上面种庄稼'],[40,'洞中支撑'],[51,'灯火'],[4,22,20],[54,'漏进日光'],
            [60,'老太太'],[61,'地下纺线'],[66,'还原油画'],[6,16,21],[121,'人民的智慧'],[125,'地上生产']],
          speed:[[8,'同一起点'],[10,'两段路程'],[11,'同样长的时间'],[13,'游隼下冲'],[18,'喷气机'],[5,4,28],[22,'空中'],[54,'光速']],
          solar:[[22,'体积'],[28,'日面'],[59,'岸石'],[61,'吸热'],[62,'水蒸气'],[65,'小水滴'],[67,'聚成云'],[69,'落回水面'],[77,'空气流动'],[94,'日光']],
          sewing:[[18,'屋梁'],[24,'排灯'],[39,'走过机台'],[43,'灯下'],[45,'喊妈'],[47,'我的母亲'],[49,'转身'],[52,'母亲的眼睛'],
            [67,'纸卷'],[68,'数钱'],[82,'塞在手里'],[87,'坐下'],[88,'弯背'],[89,'俯头'],[90,'重回机板'],[109,'第一本长篇小说']],
          earlygrass:[[2,'街雨'],[3,'遥看近却无'],[4,'春好'],[5,'烟柳']],
          firstsnow:[[10,'寒风'],[13,'风停'],[14,'大雪'],[22,'夜静'],[24,'枯枝'],[29,'日出'],[40,'银条'],[43,'松枝'],
            [47,'雪末'],[49,'雪后彩虹'],[51,'踩雪'],[67,'麦田']],
          finch:[[13,'垂蔓下'],[24,'尖细的叫声'],[31,'小脑袋'],[41,'还没生白点'],[46,'屋里飞'],[60,'桌角'],
            [65,'喝茶'],[68,'依旧写'],[77,'啄笔尖'],[86,'归笼'],[90,'落肩'],[91,'停笔'],[96,'睡着'],[103,'笔尖一动']],
          pyramid:[[2,'侧影'],[11,'原图尺寸'],[13,'五十层'],[14,'整座塔基'],[23,'一种说法'],[30,'塔身']],
          porter:[[6,'扁担'],[11,'换肩'],[18,'斜行'],[25,'路程'],[29,'快走'],[2,3,120],[35,'转弯'],[41,'相遇'],
            [53,'停下'],[58,'再起步'],[63,'松下'],[66,'红背心'],[4,1,121],[90,'一直走'],[104,'起身'],[108,'画中人']],
          butterfly:[[2,'篱笆'],[3,'新绿'],[4,'急走'],[5,'无处寻']],
          afterrain:[[4,'泥路'],[6,'新草'],[8,'抬起头'],[11,'绽透'],[12,'水珠'],[14,'翅纹展开'],[15,'一开一收'],[20,'新泥'],[21,'涉溪'],[24,'云的脚迹']],
          goose:[[5,'伸颈'],[17,'鸭步'],[21,'鹅叫'],[27,'方步'],[35,'吃饭'],[44,'水盆'],[52,'吃泥草'],[68,'狗来'],[74,'回头'],
            [75,'再叫'],[79,'偷吃'],[6,25,61],[87,'空罐叫'],[96,'挪盆'],[102,'泥草依旧']],
          farm:[[8,'青红瓜'],[21,'开花'],[31,'屋后'],[36,'竹笋'],[42,'觅食'],[44,'雄鸡'],[49,'鸭子扎水'],[55,'搬桌'],[59,'归鸟'],[66,'瓜架月色'],[75,'纺织娘'],[82,'四季']],
          springwater:[[6,'蓝天'],[12,'花瓣'],[15,'回旋'],[22,'碰石'],[25,'明镜'],[26,'燕影'],[28,'柳枝'],[32,'捧水'],[37,'沉醉']],
          emerald:[[4,'墨绿'],[9,'粉绿'],[13,'绿雨'],[14,'绿水'],[15,'阳光'],[19,'交叉'],[20,'指挥'],[22,'起伏']],
          frostbirch:[[2,'窗前'],[4,'雪花'],[8,'流苏'],[9,'玉立'],[10,'金晖'],[11,'朝霞'],[12,'光华']],
          cave:[[6,'盘山'],[22,'宽溪'],[25,'急溪'],[33,'洞口'],[38,'石顶'],[5,4,72],[52,'绳子'],[58,'仰卧'],
            [63,'行了'],[64,'开船'],[66,'孔隙'],[68,'贴额'],[73,'漆黑'],[76,'一点灯光'],[6,8,73],
            [83,'双龙'],[101,'泉声'],[105,'回程'],[106,'出洞']],
          skylight:[[7,'关窗'],[22,'雨脚'],[23,'电光'],[26,'远处雷声'],[29,'扫荡'],[38,'一粒星'],[42,'云彩'],[44,'掠影'],[55,'想象']],
          sunrise:[[7,'浅蓝'],[11,'红霞'],[16,'小半边脸'],[19,'上升'],[22,'跃出'],[26,'亮光'],[31,'穿云'],[37,'厚云'],[42,'金边'],[45,'紫红']],
          amber:[[8,'飞舞'],[17,'红眼睛'],[24,'爬下'],[31,'滴落'],[33,'两只虫'],[37,'挣扎'],[41,'松脂球'],
            [52,'海水漫上'],[61,'埋藏'],[63,'化石'],[68,'踩到'],[81,'蜘蛛'],[87,'黑圈']],
          stargaze:[[4,'庭院纳凉'],[11,'开门'],[14,'菜畦'],[24,'海上'],[29,'船在动'],[33,'萤火'],[43,'睡着']],
          egrets:[[3,'鸟背'],[4,'翻翅'],[5,'斜阳落江'],[7,'苇花红']],
          echo:[[2,'灯光'],[5,'夜航'],[14,'避开电线'],[26,'铃铛没响'],[33,'第二次'],[34,'第三次'],[43,'发出'],[47,'反射'],[48,'回到耳边'],[8,1,26],[54,'天线'],[56,'荧光屏']],
          burrow:[[10,'选址'],[32,'弯道'],[37,'草门'],[5,10,45],[45,'平台'],[47,'洞壁'],[59,'前足'],[60,'大颚'],[63,'后足'],[70,'触须'],[9,6,46],[85,'抛出泥土']],
          pangu:[[4,'混沌'],[13,'裂开'],[15,'透光'],[17,'举斧'],[19,'劈开'],[22,'上升'],[25,'下降'],[35,'撑住天地'],[45,'倒下'],[49,'雷鸣'],[5,3,54],[52,'月亮'],[55,'江河'],[57,'雨露']],
          jingwei:[[5,'化鸟'],[6,'衔木'],[7,'衔石入海']],
          sparrow:[[6,'放慢'],[12,'嫩黄'],[17,'嗅了嗅'],[20,'突然'],[4,5,68],[21,'俯身飞下'],[23,'护住'],[28,'发抖'],[36,'愣住'],[39,'退开']],
          rampart:[[2,'长龙'],[9,'方砖'],[12,'礌石孔'],[14,'瞭望口'],[17,'敌楼'],[22,'踏砖'],[25,'条石'],[3,14,80],[38,'回望长城']],
          tide:[[10,'江平'],[24,'远雷'],[30,'仍静'],[34,'初见白线'],[37,'拉长'],[40,'水墙'],[45,'奔来'],[48,'潮头过'],[53,'平息']],
          xilin:[[2,'横侧'],[3,'登高'],[4,'不识'],[5,'入山中']],
          creeper:[[5,'嫩红'],[7,'嫩绿'],[18,'叶浪'],[28,'六七根'],[33,'触墙'],[4,1,42],[35,'巴住'],[37,'弯曲'],[39,'紧贴'],[44,'萎了'],[47,'灰脚']],
          yihe:[[5,'绿柱'],[11,'梁画'],[18,'左侧湖风'],[23,'仰望山阁'],[29,'向下望'],[4,2,83],[35,'碧玉'],[37,'画舫'],[42,'湖边'],[52,'十七桥洞'],[55,'石狮'],[58,'各不相同']],
          sanqu:[[2,'梅黄'],[3,'溪尽'],[4,'入阴'],[5,'黄鹂']],
          swallows:[[3,'尾羽'],[17,'春光'],[22,'斜飞'],[23,'燕鸣'],[26,'横掠'],[28,'沾水'],[29,'圆晕'],[32,'木杆'],[35,'停歇']],
          millpond:[[8,'木筏'],[29,'小划子'],[31,'浮叶'],[40,'流动'],[47,'清水'],[56,'变浅'],[57,'淤塞'],[58,'芦苇'],[59,'干枯']],
          prawns:[[7,'光斑'],[19,'透明'],[25,'青背'],[3,8,44],[35,'胡须'],[38,'搏斗'],[40,'跳出水面'],[50,'圆卵'],[55,'叶下']],
          whisker:[[11,'果酱'],[20,'长胡子'],[25,'短线'],[31,'剪风筝线'],[35,'鸟太太'],[37,'剪晾绳'],[38,'晾绳'],[47,'眼镜店门'],[57,'系眼镜'],[59,'接住眼镜']],
          soap:[[16,'吹圆'],[17,'轻提'],[20,'扇风'],[21,'扇高'],[24,'浮光'],[27,'分泡'],[30,'扇急'],[32,'拉长'],[37,'屏息'],[39,'破裂'],[45,'梦中'],[57,'天河'],[59,'越山'],[61,'花篮']],
          gust:[[8,'闷热'],[16,'第一次沉寂'],[26,'闪电'],[29,'微风'],[33,'尘土'],[36,'大风'],[39,'鸡羽'],[41,'再次沉寂'],[43,'雷声']],
          wonders:[[5,'日出'],[17,'落雨'],[21,'映照'],[25,'余晖'],[28,'群星'],[32,'萌芽'],[37,'果实'],[41,'浓阴'],[46,'秋蝶'],[50,'落叶'],[52,'冰柱'],[55,'融雪']],
          zhaozhou:[[13,'大拱'],[15,'四个小拱'],[17,'平水'],[18,'水涨'],[19,'分洪'],[22,'冲击力'],[30,'缠绕'],[33,'抵爪'],[35,'戏珠']],
          lotuspond:[[6,'荷叶'],[9,'半开'],[11,'莲蓬'],[12,'花苞'],[22,'花间'],[26,'翩翩起舞'],[4,5,12],
            [29,'一池花'],[31,'风停'],[33,'蜻蜓'],[35,'小鱼'],[39,'回到岸边']],
          deepsea:[[3,'波涛'],[8,'下潜'],[11,'发光鱼'],[15,'静听'],[19,'听音器'],[27,'海参'],[31,'梭形鱼'],
            [33,'喷水'],[34,'反推力'],[36,'船底贝类'],[41,'海藻'],[47,'矿藏']],
          sunset:[[4,'小狗染红'],[13,'从西到东'],[18,'金灿灿'],[19,'半紫半黄'],[31,'跪马'],[36,'伸腿'],
            [38,'马尾'],[44,'跟着小狗'],[46,'小狗消失'],[52,'狮子'],[58,'恍惚'],[64,'云散']],
          dongting:[[2,'湖月相和'],[3,'无风'],[4,'遥望'],[5,'君山']],
          westlake:[[2,'晴光'],[3,'雨中远山'],[4,'比西子'],[5,'总相宜']],
          avenue:[[6,'天晴'],[9,'水洼映天'],[14,'落叶'],[15,'贴住'],[21,'尽头'],[24,'小巴掌'],[34,'雨靴'],[39,'慢慢走'],[43,'又见水泥道']],
          palette:[[12,'银杏扇'],[16,'红枫'],[21,'金色海洋'],[24,'橘子和柿子'],[28,'菊花'],[30,'点头'],[36,'气味'],[45,'准备过冬'],[52,'准备好了']],
          geese:[[4,'抖动'],[5,'道别'],[10,'蟋蟀'],[11,'大雁'],[14,'谷穗'],[17,'音乐厅'],[26,'从远方来'],[28,'渐静']],
          reef:[[5,'海岸'],[11,'色带'],[18,'深沟'],[20,'再看海面'],[22,'珊瑚'],[25,'海参'],[28,'龙虾'],[32,'条纹'],[35,'扇鳍'],[38,'鼓起'],[42,'一半是鱼'],[45,'远鸟']],
          birch:[[8,'抽枝'],[15,'喝水'],[19,'密林'],[24,'雾中'],[27,'阳光'],[35,'白桦变黄'],[38,'飞舞'],[45,'下雪'],[49,'积雪'],[55,'林间']],
          concert:[[13,'微风'],[18,'狂风'],[26,'雨打叶'],[36,'溪流'],[38,'河流'],[41,'海浪'],[46,'鸟声'],[48,'虫声'],[50,'蛙声']],
          meadow:[[13,'一吹'],[16,'再吹'],[22,'早上草绿'],[25,'中午金色'],[27,'傍晚又绿'],[31,'看合拢'],[3,13,68],[34,'张开'],[35,'合上'],[38,'草地金色'],[41,'包住']],
          kingfisher:[[5,'雨打船篷'],[10,'雨停见鸟'],[19,'静候'],[20,'俯冲'],[21,'不见了'],[24,'飞起'],[25,'长嘴衔鱼'],[26,'落脚'],[27,'吞下']],
          tianmen:[[2,'中断'],[3,'至此回'],[4,'青山相对出'],[5,'日边来']],
          cricket:[[16,'藏进草堆'],[26,'牛吃草'],[29,'卷进嘴'],[11,5,55],[46,'躲过牙齿'],[50,'随草进肚'],[52,'青头说话'],[70,'随草移动'],[71,'第二间'],[72,'回到嘴里'],[74,'又见光亮'],[79,'蹭牛鼻子'],[80,'喷嚏'],[83,'朋友重逢']],
          kite:[[2,'二月天'],[3,'拂堤'],[4,'散学'],[5,'东风']],
          sprouts:[[12,'小草'],[14,'野花'],[16,'嫩芽'],[18,'小溪'],[29,'桃花']],
          trail:[[10,'开包裹'],[16,'漏在路上'],[24,'春天来了'],[28,'花路'],[41,'五颜六色'],[51,'蹦跳']],
          crayons:[[10,'草绿'],[12,'花红'],[15,'天蓝'],[17,'雪松'],[21,'太阳'],[28,'溪水']],
          nest:[[7,'仰望'],[17,'雏鸟'],[5,3,54],[31,'阿姨教'],[40,'弟弟学'],[43,'日出'],[55,'回答']],
          orioles:[[2,'黄鹂'],[3,'白鹭'],[4,'雪岭'],[5,'江船']],
          lotus:[[2,'西湖'],[3,'风光'],[4,'莲叶'],[5,'映日']],
          cocoon:[[14,'挪动'],[16,'两片叶'],[3,4,100],[28,'抽丝'],[35,'等候'],[41,'破茧'],[43,'翅纹'],[47,'飞远']],
        };
        // 翻过页眉继续随读。横屏只容下半页，桥洞、花间、乌贼和云形也须在当前句旁。
        const wideCues = {
          月照松间:[0,127], 莲动渔舟:[0,702], 清水田:[0,1151], 黄昏低飞:[1,365], 细找小花:[0,232], 好香的雨:[1,329],
          挂在枝头:[0,1136], 看见花生:[1,323], 弯腰:[0,962], 地下纺线:[1,539],
          同样长的时间:[0,1144], 聚成云:[1,478], 落回水面:[1,508],
          母亲的眼睛:[1,461], 数钱:[2,385], 重回机板:[2,1075],
          遥看近却无:[0,421], 枯枝:[0,896], 银条:[0,1015], 雪后彩虹:[1,127],
          小脑袋:[0,1311], 喝茶:[1,75], 停笔:[1,1112], 五十层:[1,312], 整座塔基:[1,334],
          换肩:[0,1244], 红背心:[1,1266], 起身:[2,1220], 急走:[0,1065], 抬起头:[0,745], 翅纹展开:[1,285],
          涉溪:[1,905], 伸颈:[0,316], 狗来:[1,1047], 挪盆:[1,1163], 青红瓜:[0,87], 归鸟:[1,950],
          纺织娘:[1,1114], 回旋:[0,144], 燕影:[0,1282], 交叉:[0,1128], 起伏:[1,203], 流苏:[0,633],
          盘山:[0,153], 绳子:[1,305], 孔隙:[1,421], 双龙:[2,534],
          关窗:[0,187], 一粒星:[1,1260], 小半边脸:[0,204], 穿云:[0,1150], 金边:[1,79],
          红眼睛:[0,192], 松脂球:[1,156], 黑圈:[2,672], 庭院纳凉:[0,166], 鸟背:[0,722], 铃铛没响:[1,157], 天线:[2,220],
          后足:[1,1136], 透光:[0,151], 月亮:[1,129], 衔木:[0,139], 发抖:[1,473], 长龙:[0,164], 条石:[0,1188],
          初见白线:[0,1249], 水墙:[1,215], 登高:[0,1109],
          六七根:[0,1252], 紧贴:[1,474], 灰脚:[1,483], 绿柱:[0,154], 向下望:[0,1086], 十七桥洞:[1,857],
          沾水:[0,1226], 叶下:[1,1110], 接住眼镜:[2,525], 大风:[1,450],
          映照:[0,1194], 余晖:[0,1214], 萌芽:[1,52], 融雪:[1,1227], 扇高:[1,148],
          分洪:[0,1298], 蜻蜓:[0,1063], 反推力:[0,1297], 狮子:[1,1236] };
        // 题名与署名同一镜。先停在发声前，再让音频实际经过触发点，核对解码后播放的那段短音。
        const accents = scene.design.sound.accents ?? [];
        const marks = [times[0][0], ...times.slice(1).flat(), end];
        let heard = 0;
        for (const [i,name,sheet] of task?.stops ?? stops[renderer]) {
          const j = i - (times[0].length - 1);
          // 《乌鸦喝水》前两颗石子在同一截里落下，核对每一次入水的时标和音段。
          while (!sheet && accents[heard] && accents[heard].at >= clock.marks[j] && accents[heard].at < clock.marks[j+1]) {
            const accent = accents[heard];
            const u = (accent.at-clock.marks[j]) / (clock.marks[j+1]-clock.marks[j]);
            const ms = marks[j] + u*(marks[j+1]-marks[j]);
            await page.evaluate(pos => {
              window.bookReading.pause();
              window.bookReading.currentTime = Math.max(0,pos-.28);
            },ms/1000);
            await page.waitForTimeout(380);
            assert.equal(await page.evaluate(() => window.singleSounds.length),heard, title+'跳读不补声');
            await page.evaluate(() => window.bookReading.play());
            await page.waitForFunction(at => window.bookReading.currentTime*1000 > at+65,ms);
            await page.evaluate(() => window.bookReading.pause());
            await page.waitForTimeout(190);
            const [from,to] = accent.clip, shots = await page.evaluate(() => window.singleSounds);
            assert.equal(shots.length,++heard,title+'随读到'+name+'应响一次');
            assert.ok(shots.at(-1)[0] === from && Math.abs(shots.at(-1)[1] - (to-from)) < .001);
          }
          const wideCue = task ? task.wide[name] : (thirdSpring || fourth || fifthAutumn) && wideCues[name];
          if (wideCue) {
            await page.setViewportSize(wide);
            await page.waitForTimeout(670);
          }
          if (sheet) await seam(i,name,sheet);
          // 莲动在前半句，等读到“舟”再看船头是否留在横屏中。
          else if (name === '莲动渔舟') await cueFrame(1,5,name,times[1][5]+.89*(times[1][6]-times[1][5]));
          // 在入水之前停一次，再正常读到“不见了”，避免回拨已经读过的这一句。
          else if (name === '俯冲') await cueFrame(4,1,name,times[4][1]+.285*(times[4][2]-times[4][1]));
          // 半句时还在说“窝里已经”，读到“小喜鹊”再看探头。
          else if (name === '雏鸟') await cueFrame(3,3,name,times[3][3]+(times[4][0]-times[3][3])*.88);
          else await sentence(i,name);
          if (wideCue) {
            const [index, y] = wideCue, bounds = await art.nth(index).boundingBox();
            // 短声所在句会在随读平移途中转横屏。旧帧若把纸缩回竖屏宽，即使句子露出也算失败。
            if (task) assert.ok(Math.abs(bounds.width-wide.width)<2,
              title+'横屏后的页宽应保持在 '+wide.width+'，实际 '+bounds.width+'，'+name);
            const visible = bounds.y + bounds.width * y / 1000;
            assert.ok(visible > 45 && visible < wide.height, title + '横屏随读' + name + '，纵坐标 ' + visible);
            if (springWave || fourth || fifthAutumn || upper) {
              const lit = await stage.locator('.bk-say g[data-say]:not(.bk-gone)').first().boundingBox();
              assert.ok(lit && lit.y > 45 && lit.y + lit.height < wide.height,
                title + '横屏要同时看见画面和高亮的句子 ' + name + ' ' + JSON.stringify(lit));
            }
            await page.setViewportSize(tall);
            await page.waitForTimeout(730);
          }
          if (renderer === 'deepsea' && ['静听','听音器','海参'].includes(name)) {
            await page.waitForFunction(hear => {
              const level = [...window.loops][3].level.value;
              return hear ? level > .11 : level < .007;
            }, name === '听音器');
          }
          // 滚到小练笔下方会触发主动滚页的保护。先核对随读中的蜻蜓和小鱼，再检查页脚。
          if (['绽透','吃泥草','停下','鸭子扎水','起伏','贴额','云彩','紫红','埋藏','睡着','回到耳边','触须','雨露','退开','回望长城','木杆','小划子','搏斗','鸟太太','浮光','鸡羽','果实','抵爪','回到岸边','海藻','伸腿','慢慢走','准备过冬','音乐厅','条纹','白桦变黄','鸟声','花路','雪松','弟弟学','等候','张开','不见了','随草进肚'].includes(name)) await compareSecond();
          if (name === '俯冲') {
            const [from,to] = scene.design.sound.splash.clip;
            await page.evaluate(() => window.bookReading.play());
            await page.waitForFunction(at => window.bookReading.currentTime*1000 >= at, times[4][2]);
            assert.equal(await page.evaluate(([a,b]) => window.singleSounds.filter(([x,d]) =>
              x === a && Math.abs(b-a-d) < .001).length, [from,to]), 1, '从船头冲入水中只响一声');
          }
        }
        if (springWave || autumnWave || fourthSpring || fifthAutumn || upper) assert.equal(await page.evaluate(() => window.singleSounds.length),accents.length,title+'短音总数');
        if (renderer==='kingfisher') assert.equal(await page.evaluate(() => window.singleSounds.length), 1);
        if (renderer==='tianmen') assert.match(await art.first().evaluate(c => c.style.clipPath), /^inset\(825px/);
        if (renderer==='avenue') assert.match(await art.last().evaluate(c => c.style.clipPath), /^inset\(740px/);
        if (renderer==='lotuspond') assert.match(await art.last().evaluate(c => c.style.clipPath), /^inset\(1146px/);
        if (renderer === 'millpond') assert.match(await art.last().evaluate(c => c.style.clipPath), /^polygon\(.*816px.*990px/);
        if (renderer==='egrets') assert.match(await art.first().evaluate(c => c.style.clipPath), /^inset\(332px/);
        if (renderer==='echo') assert.match(await art.last().evaluate(c => c.style.clipPath), /^polygon\(.*476px.*1017px/);
        if (renderer==='xilin') assert.match(await art.first().evaluate(c => c.style.clipPath), /^inset\(853px/);
        if (renderer==='yihe') assert.match(await art.last().evaluate(c => c.style.clipPath), /^polygon\(.*904px.*1176px/);
        if (renderer==='sunrise') assert.match(await art.last().evaluate(c => c.style.clipPath), /^polygon\(.*453px.*1176px/);
        if (renderer==='butterfly') assert.match(await art.first().evaluate(c => c.style.clipPath), /^inset\(698px/);
        if (renderer==='afterrain') assert.match(await art.last().evaluate(c => c.style.clipPath), /^polygon\(.*1119px.*1231px/);
        if (renderer==='springwater') assert.match(await art.first().evaluate(c => c.style.clipPath), /^polygon\(.*1081px.*1206px/);
        if (renderer==='earlygrass') assert.match(await art.first().evaluate(c => c.style.clipPath), /^polygon\(.*563px.*1059px/);
        if (renderer==='firstsnow') assert.match(await art.last().evaluate(c => c.style.clipPath), /^polygon\(.*856px.*1242px/);
        if (renderer==='pyramid') assert.match(await art.last().evaluate(c => c.style.clipPath), /^polygon\(.*703px.*1092px/);
        if (task) {
          for (const [idx,t,b] of task.keep ?? []) {
            const mask = await art.nth(idx).evaluate(c=>c.style.clipPath);
            assert.ok(mask.startsWith('polygon(') && mask.includes(t+'px') && mask.includes(b+'px'), title+'留出原纸 '+mask);
          }
        }
        const bottom = task ? task.bottom : { pinebrook:895, egret:582, peanut:572, tunnel:685, solar:645, sewing:314,
          finch:1244, farm:431, goose:489, emerald:357, cave:617, amber:680, stargaze:239, burrow:196, pangu:587, jingwei:468, rampart:302, tide:928, creeper:929, sanqu:550, swallows:523, prawns:1170, whisker:576, gust:489,
          zhaozhou:548, deepsea:457, dongting:693, westlake:532, palette:475, geese:1114, concert:622, cricket:608, kingfisher:503, meadow:434 }[renderer];
        if (bottom) {
          const end = await art.last().evaluate(c => [parseFloat(c.style.height),c.style.clipPath]);
          const clip = end[1].match(/inset\(\S+ \S+ ([-.\d]+)px/);
          assert.ok(clip && Math.abs(end[0]-Number(clip[1])-bottom)<1, title+'生字格应当保留原页 '+end);
        }
      } else if (renderer === 'storm') {
        for (const [i,name] of [[7,'蜘蛛垂下'],[10,'闪电'],[19,'看不清了'],[29,'彩虹'],[31,'坐在网上']])
          await sentence(i,name);
      } else if (renderer === 'starfruit') {
        await sentence(6,'正对果端');
        await sentence(9,'落笔');
        await sentence(13,'同学发笑');
        await sentence(36,'换座位');
        await compareSecond();
        await sentence(44,'五个角');
      } else if (renderer === 'ford') {
        await seam(4,6,67);
        await sentence(34,'老牛眼中');
        await sentence(49,'松鼠眼中');
        await compareSecond();
        await seam(7,16,68);
        await sentence(93,'河岸');
        await sentence(96,'蹚过');
        const clip = await art.last().evaluate(c => c.style.clipPath);
        assert.match(clip,/^inset\(1105px/, '动景不能覆盖写字格');
      } else {
        await sentence(5,'竖牌');
        await sentence(25,'种草');
        await sentence(44,'引水');
        await compareSecond();
        await seam(10,14,97);
        await sentence(68,'花开');
        await sentence(73,'房子');
      }
      await page.evaluate(() => window.bookReading.play());
    } else if (bloom) {
      // 播放中的高亮只往前走。先停在第二页试两端，再到第三页，不用倒拨音频复查。
      const crossSheet = async (k, s) => {
        const cross = turns?.find(t => t.k === k && t.s === s && t.n === n + 1);
        if (expected.has(title)) assert.ok(cross, title + '原录音应在句中翻页');
        if (!cross) return;
        await cueFrame(k,s,'翻页前',cross.at - 300);
        await cueFrame(k,s,'翻页后',cross.at + 300);
      };
      if (renderer === 'blossoms') {
        assert.equal(times[0].length, 13);
        const flowers = ['山茶','迎春','桃花','牡丹','石榴','荷花','茉莉','桂花','菊花','芙蓉','水仙'];
        for (const [i, flower] of flowers.entries()) await cueFrame(unit, i+1, flower);
      } else if (renderer === 'clap') {
        for (const [k, animal] of [[2,'孔雀锦鸡'],[3,'雄鹰'],[4,'雁群'],[5,'猛虎'],[6,'黄鹂百灵'],[7,'熊猫']])
          await cueFrame(k,2,animal);
        await compareSecond();
      } else if (renderer === 'praise') {
        await cueFrame(1,3,'三张板凳');
        await cueFrame(2,4,'称赞板凳');
        await cueFrame(5,2,'送椅子');
        await cueFrame(7,0,'递苹果');
        await cueFrame(8,0,'闻苹果');
        await compareSecond();
        await cueFrame(9,0,'小刺猬也高兴极了');
      } else if (renderer === 'lamplight') {
        await cueFrame(1,3,'亮灯');
        await cueFrame(2,5,'拨灯芯');
        await crossSheet(2,6);
        await cueFrame(2,7,'星星之火');
        await compareSecond();
      } else {
        await cueFrame(3,4,'铺花瓣');
        await cueFrame(3,6,'龙船');
        await crossSheet(4,5);
        await cueFrame(5,3,'泼洒');
        await cueFrame(5,6,'回泼');
        await compareSecond();
        await cueFrame(6,2,'水花');
      }
      await page.evaluate(() => window.bookReading.play());
    } else if (sheets > 1 && !rainbow && renderer !== 'hillside') await compareSecond();
    // 结尾在下一页时仍要看见插画。黄山验日出，井边验最后一次抬升，海岸验猫露面。
    const ending = observe && times[0].length === 2 ? times.flat().at(-1) :
      renderer === 'blossoms' ? times[0].at(-1) :
      garden || batch || first || river || altitude || dive || rainbow || explore || bloom || chapters ? times.flat().at(-2) : n === 47 ? times[5][2] : n === 59 ? times[7][5] : times[9].at(-1);
    await page.evaluate(at => { window.bookReading.currentTime = at / 1000; }, ending);
    await page.waitForFunction(t => window.bookReading.currentTime >= t, ending / 1000 + (n === 59 ? 1.22 : .6));
    await page.waitForTimeout(300);
    await bar.waitFor();
    const last = await art.last().boundingBox();
    assert.ok(last.y + last.height > tall.height * .36 && last.y < tall.height, '跨页后仍要看见插画');
    await shot(title + '-随读');
    if (rainbow || renderer === 'hillside') {
      // 彩云和山花都留到末尾，等收镜结束再手动观察。
      await page.locator('#st-reader[data-content^="done"]').waitFor();
      await page.waitForTimeout((clock.end - clock.marks.at(-1)) * 1000 + 350);
      await hold.tap();
      await loops(tracks);
      await compareSecond();
    }
    if (sheets === 3) {
      await page.locator('#st-reader[data-content^="done"]').waitFor();
      await hold.tap();
      const letters = await ink.last().evaluate(sample);
      if (renderer === 'goose' || renderer === 'farm') {
        // 饭罐和瓜架留在上一页和末段同屏，先验它们。把末页顶上去后，页眉再接手。
        const prev = await art.nth(1).boundingBox(), edge = await art.last().boundingBox();
        assert.ok(prev.y + prev.width * 1.18 > 0 && edge.y > 100, title + '上一幅图要留在末段旁');
        await drag(0);
        const before = await art.nth(1).evaluate(sample);
        await drag(1000);
        assert.notEqual((await art.nth(1).evaluate(sample)).green, before.green);
        assert.deepEqual(await ink.last().evaluate(sample), letters);
        await shot(title + '-末段同屏');
        await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY:edge.y });
        await page.waitForTimeout(620);
      }
      await drag(0);
      const low = await art.last().evaluate(sample);
      await drag(1000);
      assert.notEqual((await art.last().evaluate(sample)).green, low.green);
      assert.deepEqual(await ink.last().evaluate(sample), letters);
      await shot(title + (chapters ? '-末页'+sides[1] : n === 61 ? '-寒冬' : n === 92 ? '-末页白云' : n === 100 ? '-末页椅子' : n === 77 ? '-末页水花' : '-荷叶上'));
    }
    if (garden || renderer === 'counters') {
      await page.locator('#st-reader[data-content^="done"]').waitFor();
      await loops(tracks);
      await page.locator('#reader-animation[aria-pressed="true"]').waitFor();
      await page.waitForFunction(() => performance.now() >= document.querySelector('#st-reader').blockedUntil);
      if (n === 17) {
        // 同一园地的两题共享目录。离开已读完的诗，从老师签打开故事，检查录音和图画都换了。
        await hold.tap();
        const lastPage = stage.locator('canvas.bk-page').first();
        await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY:(await lastPage.boundingBox()).y });
        await off();
        await page.waitForTimeout(550);
        await hold.tap();
        await animation.waitFor();
        assert.equal(await play.textContent(), '从头读');
        const openStory = page.waitForResponse(r => r.url().includes('play=landscape'));
        await animation.tap();
        assert.equal((await (await openStory).json()).page, 19);
        await loops(tracks);
        const readStory = page.waitForResponse(r => r.url().includes('/textbook/read?') && !r.url().includes('audio=1'));
        await play.tap();
        const storyReply = await readStory;
        assert.equal(new URL(storyReply.url()).searchParams.get('unit'), '6');
        if (expected.has('企鹅寄冰')) assert.equal((await storyReply.json()).audio, expected.get('企鹅寄冰'));
        await bar.waitFor();
        await shot('梅花转企鹅寄冰');
      } else {
        await page.locator('#reader-again').tap();
      }
      // WebKit 先重置音轨，再通知朗读器起播并收起「再听一遍」气泡。
      await page.locator('#cv-hold[data-reader="朗读中"][aria-expanded="false"]').waitFor();
      await page.waitForFunction(() => !window.bookReading.paused && window.bookReading.currentTime > .2 && window.bookReading.currentTime < 2);
      if (renderer === 'counters') {
        // 朗读中的高亮只向前走，回看第三节必须从「再听一遍」开始，不能直接倒拨音频。
        await cueFrame(turn, 2, '回看石桥');
      } else {
        await hold.tap();
        await page.locator('#st-reader[data-content="reading"] #reader-animation').waitFor();
        const prev = page.locator('#reader-prev');
        if (courtyard) {
          // 故事与诗中间还有一道普通题。朗读换题后应停掉庭院声，也不能借用诗的动景。
          await prev.tap();
          await off();
          await page.waitForFunction(() => new URL(window.bookReading.src, location.href).searchParams.get('unit') === '5' &&
            !window.bookReading.paused && window.bookReading.currentTime > .2 &&
            performance.now() >= document.querySelector('#st-reader').blockedUntil);
          await stage.locator('.bk-say g[data-say^="5."]:not(.bk-gone)').first().waitFor();
          assert.equal(await animation.isVisible(), false);
        }
        const previous = back && page.waitForResponse(r =>
          r.url().includes('/textbook/read?') && !r.url().includes('audio=1'));
        const loading = back && page.waitForResponse(r => r.url().includes('play=landscape'));
        await prev.tap();
        if (!back) await off();
        if (back) {
          const reply = await previous;
          assert.equal(new URL(reply.url()).searchParams.get('unit'), String(back.unit));
          if (expected.has(back.title)) assert.equal((await reply.json()).audio, expected.get(back.title));
          await animation.waitFor();
          const current = await (await loading).json();
          await pressed(animation,true);
          assert.equal(current.page, back.n);
          assert.equal(current.design.renderer, back.renderer);
          await loops(2);
          await ink.first().waitFor();
          await shot(title + '转' + back.title);
        }
      }
    } else if (renderer === 'well' || renderer === 'tianmen') {
      await page.waitForFunction(() => Number(document.querySelector('#landscape-distance').value) > 960);
    } else if (renderer === 'haze') {
      // 从手动最浓处跳到末句，等滑杆缓动到头。
      await page.waitForFunction(() => document.querySelector('#landscape-distance').value === '0');
    }
    await leaveBook();
    console.log(engine, title, garden ? '园地题名、老师签、横滑、转屏、逐句朗读及换题退出通过' :
      renderer === 'counters' ? '开关、横滑、转屏、四节朗读和重听通过' : '开关、横滑、转屏、朗读和跨页通过');
  }
  // 从两组《古诗三首》的实际题名进入。第一页有两首，第二页只有末首，点读块号仍按整组计算。
  const poems = upper ? upper.groups : fifthWave ? [[97,97,1,'92-16.1']] : fifthAutumn ? [[97,98,5]] : fourthSpringWave ? [[7,7,3,'2-3.1']] : autumnWave ? [[12,12,1]] : fourthAutumn ? [[39,39,3,'34-3.1']] : springWave ? [[7,8,5]] : thirdAutumn ? [[89,89,3,'84-4.1']] : thirdWave ? [[19,19,1,'14-13.1'],[89,90,5]] : [];
  for (const [first,n,k,plain,group,blocks,nextBlock] of poems) {
    const lesson = group ? group : fourthSpringWave ? '古诗词三首' : autumnWave ? '现代诗二首' : '古诗三首', scene = byBrush(n, lessons.find(l => l.n === n).renderer);
    const { stage, hold, play, animation, ink, loops, off, leaveBook, material } =
      await enterBook(context, ws, lesson, lesson+'@'+first);
    const tracks = scene.design.sound.woods ? 8 : scene.design.sound.second ? 4 : 2;
    const sheet = material.pages[n-first];
    assert.equal(sheet.n, n);
    const paper = stage.locator('canvas.bk-page').nth(material.pages.at(-1).n - n);
    if (first !== n) {
      const pos = await paper.boundingBox();
      await stage.locator('.bk-view').dispatchEvent('wheel', { deltaY: pos.y - 60 });
      await page.waitForTimeout(500);
    }
    const clickTitle = async id => {
      const pos = await paper.boundingBox();
      const [l,t,r,b] = titleRow(material.zones[n-first],id);
      const got = page.waitForResponse(r=>r.url().includes('/textbook/film?')&&!r.url().includes('play='));
      await page.touchscreen.tap(pos.x+pos.width*(l+r)/2000,pos.y+pos.width*sheet.h/sheet.w*(t+b)/2000);
      const reply = await got;
      return [Number(new URL(reply.url()).searchParams.get('k')), (await reply.json()).canvas ?? false];
    };
    if (plain) {
      assert.deepEqual(await clickTitle(plain), [k===1 ? 3 : 1,false]);
      await hold.tap();
    }
    assert.deepEqual(await clickTitle(scene.zone), [k,true]);
    const opening = page.waitForResponse(r => r.url().includes('/textbook/film?') && r.url().includes('play=landscape'));
    await animation.tap();
    assert.equal((await (await opening).json()).design.renderer, scene.design.renderer);
    await ink.first().waitFor();
    await loops(tracks);
    const timing = page.waitForResponse(r => r.url().includes('/textbook/read?') && !r.url().includes('audio=1'));
    await play.tap();
    const { times } = await (await timing).json();
    // 四下由两首诗和一首词组成，末篇《清平乐·村居》有八截正文。
    const lengths = blocks ? blocks : fifthAutumn ? [1,2,8,2,4,2,4] : fourthSpringWave ? [1,2,4,2,4,2,8] : autumnWave ? [1,1,3,4,1,2,2,2,2] : [1,2,4,2,4,2,4];
    assert.deepEqual(times.map(t=>t.length), lengths);
    // 合篇《金字塔》的题名后有一行独立署名，按分块长度寻找首个完整段落。
    const bodyBlock = lengths.findIndex((count,i) => i > k && count >= 3);
    assert.ok(bodyBlock > k && bodyBlock < (nextBlock ?? lengths.length));
    await stage.locator('.bk-say g[data-say^="' + bodyBlock + '.2."]:not(.bk-gone)').first().waitFor({timeout:30000});
    await loops(tracks);
    await shot(lesson + '-' + scene.entry);
    const next = nextBlock ?? k + (autumnWave ? 3 : 2);
    if (next < lengths.length) {
      const boundary = times[next][0]/1000;
      if (next > k+2 && group)
        await page.evaluate(t => { window.bookReading.currentTime = t - .58; },boundary);
      await off();
      await page.waitForFunction(t => !window.bookReading.paused && window.bookReading.currentTime > t, boundary);
      await shot(lesson + '-' + scene.entry + '下一首');
    }
    await leaveBook();
    console.log(engine,scene.entry,'合篇题名、朗读和收镜通过');
  }
}
try {
  await run();
} catch (err) {
  await shot('动景失败').catch(() => {});
  throw err;
} finally {
  await browser?.close();
  await service.close();
}
