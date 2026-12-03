/**
 * 助手放好一本的两条命令。用带文字和空白的小 PDF 验真的文字层、指纹和索引；
 * 在临时 workspace 同时查孩子首页能否进课本，以及工作台还原后留下的入库来历。
 */
import { createHash } from 'node:crypto';
import { mkdtempSync, realpathSync } from 'node:fs';
import { lstat, mkdir, readFile, rename, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookIndexOf } from './_book.ts';
import { jpegPdf } from '../src/shared/pdf.ts';
import { check, done } from './_check.ts';

process.env.HOME = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-inbox-')));
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { inboxCommand, adoptCommand } = await import('../src/app/cli/textbook-inbox.ts');
const { bookReady } = await import('../src/runtime/home/store.ts');
const { listBooks, bookIndex } = await import('../src/memory/textbook-pdf.ts');
const { bookZones, readZoneBook, readZoneDir, removeZonePages, vaultZonesDir, writeZonePages } = await import('../src/memory/textbook-zones.ts');
const { pickZones, ZONE_FORMAT, matchEdition } = await import('../src/schema/index.ts');

/** 每个数组是一页，从上往下一行一个英文词；PDF 偏移按 ASCII 字节。 */
function makePdf(pages: string[][]): Buffer {
  const numbers = pages.map((_, i) => 4 + 2 * i);
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Kids [${numbers.map((n) => `${n} 0 R`).join(' ')}] /Count ${pages.length} >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ];
  for (const [i, lines] of pages.entries()) {
    const content = lines.map((line, j) => `BT /F 12 Tf 10 ${150 - j * 20} Td (${line}) Tj ET`).join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << /Font << /F 3 0 R >> >> /Contents ${numbers[i] + 1} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  }
  let body = '%PDF-1.4\n';
  const offsets = objects.map((obj, i) => { const pos = body.length; body += `${i + 1} 0 obj\n${obj}\nendobj\n`; return pos; });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((n) => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(body);
}

const date = new Date(2026, 10, 30, 10);
const { root } = await initWorkspace({ slug: 'shu', grade: 2, dir: join(process.env.HOME, 'ws') });
const ws = loadWorkspace(root);
const books = ws.paths.textbooks, inbox = join(books, '待整理'), cache = join(root, '.cotutor', 'textbooks');
await mkdir(inbox, { recursive: true });
const original = '下载 (2).pdf', title = '数学二年级上册-试验版', name = title + '.pdf';
const bytes = makePdf([['Primary school', 'Mathematics'], ['Page two']]);
await writeFile(join(inbox, original), bytes);
await writeFile(join(inbox, '坏.pdf'), '不是 PDF');
await writeFile(join(inbox, '空白.pdf'), jpegPdf([]));
await writeFile(join(inbox, '后页有字.pdf'), makePdf([[], ['Inside']]));
await writeFile(join(inbox, '.临时.pdf'), bytes);
await symlink(join(inbox, original), join(inbox, '链接.pdf'));
const before = await inboxCommand(ws, date);
const sample = before.files.find((f) => f.file === original);
check('只看待整理的普通 PDF，封面换行、大小、页数和文字层', before.files.length === 4 && sample?.size === bytes.length && sample.pages === 2 && sample.hasText && sample.coverLines.join('|') === 'Primary school|Mathematics', JSON.stringify(before.files));
check('空白封面继续抽读，扫描的和读坏的分开', before.files.find((f) => f.file === '后页有字.pdf')?.hasText === true && before.files.find((f) => f.file === '空白.pdf')?.hasText === false && !!before.files.find((f) => f.file === '坏.pdf')?.problem);
check('待整理不算已安装，孩子首页没有课本', !(await listBooks(books, null)).length && !(await bookReady(ws, 'math-tutor', date)));
check('inbox 不建整册索引', !(await lstat(cache).catch(() => null)));
const teacher = before.teachers.find((t) => t.tutor === 'math-tutor');
check('只列铺课本的老师，列年级、上下册和当前教材', before.teachers.length === 2 && teacher?.grade === '二年级' && teacher.half === '上册' && !teacher.books.length, JSON.stringify(before.teachers));

