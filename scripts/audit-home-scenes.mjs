/**
 * 给配课景的人核对一批语数分块。运行 node scripts/audit-home-scenes.mjs <册名.zones.json> ...
 * 文件名沿用 PDF 册名，才能区分同名的练习。按目录项数，不把单元里有几百个小问算作几百幅景。
 * 只读本地包，不读家庭数据。英语按单元内的书页配景，逐页检查见 home-flow.test.ts。
 */
import { readFile } from 'node:fs/promises';
import { basename } from 'node:path';
import { lessonName } from '../src/chalk/index.ts';
import { HOME_SCENES, homeScene } from '../src/ui/kid/home-scene.ts';

const totals = new Map();
for (const path of process.argv.slice(2)) {
  const { layout, lessons } = JSON.parse(await readFile(path, 'utf8')).content;
  const book = basename(path, '.zones.json');
  const mark = layout === 'math' ? 'shuxue' : layout === 'prose' ? 'yuwen' : null;
  if (!mark) throw new Error(book + ' 不是语文或数学分块');
  const matched = new Map(), rest = [];
  for (const entry of lessons) {
    const title = lessonName(lessons, entry);
    const scene = homeScene(mark, title, book + '.pdf');
    if (!scene.lesson) { rest.push(title); continue; }
    if (!Object.hasOwn(HOME_SCENES, scene.name)) throw new Error(title + ' 的课景未注册');
    if (!matched.has(scene.name)) matched.set(scene.name, []);
    matched.get(scene.name).push(title);
  }
  const hit = lessons.length - rest.length;
  console.log(book, hit + '/' + lessons.length);
  for (const [name, titles] of matched) console.log(' ', name, titles.join(' / '));
  if (mark === 'shuxue' && rest.length) console.log('  学科景', rest.join(' / '));
  if (!totals.has(mark)) totals.set(mark, { books: 0, hit: 0, all: 0, scenes: new Set() });
  const row = totals.get(mark);
  row.books++;
  row.hit += hit;
  row.all += lessons.length;
  for (const name of matched.keys()) row.scenes.add(name);
}
if (!totals.size) throw new Error('请给出语文或数学的 .zones.json 文件路径');
for (const [mark, row] of totals) console.log(mark === 'yuwen' ? '语文' : '数学',
  row.books + ' 册', row.hit + '/' + row.all + ' 项', row.scenes.size + ' 幅课景');
