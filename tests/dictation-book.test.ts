/**
 * 听写「选一课」:课本书后的词语表、写字表怎么读成一课一行(src/memory/textbook-words.ts),和 /api/dictation/book、
 * POST /api/dictation {book} 照书上的词开一次听写、再写一遍里描红那遍不算再写(src/app/dictation/route.ts)。
 * 书是这里造的几页(排法照人教统编语文二上的书后表,2026-11-22 量的字距;字是编的);真书走 scripts/probe-dictation.mjs 前手动看一遍。
 */
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { check, done } from './_check.ts';
import { dictationBook as ix, line } from './_dictation-book.ts';

const { bookWordTables, charSay, lessonOfRow } = await import('../src/memory/textbook-words.ts');
const { handleDictation } = await import('../src/app/dictation/route.ts');
type Deps = Parameters<typeof handleDictation>[2];

const t = bookWordTables(ix);
check('词语表:一课一行,编号照栏各自起;接着的一行并进上一课;词照字距切(四海为家是一个词)', t.ci?.title === '词语表' && t.ci.printed === 20 && t.ci.rows.map((r) => `${r.key}:${r.words.join(' ')}`).join('|') === '阅读1:妈妈 他们 四海为家 过去 孩子|阅读2:如果 已经|识字1:树叶 飞鸟 花园 叶子 红领巾', JSON.stringify(t.ci?.rows));
check('词语表:课名对上目录(阅读 1 是小鱼吹泡泡,识字 1 是场景歌);页码、「(共…)」不进来', t.ci?.rows.map((r) => r.lesson).join() === '小鱼吹泡泡,古诗两首,场景歌');
check('写字表:一个字一项;园地的字和它同一排(读出来在它前面也认得),不并进上一课', t.zi?.rows.map((r) => `${r.key}:${r.words.join('')}`).join('|') === '阅读1:两条哪宽|阅读2:如果已|语文园地一:转夹|识字1:处块' && t.zi.rows[2].garden === true, JSON.stringify(t.zi?.rows));
check('栏 + 编号找课:单元名里带这个栏的那一课', lessonOfRow(ix.lessons, '识字', '1')?.title === '场景歌' && lessonOfRow(ix.lessons, '阅读', '1')?.title === '小鱼吹泡泡' && lessonOfRow(ix.lessons, null, '9') === null);
check('写字表的字怎么念:同一课词语表里带它的词;没有就别的课;都没有不写', charSay('如', t.ci, '阅读2') === '如,如果的如' && charSay('孩', t.ci, '阅读2') === '孩,孩子的孩' && charSay('夹', t.ci, '语文园地一') === undefined);
check('书后没有这两张表:两样都是 null', JSON.stringify(bookWordTables({ ...ix, lessons: ix.lessons.filter((l) => l.kind !== 'other') })) === '{"ci":null,"zi":null}');

const variants = bookWordTables({ ...ix, pages: [
  { ...ix.pages[0], lines: [line(40, 20, 18, ['.12.加减']), line(80, 20, 18, ['.14.东西'])] },
  { ...ix.pages[1], lines: [
    line(40, 20, 16, ['.12.加法.减法.']), line(60, 20, 16, ['..数学.加减']),
    line(80, 20, 12, ['语文园地']), line(80, 100, 16, ['鲜花']), line(100, 100, 16, ['草地']),
    line(120, 100, 16, ['小河']), line(120, 20, 12, ['语文园地']),
    line(140, 20, 12, ['汉语拼音']), line(160, 20, 16, ['音节']),
  ] },
] });
check('点号间隔的课号和续行', variants.zi?.rows.map(r => r.key + r.words.join('')).join() === '12加减,14东西'
  && variants.ci?.rows[0].words.join() === '加法,减法,数学,加减');
check('无编号的园地各自成组且能续行，栏名和后面的行不混入', variants.ci?.rows.map(r => r.words.join('')).join() === '加法减法数学加减,鲜花草地,小河'
  && variants.ci.rows[1].key !== variants.ci.rows[2].key);

// ---- 接口 ----
const root = mkdtempSync(join(tmpdir(), 'cotutor-dict-book-'));
let hasBook = true;
const deps: Deps = {
  root, now: () => new Date(2026, 10, 22, 19, 30),
  reader: (x) => x ?? 'chinese-tutor',
  display: () => '语文老师', face: () => null, say: async () => null, voiced: () => true, medians: async () => null,
  recognize: async () => ({ ok: false, items: [], lesson: null, full: [], ms: 0, error: 'no' }) as never,
  book: async (tutor) => (hasBook && tutor === 'chinese-tutor' ? { title: ix.title, tables: t, last: '阅读2' } : null),
};
type J = Record<string, any>;
const call = async (method: string, path: string, body?: unknown): Promise<{ status: number; json: J }> => {
  const r = await handleDictation(method, new URL('http://x' + path), deps, body);
  return { status: r?.status ?? 0, json: (r as { json?: J })?.json ?? {} };
};

const g = await call('GET', '/api/dictation/book?tutor=chinese-tutor');
check('GET book:册名、两张表、上次翻到的那一行', g.status === 200 && g.json.book === ix.title && g.json.last === '阅读2' && g.json.ci.rows.length === 3 && g.json.zi.rows.length === 4);
hasBook = false;
check('没有课本:{book: null}(页面直接拍照)', (await call('GET', '/api/dictation/book?tutor=chinese-tutor')).json.book === null);
hasBook = true;

