/** 把随书讲解的定格位置还原成老师本轮能读的讲稿和书页状态。只从这节课同版的资源取文字，跳过的步骤只作备课。 */
import { guideEnd, walkZones, type BookExplanation, type BookGuidePosition, type BookPage, type BookPractice, type Zone, type ZonePage } from '../../schema/index.ts';
import { kidBookLines } from '../../memory/textbook-zones.ts';
import type { PageNote } from './board-pack.ts';

type Cue = BookExplanation['methods'][number]['steps'][number];

/** 选题只给眼前这道题的备课短句，孩子尚未听讲时不把整篇示范冒充本轮进度。 */
export function practiceContext(q: BookPractice, zones: readonly ZonePage[], strokes: number) {
  const sheet = zones.find(pg => pg.page === q.page);
  if (!sheet) return;
  const found: Zone[] = [];
  walkZones(sheet.zones, z => { if (z.id === q.zone) found.push(z); });
  const zone = found[0], first = zone?.explanation?.methods[0];
  if (!first?.steps[q.start]) return;
  const hit = first.steps[q.start].hit;
  return {
    where: `孩子选中 PDF 第${q.page}张「${zone.label}」${hit ? '的「' + hit + '」' : ''}，这道题的草稿纸上有${strokes}笔（含以前的笔迹）。`,
    prep: (zone.teacher?.prep ?? []).map(t =>
      `「${t.method}」练${t.goal}，适合${t.when}，需${t.needs}。提示：${t.hint}。留给孩子：${t.stop}。`),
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

export function bookGuideContext(p: BookGuidePosition, base: string, sha: string, pages: readonly BookPage[], zones: readonly ZonePage[]): { note: PageNote; progress: string[] } | undefined {
  const sheet = pages.find(pg => pg.n === p.page);
  const picked = zones.find(pg => pg.page === p.page);
  if (p.base !== base || !sheet || !picked || kidBookLines(sha, pages, zones).revision !== p.revision) return;
  const matches: Zone[] = [];
  walkZones(picked.zones, z => { if (z.id === p.id) matches.push(z); });
  const zone = matches[0], method = zone?.explanation?.methods.find(m => m.id === p.method);
  const cue = method?.steps[p.step];
  if (matches.length !== 1 || !method || !cue || p.from > p.step) return;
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
  return { note, progress };
}
