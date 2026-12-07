/** 家庭课本命令和工作台校验。这里直接使用两端共享的候选格与字行检查。 */
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookPageNames } from '../src/memory/textbook-page-names.ts';
import { checkZonePages, loadBook } from '../src/app/textbook-editor.ts';
import { zoneStem } from '../src/schema/index.ts';
import { bookIndexOf } from './_book.ts';
import { check, done } from './_check.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-textbook-cli-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { listCommand } = await import('../src/app/cli/textbook.ts');
const { ruleZones } = await import('../src/memory/textbook-zones-rules.ts');
const { walkZones } = await import('../src/schema/index.ts');
type ZonePage = import('../src/schema/index.ts').ZonePage;
type Zone = import('../src/schema/index.ts').Zone;

const { root } = await initWorkspace({ slug: 'book', name: '小书', dir: join(home, 'ws') });
const ws = loadWorkspace(root);
const pdf = Buffer.from('%PDF-1.4 假的,只为算指纹\n');
mkdirSync(ws.paths.textbooks, { recursive: true });
writeFileSync(join(ws.paths.textbooks, '语文一年级下册.pdf'), pdf);
const sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
const ix = bookIndexOf();
const p2 = ix.pages.find((p) => p.n === 2)!;
p2.cells = [{ x1: 300, y1: 600, x2: 330, y2: 620, kind: 'blank' }, { x1: 100, y1: 640, x2: 139, y2: 679, kind: 'empty', m: '泡' }];
mkdirSync(join(root, '.cotutor', 'textbooks'), { recursive: true });
writeFileSync(join(root, '.cotutor', 'textbooks', `${sha}.json`), JSON.stringify({ ...ix, sha }));

// ---- list ----
const l = await listCommand(ws, '语文');
const fish = l.books[0]?.lessons.find((x) => x.title === '小鱼吹泡泡');
check('list:每一课在 PDF 的哪几页、印的页码、现在用规则出的', l.books.length === 1 && fish?.pages.join() === '2,3' && fish.printed.join() === '1,2' && fish.zones === 'rules' && l.books[0].lessons.find((x) => x.title === '静夜思')?.depth === 1, JSON.stringify(l));

// 家长工作台和分块制作者用同一套草稿检查。
const dir = join(home, 'draft');
mkdirSync(dir);
const book = (await loadBook(ws, ix.file))!;
const named = bookPageNames(book.index).pages;
for (const p of named) writeFileSync(join(dir, zoneStem(p.name)+'.json'), JSON.stringify({v:3,page:p.n,name:p.name,kind:p.kind,zones:[]}));
function checkDraft(whole = false) {
  const raw = new Map(named.filter(p => whole || [2,3].includes(p.n)).map(p => [p.n,JSON.parse(readFileSync(join(dir,zoneStem(p.name)+'.json'),'utf8'))]));
  return checkZonePages(book, [{title:'小鱼吹泡泡',pages:[2,3]}],raw,{strict:true});
}
// ---- 空着的就 check:有字的行、能写的格都没人认领 ----
{
  const all = await checkDraft(true);
  check('整册 check 允许有字的目录页只记种类', all.pages === ix.pages.length && !all.problems.some((p) => p.includes('页 目录-1')), JSON.stringify(all.problems));
  const c = await checkDraft();
  check('check 空着的一课:有字的行没有块认领、候选没有作答区认领', c.problems.some((p) => p.includes('L1「') && p.includes('没有块认领')) && c.problems.some((p) => p.includes('候选 1-格0(填空)没有作答区认领')), JSON.stringify(c.problems.slice(0, 4)));
}

// 编程助手写的:拿规则出的那份当它写的,字行有的写成行号
const rules = ruleZones({ ...ix, sha });
const write = (n: number, z: ZonePage): void => writeFileSync(join(dir, `00${n - 1}.json`), JSON.stringify(z));
const draft = structuredClone(rules.find((z) => z.page === 2)!);
const paraBox = draft.zones.find((z) => z.kind === 'para')!.box;
const draft3 = structuredClone(rules.find((z) => z.page === 3)!);
{
  const para1 = draft.zones.find((z) => z.kind === 'para')!;
  const i = p2.lines.findIndex((x) => x.text === '小鱼在水里吹泡泡。');
  (para1 as unknown as { rows: unknown[] }).rows = [`L${i}`];
  // 框不写:照字行撑出来
  delete (para1 as Partial<Zone>).box;
}
write(2, draft);
write(3, draft3);
/** 挂着这个作答区的块;挂在页上的当页是一块(regions 同一个数组) */
const hostOf = (z: ZonePage, id: string): Pick<Zone, 'regions' | 'label'> => { let h: Pick<Zone, 'regions' | 'label'> | null = null; walkZones(z.zones, (x) => { if (x.regions?.some((r) => r.id === id)) h = x; }); if (h) return h; const page = { label: '页上', get regions() { return z.regions; }, set regions(v) { z.regions = v; } }; return page; };
const problems = async (): Promise<string[]> => (await checkDraft()).problems;
const has = async (s: string): Promise<boolean> => (await problems()).some((p) => p.includes(s));