const s1 = await call('POST', '/api/dictation', { book: { table: 'ci', key: '阅读1', skip: [1] }, tutor: 'chinese-tutor' });
check('照书上开一次:词是服务端从表里现读的,划掉的不写;课名、哪张表哪一行记下来;交卷前孩子端拿不到字', s1.status === 201 && JSON.stringify(s1.json.sizes) === '[2,4,2,2]' && s1.json.lesson === '小鱼吹泡泡' && s1.json.book.key === '阅读1' && s1.json.book.printed === 20 && !JSON.stringify(s1.json).includes('妈妈'), JSON.stringify(s1.json));
const s2 = await call('POST', '/api/dictation', { book: { table: 'zi', key: '阅读2' }, tutor: 'chinese-tutor' });
const full2 = await call('GET', `/api/dictation/${s2.json.id}`);
check('写字表开一次:一个字一个词,念法带上词', s2.status === 201 && full2.json.words.map((w: J) => w.chars + '/' + (w.say ?? '')).join(' ') === '如/如,如果的如 果/果,如果的果 已/已,已经的已');
check('表里没有这一行 404;全划掉 400', (await call('POST', '/api/dictation', { book: { table: 'ci', key: '阅读9' } })).status === 404 && (await call('POST', '/api/dictation', { book: { table: 'ci', key: '阅读2', skip: [0, 1] } })).status === 400);

// 再写一遍:描红那遍(trace)不算再写,对一对看的是没描红的那遍
const id = s2.json.id;
const one = { chars: [{ strokes: [[[100, 100, 1], [200, 200, 2]]], undos: 0 }] };
for (let i = 0; i < 3; i++) await call('PUT', `/api/dictation/${id}/first/${i}`, one);
await call('POST', `/api/dictation/${id}/check`);
const tr = await call('POST', `/api/dictation/${id}/rewrites/0`, { ...one, chars: [{ strokes: [[[300, 300, 5], [310, 310, 6]]], undos: 0 }], trace: true });
const a0 = tr.json.answers[0];
check('描红那遍:traced 有笔、不算再写(rewrote false),ink 还是第一遍', tr.status === 200 && a0.traced?.[0]?.[0]?.[0]?.[0] === 300 && a0.rewrote === false && a0.ink[0][0][0][0] === 100 && a0.first[0][0][0][0] === 100);
const fr = await call('POST', `/api/dictation/${id}/rewrites/0`, { chars: [{ strokes: [[[500, 500, 9], [510, 510, 10]]], undos: 0 }], self: true });
const b0 = fr.json.answers[0];
check('自己写的那遍:算再写,ink 换成它;first 还是第一遍', b0.rewrote === true && b0.ink[0][0][0][0] === 500 && b0.first[0][0][0][0] === 100);
const list = await call('GET', '/api/dictation');
const row = list.json.sessions.find((x: J) => x.id === id);
check('家长的列表:带课本那一行;描红不算「又写过」', row.book?.key === '阅读2' && row.lesson === '古诗两首');

// 同一分钟拍两张也分行；重听写只在原照片行显示进度，家长牌和别的老师的词不会进册。
const image = 'data:image/jpeg;base64,' + Buffer.from('照片').toString('base64');
const [left, right] = await Promise.all([1, 2].map(() => call('POST', '/api/dictation/photos', { image, lang: 'en' })));
const words = [{ chars: 'pear', say: 'a pear' }, { chars: 'apple' }];
const tutor = 'english-tutor';
const [a, b] = await Promise.all([left, right].map((photo) => call('POST', '/api/dictation', { tutor, photo: photo.json.id, words })));
await call('POST', '/api/dictation', { tutor: 'other', photo: left.json.id, words });
const rows = async () => (await call('GET', '/api/dictation/wordbook?tutor=english-tutor')).json.rows as J[];
const original = await rows();
check('同日两张照片各一行，按拍照听写顺序，只列本老师', a.json.id !== b.json.id && original.length === 2 && original[0].day === original[1].day && original.map((r) => r.photo).includes(right.json.id) && original.every((r) => r.words.join() === 'pear,apple'));
const again = (row: string, skip: number[], who = tutor) => call('POST', '/api/dictation', { row: { id: row, skip }, tutor: who });
const repeat = await again(a.json.id, [1]);
check('旧行划掉一个，只听服务端原词，保留念法', repeat.status === 201 && repeat.json.sizes.length === 1 && !JSON.stringify(repeat.json).includes('pear') && (await call('GET', '/api/dictation/' + repeat.json.id + '/say/0?text=1')).json.text === 'a pear');
check('重听写仍是原来两行，原词和原记录都在', (await rows()).length === 2 && (await rows()).find((r) => r.id === a.json.id)?.resume.id === repeat.json.id && (await rows()).find((r) => r.id === a.json.id)?.words.length === 2);
check('不接受别的老师的行、全划掉或越界', (await again(a.json.id, [], 'other')).status === 404 && (await again(a.json.id, [0,1])).status === 400 && (await again(a.json.id, [-1])).status === 400);
await call('POST', '/api/dictation/' + repeat.json.id + '/check');
await call('POST', '/api/dictation/' + repeat.json.id + '/done');
check('重写完原行不再提示接着写', (await rows()).find((r) => r.id === a.json.id)?.resume === null);

done();
