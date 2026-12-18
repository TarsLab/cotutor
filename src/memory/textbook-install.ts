/** 本地、社区和会员共用的分块包安装。先对原件解引用，整批校验通过后覆盖所交付的页。 */
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { zoneFile, type BookIndex, type Workspace, type ZoneRelease, type GuideRelease, type ZonePack } from '../schema/index.ts';
import { activeZoneDir, installedZonesDir, guideObjectsDir, vaultZonesDir, withZoneWrite } from './textbook-disk.ts';
import { materializePack, parseZonePack } from './textbook-pack.ts';
import { pdfIdentity, indexBookFile, textbookFiles } from './textbook-pdf.ts';
import { indexQuestions } from './textbook-questions.ts';
import { readZoneBook, readZoneDir, writeZonePages, zonePageFiles } from './textbook-zones.ts';

export async function installZonePack(ws: Workspace, data: string, expected?: ZoneRelease, release?: GuideRelease) {
  const pack = parseZonePack(data), c = pack.content;
  if (expected && (expected.source !== c.source.sha256 || expected.revision !== c.revision || expected.extractor !== c.extractor)) throw new Error('下载内容与清单不符');
  return install(ws, data, pack, { release });
}

/** 开服时同一修订也可能改过讲词。摘要相同就省去 PDF 提取，确实要换才在册锁里备份。 */
export async function updateLocalGuide(ws: Workspace, data: string, backup: () => Promise<void>) {
  const pack = parseZonePack(data);
  const root = installedZonesDir(ws.root, pack.content.source.sha256);
  const active = await activeZoneDir(root);
  if (active !== root && (await readZoneBook(active))?.pack?.digest === pack.sha256) return null;
  return install(ws, data, pack, { backup });
}