async function refuse(file: string, dest: string, replace = false) {
  try { await adoptCommand(ws, file, dest, { replace }, date); return ''; }
  catch (e) { return (e as Error).message; }
}
check('校验来源、册名、年级、版本与实际铺课本的老师',
  !!await refuse('../下载 (2).pdf', title) && !!await refuse('链接.pdf', title) && !!await refuse(original, '数学二上册')
  && !!await refuse(original, '数学零年级上册-版本') && !!await refuse(original, '数学二年级上册-')
  && (await refuse(original, '英语二年级上册-版本')).includes('没有铺课本'));
// 版本表:英语同一个简称对着几套书,要写全;写全、别名、半角括号、省掉「主编」都认;表里没有的照样放,只提醒。
const named = (subject: string, written: string) => { const m = matchEdition(subject, written); return m.kind === 'known' ? m.edition.name : m.kind; };
check('版本表认全名、别名、简称、半角括号和省掉主编', named('数学', '人教版') === '人教版' && named('语文', '人教统编版') === '统编版'
  && named('英语', '人教版(主编:吴欣)') === '人教版（主编：吴欣）' && named('英语', '人教版（吴欣）') === '人教版（主编：吴欣）'
  && named('英语', '教科版') === '教科版（主编：龚亚夫）' && named('科学', '教科版') === '教科版'
  && named('英语', '人教版') === 'ambiguous' && named('数学', '试验版') === 'unknown' && named('道德与法治', '统编版') === 'no-table');
const ambiguous = await refuse(original, '英语三年级上册-外研社版');
check('英语简称对着几套书就不放,列出几套、让照主编写全', ambiguous.includes('3 套') && ambiguous.includes('外研社版（主编：孙有中）') && ambiguous.includes('主编')
  && (await refuse(original, '英语三年级上册-人教版')).includes('人教版（主编：苗兴伟）'));
const put = await adoptCommand(ws, original, title, { ocr: true }, date);
check('表里没有的版本照样放好,提醒照平台的写法核对', !!put.editionNote?.includes('试验版') && put.editionNote.includes('北师大版'));
const dir = vaultZonesDir(books, put.sha);
const meta = await readZoneBook(dir);
check('用目标册名建索引、记原文件名/OCR/时间，收件移走', put.sha === createHash('sha1').update(bytes).digest('hex').slice(0, 16)
  && (await readFile(join(books, name))).equals(bytes) && !(await lstat(join(inbox, original)).catch(() => null))
  && meta?.from?.file === original && meta.from.ocr && meta.from.at === date.toISOString() && !Object.keys(meta.pages).length);
check('体检报告包含实际页、字、目录、页码、拼音、格和索引问题', put.health.pages === 2 && put.health.textPages === 2
  && put.health.lessons === 0 && put.health.numberedPages === 0 && put.health.pinyin === 0 && put.health.writableCells === 0 && put.health.problems.includes('没读到目录'));
const index = await bookIndex(books, cache, name);
check('只有来历时仍用规则分块，放好后首页有书', !!index && index.layout === 'math' && pickZones(await bookZones(books, cache, index), [1]).which === 'rules' && await bookReady(ws, 'math-tutor', date));
const after = await inboxCommand(ws, date);
check('inbox 对得上放好的本学期这一本', after.teachers.find((t) => t.tutor === 'math-tutor')?.books.join() === name);
const page: import('../src/schema/index.ts').ZonePage = { v: ZONE_FORMAT, name: '1', kind: '正文' as const, page: 1, zones: [] };
await writeZonePages(dir, { title, sha: put.sha }, [page], 'agent', date);
check('再存一课仍有原来的来历', (await readZoneBook(dir))?.from?.file === original);
await writeFile(join(inbox, original), jpegPdf([]));
const conflict = await refuse(original, title);
check('同名不动两份，告诉家长旧书名、分块页数和确认方式', conflict.includes(name) && conflict.includes('1 页') && conflict.includes('--replace')
  && (await readFile(join(books, name))).equals(bytes) && (await readFile(join(inbox, original))).equals(jpegPdf([])));
