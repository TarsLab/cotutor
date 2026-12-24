/**
 * 课本的分块(src/schema/zones.ts 的形状,src/memory/textbook-zones-rules.ts 规则出,src/memory/textbook-zones.ts 读写与挑哪份,src/chalk/kit/book.ts 的 zoneBlocks 读回成块)。
 * 书是 tests/_book.ts、tests/_math-book.ts、tests/_science-book.ts 造的;读回来的块一课一课对得上的那些断言在 tests/textbook.test.ts(它的块都是规则出了再读回来的)。
 * 真课本逐课比规则出的读回来和以前运行时现分的一处不差(2026-11-25)记在 docs/dev/课本.md。
 */
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { bookCellsOf, bookReadTexts, bookRegions, bookSayZones, tapSayZones, bookSheets, bookTarget, bookTeacherLines, bookZoneInk, sayZoneAt, zoneBlocks, type ReadPart } from '../src/chalk/index.ts';
import { bookPageNames } from '../src/memory/textbook-page-names.ts';
import { ruleLessonZones, ruleZones } from '../src/memory/textbook-zones-rules.ts';
import { bookZones, forgetZones, readZoneBook, ruleZonesDir, vaultZonesDir, writeZonePages } from '../src/memory/textbook-zones.ts';
import { ZonePageSchema, pickBookZones, zoneFile, pickZones, walkZones, zonePageProblems, zonesKidPage, type BookPage, type Zone, type ZonePage } from '../src/schema/index.ts';
import { bookIndexOf } from './_book.ts';
import { mathIndexOf } from './_math-book.ts';
import { scienceIndexOf } from './_science-book.ts';
import { check, done } from './_check.ts';

// ---- 规则出的:形状、检查都过,一页一份,每页都有 ----
for (const ix of [bookIndexOf(), mathIndexOf(), scienceIndexOf()]) {
  const zs = ruleZones(ix);
  const bad = zs.flatMap((z) => { const r = ZonePageSchema.safeParse(JSON.parse(JSON.stringify(z))); return r.success ? zonePageProblems(r.data) : [`第 ${z.page} 页形状不对`]; });
  check(`规则出的(${ix.layout}):每页一份,过形状和检查`, zs.length === ix.pages.length && zs.every((z, k) => z.page === ix.pages[k].n) && bad.length === 0, bad.join(';'));
}

const ix = bookIndexOf();
const L = (t: string) => ix.lessons.find((l) => l.title === t)!;
const lp = (t: string): BookPage[] => ix.pages.filter((p) => p.n >= L(t).pages[0] && p.n <= L(t).pages[1]);
const fish = lp('小鱼吹泡泡');
const fz = ruleLessonZones(fish, 'prose');
{
  const ids = fz.map((p) => p.zones.map((z) => `${z.id}:${z.kind}:${z.label}`));
  const para2 = fz.flatMap((p) => p.zones.filter((z) => z.label === '第 2 段'));
  check('跨页的一段:两页上各一块、同一个 id;叫法照书上的号(第 2 段)', para2.length === 2 && para2[0].id === para2[1].id && para2.every((z) => z.kind === 'para' && z.rows!.length > 0), JSON.stringify(ids));
  const back = zoneBlocks(fish, fz, 'prose').filter((b) => b.kind === 'para');
  check('读回来:跨页那段连成一段,行照先后', back.length === 3 && back[1].refs.map((r) => r.n).join() === '2,2,3', JSON.stringify(back));
}

