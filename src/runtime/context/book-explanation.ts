/** 给老师还原随书讲解的定格画面和孩子自己的试做。只从这节课同版的资源取文字，跳过的步骤只作备课。 */
import { petalMask } from '../../schema/book-petals.ts';
import {
  arrayAt, arrayBands, groupsAt, gridTarget, guideEnd, guideLinks, guideStarts, markedLightAt, petalsAt, practiceTool, rideAt, shareAt, walkZones,
  type BookCutPose, type BookCutState, type BookExplanation, type BookGridPose, type BookGridTool,
  type BookGuidePosition, type BookMathTool, type BookPage, type BookPractice, type GuideVisit, type Zone, type ZonePage,
} from '../../schema/index.ts';
import { proseNotes } from './book-prose.ts';
import { teachingNotes } from './book-teaching.ts';
import { workAt } from '../../schema/book-work.ts';
import { isWork, workWords } from '../../schema/book-work-moves.ts';
import { gridChallenge, gridLabels, gridMode, gridStart, rideLeft } from '../../chalk/kit/book-cut.ts';
import { gridProgress } from '../../chalk/kit/book-grid-progress.ts';
import type { GuideOption } from '../../board/lesson-fit.ts';
import { kidBookLines } from '../../memory/textbook-zones.ts';
import type { PageNote } from './board-pack.ts';
import { cutStepsAt } from './book-practice-focus.ts';
export { cutPracticeFocus } from './book-practice-focus.ts';

type Cue = BookExplanation['methods'][number]['steps'][number];
type Help = 'hint' | 'example';

/** 开始与播完分开说。比如提示已播完，随后又打开了示范，不能把示范也说成看完。 */
export function practiceProgress(started?: Help, done?: Help): string {
  const name = (help: Help) => help === 'hint' ? '提示' : '示范讲解';
  const finished = done ? '本话题这个小问已播完' + name(done) + '。' : '';
  return finished + (started && started !== done ? '本话题这个小问已开始过' + name(started) + '，不一定看完。' : '');
}

