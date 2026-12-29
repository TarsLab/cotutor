/**
 * 日记与档案的纯函数(《obsidian仓库设计.md》§3 / §6 / §7):vault 是长期记忆,机器只新建或追加,形状由这里保证。
 *  - 记账:老师回「## 记账」段(sections.ts 解析),应用按话题渲染成日记里的一段 `## 学科 · 话题名`:
 *    孩子问的话总是记(callout,一行一问;老师挑的 asked 核对过才用,没有就由 tidyQuestions 筛);摘要 + 星 + 教材单元链接 + 课包 id、`骨架:` 行只在话题打分 ≥ keepScore 时有;
 *    `- 观察:` 行是上下文包「最近观察」的来源——家长在 Obsidian 里改一句、删一行,下次对话就变(观察的真相在日记,账本 jsonl 退役)。
 *  - 抽取:`extractObservations` 从最近几天的日记抽「- 观察:」行(按 H2 的学科过滤)。
 *  - 老师(LLM)不直接写 vault 文件;`bookkeepingPrompt` 是记账任务的消息正文,教材目录(册#节)列在里面让它原样挑。
 */
import { bookMark } from './vault-notes.ts';
import type { Bookkeeping, BookkeepingEntry, ConversationMessage } from '../schema/index.ts';
import { threads } from '../schema/index.ts';

export interface DiaryTopic {
  /** H2 的前半:学科(老师没配学科就用显示名) */
  subject: string;
  /** H2 的后半:话题名 */
  name: string;
  /** 孩子在这个话题里说的话,原话 */
  questions: string[];
  /** 家长打的星;没打 = undefined */
  rating?: number;
  /** 打分够时才有:摘要、骨架、教材单元(wikilink 目标「册#节」) */
  summary?: string;
  steps?: string;
  textbook?: string;
  /** 这个话题里做出来的课包 id */
  bundles: string[];
  observations: string[];
}

/** 孩子在这个话题里说的话:from: kid、不是「继续」/ 交答案这种动作、非空;多行并成一行 */
export function kidQuestions(messages: readonly Pick<ConversationMessage, 'job' | 'from' | 'thread' | 'text' | 'action' | 'via' | 'enter' | 'backMinutes'>[], thread: string): string[] {
  const ths = threads(messages);
  const out: string[] = [];
  messages.forEach((m, i) => {
    // 首页的按钮、方砖发的是按钮上的字,不是孩子说的;进门那条也是
    if (ths[i] !== thread || m.from !== 'kid' || m.action || m.enter || m.backMinutes !== undefined || m.via) return;
    const text = m.text.replace(/\s+/g, ' ').trim();
    if (text && text !== '继续') out.push(text);
  });
  return out;
}

/** 语气词与称呼:转写里只剩这些的不算孩子问的 */
const FILLER = /[嗯呃啊哦噢喔唉哎诶欸额呀吧呢嘛哈]|(?:语文|数学|英语)?老师/g;

/**
 * 老师没挑「孩子问」(或挑的都对不上)时,从孩子的话里筛:去掉标点、语气词与称呼后不到四个字的、和前面重复的不要,最多 max 句。
 * 语音转写里「嗯,老师,呃」「语文老师。」这种碎句不进日记;孩子的原话全在 workspace 的录像里。
 */
export function tidyQuestions(said: readonly string[], max = 5): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of said) {
    const core = s.toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '').replace(FILLER, '');
    if (Array.from(core).length < 4 || seen.has(core)) continue;
    seen.add(core);
    out.push(s);
    if (out.length >= max) break;
  }
  return out;
}

/** 这个话题里做出来的课包(消息的 artifacts) */
export function threadBundles(messages: readonly Pick<ConversationMessage, 'job' | 'from' | 'thread' | 'artifacts'>[], thread: string): string[] {
  const ths = threads(messages);
  const out = new Set<string>();
  messages.forEach((m, i) => {
    if (ths[i] === thread) for (const a of m.artifacts) out.add(a);
  });
  return [...out];
}

/** 把记账段的一条与索引里的话题拼成日记的素材;打分不够就丢掉摘要与骨架(老师多写了也不进)。questions = 调用方挑好的孩子问(缺省照抄孩子的话) */
export function diaryTopic(
  index: { messages: readonly Pick<ConversationMessage, 'job' | 'from' | 'thread' | 'text' | 'action' | 'artifacts'>[]; ratings: Record<string, number> },
  entry: BookkeepingEntry,
  opts: { book?: string; subject: string; keepScore: number; questions?: string[] },
): DiaryTopic {
  const rating = index.ratings[entry.thread];
  const keep = rating !== undefined && rating >= opts.keepScore;
  const link = entry.textbook?.trim().replace(/^\[\[|\]\]$/g, '');
  return {
    subject: opts.subject,
    name: (opts.book ? bookMark(opts.book) + ' ' : '') + entry.name.trim(),
    questions: opts.questions ?? kidQuestions(index.messages, entry.thread),
    rating,
    ...(keep && entry.summary ? { summary: entry.summary.trim() } : {}),
    ...(keep && entry.steps ? { steps: entry.steps.trim() } : {}),
    ...(keep && link && (!opts.book || link.startsWith(opts.book + '#')) ? { textbook: link } : {}),
    bundles: keep ? threadBundles(index.messages, entry.thread) : [],
    observations: entry.observations.map((o) => o.trim()).filter(Boolean),
  };
}

