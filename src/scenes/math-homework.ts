/**
 * 数学作业给老师找同一册里的讲法。先对题意，再用「学到这儿」的线附近的课、最近翻到的地方排次序。
 * 数字可能正是孩子写错的得数，口诀只看因数，分东西先看问的是哪一个量。这里不判题。
 */
import type { BookIndex, GuideMethod } from '../schema/index.ts';

export interface HomeworkClue { label: string; text: string }
export interface ReadingPlace { pages: [number, number]; page?: number }
interface Match { item: GuideMethod; why: string; score: number; provisional?: boolean; referenceOnly?: boolean }
interface Topic {
  name: string;
  score: (title: string, words: string) => number;
  division?: boolean;
  explicit?: boolean;
}

// 相邻的两道口算常只隔一个空格。先留住算式边界，再合上「6 × 8」这样的空隙。
const compact = (s: string) => s.normalize('NFKC').replace(/(\d)\s+(?=\d+\s*[×xX*÷+\-])/g, '$1，').replace(/\s+/g, '');
const digit = (x: string) => Number(x) || '零一二三四五六七八九'.indexOf(x);
const division = /除法|除以|除数|除号|求商|想商|找商|商是|÷/;
const skipDivision = /(?:没|未|不[能要会]|别|不用|不许)[^,。;]{0,5}(?:除法|除以|÷)|除法[^,。;]{0,4}(?:没学|未学|不会)/;
const skipTimes = /(?:没|未|不[能要]|别|不用|不许)[^,。;]{0,5}(?:乘法|口诀)|乘法[^,。;]{0,4}(?:没学|未学)/;

/** 数字算式和口述口诀共用因数。中文得数（也可能念错）不参与匹配。 */
function products(s: string): number[][] {
  return [...s.matchAll(/(?<![\d一二三四五六七八九十])(?:([1-9一二三四五六七八九])(?:[×xX*]|乘以?|个)([1-9一二三四五六七八九])(?![\d十])|([一二三四五六七八九])([一二三四五六七八九])(?=[得零一二三四五六七八九十]|是|等于|多少|口诀|忘|吗|呢|[,。?!]|$))/g)]
    .map(m => [digit(m[1] ?? m[3]), digit(m[2] ?? m[4])]);
}

function times(s: string): Topic | null {
  const pairs = products(s);
  const named = s.match(/([1-9一二三四五六七八九])的?(?:乘法)?口诀/);
  if (!pairs.length && !named && !/口诀|乘法表/.test(s)) return null;
  const common = pairs[0]?.filter(n => pairs.every(p => p.includes(n))) ?? [];
  const n = named ? digit(named[1]) : common.length ? Math.max(...common) : 0;
  const han = '零一二三四五六七八九'[n];
  const adjacent = /前一|上一|下一|相邻|多一组|少一组|添一组|减一组|接着/.test(s) ||
    (n && pairs.slice(1).some((p, i) => Math.abs(p[0] + p[1] - pairs[i][0] - pairs[i][1]) === 1));
  return {
    name: (n ? n + '的' : '') + '乘法口诀' + (adjacent ? '，相邻两组' : ''),
    explicit: Boolean(named || pairs.length),
    score(title, words) {
      const step = /添一组|减一组|加一组|去一组/.test(title);
      const table = /口诀|数轴|跳[一二三四五六七八九]|每多一|每过一个/.test(title);
      if (!table && !step && !/口诀/.test(words)) return 0;
      const factors = products(words);
      const target = n && (title.includes(han) || title.includes(String(n)));
      const same = n && (target || factors.some(p => Math.max(...p) === n) || words.includes('组' + han + '个'));
      if (n && !same && !step) return 0;
      if (step) return adjacent && (!n || same) ? 16 : 0;
      if (!n) return /口诀/.test(title) ? 7 : 0;
      const exact = pairs.some(([a, b]) => factors.some(p => p.includes(a) && p.includes(b) && p[0] + p[1] === a + b));
      return (target && table ? 12 : table ? 6 : 2) + (exact ? 3 : 0) + (adjacent && /数轴|跳|接下/.test(title) ? 3 : 0);
    },
  };
}