// ---- 协议 3:页名、id 照页名起头、跨页写 cont、不是正文的页不分块 ----
{
  const zs = ruleZones(ix);
  const named = bookPageNames(ix);
  check('页名:印的页码;目录页叫「目录-1」', named.pages[0].name === '目录-1' && named.pages[0].kind === '目录' && named.pages[1].name === '1' && named.pages[1].kind === '正文' && named.warnings.length === 0, JSON.stringify(named));
  check('每页写着协议版本、页名、种类;目录页不分块', zs.every((z) => z.v === 3 && z.name === named.pages.find((x) => x.n === z.page)!.name && z.kind) && zs[0].zones.length === 0);
  const bad: string[] = [];
  for (const zp of zs) walkZones(zp.zones, (z, _d, parent) => {
    if (!z.id.startsWith(`${zp.name}-`) || (parent && !z.id.startsWith(`${parent.id}.`))) bad.push(z.id);
    for (const r of z.regions ?? []) if (!/^.+-格\d+$/.test(r.id) || !r.id.startsWith(`${zp.name}-`)) bad.push(r.id);
  });
  check('id:块「<页名>-<第几>」,小块「<外面那块>.<第几>」,作答区「<页名>-格<第几>」', bad.length === 0, bad.join(' '));
  const two = zs.filter((z) => fish.some((p) => p.n === z.page));
  const para2 = two.flatMap((p) => p.zones.filter((z) => z.label === '第 2 段'));
  check('跨页的一段:下一页那一截 cont 指着上一页那块', para2.length === 2 && para2[0].id !== para2[1].id && para2[1].cont === para2[0].id && para2[0].id.startsWith('1-') && para2[1].id.startsWith('2-'), JSON.stringify(para2.map((z) => [z.id, z.cont])));
  const back = zoneBlocks(fish, two, 'prose').filter((b) => b.kind === 'para');
  check('读回来:cont 连成一段', back.length === 3 && back[1].refs.map((r) => r.n).join() === '2,2,3', JSON.stringify(back.map((b) => b.refs)));
  // 舞台照孩子端那份摆点读的钮,服务端照全的那份合成声音:两边分的块和截要一样,不然页面不出声
  const cut = (zps: ZonePage[]): string => JSON.stringify(bookReadTexts(fish, zoneBlocks(fish, zps, 'prose')));
  check('孩子端那份:跨页的段照样连着,点读分的块和截同服务端', cut(two.map(zonesKidPage)) === cut(two), cut(two.map(zonesKidPage)));
  const sci = ruleZones(scienceIndexOf());
  check('样式:规则出的块记字最多的样式(字体 × 字号)', zs.some((z) => z.zones.some((y) => y.style && / \d/.test(y.style))) && sci.length > 0);
}

// ---- 数学:栏目下面的题成它的小块;读回来题记着栏目 ----
{
  const mx = mathIndexOf();
  const zs = ruleZones(mx);
  const cols = zs.flatMap((p) => p.zones.filter((z) => z.kind === 'column' && z.children?.length));
  check('数学:做一做、练一练下面的题是它的小块,叫「练一练第 3 题」', cols.length > 0 && cols.every((c) => c.children!.every((k) => k.kind === 'problem' && k.label.startsWith(c.label))), JSON.stringify(cols.map((c) => [c.label, c.children!.map((k) => k.label)])));
  const p = mx.pages.find((x) => zs.find((z) => z.page === x.n)?.zones.some((z) => z.kind === 'column' && z.children?.length))!;
  const back = zoneBlocks([p], zs.filter((z) => z.page === p.n), 'math');
  check('数学读回来:题号、栏目名从叫法和上一层来', back.some((b) => b.kind === 'problem' && b.no !== undefined && b.head && b.head.length > 0), JSON.stringify(back.map((b) => [b.kind, b.no, b.head])));
  // 编程助手把栏目改成「例 1 的做一做」、题跟着改:老师写全了照叫法找到那道题;只写「做一做第 N 题」还找得到
  const zp = structuredClone(zs.find((z) => z.page === p.n)!);
  const col = zp.zones.find((z) => z.kind === 'column' && z.children?.length)!;
  const first = col.children![0];
  const old1 = first.label;
  col.label = `例 1 的${col.label}`;
  for (const k of col.children!) k.label = `例 1 的${k.label}`;
  const renamed = zoneBlocks([p], [zp], 'math');
  const sh = bookSheets([p]);
  const byLabel = bookTarget([p], sh, renamed, first.label);
  const plain = bookTarget([p], sh, renamed, old1);
  const want = bookTarget([p], sh, back, old1);
  check('改过叫法:[[看 例 1 的做一做第 1 题]] 照叫法找到那道题;只写「做一做第 1 题」也找得到同一道', byLabel?.label === first.label && JSON.stringify(byLabel?.box) === JSON.stringify(want?.box) && JSON.stringify(plain?.box) === JSON.stringify(want?.box), JSON.stringify([first.label, old1, byLabel, plain, want]));
}

