/** 语文老师查字词和作业本取图要认同一本、同一页。几册故意用同名课，线的前后各有一个词。 */
import './_check.ts';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, loadImage } from '@napi-rs/canvas';
import { bookIndexOf, lessonBookOf, tongbianPages } from './_book.ts';
import { dictationBook } from './_dictation-book.ts';
import { startFakeChat } from './_fake-bailian-chat.ts';
import { writeKeys } from './_keys.ts';
import { lessonInit } from '../src/board/lesson.ts';
import { lessonOpen } from '../src/board/lesson-fit.ts';
import { buildBookIndex } from '../src/memory/textbook-index.ts';
import { materializePack, parseZonePack } from '../src/memory/textbook-pack.ts';
import { ZonePageSchema, zonesKidPage } from '../src/schema/zones.ts';
import { lookupTextbook, recallInBook, recallMatches } from '../src/runtime/textbook-recall.ts';
import { updateLesson } from '../src/runtime/journal/lesson-store.ts';
import { vaultZonesDir } from '../src/memory/textbook-disk.ts';
import { writeZonePages } from '../src/memory/textbook-zones.ts';
import { ruleZones } from '../src/memory/textbook-zones-rules.ts';
import { packDryRun } from '../src/runtime/runner.ts';

const ix = bookIndexOf(), zones = lessonBookOf(ix.file, ix).zones;
const upTo = (page: number, y = 1000) => ({ page, y });
const find = (word: string, n = 2, y?: number) => recallInBook(ix, zones, upTo(n, y), word);
assert.equal(find('井沿').length, 0);
assert.equal(find('飞呀飞').length, 0);
assert.equal(find('飞呀飞', 3)[0].page, '第2页');
assert.equal(find('飞呀飞', 3, 60).length, 0); // 线停在这一页的上半，下面的字还没学到
assert.ok(!find('月亮')[0].excerpt.includes('井沿'));
assert.equal(find('泡', 3)[0].source, '认字栏');
assert.equal(find('泡')[0].source, '题名');
assert.equal(find('圆像', 3).length, 0); // 相邻的两个生字不是词
assert.equal(find('说一说', 3).length, 0); // 课后题
assert.equal(find('水')[0].picture, undefined);
assert.equal(find('小鱼')[0].picture, undefined); // 不从整页猜图
assert.equal(find('.*').length, 0);
const tables = lessonBookOf(dictationBook.file, dictationBook).zones;
assert.equal(recallInBook(dictationBook, tables, upTo(2), '四海为家').length, 0);
assert.equal(recallInBook(dictationBook, tables, upTo(3), '四海为家')[0].source, '词语表');
assert.equal(recallInBook(dictationBook, tables, upTo(3), '宽')[0].source, '写字表');
assert.equal(recallInBook(dictationBook, tables, upTo(9), '花园')[0].lesson, '场景歌');

const page = zones.rules[2];
page.zones.push({ id: 'fish', label: '插图', kind: 'figure', box: [50, 510, 900, 810] });
assert.equal(find('小鱼')[0].picture, undefined); // 同页唯一的图也未必讲这个词
page.illustrations = [{ words: ['月亮'], box: [50, 500, 900, 800] }];
page.zones[0].teacher = { note: '保密内容' };
assert.ok(ZonePageSchema.safeParse(page).success);
assert.ok(!ZonePageSchema.safeParse({ ...page, illustrations: [{ words: ['月亮'], box: [900, 500, 50, 800] }] }).success);
assert.ok(!JSON.stringify(zonesKidPage(page)).includes('illustrations'));
assert.ok(!JSON.stringify(find('月亮')).includes('保密内容'));
assert.equal(find('保密内容').length, 0);
assert.deepEqual(find('月亮')[0].picture, { page: 2, box: [50, 500, 900, 800] });
assert.equal(find('小鱼')[0].picture, undefined);
const garden = { ...ix, lessons: ix.lessons.map(l => l.pages[0] === 2 ? { ...l, kind: 'garden' as const } : l) };
assert.equal(recallInBook(garden, zones, upTo(2), '月亮')[0].picture, undefined); // 快乐读书吧也有自然段
const last = zones.rules[3];
last.illustrations = [{ words: ['小鱼'], box: [100, 500, 900, 700] }];
assert.equal(find('小鱼', 3)[0].picture, undefined); // 规则分块下的课后题是 other
last.zones = last.zones.filter(z => z.kind !== 'other');
assert.equal(find('小鱼', 2)[0].picture, undefined);
assert.equal(find('小鱼', 3)[0].picture?.page, 3);
// 正文末页同时印有题目。即便明确关联了这个词，也不能把题图或习题下面的图带进田字格。
last.zones.push({ id: 'task', kind: 'problem', label: '读一读', box: [80, 450, 930, 770],
  children: [{ id: 'task.1', kind: 'figure', label: '连线图', box: [100, 500, 900, 700] }] });
