/**
 * 听写与录像共用按次取音的接口。用临时教学包核对旧记录、划词后的组词，以及坏录音不能被旧缓存顶替。
 * 课本与照片即使有同样的字和报词，只有选了原册的听写才用已审配音。
 */
import './_check.ts';
import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { keysHome } from './_keys.ts';
import { dictationBook } from './_dictation-book.ts';
import { bookWordTables } from '../src/memory/textbook-words.ts';
import { cardVoice, type GradeAudioManifest } from '../src/schema/index.ts';
import { createSession, readSession } from '../src/scenes/dictation/store.ts';

const home = keysHome();
process.env.HOME = home;
const { initWorkspace } = await import('../src/app/cli/init.ts');
const { readManifest, writeManifest } = await import('../src/app/cli/shipped.ts');
const { loadWorkspace } = await import('../src/app/workspace.ts');
const { createContext } = await import('../src/app/http/app.ts');
const { dictationDeps, handleDictation } = await import('../src/app/dictation/route.ts');
const { audioDigest } = await import('../src/app/grade-audio.ts');
try {
  const { root } = await initWorkspace({ slug: 'reader', dir: join(home, 'ws') });
  const ws = loadWorkspace(root), tutor = 'chinese-tutor', voice = cardVoice(ws.config.tutors, tutor)!;
  const file = dictationBook.file, pdf = Buffer.from('%PDF-1.4 synthetic dictation'), bookSha256 = audioDigest(pdf);
  await mkdir(ws.paths.textbooks, { recursive: true });
  await writeFile(join(ws.paths.textbooks, file), pdf);
  const tables = bookWordTables(dictationBook);
  tables.ci!.rows[0].words.push('转动');
  tables.zi!.rows[2].words.unshift('字');
  const deps = dictationDeps(createContext(ws));
  deps.book = async () => ({ file, title: dictationBook.title, tables, last: null });
  const fallback = '家庭配音.mp3';
  deps.say = async () => fallback;
  const start = await handleDictation('POST', new URL('http://x/api/dictation'), deps,
    { tutor, book: { file, table: 'zi', key: '语文园地一', skip: [0] } });
  assert.equal(start?.status, 201);
  assert(!JSON.stringify(start.json).includes('转'));
  const id = (start.json as { id: string }).id;
  const say = async (session = id, path = '0') =>
    (await handleDictation('GET', new URL('http://x/api/dictation/' + session + '/say/' + path), deps, undefined))!;
  const text = () => say(id, '0?text=1').then(r => r.json);
  assert.deepEqual(await text(), { text: '转,转动的转' });
  assert.equal((await say()).file, fallback);

  const frame = Buffer.alloc(480);
  frame.set([0xff, 0xf3, 0xe4, 0xc0]);
  const clip = Buffer.concat(Array(20).fill(frame)), sha256 = audioDigest(clip);
  const requestSha256 = audioDigest(JSON.stringify(['zi', '语文园地一', '转', '转,转动的转']));
  const manifest: GradeAudioManifest = {
    version: 1, grade: 2, revision: 1, bookSha256, voice, reviewedAt: '2026-12-22T11:00:00+08:00',
    items: [{ scene: 'dictation', requestSha256, sha256, cue: '转,转身的转' }],
  };
  const raw = JSON.stringify(manifest), hash = audioDigest(raw), dir = join(root, '.cotutor', 'grade-audio', hash);
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'manifest.json'), raw);
  await writeFile(join(dir, sha256 + '.mp3'), clip);
  await writeManifest(root, { ...await readManifest(root), gradeAudio: [{ name: 'demo', hash, bookSha256, voice, revision: 1, count: 1 }] });

  const audio = await say();
  assert.equal(audio.status, 200);
  assert.equal(audio.cacheControl, 'no-store');
  assert.deepEqual(await readFile(audio.file!), clip);
  assert.deepEqual(await text(), { text: '转,转身的转' });
  const session = (await readSession(root, id))!;
  assert.equal(session.words[0].say, '转,转动的转');
  assert.equal((await say(id, '1')).file, fallback, '同一行未覆盖的字继续使用家庭配音');
  const photo = await createSession(root, { tutor, words: session.words, photo: 'a' }, new Date());
  assert.equal((await say(photo.id)).file, fallback);
  const old = await createSession(root, { tutor, words: session.words, book: { ...session.book!, file: undefined } }, new Date());
  assert.equal((await say(old.id)).file, fallback, '没记录册名时不能借当前册');
  await rm(join(dir, sha256 + '.mp3'));
  assert.equal((await say()).status, 404, '已审录音丢失不使用旧错音');
  await writeFile(join(ws.paths.textbooks, file), '另一册');
  assert.equal((await say()).file, fallback, '同名 PDF 换册后不能沿用原册的包');
} finally {
  await rm(home, { recursive: true, force: true });
}