/** 只整理孩子报出的顺序。排数、方向或列表对不上时不猜，也不把流程里上一题的备课当作口头题条件。 */
export function oralRowNote(text: string): string | undefined {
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

/** 口头换题不会改变页面选中的小问。答口头题时提到「按书上的方法」仍然在说这道题。 */
function onOralProblem(words: string, continuing = false) {
  const target = words.match(/口头(?:的|[这那]道)?题|书上|课本|原图|原题|原来那道题|回到?草稿/gu)?.at(-1);
  if (!target) return continuing;
  if (target.startsWith('口头')) return true;
  if (!continuing) return false;
  const back = /(?<!别|不|不要|不用|不想)(?:回到?|换回|再看|接着做|我问的是)(?:书上|课本|原图|原题|原来那道题|草稿)/u;
  const named = /(?:书上|课本上?)的?(?:提示|讲解)|(?:^|[，。])(?:书上|课本上?|原题|原图)(?:的?[这那](?:一?道)?题|[，。]|我)/u;
  return !back.test(words) && !named.test(words);
}

/** 只用孩子这次的原话认明确求助。单交草稿、说得含糊时，是否卡住仍由老师看图判断。
 * 提示没有单独编好时先让老师口头引导。孩子点名要听哪一段，随时可以重听。 */
export function practiceOffer(text: string, hint: boolean, started?: Help, done?: Help, answering = false): {
  next: Help | null; automatic: boolean; holdHelp?: true; oral?: true;
} {
  const words = text.replace(/[\s「」“”]/gu, '');
  const none = { next: null, automatic: false };
  if (onOralProblem(words)) return { ...none, holdHelp: true, oral: true };
  // 只认结尾直接提出的请求。“我来讲一讲”和“听讲解还是不会”都不是让老师重播。
  const clauses = words.split(/[，。？！、,.!?～]+/u).filter(s => s && !/^(好吗|可以吗|行吗)$/u.test(s));
  const last = clauses.at(-1) ?? '';
  const request = last.replace(/^(老师)?(能不能|可不可以|可以|请|能)?你?(直接|只)?再?(给我|帮我|我想要?)?/u, '')
    .replace(/(好吗|可以吗|吧|吗)$/u, '');
  if (/^再?(讲一讲|讲讲|讲一下|讲一遍|讲解|演示一下|看看?(讲法|示范)|[看听放](一遍)?讲解)$/u.test(request)) {
    return { next: 'example' as const, automatic: true };
  }
  if (/^再?((给我?)?(一?[点个])?提示|提示我?(一下)?|听(一遍)?提示)$/u.test(request)) {
    return hint ? { next: 'hint' as const, automatic: true } : none;
  }
  // “我自己试试”和“我自己试了，还是不会”对按钮的要求相反。只管这一轮，孩子仍可自己点题下的帮助。
  const intent = /^(你|老师)?先?等(等|一下|一会儿?)(我)?[吧呀]?$/u.test(last) ? clauses.at(-2) ?? '' : last;
  const solo = /(?:(?:自己|独立)(?:先|再|来|接着|继续)?|让我先?)(?:来|分组|换车|连线|染花|([试数圈移拼摆跳分换连染涂想做算讲])(?:一?\1)?看?)(?:一下|一会儿?|下一(?:道题?|小题|题|问))?[吧呀啊]?$/u.test(intent)
    && !/不(想|会|能|要|敢|愿意)(自己|独立|让我)/u.test(intent);
  // 「给我看切线，别告诉我答案」仍然在请求一个片段，和拒绝全部帮助分开。
  const partial = /(?:别|不要|不用)(?:讲完|讲下去|(?:告诉我|(?:给我)?(?:说|讲)(?:出)?)(?:答案|结果))/u.test(intent)
    && /(?<!不)(?:想看|想听|给我看|给我听|只看|只听|给点|给个)/u.test(words);
  if (solo || (!partial && /(?:别|不要|不用|不需要)(?:给我|给)?(?:提示|提醒|讲|帮|告诉)/u.test(intent)) || /先到这|不做了/u.test(intent))
    return { ...none, holdHelp: true as const };
  const again = /还是(不会|不懂|没懂|不明白|不知道)|仍然不会/u.test(words);
  const declined = /先别|不要|不用|不想|不需要|别给|别讲|先到这|不做了/u.test(last);
  const explaining = /我来讲|我会了|我懂了|明白了|算出来了|做完了|不会(说|讲|解释)|怎么(说|讲|解释)|说不清|看不清/u.test(words);
  if (done === 'example' || declined || explaining) return none;
  const showExample = done === 'hint' || started === 'example' || (!hint && again);
  const next: Help | null = showExample ? 'example' : hint ? 'hint' : null;
  const requestHelp = /不知道从哪|帮帮我/u.test(words);
  const stuck = again || /(?<!会)不会(了|做|算|写|呀|啊|呢|[，。？！,.!?]|$)|不知道(怎么|该怎么)|卡住|想不出来|做不出|算不出/u.test(words);
  // 「还是不会」也可能只是在回答刚才的问句。点名要听提示或讲解的请求已在前面处理。
  return { next, automatic: !!next && (requestHelp || (stuck && !answering)) };
}

export function practiceOfferNote({ next, automatic, holdHelp }: ReturnType<typeof practiceOffer>, hint: boolean): string {
  if (holdHelp) return '本轮不弹帮助气泡，不标出建议。随书播放记录和备课只属于书上选中的小问。';
  if (!next) return '本轮不标出建议按钮。';
  if (automatic) return '本轮应用会在你说完后标出「' + (next === 'hint' ? '给点提示' : '讲一讲') + '」，孩子点了才放。';
  const buttons = hint ? '「给点提示」「讲一讲」' : '「讲一讲」';
  return '要标出建议，本小问只可用 [[建议 ' + (next === 'hint' ? '提示' : '讲解') + ']]。想让孩子自己选，气泡可选' + buttons + '。';
}

/** 老师刚出口头题，孩子可以直接答。孩子自己换题或回到书上，按这次点名的题处理。 */
export function oralPractice(text: string, prior?: { job: string; text?: string; rows?: string; followup?: string }) {
  const words = text.replace(/[\s「」“”]/gu, '');
  if (!onOralProblem(words, !!prior)) return;
  const buttons = { next: null, automatic: false, holdHelp: true as const };
  const notes = [practiceOfferNote(buttons, false), '孩子在说口头题。书页和附图只属于原题。'];
  const continuing = /(?:换|另|再)(?:来|出)?一?道?口头题/u.test(words) ? undefined : prior;
  if (continuing?.text) notes.push('刚出的口头题「' + continuing.text + '」');
  if (continuing?.followup) notes.push('上一轮你问「' + continuing.followup + '」');
  const rows = oralRowNote(text) ?? continuing?.rows;
  if (rows) notes.push(rows);
  return { notes, buttons, oralJob: continuing?.job };
}

/** 一条参考答案可跨几格。只取本小问覆盖的整条，没标答案的题从配套示范里摘算式或讲法。 */
function practiceReference(zone: Zone, cues: Cue[], whole: boolean): string {
  const fills = new Map(cues.flatMap(s => (s.write ?? []).map(w => [w.at, w.text] as const)));
  const cell = (id: string) => {
    const i = zone.regions?.findIndex(r => r.id === id) ?? -1;
    return i < 0 ? id : '第' + (i + 1) + '格';
  };
  const object = (id: string) => zone.objects?.find(o => o.id === id)?.label ?? id;
  const answers = zone.teacher?.answers?.filter(a => whole || a.at.every(id => fills.has(id)));
  if (answers?.length) return answers.map(a => {
    const values = [a.ok?.join(' 或 '), a.links?.map(([l, r]) => object(l) + '连到' + object(r)).join('、'), a.note];
    return a.at.map(cell).join('、') + '：' + values.filter(Boolean).join('，');
  }).join('；');
  const paper = cues.flatMap(s => s.paper ?? []);
  const words = paper.length ? paper.join('，') : cues.map(s => s.say).join('');
  return [words, ...Array.from(fills, ([id, value]) => cell(id) + '填' + value)].join('　');
}

/** 从同一版讲稿还原每一种能播的入口。给脑看提示停在哪里，不让它编步号。 */
function optionsAt(zone: Zone, page: number, origin: number, playing?: BookGuidePosition, topic?: string): GuideOption[] {
  const script = zone.explanation!, first = script.methods[0], start = first.steps[origin];
  if (!start || (origin && !start.hit)) return [];
  // 语文按孩子选中的组换讲法。组里第一种讲法未必排在整题第一位。
  const group = topic ?? (playing ? script.methods.find(m => m.id === playing.method)?.topic : first.topic);
  if (origin && group) return [];
  const options: GuideOption[] = [];
  for (const [i, m] of script.methods.entries()) {
    if (m.topic !== group || (m.forHit && m.forHit !== start.hit)) continue;
    const starts = guideStarts(script, m);
    const from = !i ? origin : starts ? starts[origin] : 0;
    const step = m.steps[from];
    if (!step) continue;
    const actions: GuideOption['actions'] = [];
    const hint = guideEnd(m.steps, from, 'hint'), peek = guideEnd(m.steps, from, 'peek');
    if (hint) actions.push('给点提示');
    if (!playing || playing.closed || (m.id === playing.method && (playing.clip === 'hint' || playing.clip === 'peek'))) actions.push('讲一讲');
    if (playing && !playing.closed && m.id !== playing.method) actions.push('换个讲法');
    if (playing && !playing.closed) actions.push('再听一遍');
    options.push({ slot: i + 1, target: { page, id: zone.id, method: m.id, origin, from }, actions,
      peek: !!peek, hintStop: hint ? m.steps[hint - 1].say : undefined, peekStop: peek ? m.steps[peek - 1].say : undefined });
  }
  return options;
}

/** 语文没有数学草稿。先按孩子圈的题或明确说出的题号选，再看组名和备课短语。
 * 已经点过讲稿时，只认本轮核过版本的定格。自主阅读、口头交流只交给老师，不产生播放入口。 */
export function gardenOffer(text: string, zones: readonly ZonePage[], visible: ReadonlySet<number>,
  frame?: ReturnType<typeof bookGuideContext>, selections: ReadonlySet<string> = new Set(),
  pointedTopics: readonly { zone: string; topic: string }[] = []) {
  const matches: { zone: Zone; options: GuideOption[]; topic?: string; score: number }[] = [];
  // 续页有时留了新的一组给孩子独立试。只有本处和所属题都没单独备课，才沿续行找上一页。
  const own = (z?: Zone | null) => !!(z?.teacher?.cues || z?.explanation || z?.prose);
  const pointed = new Set(selections);
  if (selections.size) for (const pg of zones) walkZones(pg.zones, (z, _, parent) => {
    if (z.cont && selections.has(z.id) && !own(z) && !own(parent))
      pointed.add(z.cont);
  });
  const words = text.normalize('NFKC').replace(/\s/gu, '').replace(/第([一二三四五六七八九])题/gu,
    (_, n: string) => '第' + '零一二三四五六七八九'.indexOf(n) + '题');
  // “我觉得像……”里的“得”属于“觉得”，不能据此选中“冷得像”那一组。
  const mentions = (word: string) => (word.startsWith('得') ? words.replaceAll('觉得', '觉') : words).includes(word);
  // “银行和飞行我还没有分清”里完整的一组优先。“我没有听清”没有点名词组。
  const named = (word: string) => word.length > 1 && mentions(word) &&
    (!/^(没有|每当|全都|分别|当作)$/u.test(word) || words === word ||
      /^(?:[」”]|这|那|怎么读|读什么|的读音|[，、])/u.test(words.slice(words.indexOf(word) + word.length)));
  for (const pg of zones) walkZones(pg.zones, zone => {
    const script = zone.explanation, cues = zone.teacher?.cues;
    // 查字表下方的认字栏、写字格有自己的备课。指到这些子块时，不同时发整张表的示范。
    const marked = pointed.has(zone.id) || zone.children?.some(c => pointed.has(c.id) && !own(c));
    // “拍10”不同时命中“拍1”。
    const cue = cues?.filter(c => {
      const i = words.indexOf(c);
      return i >= 0 && !(/\d$/u.test(c) && /\d/u.test(words.charAt(i + c.length)));
    }) ?? [];
    const score = marked ? 5 : cue.some(c => /^第\d+题$/u.test(c)) ? 4 : cue.length ? (visible.has(pg.page) ? 3 : 2) : 0;
    if (!script) {
      if ((cues || zone.prose) && score) matches.push({ zone, score, options: [] });
      return;
    }
    if (!script.entry || zone.kind !== 'problem' || !zone.teacher?.prep?.length) return;
    const target = frame?.options[0]?.target;
    const playing = target?.id === zone.id && target.page === pg.page;
    const current = script.methods.find(m => m.id === target?.method)?.topic;
    for (const topic of new Set(script.methods.map(m => m.topic))) {
      let rank = score;
      if (topic) {
        const parts = topic.split(/[和、]/u);
        // “第一句”和“左边那组”只指眼前的题。说出原句或题号，才能从正文找到后页的讲法。
        const located = visible.has(pg.page) || marked || playing || score === 4;
        const byCue = zone.teacher.prep.some(p => p.topicCues?.some(c => words.includes(c)
          && (located || !/^(?:第[一二三四五六七八九\d]+(?:[句行]|个词)|头一句|中间一句|最后一(?:句|个词)|最?[左右]边|[上下]面[那一])/u.test(c)))
          && script.methods.some(m => m.id === p.method && m.topic === topic));
        if (pointedTopics.some(t => t.zone === zone.id && t.topic === topic)) rank = 5;
        else if (byCue || parts.every(mentions)) rank = Math.max(rank, located ? 3 : 2);
        else if (parts.some(named)) rank = Math.max(rank, 2);
        else if (!playing || topic !== current) continue;
        else rank = 1; // 定格仅作兜底。点名另一组时不借当前组的通用线索加分。
      } else if (!playing && !score && (cues || !visible.has(pg.page))) continue;
      if (playing && topic === current) rank = Math.max(rank, 1);
      // 收起后明确选了另一题，从新题开头选讲法。仍在原题时，不能把定格借给别组重播。
      const nextQuestion = frame && !frame.choices.length && target?.page === pg.page && !playing && rank >= 2;
      const options = !frame || nextQuestion ? optionsAt(zone, pg.page, 0, undefined, topic)
        : playing && topic === current ? frame.options : [];
      matches.push({ zone, topic, score: rank, options });
    }
  });
  const best = Math.max(...matches.map(m => m.score));
  const candidates = matches.filter(m => m.score === best);
  if (candidates.length !== 1) return;
  const { zone, topic } = candidates[0];
  let { options } = candidates[0];
  // “我先自己连，可以吗？”在问能否先试。保留“我自己连的对吗？”这类核对请求。
  const solo = /自己(?:先|再|接着)?(?:挡|猜|读|选|说|来|试|认|查|写|背|拍|填|找|连|演)/u.exec(words);
  const permission = solo && /^(?:,?(?:可以|行|好)吗|吗)\?$/u.test(words.slice(solo.index + solo[0].length))
    && !words.slice(0, solo.index).includes('?');
  const wait = (solo || /我还想接着说|等我读完|先别考我/u.test(words))
    && (!words.includes('?') || permission)
    && !/不(?:想|会|能|要|敢|愿意)自己|还是不|没看懂|不会|能不能|给.*提示|帮我|想看|想听/u.test(words);
  if (wait) return { zone: zone.id, notes: [zone.label + '。孩子要自己试。只答「好，我等你。」就停，不念词、不追问、不做动作。'], options: [], choices: [] };
  if (zone.prose) return { zone: zone.id, notes: [zone.label, ...proseNotes(zone.prose, words)], options: [], choices: [] };
  if (!zone.explanation && zone.teacher?.cues) {
    const { goal, hint, note } = zone.teacher;
    return { zone: zone.id, notes: [zone.label, goal, hint && '卡住时：' + hint, note, '此任务没有随书演示，不弹讲解气泡。']
      .filter((s): s is string => !!s), options: [], choices: [] };
  }
  if (!options.length || !options.every(o => zone.teacher!.prep!.some(t => t.method === o.target.method))) return;
  const name = zone.label + (topic ? '「' + topic + '」' : '');
  // “只看开头，别告诉我答案”拒绝的是揭底，不能因此放宽到整段示范。
  const request = words.replace(/(?:先)?(?:别|不要|不用|不想)(?:告诉我(?:答案|结果|读音|意思|词义|(?:是)?哪一?幅[图画]?)|讲完|(?:看|听|放)?(?:完整)?示范)(?=[。,!?]|$)/gu, '');
  const hold = practiceOffer(request, false).holdHelp ||
    (request !== words && !/(?:看一眼|开头|提示|听一遍|放一遍|讲一讲|讲讲|演一遍)/u.test(request)) ||
    /(?<!不(?:想|会|能|要|敢|愿意))自己(?:来|先|再|试)?([读演说找连猜讲选])(?:一?\1|一下)?(?:,?等我(?:一下|一会儿?)?)?[吧呀啊。！!]*$/u.test(words);
  if (hold) return { zone: zone.id, notes: [name + '。本轮不弹随书讲解气泡。'], options: [], choices: [] };
  let only: GuideOption['shortOnly'];
  if (!frame?.choices.length && !/(?:不想|不要|不用|别|再听|讲完|完整|示范)/u.test(request)) {
    if (/看一眼|只看(?:个)?开头/u.test(request)) only = 'peek';
    else if (/提示(?:就停|就好|就行)/u.test(request)) only = 'hint';
  }
  const choices = frame?.choices ?? [];
  const notes = [
    (zone.role === 'exercise' ? '语文园地 ' : '语文课后题 ') + name + '。以下只供备课。发邀请时只说「好，一起看看。」加气泡就停。别先判断猜想或念下面的停句，没点开不记为已给帮助。给点提示只放开头，讲一讲才放完整示范。' +
      (choices.length ? '讲解还开着，不带编号可选「' + choices.join('」「') + '」。再听一遍只重播眼前片段。'
        : '讲解未打开，气泡动作后须写本轮列出的编号。'),
  ];
  if (only) {
    notes[0] += only === 'peek' ? '孩子只想看一眼。只选观察编号。' : '孩子要听到提示就停。选讲法编号，别选观察。';
    options = options.filter(o => o.actions.includes('给点提示') && (only !== 'peek' || o.peek))
      .map(o => ({ ...o, shortOnly: only, actions: ['给点提示'] }));
    if (!options.length) return { zone: zone.id, notes: [name + '。没有这么短的片段，先让孩子自己看看。'], options: [], choices: [] };
  }
  for (const o of options) {
    const p = zone.teacher!.prep!.find(t => t.method === o.target.method)!;
    const m = zone.explanation!.methods[o.slot - 1];
    const actions = o.actions.filter(a => a !== '再听一遍');
    notes.push('讲法' + o.slot + '「' + m.name + '」' + (actions.length ? '可用' + actions.join('、') : '') +
      (o.peekStop && only !== 'hint' ? '。观察' + o.slot + '只用给点提示，停在「' + o.peekStop + '」' : '') +
      (o.hintStop && only !== 'peek' ? '。提示停在「' + o.hintStop + '」' : '') +
      '。练' + p.goal + '。适合' + p.when + '。需' + p.needs + '。提示：' + p.hint + '。留给孩子：' + p.stop);
  }
  return { zone: zone.id, notes, options, choices };
}

export function guideMenu(options: GuideOption[]): string[] {
  // 只有默认提示时也要区分片段的提问与老师自己的话，保留原来的无编号入口。
  if (options.length === 1 && !options[0].peek) {
    const stop = options[0].hintStop;
    return stop && !options[0].actions.includes('再听一遍') ? ['只供备课。点开提示后，讲稿自己会说到「' + stop + '」。'] : [];
  }
  const numbered = options.map(o => ({ ...o, actions: o.actions.filter(a => a !== '再听一遍') })).filter(o => o.actions.length);
  if (!numbered.length) return [];
  const ids = numbered.flatMap(o => ['讲法' + o.slot, ...(o.peek ? ['观察' + o.slot] : [])]);
  return ['本小问气泡仅可指定「' + ids.join('」「') + '」。' + (numbered.some(o => o.peek) ? '' : '本小问没有观察段。') +
    '编号写在动作后，覆盖默认建议。只供备课，停点是孩子点开后讲稿自己会说的话。', ...numbered.map(o =>
    '讲法' + o.slot + '「' + o.target.method + '」可用' + o.actions.join('、') +
    (o.hintStop ? '。提示停在「' + o.hintStop + '」' : '') +
    (o.peekStop ? '。另有观察' + o.slot + '，只用给点提示，停在「' + o.peekStop + '」' : '') + '。')];
}

/** 讲解还开着时，无编号按钮作用于眼前片段。课堂和模拟用同一份可选动作。 */
export function playbackOffer(text: string, guide: { choices: string[]; options: GuideOption[] }) {
  if (practiceOffer(text, false).holdHelp)
    return { notes: ['本轮不弹帮助气泡，不标出建议。'], options: undefined };
  return {
    notes: ['讲解还开着，气泡可选「' + guide.choices.join('」「') + '」。「再听一遍」只重播眼前片段，不写编号。', ...guideMenu(guide.options)],
    options: guide.options,
  };
}

function visitOption(options: GuideOption[], v: GuideVisit) {
  return options.find(o => o.target.method === v.method && (v.clip === 'example' ||
    (v.clip === 'peek' ? o.peek : o.actions.includes('给点提示'))));
}

function visitWords(v: GuideVisit, option?: GuideOption) {
  const clips = { peek: '观察段', hint: '提示', example: '示范' };
  return (option ? '「' + option.target.method + '」' : '') + clips[v.clip] + (v.done ? '播完' : '开始过，未确认播完');
}

export function guideVisitNote(options: GuideOption[], visits: GuideVisit[] = []): string[] {
  const seen = visits.flatMap(v => {
    const option = visitOption(options, v);
    return option ? [visitWords(v, option)] : [];
  });
  if (!seen.length) return [];
  const notes = ['本小问最近播放顺序（不代表已理解）' + seen.join(' → ') + '。'];
  // 只取最近一次确实播完的末句。新片段中途收起时不能把前一次的问题当成刚才的问题。
  const last = visits.at(-1)!;
  const option = visitOption(options, last);
  const stop = last.clip === 'peek' ? option?.peekStop : last.clip === 'hint' ? option?.hintStop : undefined;
  if (last.done && stop) notes.push('最近播完的片段停在「' + stop + '」。');
  if (option && option.slot !== 1) notes.push('最近一次用的是讲法' + option.slot + '。回到草稿后，未指定编号的提示和讲解用讲法1。');
  return notes;
}

/** 每一步只说当时的播放记录。最近一次只看了切线，也要保留此前已播过的提示或示范。 */
function stepHelp({ visit, started, done }: BookCutState['actions'][number], options: GuideOption[]) {
  const parts: string[] = [];
  const label = (h: Help) => h === 'example' ? '示范' : '提示';
  const option = visit && visitOption(options, visit);
  if (done && !(visit?.clip === done && visit.done)) parts.push('此前' + label(done) + '已播完');
  if (started && started !== done && visit?.clip !== started) parts.push('此前' + label(started) + '开始过，未确认播完');
  if (visit) parts.push(!option && options.length ? '最近的片段未核实' : visitWords(visit, option));
  return parts.join('，') || '本小问还没有播放记录';
}

function cutShift(from: BookCutPose, to: BookCutPose) {
  const x = to.x - from.x, y = to.y - from.y;
  return [x && (x > 0 ? '向右' : '向左') + '移' + Math.abs(x) + '格',
    y && (y > 0 ? '向下' : '向上') + '移' + Math.abs(y) + '格'].filter(Boolean).join('、');
}

function rowNames(rows: number[]) {
  return '第' + rows.map(row => row + 1).sort((a, b) => a - b).join('、') + '排';
}

type BandAxis = NonNullable<Extract<BookGridPose, { bands: number[] }>['axis']>;

/** 圈选顺序留着，不能像点亮整排那样从上到下重排。 */
function bandNames(axis: BandAxis, bands: number[]) {
  return '第' + bands.map(i => i + 1).join('、') + (axis === 'row' ? '行' : '列');
}

function arrayGroups(axis: BandAxis, { height, width }: { height: number; width: number }, count = axis === 'row' ? height : width) {
  return count + '组，每组' + (axis === 'row' ? width : height) + '格';
}

type MarkTool = Extract<BookMathTool, { mode: 'mark' }>;
type MarkCue = Extract<Cue['tool'], { kind: 'mark' }>;
const markTitles = { week: '日历圈排', keys: '琴键圈组', fish: '小鱼圈数', blocks: '积木圈组', sets: '原图圈组', road: '树和路段' };
const markSubjects = { week: '日历', keys: '琴键', fish: '小鱼', blocks: '积木', sets: '原图', road: '树和路段' };
const markUnits = { week: '排', keys: '组琴键', fish: '条鱼', blocks: '组积木', sets: '组', road: '段路' };

/** 同一笔只圈树或只圈路段，几笔合在一起要按原来的先后说，换了单位再从第一棵、第一段数。 */
function markNames({ subject, items }: MarkTool | MarkCue, indices: number[]) {
  const groups: { unit: string; numbers: number[] }[] = [];
  for (const index of indices) {
    const tree = index >= items.length, unit = tree ? '棵树' : markUnits[subject];
    if (groups.at(-1)?.unit !== unit) groups.push({ unit, numbers: [] });
    groups.at(-1)!.numbers.push(index + 1 - (tree ? items.length : 0));
  }
  return groups.map(g => '第' + g.numbers.join('、') + g.unit).join('、');
}

function markResult(tool: MarkTool, marks: number[]) {
  if (!marks.length) return '最后图上没有圈。';
  const { items, trees, days, subject } = tool;
  const left = Array.from({ length: items.length + (trees?.length ?? 0) }, (_, i) => i).filter(i => !marks.includes(i));
  let count = marks.length + markUnits[subject];
  if (trees) {
    const segments = marks.filter(i => i < items.length).length;
    count = (marks.length - segments) + '棵树、' + segments + '段路';
  }
  if (days) {
    count = marks.filter(i => days[i] === 7).length + '个完整星期';
    for (const i of marks) if (days[i] < 7) {
      const start = 1 + days.slice(0, i).reduce((sum, n) => sum + n, 0);
      const dates = Array.from({ length: days[i] }, (_, j) => start + j);
      count += '，另圈的第' + (i + 1) + '排只有' + dates.join('、') + '日，共' + days[i] + '天';
    }
  }
  return '最后圈了' + count + '。按圈的先后是' + markNames(tool, marks) + '。'
    + (left.length ? markNames(tool, left) + '还没圈。' : '');
}

/** 最近六步全在看过提示之后时，也交代提示前已经圈到了哪里。 */
function circlesBeforeHelp(tool: BookMathTool, actions: BookCutState['actions'], start: number) {
  const i = actions.findIndex(a => a.visit || a.started || a.done);
  if (i <= 0 || i > start) return '';
  const pose = actions[i - 1].pose;
  const groups = 'bands' in pose && pose.axis ? bandNames(pose.axis, pose.bands)
    : 'marks' in pose && tool.mode === 'mark' ? markNames(tool, pose.marks) : '';
  return groups ? '本小问还没有播放记录时，孩子已圈了' + groups + '。' : '';
}

function practiceAction(tool: BookMathTool, step: BookCutState['actions'][number], from?: BookGridPose) {
  const { op, pose, row, pile, delta, cabin, car, axis, index } = step;
  if (tool.mode === 'mark' && 'marks' in pose) {
    if (op === 'undo') return '退一步，' + (pose.marks.length ? '恢复' + markNames(tool, pose.marks) : '回到没圈的图');
    if (op === 'mark' && step.indices) {
      // 划过已圈和没圈的地方，只说这一笔实际添上或擦掉的圈。
      if (!from || !('marks' in from)) return '这一笔后' + (pose.marks.length ? '圈着' + markNames(tool, pose.marks) : '图上没有圈');
      const changed = step.indices.filter(i => from.marks.includes(i) !== pose.marks.includes(i));
      const name = markNames(tool, changed);
      return pose.marks.includes(changed[0]) ? '圈' + name : '取消' + name + '的圈';
    }
  }
  if ('bands' in pose) {
    if (op === 'undo') return '退一步，' + (pose.axis ? '恢复' + bandNames(pose.axis, pose.bands) : '回到没圈的图');
    if (op === 'band' && axis && index !== undefined) {
      const name = bandNames(axis, [index]);
      if (!pose.bands.includes(index)) return '取消' + name + '的圈';
      const changed = from && 'bands' in from && from.axis && from.axis !== axis;
      return (changed ? '改为' + (axis === 'row' ? '横着' : '竖着') : '') + '圈' + name;
    }
  }
  if (op === 'work' && isWork(tool) && 'work' in pose) return workWords(tool, pose.values, step.input);
  if ('shift' in pose) {
    if (op === 'compare') return '换到新图';
    if (op === 'point' && pose.point !== undefined) return '指原图第' + (pose.point + 1) + '排';
    if (op === 'pick' && pose.pick !== undefined) return '指新图第' + (pose.pick + 1) + '排';
    if (op === 'undo') {
      if (pose.compare) return '退一步，' + (pose.pick === undefined ? '新图上没有指着的排' : '恢复指新图第' + (pose.pick + 1) + '排');
      if (pose.point !== undefined) return '退一步，回到原图第' + (pose.point + 1) + '排';
    }
  }
  if (op === 'undo') return '退一步';
  if (op === 'reset') return '重来';
  if (op === 'group') return delta === 1 ? '添1组' : '拿走1组';
  if (op === 'jump' && 'jumps' in pose) return (delta === 1 ? '向右' : '向左') + '跳到' + pose.jumps.at(-1);
  if (op === 'plate') return '加1个空盘';
  if (op === 'deal' && pile !== undefined) return '第' + (pile + 1) + '盘' + (delta === 1 ? '放入1个' : '收回1个');
  if (op === 'gather') return '点「一起下车」';
  if (op === 'car') return '添1辆空车';
  if (op === 'ride' && cabin !== undefined && car !== undefined) {
    const waiting = 'gathered' in pose && pose.gathered;
    return (waiting ? '原' : '') + '第' + (cabin + 1) + '舱1人' + (waiting ? '从等候区' : '') + '上第' + (car + 1) + '辆车';
  }
  if ('rows' in pose) {
    if (row === undefined) return '点了一排';
    return (pose.rows.includes(row) ? '点亮' : '点灭') + '第' + (row + 1) + '排';
  }
  if ('shift' in pose && tool.mode === 'slide') {
    const rows = rowNames(tool.moving), together = tool.moving.length > 1 ? '一起' : '';
    if (!from || !('shift' in from)) return together + '移动' + rows;
    const dx = pose.shift - from.shift;
    return '把' + rows + together + (dx > 0 ? '向右' : '向左') + '移' + Math.abs(dx) + '格';
  }
  if (op === 'turn') return '逆时针转了四分之一圈';
  return from && 'turns' in from && 'turns' in pose ? cutShift(from, pose) : '移动橙色块';
}

type GridTarget = ReturnType<typeof gridTarget>;

/** 每步的去向从上一步算，最后和固定排比。拼出的形状看实际占格，只有数空格才借用示范里的矩形。 */
function gridResult(tool: BookGridTool, target: GridTarget, pose: BookGridPose, last: boolean) {
  const progress = gridProgress(tool, pose);
  if (progress?.mode === 'rows' && 'rows' in pose) {
    const { count, total } = progress;
    if (!last) return count === total ? '，当时' + total + '排都亮着' : '';
    if (!count) return '最后没有一排亮着。';
    if (count === total) return '最后' + total + '排都亮着。';
    return '最后亮着' + rowNames(pose.rows) + '。';
  }
  if (progress?.mode === 'slide' && 'shift' in pose && tool.mode === 'slide') {
    const { offset } = progress, count = tool.rows.length;
    if (!last) return offset || pose.point !== undefined ? '' : '，当时' + count + '排已对齐';
    if (pose.compare) {
      const diagram = gridChallenge(tool, pose);
      if (!diagram) return '没有核对到新图。';
      return '新图从上到下每排依次有' + diagram.rows.map(([, n]) => n).join('、') + '格。'
        + (pose.pick === undefined ? '孩子还没指新图上的排。'
          : '孩子指了新图第' + (pose.pick + 1) + '排，这排有' + diagram.rows[pose.pick][1] + '格。');
    }
    if (!offset) return '最后' + count + '排已对齐，每排' + tool.rows[0][1] + '格。'
      + (pose.point === undefined ? '' : '孩子指了原图第' + (pose.point + 1) + '排。');
    const fixed = tool.rows.flatMap((_, i) => tool.moving.includes(i) ? [] : [i]);
    return '最后' + rowNames(tool.moving) + '比' + rowNames(fixed) + '靠' + (offset < 0 ? '左' : '右') + Math.abs(offset) + '格。';
  }
  if (progress?.mode !== 'stair' || !('turns' in pose)) return '';
  const { cells, overlap, width, height, rectangle: full } = progress;
  const shape = progress.square ? '正方形' : '长方形';
  if (!last) {
    if (full) return '，当时拼成了' + shape;
    return overlap ? '，当时重叠' + overlap + '格' : '';
  }
  let result = full ? '拼成' + height + '行' + width + '列的' + shape
    : overlap ? '两块重叠' + overlap + '格' : '两块没有重叠';
  if (!full && target) {
    const covered = new Set(cells.filter(([x, y]) => x >= target.x && x < target.x + target.width &&
      y >= target.y && y < target.y + target.height).map(([x, y]) => x + ',' + y));
    result += '，示范拼合的范围里还空' + (target.width * target.height - covered.size) + '格';
  }
  const start = gridStart(tool);
  const turns = ['朝向没变', '逆时针转了四分之一圈', '转了半圈', '逆时针转了四分之三圈'];
  const moved = 'turns' in start && cutShift(start, pose);
  return '最后的摆法和原图相比，橙色块' + (moved || '位置没变') + '，' + turns[pose.turns] + '。' + result + '。';
}

function itemName(item: 'cup' | 'counter') {
  return item === 'cup' ? '杯子' : '圆片';
}

/** 全部分出去和每盘一样多分别核对。分了同样多但手里还有剩，不能说分完了。 */
function pileWords(total: number, piles: number[]) {
  const left = total - piles.reduce((a, b) => a + b, 0);
  if (left === total) return piles.length + '个盘子都空着，' + total + '个还没分';
  const same = piles.every(n => n === piles[0]);
  return (piles.length === 1 ? '第1盘有' : '各盘依次有') + piles.join('、') + '个，' + (left ? '还剩' + left + '个没分' : '全部分完')
    + (piles.length < 2 ? '' : same ? '，每盘一样多' : '，各盘不一样多');
}

/** 只概括提问前连续放入的几步。收回、添盘、撤回都会中断，至少看到完整两轮才说轮流放。 */
function dealOrder(actions: BookCutState['actions']) {
  const pose = actions.at(-1)?.pose;
  if (!pose || !('piles' in pose)) return '';
  const order: number[] = [];
  for (let i = actions.length - 1; i >= 0; i--) {
    const { op, delta, pile } = actions[i];
    if (op !== 'deal' || delta !== 1 || pile === undefined) break;
    order.unshift(pile);
  }
  const n = pose.piles.length, cycle = order.slice(-n);
  if (n > 1 && order.length >= 2 * n && new Set(cycle).size === n && cycle.every((p, i) => p === order[order.length - 2 * n + i]))
    return '最近两轮按第' + cycle.map(p => p + 1).join('、') + '盘的顺序轮流放，每盘每轮1个。';
  const last = order.at(-1);
  if (last === undefined) return '';
  let count = 1;
  while (order[order.length - count - 1] === last) count++;
  return count > 1 ? '最后连续往第' + (last + 1) + '盘放了' + count + '个。' : '';
}

type RideTool = Extract<BookMathTool, { mode: 'ride' }>;
type RidePose = Extract<BookGridPose, { cars: number[][] }>;

/** 一起下车可以在上车前，也可以在换了一部分人之后。撤回重来会恢复上一种摆法，倒着找仍然保留的那次下车。 */
function rideOrder(actions: BookCutState['actions']) {
  const pose = actions.at(-1)?.pose;
  if (!pose || !('cars' in pose)) return '';
  if (!pose.gathered) return pose.cars.some(car => car.length) ? '现在车上的人都从原舱直接上车。' : '';
  let undone = 0;
  for (let i = actions.length - 1; i >= 0; i--) {
    const step = actions[i];
    if (step.op === 'undo') { undone++; continue; }
    if (undone) { undone--; continue; }
    if (step.op === 'reset') break;
    if (step.op === 'gather' && 'cars' in step.pose) {
      const before = step.pose.cars.flat().length;
      if (before) return '已有' + before + '人上车，才把剩下的人集中到等候区。';
      return pose.cars.some(car => car.length) ? '先一起下车，再从等候区上车。' : '全体乘客已集中到等候区。';
    }
  }
  return '点过「一起下车」，记录里看不出当时已有几人上车。';
}

/** 满车、有人坐的车和空车分别数。同一辆车可以坐不同舱的人，只报留下的座位和来源。 */
function rideWords(tool: RideTool, pose: RidePose) {
  const left = rideLeft(tool, pose), waiting = left.reduce((a, b) => a + b, 0);
  const aboard = tool.cabins * tool.each - waiting;
  const people = !waiting ? aboard + '人全部上车' : (aboard ? aboard + '人已上车' : '还没有人上车')
    + (pose.gathered ? '，等候区还有' + waiting + '人' : '，各舱依次还剩' + left.join('、') + '人');
  const sizes = pose.cars.map(car => car.length), used = sizes.filter(Boolean).length;
  if (!used) return people + '。图上有' + sizes.length + '辆空车';
  const full = sizes.filter(n => n === tool.seats).length;
  const cars = used + '辆车有人坐，其中' + full + '辆坐满，' + (sizes.length > used ? '另有' + (sizes.length - used) + '辆空车' : '没有空车');
  const origins = left.flatMap((n, cabin) => {
    if (n === tool.each) return [];
    const ids = pose.cars.flatMap((car, i) => car.includes(cabin) ? [i + 1] : []);
    return ['第' + (cabin + 1) + '舱有' + (tool.each - n) + '人坐在第' + ids.join('、') + '辆车'];
  });
  return people + '。' + cars + '。按车号依次坐了' + sizes.join('、') + '人。' + origins.join('，');
}

type LinkTool = Extract<BookMathTool, { mode: 'links' }>;
type GardenTool = Extract<BookMathTool, { mode: 'links' | 'petals' }>;
type CutStep = BookCutState['actions'][number];

/** 从哪一头起笔和现在连到哪儿分别说。每片荷叶只有一个去处，同一朵花却能收到几条线。 */
function linkMove(tool: LinkTool, { leaf, flower, reverse, pose }: CutStep, before?: BookGridPose) {
  if (leaf === undefined || flower === undefined || !('lines' in pose)) return '';
  const a = tool.leaves[leaf].name, b = tool.flowers[flower].name;
  const back = reverse ? '从' + b + '反找' + a : '';
  if (pose.lines[leaf] === -1) return back ? back + '，取消这条线' : '取消' + a + '到' + b + '的连线';
  const old = before && 'lines' in before ? before.lines[leaf] : -1;
  if (old >= 0) return (back ? back + '，' : '') + a + '从' + tool.flowers[old].name + '改连到' + b;
  return back || a + '连到' + b;
}

function linkResult(tool: LinkTool, lines: number[]) {
  const matches = tool.flowers.flatMap(({ name }, i) => {
    const leaves = tool.leaves.flatMap((leaf, j) => lines[j] === i ? [leaf.name] : []);
    return leaves.length ? [leaves.join('、') + (leaves.length > 1 ? '都' : '') + '连到' + name] : [];
  });
  if (!matches.length) return '最后图上没有连线。';
  const missing = tool.leaves.flatMap(({ name }, i) => lines[i] < 0 ? [name] : []);
  return '最后' + matches.join('，') + '。' + (missing.length ? missing.join('、') + '还没连。' : '每片荷叶都连了线。');
}

function printedWords(printed: number) {
  return printed ? (printed === 1 ? '第1朵' : '前' + printed + '朵') + '是书上印红的' : '';
}

/** 原书印红的瓣永远不算进孩子的操作。示范只数画面上出现的瓣，孩子的图另列出还空着的地方。 */
function paintWords(printed: number, paint: number[], child: boolean, size: number) {
  const full: number[] = [], empty: number[] = [], partial: string[] = [];
  for (let i = printed; i < paint.length; i++) {
    if (paint[i] === petalMask(size)) { full.push(i + 1); continue; }
    if (!paint[i]) { empty.push(i + 1); continue; }
    const left = Array.from({ length: size }, (_, n) => n + 1).filter(n => !(paint[i] & (1 << (n - 1))));
    const open = left.length <= 4 ? '第' + left.join('、') + '瓣还空着' : '还空' + left.length + '瓣';
    partial.push('第' + (i + 1) + '朵染了' + (size - left.length) + '瓣' + (child ? '，' + open : ''));
  }
  if (child && !full.length && !partial.length) return '最后没有留下孩子染的红瓣';
  const intro = child ? (full.length ? '最后孩子' : '最后孩子的图上，') : '';
  return intro + [!child && printedWords(printed), full.length && '染满了第' + full.join('、') + '朵', ...partial,
    child && empty.length && '第' + empty.join('、') + '朵还空着'].filter(Boolean).join('，');
}

/** 全题共用一张图。按落笔时选中的小问核对帮助。只合并同一朵连续染或擦的花瓣，换问、看提示或撤回都要断开。 */
function gardenNote(tool: GardenTool, actions: CutStep[], options: GuideOption[]) {
  const sequence: (string | { prefix: string; flower: number; red: boolean; petals: number[] })[] = [];
  let last = '';
  for (const [i, step] of actions.entries()) {
    const { start, op, pose, flower, petal } = step;
    const n = start === undefined ? -1 : tool.starts.indexOf(start);
    const part = n < 0 ? '' : tool.mode === 'links' ? tool.leaves[n].name : '第' + (n + 1) + '朵';
    const help = (part ? '选中「' + part + '」，' : '') + stepHelp(step, options.filter(o => o.target.origin === start));
    const prefix = help === last ? '' : '（当时' + help + '）';
    last = help;
    if (op === 'petal' && 'paint' in pose && flower !== undefined && petal !== undefined) {
      const red = !!(pose.paint[flower] & (1 << petal));
      const prior = sequence.at(-1);
      if (!prefix && prior && typeof prior !== 'string' && prior.flower === flower && prior.red === red)
        prior.petals.push(petal + 1);
      else sequence.push({ prefix, flower, red, petals: [petal + 1] });
      continue;
    }
    if (op === 'link' && tool.mode === 'links') sequence.push(prefix + linkMove(tool, step, actions[i - 1]?.pose));
    else if (op === 'bloom' && 'paint' in pose && flower !== undefined)
      sequence.push(prefix + (pose.paint[flower] ? '点「染整朵」补满' : '点「擦整朵」清空') + '第' + (flower + 1) + '朵');
    else if (op === 'undo' || op === 'reset') sequence.push(prefix + (op === 'undo' ? '退一步' : '重来'));
  }
  const steps = sequence.map(s => typeof s === 'string' ? s : s.prefix + (s.petals.length > 1 ? '依次' : '')
    + (s.red ? '染红' : '擦去') + '第' + (s.flower + 1) + '朵第' + s.petals.join('、') + '瓣');
  const pose = actions.at(-1)!.pose;
  let result = '';
  if (tool.mode === 'links' && 'lines' in pose) result = linkResult(tool, pose.lines);
  if (tool.mode === 'petals' && 'paint' in pose) result = paintWords(tool.printed, pose.paint, true, tool.flowers[0].length) + '。';
  return '孩子最近' + actions.length + '步' + steps.join(' → ') + '。' + result;
}

function practiceResult(tool: Exclude<BookMathTool, GardenTool>, target: GridTarget, pose: BookGridPose, last: boolean) {
  if (isWork(tool)) return last && 'work' in pose ? '最后的图：' + workWords(tool, pose.values) + '。' : '';
  if (tool.mode === 'mark') return last && 'marks' in pose ? markResult(tool, pose.marks) : '';
  if (tool.mode === 'array') {
    if (!last || !('bands' in pose)) return '';
    const { axis, bands } = pose;
    if (!axis) return '最后图上没有圈。';
    const count = axis === 'row' ? tool.height : tool.width;
    const left = Array.from({ length: count }, (_, i) => i).filter(i => !bands.includes(i));
    return '最后' + (axis === 'row' ? '横着' : '竖着') + '圈了' + arrayGroups(axis, tool, bands.length)
      + '。按圈的先后是' + bandNames(axis, bands) + '。' + (left.length ? bandNames(axis, left) + '还没圈。' : '所有方格都圈到了。');
  }
  if (tool.mode === 'ride') return last && 'cars' in pose ? '最后' + rideWords(tool, pose) + '。' : '';
  if (tool.mode === 'groups') {
    if (!('groups' in pose)) return '';
    if (!last) return '，当时有' + pose.groups + '组';
    return '最后' + pose.groups + '组，每组' + tool.each + '个，共' + pose.groups * tool.each + '个。';
  }
  if (tool.mode === 'jump') {
    if (!last || !('jumps' in pose)) return '';
    const path = [tool.start, ...pose.jumps];
    return '留下的跳法是' + path.join(' → ') + '，共' + pose.jumps.length + '跳，停在' + path.at(-1) + '。';
  }
  if (tool.mode === 'share') {
    if (!last || !('piles' in pose)) return '';
    const exact = 'each' in tool ? '正好放了' + tool.each + '个的有' + pose.piles.filter(n => n === tool.each).length + '盘。' : '';
    return '最后' + pileWords(tool.total, pose.piles) + '。' + exact;
  }
  return gridResult(tool, target, pose, last);
}

function practiceStart(tool: BookMathTool) {
  if (isWork(tool)) return '题面要求「' + tool.instruction + '」';
  if (tool.mode === 'links') return tool.leaves.length + '片荷叶，' + tool.flowers.length + '朵莲花。';
  if (tool.mode === 'petals') return '每朵' + tool.flowers[0].length + '瓣。' + (tool.printed ? printedWords(tool.printed) + '。' : '');
  if (tool.mode === 'array') return '原图' + tool.height + '行' + tool.width + '列。'
    + (tool.each ? '本问给定每组' + tool.each + '格。' : '');
  if (tool.mode === 'ride') return '原有' + tool.cabins + '只轿厢，每舱' + tool.each + '人，每辆车坐' + tool.seats + '人。';
  if (tool.mode === 'groups') return '起初' + tool.from + '组，每组' + tool.each + '个。';
  if (tool.mode === 'jump') return '从' + tool.start + '起跳，每跳' + tool.stride + '。';
  if (tool.mode === 'share') return tool.total + '个' + itemName(tool.item) + '，'
    + ('parts' in tool ? '分成' + tool.parts + '份' : '每盘' + tool.each + '个') + '。';
  return '';
}

/** 同题共用的连线和染花保留整段操作，其余取最近六步和前一步的落点。结果按提问时留下的图来算。 */
export function cutPracticeNote(state: BookCutState, tool: BookMathTool, target: GridTarget, showingGuide = false,
  options: GuideOption[] = [], at: Pick<BookCutState, 'moves' | 'open'> = state): string {
  // 按住老师签后还可能接着动手。只讲定格那一刻已落下的步子，缺少当时的记录不猜。
  const actions = cutStepsAt(state, at.moves);
  if (!actions) return '没有核对到提问时的摆法。';
  if (!at.open && !actions.length) return '';
  const { mode } = tool, earlier = state.moves - state.actions.length;
  if (mode !== gridMode(state.pose)) return '';
  const [title, paper] = {
    sort: ['分类整理', '分类图'], ruler: ['测量长度', '尺图'], route: ['方向与图形', '示意图'], cards: ['卡片与点图', '操作图'],
    rows: ['逐排数方格', '方格图'], slide: ['平移方格', '方格图'], stair: ['方格切拼', '拼图'],
    groups: ['乘法分组', '点阵'], jump: ['数轴跳跃', '数轴'], share: ['实物平均分', '分物图'],
    ride: ['换乘', '换乘图'], array: ['方格分组', '圈图'],
    mark: [mode === 'mark' ? markTitles[tool.subject] : '', '圈图'],
    links: ['荷叶连线', '连线图'], petals: ['梅花染色', '梅花图'],
  }[mode];
  const view = showingGuide ? '眼前是随书讲解，孩子的' + paper + '暂时收起' : '孩子的' + paper + (at.open ? '正在显示' : '已收起');
  const intro = title + '，' + view + '。' + practiceStart(tool) + (state.seed ? '，沿用同页填过的除法表。' : isWork(tool) ? '。' : '');
  if (mode === 'links' || mode === 'petals') return intro + (actions.length ? gardenNote(tool, actions, options)
    : mode === 'links' ? '孩子还没连过线。' : '孩子还没染过花瓣。');
  if (!actions.length) {
    if (isWork(tool)) return intro + '孩子还没动手。';
    if (mode === 'array' || mode === 'mark') return intro + '孩子还没圈过。';
    if (mode === 'ride') return intro + '孩子还没开始换车。';
    if (mode === 'groups') return intro + '还没添组或拿走一组。';
    if (mode === 'jump') return intro + '还没跳过。';
    if (mode === 'share') return intro + '还没开始分。';
    if (mode === 'rows') return intro + '孩子还没点过任何一排。';
    if (mode === 'slide') return intro + rowNames(tool.moving) + '还在原位，孩子还没移过。';
    return intro + '橙色块还在起点，孩子还没动过。';
  }
  const start = Math.max(0, actions.length - 6);
  let help = '';
  const steps = actions.slice(start).map((step, i) => {
    const index = start + i;
    const move = practiceAction(tool, step, index ? actions[index - 1].pose : earlier ? undefined : gridStart(tool));
    const now = stepHelp(step, options);
    const when = now === help ? '' : '（当时' + now + '）';
    help = now;
    return when + move + (index < actions.length - 1 ? practiceResult(tool, target, step.pose, false) : '');
  });
  const before = mode === 'array' || mode === 'mark' ? circlesBeforeHelp(tool, actions, start) : '';
  const order = mode === 'ride' ? rideOrder(actions) : mode === 'share' ? dealOrder(actions) : '';
  return intro + before + '孩子最近' + steps.length + '步' + steps.join(' → ') + '。' + order
    + practiceResult(tool, target, actions.at(-1)!.pose, true);
}

/** 试做只核对眼前的小问。未划分片段的讲稿截在下一触点前，避免把相邻算式的答案也交给老师。 */
export function practiceContext(q: BookPractice, zones: readonly ZonePage[], strokes: number, compare = false) {
  const found: Zone[] = [];
  for (const sheet of zones) if (sheet.page === q.page) walkZones(sheet.zones, z => { if (z.id === q.zone) found.push(z); });
  const zone = found[0], methods = zone?.explanation?.methods, steps = methods?.[0]?.steps;
  const start = steps?.[q.start];
  if (found.length !== 1 || !methods || !steps || !start || (q.start !== 0 && !start.hit)) return;
  const hit = start.hit, next = steps.findIndex((s, i) => i > q.start && s.hit);
  const end = start.partSteps ? guideEnd(steps, q.start, 'part') : next < 0 ? steps.length : next;
  if (!end) return;
  const hintEnd = guideEnd(steps, q.start, 'hint');
  const hint = !!hintEnd && hintEnd <= end && hintEnd < (start.partSteps ? end : steps.length)
    && !steps.slice(q.start, hintEnd).some(s => s.write?.length);
  const reference = practiceReference(zone, steps.slice(q.start, end), !q.start && end === steps.length);
  // 从原图的方格数据取各排数量。老师只看切拼后的算式，很容易把原图的相邻两排数差说错。
  const grid = start.grid && zone.explanation?.grids?.[start.grid.id];
  const cut = practiceTool(zone.explanation, q.start);
  const where = `孩子选中 PDF 第${q.page}张「${zone.label}」${hit ? '的小问「' + hit + '」（仅供识别，不能用作「看」的目标）' : ''}，这道题的草稿纸上有${strokes}笔（含以前的笔迹）。`;
  // 附图保留原题，原题示范只用于核对动作发生时听过什么。新图没有随书讲解。
  const options = optionsAt(zone, q.page, q.start);
  if (compare && cut?.mode === 'slide') return {
    where: where + '孩子已换到新图。书上的手写答案属于原题。',
    cut, target: undefined, hint: false, options: [], cutOptions: options,
    reference: '新图要看只挪位置能不能排成书上左图的样子。点亮的是孩子指的那排。', prep: [],
  };
  // 共用图上的每步按当时的小问核对讲法。老师能给孩子选的仍只有当前小问的 options。
  const shared = cut?.mode === 'links' || cut?.mode === 'petals';
  const cutOptions = shared ? cut.starts.flatMap(start => start === q.start ? options : optionsAt(zone, q.page, start)) : options;
  const bands = cut?.mode === 'array' && zone.explanation && arrayBands(zone.explanation, start);
  const grouping = cut?.mode === 'array' && bands && '本问讲法按' + (bands.axis === 'row' ? '行' : '列')
    + '分，' + arrayGroups(bands.axis, cut) + '。';
  const target = cut?.mode === 'stair' && zone.explanation ? gridTarget(zone.explanation, q.start) : undefined;
  const demo = cut?.mode === 'share' && cut.demo && options.find(o => o.target.method === cut.demo);
  const part = zone.teacher?.teaching?.parts.find(p => p.hit === hit);
  const prep = (zone.teacher?.prep ?? []).filter(t => options.some(o => o.target.method === t.method));
  return {
    where: where
      + (cut ? '这个小问的草稿旁有「' + gridLabels[cut.mode] + '」。' : '')
      + (shared ? '这道题的几个小问共用一幅图，播放记录按小问分开。' : ''),
    cut, target, hint, options, cutOptions,
    reference: [
      '本小问备课核对（不代表孩子说过、写过或看过）：' + reference.slice(0, 480),
      cut && practiceStart(cut),
      grouping,
      cut?.mode === 'ride' && '第一问求总人数，共' + cut.cabins * cut.each + '人。第二问求车数，至少要'
        + Math.ceil(cut.cabins * cut.each / cut.seats) + '辆车。',
      demo && '「分一分」里的示范对应讲法' + demo.slot + '「' + demo.target.method + '」。',
      grid && '原图从上到下每排格数依次为' + grid.rows.map(([, count]) => count).join('、') + '。只供核对，留给孩子数。',
      zone.teacher?.goal && '练习目标：' + zone.teacher.goal,
      zone.teacher?.hint && '提示：' + zone.teacher.hint,
      zone.teacher?.note,
    ].filter(Boolean).join('　').slice(0, 960),
    // 纸上可讲的方法都要有备课。没有动画的解法同样可以给老师参考。
    prepared: part ? options.every(o => part.approaches.some(a => a.method === o.target.method)) : prep.length === options.length,
    prep: teachingNotes(zone, hit) ?? prep.map(t => `「${t.method}」练${t.goal}，适合${t.when}，需${t.needs}。提示：${t.hint}。留给孩子：${t.stop}。`),
  };
}

/** 动画脚本的一帧说成能指着问的动作。移动开始、进行中和落定各自对应屏上不同的图。 */
function frameWords(cue: Cue, previous: Cue | undefined, fraction: number, grids: BookExplanation['grids']): string[] {
  const words: string[] = [];
  if (cue.motion) for (const { label, from, to } of cue.motion) {
    const direction = from < to ? '向右' : '向左';
    words.push(label + (from === to ? '停在原地' : fraction === 0 ? '将' + direction + '走' : fraction === 1 ? '已' + direction + '走到位' : '正' + direction + '走'));
  }
  if (cue.sounds) words.push('标了读音' + cue.sounds.map(([word, py]) => word + '（' + py + '）').join('、'));
  if (cue.outline) words.push('描出' + cue.outline + '的边框');
  if (cue.grid) {
    const { id, cut, moves, lit } = cue.grid;
    if (cut === 'line') words.push(id + '已画出切线');
    if (cut === 'move') {
      const verb = grids?.[id]?.cut?.quarters === 0 ? '移' : '转';
      words.push(id + '切下的整块' + (fraction === 1 ? '已' + verb + '到拼合位置' : (fraction === 0 ? '刚要' : '正在') + verb + '动'));
    }
    if (cut === 'joined') words.push(id + '已拼合');
    if (moves?.length) {
      const old = new Map((previous?.grid?.id === id ? previous.grid.moves ?? [] : []).map(m => [m[0], m]));
      const steady = moves.length === old.size && moves.every(([i, x, y]) => old.get(i)?.[1] === x && old.get(i)?.[2] === y);
      words.push(id + (steady || fraction === 1 ? '的方格已移到位' : fraction === 0 ? '的方格将开始移动' : '的方格正在移动'));
    }
    if (lit?.length) words.push(`${id}有 ${lit.length} 格被标亮`);
  }
  if (cue.light?.length) words.push('标亮了' + cue.light.join('、'));
  if (cue.links?.length) words.push('已经连好' + cue.links.map(([a,b]) => a + '到' + b).join('、'));
  if (cue.tint?.length) words.push('已涂红' + cue.tint.join('、'));
  if (cue.groups) {
    const { each, from } = cue.groups, count = groupsAt(cue.groups, fraction);
    words.push(`每组 ${each} 个，` + (from === count ? `图上有 ${count} 组` : `图上从 ${from} 组变成 ${count} 组`));
  }
  if (cue.jump) words.push(`从${cue.jump.from}指向${cue.jump.to}的箭头写着「${cue.jump.label}」`);
  return words;
}

export function bookGuideContext(p: BookGuidePosition, base: string, sha: string, pages: readonly BookPage[], zones: readonly ZonePage[], practice?: BookPractice): { note: PageNote; progress: string[]; choices: string[]; options: GuideOption[] } | undefined {
  const sheet = pages.find(pg => pg.n === p.page);
  const picked = zones.find(pg => pg.page === p.page);
  if (p.base !== base || !sheet || !picked || kidBookLines(sha, pages, zones).revision !== p.revision) return;
  const matches: Zone[] = [];
  walkZones(picked.zones, z => { if (z.id === p.id) matches.push(z); });
  const zone = matches[0], method = zone?.explanation?.methods.find(m => m.id === p.method);
  const cue = method?.steps[p.step];
  if (matches.length !== 1 || !method || !cue || p.from > p.step) return;
  const original = zone.explanation!.methods[0];
  const hit = method.forHit ?? (method.startsByHit ? method.steps[p.from]?.hit : undefined);
  const origin = p.origin ?? practice?.start ?? (method === original ? p.from : hit ? original.steps.findIndex(s => s.hit === hit) : 0);
  if (practice && (!p.closed || p.id !== practice.zone || p.page !== practice.page || origin !== practice.start)) return;
  const options = optionsAt(zone, p.page, origin, p);
  if (!options.some(o => o.target.method === method.id && o.target.from === p.from)) return;
  const end = p.clip ? guideEnd(method.steps, p.from, p.clip) : method.steps.length;
  if (!end || p.step >= end || (p.done && p.step !== end - 1)) return;
  const seen = method.steps.slice(p.from, p.step + 1);
  const entry = seen[0].hit ?? seen[0].grid?.id ?? original.steps[origin]?.hit;
  const where = (sheet.printed === null ? '' : `课本第 ${sheet.printed} 页，`) + `PDF 第 ${p.page} 张，${zone.label}，${method.topic ? method.topic + '，' : ''}讲法「${method.name}」`;
  const progress = [
    ...(p.clip ? [p.clip === 'peek' ? '本次只播放观察段，后面的提示和示范没有播放。' :
      p.clip === 'hint' ? '本次只播放提示，后面的示范没有播放。' : '本次只播放点中的小问。'] : []),
    `${where}。${p.closed ? '孩子已收起讲解。' : ''}这次从第 ${p.from + 1} 步${entry ? '（' + entry + '）' : ''}点入，${p.done ? '已播完，最后一步是第 ' + (p.step + 1) + ' 步' : '停在第 ' + (p.step + 1) + ' 步'}。本段共 ${end - p.from} 步，整份讲法共 ${method.steps.length} 步。`,
    `${p.closed ? '收起前的字幕' : '定格步骤的字幕'}「${cue.caption ?? cue.say}」。${p.audio ? '这一步播放了配音。' : '这一步只显示字幕。'}`,
  ];
  // 整组按播放进度逐个标亮。琴键里的黑键、白键等其他框仍跟着本步一起亮。
  const script = zone.explanation!, array = script.array;
  const active = seen.slice().reverse().find(s => s.tool);
  const mark = active?.tool?.kind === 'mark' && p.step < method.steps.indexOf(active) + (active.partSteps ?? method.steps.length)
    ? active.tool : undefined;
  const lit = markedLightAt(method, p.from, p.step, p.fraction) ?? cue.light ?? [];
  const marking = lit.length < (cue.light?.length ?? 0);
  const light = lit.filter(name => !array?.rows.includes(name) && !array?.columns.includes(name) && !mark?.items.includes(name));
  const petals = petalsAt(script, method, p.from, p.step, p.fraction);
  const frame = frameWords({ ...cue, light, tint: petals ? undefined : cue.tint, links: guideLinks(method.steps, p.from, p.step, p.clip) },
    seen.at(-2), p.fraction, script.grids);
  // 箭头名可能只是「下1」「下2」。从本问给的起点逐跳还原，提示结束后留给孩子的下一跳不算进去。
  const first = seen[0];
  if (cue.jump && first.tool?.kind === 'jump' && seen.length <= (first.partSteps ?? seen.length)) {
    const path = [first.tool.start];
    for (const s of seen) if (s.jump && (s !== cue || p.fraction === 1 || p.done))
      path.push(path.at(-1)! + Number(s.jump.label.replace('−', '-')));
    frame.push(path.length > 1 ? '本段已演示的跳法是' + path.join(' → ') : '示范从' + first.tool.start + '起跳');
  }
  if (cue.share) frame.push('示范分' + cue.share.total + '个' + itemName(cue.share.item) + '，'
    + pileWords(cue.share.total, shareAt(method.steps, p.step, p.fraction)));
  const ride = rideAt(script, method, p.step, p.fraction);
  const clip = p.clip === 'hint' ? '提示' : p.clip === 'peek' ? '观察段' : '示范';
  if (mark) {
    const indices = lit.map(name => mark.items.indexOf(name)).filter(i => i >= 0);
    if (indices.length || marking) frame.push(markSubjects[mark.subject] + clip + '中，'
      + (indices.length ? '标亮' + markNames(mark, indices) : '刚要开始标亮'));
  }
  if (petals) frame.push('梅花' + clip + '中，' + (paintWords(petals.printed, petals.paint, false, petals.size) || '还没有染红的花瓣'));
  const shown = array && arrayAt(script, method, p.from, p.step, p.fraction);
  if (array && shown?.bands.length) frame.push('方格' + clip + '中，标亮' + bandNames(shown.axis, shown.bands)
    + '，' + arrayGroups(shown.axis, { height: array.rows.length, width: array.columns.length }, shown.bands.length));
  if (ride) frame.push('换乘' + clip + '中，' + rideWords(ride.tool, ride.pose));
  // 同一步先圈后写。只暂缓这一步的答案，前面写过的格子仍能看到。
  const grouping = cue.groups && groupsAt(cue.groups, p.fraction) !== cue.groups.to;
  const work = workAt(method.steps, p.from, p.step, p.fraction);
  if (work) frame.push('教具' + clip + '中，' + workWords(work.tool, work.values));
  const written = marking || grouping || work?.moving ? seen.slice(0, -1) : seen;
  const fills = new Map(written.flatMap(s => (s.write ?? []).map(w => [w.at, w.text] as const)));
  for (const [at, value] of fills) {
    const n = zone.regions?.findIndex(r => r.id === at) ?? -1;
    frame.push(`${n >= 0 ? '第 ' + (n + 1) + ' 格' : at}已示范写入 ${value}`);
  }
  for (const s of seen) if (s.paper) frame.push('题下白纸已写「' + s.paper + '」');
  if (!fills.size && method.steps.slice(p.from + written.length).some(s => s.write?.length)) frame.push('本次讲解还没往答案格里写数');
  if (frame.length) progress.push((p.closed ? '收起前的' + clip + '中，' : '定格画面上，') + frame.join('，') + '。');
  // 连播可能已经走到下一幅图；备课跟着当前步骤，而非最初点入的图。
  let at = p.step;
  while (at >= 0 && !method.steps[at].hit) at--;
  const part = method.forHit ?? method.steps[at]?.hit ?? original.steps[origin]?.hit;
  const prep = teachingNotes(zone, part);
  const firstStep = prep && !method.forHit && at >= 0 ? at : 0;
  const nextStep = prep && !method.forHit ? method.steps.findIndex((s, i) => i > firstStep && !!s.hit) : -1;
  const scriptPart = method.steps.slice(firstStep, nextStep < 0 ? undefined : nextStep);
  const note = {
    id: ['讲解', p.revision, p.page, encodeURIComponent(p.id), encodeURIComponent(p.method), ...(prep ? [encodeURIComponent(part!)] : [])].join('/'),
    name: where + (prep ? '「' + part + '」' : '') + '的完整备课讲稿',
    text: ['孩子这次看到的范围以本轮播放进度为准。', ...(prep ?? []), ...scriptPart.map((s, i) =>
      `第 ${firstStep + i + 1} 步　${s.say}${s.caption && s.caption !== s.say ? '（字幕「' + s.caption + '」）' : ''}`)],
  };
  // 讲法可能只为一道小问编过。按目前讲法所属的组和小问给老师列出选择，孩子端点开时还要再核对。
  const other = options.some(o => o.target.method !== method.id);
  const choices = p.closed ? [] : ['再听一遍'];
  if (!p.closed && other) choices.unshift('换个讲法');
  if (!p.closed && (p.clip === 'hint' || p.clip === 'peek')) choices.unshift('讲一讲');
  return { note, progress, choices, options };
}
