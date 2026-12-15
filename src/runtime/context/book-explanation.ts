/** 把随书讲解的定格位置还原成老师本轮能读的讲稿和书页状态。只从这节课同版的资源取文字，跳过的步骤只作备课。 */
import { guideEnd, walkZones, type BookExplanation, type BookGuidePosition, type BookPage, type BookPractice, type Zone, type ZonePage } from '../../schema/index.ts';
import { kidBookLines } from '../../memory/textbook-zones.ts';
import type { PageNote } from './board-pack.ts';

type Cue = BookExplanation['methods'][number]['steps'][number];
type Help = 'hint' | 'example';

/** 开始与播完分开说。比如提示已播完，随后又打开了示范，不能把示范也说成看完。 */
export function practiceProgress(started?: Help, done?: Help): string {
  const name = (help: Help) => help === 'hint' ? '提示' : '示范讲解';
  const finished = done ? '本话题这个小问已播完' + name(done) + '。' : '';
  return finished + (started && started !== done ? '本话题这个小问已开始过' + name(started) + '，不一定看完。' : '');
}

/** 只用孩子这次的原话认明确求助。单交草稿、说得含糊时，是否卡住仍由老师看图判断。
 * 提示没有单独编好时先让老师口头引导。孩子点名要听哪一段，随时可以重听。 */
export function practiceOffer(text: string, hint: boolean, started?: Help, done?: Help): {
  next: Help | null; automatic: boolean; holdHelp?: true;
} {
  const words = text.replace(/[\s「」“”]/gu, '');
  const none = { next: null, automatic: false };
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
  const solo = /((自己|独立)(先|再|来)?|让我)(来|试(一?试)?看?|想(一?想)?|做(一?做)?|算(一?算)?|讲(一?讲)?)(一下|一会儿?)?[吧呀啊]?$/u.test(intent)
    && !/不(想|会|能|要|敢|愿意)(自己|独立|让我)/u.test(intent);
  if (solo || /(?:别|不要|不用|不需要)(?:给我|给)?(?:提示|提醒|讲|帮|告诉)|先到这|不做了/u.test(intent))
    return { ...none, holdHelp: true as const };
  const again = /还是(不会|不懂|没懂|不明白|不知道)|仍然不会/u.test(words);
  const declined = /先别|不要|不用|不想|不需要|别给|别讲|先到这|不做了/u.test(last);
  const explaining = /我来讲|我会了|我懂了|明白了|算出来了|做完了|不会(说|讲|解释)|怎么(说|讲|解释)|说不清|看不清/u.test(words);
  if (done === 'example' || declined || explaining) return none;
  const showExample = done === 'hint' || started === 'example' || (!hint && again);
  const next: Help | null = showExample ? 'example' : hint ? 'hint' : null;
  const stuck = again || /(?<!会)不会(了|做|算|写|呀|啊|呢|[，。？！,.!?]|$)|不知道(从哪|怎么|该怎么)|卡住|想不出来|做不出|算不出|帮帮我/u.test(words);
  return { next, automatic: !!next && stuck };
}