// ---- 没写 rows 的块(编程助手改的):框里没被占的行归框住它中心的最里面那块 ----
{
  const p = fish[0];
  const pm = (l: BookPage['lines'][number]): [number, number, number, number] => [l.x1 / p.w * 1000, l.y1 / p.h * 1000, l.x2 / p.w * 1000, l.y2 / p.h * 1000];
  const body = p.lines.map((l, i) => ({ l, i })).filter((x) => x.l.text.startsWith('小鱼在水里'));
  const all = pm(body[0].l);
  const hand: ZonePage = { page: p.n, zones: [{ id: 'a', kind: 'example', label: '例 1', box: [0, 0, 1000, 1000], children: [{ id: 'a-1', kind: 'para', label: '第 1 段', box: [all[0] - 2, all[1] - 2, all[2] + 2, all[3] + 2] }] }] };
  const back = zoneBlocks([p], [hand], 'prose');
  const one = back.find((b) => b.kind === 'para');
  check('没写 rows:框里的行归最里面那块,别的归外面那块', one?.no === 1 && one.refs.length === 1 && one.refs[0].i === body[0].i && back[0].kind === 'example' && back[0].refs.length > 1 && !back[0].refs.some((r) => r.i === body[0].i), JSON.stringify(back));
}

// ---- 能写的格:规则出的作答区 id 是这一页第几格,换到场景里和照索引的一样 ----
{
  const p: BookPage = { n: 3, printed: 2, w: 520, h: 736, lines: [{ text: '处', x1: 100, x2: 130, y1: 100, y2: 130, z: 30, f: 'a', chars: [{ c: '处', x1: 100, x2: 130 }] }], cells: [{ x1: 96, y1: 96, x2: 135, y2: 135, kind: 'model', ch: '处' }, { x1: 140, y1: 96, x2: 179, y2: 135, kind: 'empty', m: '处' }, { x1: 300, y1: 500, x2: 340, y2: 520, kind: 'blank' }] };
  const zs = ruleLessonZones([p], 'prose');
  const sh = bookSheets([p]);
  const a = bookCellsOf([p], sh), b = bookCellsOf([p], sh, zs);
  check('格:id、种类、字和照索引的一样,框差不到 0.1', a.length === 3 && b.length === 3 && a.every((c, k) => c.id === b[k].id && c.kind === b[k].kind && c.ch === b[k].ch && c.m === b[k].m && c.box.every((v, j) => Math.abs(v - b[k].box[j]) <= 0.1)), JSON.stringify([a, b]));
  const hosted: string[] = [];
  walkZones(zs[0].zones, (z) => { for (const r of z.regions ?? []) hosted.push(r.id); });
  check('格挂在框住它中心的那块上(范字格落在「处」那一行上),块外面的(右边的空格、下面的填空)挂在页上', hosted.join() === '0' && (zs[0].regions ?? []).map((r) => `${r.id}:${r.cell}`).join() === '1:empty,2:blank', JSON.stringify(zs[0]));
  check('挂了格的块过检查(框撑大了)', zonePageProblems(zs[0]).length === 0, zonePageProblems(zs[0]).join(';'));
}

