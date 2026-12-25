/** 家庭教材的收件、选册、体检与分块包导入。制作 CLI 随独立的 textbook-zone 安装。 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { lessonName } from '../../chalk/index.ts';
import { listBooks } from '../../memory/textbook-pdf.ts';
import { memberMessage, MemberRequestError } from '../member/client.ts';
import { fetchGradeAudio } from '../member/grade-audio.ts';
import { fetchZonePack } from '../textbook-download.ts';
import { installZonePack } from '../../memory/textbook-install.ts';
import { pickBookZones, type BookLesson, type Workspace } from '../../schema/index.ts';
import { loadBook } from '../textbook-editor.ts';
import { adoptCommand, inboxCommand } from './textbook-inbox.ts';
import { UsageError, loadWorkspace, redactDeep, redactHome } from '../workspace.ts';

/** 一册:名字是文件名或文件名里的一段(「数学」「语文二年级上册」);对不上、对上好几本都说清楚 */
async function matchFile(ws: Workspace, name: string): Promise<string> {
  const names = await listBooks(ws.paths.textbooks, null);
  if (!names.length) throw new UsageError(`${redactHome(ws.paths.textbooks)} 里没有课本 PDF`);
  const hit = names.includes(name) ? [name] : names.filter((n) => n.includes(name));
  if (hit.length !== 1) throw new UsageError(hit.length ? `「${name}」对上好几本:${hit.join('、')},写全一点` : `教材里没有名字带「${name}」的课本(有:${names.join('、')})`);
  return hit[0];
}

export async function listCommand(ws: Workspace, name?: string): Promise<{ books: { file: string; sha: string; layout: string; pages: number; vaultPages: number; lessons: { title: string; printed: [number, number]; pages: [number, number]; zones: 'vault' | 'rules' | 'mixed'; depth: number }[] }[] }> {
  const files = name ? [await matchFile(ws, name)] : await listBooks(ws.paths.textbooks, null);
  const out = [];
  for (const f of files) {
    const b = await loadBook(ws, f);
    if (!b) throw new UsageError(`课本《${f}》读不出来`);
    const depth = (l: BookLesson): number => (l.parent ? 1 + depth(b.index.lessons.find((x) => x.title === l.parent) ?? { ...l, parent: undefined }) : 0);
    out.push({
      file: b.file, sha: b.index.sha, layout: b.index.layout, pages: b.index.pages.length, vaultPages: Object.keys(b.zones.vault).length,
      lessons: b.index.lessons.map((l) => {
        const ns = Array.from({ length: l.pages[1] - l.pages[0] + 1 }, (_, k) => l.pages[0] + k);
        return { title: lessonName(b.index.lessons, l), printed: [l.from, l.to] as [number, number], pages: l.pages, zones: pickBookZones(b.index, b.zones, ns).which, depth: depth(l) };
      }),
    });
  }
  return { books: out };
}

/** 没登录、没开通、已到期这类会员服务的答复只报一句原因，不当内部错误打出堆栈。 */
function refused(e: unknown): never {
  throw e instanceof MemberRequestError ? new UsageError(memberMessage(e)) : e;
}

export async function textbookCommand(positionals: readonly string[], flags: Record<string, string | true>, o: { workspace?: string; json: boolean }): Promise<void> {
  const [sub, arg] = positionals;
  const ws = loadWorkspace(o.workspace);
  const say = (s: string): void => { process.stdout.write(`${s}\n`); };
  if (sub === 'audio') {
    if (!arg) throw new UsageError('textbook audio 需要册名');
    const file = await matchFile(ws, arg);
    const result = await fetchGradeAudio(ws, file).catch(refused);
    say(o.json ? JSON.stringify({ file, ...result }) :
      `《${file}》已审配音第 ${result.revision} 版，${result.count} 处，本次下载 ${result.downloaded} 段`);
    return;
  }
  if (sub === 'fetch') {
    if (!arg || (flags.source !== 'community' && flags.source !== 'member')) throw new UsageError('textbook fetch 要册名和 --source community 或 member');
    const name = await matchFile(ws, arg);
    const r = await fetchZonePack(ws, name, flags.source).catch(refused);
    say(o.json ? JSON.stringify(r) : `已为《${r.file}》安装 ${r.pages} 页分块`);
    if (!o.json && 'guide' in r) say('这一册的讲解还没有开通，这次装的是基础分块');
    if (!o.json && r.gradeAudio) say('已审配音，' + r.gradeAudio.note);
    return;
  }
  if (sub === 'import') {
    if (!arg) throw new UsageError('textbook import 要一个分块包文件');
    const r = await installZonePack(ws, await readFile(resolve(arg), 'utf8'));
    say(o.json ? JSON.stringify(r) : `已为《${r.file}》导入 ${r.pages} 页分块，修订 ${r.revision}`);
    return;
  }
  if (sub === 'inbox') {
    const r = await inboxCommand(ws);
    if (o.json) { say(JSON.stringify(r, null, 2)); return; }
    say(`待整理 · ${r.files.length} 本`);
    for (const f of r.files) {
      say(`  ${f.file}（${f.size} 字节） ${f.problem ?? `${f.pages} 页，前几页${f.hasText ? '有字' : '没有字'}`}`);
      if (f.coverLines.length) say(`    封面：${f.coverLines.join(' / ')}`);
    }
    say('铺课本的老师');
    for (const t of r.teachers) {
      say(`  ${t.display}（${t.subject ?? '学科未填'}） ${t.grade ?? '年级未设'}${t.half} · ${t.books.join('、') || (t.grade ? '还没有这学期的册子' : '学期课本待确认')}`);
      if (t.series.length) say(`    校外系列 · ${t.series.join('、')}`);
    }
    return;
  }
  if (sub === 'adopt') {
    if (!arg || !positionals[2]) throw new UsageError('textbook adopt 需要待整理里的文件名和册名');
    const r = await adoptCommand(ws, arg, positionals[2], { ocr: flags.ocr === true, replace: flags.replace === true });
    if (o.json) say(JSON.stringify(r, null, 2));
    else {
      const h = r.health;
      say(`已放好《${r.file}》；原名 ${r.from.file}${r.from.ocr ? '（已加文字层）' : ''}`);
      say(`体检：${h.pages} 页中 ${h.textPages} 页有字，目录 ${h.lessons} 课，${h.numberedPages} 页有页码，${h.pinyin} 个字有拼音，${h.writableCells} 个能写的格`);
      for (const p of h.problems) say(`  要留意：${p}`);
      if (r.gradeAudio) say('已审配音，' + r.gradeAudio.note);
      if (r.editionNote) say(`  ${r.editionNote}`);
    }
    if (r.health.problems.length) process.exitCode = 1;
    return;
  }
  if (sub === 'list') {
    const r = await listCommand(ws, arg);
    if (o.json) { say(JSON.stringify(redactDeep(r), null, 2)); return; }
    for (const b of r.books) {
      say(`《${b.file}》 ${b.layout},${b.pages} 页,指纹 ${b.sha}${b.vaultPages ? `,vault 里改好的 ${b.vaultPages} 页` : ''}`);
      for (const l of b.lessons) say(`  ${'  '.repeat(l.depth)}${l.title}  印 ${l.printed[0]}–${l.printed[1]} 页 = PDF ${l.pages[0]}–${l.pages[1]}${l.zones === 'vault' ? '  [vault 里改好的]' : l.zones === 'mixed' ? '  [有几课是 vault 里改好的]' : ''}`);
    }
    return;
  }
  throw new UsageError('textbook 的子命令是 inbox、adopt、list、import、fetch、audio');
}
