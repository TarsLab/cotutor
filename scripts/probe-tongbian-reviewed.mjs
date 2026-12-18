/** 统编原件整册精修的独立验收。旧版逐页余项按印刷页、零起行号及最终语义保留在 tongbian-review。 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bookPageOf, pageText } from '../src/board/lesson-fit.ts';
import { bookReadParts, bookReadTexts, bookTarget, readClauseAt } from '../src/chalk/kit/book.ts';
import { checkZonePages } from '../src/app/textbook-editor.ts';
import { bookPageNames } from '../src/memory/textbook-page-names.ts';
import { linePermille } from '../src/memory/textbook-zones-rules.ts';
import { bookChrome, needsZones, walkZones } from '../src/schema/index.ts';
import { partPages } from '../tests/_read-pages.ts';

export function checkReviewed(book, pages, slug, expected, revisedRows = {}) {
  const names = new Map(bookPageNames(book.index).pages.map((p) => [p.n, p]));
  const byPage = new Map(pages.map((p) => [p.page, p]));
  const report = checkZonePages({ ...book, names }, book.index.lessons, byPage, { strict: true });
  assert.deepEqual(report.problems, []);
  const owners = new Map();
  for (const p of book.index.pages) {
    const sheet = byPage.get(p.n),
      assigned = new Map();
    walkZones(sheet.zones, (z) => {
      assert.notEqual(z.kind, 'other', p.n + ' ' + z.label);
      for (const rect of z.rows ?? []) {
        assert.ok(!assigned.has(rect.join()), p.n + ' 行重复归属 ' + z.label);
        assigned.set(rect.join(), z.role ?? z.kind);
      }
    });
    if (!needsZones(sheet.kind)) {
      assert.deepEqual(sheet.zones, []);
      owners.set(
        p.printed ?? -p.n,
        p.lines.map(() => sheet.kind),
      );
      continue;
    }
    const roles = p.lines.map((l) => (bookChrome(p, l) ? 'chrome' : assigned.get(linePermille(p, l).join())));
    assert.ok(roles.every(Boolean), '漏行 ' + p.printed);
    owners.set(p.printed ?? -p.n, roles);
  }
  const ledger = readFileSync(new URL('./tongbian-review/' + slug + '.txt', import.meta.url), 'utf8')
    .trim()
    .split('\n');
  let count = 0;
  for (const row of ledger) {
    const [printed, ...original] = row.split(' ');
    // 分栏校正会改变少数行的归属。替代记录保留原清单的逐页计数。
    const runs = revisedRows[printed]?.split(' ') ?? original;
    for (const run of runs) {
      if (run.includes('+')) {
        // 原文字层的一行横穿正文和旁批，两部分各自保留坐标，旧余项仍计为一项。
        for (const piece of run.split('+')) {
          const [role, index] = piece.split(':');
          assert.equal(owners.get(Number(printed))[Number(index)], role, printed + ' 行 ' + index);
        }
        count++;
        continue;
      }
      const [role, indices] = run.split(':'),
        [a, b = a] = indices.split('-').map(Number);
      for (let i = a; i <= b; i++) {
        assert.equal(owners.get(Number(printed))[i], role, printed + ' 行 ' + i);
        count++;
      }
    }
  }
  assert.deepEqual([ledger.length, count], expected);
  const lesson = (title) => {
    const e = book.index.lessons.find((l) => l.title === title);
    assert.ok(e, title);
    const t = pageText(bookPageOf(book, e), { book });
    return bookReadTexts(t.pages, t.blocks);
  };
  if (slug === '一下') {
    assert.equal(lesson('怎么都快乐').filter((p) => p.no > 0).length, 4);
    assert.match(lesson('春夏秋冬')[0].sents.join(''), /春风、夏雨、秋霜、冬雪/);
  }
  if (slug === '二下') {
    const first = lesson('亡羊补牢'),
      second = lesson('揠苗助长');
    assert.equal(first.length, 6);
    assert.equal(second.length, 5);
    assert.match(first.at(-1).sents.join(''), /再也没丢过。$/);
    assert.match(second.at(-1).sents.join(''), /禾苗都枯死了。$/);
  }
  if (slug === '三下') {
    const parts = lesson('童年的水墨画');
    assert.deepEqual(
      parts.map((p) => p.label),
      ['溪边', '江上', '林中'],
    );
    for (const part of parts) assert.ok(part.sents.join('').startsWith(part.label + '。'));
  }
  if (slug === '四上') {
    assert.equal(book.index.lessons.find((e) => e.title === '颐和园')?.from, 77);
    assert.equal(lesson('颐和园')[0].sents[0], '颐和园');
    assert.doesNotMatch(
      lesson('长城')
        .flatMap((p) => p.sents)
        .join(''),
      /昆明湖/,
    );
  }
  if (slug === '四下') {
    const first = lesson('囊萤夜读'),
      second = lesson('铁杵成针');
    assert.match(first.at(-1).sents.join(''), /以夜继日焉。$/);
    assert.match(second.at(-1).sents.join(''), /还卒业。$/);
  }
  if (slug === '六上') {
    const first = lesson('爸爸的计划'),
      second = lesson('小站');
    assert.match(first[1].sents.join(''), /在家里，他也给我们订了计划/);
    assert.match(first.at(-1).sents.join(''), /午睡、吃饭由外婆监督。$/);
    assert.match(second[1].sents.join(''), /^这是一个铁路线上的小站/);
    assert.deepEqual(lesson('两小儿辩日')[1].sents.join(''), '孔子东游，见两小儿辩斗，问其故。');
    assert.equal(lesson('曹冲称象').length, 2);
    assert.match(
      lesson('他们那时候多有趣啊')
        .flatMap((p) => p.sents)
        .join(''),
      /二分之一和四分之一这两个分数/,
    );
  }
  if (slug === '六下') {
    assert.equal(lesson('学弈').length, 2);
    assert.match(lesson('学弈')[1].sents.join(''), /惟弈秋之为听；一人虽听之/);
    assert.equal(lesson('两小儿辩日')[2].sents.join(''), '一儿曰：“我以日始出时去人近，而日中时远也。”');
    const author = lesson('春夜喜雨')[0].sents;
    assert.deepEqual(author, ['春夜喜雨', '唐,杜甫']);
    const classmate = lesson('依依惜别')
      .find((p) => p.label === '给同学')
      .sents.join('');
    assert.match(classmate, /^给同学。六个春秋.*珍藏在我心中。嘿，同桌/u);
    assert.match(
      lesson('他们那时候多有趣啊')
        .flatMap((p) => p.sents)
        .join(''),
      /二分之一和四分之一这两个分数/,
    );
  }
  return report;
}

export function checkFirstGrade(book, pages, rows) {
  checkReviewed(book, pages, '一上', [40, 245], rows);
  const read = (entry) => {
    const t = pageText(bookPageOf(book, entry), { book });
    return { ...t, parts: bookReadParts(t.pages, t.sheets, t.blocks), texts: bookReadTexts(t.pages, t.blocks) };
  };
  const lessons = book.index.lessons.filter((e) => e.kind === 'lesson' && e.unit?.includes('汉语拼音'));
  const titles =
    'a/o/e i/u/ü b/p/m/f d/t/n/l g/k/h j/q/x z/c/s zh/ch/sh/r y/w ai/ei/ui ao/ou/iu ie/üe/er an/en/in/un/ün ang/eng/ing/ong'.split(' ');
  assert.equal(lessons.length, 14);
  const tapList = (parts, k) => {
    for (const [s, boxes] of parts[k].says.entries()) {
      assert.equal(boxes.length, 1);
      const [x, y, r, b] = boxes[0];
      assert.deepEqual(readClauseAt(parts, (x + r) / 2, (y + b) / 2, 0), { k, s }, parts[k].sents[s]);
    }
  };
  for (const [i, e] of lessons.entries()) {
    const { parts, texts } = read(e);
    assert.deepEqual(parts[0].sents, titles[i].split('/'), e.title);
    assert.equal(bookPageOf(book, e).title, parts[0].sents.join(' '));
    for (const [k, t] of texts.entries())
      if (t.list === '汉语拼音') {
        assert.ok(
          t.sents.every((s) => t.phonics[s]),
          e.title + ' ' + t.label,
        );
        tapList(parts, k);
      }
    if ([0, 1, 10].includes(i)) {
      const sets = texts.filter((t) => t.label.includes('四声')).map((t) => t.sents.join(' '));
      const wanted = {
        0: ['ā á ǎ à', 'ō ó ǒ ò', 'ē é ě è'],
        1: ['ī í ǐ ì', 'ū ú ǔ ù', 'ǖ ǘ ǚ ǜ'],
        10: ['āo áo ǎo ào', 'ōu óu ǒu òu', 'iū iú iǔ iù'],
      };
      assert.deepEqual(sets, wanted[i]);
    }
  }
  const list = read(book.index.lessons.find((e) => e.title === '识字表'));
  assert.deepEqual(
    list.texts.filter((t) => t.label.startsWith('汉语拼音')).map((t) => t.label),
    Array.from({ length: 12 }, (_, i) => '汉语拼音第' + (i + 3) + '课'),
  );
  list.parts.forEach((_, k) => tapList(list.parts, k));
  assert.equal(list.texts.flatMap((t) => t.sents).length, 284);
  const gardens = book.index.lessons.filter((e) => /^语文园地/.test(e.title)).map(read);
  assert.deepEqual(
    gardens.map((x) => x.parts.length),
    [6, 6, 7, 9, 6, 8, 7, 7],
  );
  for (const g of gardens)
    for (const p of g.parts) {
      assert.ok(bookTarget(g.pages, g.sheets, g.blocks, p.info.label), p.info.label);
      assert.ok(partPages(g.pages, g.sheets, p).every(Boolean) && p.says.every((rs) => rs.length));
    }
  const spelling = gardens[3].texts.find((t) => t.label === '用拼音第 4 题');
  assert.equal(Object.keys(spelling.phonics).length, 63);
  assert.match(spelling.sents.join(''), /n、l、g、k、h、j/);
  assert.deepEqual([...new Set(partPages(gardens[1].pages, gardens[1].sheets, gardens[1].parts.at(-1)))], ['30', '31']);
  console.log('一上核准 40 页 245 行，14 课拼音逐项可点，识字表 284 字次、8 个园地 56 道题。');
}
