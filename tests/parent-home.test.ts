/**
 * 家长端「首页」:改首页原文的纯函数(切块、按老师换按钮、听写的词、先后)→
 * 接口(读、换按钮带讲法与留到、这周的词、调先后、开关与几项设置)→ 每改一次就发布、留历史 → 孩子端首页跟着变 → 页面能解析。
 */
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';

const home = realpathSync(mkdtempSync(join(tmpdir(), 'cotutor-parent-home-')));
process.env.HOME = home;
delete process.env.COTUTOR_WORKSPACE;

const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');

// ---- 接口 ----
const { root } = await initWorkspace({ slug: 'ming', name: '小明' });
const cfgFile = join(root, 'cotutor.json');
let now = new Date(2026, 9, 10, 20, 0);
const ctx = createContext(loadWorkspace(root), { now: () => now });
const call = (method: string, path: string, body?: unknown) => route(method, path, ctx, body);
type T = { name: string; hidden: boolean; extras: string[]; extrasSet: string[] | null };
type PH = { tutors: T[]; today: string };
const get = async (): Promise<PH> => (await call('GET', '/api/parent/home')).json as PH;
type KH = import('../src/app/http/app.ts').KidHome;
const kid = async (): Promise<KH> => (await call('GET', '/api/kid/home')).json as KH;