// ---- 表格成一块(不带字行,读回来不成块),空格挂在它上面;打勾的小方框叫「旁边的字」前面的方框;语文正文后面的块写上念什么 ----
{
  const ln = (text: string, x: number, y: number, z = 16, py?: string): BookPage['lines'][number] => ({ text, x1: x, x2: x + Array.from(text).length * z, y1: y, y2: y + z, z, f: 'a', chars: Array.from(text).map((c, k) => ({ c, x1: x + k * z, x2: x + (k + 1) * z, ...(py ? { py } : {}) })) });
  const p: BookPage = {
    n: 5, printed: 4, w: 520, h: 736,
    // 正文两行(字号 16),后面是别的:题(字号 14)、能 □ 否 □、认字栏(带拼音)、写字栏(字印在田字格里)、页下的注
    lines: [ln('观察记录', 200, 60, 24), ln('青蛙坐在井里看天。', 60, 90), ln('小鸟飞来落在井沿。', 60, 112), ln('能否看见空气', 60, 140, 14), ln('能', 300, 140, 14), ln('否', 360, 140, 14), ln('观沿渴话', 60, 400, 20, 'guān'), ln('观', 64, 464, 30), ln('①本文选自某书。', 60, 680, 10)],
    tables: [[60, 200, 300, 260]],
    cells: [
      { x1: 60, y1: 460, x2: 100, y2: 500, kind: 'model', ch: '观' },
      { x1: 180, y1: 230, x2: 300, y2: 260, kind: 'table', r: 1, c: 1, t: 0 },
      { x1: 342, y1: 140, x2: 354, y2: 152, kind: 'tick' },
    ],
  };
  const zs = ruleLessonZones([p], 'prose')[0];
  const all: Zone[] = [];
  walkZones(zs.zones, (z) => { all.push(z); });
  const table = all.find((z) => z.kind === 'table');
  check('表格成一块:不带字行,叫「第 4 页的表格」(外面没有例题、题、栏目、段),它的空格挂在它上面叫「…第 2 行第 2 格」', !!table && table.rows?.length === 0 && table.label === '第 4 页的表格' && table.regions?.[0]?.label === '第 4 页的表格第 2 行第 2 格' && table.regions[0].kind === 'write' && table.regions[0].cell === 'table' && table.regions[0].id === '1', JSON.stringify(zs));
  const regions: { kind: string; label: string }[] = [...(zs.regions ?? [])];
  walkZones(zs.zones, (z) => { regions.push(...(z.regions ?? [])); });
  check('打勾的小方框:tick 作答区,叫「否」前面的方框', regions.some((r) => r.kind === 'tick' && r.label === '「否」前面的方框'), JSON.stringify(regions));
  const says = all.filter((z) => z.say).map((z) => z.say);
  check('语文正文后面的块写上念什么:题照印的,认字栏一个字一个字顿开;写字栏(字印在田字格里)、页下的注不念', says.includes('能否看见空气') && says.includes('观、沿、渴、话') && !says.includes('观') && !says.some((x) => x!.includes('本文选自')), JSON.stringify(says));
  const blocks = zoneBlocks([p], [zs], 'prose');
  const tb = blocks.filter((b) => b.kind === 'group');
  check('读回来:表格是 group 块(不带字行,只有叫法和框),别的块的字行加起来正好是这一页的行', tb.length === 1 && tb[0].label === '第 4 页的表格' && tb[0].refs.length === 0 && tb[0].area?.n === 5 && blocks.filter((b) => b.kind !== 'group').every((b) => b.refs.length > 0) && blocks.reduce((n, b) => n + b.refs.length, 0) === p.lines.length, JSON.stringify(blocks.map((b) => [b.kind, b.text, b.label])));
  const sh = bookSheets([p]);
  const lt = bookTarget([p], sh, blocks, '第 4 页的表格');
  check('[[看 第 4 页的表格]]:照它的框找到(场景坐标,页宽 1000)', !!lt && Math.abs(lt.box[0] - (60 * 1000) / 520) < 0.5 && Math.abs(lt.box[3] - (260 * 1000) / 520) < 0.5, JSON.stringify(lt));
}