export function practiceOfferNote({ next, automatic, holdHelp }: ReturnType<typeof practiceOffer>, hint: boolean): string {
  if (holdHelp) return '孩子要自己试或先停下。本轮不弹帮助气泡，不标出建议。';
  if (!next) return '本轮不标出建议按钮。';
  if (automatic) return '本轮应用会在你说完后标出「' + (next === 'hint' ? '给点提示' : '讲一讲') + '」，孩子点了才放。';
  const buttons = hint ? '「给点提示」「讲一讲」' : '「讲一讲」';
  return '要标出建议，本小问只可用 [[建议 ' + (next === 'hint' ? '提示' : '讲解') + ']]。想让孩子自己选，气泡可选' + buttons + '。';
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

/** 试做只核对眼前的小问。未划分片段的讲稿截在下一触点前，避免把相邻算式的答案也交给老师。 */
export function practiceContext(q: BookPractice, zones: readonly ZonePage[], strokes: number) {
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
  const prep = (zone.teacher?.prep ?? []).filter(t => {
    const method = methods.find(m => m.id === t.method);
    return method && (!method.forHit || method.forHit === hit);
  });
  return {
    where: `孩子选中 PDF 第${q.page}张「${zone.label}」${hit ? '的「' + hit + '」' : ''}，这道题的草稿纸上有${strokes}笔（含以前的笔迹）。`,
    hint,
    reference: [
      '本小问备课核对（不代表孩子说过、写过或看过）：' + reference.slice(0, 480),
      grid && '原图从上到下每排格数依次为' + grid.rows.map(([, count]) => count).join('、') + '。只供核对，留给孩子数。',
      zone.teacher?.goal && '练习目标：' + zone.teacher.goal,
      zone.teacher?.hint && '提示：' + zone.teacher.hint,
      zone.teacher?.note,
    ].filter(Boolean).join('　').slice(0, 960),
    prep: prep.map(t => `「${t.method}」练${t.goal}，适合${t.when}，需${t.needs}。提示：${t.hint}。留给孩子：${t.stop}。`),
  };
}

/** 动画脚本的一帧说成能指着问的动作。移动开始、进行中和落定各自对应屏上不同的图。 */
function frameWords(cue: Cue, previous: Cue | undefined, fraction: number): string[] {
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
    if (cut === 'move') words.push(id + (fraction === 0 ? '切下的整块刚要转动' : fraction < 1 ? '切下的整块正在转动' : '切下的整块已转到拼合位置'));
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
  if (cue.groups) words.push(`每组 ${cue.groups.each} 个，图上从 ${cue.groups.from} 组变成 ${cue.groups.to} 组`);
  if (cue.jump) words.push(`从${cue.jump.from}指向${cue.jump.to}的箭头写着「${cue.jump.label}」`);
  return words;
}

export function bookGuideContext(p: BookGuidePosition, base: string, sha: string, pages: readonly BookPage[], zones: readonly ZonePage[], practice?: BookPractice): { note: PageNote; progress: string[]; choices: string[] } | undefined {
  const sheet = pages.find(pg => pg.n === p.page);
  const picked = zones.find(pg => pg.page === p.page);
  if (p.base !== base || !sheet || !picked || kidBookLines(sha, pages, zones).revision !== p.revision) return;
  const matches: Zone[] = [];
  walkZones(picked.zones, z => { if (z.id === p.id) matches.push(z); });
  const zone = matches[0], method = zone?.explanation?.methods.find(m => m.id === p.method);
  const cue = method?.steps[p.step];
  if (matches.length !== 1 || !method || !cue || p.from > p.step) return;
  if (practice) {
    const original = zone.explanation?.methods[0];
    if (!p.closed || p.id !== practice.zone || p.page !== practice.page || !original?.steps[practice.start]) return;
    if (method === original && p.from !== practice.start) return;
    if (method.forHit && original.steps[practice.start].hit !== method.forHit) return;
  }
  const end = p.clip ? guideEnd(method.steps, p.from, p.clip) : method.steps.length;
  if (!end || p.step >= end || (p.done && p.step !== end - 1)) return;
  const seen = method.steps.slice(p.from, p.step + 1);
  const entry = seen[0].hit ?? seen[0].grid?.id;
  const where = (sheet.printed === null ? '' : `课本第 ${sheet.printed} 页，`) + `PDF 第 ${p.page} 张，${zone.label}，${method.topic ? method.topic + '，' : ''}讲法「${method.name}」`;
  const progress = [
    ...(p.clip ? [p.clip === 'hint' ? '本次只播放提示，后面的示范没有播放。' : '本次只播放点中的小问。'] : []),
    `${where}。${p.closed ? '孩子已收起讲解。' : ''}这次从第 ${p.from + 1} 步${entry ? '（' + entry + '）' : ''}点入，${p.done ? '已播完' : '停在第 ' + (p.step + 1) + ' 步'}，共 ${method.steps.length} 步。`,
    `${p.closed ? '收起前的字幕' : '定格步骤的字幕'}「${cue.caption ?? cue.say}」。${p.audio ? '这一步播放了配音。' : '这一步只显示字幕。'}`,
  ];
  const frame = frameWords(p.clip ? { ...cue, links: cue.links?.filter(([from]) => from === entry) } : cue, seen.at(-2), p.fraction);
  const fills = new Map(seen.flatMap(s => (s.write ?? []).map(w => [w.at, w.text] as const)));
  for (const [at, value] of fills) {
    const n = zone.regions?.findIndex(r => r.id === at) ?? -1;
    frame.push(`${n >= 0 ? '第 ' + (n + 1) + ' 格' : at}已示范写入 ${value}`);
  }
  for (const s of seen) if (s.paper) frame.push('题下白纸已写「' + s.paper + '」');
  if (!fills.size && method.steps.slice(p.step + 1).some(s => s.write?.length)) frame.push('本次讲解还没往答案格里写数');
  if (frame.length) progress.push((p.closed ? '收起前的示范中，' : '定格画面上，') + frame.join('，') + '。');
  const note = {
    id: ['讲解', p.revision, p.page, encodeURIComponent(p.id), encodeURIComponent(p.method)].join('/'),
    name: where + '的完整备课讲稿',
    text: ['孩子这次看到的范围以本轮播放进度为准。', ...method.steps.map((s, i) =>
      `第 ${i + 1} 步　${s.say}${s.caption && s.caption !== s.say ? '（字幕「' + s.caption + '」）' : ''}`)],
  };
  // 讲法可能只为一道小问编过。按目前讲法所属的组和小问给老师列出选择，孩子端点开时还要再核对。
  const hit = method.forHit ?? method.steps[p.from].hit;
  const other = zone.explanation!.methods.some(m => m !== method && m.topic === method.topic && (!m.forHit || m.forHit === hit));
  const choices = p.closed ? [] : ['再听一遍'];
  if (!p.closed && p.clip === 'hint') choices.unshift('讲一讲');
  else if (!p.closed && other) choices.unshift('换个讲法');
  return { note, progress, choices };
}