check('坏文件替换失败仍留原书和收件', (await refuse('坏.pdf', name, true)).includes('待整理') && (await readFile(join(books, name))).equals(bytes));
const replacement = await adoptCommand(ws, original, name, { replace: true }, date);
check('确认替换只换 PDF，旧指纹改好的页留下，新来历按本次记录', replacement.sha !== put.sha && !replacement.from.ocr && (await readFile(join(books, name))).equals(jpegPdf([])) && !!(await readZoneDir(dir)).pages[1]);
await removeZonePages(dir, [1]);
check('工作台还原最后一页仍保留来历', (await readZoneBook(dir))?.from?.file === original && !(await readZoneDir(dir)).pages[1]);
// 用分块测试的课本索引校验目录计数：总题和它下面的两首诗都是目录项。
const anthology = bookIndexOf();
const anthologyFile = makePdf([['Poems']]);
const anthologySha = createHash('sha1').update(anthologyFile).digest('hex').slice(0, 16);
await writeFile(join(inbox, '诗.pdf'), anthologyFile);
await writeFile(join(cache, `${anthologySha}.json`), JSON.stringify({ ...anthology, sha: anthologySha }));
const poems = await adoptCommand(ws, '诗.pdf', '语文二年级上册-试验版', {}, date);
check('体检数目录上的所有课，含总题与分题', anthology.lessons.some((l) => l.parent) && poems.health.lessons === anthology.lessons.length);

// 同时收到同一目标的两份文件，只成功一份，另一份仍在待整理。
await writeFile(join(inbox, '甲.pdf'), bytes);
await writeFile(join(inbox, '乙.pdf'), makePdf([['Second']]));
const race = await Promise.allSettled(['甲.pdf', '乙.pdf'].map((file) => adoptCommand(ws, file, '数学二年级下册-试验版', {}, date)));
const won = race.find((r) => r.status === 'fulfilled')?.value;
const remaining = (await inboxCommand(ws, date)).files.map((f) => f.file);
check('并发放同名册不覆盖，来源与实际留下的文件对得上', !!won && race.filter((r) => r.status === 'fulfilled').length === 1
  && remaining.includes(won.from.file === '甲.pdf' ? '乙.pdf' : '甲.pdf') && (await readZoneBook(vaultZonesDir(books, won.sha)))?.from?.file === won.from.file);

// 来历写不进去的情况：book.json 被一个目录占着。新书和替换两条路都得留下原件。
const blocked = makePdf([['Blocked']]);
const blockedSha = createHash('sha1').update(blocked).digest('hex').slice(0, 16);
await writeFile(join(inbox, '留着.pdf'), blocked);
await mkdir(join(vaultZonesDir(books, blockedSha), 'book.json'), { recursive: true });
check('写来历失败不会交出半本新书', !!await refuse('留着.pdf', '数学二年级下册-样本') && !(await lstat(join(books, '数学二年级下册-样本.pdf')).catch(() => null)));
check('替换写来历失败也保留两份 PDF', !!await refuse('留着.pdf', name, true) && (await readFile(join(books, name))).equals(jpegPdf([])) && (await readFile(join(inbox, '留着.pdf'))).equals(blocked));
await rename(inbox, join(root, '收到的文件'));
await symlink(join(root, '收到的文件'), inbox);
check('待整理目录不能沿符号链接走到外面', (await refuse('空白.pdf', title)).includes('文件夹'));
done();