// ---- 孩子端那份:给老师的、答案、物件、作答区的名字不下发 ----
{
  const full: ZonePage = { page: 9, zones: [{ id: 'q', kind: 'problem', label: '练一练第 3 题', box: [10, 10, 500, 500], say: '第 3 题。', regions: [{ id: 'q-a', kind: 'write', label: '乘号左边', box: [20, 20, 60, 60] }], objects: [{ id: 'o', label: '积木', box: [100, 100, 120, 120], center: [110, 110] }], teacher: { goal: '七的乘法口诀', answers: [{ at: ['q-a'], ok: ['14'] }] } }] };
  const kid = JSON.stringify(zonesKidPage(full));
  check('孩子端:框、种类、叫法(书上的号)在;teacher、答案、物件、作答区的名字不在', kid.includes('练一练第 3 题') && kid.includes('"write"') && !kid.includes('七的乘法口诀') && !kid.includes('14') && !kid.includes('积木') && !kid.includes('乘号左边'), kid);
}

// ---- 小题同名(一课里好几处「7×2」):写「题的叫法 + 的 + 小题」找到那一处;孩子的笔照作答区说 ----
{
  const p = fish[0];
  const pm = (l: BookPage['lines'][number]): [number, number, number, number] => [l.x1 / p.w * 1000, l.y1 / p.h * 1000, l.x2 / p.w * 1000, l.y2 / p.h * 1000];
  const [a, b] = p.lines.filter((l) => l.chars.length > 3).slice(0, 2);
  const zp: ZonePage = { page: p.n, zones: [
    { id: 'q1', kind: 'problem', label: '第 1 题', box: [0, 0, 1000, 500], rows: [], children: [{ id: 'q1-a', kind: 'sub', label: '7×2', box: pm(a), rows: [pm(a)], regions: [{ id: '格甲', kind: 'write', label: '第 1 题 7×2 的空', box: pm(a), src: 'measured' }] }] },
    { id: 'q2', kind: 'problem', label: '第 2 题', box: [0, 500, 1000, 1000], rows: [], children: [{ id: 'q2-a', kind: 'sub', label: '7×2', box: pm(b), rows: [pm(b)], regions: [{ id: '圈乙', kind: 'circle', label: '第 2 题的圈', box: [0, 500, 1000, 1000], src: 'measured' }] }] },
  ] };
  const bs = zoneBlocks([p], [zp], 'prose');
  const sh = bookSheets([p]);
  const first = bookTarget([p], sh, bs, '7×2'), second = bookTarget([p], sh, bs, '第 2 题的 7×2');
  check('同名的小题:写「第 2 题的 7×2」找到第 2 题那一处,只写「7×2」是第一处', first?.label === '7×2' && second?.label === '7×2' && first.box[1] < second!.box[1], JSON.stringify([first, second]));
  const regions = bookRegions([p], sh, [zp]);
  const r1 = regions.find((r) => r.id === `${p.n}.格甲`)!.box, r2 = regions.find((r) => r.id === `${p.n}.圈乙`)!.box;
  const cx = (r1[0] + r1[2]) / 2, cy = (r1[1] + r1[3]) / 2;
  // 一笔写在格里;一圈画在第 2 题的圈画区里(合拢的);一笔画在页边上
  const ring = Array.from({ length: 20 }, (_, k) => [500 + 60 * Math.cos((k / 19) * 2 * Math.PI), (r2[1] + r2[3]) / 2 + 60 * Math.sin((k / 19) * 2 * Math.PI)] as [number, number]);
  const said = bookZoneInk(regions, [[[cx - 2, cy], [cx + 2, cy]], ring, [[2, 2], [4, 4]]]);
  check('孩子的笔照作答区说:格里写了几笔、圈画区圈了几圈、不在作答区里的数一句', said.join('|') === '在「第 1 题 7×2 的空」写了 1 笔(写成什么样看图)|在「第 2 题的圈」圈了 1 圈(写成什么样看图)|还有 1 笔不在作答区里(写成什么样看图)', JSON.stringify(said));
  const told = bookTeacherLines([p], sh, zoneBlocks([p], [{ ...zp, zones: [{ ...zp.zones[0], teacher: { goal: '7 的乘法', answers: [{ at: ['格甲'], ok: ['14'] }] } }, zp.zones[1]] }], 'prose'), [[0, 0, 1000, sh[0].height]]);
  check('给老师的:窗里那块练什么、答案照格子的名字', told.join('|') === '第 1 题:练 7 的乘法|  答案 第 1 题 7×2 的空:14', JSON.stringify(told));
}