const c0 = await checkDraft();
check('check:写好的一课干净(字行写行号也认)', c0.problems.length === 0 && c0.pages === 2 && c0.regions === 2, JSON.stringify(c0.problems));

{
  const z = structuredClone(draft);
  const h = hostOf(z, '1-格0'); h.regions = h.regions!.filter((r) => r.id !== '1-格0');
  write(2, z);
  check('check:候选的空格没人认领,说漏了', await has('候选 1-格0(填空)没有作答区认领'));
  write(2, { ...z, ignore: ['1-格0'] });
  check('check:不是孩子要写的,写进 ignore 就不说', !(await has('候选 1-格0')));
}
{
  const z = structuredClone(draft);
  const r = hostOf(z, '1-格0').regions!.find((x) => x.id === '1-格0')!;
  r.id = '1-填空甲';
  write(2, z);
  check('check:作答区就是候选却换了 id,要写回候选的', await has('就是候选 1-格0'));
  r.box = [10, 10, 20, 20];
  write(2, z);
  check('check:框不在候选里又没说是量的', await has('框不在候选里'));
  r.src = 'measured';
  write(2, z);
  check('check:量的(src: measured)不说', !(await has('框不在候选里')) && !(await has('「填空」')));
  r.id = '填空甲';
  write(2, z);
  check('check:id 不照页名起头', await has('id「填空甲」要照页名起头'));
}
{
  const z = structuredClone(draft);
  const r = hostOf(z, '1-格1').regions!.find((x) => x.id === '1-格1')!;
  r.box = [r.box[0] + 30, r.box[1], r.box[2] + 30, r.box[3]];
  write(2, z);
  check('check:id 是候选的、框和候选对不上', await has('框和候选 1-格1 对不上'));
}
{
  const z = structuredClone(draft);
  const ps = z.zones.filter((x) => x.kind === 'para');
  ps[1].label = ps[0].label;
  (ps[0] as unknown as { rows: unknown[] }).rows = ['L99'];
  ps[0].box = paraBox;
  write(2, z);
  const c = await problems();
  check('check:一课里两块同名、行号这一页没有', c.some((p) => p.includes('都叫「第 1 段」')) && c.some((p) => p.includes('「L99」:这一页没有这一行')), JSON.stringify(c));
}
{
  // 跨页的第 2 段:下一页那一截 cont 指着上一页那块;指错了说
  const z3 = structuredClone(draft3);
  const cont = z3.zones.find((x) => x.cont)!;
  check('规则出的第 2 段跨页:第 2 页那一截写着 cont', Boolean(cont) && cont.cont!.startsWith('1-'), JSON.stringify(z3.zones.map((x) => [x.id, x.cont])));
  cont.cont = '1-99';
  write(3, z3);
  check('check:cont 不是上一页的块', await has('cont「1-99」不是上一页(1)的块'));
  write(3, draft3);
  check('check:接着上一页的那一截和它同名不算重名', !(await has('都叫「第 2 段」')));
}
{
  // 小题只在同一道题里不重名:两道题下面各有一个「7×2」不说;同一道题下面两个才说
  const z = structuredClone(draft);
  const row = p2.lines.findIndex((x) => x.text === '小鱼在水里吹泡泡。');
  const box = paraBox;
  const sub = (id: string): Zone => ({ id, kind: 'sub', label: '7×2', box, rows: [] });
  z.zones.push({ id: '1-8', kind: 'problem', label: '甲题', box, rows: [], children: [sub('1-8.1')] }, { id: '1-9', kind: 'problem', label: '乙题', box, rows: [], children: [sub('1-9.1')] });
  write(2, z);
  check('check:两道题下面各有一个同名的小题,不说', !(await has('7×2')) && row >= 0);
  z.zones[z.zones.length - 1].children!.push(sub('1-9.2'));
  write(2, z);
  check('check:同一道题下面两个同名的小题,说', await has('下面有 2 个小题都叫「7×2」'));
  write(2, draft);
}
writeFileSync(join(dir, '002.json'), '{"v": 3, "page": 3, "name": "2", "kind": "正文", "zones": [{"id": "x"}]}');
check('check:形状不对的页把出错的字段列出来', (await problems()).some((p) => p.startsWith('页 2(PDF 第 3 页):zones.0')));
writeFileSync(join(dir, '002.json'), '{"v": 3, "page": 3, "name": "3", "kind": "正文", "zones": []}');
check('check:页名照 book.md', await has('page、name、kind 照 book.md 写'));
write(3, draft3);


done();