async function install(ws: Workspace, data: string, pack: ZonePack, opts: { release?: GuideRelease; backup?: () => Promise<void> }) {
  const books = ws.paths.textbooks, c = pack.content, { release, backup } = opts;
  for (const file of await textbookFiles(books)) {
    const pdf = join(books, file), before = await stat(pdf);
    if (before.size !== c.source.bytes) continue;
    const id = await pdfIdentity(pdf);
    if (id.sha256 !== c.source.sha256) continue;
    // 版式随包确定，家庭给 PDF 改名也能使用同一组候选格。
    const title = { prose: '课文', math: '数学', science: '科学', english: '英语' }[c.layout];
    const base = await indexBookFile(pdf, join(ws.root, '.cotutor', 'textbooks', 'original', id.sha256), title, false, id.sha);
    const { index, pages } = materializePack(pack, base);
    index.file = file;
    index.title = file.replace(/\.pdf$/i, '');
    const root = installedZonesDir(ws.root, id.sha256);
    const legacy = vaultZonesDir(books, id.sha);
    await withZoneWrite(root, async () => {
      const current = await activeZoneDir(root);
      const active = current === root ? await activeZoneDir(legacy) : current;
      const meta = await readZoneBook(active);
      if (meta?.pack && meta.pack.sha256 !== id.sha256) throw new Error('本地分块包的指纹与原件不符');
      if (backup) {
        if (active !== legacy && !meta) throw new Error('读不到当前的分块记录');
        if (meta?.pack && meta.pack.revision > c.revision) throw new Error(`已装第 ${meta.pack.revision} 版，跳过较早的第 ${c.revision} 版`);
        if (meta?.pack?.commit && meta.pack.revision === c.revision && meta.pack.digest !== pack.sha256) throw new Error('同一修订与已安装的会员讲稿不同');
      }
      if (release && current !== root && meta?.pack?.commit) {
        if (meta.pack.revision > release.revision) throw new Error('本地已安装更新的讲稿修订');
        if (meta.pack.revision === release.revision && meta.pack.digest !== pack.sha256) throw new Error('同一讲稿修订的内容不一致');
      }
      const fallback = new Set(c.pages.filter(p => p.fallback).map(p => p.page));
      const saved = !release && fallback.size ? await readZoneDir(active) : undefined;
      const applying = pages.filter(p => !fallback.has(p.page) || !saved?.pages[p.page]);
      const replaced = new Set(applying.map(p => p.page));
      const stored = active === legacy ? null : await readFile(join(active, '.index.json'), 'utf8')
        .then(s => JSON.parse(s) as { sha256: string; index: BookIndex }).catch(() => null);
      const previous = stored?.sha256 === id.sha256 && stored.index?.v === index.v && stored.index.pages?.length === index.pages.length ? stored.index : null;
      if (current !== root && previous && meta?.pack?.commit === release?.commit && meta?.pack?.digest === pack.sha256 && applying.every(p => meta.pages[p.name!]?.by === 'pack')) {
        const installed = saved ?? await readZoneDir(active);
        if (isDeepStrictEqual(previous.lessons, index.lessons) && isDeepStrictEqual(previous.toc, index.toc) &&
          applying.every(p => isDeepStrictEqual(installed.pages[p.page], p) && isDeepStrictEqual(previous.pages[p.page - 1], index.pages[p.page - 1]))) return;
      }
      if (backup) {
        if (Object.values(meta?.pages ?? {}).some(p => p.by === 'workbench' && replaced.has(p.pdf))) throw new Error('要更新的页在工作台改过，保留这册原稿');
        await backup();
      }
      const generation = randomUUID(), target = join(root, '.packages', generation);
      const pointer = join(root, '.' + generation + '.tmp');
      await mkdir(target, { recursive: true });
      try {
        if (!release && active !== legacy && replaced.size < index.pages.length) {
          if (!previous) throw new Error('已安装分块的索引无法读取，请导入完整的分块包');
          index.pages = index.pages.map(p => replaced.has(p.n) ? p : previous.pages[p.n - 1]);
        }
        if (!release && applying.some(p => meta?.pages[p.name!] && !replaced.has(meta.pages[p.name!].pdf))) {
          throw new Error('新页名与本地保留的其他页重名');
        }
        const stale = new Set(Object.entries(meta?.pages ?? {}).filter(([, p]) => replaced.has(p.pdf)).map(([name]) => zoneFile(name)));
        for (const f of release ? [] : await zonePageFiles(active)) if (!stale.has(f)) await copyFile(join(active, f), join(target, f));
        if (meta && !release) {
          meta.pages = Object.fromEntries(Object.entries(meta.pages).filter(([, p]) => !replaced.has(p.pdf)));
          await writeFile(join(target, 'book.json'), JSON.stringify(meta));
        }
        await writeZonePages(target, index, applying, 'pack');
        const visible = !release && (await zonePageFiles(target)).length > applying.length
          ? Object.values((await readZoneDir(target)).pages) : applying;
        await indexQuestions(ws.root, id.sha256, target, visible);
        const updated = (await readZoneBook(target))!;
        updated.pack = { sha256: id.sha256, revision: c.revision, digest: pack.sha256, ...(release ? { commit: release.commit, units: release.units.map(u => ({ id: u.id, title: u.title, sha256: u.sha256 })) } : {}) };
        await writeFile(join(target, 'book.json'), JSON.stringify(updated));
        await writeFile(join(target, '.index.json'), JSON.stringify({ sha256: id.sha256, index }));
        const now = await stat(pdf);
        if (now.ino !== before.ino || now.ctimeMs !== before.ctimeMs || now.size !== before.size) throw new Error('安装期间 PDF 已更换');
        if (!release) {
          const objects = guideObjectsDir(ws.root, id.sha256);
          await mkdir(objects, { recursive: true });
          const tmp = join(objects, generation + '.tmp');
          try { await writeFile(tmp, data); await rename(tmp, join(objects, pack.sha256 + '.zones.json')); }
          finally { await rm(tmp, { force: true }); }
        }
        await writeFile(pointer, generation);
        await rename(pointer, join(root, '.current'));
      } catch (e) {
        await rm(target, { recursive: true, force: true });
        throw e;
      } finally { await rm(pointer, { force: true }); }
    });
    return { file, sha256: id.sha256, revision: c.revision, pages: pages.length };
  }
  throw new Error('教材目录中没有与分块包 SHA-256 相符的 PDF');
}