// ---- 点读一块:写了念法的块在场景里的框,点一下落到框住那一点的最小的一块 ----
{
  const p = fish[0];
  const zp: ZonePage = { page: p.n, zones: [{ id: 'g', kind: 'group', label: '口诀', box: [100, 100, 900, 500], say: '整组', children: [{ id: 'g-2', kind: 'sub', label: '二七', box: [120, 200, 600, 260], say: '二七,几?' }, { id: 'g-3', kind: 'sub', label: '三七', box: [120, 300, 600, 360] }] }] };
  const sh = bookSheets([p]);
  const zs = bookSayZones([p], sh, [zp]);
  const y = (pm: number): number => sh[0].top + (pm / 1000) * p.h * sh[0].s;
  check('写了念法的块才能点(没写的「三七」不算);点在小块里落到小块,点在组里别处落到整组', zs.map((z) => z.label).join() === '口诀,二七' && sayZoneAt(zs, 300, y(230))?.label === '二七' && sayZoneAt(zs, 300, y(330))?.label === '口诀' && sayZoneAt(zs, 300, y(700)) === null, JSON.stringify(zs));
}

// ---- 写了念法的块框着能点读的句子:语文不再收这种块,别的学科还能点,悬着都不铺底色 ----
{
  const zone = (id: string, box: [number, number, number, number]) => ({ id, label: id, box });
  const zs = [zone('整题', [100, 100, 900, 500]), zone('泡泡', [700, 120, 880, 180]), zone('插图', [100, 520, 900, 700])];
  const part = (list?: '汉语拼音'): ReadPart => ({ no: 1, sents: ['迎上去、', '追上去。'], says: [[[120, 200, 300, 240]], [[120, 300, 300, 340]]], info: { label: '第 1 题', ...(list ? { list } : {}) } });
  const ids = (z: readonly { id: string; quiet?: boolean }[]) => z.map((x) => x.id + (x.quiet ? '·静' : '')).join();
  check('语文的整题不收,旁边的泡泡和插图照旧;拼音课、数学的整题能点,悬着不铺', ids(tapSayZones(zs, [part()], 'prose')) === '泡泡,插图'
    && ids(tapSayZones(zs, [part('汉语拼音')], 'prose')) === '整题·静,泡泡,插图' && ids(tapSayZones(zs, [part()], 'math')) === '整题·静,泡泡,插图'
    && ids(tapSayZones(zs, [], 'prose')) === '整题,泡泡,插图');
}

// ---- 铺开一个单元(外面那课)时照里面的课分开挑:改好的那一课用 vault 的,别的照规则 ----
{
  const all = Object.fromEntries(ruleZones(ix).map((z) => [z.page, z]));
  const mine = { ...all[4], zones: all[4].zones.map((z) => ({ ...z, say: '编程助手写的' })) };
  const z = { rules: all, vault: { 4: mine } };
  const both = pickBookZones(ix, z, [4, 5]);
  check('《古诗两首》(4–5 页)铺开:《静夜思》(第 4 页)改好了用 vault 的,《春晓》照规则;一课挑一份就整个用规则', both.which === 'mixed' && both.pages[0] === mine && both.pages[1] === all[5] && pickZones(z, [4, 5]).which === 'rules' && pickBookZones(ix, z, [4]).which === 'vault', JSON.stringify(both.which));
}

