/** 为同一临时家庭制造多代会员讲稿，检查回收边界、跨代共享、在读保护与下载互斥。 */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rename, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { guideAudioSample } from './_guide-audio.ts';
import { BOOK_INDEX_VERSION, type Workspace, type ZonePage } from '../src/schema/index.ts';
import { MATH_2B_SOURCE, SQUARES_SOURCE } from '../src/schema/book-squares.ts';
import { guideObjectsDir, installedZonesDir, withGuideObjects } from '../src/memory/textbook-disk.ts';
import { cleanupGuideHistory } from '../src/memory/textbook-guide-cleanup.ts';
import { blockGuideRevision, prepareGuideRestore, recoverGuide } from '../src/memory/textbook-guide-safety.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { indexQuestions } from '../src/memory/textbook-questions.ts';
import { readZoneBook, writeZonePages } from '../src/memory/textbook-zones.ts';
import { hash } from '../src/memory/textbook-update.ts';

for (const [source, kind] of [[SQUARES_SOURCE, 'page'], [hash('原件'), 'book'], [MATH_2B_SOURCE, 'book']] as const) {
  const root = await mkdtemp(join(tmpdir(), 'guide-cleanup-'));
  const books = join(root, '教材'), file = '数学.pdf', sha = 'a'.repeat(16);
  const ws = { root, paths: { textbooks: books } } as Workspace;
  const base = installedZonesDir(root, source), objects = guideObjectsDir(root, source);
  const audio = join(objects, 'audio'), pointer = join(base, '.current'), original = guideAudioSample();
  const day = 24 * 60 * 60_000, later = Date.now() + 32 * day;
  const sweep = (now = later) => cleanupGuideHistory(ws, source, now);

  const saved: { id: string; dir: string; unit: string; question: string; voice: string }[] = [];
  async function install(revision: number, unique = revision, previous = revision - 1) {
    const id = randomUUID(), dir = join(base, '.packages', id);
    const script = structuredClone(original.script);
    const clip = script.audio!.clips[0], data = Buffer.from(original.objects.get(clip.sha256)!);
    data[data.length - 1] = unique + 100;
    clip.sha256 = hash(data);
    const voice = join(audio, clip.sha256 + '.mp3');
    await writeFile(voice, data);
    const page: ZonePage = { name: '76', kind: '正文', page: 81, zones: [
      { id: '76-1.3', label: '三图', kind: 'problem', box: [0, 0, 1000, 1000], explanation: script },
    ] };
    await writeZonePages(dir, { sha, title: '数学' }, [page], 'pack');
    await indexQuestions(root, source, dir, [page]);
    const question = join(objects, 'questions', hash(JSON.stringify(script)) + '.json');
    const raw = JSON.stringify({ unique }), unit = join(objects, hash(raw) + '.zones.json');
    await writeFile(unit, raw);
    const pack = { sha256: source, revision, digest: hash(raw), commit: 'f'.repeat(40),
      units: [{ id: kind === 'page' ? 'math-2a-p76' : 'math', title: '第76页三图', sha256: hash(raw) }] };
    await writeFile(join(dir, 'book.json'), JSON.stringify({ ...await readZoneBook(dir), pack }));
    await writeFile(join(dir, '.index.json'), JSON.stringify({ sha256: source, index: { sha, v: BOOK_INDEX_VERSION } }));
    if (previous) {
      await prepareGuideRestore(saved[previous - 1].dir, dir, source, revision, kind);
    }
    saved.push({ id, dir, question, unit, voice });
    await writeFile(pointer, id);
  }
  function check(revision: number, hasDir = true, hasFiles = hasDir) {
    const { dir, unit, question, voice } = saved[revision - 1];
    assert.equal(existsSync(dir), hasDir, '安装代 ' + revision);
    for (const path of [unit, question, voice]) assert.equal(existsSync(path), hasFiles, path);
  }

  try {
    await mkdir(books);
    await writeFile(join(books, file), '原件');
    await mkdir(audio, { recursive: true });
    for (const [id, bytes] of original.objects) await writeFile(join(audio, id + '.mp3'), bytes);
    for (let i = 1; i <= 6; i++) await install(i);
    if (source === MATH_2B_SOURCE) {
      await sweep();
      check(2); check(3); // 转盘所在册不参与这次清理
      continue;
    }
    await sweep(Date.now());
    check(2); check(3);
    const bad = join(saved[1].dir, '.guide-restore'), receipt = await readFile(bad);
    await writeFile(bad, '{');
    await sweep();
    check(2); check(3);
    await writeFile(bad, receipt);
    const extra = join(saved[1].dir, '手校备忘');
    await writeFile(extra, '保留');
    await sweep();
    assert.equal(await readFile(extra, 'utf8'), '保留');
    check(2); check(3);
    await rm(extra);
    const moved = join(root, '移走的讲稿');
    await rename(objects, moved);
    await symlink(moved, objects, 'dir');
    await sweep();
    check(2);
    await rm(objects);
    await rename(moved, objects);
    await blockGuideRevision(base, 4, kind);
    const lost = saved[4].voice, archived = lost + '.old';
    await rename(lost, archived);
    await sweep();
    check(2); check(3); // 第 5 版缺录音，第 4 版被隔离，须保留更早的可用版本
    await rename(archived, lost);
    const unknown = join(audio, hash('其他录音') + '.mp3');
    await writeFile(unknown, '其他录音');
    const note = join(saved[3].dir, '.guide-restore');
    await utimes(note, new Date(later - day), new Date(later - day));
    let finished = false, waiting!: Promise<void>;
    await withGuideObjects(root, source, async () => {
      waiting = sweep().then(() => { finished = true; });
      await new Promise(r => setTimeout(r, 60));
      assert.equal(finished, false);
      check(2);
    });
    await waiting;
    check(1); // 首装不自动删
    check(2, false);
    check(3); // 被第 4 版替换还没有满 30 天
    check(4); check(5); check(6);
    await sweep(later + 32 * day);
    check(3, false);
    const shared = original.script.audio!.clips[1].sha256;
    assert.ok(existsSync(join(audio, shared + '.mp3')));
    assert.equal(await readFile(unknown, 'utf8'), '其他录音');
    if (kind === 'page') {
      assert.ok(await recoverGuide(ws, source, {active: saved[5].dir, kind, revision: 6}));
      assert.equal(await readFile(pointer, 'utf8'), saved[4].id);
      check(5);
      continue;
    }
    // 旧链已经截断；回退后的另一条分支仍引用第 4 版的所有对象。
    await install(7, 4, 5);
    await install(8, 8, 6);
    const index = await bookIndex(books, join(root, '.cotutor', 'textbooks'), file, 'installed', saved[4].id);
    assert.ok(index);
    await sweep(later + 32 * day);
    check(4, false, true);
    check(5); // 正在读旧代
    check(6); check(7); check(8);
    assert.equal(await readFile(pointer, 'utf8'), saved[7].id);
    await install(9, 9, 8);
    await install(10);
    await sweep(later + 32 * day);
    check(5); check(6); // 新版本仍能沿更新记录找到在读的第 5 版
  } finally { await rm(root, { recursive: true, force: true }); }
}
console.log('讲稿清理保留当前、前两代、在读课、其他分支与共享对象，跳过符号链接和手校文件');
