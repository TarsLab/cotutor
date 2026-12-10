/** 本地、社区和会员共用的分块包安装。先对原件解引用，整批校验通过后覆盖所交付的页。 */
import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { zoneFile, type BookIndex, type ZoneRelease } from '../schema/index.ts';
import { activeZoneDir, vaultZonesDir, withZoneWrite } from './textbook-disk.ts';
import { buildBookIndex } from './textbook-index.ts';
import { materializePack, parseZonePack } from './textbook-pack.ts';
import { pdfIdentity, readPdfPages, textbookFiles } from './textbook-pdf.ts';
import { readZoneBook, readZoneDir, writeZonePages, zonePageFiles } from './textbook-zones.ts';

export async function installZonePack(books: string, data: string, expected?: ZoneRelease) {
  const pack = parseZonePack(data), c = pack.content;
  if (expected && (expected.source !== c.source.sha256 || expected.revision !== c.revision || expected.extractor !== c.extractor)) throw new Error('下载内容与清单不符');
  for (const file of await textbookFiles(books)) {
    const pdf = join(books, file), before = await stat(pdf);
    if (before.size !== c.source.bytes) continue;
    const id = await pdfIdentity(pdf);
    if (id.sha256 !== c.source.sha256) continue;
    const raw = await readPdfPages(pdf);
    // 版式随包确定，家庭给 PDF 改名也能使用同一组候选格。
    const title = { prose: '课文', math: '数学', science: '科学' }[c.layout];
    const base = buildBookIndex(raw, { file, title, sha: id.sha });
    const { index, pages } = materializePack(pack, base);
    index.title = file.replace(/\.pdf$/i, '');
    const root = vaultZonesDir(books, id.sha);
    await withZoneWrite(root, async () => {
      const active = await activeZoneDir(root);
      const meta = await readZoneBook(active);
      if (meta?.pack && meta.pack.sha256 !== id.sha256) throw new Error('本地分块包的指纹与原件不符');
      const fallback = new Set(c.pages.filter(p => p.fallback).map(p => p.page));
      const saved = fallback.size ? await readZoneDir(active) : undefined;
      const applying = pages.filter(p => !fallback.has(p.page) || !saved?.pages[p.page]);
      const replaced = new Set(applying.map(p => p.page));
      const stored = active === root ? null : await readFile(join(active, '.index.json'), 'utf8')
        .then(s => JSON.parse(s) as { sha256: string; index: BookIndex }).catch(() => null);
      const previous = stored?.sha256 === id.sha256 && stored.index?.v === index.v && stored.index.pages?.length === index.pages.length ? stored.index : null;
      if (previous && meta?.pack?.digest === pack.sha256 && applying.every(p => meta.pages[p.name!]?.by === 'pack')) {
        const installed = saved ?? await readZoneDir(active);
        if (isDeepStrictEqual(previous.lessons, index.lessons) && isDeepStrictEqual(previous.toc, index.toc) &&
          applying.every(p => isDeepStrictEqual(installed.pages[p.page], p) && isDeepStrictEqual(previous.pages[p.page - 1], index.pages[p.page - 1]))) return;
      }
      const generation = randomUUID(), target = join(root, '.packages', generation);
      const pointer = join(root, '.' + generation + '.tmp');
      await mkdir(target, { recursive: true });
      try {
        if (active !== root && replaced.size < index.pages.length) {
          if (!previous) throw new Error('已安装分块的索引无法读取，请导入完整的分块包');
          index.pages = index.pages.map(p => replaced.has(p.n) ? p : previous.pages[p.n - 1]);
        }
        if (applying.some(p => meta?.pages[p.name!] && !replaced.has(meta.pages[p.name!].pdf))) {
          throw new Error('新页名与本地保留的其他页重名');
        }
        const stale = new Set(Object.entries(meta?.pages ?? {}).filter(([, p]) => replaced.has(p.pdf)).map(([name]) => zoneFile(name)));
        for (const f of await zonePageFiles(active)) if (!stale.has(f)) await copyFile(join(active, f), join(target, f));
        if (meta) {
          meta.pages = Object.fromEntries(Object.entries(meta.pages).filter(([, p]) => !replaced.has(p.pdf)));
          await writeFile(join(target, 'book.json'), JSON.stringify(meta));
        }
        await writeZonePages(target, index, applying, 'pack');
        const updated = (await readZoneBook(target))!;
        updated.pack = { sha256: id.sha256, revision: c.revision, digest: pack.sha256 };
        await writeFile(join(target, 'book.json'), JSON.stringify(updated));
        await writeFile(join(target, '.index.json'), JSON.stringify({ sha256: id.sha256, index }));
        const now = await stat(pdf);
        if (now.ino !== before.ino || now.ctimeMs !== before.ctimeMs || now.size !== before.size) throw new Error('安装期间 PDF 已更换');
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