// ---- 文件:规则出的写进缓存、再读不重出;vault 里一课的页齐了才用 vault 的;读不出的页报一行 ----
{
  const tmp = mkdtempSync(join(tmpdir(), 'cotutor-zones-'));
  const cache = join(tmp, 'cache'), books = join(tmp, '教材');
  const index = { ...ix, sha: '0123456789abcdef' };
  const z1 = await bookZones(books, cache, index);
  const meta = await readZoneBook(ruleZonesDir(cache, index.sha));
  check('规则出的:一页一份写进 .cotutor/textbooks/zones/<指纹>/,book.json 记规则和索引的版本', Object.keys(z1.rules).length === index.pages.length && meta?.rules?.index === index.v && Object.values(meta!.pages).every((x) => x.by === 'rules') && Object.keys(z1.vault).length === 0, JSON.stringify(meta));
  const ns = fish.map((p) => p.n);
  check('vault 里没有:这一课用规则出的', pickZones(z1, ns).which === 'rules');
  const edited = ns.map((n) => ({ ...z1.rules[n], zones: z1.rules[n].zones.map((z) => (z.kind === 'para' ? { ...z, say: '改过的念法' } : z)) }));
  await writeZonePages(vaultZonesDir(books, index.sha), index, edited.slice(0, 1), 'agent');
  forgetZones();
  const z2 = await bookZones(books, cache, index);
  check('vault 里只有这一课的一页:一课里不混,还用规则出的', pickZones(z2, ns).which === 'rules' && Object.keys(z2.vault).length === 1);
  await writeZonePages(vaultZonesDir(books, index.sha), index, edited.slice(1), 'workbench');
  const z3 = await bookZones(books, cache, index);
  const vmeta = await readZoneBook(vaultZonesDir(books, index.sha));
  check('vault 里这一课的页齐了:用 vault 的;book.json 记每页谁写的', pickZones(z3, ns).which === 'vault' && pickZones(z3, ns).pages[0].zones.some((z) => z.say === '改过的念法') && vmeta?.pages[z1.rules[ns[0]].name!]?.by === 'agent' && vmeta?.pages[z1.rules[ns[0]].name!]?.pdf === ns[0] && vmeta?.pages[z1.rules[ns[1]].name!]?.by === 'workbench' && !vmeta.rules, JSON.stringify(vmeta));
  check('文件名照页名:印的页码补成三位', existsSync(join(vaultZonesDir(books, index.sha), zoneFile(z1.rules[ns[0]].name!))) && zoneFile('4') === '004.json' && zoneFile('12之2') === '012之2.json' && zoneFile('目录-1') === '目录-1.json');
  writeFileSync(join(vaultZonesDir(books, index.sha), zoneFile(z1.rules[ns[0]].name!)), '{"v": 3, "page": "坏了"}');
  const z4 = await bookZones(books, cache, index);
  check('vault 里读不出的一页:当没有,这一课退回规则出的,报一行', pickZones(z4, ns).which === 'rules' && z4.problems.length === 1 && z4.problems[0].includes('读不出来'), JSON.stringify(z4.problems));
  writeFileSync(join(vaultZonesDir(books, index.sha), 'p099.json'), '{"page": 99, "zones": []}');
  const z5 = await bookZones(books, cache, index);
  check('旧版的分块(没写协议版本的 p099.json):读进来就丢,报一行', z5.problems.some((x) => x.includes('旧版') && x.includes('p099.json')) && !z5.vault[99], JSON.stringify(z5.problems));
}

done();
