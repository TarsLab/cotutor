/** 统编小学语文成品验收用。实际安装分块包并按课取孩子页，将逐字、逐截的书面位置交回舞台的命中算法。
 * --http 在独立家庭实测本机 HTTP 服务和模拟配音替身。页面手势与浏览器计时另由孩子端实测覆盖。
 */
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { basename, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { configTemplate } from '../src/app/cli/skeleton.ts';
import { loadWorkspace } from '../src/app/workspace.ts';
import { bookPageOf, pageText, lentPages } from '../src/board/lesson-fit.ts';
import {
  bookCellsOf,
  bookPageAt,
  bookPick,
  bookPlaybackTexts,
  bookReadTexts,
  bookSayZones,
  numberedPinyin,
  readClauseAt,
  readLessonText,
  readPartsOf,
  readTimes,
  readTitleAt,
  sayZoneAt,
  zoneBlocks,
} from '../src/chalk/kit/book.ts';
import { bookIndex } from '../src/memory/textbook-pdf.ts';
import { bookZones, kidBookLines } from '../src/memory/textbook-zones.ts';
import { installZonePack } from '../src/memory/textbook-install.ts';
import { bookLessonKey } from '../src/schema/textbook.ts';

const args = process.argv.slice(2).filter((x) => x !== '--http');
const http = process.argv.includes('--http') ? await import('./_tongbian-routes.mjs') : null;
const [path, dest, select] = args;
if (!path || !dest || args.length > 3)
  throw new Error('用法：node scripts/probe-tongbian-targets.mjs <cotutor-textbook 目录> <结果目录> [册次] [--http]');
const library = resolve(path);
const load = async (file) => JSON.parse(await readFile(resolve(library, file), 'utf8'));
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const manifest = (await load('docs/分块清单.json')).books;
const books = (await load('books.json')).filter((b) => b.key.startsWith('小学/语文/统编版/'));
assert.equal(books.length, 12);
await mkdir(dest, { recursive: true });
async function install(b, pack, check) {
  let remote;
  const home = await mkdtemp(resolve(tmpdir(), 'cotutor-hit-'));
  try {
    const root = resolve(home, 'workspace'),
      cache = resolve(root, '.cotutor', 'textbooks');
    if (http) await http.initProbe(home, root, basename(b.file));
    else {
      await mkdir(root);
      await writeFile(
        resolve(root, 'cotutor.json'),
        configTemplate({ slug: 'probe', port: 5181, tutors: [], vault: resolve(home, 'vault') }),
      );
    }
    const ws = loadWorkspace(root),
      shelf = ws.paths.textbooks;
    const file = basename(b.file);
    await mkdir(shelf, { recursive: true });
    await symlink(resolve(library, b.file), resolve(shelf, file));
    const bytes = await readFile(resolve(library, pack.file), 'utf8');
    assert.equal(hash(bytes), pack.sha256);
    const installed = await installZonePack(ws, bytes);
    assert.equal(installed.sha256, b.sha256);
    assert.equal(installed.pages, b.pages);
    const index = await bookIndex(shelf, cache, file, 'installed');
    const zones = await bookZones(shelf, cache, index, undefined, true);
    assert.deepEqual(zones.problems, []);
    assert.equal(Object.keys(zones.vault).length, b.pages);
    if (http) remote = await http.startProbe(ws);
    return await check({ file, index, zones }, remote);
  } finally {
    await remote?.close();
    await rm(home, { recursive: true, force: true });
  }
}
const center = ([x, y, r, b]) => [(x + r) / 2, (y + b) / 2];
const contains = ([x1, y1, x2, y2], x, y) => x1 <= x && x <= x2 && y1 <= y && y <= y2;
const letter = (c) => /[\p{L}\p{N}]/u.test(c);
const han = (c) => /\p{Script=Han}/u.test(c);
const report = [];
for (const b of books) {
  const slug = '零一二三四五六'[b.grade] + b.volume[0];
  if (select && slug !== select) continue;
  const pack = manifest.find((m) => m.source === b.sha256);
  await install(b, pack, async (book, remote) => {
    const { index } = book;
    const counts = {},
      issues = [],
      empty = [],
      entries = [];
    const count = (k, n = 1) => (counts[k] = (counts[k] ?? 0) + n);
    for (const entry of index.lessons) {
      const at = bookPageOf(book, entry);
      assert.equal(at.entry, bookLessonKey(entry));
      const t = pageText(at, { book });
      const { sheets } = t;
      const actual = lentPages(book, t.pages, t.zones, entry);
      const server = bookReadTexts(actual, zoneBlocks(actual, t.zones, at.layout), at.layout);
      const material = kidBookLines(index.sha, actual, t.zones);
      const { pages, zones } = material;
      const httpTime = await remote?.check(at, material, server, count);
      const texts = bookPlaybackTexts(pages, zoneBlocks(pages, zones, at.layout), at.layout);
      const parts = readPartsOf(pages, sheets, texts);
      assert.deepEqual(
        parts.map((x) => x.sents),
        server.map((x) => x.sents),
        slug + entry.title,
      );
      const cells = bookCellsOf(pages, sheets, zones).filter((c) => c.kind !== 'model');
      const say = bookSayZones(pages, sheets, zones);
      const clash = (x, y) => cells.find((c) => contains(c.box, x, y));
      count('lessons');
      if (entry.part) count('works');
      entries.push({
        key: at.entry,
        pages: at.pages,
        parts: parts.length,
        clauses: parts.reduce((n, it) => n + it.sents.length, 0),
      });
      if (!texts.length) {
        empty.push(at.entry);
        if (!['写字表', '常用偏旁名称表', '笔画名称表'].includes(entry.title)) fail('缺少朗读内容', {});
      } else count('playable');
      function fail(why, details) {
        issues.push({ why, lesson: at.entry, ...details });
      }
      for (const z of say) {
        const [x, y] = center(z.box);
        count('zone');
        if (clash(x, y) || readTitleAt(parts, x, y) != null || readClauseAt(parts, x, y)) count('otherFirst');
        else {
          const area = ({ box: [x, y, r, b] }) => (r - x) * (b - y);
          const choices = say.filter((c) => contains(c.box, x, y)).sort((a, b) => area(a) - area(b));
          const target = sayZoneAt(say, x, y);
          if (target?.id !== choices[0].id) fail('小块点读归属', { id: z.id, target });
          else if (target.id !== z.id) count('innerZone');
          else count('directZone');
        }
      }
      for (const [k, part] of parts.entries()) {
        const text = texts[k];
        count('parts');
        const words = Array.from(readLessonText([text]), (c, i) => ({
          text: c,
          begin_time: i * 100,
          end_time: (i + 1) * 100,
        }));
        // 这里输入等间隔字时刻，只验证分句及跨页位置。真实播放器计时另验。
        const ticks = readTimes([text], words, pages);
        const line = (r) => pages.find((pg) => pg.n === r.n).lines[r.i];
        const printed = text.rows
          .flatMap((r) => {
            const sh = sheets.find((s) => s.n === r.n);
            const l = line(r);
            const vertical =
              l.chars.length > 1 && new Set(l.chars.map((ch) => ch.x1)).size === 1 && l.chars.some((ch) => han(ch.c));
            return l.chars.map((ch, i) => ({
              n: r.n,
              c: ch.c,
              py: ch.py ?? ch.say,
              x: ((ch.x1 + ch.x2) * sh.s) / 2,
              y:
                sh.top +
                (vertical ? l.y1 + ((l.y2 - l.y1) * (i + 0.5)) / l.chars.length : ((ch.y1 ?? l.y1) + (ch.y2 ?? l.y2)) / 2) *
                  sh.s,
              vertical,
            }));
          })
          .filter((a) => letter(a.c) && (text.list !== '写字表' || a.py));
        let next = 0;
        const seen = {};
        for (const [s, str] of part.sents.entries()) {
          const boxes = part.says[s],
            lead = part.no === 0 && !part.info.label && s === 0;
          const detail = { k, s, str, where: text.list ?? text.label };
          count('clauses');
          if (lead) count('titles');
          if (text.list) count(text.list);
          if (text.readings) {
            const py = numberedPinyin(text.readings[s]);
            if (!py || (seen[str] && seen[str] !== py)) fail('py', detail);
            seen[str] = py;
          }
          if (!boxes.length) fail('empty', detail);
          if (!Array.from(str).some(letter)) fail('punct', detail);
          if (s > 0 && ticks.times[0][s] <= ticks.times[0][s - 1]) fail('time', detail);
          let hits = 0;
          for (const box of boxes) {
            count('rows');
            const [x, y] = center(box);
            const hit = readClauseAt(parts, x, y),
              title = readTitleAt(parts, x, y);
            if (clash(x, y)) count('cellFirst');
            else if (hit?.k !== k || hit?.s !== s || (lead ? title !== k : title !== null)) {
              fail('row', { ...detail, box, hit, title });
            } else hits++;
          }
          if (hits) count('centers');
          const mapped = [];
          for (const c of Array.from(str).filter(letter)) {
            let i = next;
            while (i < printed.length && printed[i].c !== c) i++;
            if (i === printed.length) {
              fail('letter', { ...detail, c });
              continue;
            }
            mapped.push(printed[i]);
            next = i + 1;
          }
          const ns = [...new Set(mapped.map((ch) => ch.n))];
          if (ns.length > 1) {
            count('cross');
            const rows = [...new Set(boxes.map((box) => bookPageAt(sheets, center(box)[1])))];
            const turns = (ticks.turns ?? []).filter((turn) => turn.s === s).map((turn) => turn.n);
            if (JSON.stringify(ns) !== JSON.stringify(rows) || JSON.stringify(ns) !== JSON.stringify(turns))
              fail('cross', { ...detail, ns, rows, turns });
            if (httpTime) {
              const { k: id, clip } = httpTime[k];
              const target = (clip.turns ?? []).filter((t) => t.k === id && t.s === s);
              assert.deepEqual(
                target.map((t) => t.n),
                ns,
                at.entry,
              );
              assert.equal(target[0].at, clip.times[id][s], at.entry);
              assert.ok(
                target.every((t, i) => !i || t.at > target[i - 1].at),
                at.entry,
              );
              count('httpCross');
            }
          }
          for (const { c, x, y, py, vertical } of mapped) {
            count('chars');
            const hit = readClauseAt(parts, x, y);
            const lit = boxes.some((box) => contains(box, x, y));
            if (!lit) fail('lit', { ...detail, c, x, y, hit });
            if (clash(x, y)) {
              fail('可读字被作答格遮挡', { ...detail, c, cell: clash(x, y) });
              continue;
            }
            const title = readTitleAt(parts, x, y);
            if (hit?.k !== k || hit?.s !== s || (lead ? title !== k : title !== null))
              fail('char', { ...detail, c, x, y, hit, title, lit });
            else hits++;
            if (han(c)) {
              const pick = bookPick(pages, sheets, x, y);
              count('pick');
              if (vertical) count('vertical');
              if (pick?.c !== c || pick?.py !== py) fail('pick', { ...detail, c, x, y, py, pick });
            }
          }
          if (!hits) fail('整截无法点读', detail);
        }
      }
    }
    const types = {};
    for (const why of new Set(issues.map((it) => it.why))) types[why] = issues.filter((it) => it.why === why).length;
    console.log(slug, JSON.stringify(counts), JSON.stringify(types), empty);
    const out = { slug, source: b.sha256, pack: pack.sha256, counts, types, empty, issues, entries };
    await writeFile(resolve(dest, slug + '.json'), JSON.stringify(out, null, 2) + '\n');
    report.push(out);
  });
}

assert.equal(report.length, select ? 1 : 12);
const totals = {};
for (const r of report) for (const [k, n] of Object.entries(r.counts)) totals[k] = (totals[k] ?? 0) + n;
const errors = report.reduce((n, r) => n + r.issues.length, 0);
const summary = {
  checkedAt: new Date().toISOString(),
  totals,
  errors,
  books: report.map(({ slug, source, pack, counts, types, empty }) => ({ slug, source, pack, counts, types, empty })),
};
await writeFile(resolve(dest, (select ?? '全套') + '点读覆盖.json'), JSON.stringify(summary, null, 2) + '\n');
console.log('逐册核验结果', totals);
assert.equal(errors, 0, '请逐页核对各册报告中的 issues');