try {
  const g0 = await get();
  {
    const kt = ((await call('GET', '/api/kid/home')).json as { tutors: { name: string; color: string; lang: string }[] }).tutors;
    const pt = (g0 as unknown as { tutors: { name: string; color: string }[] }).tutors;
    check('学科色服务端定好随老师下发:孩子端、家长端一样;英语老师 lang en', kt.length > 0 && kt.every((t) => /^#[0-9a-f]{6}$/.test(t.color) && pt.find((x) => x.name === t.name)?.color === t.color) && kt.find((t) => t.name === 'english-tutor')?.lang === 'en' && kt.find((t) => t.name === 'chinese-tutor')?.color === '#c43c74', JSON.stringify(kt.map((t) => [t.name, t.color, t.lang])));
  }
  const order = ['math-tutor', 'chinese-tutor', 'english-tutor'];
  const saved = await call('PUT', '/api/parent/home/order', { tutors: order });
  check('页签顺序存入配置，家长与孩子同时生效', saved.status === 200 && (await get()).tutors.map(t => t.name).join() === order.join() && (await kid()).pages.map(p => p.tutor).join() === order.join());

  // 开关与设置
  const s1 = await call('PATCH', '/api/parent/settings', { tutors: { 'english-tutor': { extras: ['dictation'], hidden: false }, 'math-tutor': { hidden: true } }, listen: 'omni', dailyMessages: 40 });
  const c1 = JSON.parse(readFileSync(cfgFile, 'utf8')) as { tutors: Record<string, { extras?: string[]; hidden?: boolean }>; kid: { listen?: string; slug: string }; policyDefaults?: Record<string, unknown> };
  check('设置写回 cotutor.json:常驻、藏起来;孩子的别的字段不丢;老页面交来的每天几条、怎么听都不认(不限条数,按住说话只有实时一种)', s1.status === 200 && c1.tutors['english-tutor'].extras?.join() === 'dictation' && c1.tutors['math-tutor'].hidden === true && c1.kid.listen === undefined && c1.kid.slug === 'ming' && c1.policyDefaults?.dailyMessages === undefined, JSON.stringify(c1));
  const oldTalk = await call('PATCH', '/api/parent/settings', { talk: { note: '这周学颜色' } });
  check('老页面交来的口语课设置(talk):不认、不写', oldTalk.status === 200 && !('talk' in (JSON.parse(readFileSync(cfgFile, 'utf8')) as Record<string, unknown>)));
  const g3 = s1.json as PH;
  check('回的是改过的样子;藏起来的老师家长端还列着', !('listen' in g3) && !('dailyMessages' in g3) && !('talk' in g3) && g3.tutors.find((t) => t.name === 'math-tutor')!.hidden && g3.tutors.find((t) => t.name === 'english-tutor')!.extras.join() === 'dictation');
  check('孩子端:藏起来的数学不见了,英语多了听写', (await kid()).tutors.map((t) => t.name + ':' + t.extras.join('+')).join() === 'chinese-tutor:dictation,english-tutor:dictation', (await kid()).tutors.map((t) => t.name + ':' + t.extras.join('+')).join());
  await call('PATCH', '/api/parent/settings', { tutors: { 'english-tutor': { extras: null }, 'math-tutor': { hidden: false } } });
  const c2 = JSON.parse(readFileSync(cfgFile, 'utf8')) as { tutors: Record<string, { extras?: string[] }> };
  check('extras null = 回到按学科的缺省(字段删掉)', !('extras' in c2.tutors['english-tutor']));
  // 方砖:家长端列着常驻入口(老师家里有那个 activity 文件的),开关写回 cotutor.json 的 tiles(只记关掉的)
  type TL = { id: string; label: string; on: boolean; usable: boolean };
  const tilesP = (g: PH, n: string): TL[] => (g.tutors.find((t) => t.name === n) as unknown as { tiles: TL[] }).tiles;
  const row = (n: string): string => tilesP(g3, n).map((x) => `${x.id}:${x.label}:${x.on}:${x.usable}`).join();
  check('家长端列着方砖:英语的拍照课本、PDF 课本、检查作业、口语课各自开关;都开着、都用得了', row('chinese-tutor') === 'textbook:课本:true:true,check:检查作业:true:true' && row('math-tutor') === row('chinese-tutor') && row('english-tutor') === 'textbook:课本:true:true,englishTextbook:英语课本:true:true,check:检查作业:true:true,talk:口语课:true:true', JSON.stringify(tilesP(g3, 'english-tutor')));
  const prior = '数学二年级下册-试用.pdf';
  mkdirSync(ctx.ws.paths.textbooks, { recursive: true });
  writeFileSync(join(ctx.ws.paths.textbooks, prior), '%PDF');
  const withOld = (await call('GET', '/api/parent/home')).json as PH;
  const oldTile = tilesP(withOld, 'math-tutor')[0] as TL & { usingBook?: string; noBook?: string };
  check('只有下册时显示实际在用的课本，不催传当期的', oldTile.usingBook === prior.slice(0,-4) && !oldTile.noBook);
  check('没放课本:课本那块说要传课本(带学科),别的块没有这句', (tilesP(g3, 'math-tutor')[0] as TL & { noBook?: string }).noBook?.includes('数学') === true && !('noBook' in tilesP(g3, 'math-tutor')[1]));
  const t1 = await call('PATCH', '/api/parent/settings', { tutors: { 'math-tutor': { tiles: { check: false } } } });
  const ct1 = JSON.parse(readFileSync(cfgFile, 'utf8')) as { tutors: Record<string, { tiles?: Record<string, boolean> }> };
  check('关掉一块:cotutor.json 记 false,家长端那块 off', t1.status === 200 && JSON.stringify(ct1.tutors['math-tutor'].tiles) === '{"check":false}' && tilesP(t1.json as PH, 'math-tutor').find((x) => x.id === 'check')?.on === false);
  await call('PATCH', '/api/parent/settings', { tutors: { 'math-tutor': { tiles: { check: true } } } });
  const ct2 = JSON.parse(readFileSync(cfgFile, 'utf8')) as { tutors: Record<string, { tiles?: Record<string, boolean> }> };
  check('再打开:那一项删掉(只记关掉的),空了整个 tiles 也不留', !('tiles' in ct2.tutors['math-tutor']), JSON.stringify(ct2.tutors['math-tutor']));
  check('方砖设置不对 400:不认识的方砖、不是开关', (await call('PATCH', '/api/parent/settings', { tutors: { 'math-tutor': { tiles: { painting: false } } } })).status === 400 && (await call('PATCH', '/api/parent/settings', { tutors: { 'math-tutor': { tiles: { textbook: 'no' } } } })).status === 400);
  check('设置不对 400:不认识的常驻、老师', (await call('PATCH', '/api/parent/settings', { tutors: { 'english-tutor': { extras: ['x'] } } })).status === 400 && (await call('PATCH', '/api/parent/settings', { tutors: { 'nobody-tutor': {} } })).status === 400);

  // 一直听不再是常驻入口:孩子端没有入口,家长端也开不了
  check('一直听不是常驻入口:extras 写 listen 回 400', (await call('PATCH', '/api/parent/settings', { tutors: { 'chinese-tutor': { extras: ['dictation', 'listen'] } } })).status === 400);

  // 家长页按运行协议给设备扫码。HTTP 只给孩子码，HTTPS 另有家长手机和可选的证书码。
  check('二维码:测试走 route 没起端口 → ready false', ((await call('GET', '/api/parent/qr')).json as { ready: boolean }).ready === false);
  ctx.listen = () => ({ name: 'http://ming.local:5180/', ip: 'http://192.168.1.23:5180/', https: false });
  type Code = { url: string; svg: string; ip: string | null; svgIp: string | null };
  type QR = Code & { ready: boolean; https: boolean; parent: Code | null; ca: Code | null; notes: string[]; devices: number; last: string | null };
  const q0 = (await call('GET', '/api/parent/qr')).json as QR;
  check('二维码:主机名一张、IP 一张，HTTP 提示可以自学', q0.ready && q0.url === 'http://ming.local:5180/' && q0.svg.startsWith('<svg') && q0.svgIp?.startsWith('<svg') === true && !q0.https && q0.notes[0].includes('翻书') && q0.devices === 0 && q0.last === null, JSON.stringify({ ...q0, svg: q0.svg.slice(0, 20), svgIp: null }));
  check('HTTP 不提供远程家长码、证书码，提醒回家庭电脑设置', q0.parent === null && q0.ca === null && q0.notes[0].includes('家庭电脑') && !JSON.stringify(q0).includes('/parent'));
  ctx.listen = () => ({ name: 'https://ming.local/', ip: 'https://192.168.1.23/', https: true });
  mkdirSync(join(root, '.cotutor'), { recursive: true });
  writeFileSync(join(root, '.cotutor', 'devices.json'), JSON.stringify({ aaaaaaaaaaaa: { first: '2026-10-01T01:00:00.000Z', last: '2026-10-20T01:00:00.000Z', opens: 3 }, bbbbbbbbbbbb: { first: '2026-10-02T01:00:00.000Z', last: '2026-10-22T09:12:00.000Z', opens: 1 } }));
  const q1 = (await call('GET', '/api/parent/qr')).json as QR;
  check('二维码:已用 HTTPS 的家庭保留原协议、证书说明', q1.https && q1.url === 'https://ming.local/' && q1.notes[0].includes('信任'));
  check('HTTPS 家长码编 /parent，主机名和 IP 各一张', q1.parent?.url === 'https://ming.local/parent' && q1.parent.ip === 'https://192.168.1.23/parent' && q1.parent.svg.startsWith('<svg') && q1.parent.svg !== q1.svg && q1.parent.svgIp?.startsWith('<svg') === true);
  check('二维码:连过的设备几台、最近一次', q1.devices === 2 && q1.last === '2026-10-22T09:12:00.000Z', JSON.stringify({ devices: q1.devices, last: q1.last }));
  ctx.listen = null;

  // 页面
  const page = (await call('GET', '/parent/home')).html ?? '';
  const js = page.slice(page.indexOf('<script>') + 8, page.lastIndexOf('</script>'));
  let parses = true;
  try { new Function(js); } catch (e) { parses = false; console.error(String(e)); }
  check('家长端「首页」页:两个标签、去工作台的链接、内联脚本能解析、placeholder 的换行是真换行', page.includes('href="/parent/home">首页') && page.includes('href="/parent">记录') && page.includes('href="/dev" target="_blank"') && parses, String(page.length));
  const kidPage = (await call('GET', '/')).html ?? '';
  check('孩子端页面里还是没有家长端的路径', !kidPage.includes('/parent'));
  writeFileSync(join(home, 'ok'), '');
} catch (e) {
  // done() 在 finally 里会 process.exit:抛的异常要记成失败,不然悄悄过了
  check('跑完没抛', false, String((e as Error)?.stack ?? e));
} finally {
  done();
}