/** 写成题意、讲法名、讲稿中能印证题意的短语。讲法名和备课的适用条件优先。 */
const topics: [string, RegExp, RegExp, RegExp][] = [
  ['间隔数', /间隔|两棵树|相邻.{0,4}棵|第一棵.{0,5}最后一棵/, /间隔|树干之间/, /树.{0,4}空当/],
  ['方阵', /方阵|正方形.{0,5}多.{0,3}点/, /方阵/, /拐角只数/],
  ['方格切拼', /切拼|数方格|小正方形|方格.{0,5}拼/, /切拼|拼成正方形/, /数小正方形/],
  ['整星期的天数', /星期.{0,4}几天|日历|整星期/, /星期|日历/, /星期日到星期六/],
  ['找缺少的乘数', /缺.{0,3}(?:因数|乘数)|[×*](?:□|\(\)|\?)|(?:□|\(\)|\?)[×*]/, /找回因数|看积找乘数|补因数/, /几相乘|缺的乘数/],
  ['读尺起点和终点', /刻度|从.{1,5}[量读]到|没.{0,2}对[齐准]零|直尺|尺子|读尺/, /从几量到几|读尺|起点|刻度/, /终点.{0,8}起点|零刻度|数.{0,5}大格/],
  ['线段', /线段(?!图)|两点之间/, /线段(?!图)|连起.{0,5}点/, /线段(?!图)/],
  ['长度单位', /厘米|分米|长度单位|填.{0,4}单位|几米/, /长度.{0,3}单位|米哪些用厘米/, /一米.{0,5}厘米|用厘米/],
  ['在图上辨方向', /平面图|地图|方向标|[东西南北][边面侧方]|指北|向[东西南北]走/, /方向标|在图上标|在图上辨/, /地图|平面图|图上.{0,6}北/],
  ['面向哪边', /面向|面对|朝[东西南北]|太阳.{0,4}升/, /面向|面对|朝向/, /左边.{0,6}[东西南北]，?右边/],
  ['分类的标准', /分类|按.{1,5}分[组成类]|分成几类/, /分类|标准/, /分成.{1,3}类/],
  ['乘加、乘减', /乘加|乘减|[×*]\d[+\-]|[+\-]\d[×*]/, /先乘再加减|乘加|乘减|先算乘法/, /先算乘法|乘法.{0,6}加法/],
  ['连加和几个几', /连加|(\d+)\+\1\+\1|几个几|每.{1,6}一共/, /连加|几个几|先看一组|一组一组/, /几个几|相同加数/],
];

function spoken(n: number): string {
  const h = '零一二三四五六七八九';
  return n < 10 ? h[n] : (n < 20 ? '' : h[Math.floor(n / 10)]) + '十' + (n % 10 ? h[n % 10] : '');
}