const stars = (n: number | undefined): string => (n ? '★'.repeat(n) : '');

/** 一个话题在日记里的一段;什么都没有(没问、没摘要、没观察)→ null,日记不出现它 */
export function renderDiaryBlock(t: DiaryTopic): string | null {
  const lines: string[] = [`## ${t.subject} · ${t.name}`];
  if (t.questions.length) {
    lines.push('', '> [!question] 孩子问', ...t.questions.map((q) => `> ${q}`));
  }
  if (t.summary) {
    const tail = [stars(t.rating), t.textbook ? `→ [[${t.textbook}]]` : '', t.bundles.length ? `课包 ${t.bundles.join('、')}` : ''].filter(Boolean).join(' ');
    lines.push('', `${t.summary}${tail ? ` ${tail}` : ''}`);
    if (t.steps) lines.push(`骨架:${t.steps}`);
  }
  if (t.observations.length) lines.push('', ...t.observations.map((o) => `- 观察:${o}`));
  if (lines.length === 1) return null;
  return `${lines.join('\n')}\n`;
}

/** 从日记里摘掉一段(删话题时):按记账时追加的原文找;家长改过那段就找不到,返回 null,不动 */
export function removeDiaryBlock(existing: string, block: string): string | null {
  const want = block.trim();
  const i = existing.indexOf(want);
  if (!want || i < 0) return null;
  const out = `${existing.slice(0, i).replace(/\s+$/, '')}\n\n${existing.slice(i + want.length).replace(/^\s+/, '')}`.trim();
  return out ? `${out}\n` : '';
}

/** 追加到当天的日记:文件不在就是这一段;在就空一行接上(家长自己写的行永不动) */
export function appendDiary(existing: string | null, block: string): string {
  if (!existing || !existing.trim()) return block;
  return `${existing.replace(/\s+$/, '')}\n\n${block}`;
}

const H2 = /^##\s+(.+?)\s*$/;
const OBS = /^-\s*观察[:：]\s*(.+?)\s*$/;

/** 日记里明确写了别册的段落，最近观察和同名课的讲法都要跳过。 */
export function otherTextbook(heading: string, book?: string): boolean {
  const mark = /^## .*? · (【课本·[^】]+】)/.exec(heading)?.[1];
  return Boolean(book && mark && mark !== bookMark(book));
}

/**
 * 上下文包的 recent:最近几天日记里的「- 观察:」行,按日期升序取最后 n 条。
 * 段的 H2 是「学科 · 名」时按学科过滤(subject 没配 → 全量);不在任何 H2 下的(家长写在文件头的)总是算。
 */
export function extractObservations(diaries: readonly { date: string; text: string }[], opts: { subject?: string; book?: string; n: number }): { date: string; claim: string }[] {
  const out: { date: string; claim: string }[] = [];
  for (const d of [...diaries].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))) {
    let subject: string | null = null;
    let otherBook = false;
    let fence = false;
    for (const line of d.text.split('\n')) {
      if (/^\s*```/.test(line)) fence = !fence;
      if (fence) continue;
      const h = H2.exec(line);
      if (h) {
        otherBook = otherTextbook(line, opts.book);
        subject = h[1].split(/\s+·\s+/)[0].trim();
        continue;
      }
      const m = OBS.exec(line);
      if (!m) continue;
      if (otherBook) continue;
      if (opts.subject && subject !== null && subject !== opts.subject) continue;
      out.push({ date: d.date, claim: m[1] });
    }
  }
  return out.slice(-opts.n);
}

/** 教材目录的可引用条目:每册文件的每个 H2 → 「册#节标题」(wikilink 的目标;文件名不带 .md) */
export function textbookHeadings(files: readonly { name: string; text: string }[]): string[] {
  const out: string[] = [];
  for (const f of files) {
    const book = f.name.replace(/\.md$/, '');
    let fence = false;
    for (const line of f.text.split('\n')) {
      if (/^\s*```/.test(line)) fence = !fence;
      if (fence) continue;
      const h = H2.exec(line);
      if (h) out.push(`${book}#${h[1]}`);
    }
  }
  return out;
}

/** 日记里最近 days 天的文件名(含今天) */
export function recentDiaryDates(today: string, days: number): string[] {
  const [y, m, d] = today.split('-').map(Number);
  const out: string[] = [];
  for (let i = 0; i < days; i++) {
    const t = new Date(y, m - 1, d - i);
    out.push(`${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`);
  }
  return out;
}