assert.equal(find('小鱼', 3)[0].picture, undefined);
last.zones.pop();
last.zones.push({ id: 'task', kind: 'group', label: '看图', role: 'exercise', box: [100, 450, 900, 490] });
assert.equal(find('小鱼', 3)[0].picture, undefined);
last.illustrations = [{ words: ['小鱼'], box: [100, 160, 900, 240] }];
assert.equal(find('小鱼', 3)[0].picture?.page, 3); // 同页题目前的正文图
last.zones = last.zones.filter(z => z.kind !== 'para');
assert.equal(find('小鱼', 3)[0].picture, undefined); // 只有习题的尾页
page.illustrations = [{ words: ['月亮', '小鱼吹泡泡'], box: [50, 150, 900, 220] }];
page.zones[2] = { id: 'quiz', kind: 'problem', label: '读题', box: [50, 275, 900, 370], children: [page.zones[2]] };
assert.equal(find('月亮')[0].picture, undefined); // 只有题内段落提到这个词
assert.equal(find('小鱼吹泡泡')[0].picture, undefined); // 只在题名出现

const base = buildBookIndex(tongbianPages(), { title: ix.title, file: ix.file, sha: ix.sha });
const pack = parseZonePack(readFileSync(new URL('fixtures/anthology.zones.json', import.meta.url), 'utf8'));
const anthology = materializePack(pack, base);
const poems = { rules: {}, vault: Object.fromEntries(anthology.pages.map(p => [p.page, p])) };
assert.deepEqual(recallInBook(anthology.index, poems, upTo(2), '松间').map(h => h.lesson), ['山路']);
poems.vault[2].illustrations = [{ words: ['松间'], box: [100, 320, 560, 450] }];
assert.equal(recallInBook(anthology.index, poems, upTo(2), '松间')[0].picture?.page, 2);
poems.vault[2].illustrations = [{ words: ['松间'], box: [100, 700, 900, 940] }];
assert.equal(recallInBook(anthology.index, poems, upTo(2), '松间')[0].picture, undefined);