function topicOf(s: string, forbidDivision: boolean): Topic | null {
  // 先看问的量。孩子在旁边写下的算式未必正确，也不能据此认定已经学过除法。
  const asksGroups = /(?:[分装摆坐用圈要]|一共|共有)(?:成|给|得|了|到)?(?:几|多少)(?:个)?(?:[份组袋盒盘辆人]|小朋友|同学)/.test(s);
  const fixedSize = /[0-9一二两三四五六七八九十]+[张颗个本支块只袋把人枚盒瓶](?:装|分|放|为|算)?[一1][份组袋盒盘辆]/.test(s);
  if (fixedSize || (asksGroups && /每|分|装|圈|摆/.test(s))) {
    return { name: '已知每份几个，求几份',
      score: (t, w) => /每[\d一二两三四五六七八九十]+.{0,2}一[份组袋盒盘]|求几份/.test(t) ? 15 :
        /能分几份|数圈数|每[\d一二两三四五六七八九十]+.{0,2}圈一[次组]/.test(w) ? 8 : 0 };
  }
  if (/平均分|平分|平均.{0,3}给|分给.{0,4}[人位个]|分成[\d一二两三四五六七八九十]+[份组]|每[份人组盘袋盒].{0,5}(?:几|多少)/.test(s)) {
    return { name: '已知几份，求每份几个',
      score: (t, w) => /一轮各放|轮流|求每份|各放一个/.test(t) ? 15 :
        /每.{1,2}先放|轮流[放分]|平均分[给成]|第一轮每/.test(w) ? 8 : 0 };
  }
  if (!forbidDivision && division.test(s)) {
    const check = /验算|检查|求商|用乘法/.test(s);
    const pair = /(?<!\d)(\d{1,2})(?:÷|除以)([1-9])(?!\d)/.exec(s);
    return { name: '除法求商', division: true, explicit: /÷|除以|求商|用除法/.test(s),
      score(title, words) {
        if (!division.test(words)) return 0;
        const exact = pair && (words.includes(spoken(+pair[1]) + '除以' + spoken(+pair[2])) || words.includes(pair[0]));
        const fit = /用乘法检查|从乘法想商/.test(title) && check ? 15 : /找商|想商|求商|连减到除法/.test(title) ? 11 : 4;
        return fit + (exact ? 12 : 0);
      } };
  }
  const other = topics.find(([, ask]) => ask.test(s));
  if (other) {
    const [name, , title, detail] = other;
    return { name, score: (t, w) => title.test(t) ? 13 : detail.test(w) ? 6 : 0 };
  }
  return times(s);
}

/** 同页多层目录只算最小的一课，往前取三个不重叠的课段，复习时仍可命中更早的原例。 */
function lessonStarts(index: Pick<BookIndex, 'lessons'>, mark: number): number[] {
  const lessons = index.lessons.filter(l => l.kind !== 'other').sort((a, b) => b.pages[0] - a.pages[0]);
  const starts: number[] = [];
  for (const l of lessons) {
    if (l.pages[0] > mark || (starts.length && l.pages[1] >= starts.at(-1)!)) continue;
    if (!starts.length && l.pages[1] < mark) starts.push(mark);
    starts.push(l.pages[0]);
    if (starts.length === 4) break;
  }
  return starts.length ? starts : [mark];
}