/**
 * 记账任务的消息正文(上下文包由 runner 照常拼在前面;这轮 resume 那个话题的会话,老师记得聊了什么)。
 * 打分够:要 name / textbook / asked / summary / steps / observations;不够或没打:只要 name / textbook / asked / observations。
 * memory = 这个话题记进记忆还在的几行、记满了没记上的几条(commit.ts 的 threadMemory):有就请老师对一遍,
 * 后来聊的推翻了的删、改。2026-12-06 孩子说「妈妈打我」,十几分钟后说「我在表演」,前面记的那条没人回头改。
 */
export function bookkeepingPrompt(opts: {
  book?: string; thread: string; rating?: number; keepScore: number; headings: string[];
  /** 照片数用于摘要；数学作业还可能接着以前的照片做口头订正。 */
  photos?: number; mathHomework?: boolean; directAnswers?: boolean;
  memory?: { lines: readonly string[]; over: readonly string[] };
}): string {
  const keep = opts.rating !== undefined && opts.rating >= opts.keepScore;
  const graded = opts.rating === undefined ? '家长还没打分' : `家长打了 ${opts.rating} 星${keep ? '' : `(不到 ${opts.keepScore} 星,摘要不进日记)`}`;
  const review = Boolean(opts.memory?.lines.length);
  const lines = [
    `学习结束,给刚才这个话题记账(话题 ${opts.thread},${graded})。${review ? '回一段「## 记账」,记忆要删、要改再加一段「## 记忆」' : '只回一段「## 记账」'},别的一个字都不用写,不用工具:`,
    '',
    ...(opts.book ? ['这次用《' + opts.book + '》，只记这一册的课和进度。'] : []),
    ...(opts.mathHomework ? ['观察和记忆里分清口答和纸面。旧照片看不到后来的修改，不能据此说孩子没改、归为习惯或建议重拍。'] : []),
    ...(opts.directAnswers ? ['选了「直接给答案」的那批照片，答案是老师示范的。只凭孩子自己的作答判断他会不会。'] : []),
    '## 记账',
    `- thread: ${opts.thread}`,
    '  name: 这个话题叫什么(不超过 12 字,像日记里的小标题)',
    opts.headings.length ? '  textbook: 属于哪册哪节——从下面的教材目录里挑一条原样抄;都不是就不写这行' : '  textbook: 属于哪册哪节,写成「册#节」;认不出就不写这行',
    '  asked:',
    '    - 孩子在这个话题里问的、说的,挑 1–3 句以后还值得看的,照他的原话抄,可以只抄其中一截(语音转写有错字也照抄;明显是机器听岔的那句不挑;没有就不写 asked)',
    ...(keep ? [`  summary: 一到三句,讲了什么、难点在哪、孩子哪里卡住${opts.photos ? ';这个话题里有 ' + opts.photos + ' 张作业照片,把你认出的册子 / 页 / 题号 / 题面写成文字(日记不存图、不写照片路径)' : ''}`, '  steps: 讲解的骨架,一行,步骤用 → 连'] : []),
    '  observations:',
    '    - 关于孩子、值得别的老师下次知道的一句话(0–3 条;没有就不写 observations)。孩子的话是机器听写的:同音字、听岔的词是机器的错,不写「他把某字说成某字」「同音字分不清」这类',
  ];
  if (opts.headings.length) lines.push('', '教材目录:', ...opts.headings.map((h) => `- ${h}`));
  if (review) {
    lines.push('', '这个话题记进了记忆:', ...opts.memory!.lines.map((l) => `- ${l}`));
    if (opts.memory!.over.length) lines.push('', '记满了、没记上的:', ...opts.memory!.over.map((l) => `- ${l}`));
    lines.push(
      '',
      '对一遍记进去的。后来聊的推翻了哪条,就删掉或改掉:',
      '- 后来说是演的、开玩笑的。',
      '- 照片认错了,或者你看错了页。',
      '- 只凭一两句就说「他会……」。',
      ...(opts.memory!.over.length ? ['没记上的哪条更要紧,就把记了的一条改成它。'] : []),
      '',
      '## 记忆',
      '- 删:原话',
      '- 改:原话 → 新的',
      '',
      '原话照上面那一行抄。孩子的记忆那几行带着「孩子:」,写成 `- 孩子:删:原话`。都对就不写「## 记忆」。',
    );
  }
  return lines.join('\n');
}

/** 记账段里对上这个话题的那条(老师只该回一条;thread 写错了但只有一条也认) */
export function entryFor(b: Bookkeeping, thread: string): BookkeepingEntry | null {
  return b.entries.find((e) => e.thread === thread) ?? (b.entries.length === 1 ? { ...b.entries[0], thread } : null);
}
