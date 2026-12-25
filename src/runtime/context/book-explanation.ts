/** 从孩子这句话认出他在答口头题，还是在问语文书上的哪一题，挑出给老师的那几句。 */
import { walkZones, type Zone, type ZonePage } from '../../schema/index.ts';
import { proseNotes } from './book-prose.ts';

/** 只整理孩子报出的顺序。排数、方向或列表对不上时不猜，也不把流程里上一题的备课当作口头题条件。 */
function oralRowNote(text: string): string | undefined {
  const words = text.normalize('NFKC').replace(/\s/gu, '');
  const rows = /(?<![\d零一二三四五六七八九十百第])([3-9三四五六七八九])排[^,。!?、]{0,10},?从上到下,?(?:分别|依次)?[是有为]([\d零一二三四五六七八九十两、,]+)/gu;
  const matches = [...words.matchAll(rows)];
  if (matches.length !== 1) return;
  const [matched, count, list] = matches[0];
  const suffix = words.slice(matches[0].index + matched.length);
  if (/^(?:\.\d|点[零一二三四五六七八九]|分之|[/%~]|百|千|万)/u.test(suffix)) return;
  const values = list.replace(/,+$/u, '').split(/[、,]/u);
  if (values.length !== (Number(count) || '零一二三四五六七八九'.indexOf(count))
    || !values.every(n => /^(?:\d{1,3}|[零一二三四五六七八九两]|[一二三四五六七八九]?十[一二三四五六七八九]?)$/u.test(n))) return;
  const ordered = values.map((v, i) => {
    const label = i === values.length - 1 ? '（最后）' : i * 2 + 1 === values.length ? '（中间）' : '';
    return '第' + (i + 1) + '排' + label + '有' + v;
  });
  return '孩子口述的题目从上到下共' + values.length + '排。' + ordered.join('，') + '。';
}

/** 跟学或答卷开着时孩子换成了口头题。页面不跟着变，原题的题图和备课都不再给。
 * 答口头题时提到「按书上的方法」，最后点名的是书上，仍按原题讲。 */
export function oralPractice(text: string) {
  const words = text.replace(/[\s「」“”]/gu, '');
  const target = words.match(/口头(?:的|[这那]道)?题|书上|课本|原图|原题|原来那道题/gu)?.at(-1);
  if (!target?.startsWith('口头')) return;
  const rows = oralRowNote(text);
  return { notes: ['孩子在说口头题。眼前的书页是原题。', ...(rows ? [rows] : [])] };
}

/** 语文课后题和园地给老师的备课。先看孩子圈了哪一题，再看话里说的题号和备课短语。
 * 挑不出唯一一题就不给，免得拿别的题的答案去问。 */
export function gardenNotes(text: string, zones: readonly ZonePage[], visible: ReadonlySet<number>, selections: ReadonlySet<string> = new Set()) {
  const matches: { zone: Zone; score: number }[] = [];
  // 续页有时留了新的一组给孩子独立试。只有本处和所属题都没单独备课，才沿续行找上一页。
  const own = (z?: Zone | null) => !!(z?.teacher?.cues || z?.prose);
  const pointed = new Set(selections);
  if (selections.size) for (const pg of zones) walkZones(pg.zones, (z, _, parent) => {
    if (z.cont && selections.has(z.id) && !own(z) && !own(parent))
      pointed.add(z.cont);
  });
  const words = text.normalize('NFKC').replace(/\s/gu, '').replace(/第([一二三四五六七八九])题/gu,
    (_, n: string) => '第' + '零一二三四五六七八九'.indexOf(n) + '题');
  for (const pg of zones) walkZones(pg.zones, zone => {
    if (!own(zone)) return;
    // 查字表下方的认字栏、写字格有自己的备课。指到这些子块时，不给整张表的。
    const marked = pointed.has(zone.id) || zone.children?.some(c => pointed.has(c.id) && !own(c));
    // “拍10”不同时命中“拍1”。
    const cue = zone.teacher?.cues?.filter(c => {
      const i = words.indexOf(c);
      return i >= 0 && !(/\d$/u.test(c) && /\d/u.test(words.charAt(i + c.length)));
    }) ?? [];
    const score = marked ? 5 : cue.some(c => /^第\d+题$/u.test(c)) ? 4 : cue.length ? (visible.has(pg.page) ? 3 : 2) : 0;
    if (score) matches.push({ zone, score });
  });
  const best = Math.max(...matches.map(m => m.score));
  const candidates = matches.filter(m => m.score === best);
  if (candidates.length !== 1) return;
  const { zone } = candidates[0];
  // “我先自己连，可以吗？”在问能否先试。保留“我自己连的对吗？”这类核对请求。
  const solo = /自己(?:先|再|接着)?(?:挡|猜|读|选|说|来|试|认|查|写|背|拍|填|找|连|演)/u.exec(words);
  const permission = solo && /^(?:,?(?:可以|行|好)吗|吗)\?$/u.test(words.slice(solo.index + solo[0].length))
    && !words.slice(0, solo.index).includes('?');
  const wait = (solo || /我还想接着说|等我读完|先别考我/u.test(words))
    && (!words.includes('?') || permission)
    && !/不(?:想|会|能|要|敢|愿意)自己|还是不|没看懂|不会|能不能|给.*提示|帮我|想看|想听/u.test(words);
  if (wait) return { zone: zone.id, notes: [zone.label + '。孩子要自己试。只答「好，我等你。」就停，不念词、不追问、不做动作。'] };
  if (zone.prose) return { zone: zone.id, notes: [zone.label, ...proseNotes(zone.prose, words)] };
  const { goal, hint, note } = zone.teacher!;
  return { zone: zone.id, notes: [zone.label, goal, hint && '卡住时：' + hint, note].filter((s): s is string => !!s) };
}