const home = mkdtempSync(join(tmpdir(), 'cotutor-recall-'));
process.env.HOME = home;
const fake = await startFakeChat({ reply: body => ({
  ...(body.tools?.some(t => t.function.name === 'lookup_textbook') ? { tool: { name: 'lookup_textbook', args: { word: '井沿' } } } : {}),
  text: '你想起哪一课了？[[写 井沿]]',
}) });
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext, route } = await import('../src/app/http/app.ts');
const tutor = 'chinese-tutor', now = new Date(2026, 11, 7, 14), date = '2026-12-07';
const current = '语文二年级上册-统编版.pdf', old = '语文一年级下册-人教统编版.pdf';
const next = '语文二年级下册-统编版.pdf', other = '语文一年级下册-另一版.pdf';
try {
  const { root } = await initWorkspace({ slug: 'recall', grade: 2, dir: join(home, 'ws'), now });
  const config = join(root, 'cotutor.json'), cfg = JSON.parse(readFileSync(config, 'utf8'));
  cfg.runtimes.api = { api: 'bailian', model: 'qwen-test' };
  cfg.tutors[tutor].runtime = 'api';
  cfg.tutors[tutor].book = current;
  writeFileSync(config, JSON.stringify(cfg));
  writeKeys(home, { payg: 'local-recall', workspaceId: 'ws-test' });
  const ws = loadWorkspace(root), dir = ws.paths.textbooks, cache = join(root, '.cotutor', 'textbooks');
  mkdirSync(dir, { recursive: true });
  mkdirSync(cache, { recursive: true });
  const marks = new Map<string, string>();
  let oldSha = '';
  for (const file of [current, old, next, other]) {
    const doc = new PDFDocument();
    for (let n = 1; n <= 3; n++) {
      const g = doc.beginPage(520, 736);
      g.font = '22px sans-serif'; g.fillText(file, 22, 110);
      if (n === 3) {
        // 正文与课后题之间的井口和井沿。未标注时即使有彩色也不猜图。
        for (const [radius, color] of [[75, '#9a6840'], [55, '#227aba']] as const) {
          g.fillStyle = color;
          g.beginPath(); g.ellipse(250, 148, radius, radius * 0.4, 0, 0, 2 * Math.PI); g.fill();
        }
      }
      doc.endPage();
    }
    const pdf = doc.close(), sha = createHash('sha1').update(pdf).digest('hex').slice(0, 16);
    if (file === old) oldSha = sha;
    writeFileSync(join(dir, file), pdf);
    writeFileSync(join(cache, sha + '.json'), JSON.stringify({ ...ix, sha, file }));
    marks.set(file, join(root, 'learned', createHash('sha256').update(pdf).digest('hex') + '.json'));
  }
  const mark = (file: string, page: number | null) => writeFileSync(marks.get(file)!, JSON.stringify({ line: page ? { place: { page, y: 1000 }, by: 'hand', on: date } : null }));
  const matches = (word: string) => recallMatches(ws, tutor, now, word);
  // 换到二年级上册以后，同版的一年级下册整册算学过；另一版和以后的册不算
  assert.deepEqual((await recallMatches(ws, tutor, now, '井沿', true)).map(m => m.file), [old]);
  mkdirSync(join(root, 'learned'), { recursive: true });
  const ctx = createContext(ws, { env: { ...process.env, COTUTOR_BRAIN_ENDPOINT: fake.baseURL }, now: () => now });
  // 孩子从字表找课文，只查话题绑定的那一册。跨册查词的推断、附表和插图不给孩子。
  const open = (thread: string, file: string, title: string) => updateLesson(ws, tutor, date, thread,
    () => lessonOpen(lessonInit(), lessonBookOf(file, { ...ix, file }), null, title));
  const recall = (char: string, params: Record<string, string> = {}) => route('GET', '/api/kid/textbook/recall?' +
    new URLSearchParams({ tutor, date, thread: '1400-101', char, ...params }), ctx);
  const fish = { title: '小鱼吹泡泡', entry: '小鱼吹泡泡@2' }, poem = { title: '静夜思', entry: '静夜思@4' };
  await open('1400-101', current, '识字表');
  assert.deepEqual((await recall('月')).json, { lessons: [] }); // 还没有线
  assert.equal((await recall('月亮')).status, 400);
  assert.equal((await recall('月', { thread: '' })).status, 400);
  mark(current, 2);
  assert.deepEqual((await recall('月')).json, { lessons: [fish] });
  assert.deepEqual((await recall('井')).json, { lessons: [] }); // 同课下一页
  mark(current, 6);
  const found = await recall('月');
  assert.equal(found.cacheControl, 'no-store');
  assert.deepEqual(found.json, { lessons: [poem, fish] });
  assert.deepEqual((await recall('静')).json, { lessons: [poem] }); // 题名
  assert.deepEqual((await recall('地')).json, { lessons: [poem] }); // 不收园地
  assert.deepEqual((await recall('月', { tutor: 'math-tutor' })).json, { lessons: [] });
  await open('1400-101', current, '静夜思');
  assert.deepEqual((await recall('静')).json, { lessons: [poem] }); // 已学的当前课也可以回顾
  mark(current, null);
  assert.deepEqual((await recall('月')).json, { lessons: [] });
  await open('1400-102', old, '识字表');
  assert.deepEqual((await recall('月', { thread: '1400-102', b: current })).json, { lessons: [poem, fish] }); // 旧册整册都学过
  assert.equal(existsSync(join(cache, 'zones')), false);
  mark(current, 2); mark(next, 3); mark(other, 3);
  const activity = { name: '检查作业', params: {} };
  const dry = await packDryRun(ws, tutor, { from: 'kid', at: now, text: '井沿怎么写', activity });
  assert.match(dry.pack.lookup?.at(-1) ?? '', /井沿.*一年级下册.*小鱼吹泡泡/);
  assert.equal(existsSync(join(cache, 'zones')), false);
  assert.deepEqual((await matches('井沿')).map(m => m.file), [old]);
  assert.deepEqual((await matches('小鱼')).map(m => m.file), [current, old]);
  assert.deepEqual(await recallMatches(ws, 'math-tutor', now, '小鱼'), []);
  mark(old, 2); // 旧册留着的线不再管用
  assert.deepEqual((await matches('井沿')).map(m => m.file), [old]);
  mark(current, null);
  assert.deepEqual((await matches('小鱼')).map(m => m.file), [old]);
  mark(current, 2);
  const answer = await lookupTextbook(ws, tutor, now, '井沿');
  assert.match(answer, /一年级下册.*第2页/);
  assert.doesNotMatch(answer, /二年级|另一版|\.pdf|\.zones/);
  const ask = async (name: string) => {
    const started = await ctx.runner.send(tutor, { from: 'kid', text: '井沿怎么写', newThread: true, activity: { name, params: {} } });
    const index = await started.done;
    return { thread: started.thread, message: index.messages.find(m => m.job === started.job)! };
  };
  await ask('检查作业');
  assert.equal(fake.requests[0].tools, undefined);
  assert.ok(JSON.stringify(fake.requests[0].messages).includes('查「井沿」在学过的课里'));
  ctx.ws.config.tutors[tutor].policy = { tools: 'on' };
  const { thread, message } = await ask('检查作业');
  assert.equal(message.result, 'ok');
  assert.equal(message.tools?.[0]?.name, 'lookup_textbook');
  assert.equal(message.tools?.[0]?.arg, '井沿');
  assert.equal(message.tools?.[0]?.ok, true);
  assert.ok(JSON.stringify(fake.requests.at(-1)?.messages.at(-1)).includes('一年级下册'));
  const image = (word: string) => route('GET', '/api/kid/homework/illustration?' + new URLSearchParams({ tutor, date, thread, word }), ctx);
  assert.equal((await image('井沿')).status, 204); // 未标注的彩色区域不下发
  const index = { ...ix, file: old, sha: oldSha };
  const marked = ruleZones(index).filter(p => p.page === 2 || p.page === 3);
  marked[1].illustrations = [{ words: ['井沿'], box: [325, 155, 642, 245] }];
  await writeZonePages(vaultZonesDir(dir, index.sha), index, marked, 'workbench');
  const art = await image('井沿');
  assert.equal(art.contentType, 'image/jpeg');
  assert.equal(art.cacheControl, 'no-store');
  const result = await loadImage(art.body as Buffer);
  assert.ok(result.width <= 480 && result.height <= 300 && result.width > result.height);
  assert.equal((await image('小鱼')).status, 204);
  assert.equal((await image('../井沿')).status, 204);
  await ask('看图说话');
  assert.ok(!fake.requests.at(-1)?.tools?.some(t => t.function.name === 'lookup_textbook'));
  console.log('按学到哪跨册查字词，老师工具、口头提问和田字格只用学过的课文。');
} finally {
  await fake.close();
  rmSync(home, { recursive: true, force: true });
}