export function matchHomework(index: Pick<BookIndex, 'lessons'>, methods: readonly GuideMethod[], opts: {
  /** 线停在第几页；below = 同一页上排在线下面的题 */
  mark?: number; below?: ReadonlySet<string>; reading?: ReadingPlace; speech: string; photos?: readonly HomeworkClue[]; scope?: string; restrictions?: string; pending?: boolean;
}): Match[] {
  const { mark, reading } = opts;
  const speech = compact(opts.speech);
  if (/不想(?:学|查|继续)|(?:不用|别)(?:再)?[讲查]|到这里|先停|停一下|^停[了吧。!]*$|(?:不讲了|都对了|全对了?|改好了|写好了|结束了?)[啦吧。!]*$/.test(speech)) return [];
  const restrictions = speech + '。' + compact(opts.scope ?? '') + '。' + compact(opts.restrictions ?? '');
  const forbidden = skipDivision.test(restrictions), noTimes = skipTimes.test(restrictions);
  // 只在指向单题时把追问和照片合起来。比如照片只有「7×8」，孩子说「怎么用前一格查」。
  const photos = opts.photos ?? [];
  const follow = photos.length === 1 && /前一|上一|下一|相邻|添一组|减一组|用哪句口诀|怎么验算/.test(speech) &&
    !products(speech).length && !/÷|除以/.test(speech);
  const clues = follow ? [{ label: photos[0].label + '和口述', text: photos[0].text + '。' + speech }]
    : [{ label: '口述', text: speech }, ...photos];
  if (opts.scope && !photos.length) clues.push({ label: '本次范围', text: opts.scope });
  const starts = mark ? lessonStarts(index, mark) : [];
  const ranked: Match[] = [];
  for (const clue of clues) {
    const text = compact(clue.text);
    if (!text) continue;
    const topic = topicOf(text, forbidden);
    for (const item of methods) {
      const { page, prep } = item;
      const title = [item.name, prep?.goal, prep?.when].join(' ');
      const named = item.name.split(/[，、。]/).some(part => part.length >= 4 && text.includes(part)) ||
        (prep && prep.goal.length >= 4 && text.includes(prep.goal));
      if (!topic && !named) continue;
      const words = compact(title + '。' + item.speech + '。' + (prep?.needs ?? ''));
      if (division.test(words) && !topic?.division) continue;
      if (noTimes && (/乘法|相乘|口诀|乘以|×/.test(words) || topic?.name.includes('乘法口诀'))) continue;
      const fit = Math.max(named ? 15 : 0, topic?.score(title, words) ?? 0);
      if (!fit) continue;
      // 讲稿正文顺带提过的概念（如分组题里的线段图）不能单独推翻作者写的适用条件。
      if (prep && fit < 10 && !topic?.score(title, title)) continue;
      const future = mark && (page > mark || (page === mark && opts.below?.has(item.zone)));
      if (future && (!topic?.explicit || fit < 11 || clue.label === '本次范围' || item.kind !== 'example')) continue;
      const offset = starts.findIndex(p => page >= p);
      const recent = !future && reading && (reading.page ? reading.page === page : page >= reading.pages[0] && page <= reading.pages[1]);
      const why = [clue.label + '涉及' + (topic?.name ?? item.name)];
      if (future) why.push('题目明示，在线下面');
      else if (mark) why.push(offset === 0 ? '线停着的课' : offset < 0 ? '回查前面的课' : '线往前' + offset + '课');
      if (recent) why.push('最近翻到');
      if (item.kind === 'example') why.push('课本例题');
      const score = fit + (future ? -5 : offset >= 0 ? 4 - offset : 0) + (recent ? 2 : 0) +
        (item.kind === 'example' ? 2 : 0) + (prep ? 1 : 0);
      // 泛问「口诀」或只有活动范围时，线附近的加分可能也很高，只给老师作文字参考。
      ranked.push({ item, score, why: why.join('，'), ...(clue.label === '本次范围' || fit < 10 ? { referenceOnly: true } : {}) });
    }
    // 能听清孩子在问哪种题就不混入照片上的另一题。
    if (clue.label === '口述' && (topic || ranked.length)) break;
  }
  if (!ranked.length && opts.pending && mark && !photos.length && !noTimes && /^(?:请)?(?:帮我)?(?:检查(?:一下)?(?:作业)?|看看)?[。!]*$/.test(speech)) {
    // 第一张原图随本轮送到，认字仍在后台。没有题意时只备线附近的例题，不能标成题目命中。
    for (const item of methods) {
      if (item.page > mark || opts.below?.has(item.zone) || item.page < (starts[1] ?? starts[0]) || item.kind !== 'example') continue;
      if (forbidden && division.test(item.name + item.speech)) continue;
      ranked.push({ item, score: item.page, provisional: true, why: '新照片还在认字，仅按学到这儿附近的例题备选' });
    }
  }
  ranked.sort((a, b) => b.score - a.score || a.item.page - b.item.page);
  const seen = new Set<string>();
  return ranked.filter(m => {
    if (seen.has(m.item.zone) || (!m.provisional && m.score < ranked[0].score - 6)) return false;
    seen.add(m.item.zone);
    return true;
  }).slice(0, ranked[0]?.provisional ? 1 : 2);
}
